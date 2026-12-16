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
  Trash2,
  UploadCloud,
  X,
} from "lucide-react";
import { useRef, useState, type DragEvent } from "react";
import { fileSize } from "@/lib/format";
import type { ManagedPageItem } from "@/services/imageUploadPipeline";
import { cn } from "@/utils/cn";

const ACCEPTED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/jpg"];
const MAX_IMAGE_MB = 10;
const MAX_TOTAL_MB = 50;

type Props = {
  pages: ManagedPageItem[];
  onAddFiles: (files: File[]) => void;
  onRemovePage: (index: number) => void;
  onMovePage: (from: number, to: number) => void;
  onRetryPage?: (index: number) => void;
  onPreviewPage?: (index: number) => void;
  onClearAll?: () => void;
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
  onClearAll,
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
    <div className="w-full flex flex-col">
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

      {/* STRICT ZERO-LAYOUT-SHIFT CONTAINER: EXACTLY 260px IN BOTH EMPTY & ATTACHED STATES */}
      <div className="h-[260px] w-full relative rounded-2xl overflow-hidden border border-[#D9DEE5] bg-white shadow-2xs">
        {pages.length === 0 ? (
          /* STATE A: Elevated Bento Drag & Drop Zone (100% Clickable Surface) */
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
              "group h-full w-full flex flex-col items-center justify-center p-6 text-center transition-all duration-200 cursor-pointer select-none",
              isDragOver
                ? "bg-blue-50/70 ring-4 ring-blue-500/20"
                : displayedError
                ? "bg-red-50/20"
                : "bg-white hover:bg-[#F7F7F4]/80"
            )}
          >
            {/* 3D-styled Upload Icon Container */}
            <div className="relative mb-3">
              <div className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-b from-blue-50 to-blue-100 text-[#2563EB] border border-blue-200 shadow-sm transition-transform duration-200 group-hover:scale-110 group-hover:-translate-y-0.5">
                <UploadCloud className="h-7 w-7 stroke-[2.2]" />
              </div>
              <div className="absolute -bottom-1 -right-1 rounded-full bg-[#081C2C] p-1 text-white shadow-xs">
                <Plus className="h-3 w-3 stroke-[3]" />
              </div>
            </div>

            <p className="text-base font-extrabold text-[#081C2C] tracking-tight">
              Select or drag question paper pages
            </p>
            <p className="mt-1 text-xs text-[#667085] max-w-sm leading-relaxed">
              Upload clear camera photos or scans. Pages are converted to WebP and securely stored in R2.
            </p>

            <div className="mt-3.5 flex flex-wrap items-center justify-center gap-1.5 font-mono text-[10px]">
              <span className="inline-flex items-center gap-1 rounded-full border border-[#D9DEE5] bg-[#F7F7F4] px-2.5 py-0.5 font-medium text-[#4B5563]">
                <span className="h-1.5 w-1.5 rounded-full bg-blue-600" />
                JPG, PNG, WEBP
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#D9DEE5] bg-[#F7F7F4] px-2.5 py-0.5 font-medium text-[#4B5563]">
                <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                Up to 10MB/page
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-[#D9DEE5] bg-[#F7F7F4] px-2.5 py-0.5 font-medium text-[#4B5563]">
                <span className="h-1.5 w-1.5 rounded-full bg-[#081C2C]" />
                Max 12 pages
              </span>
            </div>

            <div className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#081C2C] px-4 py-2 font-mono text-xs font-bold text-white shadow-xs group-hover:bg-[#2563EB] transition-colors">
              <span>BROWSE FROM DEVICE</span>
            </div>
          </div>
        ) : (
          /* STATE B: In-Place Attached Gallery & Sequencing Dock (Locked 260px Height) */
          <div className="h-full w-full flex flex-col justify-between bg-white">
            {/* Top Bar: Pipeline Telemetry & Actions (Height 42px) */}
            <div className="h-[42px] shrink-0 border-b border-[#D9DEE5] bg-[#F7F7F4] px-4 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <span className="rounded bg-[#081C2C] px-2 py-0.5 font-mono text-xs font-bold text-white tabular-nums">
                  {pages.length} {pages.length === 1 ? "Page" : "Pages"}
                </span>

                <span className="font-mono text-xs text-[#667085] hidden sm:inline tabular-nums">
                  {fileSize(totalSizeBytes)}
                </span>

                {/* Pipeline Status Indicator */}
                {pendingCount > 0 ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-blue-50 border border-blue-200 px-2 py-0.5 font-mono text-[10px] font-bold text-[#2563EB]">
                    <Loader2 className="h-3 w-3 animate-spin" />
                    <span>Processing {pendingCount}...</span>
                  </span>
                ) : errorCount > 0 ? (
                  <span className="inline-flex items-center gap-1 rounded-full bg-red-50 border border-red-200 px-2 py-0.5 font-mono text-[10px] font-bold text-red-600">
                    <AlertCircle className="h-3 w-3" />
                    <span>{errorCount} Error(s)</span>
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-700">
                    <CheckCircle2 className="h-3 w-3 text-emerald-600" />
                    <span>All Ready in R2</span>
                  </span>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => inputRef.current?.click()}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#D9DEE5] bg-white px-2.5 py-1 font-mono text-xs font-bold text-[#081C2C] hover:bg-[#F1F3F5] hover:text-[#2563EB] transition-colors shadow-2xs cursor-pointer"
                  title="Attach more pages to this paper"
                >
                  <Plus className="h-3 w-3 text-[#2563EB]" />
                  <span>Add Page</span>
                </button>

                {onClearAll && (
                  <button
                    type="button"
                    onClick={onClearAll}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2 py-1 font-mono text-xs font-bold text-red-600 hover:bg-red-100 transition-colors shadow-2xs cursor-pointer"
                    title="Remove all pages and start over"
                  >
                    <Trash2 className="h-3 w-3" />
                    <span className="hidden sm:inline">Clear</span>
                  </button>
                )}
              </div>
            </div>

            {/* Middle: Horizontal Smooth Page Scroll Track (Height 178px) */}
            <div className="h-[178px] flex-1 px-4 py-2.5 overflow-x-auto flex items-center gap-3 scrollbar-thin">
              {pages.map((page, idx) => (
                <div
                  key={page.id}
                  className={cn(
                    "group relative w-[112px] h-[160px] shrink-0 rounded-xl border overflow-hidden bg-slate-100 flex flex-col justify-between shadow-2xs transition-all duration-150 hover:shadow-md",
                    page.status === "error"
                      ? "border-red-300 bg-red-50/20"
                      : page.status === "ready"
                      ? "border-[#D9DEE5] hover:border-[#2563EB]"
                      : "border-blue-200 bg-blue-50/20"
                  )}
                >
                  {/* Top Overlay: Page Index & Delete Button */}
                  <div className="absolute top-1.5 inset-x-1.5 z-10 flex items-center justify-between pointer-events-auto">
                    <span className="rounded bg-[#081C2C]/90 px-1.5 py-0.5 font-mono text-[9px] font-bold text-white shadow-xs">
                      P{idx + 1}
                    </span>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        onRemovePage(idx);
                      }}
                      className="grid h-5 w-5 place-items-center rounded bg-white/95 text-red-600 hover:bg-red-600 hover:text-white shadow-xs transition-colors cursor-pointer"
                      title="Remove this page"
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </div>

                  {/* Thumbnail Image (100% Clickable to Inspect) */}
                  <div
                    role="button"
                    tabIndex={0}
                    onClick={() => onPreviewPage?.(idx)}
                    onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onPreviewPage?.(idx)}
                    className="flex-1 w-full relative overflow-hidden bg-slate-200 cursor-pointer"
                    title="Click to inspect page in full resolution"
                  >
                    {page.previewUrl ? (
                      <img
                        src={page.previewUrl}
                        alt={`Page ${idx + 1}`}
                        width={240}
                        height={320}
                        className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                      />
                    ) : (
                      <div className="grid h-full place-items-center text-slate-400">
                        <FileImage className="h-6 w-6" />
                      </div>
                    )}

                    {/* Quick-Inspect Hover Pill */}
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition-opacity duration-150">
                      <Eye className="h-4 w-4" />
                    </div>

                    {/* Micro Status Bar on Thumbnail */}
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/30 to-transparent p-1 text-center">
                      {page.status === "ready" && (
                        <span className="font-mono text-[9px] font-bold text-emerald-300">
                          Ready
                        </span>
                      )}
                      {page.status === "converting" && (
                        <span className="inline-flex items-center gap-0.5 font-mono text-[9px] font-bold text-amber-300">
                          <Loader2 className="h-2.5 w-2.5 animate-spin" />
                          <span>WebP</span>
                        </span>
                      )}
                      {page.status === "uploading" && (
                        <span className="inline-flex items-center gap-0.5 font-mono text-[9px] font-bold text-sky-300">
                          <Loader2 className="h-2.5 w-2.5 animate-spin" />
                          <span>R2</span>
                        </span>
                      )}
                      {page.status === "error" && (
                        <span className="font-mono text-[9px] font-bold text-red-300">
                          Error
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Card Bottom Dock: Reorder Arrows & Info */}
                  <div className="h-7 shrink-0 bg-white border-t border-[#D9DEE5] px-1.5 flex items-center justify-between">
                    <span className="font-mono text-[9px] text-[#667085] truncate tabular-nums">
                      {fileSize(page.webpSize || page.originalSize)}
                    </span>

                    <div className="flex items-center gap-0.5">
                      <button
                        type="button"
                        disabled={idx === 0 || isProcessing}
                        onClick={(e) => {
                          e.stopPropagation();
                          onMovePage(idx, idx - 1);
                        }}
                        className="grid h-4.5 w-4.5 place-items-center rounded bg-[#F7F7F4] text-[#081C2C] hover:bg-slate-200 disabled:opacity-30 cursor-pointer"
                        title="Move earlier"
                      >
                        <ChevronLeft className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        disabled={idx === pages.length - 1 || isProcessing}
                        onClick={(e) => {
                          e.stopPropagation();
                          onMovePage(idx, idx + 1);
                        }}
                        className="grid h-4.5 w-4.5 place-items-center rounded bg-[#F7F7F4] text-[#081C2C] hover:bg-slate-200 disabled:opacity-30 cursor-pointer"
                        title="Move later"
                      >
                        <ChevronRight className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            {/* Bottom Status Strip (Height 38px) */}
            <div className="h-[38px] shrink-0 border-t border-[#D9DEE5] bg-[#F7F7F4] px-4 flex items-center justify-between text-[11px] font-mono text-[#667085]">
              <span className="truncate">
                Click any page to inspect · Use arrows to arrange booklet order
              </span>
              <span className="shrink-0 font-bold text-[#081C2C]">
                {pages.length}/12 Pages Max
              </span>
            </div>
          </div>
        )}
      </div>

      {/* RESERVED ZERO-LAYOUT-SHIFT ERROR RAIL (Always allocated h-5 in DOM) */}
      <div className="h-5 flex items-center px-1 mt-1.5">
        {displayedError ? (
          <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-red-600 animate-fadeIn">
            <AlertCircle className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">{displayedError}</span>
          </span>
        ) : (
          <span className="font-mono text-[10px] text-[#98A2B3]">
            Inspection format: Sequential camera scan or high-definition export
          </span>
        )}
      </div>
    </div>
  );
}
