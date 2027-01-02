import { supabase } from "@/lib/supabase";
import { WORKER_URL } from "@/services/storageService";
import { fetchWithTimeout, OCR_PDF_TIMEOUT_MS } from "@/utils/fetchWithTimeout";
import type { StructuredQuestion } from "@/types";
import { saveExtractedQuestionsArticle } from "./questionPaperService";

export const STRICT_OCR_SYSTEM_PROMPT = `You are an expert Academic Exam Transcription & Scientific OCR Engine.
Transcribe all questions from the provided examination paper scan into clean, semantic, crawler-friendly HTML that will be injected directly into our website's <article class="question-paper-article"> container.

Follow these strict rules:
1. 100% COMPLETENESS: Transcribe every single question, question number, sub-part ((a), (b), (i), (ii)), internal choice ("OR"), section title, and mark weightage (e.g., [15], [7.5x2], [2x5=10]) in exact order.
2. MULTI-LANGUAGE UNICODE (ENGLISH, ODIA, HINDI): Preserve exact language and script in pure UTF-8 Unicode.
3. MATH, PHYSICS & CHEMISTRY SYMBOLS: Use $...$ and $$...$$ (KaTeX syntax) and HTML sub/sup tags.
4. DIAGRAMS & TABLES: Render tabular data in HTML <table> tags; describe figures clearly in <figure class="q-diagram"><figcaption>...</figcaption></figure>.
5. CLEAN SEMANTIC HTML OUTPUT ONLY inside JSON {"html": string, "plainText": string}.`;

export function parseQuestionsJsonFromHtml(html: string): StructuredQuestion[] {
  const questions: StructuredQuestion[] = [];
  const questionRegex =
    /<div class="question-item"([^>]*)>([\s\S]+?)<\/div>\s*(?=(?:<div class="question-item"|<\/div>\s*<\/div>|$))/gi;
  let match: RegExpExecArray | null;

  while ((match = questionRegex.exec(html)) !== null) {
    const qContent = match[2];
    const numMatch =
      qContent.match(/<span class="q-num">([^<]+)<\/span>/i) || qContent.match(/Q\.?\s*(\d+[a-z]?)/i);
    const marksMatch = qContent.match(/<span class="q-marks(?:-inline)?">\[?([^<\]]+)\]?<\/span>/i);
    const hasDiagram = qContent.includes("<svg") || qContent.includes("<figure") || qContent.includes("<img");
    const diagramAltMatch = qContent.match(/aria-label="([^"]+)"/i) || qContent.match(/alt="([^"]+)"/i);

    questions.push({
      q_no: numMatch ? numMatch[1].trim() : `Q.${questions.length + 1}`,
      marks: marksMatch ? marksMatch[1].trim() : null,
      question_html: qContent.trim(),
      has_diagram: hasDiagram,
      diagram_alt: diagramAltMatch ? diagramAltMatch[1] : undefined,
    });
  }

  return questions;
}

/**
 * Runs server-side Multimodal Vision OCR on a question paper through Cloudflare Worker `POST /api/ocr`.
 * Keeps `GEMINI_API_KEY` strictly on the server; requires an active Admin Supabase session JWT.
 */
export async function runPaperVisionOcr(
  paperId: string,
  options?: {
    onProgress?: (msg: string) => void;
  }
): Promise<{ success: boolean; html?: string; json?: StructuredQuestion[]; message?: string }> {
  try {
    options?.onProgress?.("Verifying administrator session & loading scan list...");

    const { data: sessionData } = await supabase.auth.getSession();
    const accessToken = sessionData?.session?.access_token;
    if (!accessToken) {
      throw new Error("Administrator session required to run server-side OCR.");
    }

    const { data: paper, error } = await supabase
      .from("question_papers")
      .select(`
        id,
        title,
        exam_year, ocr_status, ocr_text, extracted_questions_html,
        exam_type,
        paper_images ( id, storage_key, page_number )
      `)
      .eq("id", paperId)
      .single();

    if (error || !paper) {
      throw new Error("Question paper record not found.");
    }

    if(paper.ocr_status==="admin_verified"||paper.ocr_text||paper.extracted_questions_html)throw Error("Existing transcription is protected")
    const images = (paper.paper_images || []).sort((a: any, b: any) => a.page_number - b.page_number);
    if (images.length === 0) {
      throw new Error("No scanned page images attached to this question paper.");
    }

    const htmlChunks: string[] = [];
    const plainChunks: string[] = [];

    for (let i = 0; i < images.length; i++) {
      const img = images[i];
      options?.onProgress?.(`Running server-side Gemini OCR on page ${i + 1} of ${images.length}...`);

      const res = await fetchWithTimeout(`${WORKER_URL}/api/ocr`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        timeoutMs: OCR_PDF_TIMEOUT_MS,
        body: JSON.stringify({
          storageKey: img.storage_key,
          prompt: `${STRICT_OCR_SYSTEM_PROMPT}\n\nExam Context: ${paper.title || "Examination Paper"} (${
            (paper as any).exam_year || 2025
          } ${paper.exam_type || "Regular"}) — Page ${img.page_number || i + 1}.`,
        }),
      });

      if (res.status === 401 && typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("mpc:admin-session-expired"));
      }

      const body = await res.json().catch(() => ({}));
      if (!res.ok || !body?.success) {
        throw new Error(body?.error || body?.message || `Server OCR proxy returned HTTP ${res.status}`);
      }

      const pageHtml = String(body.result?.html || "")
        .replace(/^```(html)?\s*/i, "")
        .replace(/\s*```$/i, "")
        .trim();
      const pagePlain = String(body.result?.plainText || "").trim();

      if(pagePlain.length<60 || !/<\/(div|p|section|article|li|ol|ul)>$/i.test(pageHtml) || /(?:\.\.\.|…|\[truncated\])$/i.test(pagePlain)) throw Error("Incomplete OCR page");
      htmlChunks.push(pageHtml);
      if (pagePlain) plainChunks.push(pagePlain);
    }

    const combinedHtml = htmlChunks.join("\n").trim();
    if (!combinedHtml) {
      throw new Error("OCR proxy returned empty transcription.");
    }

    options?.onProgress?.("Parsing structured questions and saving article...");
    const structuredJson = parseQuestionsJsonFromHtml(combinedHtml);

    const saved=await saveExtractedQuestionsArticle(paperId, {
      html: combinedHtml,
      json: structuredJson,
      ocrText: plainChunks.join("\n\n") || undefined,
      ocrStatus: "auto_extracted",
    });

    if(!saved.success)throw Error(saved.message);
    options?.onProgress?.("Server-side OCR completed successfully!");
    return {
      success: true,
      html: combinedHtml,
      json: structuredJson,
    };
  } catch (err: any) {
    return {
      success: false,
      message: err.message || "Failed to execute server-side Vision OCR",
    };
  }
}
