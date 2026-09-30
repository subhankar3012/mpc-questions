import { AnimatePresence, motion, type PanInfo } from "framer-motion";
import { ChevronLeft, ChevronRight, Download, ImageOff, Maximize2, Minus, Plus } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/Button";
import { cn } from "@/utils/cn";

type Props = {
  pages: string[]; // resolved image srcs
  title: string; // used for alt text
  onDownload?: () => void;
  downloading?: boolean;
  className?: string;
  compact?: boolean;
};

const ZOOMS = [1, 1.25, 1.5, 2];

export function PaperViewer({ pages, title, onDownload, downloading, className, compact }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(0);
  const [dir, setDir] = useState(0);
  const [zoomIdx, setZoomIdx] = useState(0);
  const [loaded, setLoaded] = useState<Record<number, boolean>>({});
  const [failed, setFailed] = useState<Record<number, boolean>>({});
  const [isFullscreen, setIsFullscreen] = useState(false);

  const zoom = ZOOMS[zoomIdx];
  const total = pages.length;

  const go = useCallback(
    (delta: number) => {
      setPage((p) => {
        const n = Math.min(Math.max(p + delta, 0), total - 1);
        if (n !== p) setDir(delta);
        return n;
      });
    },
    [total],
  );

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;
      if (e.key === "ArrowRight") go(1);
      if (e.key === "ArrowLeft") go(-1);
      if (e.key === "+" || e.key === "=") setZoomIdx((z) => Math.min(z + 1, ZOOMS.length - 1));
      if (e.key === "-") setZoomIdx((z) => Math.max(z - 1, 0));
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [go]);

  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  useEffect(() => {
    const handleFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", handleFsChange);
    return () => document.removeEventListener("fullscreenchange", handleFsChange);
  }, []);

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.x < -60 || info.velocity.x < -400) go(1);
    else if (info.offset.x > 60 || info.velocity.x > 400) go(-1);
  };

  return (
    <div ref={containerRef} className={cn("flex flex-col bg-white", isFullscreen && "p-4 h-screen", className)}>
      {/* Top Desktop Controls Bar */}
      <div className="hidden sm:flex items-center justify-between border-b border-line pb-3 mb-3">
        {/* Page navigation */}
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => go(-1)}
            disabled={page === 0}
            icon={<ChevronLeft className="h-4 w-4" />}
          >
            Previous
          </Button>
          <span className="text-xs font-semibold tabular-nums text-ink px-2">
            {page + 1} / {total}
          </span>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => go(1)}
            disabled={page === total - 1}
            icon={<ChevronRight className="h-4 w-4" />}
          >
            Next
          </Button>
        </div>

        {/* Zoom & Screen Controls */}
        <div className="flex items-center gap-1.5">
          <div className="flex items-center rounded border border-line bg-white p-0.5">
            <button
              onClick={() => setZoomIdx((z) => Math.max(z - 1, 0))}
              disabled={zoomIdx === 0}
              className="grid h-7 w-7 place-items-center rounded text-ink hover:bg-black/5 disabled:opacity-30"
              aria-label="Zoom out"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>
            <span className="min-w-10 text-center text-xs font-medium tabular-nums text-muted">
              {Math.round(zoom * 100)}%
            </span>
            <button
              onClick={() => setZoomIdx((z) => Math.min(z + 1, ZOOMS.length - 1))}
              disabled={zoomIdx === ZOOMS.length - 1}
              className="grid h-7 w-7 place-items-center rounded text-ink hover:bg-black/5 disabled:opacity-30"
              aria-label="Zoom in"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          <button
            onClick={toggleFullscreen}
            className="grid h-8 w-8 place-items-center rounded border border-line bg-white text-ink hover:bg-black/5"
            aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
          >
            <Maximize2 className="h-4 w-4" />
          </button>

          {onDownload && (
            <Button
              variant="secondary"
              size="sm"
              onClick={onDownload}
              loading={downloading}
              icon={<Download className="h-3.5 w-3.5" />}
            >
              Download
            </Button>
          )}
        </div>
      </div>

      {/* Document View Stage */}
      <div
        className={cn(
          "relative overflow-auto rounded-md border border-line bg-[#f5f4ef] flex items-center justify-center",
          compact
            ? "h-[50vh]"
            : isFullscreen
            ? "h-[calc(100vh-60px)]"
            : "h-[calc(100vh-280px)] min-h-[460px] sm:h-[calc(100vh-240px)]",
        )}
      >
        <AnimatePresence initial={false} custom={dir} mode="popLayout">
          <motion.div
            key={page}
            custom={dir}
            initial={{ opacity: 0, x: dir * 30 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: dir * -30 }}
            transition={{ duration: 0.18 }}
            drag={zoom === 1 && total > 1 ? "x" : false}
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.2}
            onDragEnd={onDragEnd}
            className={cn("flex min-h-full w-full justify-center p-3 sm:p-6", zoom === 1 && "touch-pan-y")}
          >
            <div className="relative shrink-0" style={{ width: `${zoom * 100}%`, maxWidth: zoom === 1 ? 740 : undefined }}>
              {!loaded[page] && !failed[page] && (
                <div className="skeleton aspect-[820/1160] w-full rounded border border-line" aria-hidden />
              )}
              {failed[page] ? (
                <div className="grid aspect-[820/1160] w-full place-items-center rounded border border-line bg-white text-center p-6">
                  <div>
                    <ImageOff className="mx-auto h-8 w-8 text-muted" aria-hidden />
                    <p className="mt-2 text-sm font-semibold text-ink">This page could not be rendered.</p>
                    <p className="text-xs text-muted">Please try downloading or refreshing.</p>
                  </div>
                </div>
              ) : (
                <img
                  src={pages[page]}
                  alt={`${title} — Page ${page + 1} of ${total}`}
                  loading="lazy"
                  decoding="async"
                  draggable={false}
                  onLoad={() => setLoaded((l) => ({ ...l, [page]: true }))}
                  onError={() => setFailed((f) => ({ ...f, [page]: true }))}
                  className={cn(
                    "w-full select-none rounded border border-line-strong bg-white shadow-xs transition-opacity duration-150",
                    !loaded[page] && "absolute inset-0 opacity-0",
                  )}
                />
              )}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Desktop Bottom Page Indicator */}
      <div className="mt-3 hidden sm:flex items-center justify-between text-xs text-muted">
        <span>Use arrow keys (← / →) to navigate pages</span>
        <div className="flex gap-1" aria-hidden>
          {pages.map((_, i) => (
            <button
              key={i}
              onClick={() => setPage(i)}
              className={cn("h-1.5 rounded-full transition-all", i === page ? "w-4 bg-brand" : "w-1.5 bg-line-strong")}
              aria-label={`Jump to page ${i + 1}`}
            />
          ))}
        </div>
      </div>

      {/* Mobile Sticky Bottom Toolbar (Requirement 15) */}
      <div className="sm:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-line bg-white px-3 py-2 flex items-center justify-between shadow-lg pb-safe">
        <div className="flex items-center gap-1">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => go(-1)}
            disabled={page === 0}
            className="h-8 px-2"
            icon={<ChevronLeft className="h-4 w-4" />}
          >
            Prev
          </Button>
          <span className="text-xs font-semibold tabular-nums text-ink px-1.5">
            {page + 1}/{total}
          </span>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => go(1)}
            disabled={page === total - 1}
            className="h-8 px-2"
            icon={<ChevronRight className="h-4 w-4" />}
          >
            Next
          </Button>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={() => setZoomIdx((z) => (z === ZOOMS.length - 1 ? 0 : z + 1))}
            className="rounded border border-line px-2 py-1 text-xs font-medium text-ink bg-white"
          >
            {Math.round(zoom * 100)}%
          </button>

          {onDownload && (
            <Button
              variant="primary"
              size="sm"
              onClick={onDownload}
              loading={downloading}
              className="h-8 px-2.5 text-xs font-semibold"
              icon={<Download className="h-3.5 w-3.5" />}
            >
              Save
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}

export function PaperViewerSkeleton() {
  return (
    <div aria-busy="true" aria-label="Loading paper">
      <div className="skeleton h-[calc(100vh-280px)] min-h-[460px] w-full rounded border border-line" />
      <div className="mt-3 flex justify-between">
        <div className="skeleton h-8 w-24" />
        <div className="skeleton h-8 w-16" />
        <div className="skeleton h-8 w-24" />
      </div>
    </div>
  );
}
