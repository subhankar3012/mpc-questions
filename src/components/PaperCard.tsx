import { FileText } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@/utils/cn";

/** Compact metadata card used where rows don't fit (mobile tables, admin cards) */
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
    <div className={cn("rounded-md border border-line bg-white p-3.5 shadow-2xs", className)}>
      <div className="flex items-start gap-2.5">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded bg-black/5 text-ink-soft mt-0.5" aria-hidden>
          <FileText className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <p className="truncate text-xs font-semibold text-ink">{title}</p>
            {badge}
          </div>
          <p className="text-xs text-ink-soft">{meta}</p>
          {sub && <div className="mt-0.5 text-[11px] text-muted">{sub}</div>}
        </div>
      </div>
      {actions && <div className="mt-3 flex flex-wrap gap-1.5 border-t border-line/60 pt-2">{actions}</div>}
    </div>
  );
}
