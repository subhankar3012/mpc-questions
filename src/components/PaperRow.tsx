import { ArrowRight, FileText } from "lucide-react";
import { Link } from "react-router-dom";
import { paperUrl } from "@/lib/format";
import type { QuestionPaper } from "@/types";
import { cn } from "@/utils/cn";

/** Clean, information-dense document row */
export function PaperRow({
  paper,
  showCollege = true,
  actionText = "View →",
}: {
  paper: QuestionPaper;
  showCollege?: boolean;
  actionText?: string;
}) {
  const collegeCode = paper.college || "MPC";
  const hierarchyLine = showCollege
    ? `${collegeCode} · ${paper.course} · Semester ${paper.semester}`
    : `${paper.course} · Semester ${paper.semester}`;
  const examLine = `${paper.year} · ${paper.examType}`;

  return (
    <li className="list-none">
      <Link
        to={paperUrl(paper)}
        className="group flex items-center justify-between gap-4 px-4 py-3.5 sm:px-5 sm:py-4 transition-colors hover:bg-black/[0.02] focus-visible:bg-black/[0.02]"
      >
        <div className="flex items-start gap-3 min-w-0">
          <span className="grid h-8 w-8 shrink-0 place-items-center rounded bg-black/5 text-ink-soft group-hover:text-brand transition-colors mt-0.5" aria-hidden>
            <FileText className="h-4 w-4" />
          </span>
          <div className="min-w-0">
            <h3 className="truncate text-[15px] font-semibold tracking-tight text-ink group-hover:text-brand transition-colors">
              {paper.subject}
            </h3>
            <p className="mt-0.5 truncate text-xs text-ink-soft">
              {hierarchyLine}
            </p>
            <p className="truncate text-xs text-muted">
              {examLine}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-1 text-xs font-semibold text-brand group-hover:text-brand-dark transition-colors">
          <span>{actionText}</span>
          <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
        </div>
      </Link>
    </li>
  );
}

export function PaperList({
  papers,
  className,
  showCollege = true,
  actionText = "View →",
}: {
  papers: QuestionPaper[];
  className?: string;
  showCollege?: boolean;
  actionText?: string;
}) {
  return (
    <ul className={cn("divide-y divide-line rounded-md border border-line bg-white shadow-xs overflow-hidden", className)}>
      {papers.map((p) => (
        <PaperRow key={p.id} paper={p} showCollege={showCollege} actionText={actionText} />
      ))}
    </ul>
  );
}
