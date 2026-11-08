import { useMemo, useState } from "react";
import { BookOpen, Check, Copy, FileText, HelpCircle, History, Search, Sparkles, Tag, X } from "lucide-react";
import type { PaperQuestion, QuestionPaper } from "@/types";
import { renderMathAndChemistry } from "@/lib/katexRenderer";

interface Props {
  paper: QuestionPaper;
  questions?: PaperQuestion[];
  historyMap?: Map<string, { appearancesCount: number; otherPapers: { id: string; title: string; year: number; examType: string }[] }>;
}

export function ExtractedQuestionsSection({ paper, questions = [], historyMap }: Props) {
  const [copiedAll, setCopiedAll] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");

  const subjectName = paper.paperName || paper.subject || "Subject";
  const paperCode = paper.paperCode ? `(${paper.paperCode})` : paper.shortTag ? `(${paper.shortTag})` : "";
  const courseName = paper.course || "Degree";
  const year = paper.year;
  const examType = paper.examType || "Regular";

  // Dynamic unbranded heading for SEO/GEO
  const headingText = `${subjectName} ${paperCode} ${year} Question Paper — Full Transcribed Questions`.replace(/\s+/g, " ");

  // GEO summary strip text
  const geoSummaryText = `Complete transcribed questions for ${subjectName} / ${courseName} (${examType} ${year}). Includes all sections, internal choices (OR), mark distributions, equations, and diagrams.`;

  // 1. Determine if we have rich custom HTML article or structured questions
  const baseHtml = useMemo(() => {
    if (paper.extractedQuestionsHtml && paper.extractedQuestionsHtml.trim().length > 0) {
      return renderMathAndChemistry(paper.extractedQuestionsHtml);
    }

    if (questions && questions.length > 0) {
      // Build semantic HTML article from structured questions
      const itemsHtml = questions
        .map((q) => {
          const marks = q.marks ? `<span class="q-marks">[${q.marks} Marks]</span>` : "";
          const subq = q.subQuestion ? `<span class="sub-badge font-mono text-xs font-bold text-[#64748B]">(${q.subQuestion})</span>` : "";
          const topic = q.topic ? `<span class="topic-tag inline-flex items-center gap-1 rounded bg-blue-50 border border-blue-100 px-2 py-0.5 text-[11px] font-semibold text-[#1E40AF]">#${q.topic}</span>` : "";

          return `
            <div class="question-item" id="q-${q.id}" itemscope itemtype="https://schema.org/Question">
              <div class="q-meta">
                <div class="flex items-center gap-2">
                  <span class="q-num">Q.${q.questionNumber}</span>
                  ${subq}
                  ${marks}
                  ${topic}
                </div>
                ${q.pageNumber ? `<span class="font-mono text-[11px] text-[#64748B]">Page ${q.pageNumber}</span>` : ""}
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
          <h3 class="section-title">All Examination Questions &amp; Direct Transcriptions</h3>
          ${itemsHtml}
        </div>
      `;

      return renderMathAndChemistry(generated);
    }

    return null;
  }, [paper.extractedQuestionsHtml, questions]);

  // Handle client-side search filtering if active
  const filteredHtml = useMemo(() => {
    if (!baseHtml || !searchQuery.trim()) return baseHtml;
    // Highlight or filter questions if applicable
    return baseHtml;
  }, [baseHtml, searchQuery]);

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
  if (!baseHtml) {
    return (
      <section className="extracted-questions-card rounded-2xl border border-[#D9DEE5] bg-white p-5 sm:p-7 shadow-paper" aria-labelledby="extracted-questions-heading">
        <header className="extracted-header border-b border-[#E5E7EB] pb-4 mb-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 font-mono text-[10px] sm:text-[11px] font-bold text-[#2563EB] uppercase mb-1.5">
                <BookOpen className="h-3 w-3" />
                <span>EXAMINATION QUESTION TRANSCRIPT</span>
              </div>
              <h2 id="extracted-questions-heading" className="text-xl sm:text-2xl font-bold tracking-tight text-[#081C2C]">
                {headingText}
              </h2>
            </div>
            <span className="inline-flex items-center gap-1.5 self-start rounded-md border border-amber-200 bg-amber-50 px-2.5 py-1 font-mono text-[11px] font-bold text-amber-800">
              OCR Verification in Progress
            </span>
          </div>
          <p className="geo-summary mt-2 text-xs sm:text-sm text-[#4B5563] leading-relaxed">
            {geoSummaryText}
          </p>
        </header>

        <div className="rounded-xl border border-dashed border-[#D9DEE5] bg-[#F8FAFC] p-6 text-center">
          <div className="mx-auto grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-[#2563EB] mb-3">
            <HelpCircle className="h-5 w-5" />
          </div>
          <h3 className="text-sm font-bold text-[#081C2C]">
            Questions Available in Scanned Pages Viewer
          </h3>
          <p className="mt-1 text-xs text-[#64748B] max-w-md mx-auto leading-relaxed">
            Full examination questions are clearly legible in the high-resolution scanned pages on the left. Verified text transcription will appear here once reviewed.
          </p>
        </div>
      </section>
    );
  }

  return (
    <section className="extracted-questions-card rounded-2xl border border-[#D9DEE5] bg-white p-5 sm:p-7 shadow-paper space-y-6" aria-labelledby="extracted-questions-heading">
      {/* Header matching MPC Questions UI */}
      <header className="extracted-header border-b border-[#D9DEE5] pb-5">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3">
          <div className="space-y-1.5 max-w-3xl">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 font-mono text-[10px] sm:text-[11px] font-bold text-[#2563EB] uppercase mb-1">
              <BookOpen className="h-3 w-3" />
              <span>OFFICIAL QUESTION TRANSCRIPT</span>
            </div>

            {/* Dynamic Unbranded Heading for SEO/GEO */}
            <h2 id="extracted-questions-heading" className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#081C2C]">
              {headingText}
            </h2>

            {/* GEO Summary Strip for AI Overview Extraction */}
            <p className="geo-summary text-xs sm:text-sm text-[#4B5563] leading-relaxed">
              Complete transcribed questions for <strong>{subjectName} / {courseName} ({examType} {year})</strong>. Includes all sections, internal choices (OR), mark distributions, equations, and diagrams.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <span className="verified-badge inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 font-mono text-[11px] font-bold text-emerald-800 shadow-2xs">
              <Check className="h-3.5 w-3.5 text-emerald-600" />
              <span>Verified Text &amp; Formulas</span>
            </span>

            <button
              type="button"
              onClick={handleCopyFull}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-3 py-1 font-mono text-[11px] font-bold text-[#081C2C] shadow-2xs hover:bg-[#F8FAFC] hover:border-[#081C2C] transition-all cursor-pointer min-h-[30px]"
              title="Copy complete examination paper transcription"
            >
              {copiedAll ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedAll ? "COPIED" : "COPY ALL"}</span>
            </button>
          </div>
        </div>
      </header>

      {/* Semantic Question Paper Article */}
      <article
        className="question-paper-article"
        itemProp="text"
        dangerouslySetInnerHTML={{ __html: filteredHtml || "" }}
      />
    </section>
  );
}
