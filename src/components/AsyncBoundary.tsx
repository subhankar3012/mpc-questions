import type { ReactNode } from "react";
import { EmptyState, ErrorState, PaperRowSkeleton } from "@/components/States";
import {
  DocsListSkeleton,
  PaperViewerSkeleton,
  QuestionFeedSkeleton,
  SyllabusGridSkeleton,
} from "@/components/Skeletons";
import type { ErrorContext } from "@/lib/errorHandler";

export type SkeletonPreset = "grid" | "article" | "list" | "detail" | "syllabus" | "docs";

export interface AsyncBoundaryProps {
  loading: boolean;
  error?: unknown;
  isEmpty?: boolean;
  onRetry?: () => void;
  errorContext?: ErrorContext;
  skeleton?: ReactNode;
  skeletonPreset?: SkeletonPreset;
  emptyTitle?: string;
  emptyMessage?: string;
  emptyActionTo?: string;
  emptyActionLabel?: string;
  onClearFilters?: () => void;
  clearFiltersLabel?: string;
  children: ReactNode;
}

function DefaultSkeleton({ preset = "grid" }: { preset: SkeletonPreset }) {
  if (preset === "article" || preset === "detail") {
    return <PaperViewerSkeleton />;
  }

  if (preset === "syllabus") {
    return <SyllabusGridSkeleton count={6} />;
  }

  if (preset === "docs") {
    return <DocsListSkeleton count={5} />;
  }

  if (preset === "list") {
    return (
      <div className="space-y-2.5" aria-busy="true" aria-label="Loading items">
        <PaperRowSkeleton count={5} />
      </div>
    );
  }

  return <QuestionFeedSkeleton count={6} />;
}

/**
 * Shared asynchronous view boundary wrapping loading skeletons, retryable errors, and empty states.
 */
export function AsyncBoundary({
  loading,
  error,
  isEmpty = false,
  onRetry,
  errorContext = "general",
  skeleton,
  skeletonPreset = "grid",
  emptyTitle,
  emptyMessage,
  emptyActionTo = "/upload",
  emptyActionLabel = "Upload a Paper",
  onClearFilters,
  clearFiltersLabel = "Reset filters",
  children,
}: AsyncBoundaryProps) {
  if (loading) {
    return <>{skeleton ?? <DefaultSkeleton preset={skeletonPreset} />}</>;
  }

  if (error) {
    return <ErrorState error={error} context={errorContext} onRetry={onRetry} />;
  }

  if (isEmpty) {
    return (
      <EmptyState
        title={emptyTitle}
        message={emptyMessage}
        actionTo={emptyActionTo}
        actionLabel={emptyActionLabel}
        onSecondaryAction={onClearFilters}
        secondaryActionLabel={clearFiltersLabel}
      />
    );
  }

  return <>{children}</>;
}
