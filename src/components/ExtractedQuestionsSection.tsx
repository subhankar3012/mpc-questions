import { displayHtml, scanNote } from "../../cloudflare-worker/ocr-display.mjs";
import { useMemo, useState } from "react";
import { Check, Copy } from "lucide-react";
import type { PaperQuestion, QuestionPaper } from "@/types";
import { renderMathAndChemistry } from "@/lib/katexRenderer";
import { sanitizeQuestionArticleHtml } from "@/utils/sanitizeHtml";

/**
 * Adds clear visual hierarchy (PART/SECTION headings, bold numbered questions,
 * crisp sub-question spacing, indented options, centered OR dividers) to
 * plain-text OCR blocks produced by the background OCR worker — zero API cost
 * and 100% verbatim text preservation across English, Odia, Hindi, and Math.
 */
function enhancePlainOcrBlocks(html: string): string {
  if (!html || !html.includes("plain-page-body")) return html;

  return html.replace(
    /<div class="plain-page-body"[^>]*>([\s\S]*?)<\/div>/g,
    (_, inner: string) => {
      // Protect multi-line display math blocks ($$...$$ and \[...\]) from line splitting
      const mathBlocks: string[] = [];
      const protectedInner = inner.replace(
        /(\$\$[\s\S]*?\$\$|\\\[[\s\S]*?\\\])/g,
        (match) => `\u0000MATH${mathBlocks.push(match) - 1}\u0000`
      );

      // Convert leaked Markdown **bold** and *italic* safely while protecting inline $...$ math
      const inlineMath: string[] = [];
      const withInlineEmphasis = protectedInner
        .replace(/(?<!\\)\$([^\$\n\r]+?)\$/g, (m) => `\u0000IMATH${inlineMath.push(m) - 1}\u0000`)
        .replace(/\*\*([^*\n]+?)\*\*/g, "<strong>$1</strong>")
        .replace(/(?<!\*)\*([^*\n]+?)\*(?!\*)/g, "<em>$1</em>")
        .replace(/\u0000IMATH(\d+)\u0000/g, (_, idx) => inlineMath[Number(idx)]);

      const lines = withInlineEmphasis.replace(/\r\n/g, "\n").split("\n");
      const out: string[] = [];

      for (const rawLine of lines) {
        const line = rawLine.trim();
        if (!line) continue;

        // Centered OR / Odia / Hindi divider
        if (/^(?:OR|ଅଥବା|अथवा)$/i.test(line)) {
          out.push(`<div class="or-divider"><span>${line}</span></div>`);
          continue;
        }

        // Major section/part headings (PART-I, SECTION-A, Group-B, क-विभाग)
        if (/^(?:PART|SECTION|GROUP)\s*[-–:\s]*[IVX\dA-Z]+\b|^[\u0905-\u0939]-\s*विभाग/i.test(line)) {
          out.push(`<div class="ocr-part-heading">${line}</div>`);
          continue;
        }

        // Main numbered question (1. ..., Q.1 ..., 2. ...)
        const qMatch = line.match(/^((?:Q\.?\s*)?\d{1,2}\s*[.)])\s*(.*)$/i);
        if (qMatch) {
          out.push(
            `<div class="ocr-q-head"><span class="ocr-q-num">${qMatch[1]}</span> ${qMatch[2]}</div>`
          );
          continue;
        }

        // Sub-question (a) ..., (a) ..., b) ...)
        const subMatch = line.match(/^(\(?[a-j]\)|[a-j]\.)\s+(.*)$/);
        if (subMatch) {
          out.push(
            `<div class="ocr-sub-q"><span class="ocr-sub-num">${subMatch[1]}</span> ${subMatch[2]}</div>`
          );
          continue;
        }

        // MCQ options (A) ..., B) ..., (i) ..., (ii) ...)
        if (/^(?:[A-D]\)|\((?:i{1,3}|iv)\)|(?:i{1,3}|iv)\))\s+/.test(line)) {
          out.push(`<div class="ocr-opt">${line}</div>`);
          continue;
        }

        out.push(`<div class="ocr-line">${line}</div>`);
      }

      const restored = out
        .join("")
        .replace(/\u0000MATH(\d+)\u0000/g, (_, idx) => mathBlocks[Number(idx)]);

      return `<div class="plain-page-body ocr-structured">${restored}</div>`;
    }
  );
}

interface Props {
  paper: QuestionPaper;
  questions?: PaperQuestion[];
  historyMap?: Map<string, { appearancesCount: number; otherPapers: { id: string; title: string; year: number; examType: string }[] }>;
}

