import {
  AlertCircle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Eye,
  FileImage,
  Loader2,
  Plus,
  RefreshCw,
  UploadCloud,
  X,
} from "lucide-react";
import { useRef, useState, type DragEvent } from "react";
import { fileSize } from "@/lib/format";
import type { ManagedPageItem } from "@/services/imageUploadPipeline";
import { cn } from "@/utils/cn";

export const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/jpg"];
export const MAX_IMAGE_MB = 10;
export const MAX_TOTAL_MB = 50;

type Props = {
  pages: ManagedPageItem[];
  onAddFiles: (files: File[]) => void;
  onRemovePage: (index: number) => void;
  onMovePage: (from: number, to: number) => void;
  onRetryPage?: (index: number) => void;
  onPreviewPage?: (index: number) => void;
  error?: string;
  isProcessing?: boolean;
};

export function UploadDropzone({
  pages,
  onAddFiles,
  onRemovePage,
  onMovePage,
  onRetryPage,
  onPreviewPage,
  error,
  isProcessing = false,
}: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const validateAndAddFiles = (newFiles: FileList | File[]) => {
    setValidationError(null);
    const valid: File[] = [];
    let err: string | null = null;

    for (let i = 0; i < newFiles.length; i++) {
      const file = newFiles[i];
      const isAllowed =
        ACCEPTED_IMAGE_TYPES.includes(file.type.toLowerCase()) ||
        /\.(jpe?g|png|webp)$/i.test(file.name);
      if (!isAllowed) {
        err = `"${file.name}" is not supported. Please upload JPG, PNG, or WEBP images.`;
        continue;
      }
      if (file.size > MAX_IMAGE_MB * 1024 * 1024) {
        err = `"${file.name}" exceeds the maximum 10MB per page limit.`;
        continue;
      }
      valid.push(file);
    }

    if (err) setValidationError(err);

    if (valid.length > 0) {
      const combinedCount = pages.length + valid.length;
      if (combinedCount > 12) {
        setValidationError("Maximum 12 pages allowed per question paper.");
        const allowedSlice = valid.slice(0, Math.max(0, 12 - pages.length));
        if (allowedSlice.length > 0) onAddFiles(allowedSlice);
      } else {
        onAddFiles(valid);
      }
    }
  };

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    if (e.dataTransfer.files) {
      validateAndAddFiles(e.dataTransfer.files);
    }
  };

  const displayedError = validationError ?? error;
  const totalSizeBytes = pages.reduce((acc, p) => acc + (p.webpSize || p.originalSize), 0);
  const readyCount = pages.filter((p) => p.status === "ready").length;
  const pendingCount = pages.filter(
    (p) => p.status === "inspecting" || p.status === "converting" || p.status === "uploading"
  ).length;
  const errorCount = pages.filter((p) => p.status === "error").length;

  return (
    <div className="space-y-4">
      <input
        ref={inputRef}
        type="file"
        multiple
        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
        className="sr-only"
        id="question-paper-files"
        onChange={(e) => {
          if (e.target.files) {
            validateAndAddFiles(e.target.files);
            e.target.value = ""; // Reset to allow re-selecting same files
          }
        }}
      />

      {pages.length === 0 ? (
        /* Empty Dropzone matching MPC Archive standards */
        <div
          role="button"
          tabIndex={0}
          onClick={() => inputRef.current?.click()}
          onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && inputRef.current?.click()}
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragOver(true);
          }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={handleDrop}
          className={cn(
            "group relative flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition-all duration-150 cursor-pointer bg-white",
            isDragOver
              ? "border-[#2563EB] bg-blue-50/50"
              : displayedError
                ? "border-red-400 bg-red-50/20"
                : "border-[#D9DEE5] hover:border-[#2563EB] hover:bg-[#F7F7F4]"
          )}
        >
          <div className="grid h-14 w-14 place-items-center rounded-2xl bg-blue-50 text-[#2563EB] transition-transform duration-200 group-hover:scale-110 shadow-2xs">
            <UploadCloud className="h-7 w-7" />
          </div>

          <p className="mt-4 text-base font-bold text-[#081C2C]">
            Select or drag question paper pages
          </p>
          <p className="mt-1 text-xs text-[#667085] max-w-sm">
            High-clarity camera photos or scans. Each page is inspected, optimized to WebP, and stored directly in Cloudflare R2.
          </p>

          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <span className="inline-flex items-center rounded-md border border-[#D9DEE5] bg-[#F7F7F4] px-2.5 py-1 text-[11px] font-mono text-[#667085]">
              JPG, JPEG, PNG, WEBP
            </span>
            <span className="inline-flex items-center rounded-md border border-[#D9DEE5] bg-[#F7F7F4] px-2.5 py-1 text-[11px] font-mono text-[#667085]">
              Up to 10MB per page
            </span>
            <span className="inline-flex items-center rounded-md border border-[#D9DEE5] bg-[#F7F7F4] px-2.5 py-1 text-[11px] font-mono text-[#667085]">
              Max 12 pages
            </span>
          </div>
        </div>
      ) : (
        /* Image Previews & Page Order Management with R2 Pipeline Status */
        <div className="rounded-2xl border border-[#D9DEE5] bg-white p-5 shadow-2xs space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#D9DEE5] pb-3">
            <div>
              <div className="flex items-center gap-2.5">
                <p className="text-sm font-bold text-[#081C2C]">
                  Ordered Pages ({pages.length})
                </p>
                {/* Pipeline Summary Status Badge */}
                {pendingCount > 0 ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-blue-50 px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#2563EB]">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    Processing {pendingCount} of {pages.length}...
                  </span>
                ) : errorCount > 0 ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-2.5 py-0.5 font-mono text-[11px] font-bold text-red-600">
                    <AlertCircle className="h-3 w-3" />
                    {errorCount} upload error(s)
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 font-mono text-[11px] font-bold text-emerald-700">
                    <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                    All {pages.length} pages ready in R2
                  </span>
                )}
              </div>
              <p className="text-xs text-[#667085] mt-1">
                Drag or use arrows to adjust page sequence. Total size: {fileSize(totalSizeBytes)}.
              </p>
            </div>

            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9DEE5] bg-[#F7F7F4] px-3 py-1.5 text-xs font-bold text-[#081C2C] hover:bg-white hover:border-[#2563EB] transition-colors shadow-2xs cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5 text-[#2563EB]" />
              <span>Add More Pages</span>
            </button>
          </div>

          {/* Grid of Pages */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3">
            {pages.map((page, idx) => (
              <div
                key={page.id}
                className={cn(
                  "group relative flex flex-col rounded-xl border overflow-hidden shadow-2xs transition-all",
                  page.status === "error"
                    ? "border-red-300 bg-red-50/10"
                    : page.status === "ready"
                      ? "border-[#D9DEE5] bg-[#F7F7F4]"
                      : "border-blue-200 bg-blue-50/10"
                )}
              >
                {/* Page Number Badge */}
                <div className="absolute top-2 left-2 z-10 rounded-md bg-[#081C2C]/90 px-2 py-0.5 font-mono text-[10px] font-bold text-white shadow">
                  Page {idx + 1}
                </div>

                {/* Delete Page Button */}
                <button
                  type="button"
                  onClick={() => onRemovePage(idx)}
                  className="absolute top-2 right-2 z-10 grid h-6 w-6 place-items-center rounded-md bg-white/90 text-red-600 hover:bg-red-600 hover:text-white shadow transition-colors cursor-pointer"
                  title="Remove page"
                >
                  <X className="h-3.5 w-3.5" />
                </button>

                {/* Image Preview Thumbnail with Click to Inspect */}
                <div
                  onClick={() => onPreviewPage?.(idx)}
                  className="relative aspect-[3/4] w-full bg-slate-200 overflow-hidden cursor-pointer group/thumb"
                  title="Click to inspect page image"
                >
                  {page.previewUrl ? (
                    <img
                      src={page.previewUrl}
                      alt={`Page ${idx + 1}`}
                      className={cn(
                        "h-full w-full object-cover transition-opacity duration-150 group-hover/thumb:scale-105 transition-transform duration-200",
                        page.status === "ready" ? "opacity-100" : "opacity-75"
                      )}
                    />
                  ) : (
                    <div className="grid h-full place-items-center text-slate-400">
                      <FileImage className="h-8 w-8" />
                    </div>
                  )}

                  {/* Hover Quick-Inspect Badge */}
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/thumb:opacity-100 flex flex-col items-center justify-center gap-1 text-white transition-opacity duration-150">
                    <div className="rounded-full bg-black/60 p-2 shadow">
                      <Eye className="h-4 w-4" />
                    </div>
                    <span className="font-mono text-[10px] font-bold uppercase tracking-wider">View Page</span>
                  </div>

                  {/* Real-time Status Overlay */}
                  <div className="absolute inset-x-0 bottom-0 p-1.5 bg-gradient-to-t from-black/80 via-black/40 to-transparent">
                    {page.status === "ready" && (
                      <div className="flex items-center gap-1 font-mono text-[10px] font-bold text-emerald-300">
                        <CheckCircle2 className="h-3 w-3 shrink-0" />
                        <span className="truncate">R2 WebP Ready</span>
                      </div>
                    )}

                    {page.status === "converting" && (
                      <div className="flex items-center gap-1 font-mono text-[10px] font-bold text-amber-300">
                        <Loader2 className="h-3 w-3 animate-spin shrink-0" />
                        <span className="truncate">Converting to WebP</span>
                      </div>
                    )}

                    {page.status === "uploading" && (
                      <div className="flex items-center gap-1 font-mono text-[10px] font-bold text-sky-300">
                        <Loader2 className="h-3 w-3 animate-spin shrink-0" />
                        <span className="truncate">Uploading to R2</span>
                      </div>
                    )}

                    {page.status === "inspecting" && (
                      <div className="flex items-center gap-1 font-mono text-[10px] font-bold text-slate-200">
                        <Loader2 className="h-3 w-3 animate-spin shrink-0" />
                        <span className="truncate">Inspecting format</span>
                      </div>
                    )}

                    {page.status === "error" && (
                      <div className="flex items-center justify-between gap-1 font-mono text-[10px] font-bold text-red-300">
                        <span className="truncate">Upload Error</span>
                        {onRetryPage && (
                          <button
                            type="button"
                            onClick={() => onRetryPage(idx)}
                            className="inline-flex items-center gap-0.5 rounded bg-red-600 px-1.5 py-0.5 text-white hover:bg-red-700"
                            title="Retry upload"
                          >
                            <RefreshCw className="h-2.5 w-2.5" />
                            <span>Retry</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                </div>

                {/* Card Footer: Metadata and Reorder Controls */}
                <div className="flex items-center justify-between p-2 bg-white border-t border-[#D9DEE5]">
                  <div className="min-w-0 pr-1">
                    <p className="truncate font-mono text-[10px] text-[#081C2C] font-semibold">
                      {page.isAlreadyWebp ? "Original WebP" : "Optimized WebP"}
                    </p>
                    <p className="truncate font-mono text-[9px] text-[#667085]">
                      {fileSize(page.webpSize || page.originalSize)}
                    </p>
                  </div>
                  <div className="flex items-center gap-0.5">
                    <button
                      type="button"
                      disabled={idx === 0 || isProcessing}
                      onClick={() => onMovePage(idx, idx - 1)}
                      className="grid h-5 w-5 place-items-center rounded bg-[#F7F7F4] text-[#081C2C] hover:bg-[#D9DEE5] disabled:opacity-30 cursor-pointer"
                      title="Move page earlier"
                    >
                      <ChevronLeft className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === pages.length - 1 || isProcessing}
                      onClick={() => onMovePage(idx, idx + 1)}
                      className="grid h-5 w-5 place-items-center rounded bg-[#F7F7F4] text-[#081C2C] hover:bg-[#D9DEE5] disabled:opacity-30 cursor-pointer"
                      title="Move page later"
                    >
                      <ChevronRight className="h-3 w-3" />
                    </button>
                  </div>
                </div>

                {/* Show detailed error on card if error occurred */}
                {page.status === "error" && page.errorMessage && (
                  <div className="p-1.5 bg-red-50 border-t border-red-200 text-[10px] font-mono text-red-700 leading-tight">
                    {page.errorMessage}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {displayedError && (
        <p className="text-xs font-semibold text-red-600 bg-red-50 p-2.5 rounded-lg border border-red-200">
          {displayedError}
        </p>
      )}
    </div>
  );
}
