import { useMemo, useState } from "react";
import { Check, Copy, HelpCircle } from "lucide-react";
import type { PaperQuestion, QuestionPaper } from "@/types";
import { renderMathAndChemistry } from "@/lib/katexRenderer";
import { sanitizeQuestionArticleHtml } from "@/utils/sanitizeHtml";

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
  const geoSummaryText = `Transcribed questions for ${subjectName} (${courseName}, ${examType} ${year}) including all sections, choices, marks, equations, and diagrams.`;

  // 1. Determine if we have rich custom HTML article or structured questions
  const renderedHtml = useMemo(() => {
    if (paper.extractedQuestionsHtml && paper.extractedQuestionsHtml.trim().length > 0) {
      const rendered = renderMathAndChemistry(paper.extractedQuestionsHtml);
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
  }, [paper.extractedQuestionsHtml, questions]);

  const handleCopyFull = async () => {
    try {
      const fullText = `${headingText}\n\n${geoSummaryText}\n\n` +
        (questions.length > 0
          ? questions.map((q) => `Q.${q.questionNumber}: ${q.questionText} ${q.marks ? `[${q.marks}M]` : ""}`).join("\n\n")
          : paper.extractedQuestionsHtml?.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ") || "");

      await navigator.clipboard.writeText(fullText.trim());
      setCopiedAll(true);
      setTimeout(() => setCopiedAll(false), 2000);
    } catch {}
  };

  // If no questions exist yet
  if (!renderedHtml) {
    return (
      <section
        className="extracted-questions-card border-t border-[rgba(8,28,44,0.08)] pt-4 lg:border-t-0 lg:pt-0"
        aria-labelledby="extracted-questions-heading"
      >
        <header className="border-b border-[rgba(8,28,44,0.08)] pb-3 mb-4">
          <h2 id="extracted-questions-heading" className="text-base sm:text-lg font-medium text-[#0F172A]">
            {headingText}
          </h2>
          <p className="text-xs text-[#64748B] mt-1 leading-relaxed">
            {geoSummaryText}
          </p>
        </header>

        <div className="flex items-start gap-3 py-2">
          <HelpCircle className="mt-0.5 h-4 w-4 shrink-0 text-[#64748B]" strokeWidth={1.5} />
          <div>
            <h3 className="text-sm font-medium text-[#0F172A]">
              Questions available in scanned pages
            </h3>
            <p className="mt-1 text-xs text-[#64748B] leading-relaxed">
              Transcribed text has not been added for this paper yet. View all examination questions directly in the scanned page viewer.
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      className="extracted-questions-card border-t border-[rgba(8,28,44,0.08)] pt-4 lg:border-t-0 lg:pt-0 space-y-4"
      aria-labelledby="extracted-questions-heading"
    >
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