export function ExtractedQuestionsSection({ paper, questions = [] }: Props) {
  const [copiedAll, setCopiedAll] = useState(false);

  const subjectName = paper.paperName || paper.subject || "Subject";
  const paperCode = paper.paperCode ? `(${paper.paperCode})` : paper.shortTag ? `(${paper.shortTag})` : "";
  const courseName = paper.course || "Degree";
  const year = paper.year;
  const examType = paper.examType || "Regular";

  // Dynamic unbranded heading without emdash
  const headingText = `${subjectName} ${paperCode} ${year} Questions`.replace(/\s+/g, " ");

  // Concise summary strip text
  const geoSummaryText = `Transcribed questions for ${subjectName} (${courseName}, ${examType} ${year}) · ${paper.ocrStatus==="admin_verified"?"Admin-verified transcription":"Check against the scan"}.`;

  const articleHtml = useMemo(() => displayHtml({
    extracted_questions_html: paper.extractedQuestionsHtml,
    ocr_status: paper.ocrStatus,
    ocr_text: paper.ocrText,
  }), [paper.extractedQuestionsHtml, paper.ocrStatus, paper.ocrText]);

  // 1. Determine if we have rich custom HTML article or structured questions
  const renderedHtml = useMemo(() => {
    if (articleHtml && articleHtml.trim().length > 0) {
      const structured = enhancePlainOcrBlocks(articleHtml);
      const rendered = renderMathAndChemistry(structured);
      return sanitizeQuestionArticleHtml(rendered);
    }

    if (questions && questions.length > 0) {
      const itemsHtml = questions
        .map((q) => {
          const marks = q.marks ? `<span class="q-marks">[${q.marks} Marks]</span>` : "";
          const subq = q.subQuestion ? `<span class="sub-badge font-mono text-[11px] font-bold text-[#64748B]">(${q.subQuestion})</span>` : "";

          return `
            <div class="question-item" id="q-${q.id}" itemscope itemtype="https://schema.org/Question">
              <div class="q-meta">
                <div class="flex items-center gap-1.5">
                  <span class="q-num">Q.${q.questionNumber}</span>
                  ${subq}
                  ${marks}
                </div>
                ${q.pageNumber ? `<span class="font-mono text-[10px] text-[#64748B]">Page ${q.pageNumber}</span>` : ""}
              </div>
              <div class="q-body" itemprop="name">
                <p class="whitespace-pre-line">${q.questionText}</p>
              </div>
            </div>
          `;
        })
        .join("\n");

      const generated = `
        <div class="paper-section">
          <h3 class="section-title">Examination Questions</h3>
          ${itemsHtml}
        </div>
      `;

      const rendered = renderMathAndChemistry(generated);
      return sanitizeQuestionArticleHtml(rendered);
    }

    return null;
  }, [articleHtml, questions]);

  const handleCopyFull = async () => {
    try {
      const fullText = `${headingText}\n\n${geoSummaryText}\n\n` +
        (questions.length > 0
          ? questions.map((q) => `Q.${q.questionNumber}: ${q.questionText} ${q.marks ? `[${q.marks}M]` : ""}`).join("\n\n")
          : articleHtml?.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ") || "");

      await navigator.clipboard.writeText(fullText.trim());
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 2000);
    } catch {}
  };

  // If no questions exist yet
  if (!renderedHtml) return null;
  const note = scanNote(paper.slug);

  return (
    <section
      className="extracted-questions-card border-t border-[rgba(8,28,44,0.08)] pt-4 lg:border-t-0 lg:pt-0 space-y-4"
      aria-labelledby="extracted-questions-heading"
    >
      {note && <a className="block text-sm underline underline-offset-4" href={note.href}>{note.label}</a>}
      {/* Clean hairline header directly on surface */}
      <header className="border-b border-[rgba(8,28,44,0.08)] pb-3">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h2 id="extracted-questions-heading" className="text-base sm:text-lg font-medium text-[#0F172A] truncate">
              {headingText}
            </h2>
            <p className="text-xs text-[#64748B] mt-0.5 leading-relaxed line-clamp-2">
              {geoSummaryText}
            </p>
          </div>

          <button
            type="button"
            onClick={handleCopyFull}
            className="inline-flex h-8 items-center gap-1.5 rounded-[8px] border border-[rgba(8,28,44,0.12)] bg-white px-2.5 font-mono text-[11px] font-medium text-[#0F172A] hover:border-[rgba(8,28,44,0.24)] transition-colors cursor-pointer shrink-0"
            title="Copy questions"
          >
            {copiedAll ? <Check className="h-3.5 w-3.5 text-emerald-600" strokeWidth={1.5} /> : <Copy className="h-3.5 w-3.5 text-[#64748B]" strokeWidth={1.5} />}
            <span>{copiedAll ? "Copied" : "Copy"}</span>
          </button>
        </div>
      </header>

      {/* Semantic Question Paper Article */}
      <article
        className="question-paper-article"
        itemProp="text"
        dangerouslySetInnerHTML={{ __html: renderedHtml }}
      />
    </section>
  );
}
