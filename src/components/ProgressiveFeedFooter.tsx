import type { RefObject } from "react";

export function FeedSkeletonCards({ count = 3 }: { count?: number }) {
  return (
    <>
      {Array.from({ length: count }).map((_, idx) => (
        <div
          key={`more-skel-${idx}`}
          className="overflow-hidden rounded-[12px] border border-[rgba(8,28,44,0.08)] bg-white"
          aria-hidden="true"
        >
          <div className="h-12 border-b border-[rgba(8,28,44,0.06)] bg-[#F7F7F4]/60 animate-pulse" />
          <div className="aspect-[4/5] md:aspect-[4/3] bg-[#E5E9EF]/60 animate-pulse" />
          <div className="space-y-2 p-4">
            <div className="h-4 w-4/5 rounded bg-[#E5E9EF] animate-pulse" />
            <div className="h-3 w-1/2 rounded bg-[#F1F3F5] animate-pulse" />
          </div>
        </div>
      ))}
    </>
  );
}

interface ProgressiveLoadMoreButtonProps {
  sentinelRef: RefObject<HTMLDivElement | null>;
  hasMore: boolean;
  loadingMore?: boolean;
  loadedCount: number;
  totalCount: number;
  itemLabel?: string;
  onLoadMore: () => void;
}

export function ProgressiveLoadMoreButton({
  sentinelRef,
  hasMore,
  loadingMore = false,
  loadedCount,
  totalCount,
  itemLabel = "items",
  onLoadMore,
}: ProgressiveLoadMoreButtonProps) {
  if (!hasMore) return null;

  return (
    <div ref={sentinelRef} className="mt-8 flex justify-center">
      <button
        type="button"
        disabled={loadingMore}
        onClick={onLoadMore}
        className="inline-flex h-10 items-center rounded-[8px] border border-[rgba(8,28,44,0.12)] bg-white px-5 text-xs font-medium text-[#0F172A] hover:border-[rgba(8,28,44,0.24)] disabled:opacity-50 cursor-pointer"
      >
        {loadingMore
          ? `Loading more ${itemLabel}...`
          : `Load more (${loadedCount} of ${totalCount})`}
      </button>
    </div>
  );
}
