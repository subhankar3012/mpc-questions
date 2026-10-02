import { useState } from "react";
import { Link } from "react-router-dom";
import { Check, Copy, ExternalLink, HelpCircle, History, Sparkles, Tag } from "lucide-react";
import type { PaperQuestion } from "@/types";
import { cn } from "@/utils/cn";

interface Props {
  questions: PaperQuestion[];
  paperTitle: string;
  historyMap?: Map<string, { appearancesCount: number; otherPapers: { id: string; title: string; year: number; examType: string }[] }>;
}

export function ExtractedQuestionsSection({ questions, paperTitle, historyMap }: Props) {
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // ignore
    }
  };

  if (!questions || questions.length === 0) {
    return (
      <div className="rounded-2xl border border-[#D9DEE5] bg-white p-6 shadow-paper">
        <div className="flex items-center gap-2.5 text-sm font-bold text-[#081C2C]">
          <HelpCircle className="h-4 w-4 text-[#2563EB]" />
          <span>Extracted Question Text</span>
        </div>
        <p className="mt-2 text-xs text-[#667085] leading-relaxed">
          Questions for this examination paper are currently available in the high-resolution scanned pages above. OCR transcription is actively being verified by student contributors.
        </p>
      </div>
    );
  }

  return (
    <div className="rounded-2xl border border-[#D9DEE5] bg-white p-6 sm:p-8 shadow-paper space-y-6">
      {/* Header */}
      <div className="border-b border-[#D9DEE5] pb-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#2563EB] uppercase mb-2">
              <Sparkles className="h-3 w-3" />
              <span>Crawlable & AI-Readable Question Text</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#081C2C]">
              Extracted Questions ({questions.length})
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <span className="rounded-md border border-[#E5E7EB] bg-[#F7F7F4] px-2.5 py-1 font-mono text-[11px] text-[#667085]">
              OCR-Verified • Academic Archive
            </span>
          </div>
        </div>
        <p className="mt-2 text-xs sm:text-sm text-[#4B5563] leading-relaxed">
          Individual questions transcribed directly from {paperTitle}. Searchable, crawlable, and copyable for academic reference.
        </p>
      </div>

      {/* Questions List */}
      <div className="space-y-4">
        {questions.map((q, idx) => {
          const key = q.id || `q-${idx}`;
          const isCopied = copiedId === key;
          const topicHistory = q.topic && historyMap ? historyMap.get(q.topic.toLowerCase()) : null;

          return (
            <article
              key={key}
              className="group rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] p-4 sm:p-5 transition-all hover:border-[#2563EB] hover:bg-white hover:shadow-subtle"
            >
              {/* Question Top Row: Number, Marks, Topic, Copy */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E5E7EB] pb-3 mb-3">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="font-mono text-sm sm:text-base font-extrabold text-[#081C2C]">
                    Question {q.questionNumber}
                  </h3>

                  {q.marks && (
                    <span className="rounded-md bg-white border border-[#D9DEE5] px-2 py-0.5 font-mono text-[11px] font-bold text-[#2563EB]">
                      [{q.marks} Marks]
                    </span>
                  )}

                  {q.topic && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 border border-blue-100 px-2 py-0.5 text-[11px] font-semibold text-[#1E40AF]">
                      <Tag className="h-2.5 w-2.5" />
                      <span>{q.topic}</span>
                    </span>
                  )}

                  {q.pageNumber && (
                    <span className="font-mono text-[11px] text-[#667085]">
                      Page {q.pageNumber}
                    </span>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => handleCopy(key, `Question ${q.questionNumber}: ${q.questionText}`)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-2.5 py-1 text-[11px] font-mono font-semibold text-[#4B5563] hover:text-[#081C2C] hover:border-[#081C2C] transition-colors cursor-pointer"
                  title="Copy question text"
                >
                  {isCopied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                  <span>{isCopied ? "COPIED" : "COPY"}</span>
                </button>
              </div>

              {/* Question Text */}
              <p className="text-sm sm:text-base text-[#1F2937] font-medium leading-relaxed whitespace-pre-line">
                {q.questionText}
              </p>

              {/* Tags */}
              {q.tags && q.tags.length > 0 && (
                <div className="mt-3 flex flex-wrap items-center gap-1.5">
                  {q.tags.map((tag) => (
                    <span
                      key={tag}
                      className="rounded bg-white border border-[#E5E7EB] px-2 py-0.5 font-mono text-[10px] text-[#6B7280]"
                    >
                      #{tag}
                    </span>
                  ))}
                </div>
              )}

              {/* Repeat / Historical Appearances Section */}
              {topicHistory && topicHistory.otherPapers.length > 0 && (
                <div className="mt-4 rounded-lg border border-amber-200 bg-amber-50/70 p-3 text-xs">
                  <div className="flex items-center gap-1.5 font-bold text-amber-950 mb-1">
                    <History className="h-3.5 w-3.5 text-amber-700" />
                    <span>Appeared in previous papers:</span>
                  </div>
                  <p className="text-amber-900 leading-relaxed mb-2">
                    Similar questions on <strong className="font-semibold">{q.topic}</strong> were asked in{" "}
                    {topicHistory.appearancesCount} catalogued examination session{topicHistory.appearancesCount > 1 ? "s" : ""}:
                  </p>
                  <div className="flex flex-wrap items-center gap-2">
                    {topicHistory.otherPapers.map((op) => (
                      <Link
                        key={op.id}
                        to={`/questions/${op.id}`}
                        className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-amber-900 hover:bg-amber-100 hover:text-amber-950 transition-colors"
                      >
                        <span>{op.year} {op.examType}</span>
                        <ExternalLink className="h-2.5 w-2.5 text-amber-700" />
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </article>
          );
        })}
      </div>
    </div>
  );
}
