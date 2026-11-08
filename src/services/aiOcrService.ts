import { supabase } from "@/lib/supabase";
import { saveExtractedQuestionsArticle } from "./questionPaperService";
import type { StructuredQuestion } from "@/types";

export const R2_PUBLIC_BASE = "https://pub-ca460f094fec4b0d9566c50cc2847595.r2.dev";

export const STRICT_OCR_SYSTEM_PROMPT = `You are an expert Academic Exam Transcription & Scientific OCR Engine. 
Transcribe all questions from the provided examination paper scan into clean, semantic, crawler-friendly HTML that will be injected directly into our website's <article class="question-paper-article"> container.

Follow these strict rules:
1. 100% COMPLETENESS: Transcribe every single question, question number, sub-part ((a), (b), (i), (ii)), internal choice ("OR"), section title, and mark weightage (e.g., [15], [7.5x2], [2x5=10]) in exact order. Ignore page footers like "[Contd.]" or page numbers.
2. MULTI-LANGUAGE UNICODE (ENGLISH, ODIA, HINDI):
   - Preserve the exact language and script of the paper.
   - Render Odia questions in pure UTF-8 Odia Unicode (ଓଡ଼ିଆ).
   - Render Hindi/Sanskrit questions in pure UTF-8 Devanagari Unicode (हिन्दी).
   - Never convert Odia or Hindi text into English or Romanized text.
3. MATH, PHYSICS & CHEMISTRY SYMBOLS:
   - Write inline math and physics variables using $...$ and block equations using $$...$$ (standard LaTeX syntax compatible with KaTeX).
   - Write chemical formulas and reactions using \\ce{...} (mhchem syntax) or clean HTML <sub> and <sup> tags (e.g., H<sub>2</sub>O, Ca<sup>2+</sup>, &rarr;, &rlhar;).
   - Preserve all units and symbols accurately (&Omega;, &mu;m, &deg;C, &Delta;H, &lambda;).
4. DIAGRAMS & TABLES:
   - Convert any tabular data into a clean HTML <table> with <thead> and <tbody>.
   - If a question includes a diagram, circuit, graph, or biological/chemical figure:
     * Reconstruct simple geometric, circuit, ray, or chemical structures as a responsive inline <svg viewBox="0 0 400 220" role="img" aria-label="..."> inside a <figure class="q-diagram">, OR
     * Insert a clear diagram placeholder block <figure class="q-diagram" data-crop-box="[ymin, xmin, ymax, xmax]"><figcaption><strong>Diagram:</strong> [Write a complete, detailed text description of the diagram and all its labels so crawlers and students understand it]</figcaption></figure>.
5. CLEAN SEMANTIC HTML OUTPUT ONLY:
   - Output ONLY the inner HTML structure (<div class="paper-section">...</div> with <div class="question-item" id="q-1" itemscope itemtype="https://schema.org/Question">...</div>).
   - Do NOT wrap the output in <html>, <head>, <body>, or markdown code fences.`;

export function parseQuestionsJsonFromHtml(html: string): StructuredQuestion[] {
  const questions: StructuredQuestion[] = [];
  const questionRegex = /<div class="question-item"([^>]*)>([\s\S]+?)<\/div>\s*(?=(?:<div class="question-item"|<\/div>\s*<\/div>|$))/gi;
  let match: RegExpExecArray | null;

  while ((match = questionRegex.exec(html)) !== null) {
    const qContent = match[2];
    const numMatch = qContent.match(/<span class="q-num">([^<]+)<\/span>/i) || qContent.match(/Q\.?\s*(\d+[a-z]?)/i);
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
 * Fetch image as Base64 for the Multimodal Vision API
 */
async function fetchImageAsBase64(url: string): Promise<{ mimeType: string; data: string }> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`Failed to load scan image from ${url}`);
  const blob = await res.blob();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onloadend = () => {
      const base64data = reader.result as string;
      const [header, base64] = base64data.split(",");
      const mime = header.match(/:(.*?);/)?.[1] || "image/webp";
      resolve({ mimeType: mime, data: base64 });
    };
    reader.onerror = reject;
    reader.readAsDataURL(blob);
  });
}

/**
 * Runs Multimodal Vision OCR on a paper using Gemini 2.5 Flash / Pro.
 */
export async function runPaperVisionOcr(
  paperId: string,
  options: {
    apiKey: string;
    onProgress?: (msg: string) => void;
  }
): Promise<{ success: boolean; html?: string; json?: StructuredQuestion[]; message?: string }> {
  try {
    options.onProgress?.("Fetching question paper metadata and page scans...");

    // 1. Fetch paper and page images from Supabase
    const { data: paper, error } = await supabase
      .from("question_papers")
      .select(`
        id,
        title,
        year,
        exam_type,
        paper_images ( id, storage_key, page_number, mime_type )
      `)
      .eq("id", paperId)
      .single();

    if (error || !paper) {
      throw new Error("Question paper record not found.");
    }

    const images = (paper.paper_images || []).sort((a: any, b: any) => a.page_number - b.page_number);
    if (images.length === 0) {
      throw new Error("No scanned page images attached to this question paper.");
    }

    // 2. Download page scans from Cloudflare R2
    const parts: any[] = [
      {
        text: `${STRICT_OCR_SYSTEM_PROMPT}\n\nExam Context: ${paper.title || "Examination Paper"} (${paper.year || 2025} ${paper.exam_type || "Regular"}). Transcribe all pages verbatim in sequence:`,
      },
    ];

    for (let i = 0; i < images.length; i++) {
      const img = images[i];
      options.onProgress?.(`Loading Cloudflare page scan ${i + 1} of ${images.length}...`);
      const imageUrl = `${R2_PUBLIC_BASE}/${img.storage_key}`;
      const base64 = await fetchImageAsBase64(imageUrl);

      parts.push({ text: `[Scanned Page ${i + 1}]:` });
      parts.push({
        inline_data: {
          mime_type: base64.mimeType,
          data: base64.data,
        },
      });
    }

    // 3. Request OCR Transcription from Gemini Multimodal Vision API
    options.onProgress?.("Transcribing academic questions with Gemini Multimodal Vision OCR...");
    const model = "gemini-2.5-flash";
    const apiUrl = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${options.apiKey.trim()}`;

    const apiRes = await fetch(apiUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts }],
        generationConfig: {
          temperature: 0.1,
          maxOutputTokens: 8192,
        },
      }),
    });

    if (!apiRes.ok) {
      const errJson = await apiRes.json().catch(() => ({}));
      throw new Error(errJson.error?.message || `AI Vision API returned error code ${apiRes.status}`);
    }

    const resData = await apiRes.json();
    const rawText = resData.candidates?.[0]?.content?.parts?.[0]?.text || "";

    const cleanHtml = rawText
      .replace(/^```(html)?\s*/i, "")
      .replace(/\s*```$/i, "")
      .trim();

    if (!cleanHtml) {
      throw new Error("Vision OCR model returned empty transcription.");
    }

    options.onProgress?.("Parsing structured questions and verifying schema compliance...");
    const structuredJson = parseQuestionsJsonFromHtml(cleanHtml);

    // 4. Save to database
    options.onProgress?.("Saving extracted questions into archive database...");
    await saveExtractedQuestionsArticle(paperId, {
      html: cleanHtml,
      json: structuredJson,
      ocrStatus: "auto_extracted",
    });

    options.onProgress?.("OCR transcription completed successfully!");
    return {
      success: true,
      html: cleanHtml,
      json: structuredJson,
    };
  } catch (err: any) {
    return {
      success: false,
      message: err.message || "Failed to execute Vision OCR",
    };
  }
}
