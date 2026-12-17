import { motion } from "framer-motion";
import { AlertCircle, FileQuestion, RefreshCw, RotateCcw, Upload, WifiOff } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ApiError } from "@/services/questionPaperService";
import { normalizeError, type NormalizedError } from "@/lib/errorHandler";
import { cn } from "@/utils/cn";

/**
 * Section 22: Useful Empty State
 * "No question papers found"
 * "Try changing your filters or upload a missing paper."
 * [Clear Filters] [Upload a Paper]
 */
export function EmptyState({
  title = "No question papers found",
  message = "Try changing your filters or upload a missing paper to help fellow students.",
  actionTo = "/upload",
  actionLabel = "Upload a Paper",
  onSecondaryAction,
  secondaryActionLabel = "Clear Filters",
}: {
  title?: string;
  message?: string;
  actionTo?: string;
  actionLabel?: string;
  onSecondaryAction?: () => void;
  secondaryActionLabel?: string;
}) {
  return (
    <motion.div
      data-nosnippet=""
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
      className="rounded-[12px] border border-[#D9DEE5] bg-white p-8 sm:p-10 text-center"
    >
      <div className="mx-auto mb-3.5 grid h-11 w-11 place-items-center rounded-[10px] border border-[#D9DEE5] bg-[#F7F7F4] text-[#2563EB]">
        <FileQuestion className="h-5 w-5" strokeWidth={1.5} aria-hidden="true" />
      </div>

      <h3 className="text-base font-semibold text-[#081C2C]">{title}</h3>
      <p className="mt-1.5 text-xs text-[#64748B] max-w-sm mx-auto leading-relaxed">
        {message}
      </p>

      <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
        {onSecondaryAction && (
          <button
            type="button"
            onClick={onSecondaryAction}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[8px] border border-[#D9DEE5] bg-white px-4 py-2 text-xs font-medium text-[#081C2C] hover:border-[#081C2C]/40 hover:bg-[#F7F7F4] transition-colors cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[#64748B]" strokeWidth={1.5} />
            <span>{secondaryActionLabel}</span>
          </button>
        )}

        <Link
          to={actionTo}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-[8px] bg-[#081C2C] px-4 py-2 text-xs font-medium text-white hover:bg-[#2563EB] transition-colors"
        >
          <Upload className="h-3.5 w-3.5" strokeWidth={1.5} />
          <span>{actionLabel}</span>
        </Link>
      </div>
    </motion.div>
  );
}

/**
 * Section 23: Professional Human-Safe Error State
 * Maps all technical errors through the centralized normalization system.
 * Zero raw database or exception messages visible to users.
 */
export function ErrorState({
  error,
  context = "general",
  title: customTitle,
  message: customMessage,
  onRetry,
  className,
}: {
  error?: Error | null | unknown | NormalizedError;
  context?: import("@/lib/errorHandler").ErrorContext;
  title?: string;
  message?: string;
  onRetry?: () => void;
  className?: string;
}) {
  const normalized: NormalizedError =
    error && typeof error === "object" && "referenceId" in error && "title" in error
      ? (error as NormalizedError)
      : normalizeError(error, context);

  const displayTitle = customTitle || normalized.title;
  const displayMessage = customMessage || normalized.message;
  const isNetwork = normalized.category === "NETWORK_ERROR";

  return (
    <div
      data-nosnippet=""
      role="alert"
      className={cn(
        "rounded-2xl border border-line bg-surface p-8 text-center shadow-xs",
        className
      )}
    >
      <div className="mx-auto mb-3.5 grid h-12 w-12 place-items-center rounded-xl bg-danger-soft text-danger">
        {isNetwork ? <WifiOff className="h-6 w-6" /> : <AlertCircle className="h-6 w-6" />}
      </div>

      <h3 className="text-base font-bold text-navy">{displayTitle}</h3>
      <p className="mt-1 text-xs text-ink-muted max-w-sm mx-auto leading-relaxed">
        {displayMessage}
      </p>

      {normalized.referenceId && (normalized.category === "INTERNAL_ERROR" || normalized.category === "SERVICE_UNAVAILABLE") && (
        <p className="mt-2 font-mono text-[10px] text-ink-muted/80">
          Reference: <span className="font-semibold text-ink-muted">{normalized.referenceId}</span>
        </p>
      )}

      {onRetry && normalized.canRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-5 inline-flex items-center gap-1.5 rounded-lg bg-academic-blue px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-academic-blue-dark transition-colors cursor-pointer"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          <span>{normalized.actionLabel || "Try Again"}</span>
        </button>
      )}
    </div>
  );
}

/**
 * Section 21: Proper Skeleton Loading States
 * Subject skeleton, Metadata skeleton, Action skeleton
 */
export function PaperRowSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="space-y-3" aria-busy="true" aria-label="Loading papers">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="rounded-xl border border-line bg-surface p-4 sm:p-5 shadow-xs flex items-center justify-between gap-4"
        >
          <div className="flex items-start gap-3 w-full max-w-md">
            <div className="skeleton h-8 w-8 shrink-0 rounded-lg" />
            <div className="flex-1 space-y-2">
              <div className="skeleton h-4 w-3/5 rounded" />
              <div className="skeleton h-3 w-2/5 rounded" />
            </div>
          </div>
          <div className="hidden sm:flex items-center gap-2 shrink-0">
            <div className="skeleton h-7 w-16 rounded-md" />
            <div className="skeleton h-7 w-20 rounded-md" />
          </div>
        </div>
      ))}
    </div>
  );
}

export function CourseCardSkeleton({ count = 1 }: { count?: number }) {
  return (
    <>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="rounded-xl border border-line bg-surface p-5 shadow-xs space-y-3">
          <div className="flex justify-between">
            <div className="skeleton h-5 w-16 rounded" />
            <div className="skeleton h-4 w-20 rounded" />
          </div>
          <div className="skeleton h-4 w-3/4 rounded mt-2" />
          <div className="skeleton h-3 w-1/2 rounded" />
          <div className="pt-4 border-t border-line/60 flex justify-between">
            <div className="skeleton h-3 w-20 rounded" />
            <div className="skeleton h-3 w-14 rounded" />
          </div>
        </div>
      ))}
    </>
  );
}

export function Skeleton({ className, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return <div className={cn("skeleton rounded-md", className)} {...props} />;
}
