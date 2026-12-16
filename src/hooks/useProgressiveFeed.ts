import { useEffect, useRef } from "react";

interface UseIntersectionSentinelOptions {
  enabled: boolean;
  onLoadMore: () => void;
  rootMargin?: string;
}

/**
 * Shared IntersectionObserver sentinel hook for progressive viewport loading
 * across QuestionBank and SyllabusDirectoryPage.
 */
export function useIntersectionSentinel({
  enabled,
  onLoadMore,
  rootMargin = "320px 0px",
}: UseIntersectionSentinelOptions) {
  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = sentinelRef.current;
    if (!el || !enabled) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          onLoadMore();
        }
      },
      { rootMargin }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, [enabled, onLoadMore, rootMargin]);

  return sentinelRef;
}
