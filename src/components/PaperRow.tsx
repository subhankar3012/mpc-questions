import { ArrowRight, Bookmark, BookmarkCheck } from "lucide-react";
import { Link } from "react-router-dom";
import { useToast } from "@/components/Toast";
import { useUserLibrary } from "@/hooks/useUserLibrary";
import { paperUrl } from "@/lib/format";
import type { QuestionPaper } from "@/types";
import { cn } from "@/utils/cn";

interface PaperRowProps {
  paper: QuestionPaper;
  showCollege?: boolean;
}

/**
 * Standard Academic Question Paper Row
 * Consistent across Question Bank, Programme Catalogues, and Smart Search
 */
export function PaperRow({ paper, showCollege = true }: PaperRowProps) {
  const { isSaved, toggleSave } = useUserLibrary();
  const toast = useToast();
  const paperSaved = isSaved(paper.id);

  const collegeName =
    paper.collegeId === "mpc" || paper.college === "MPC"
      ? "MPC Autonomous College"
      : paper.college || "MPC Autonomous College";

  const examShort = (paper.examType || "Regular").replace(" Examination", "");

  return (
    <Link
      to={paperUrl(paper)}
      className="group relative flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:px-7 sm:py-5 transition-colors hover:bg-[#F7F7F4] cursor-pointer focus:outline-none focus:bg-[#F7F7F4] block"
    >
      {/* Expandable blue left accent line on hover */}
      <span className="absolute left-0 top-0 bottom-0 w-1 bg-[#2563EB] scale-y-0 group-hover:scale-y-100 transition-transform duration-150 origin-top" />

      <div className="flex items-start sm:items-center gap-4 sm:gap-6 min-w-0">
        {/* Year & Exam Type Column */}
        <div className="shrink-0 text-left sm:text-center w-16">
          <span className="font-mono text-base font-extrabold text-[#081C2C] group-hover:text-[#2563EB] transition-colors block">
            {paper.year}
          </span>
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#667085] block">
            {examShort}
          </span>
        </div>

        {/* Separator Pipe */}
        <div className="hidden sm:block h-9 w-px bg-[#D9DEE5]" />

        {/* Subject Title & Academic Metadata */}
        <div className="min-w-0">
          <h3 className="font-sans text-sm sm:text-lg font-bold text-[#081C2C] group-hover:text-[#2563EB] transition-colors leading-snug line-clamp-2 break-words">
            {paper.paperName || paper.subject}
          </h3>

          <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-xs text-[#667085]">
            <span className="font-bold text-[#081C2C]">{paper.course}</span>
            <span>·</span>
            <span>Semester {paper.semester || 1}</span>
            <span>·</span>
            <span>{paper.year}</span>
            <span>·</span>
            <span className="text-[#2563EB] font-medium">{paper.examType || "Regular"}</span>
            {paper.paperCode && (
              <>
                <span>·</span>
                <span className="text-[#4B5563] font-medium">{paper.paperCode}</span>
              </>
            )}
            {paper.pageCount ? (
              <>
                <span>·</span>
                <span>{paper.pageCount} {paper.pageCount === 1 ? "page" : "pages"}</span>
              </>
            ) : null}
            {showCollege && (
              <>
                <span>·</span>
                <span className="text-[#98A2B3]">{collegeName}</span>
              </>
            )}
          </div>

          <div className="mt-1 text-xs text-[#667085]">
            <span>Uploaded by: </span>
            <span className="font-medium text-[#4B5563]">{paper.uploadedByName || "Student Contributor"}</span>
          </div>
        </div>
      </div>

      {/* Row Actions: Bookmark toggle & View button */}
      <div className="flex items-center gap-2.5 self-end sm:self-center shrink-0">
        <button
          type="button"
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            const nowSaved = toggleSave(paper);
            toast(nowSaved ? "Paper saved to bookmarks" : "Paper removed from bookmarks");
          }}
          className={cn(
            "grid h-8 w-8 place-items-center rounded-lg border transition-colors cursor-pointer",
            paperSaved
              ? "border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]"
              : "border-[#D9DEE5] bg-white text-[#667085] hover:border-[#081C2C] hover:text-[#081C2C]"
          )}
          title={paperSaved ? "Remove from bookmarks" : "Save paper"}
          aria-label={paperSaved ? "Remove from bookmarks" : "Save paper"}
        >
          {paperSaved ? (
            <BookmarkCheck className="h-4 w-4 fill-[#2563EB]" />
          ) : (
            <Bookmark className="h-4 w-4" />
          )}
        </button>

        <span
          className="inline-flex items-center gap-1 rounded-lg bg-[#081C2C] px-3.5 py-1.5 font-mono text-xs font-bold text-white shadow-2xs group-hover:bg-[#2563EB] transition-all"
        >
          <span>VIEW</span>
          <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
        </span>
      </div>
    </Link>
  );
}

/**
 * Unified Question Paper Catalogue List
 * Wraps paper rows into a clean, divide-y paper card
 */
export function PaperList({
  papers,
  className,
  showCollege = true,
}: {
  papers: QuestionPaper[];
  className?: string;
  showCollege?: boolean;
}) {
  return (
    <div
      className={cn(
        "rounded-2xl border border-[#D9DEE5] bg-white divide-y divide-[#D9DEE5] shadow-paper overflow-hidden",
        className
      )}
    >
      {papers.map((paper) => (
        <PaperRow key={paper.id} paper={paper} showCollege={showCollege} />
      ))}
    </div>
  );
}
