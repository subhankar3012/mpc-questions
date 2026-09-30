import { FileText } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/utils/cn";

/** Compact metadata card used in mobile views and admin moderation lists */
export function PaperCard({
  title,
  meta,
  sub,
  actions,
  badge,
  className,
}: {
  title: string;
  meta: string;
  sub?: ReactNode;
  actions?: ReactNode;
  badge?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "rounded-xl border border-line bg-surface p-4 transition-all duration-150 hover:border-line-strong hover:shadow-subtle",
        className,
      )}
    >
      <div className="flex items-start gap-3">
        <span
          className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-blue-50 text-academic-blue mt-0.5"
          aria-hidden="true"
        >
          <FileText className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center justify-between gap-2">
            <p className="truncate text-sm font-bold text-navy">{title}</p>
            {badge}
          </div>
          <p className="text-xs text-ink-secondary mt-0.5">{meta}</p>
          {sub && <div className="mt-1 text-xs text-ink-muted">{sub}</div>}
        </div>
      </div>
      {actions && (
        <div className="mt-3.5 flex flex-wrap items-center justify-end gap-2 border-t border-line/60 pt-2.5">
          {actions}
        </div>
      )}
    </div>
  );
}
