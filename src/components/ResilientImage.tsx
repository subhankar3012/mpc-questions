import { ImageOff, RefreshCw } from "lucide-react";
import { useEffect, useRef, useState, type MouseEventHandler } from "react";
import { cn } from "@/utils/cn";

export interface ResilientImageProps {
  src: string;
  alt: string;
  width?: number;
  height?: number;
  loading?: "eager" | "lazy";
  fetchPriority?: "high" | "low" | "auto";
  className?: string;
  wrapperClassName?: string;
  onClick?: MouseEventHandler<HTMLImageElement>;
}

/**
 * Zero-CLS resilient image wrapper:
 * Shows a subtle matching-dimension skeleton while loading and a hairline
 * fallback card with a Retry button if an R2 object fails to load.
 */
export function ResilientImage({
  src,
  alt,
  width,
  height,
  loading = "lazy",
  fetchPriority = "auto",
  className,
  wrapperClassName,
  onClick,
}: ResilientImageProps) {
  const imgRef = useRef<HTMLImageElement>(null);
  const retryTimerRef = useRef<number | null>(null);
  const [loaded, setLoaded] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (retryTimerRef.current !== null) {
      window.clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
    setLoaded(false);
    setFailed(false);
    setAttempt(0);

    // Immediately reveal if browser already has the image cached in memory
    if (imgRef.current?.complete && imgRef.current.naturalWidth > 0) {
      setLoaded(true);
    }

    return () => {
      if (retryTimerRef.current !== null) {
        window.clearTimeout(retryTimerRef.current);
        retryTimerRef.current = null;
      }
    };
  }, [src]);

  useEffect(() => {
    if (imgRef.current?.complete && imgRef.current.naturalWidth > 0) {
      setLoaded(true);
    }
  }, [attempt]);

  const effectiveSrc =
    attempt === 0
      ? src
      : `${src}${src.includes("?") ? "&" : "?"}retry=${attempt}`;

  const handleImageError = () => {
    if (attempt === 0) {
      retryTimerRef.current = window.setTimeout(() => {
        retryTimerRef.current = null;
        setAttempt(1);
      }, 800);
      return;
    }
    setFailed(true);
  };

  const handleRetry = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (retryTimerRef.current !== null) {
      window.clearTimeout(retryTimerRef.current);
      retryTimerRef.current = null;
    }
    setFailed(false);
    setLoaded(false);
    setAttempt((n) => n + 1);
  };

  if (failed || !src) {
    return (
      <div
        className={cn(
          "flex h-full w-full flex-col items-center justify-center gap-2.5 bg-[#F7F7F4] p-4 text-center",
          wrapperClassName
        )}
      >
        <div className="grid h-10 w-10 place-items-center rounded-[10px] border border-[#D9DEE5] bg-white text-[#64748B]">
          <ImageOff className="h-4 w-4" strokeWidth={1.5} aria-hidden="true" />
        </div>
        <p className="text-xs font-medium text-[#475569]">
          Scan preview unavailable
        </p>
        {src && (
          <button
            type="button"
            onClick={handleRetry}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-[8px] border border-[#D9DEE5] bg-white px-3 py-1.5 text-xs font-medium text-[#081C2C] hover:border-[#081C2C]/40 hover:bg-[#F1F3F5] transition-colors cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5 text-[#64748B]" strokeWidth={1.5} />
            <span>Retry</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className={cn("relative h-full w-full overflow-hidden", wrapperClassName)}>
      {!loaded && (
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-[#ECEFEA] animate-pulse"
        />
      )}
      <img
        ref={imgRef}
        key={`${src}-${attempt}`}
        src={effectiveSrc}
        alt={alt}
        width={width}
        height={height}
        loading={loading}
        decoding="async"
        fetchPriority={fetchPriority}
        onClick={onClick}
        onLoad={() => setLoaded(true)}
        onError={handleImageError}
        className={cn(
          "transition-opacity duration-200",
          loaded ? "opacity-100" : "opacity-0",
          className
        )}
      />
    </div>
  );
}
