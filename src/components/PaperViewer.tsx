import { AnimatePresence, motion, type PanInfo } from "framer-motion";
import { ChevronLeft, ChevronRight, Download, ImageOff, Maximize2, Minimize2, Minus, Plus } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { cn } from "@/utils/cn";

type Props = {
  pages: string[];
  title: string;
  onDownload?: () => void;
  downloading?: boolean;
  className?: string;
  compact?: boolean;
};

const ZOOMS = [0.85, 1, 1.25, 1.5, 2];

export function PaperViewer({ pages, title, onDownload, downloading, className, compact }: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [page, setPage] = useState(0);
  const [dir, setDir] = useState(0);
  const [zoomIdx, setZoomIdx] = useState(1); // Default to 100% (index 1)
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
    return () => {
      window.removeEventListener("keydown", onKey);
    };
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
    const handleFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", handleFsChange);
    return () => {
      document.removeEventListener("fullscreenchange", handleFsChange);
    };
  }, []);

  const onDragEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.x < -60 || info.velocity.x < -400) go(1);
    else if (info.offset.x > 60 || info.velocity.x > 400) go(-1);
  };

  return (
    <div
      ref={containerRef}
      className={cn("flex flex-col bg-surface", isFullscreen && "p-4 h-screen fixed inset-0 z-50", className)}
    >
      {/* Section 15 Toolbar: [ − ] [ 100% ] [ + ] [ Fullscreen ] [ Download ] */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-3 mb-3 text-xs">
        {/* Page navigation controls */}
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => go(-1)}
            disabled={page === 0}
            className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 font-semibold text-navy hover:bg-surface-soft disabled:opacity-40 shadow-2xs"
            aria-label="Previous page"
          >
            <ChevronLeft className="h-4 w-4" />
            <span className="hidden sm:inline">Previous</span>
          </button>

          <span className="rounded-md bg-surface-soft px-3 py-1 font-bold tabular-nums text-navy">
            Page {page + 1} of {total}
          </span>

          <button
            type="button"
            onClick={() => go(1)}
            disabled={page === total - 1}
            className="inline-flex items-center gap-1 rounded-lg border border-line bg-surface px-2.5 py-1.5 font-semibold text-navy hover:bg-surface-soft disabled:opacity-40 shadow-2xs"
            aria-label="Next page"
          >
            <span className="hidden sm:inline">Next</span>
            <ChevronRight className="h-4 w-4" />
          </button>
        </div>

        {/* Zoom & View Actions */}
        <div className="flex items-center gap-2">
          {/* Zoom controls */}
          <div className="flex items-center rounded-lg border border-line bg-surface p-0.5 shadow-2xs">
            <button
              type="button"
              onClick={() => setZoomIdx((z) => Math.max(z - 1, 0))}
              disabled={zoomIdx === 0}
              className="grid h-7 w-7 place-items-center rounded text-navy hover:bg-surface-soft disabled:opacity-30"
              aria-label="Zoom out"
              title="Zoom out (-)"
            >
              <Minus className="h-3.5 w-3.5" />
            </button>

            <span className="min-w-12 text-center text-[11px] font-bold tabular-nums text-ink-secondary">
              {Math.round(zoom * 100)}%
            </span>

            <button
              type="button"
              onClick={() => setZoomIdx((z) => Math.min(z + 1, ZOOMS.length - 1))}
              disabled={zoomIdx === ZOOMS.length - 1}
              className="grid h-7 w-7 place-items-center rounded text-navy hover:bg-surface-soft disabled:opacity-30"
              aria-label="Zoom in"
              title="Zoom in (+)"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Fullscreen toggle */}
          <button
            type="button"
            onClick={toggleFullscreen}
            className="grid h-8 w-8 place-items-center rounded-lg border border-line bg-surface text-navy hover:bg-surface-soft transition-colors shadow-2xs"
            aria-label={isFullscreen ? "Exit fullscreen" : "Fullscreen"}
            title="Toggle fullscreen"
          >
            {isFullscreen ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>

          {/* Download button in toolbar */}
          {onDownload && (
            <button
              type="button"
              onClick={onDownload}
              disabled={downloading}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg bg-academic-blue px-3 py-1.5 font-semibold text-white hover:bg-academic-blue-dark transition-colors shadow-2xs disabled:opacity-50"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download</span>
            </button>
          )}
        </div>
      </div>

      {/* Document View Canvas Stage: Off-white academic workspace */}
      <div
        className={cn(
          "relative overflow-auto rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] bg-archive-grid flex items-center justify-center p-4 sm:p-8",
          compact
            ? "h-[50vh]"
            : isFullscreen
              ? "h-[calc(100vh-80px)]"
              : "h-[calc(100vh-320px)] min-h-[540px]",
        )}
      >
        <AnimatePresence initial={false} custom={dir} mode="wait">
          <motion.div
            key={page}
            custom={dir}
            initial={{ opacity: 0, x: dir * 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -dir * 40 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            drag="x"
            dragConstraints={{ left: 0, right: 0 }}
            dragElastic={0.2}
            onDragEnd={onDragEnd}
            className="cursor-grab active:cursor-grabbing max-h-full max-w-full flex items-center justify-center"
          >
            {failed[page] ? (
              <div className="flex flex-col items-center justify-center rounded-xl bg-white p-8 text-center shadow-paper border border-[#D9DEE5]">
                <ImageOff className="h-8 w-8 text-[#667085] mb-2" />
                <p className="font-mono text-xs font-bold text-[#081C2C]">Unable to load page {page + 1}</p>
                <button
                  type="button"
                  onClick={() => setFailed((f) => ({ ...f, [page]: false }))}
                  className="mt-3 font-mono text-xs font-bold text-[#2563EB] hover:text-[#1D4ED8] transition-colors cursor-pointer"
                >
                  Retry loading
                </button>
              </div>
            ) : (
              <div
                style={{ transform: `scale(${zoom})`, transformOrigin: "center top" }}
                className="transition-transform duration-150 origin-center max-h-full"
              >
                <img
                  src={pages[page]}
                  alt={`${title} - Page ${page + 1}`}
                  width={900}
                  height={1200}
                  crossOrigin="anonymous"
                  decoding="async"
                  onLoad={() => setLoaded((l) => ({ ...l, [page]: true }))}
                  onError={() => setFailed((f) => ({ ...f, [page]: true }))}
                  className={cn(
                    "max-h-[75vh] w-auto rounded-lg shadow-paper-elevated bg-white object-contain transition-opacity duration-150 border border-[#D9DEE5]",
                    loaded[page] ? "opacity-100" : "opacity-0",
                  )}
                  draggable={false}
                />
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Mobile Sticky Bottom Toolbar (Thumb accessible) */}
      <div className="mt-3 flex sm:hidden items-center justify-between border-t border-line pt-2.5">
        <button
          type="button"
          onClick={() => go(-1)}
          disabled={page === 0}
          className="rounded-lg border border-line px-3 py-2 text-xs font-semibold disabled:opacity-40"
        >
          Previous
        </button>
        <span className="text-xs font-bold text-navy">
          {page + 1} / {total}
        </span>
        <button
          type="button"
          onClick={() => go(1)}
          disabled={page === total - 1}
          className="rounded-lg border border-line px-3 py-2 text-xs font-semibold disabled:opacity-40"
        >
          Next
        </button>
      </div>
    </div>
  );
}
