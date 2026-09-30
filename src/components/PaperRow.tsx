import { ArrowRight, Download, FileText } from "lucide-react";
import { Link } from "react-router-dom";
import { paperUrl } from "@/lib/format";
import type { QuestionPaper } from "@/types";
import { cn } from "@/utils/cn";

interface PaperRowProps {
  paper: QuestionPaper;
  showCollege?: boolean;
}

/**
 * Premium academic document-library row.
 * Adheres strictly to Section 9:
 * ┌──────────────────────────────────────────────────────────────┐
 * │  DBMS                                      2025              │
 * │  BCA • Semester 4 • Regular                                 │
 * │                                                              │
 * │  MPC Autonomous College                    View →  Download │
 * └──────────────────────────────────────────────────────────────┘
 */
export function PaperRow({ paper, showCollege = true }: PaperRowProps) {
  const collegeName =
    paper.collegeId === "mpc" || paper.college === "MPC"
      ? "MPC Autonomous College"
      : paper.college || "MPC Autonomous College";

  const handleDownload = (e: React.MouseEvent) => {
    e.stopPropagation();
    // Simulate instantaneous download or open pdf asset
    const blob = new Blob(
      [
        `%PDF-1.4\n% MPC Autonomous College, Baripada\nSubject: ${paper.subject}\nCourse: ${paper.course} Sem ${paper.semester}\nYear: ${paper.year} (${paper.examType})`,
      ],
      { type: "application/pdf" },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${paper.course}-Sem${paper.semester}-${paper.subjectShort}-${paper.year}.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="group relative rounded-xl border border-line bg-surface p-4 sm:p-5 transition-all duration-150 hover:border-academic-blue/60 hover:shadow-subtle hover:-translate-y-0.5">
      {/* Top line: Subject and Year */}
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-blue-50 text-academic-blue group-hover:bg-academic-blue group-hover:text-white transition-colors">
            <FileText className="h-4 w-4" />
          </div>

          <div className="min-w-0">
            <Link to={paperUrl(paper)} className="focus:outline-none">
              <h3 className="truncate text-[15px] font-bold tracking-tight text-navy group-hover:text-academic-blue transition-colors">
                {paper.subjectShort}
                <span className="ml-2 font-normal text-ink-muted text-xs hidden sm:inline">
                  — {paper.subject}
                </span>
              </h3>
            </Link>

            {/* Course, Semester, Exam Type */}
            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-ink-secondary">
              <span className="font-semibold text-navy">{paper.course}</span>
              <span className="text-ink-faint">•</span>
              <span>Semester {paper.semester}</span>
              <span className="text-ink-faint">•</span>
              <span className="rounded bg-surface-soft px-1.5 py-0.5 text-[11px] font-medium text-ink-muted">
                {paper.examType}
              </span>
            </div>
          </div>
        </div>

        {/* Academic Year Badge */}
        <span className="shrink-0 rounded-md border border-line bg-surface-soft px-2.5 py-1 text-xs font-bold text-navy">
          {paper.year}
        </span>
      </div>

      {/* Bottom line: College Name and Actions */}
      <div className="mt-3.5 flex flex-wrap items-center justify-between gap-3 border-t border-line/60 pt-3">
        <span className="text-xs text-ink-muted font-medium truncate">
          {showCollege ? collegeName : `Semester ${paper.semester} Paper`}
        </span>

        <div className="flex items-center gap-2">
          {/* View Paper action */}
          <Link
            to={paperUrl(paper)}
            className="inline-flex items-center gap-1 rounded-md px-3 py-1.5 text-xs font-semibold text-academic-blue hover:bg-blue-50 transition-colors"
          >
            <span>View Paper</span>
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </Link>

          {/* Download button */}
          <button
            type="button"
            onClick={handleDownload}
            className="inline-flex items-center gap-1 rounded-md border border-line bg-surface px-2.5 py-1.5 text-xs font-medium text-ink-secondary hover:border-line-strong hover:bg-surface-soft hover:text-ink transition-colors shadow-2xs"
            title="Download PDF"
            aria-label={`Download ${paper.subject} PDF`}
          >
            <Download className="h-3.5 w-3.5 text-ink-muted" />
            <span className="hidden xs:inline">Download</span>
          </button>
        </div>
      </div>
    </div>
  );
}

/** Document library list container */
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
    <div className={cn("grid grid-cols-1 gap-3", className)}>
      {papers.map((paper) => (
        <PaperRow key={paper.id} paper={paper} showCollege={showCollege} />
      ))}
    </div>
  );
}
