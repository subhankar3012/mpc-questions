import { ChevronLeft, ChevronRight, Maximize2, Minimize2, X, ZoomIn, ZoomOut } from "lucide-react";
import { useEffect, useState } from "react";

interface ImagePreviewModalProps {
  open: boolean;
  onClose: () => void;
  images: { url: string; title?: string }[];
  initialIndex?: number;
}

export function ImagePreviewModal({
  open,
  onClose,
  images,
  initialIndex = 0,
}: ImagePreviewModalProps) {
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    setCurrentIndex(initialIndex);
    setZoom(1);
  }, [initialIndex, open]);

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") handlePrev();
      if (e.key === "ArrowRight") handleNext();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, currentIndex, images.length]);

  if (!open || images.length === 0) return null;

  const currentImage = images[currentIndex];

  const handlePrev = () => {
    setCurrentIndex((prev) => (prev > 0 ? prev - 1 : images.length - 1));
    setZoom(1);
  };

  const handleNext = () => {
    setCurrentIndex((prev) => (prev < images.length - 1 ? prev + 1 : 0));
    setZoom(1);
  };

  const zoomIn = () => setZoom((z) => Math.min(z + 0.25, 3));
  const zoomOut = () => setZoom((z) => Math.max(z - 0.25, 0.75));
  const resetZoom = () => setZoom(1);

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 backdrop-blur-sm p-4 select-none"
      onClick={onClose}
    >
      <div
        className="relative flex flex-col w-full max-w-5xl h-[90vh] bg-[#081C2C] rounded-2xl border border-white/10 shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header Bar */}
        <div className="flex items-center justify-between px-5 py-3.5 border-b border-white/10 bg-[#061521] text-white">
          <div className="flex items-center gap-3">
            <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#3B82F6]">
              Page {currentIndex + 1} of {images.length}
            </span>
            {currentImage?.title && (
              <span className="text-xs text-[#98A2B3] truncate max-w-sm">
                ({currentImage.title})
              </span>
            )}
          </div>

          {/* Zoom & Action Controls */}
          <div className="flex items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg border border-white/10 bg-white/5 p-1 text-xs font-mono">
              <button
                type="button"
                onClick={zoomOut}
                disabled={zoom <= 0.75}
                className="p-1 hover:text-[#3B82F6] disabled:opacity-40 transition-colors"
                title="Zoom Out"
              >
                <ZoomOut className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={resetZoom}
                className="px-2 py-0.5 hover:text-[#3B82F6] transition-colors"
                title="Reset Zoom"
              >
                {Math.round(zoom * 100)}%
              </button>
              <button
                type="button"
                onClick={zoomIn}
                disabled={zoom >= 3}
                className="p-1 hover:text-[#3B82F6] disabled:opacity-40 transition-colors"
                title="Zoom In"
              >
                <ZoomIn className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="grid h-8 w-8 place-items-center rounded-lg border border-white/10 bg-white/5 text-[#98A2B3] hover:text-white hover:bg-white/10 transition-colors"
              title="Close Preview"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Center Image Container */}
        <div className="relative flex-1 flex items-center justify-center overflow-auto p-4 bg-[#0A1622]">
          {currentImage ? (
            <img
              src={currentImage.url}
              alt={currentImage.title || `Page ${currentIndex + 1}`}
              width={900}
              height={1200}
              style={{ transform: `scale(${zoom})`, transformOrigin: "center center" }}
              className="max-h-full max-w-full object-contain rounded-lg shadow-lg transition-transform duration-200"
            />
          ) : (
            <div className="text-xs text-white/50">Image unavailable</div>
          )}

          {/* Navigation Arrows */}
          {images.length > 1 && (
            <>
              <button
                type="button"
                onClick={handlePrev}
                className="absolute left-4 top-1/2 -translate-y-1/2 grid h-10 w-10 place-items-center rounded-full bg-black/60 text-white hover:bg-[#2563EB] shadow-lg transition-colors cursor-pointer border border-white/20"
                title="Previous Page (Left Arrow)"
              >
                <ChevronLeft className="h-6 w-6" />
              </button>
              <button
                type="button"
                onClick={handleNext}
                className="absolute right-4 top-1/2 -translate-y-1/2 grid h-10 w-10 place-items-center rounded-full bg-black/60 text-white hover:bg-[#2563EB] shadow-lg transition-colors cursor-pointer border border-white/20"
                title="Next Page (Right Arrow)"
              >
                <ChevronRight className="h-6 w-6" />
              </button>
            </>
          )}
        </div>

        {/* Bottom Thumbnails Strip */}
        {images.length > 1 && (
          <div className="flex items-center justify-center gap-2 p-3 bg-[#061521] border-t border-white/10 overflow-x-auto">
            {images.map((img, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setCurrentIndex(idx);
                  setZoom(1);
                }}
                className={`relative h-12 w-9 rounded-md overflow-hidden border-2 transition-all cursor-pointer ${
                  currentIndex === idx ? "border-[#2563EB] scale-105 shadow-md" : "border-white/20 opacity-60 hover:opacity-100"
                }`}
              >
                <img src={img.url} alt={`Thumb ${idx + 1}`} width={36} height={48} className="h-full w-full object-cover" />
                <span className="absolute bottom-0 inset-x-0 bg-black/70 font-mono text-[9px] text-center text-white font-bold">
                  {idx + 1}
                </span>
              </button>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
