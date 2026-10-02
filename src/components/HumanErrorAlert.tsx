import { AlertCircle, RefreshCw, WifiOff, X } from "lucide-react";
import { normalizeError, type ErrorContext, type NormalizedError } from "@/lib/errorHandler";
import { cn } from "@/utils/cn";

interface HumanErrorAlertProps {
  error: NormalizedError | unknown;
  context?: ErrorContext;
  onRetry?: () => void;
  onDismiss?: () => void;
  className?: string;
  compact?: boolean;
}

/**
 * HumanErrorAlert
 * Renders normalized, human-safe error banners across the application.
 * Guaranteed to NEVER expose stack traces, database internals, SQL, or raw error messages.
 */
export function HumanErrorAlert({
  error,
  context,
  onRetry,
  onDismiss,
  className,
  compact = false,
}: HumanErrorAlertProps) {
  if (!error) return null;

  const normalized: NormalizedError =
    error && typeof error === "object" && "referenceId" in error && "title" in error
      ? (error as NormalizedError)
      : normalizeError(error, context);

  const isNetwork = normalized.category === "NETWORK_ERROR";
  const isRateLimit = normalized.category === "RATE_LIMITED";

  return (
    <div
      role="alert"
      className={cn(
        "relative rounded-xl border transition-all text-left",
        isRateLimit
          ? "border-amber-200 bg-amber-50/90 text-amber-950"
          : "border-rose-200 bg-rose-50/90 text-rose-950",
        compact ? "p-3 sm:p-3.5" : "p-4 sm:p-5",
        className
      )}
    >
      <div className="flex items-start gap-3">
        <div
          className={cn(
            "grid shrink-0 place-items-center rounded-lg",
            compact ? "h-7 w-7" : "h-8 w-8",
            isRateLimit ? "bg-amber-100 text-amber-700" : "bg-rose-100 text-rose-700"
          )}
        >
          {isNetwork ? (
            <WifiOff className={compact ? "h-3.5 w-3.5" : "h-4 w-4"} aria-hidden="true" />
          ) : (
            <AlertCircle className={compact ? "h-3.5 w-3.5" : "h-4 w-4"} aria-hidden="true" />
          )}
        </div>

        <div className="flex-1 min-w-0 pr-4">
          <h4
            className={cn(
              "font-bold tracking-tight text-[#081C2C]",
              compact ? "text-xs" : "text-sm"
            )}
          >
            {normalized.title}
          </h4>
          <p
            className={cn(
              "mt-0.5 text-[#4B5563] leading-relaxed",
              compact ? "text-[11px]" : "text-xs"
            )}
          >
            {normalized.message}
          </p>

          {/* Reference ID for unexpected / internal issues */}
          {normalized.referenceId && (normalized.category === "INTERNAL_ERROR" || normalized.category === "SERVICE_UNAVAILABLE" || normalized.category === "UPLOAD_FAILED") && (
            <p className="mt-1 font-mono text-[10px] text-[#6B7280]">
              Reference: <span className="font-semibold text-[#374151]">{normalized.referenceId}</span>
            </p>
          )}

          {/* Action button if retryable */}
          {onRetry && normalized.canRetry && (
            <div className="mt-3">
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#081C2C] px-3 py-1.5 font-mono text-xs font-bold text-white shadow-2xs hover:bg-[#2563EB] transition-colors cursor-pointer"
              >
                <RefreshCw className="h-3 w-3" />
                <span>{normalized.actionLabel || "Try Again"}</span>
              </button>
            </div>
          )}
        </div>

        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss alert"
            className="shrink-0 p-1 text-[#6B7280] hover:text-[#111827] rounded-md transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
