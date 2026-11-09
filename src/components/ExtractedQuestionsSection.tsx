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
      <section className="extracted-questions-card rounded-2xl border border-[#D9DEE5] bg-white p-3.5 sm:p-5 shadow-paper" aria-labelledby="extracted-questions-heading">
        <header className="border-b border-[#E5E7EB] pb-2.5 mb-3">
          <h2 id="extracted-questions-heading" className="text-sm sm:text-base font-bold text-[#081C2C]">
            {headingText}
          </h2>
          <p className="text-[11px] sm:text-xs text-[#667085] mt-0.5 leading-normal">
            {geoSummaryText}
          </p>
        </header>

        <div className="rounded-xl border border-dashed border-[#D9DEE5] bg-[#F8FAFC] p-4 sm:p-6 text-center">
          <div className="mx-auto grid h-8 w-8 place-items-center rounded-lg bg-blue-50 text-[#2563EB] mb-2">
            <HelpCircle className="h-4 w-4" />
          </div>
          <h3 className="text-xs sm:text-sm font-bold text-[#081C2C]">
            Questions Available in Scanned Pages Viewer
          </h3>
          <p className="mt-1 text-[11px] sm:text-xs text-[#64748B] max-w-md mx-auto leading-normal">
            Examination questions are available in the scanned pages viewer on the left.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="extracted-questions-card rounded-2xl border border-[#D9DEE5] bg-white p-3.5 sm:p-5 shadow-paper space-y-4" aria-labelledby="extracted-questions-heading">
      {/* Clean minimalist header matching MPC Questions UI */}
      <header className="border-b border-[#D9DEE5] pb-3">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <h2 id="extracted-questions-heading" className="text-sm sm:text-base font-bold text-[#081C2C] truncate">
              {headingText}
            </h2>
            <p className="text-[11px] sm:text-xs text-[#667085] mt-0.5 leading-normal line-clamp-2">
              {geoSummaryText}
            </p>
          </div>

          <button
            type="button"
            onClick={handleCopyFull}
            className="inline-flex items-center gap-1 rounded-md border border-[#D9DEE5] bg-white px-2.5 py-1 font-mono text-[11px] font-bold text-[#081C2C] shadow-2xs hover:bg-[#F8FAFC] hover:border-[#081C2C] transition-all cursor-pointer shrink-0"
            title="Copy questions"
          >
            {copiedAll ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5 text-[#667085]" />}
            <span>{copiedAll ? "COPIED" : "COPY"}</span>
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
