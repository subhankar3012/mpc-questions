import { ArrowUpRight, BookOpen, Download } from "lucide-react";
import { Link } from "react-router-dom";
import type { SyllabusRecord } from "@/services/syllabusService";

export interface SyllabusPostCardProps {
  syllabus: SyllabusRecord;
}

/**
 * Instagram-style Syllabus post card matching QuestionPostCard:
 * 1. Slim 48px post header (monochrome department badge + Sem/Level + subtle PDF/curriculum icon)
 * 2. Large edge-to-edge typographic cover placeholder (4:5 mobile, 4:3 desktop) with regulation pill
 * 3. Clean 16px caption footer (medium-weight syllabus title, metadata, Open syllabus link + PDF)
 */
export function SyllabusPostCard({ syllabus }: SyllabusPostCardProps) {
  const syllabusPath = `/syllabus/${encodeURIComponent(syllabus.slug || syllabus.id)}`;
  const deptShort = syllabus.course?.shortName || syllabus.department?.name || "MPC";
  const deptFull = syllabus.course?.name || syllabus.department?.name || "MPC Autonomous College";
  const level = syllabus.course?.courseTypeId || "UG";
  const semLabel = syllabus.semester ? `Sem ${syllabus.semester}` : "All Semesters";
  const semSpanLabel = syllabus.semester
    ? `${level} · Sem ${syllabus.semester}`
    : level === "PG"
      ? "PG · Sem 1–4"
      : "UG · Sem 1–8";
  const frameworkLabel =
    Number(syllabus.regulationYear) >= 2024 ? "NEP-2020" : "CBCS";
  const regLabel = syllabus.regulationYear ? `${syllabus.regulationYear}` : frameworkLabel;
  const footerFileLabel = syllabus.fileSize ? `${syllabus.fileSize} · PDF` : "PDF";

  const metaParts = [
    syllabus.regulationYear ? `${syllabus.regulationYear} Regulation` : "Official Curriculum",
    level,
    syllabus.semester ? `Sem ${syllabus.semester}` : null,
    syllabus.fileSize ? syllabus.fileSize : null,
  ].filter(Boolean);

  return (
    <article className="group flex flex-col overflow-hidden rounded-[12px] border border-[#D9DEE5] bg-white transition-colors duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[#081C2C]/35">
      {/* 1. Slim 48px Post Header */}
      <div className="flex h-12 items-center justify-between gap-2 border-b border-[#D9DEE5] px-4">
        <div className="flex min-w-0 items-center gap-2">
          <span className="inline-flex shrink-0 items-center rounded-[4px] bg-[#081C2C] px-2 py-0.5 font-mono text-[11px] font-medium text-white">
            {deptShort}
          </span>
          <span className="truncate font-mono text-xs font-medium text-[#475569]">
            {semLabel}
          </span>
        </div>

        {syllabus.fileUrl && (
          <a
            href={syllabus.fileUrl}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Download ${syllabus.title} PDF`}
            title="Download PDF"
            className="grid h-8 w-8 shrink-0 place-items-center rounded-[8px] border border-transparent text-[#64748B] transition-colors duration-200 hover:border-[rgba(8,28,44,0.1)] hover:bg-[#F7F7F4] hover:text-[#0F172A]"
          >
            <Download className="h-4 w-4" strokeWidth={1.5} />
          </a>
        )}
      </div>

      {/* 2. Authentic Academic Document Sheet Preview */}
      <Link
        to={syllabusPath}
        aria-label={syllabus.title}
        className="relative flex w-full items-stretch justify-center overflow-hidden border-b border-[rgba(8,28,44,0.06)] bg-[#EFECE6] p-4 text-left aspect-[4/5] md:aspect-[4/3]"
      >
        <div className="relative flex w-full flex-1">
          {/* Stacked-sheet offset layer behind the cover */}
          <div
            aria-hidden="true"
            className="absolute inset-0 translate-x-1 translate-y-1 rounded-[8px] border border-[rgba(8,28,44,0.08)] bg-[#F6F4EE]"
          />

          {/* Crisp Printed Document Cover Sheet */}
          <div
            className="relative flex w-full flex-1 flex-col justify-between overflow-hidden rounded-[8px] border border-[rgba(8,28,44,0.10)] bg-[#FCFBF9] p-4 transition-[transform,border-color] duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:-translate-y-[1px] group-hover:border-[rgba(8,28,44,0.20)]"
            style={{
              backgroundImage:
                "repeating-linear-gradient(to bottom, transparent 0px, transparent 23px, rgba(8, 28, 44, 0.04) 23px, rgba(8, 28, 44, 0.04) 24px)",
            }}
          >
            {/* Monochrome Folded Top-Right Corner (Dog-ear) + PDF Badge */}
            <div aria-hidden="true" className="pointer-events-none absolute top-0 right-0 flex items-start">
              <span className="mt-2 mr-1.5 rounded-[4px] border border-[rgba(8,28,44,0.10)] bg-[#F7F7F4] px-1.5 py-0.5 font-mono text-[9px] font-medium tracking-wider text-[#475569]">
                PDF
              </span>
              <svg
                width="20"
                height="20"
                viewBox="0 0 20 20"
                fill="none"
                className="shrink-0 text-[#CBD5E1]"
              >
                <path d="M0 0L20 20H0V0Z" fill="#EFECE6" />
                <path
                  d="M0 0V20H20"
                  stroke="rgba(8,28,44,0.12)"
                  strokeWidth="1"
                  fill="none"
                />
              </svg>
            </div>

            {/* Top Document Header */}
            <div className="flex items-center gap-2 pr-14">
              <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-[6px] border border-[rgba(8,28,44,0.10)] bg-white text-[#0F172A]">
                <BookOpen className="h-3.5 w-3.5" strokeWidth={1.5} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-[#475569]">
                  M.P.C. AUTONOMOUS COLLEGE
                </p>
              </div>
              <span className="shrink-0 rounded-[4px] border border-[rgba(8,28,44,0.10)] bg-white px-1.5 py-0.5 font-mono text-[10px] font-medium text-[#0F172A]">
                {regLabel}
              </span>
            </div>

            {/* Center Syllabus Title Block */}
            <div className="my-auto py-3">
              <h3 className="line-clamp-2 font-serif text-[16px] sm:text-[17px] font-medium leading-snug tracking-tight text-[#0F172A] transition-colors duration-[180ms] ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:text-[#1D4ED8]">
                {syllabus.title}
              </h3>

              <p className="mt-1 truncate text-xs text-[#475569]">
                {deptFull}
              </p>

              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center rounded-[4px] border border-[rgba(8,28,44,0.08)] bg-white px-2 py-0.5 font-mono text-[10px] font-medium text-[#334155]">
                  {semSpanLabel}
                </span>
                <span className="inline-flex items-center rounded-[4px] border border-[rgba(8,28,44,0.08)] bg-white px-2 py-0.5 font-mono text-[10px] font-medium text-[#334155]">
                  {frameworkLabel}
                </span>
              </div>
            </div>

            {/* Bottom Document Footer Strip */}
            <div className="flex items-center justify-between gap-2 border-t border-[rgba(8,28,44,0.08)] pt-2.5 font-mono text-[10px] text-[#64748B]">
              <span className="uppercase tracking-[0.08em]">CURRICULUM &amp; SYLLABUS</span>
              <span className="shrink-0 font-medium text-[#475569]">{footerFileLabel}</span>
            </div>
          </div>
        </div>
      </Link>

      {/* 3. Clean Caption Footer (16px padding) */}
      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <Link
            to={syllabusPath}
            className="block text-[15px] font-semibold leading-snug text-[#081C2C] transition-colors duration-200 group-hover:text-[#2563EB] line-clamp-2"
          >
            {syllabus.title}
          </Link>
          <p className="mt-1.5 font-mono text-xs text-[#64748B] truncate">
            {metaParts.join(" · ")}
          </p>
        </div>

        <div className="mt-3 flex items-center justify-between border-t border-[#D9DEE5] pt-3">
          <Link
            to={syllabusPath}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline"
          >
            <span>Open syllabus</span>
            <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
          </Link>

          {syllabus.fileUrl ? (
            <a
              href={syllabus.fileUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="font-mono text-[11px] font-medium text-[#64748B] hover:text-[#0F172A]"
            >
              Download PDF
            </a>
          ) : (
            <span className="font-mono text-[11px] text-[#64748B]">
              {syllabus.pageCount ? `${syllabus.pageCount} pages` : "Curriculum"}
            </span>
          )}
        </div>
      </div>
    </article>
  );
}
