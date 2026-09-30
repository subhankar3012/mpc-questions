import { motion } from "framer-motion";
import { AlertTriangle, FileQuestion, RefreshCw, Upload, WifiOff } from "lucide-react";
import type { ReactNode } from "react";
import { ApiError } from "@/services/api";
import { cn } from "@/utils/cn";
import { Button, ButtonLink } from "./Button";

export function EmptyState({
  title = "No question papers found.",
  message = "We don't have a matching paper yet.",
  uploadHref = "/upload",
  showUpload = true,
  actionLabel = "Upload It",
  icon,
  children,
}: {
  title?: string;
  message?: string;
  uploadHref?: string;
  showUpload?: boolean;
  actionLabel?: string;
  icon?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 4 }}
      animate={{ opacity: 1, y: 0 }}
      className="rounded-md border border-line bg-white px-5 py-10 text-center"
    >
      <div className="mx-auto mb-3 grid h-10 w-10 place-items-center rounded bg-black/5 text-muted">
        {icon ?? <FileQuestion className="h-5 w-5" aria-hidden />}
      </div>
      <h3 className="text-base font-semibold text-ink">{title}</h3>
      <p className="mt-1 text-xs text-ink-soft">{message}</p>
      {showUpload && (
        <div className="mx-auto mt-5 max-w-xs border-t border-line pt-4">
          <p className="text-xs font-medium text-muted">Have the paper?</p>
          <ButtonLink to={uploadHref} size="sm" className="mt-2.5 font-semibold" icon={<Upload className="h-3.5 w-3.5" />}>
            {actionLabel}
          </ButtonLink>
        </div>
      )}
      {children}
    </motion.div>
  );
}

export function ErrorState({ error, onRetry, className }: { error?: Error | null; onRetry?: () => void; className?: string }) {
  const network = error instanceof ApiError && error.kind === "network";
  const Icon = network ? WifiOff : AlertTriangle;
  return (
    <div role="alert" className={cn("rounded-md border border-line bg-white px-5 py-8 text-center", className)}>
      <div className="mx-auto mb-3 grid h-10 w-10 place-items-center rounded bg-danger-soft text-danger">
        <Icon className="h-5 w-5" aria-hidden />
      </div>
      <h3 className="text-sm font-semibold text-ink">{network ? "You seem to be offline." : "Something went wrong."}</h3>
      <p className="mt-1 text-xs text-muted">{network ? "Check your internet connection and try again." : "Please try again."}</p>
      {onRetry && (
        <Button variant="secondary" size="sm" className="mt-4" onClick={onRetry} icon={<RefreshCw className="h-3.5 w-3.5" />}>
          Try again
        </Button>
      )}
    </div>
  );
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={cn("skeleton", className)} aria-hidden />;
}

export function PaperRowSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="divide-y divide-line rounded-md border border-line bg-white overflow-hidden" aria-busy="true" aria-label="Loading papers">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="flex items-center gap-3.5 p-3.5 sm:p-4">
          <Skeleton className="h-8 w-8 shrink-0 rounded" />
          <div className="flex-1 space-y-1.5">
            <Skeleton className="h-4 w-2/5" />
            <Skeleton className="h-3 w-1/4" />
          </div>
          <Skeleton className="hidden h-6 w-16 sm:block" />
        </div>
      ))}
    </div>
  );
}

export function CourseCardSkeleton() {
  return (
    <div className="rounded-md border border-line bg-white p-4">
      <Skeleton className="mb-3 h-5 w-12" />
      <Skeleton className="mb-2 h-4 w-3/4" />
      <Skeleton className="h-3 w-1/3" />
    </div>
  );
}
