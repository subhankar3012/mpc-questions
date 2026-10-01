import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import type { Course } from "@/types";

export function CourseCard({ course, paperCount }: { course: Course; paperCount?: number }) {
  return (
    <Link
      to={`/courses/${course.slug || course.id}`}
      className="group flex flex-col justify-between rounded-md border border-line bg-white p-4 shadow-2xs hover:border-line-strong hover:bg-black/[0.01] transition-colors"
    >
      <div>
        <div className="flex items-center justify-between mb-1.5">
          <span className="text-base font-bold text-ink">{course.code}</span>
          <span className="text-[11px] font-medium text-muted rounded bg-black/5 px-2 py-0.5">
            {course.semesters} Semesters
          </span>
        </div>
        <p className="text-xs text-ink-soft leading-relaxed line-clamp-2">{course.name}</p>
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-line/60 pt-2.5 text-xs">
        <span className="text-muted">
          {paperCount !== undefined ? `${paperCount} paper${paperCount === 1 ? "" : "s"}` : ""}
        </span>
        <span className="font-semibold text-brand flex items-center gap-1 group-hover:underline">
          View Papers <ArrowRight className="h-3 w-3" />
        </span>
      </div>
    </Link>
  );
}
