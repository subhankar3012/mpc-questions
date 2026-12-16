import { ArrowUpRight, Bookmark, BookmarkCheck, FileText } from "lucide-react";
import { Link } from "react-router-dom";
import { ResilientImage } from "@/components/ResilientImage";
import type { QuestionPaper } from "@/types";
import { formatStandardPostTitle } from "@/lib/postNaming";
import { resolvePageSrc } from "@/lib/paperImage";
import { cn } from "@/utils/cn";

export interface QuestionPostCardProps {
  post: QuestionPaper;
  isSaved?: boolean;
  onToggleSave?: (post: QuestionPaper) => void;
  compact?: boolean;
  priority?: boolean;
}

/**
 * Instagram-style Question Paper post card:
 * 1. Slim 48px post header (monochrome department badge + Sem + bookmark toggle)
 * 2. Large edge-to-edge paper scan (4:5 mobile, 4:3 desktop) with 1/N pill
 * 3. Clean 16px caption footer (sentence-case medium title, subtle metadata, Open paper link)
 */
export function QuestionPostCard({
  post,
  isSaved = false,
  onToggleSave,
  priority = false,
}: QuestionPostCardProps) {
  const postPath = `/questions/${encodeURIComponent(post.slug || post.id)}`;
  const rawThumb = post.pages?.[0]
    ? resolvePageSrc(post.pages[0], {
        subject: post.paperName || post.subject || post.title,
        subjectShort: post.subjectShort || post.subject || post.course,
        course: post.course,
        semester: Number(post.semester) || 1,
        year: Number(post.year) || new Date().getFullYear(),
        examType: String(post.examType || "Semester"),
      })
    : "";
  const pageCount = post.pageCount || post.pages?.length || 1;
  const displayTitle =
    post.title ||
    formatStandardPostTitle({
      courseShortName: post.course,
      semester: post.semester,
      subjectName: post.paperName || post.subject,
      paperCode: post.paperCode,
      examType: String(post.examType),
      examYear: post.year,
    });

  const metaParts = [
    String(post.year),
    String(post.examType || "Semester"),
    post.paperCode ? post.paperCode : null,
  ].filter(Boolean);

  return (
    <article className="group flex flex-col overflow-hidden rounded-[12px] border border-[#D9DEE5] bg-white transition-colors duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] hover:border-[#081C2C]/35">
      {/* 1. Slim 48px Post Header */}
      <div className="flex h-12 items-center justify-between gap-2 border-b border-[#D9DEE5] px-4">
        <div className="flex min-w-0 items-center gap-2">
          <span className="inline-flex shrink-0 items-center rounded-[4px] bg-[#081C2C] px-2 py-0.5 font-mono text-[11px] font-medium text-white">
            {post.course}
          </span>
          <span className="shrink-0 font-mono text-xs font-medium text-[#475569]">
            Sem {post.semester}
          </span>
        </div>

        {onToggleSave && (
          <button
            type="button"
            onClick={() => onToggleSave(post)}
            aria-label={isSaved ? "Remove from saved papers" : "Save question paper"}
            aria-pressed={isSaved}
            className={cn(
              "grid h-8 w-8 place-items-center rounded-[8px] border transition-colors duration-200 cursor-pointer",
              isSaved
                ? "border-[#1D4ED8]/30 bg-[#EFF6FF] text-[#1D4ED8]"
                : "border-transparent text-[#64748B] hover:border-[rgba(8,28,44,0.1)] hover:bg-[#F7F7F4] hover:text-[#0F172A]"
            )}
          >
            {isSaved ? (
              <BookmarkCheck className="h-4 w-4" strokeWidth={1.5} />
            ) : (
              <Bookmark className="h-4 w-4" strokeWidth={1.5} />
            )}
          </button>
        )}
      </div>

      {/* 2. Large Edge-to-Edge Paper Image */}
      <Link
        to={postPath}
        className="relative block w-full overflow-hidden bg-[#F7F7F4] aspect-[4/5] md:aspect-[4/3]"
        aria-label={displayTitle}
      >
        {rawThumb ? (
          <ResilientImage
            src={rawThumb}
            alt={`${post.paperName || post.subject} (${post.year}) scan`}
            width={600}
            height={750}
            loading={priority ? "eager" : "lazy"}
            fetchPriority={priority ? "high" : "auto"}
            className="h-full w-full object-cover object-top transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.015]"
          />
        ) : (
          <div className="flex h-full w-full flex-col justify-between bg-[#F7F7F4] p-4 text-left">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] font-medium text-[#64748B]">
                MPC Autonomous College
              </span>
              <FileText className="h-4 w-4 text-[#94A3B8]" strokeWidth={1.5} />
            </div>
            <div>
              <p className="font-mono text-xs font-medium text-[#64748B]">
                {post.paperCode || `${post.course} · Sem ${post.semester}`}
              </p>
              <p className="mt-1 line-clamp-2 text-sm font-medium text-[#0F172A]">
                {post.paperName || post.subject}
              </p>
            </div>
          </div>
        )}

        <span className="absolute right-3 top-3 rounded-[6px] bg-[#0F172A]/80 px-2 py-0.5 font-mono text-[11px] font-medium text-white backdrop-blur-[4px]">
          1 / {pageCount}
        </span>
      </Link>

      {/* 3. Clean Caption Footer (16px padding) */}
      <div className="flex flex-1 flex-col justify-between p-4">
        <div>
          <Link
            to={postPath}
            className="block text-[15px] font-semibold leading-snug text-[#081C2C] transition-colors duration-200 group-hover:text-[#2563EB] line-clamp-2"
          >
            {displayTitle}
          </Link>
          <p className="mt-1.5 font-mono text-xs text-[#64748B] truncate">
            {metaParts.join(" · ")}
          </p>
          {post.matchedSnippet && (
            <p className="mt-1.5 truncate text-xs text-[#475569] italic">
              Matched in question: “{post.matchedSnippet}”
            </p>
          )}
        </div>

        <div className="mt-3 flex items-center justify-between border-t border-[#D9DEE5] pt-3">
          <Link
            to={postPath}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#2563EB] hover:underline"
          >
            <span>Open paper</span>
            <ArrowUpRight className="h-3.5 w-3.5" strokeWidth={1.5} />
          </Link>

          <span className="font-mono text-[11px] text-[#64748B]">
            {pageCount} {pageCount === 1 ? "page" : "pages"}
          </span>
        </div>
      </div>
    </article>
  );
}
