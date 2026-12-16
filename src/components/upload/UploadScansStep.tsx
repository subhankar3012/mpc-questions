import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ArrowDown,
  CheckCircle2,
  Loader2,
  Trash2,
  Upload as UploadIcon,
  XCircle,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  convertToWebp,
  MAX_COMPRESSED_WEBP_BYTES,
  MAX_PAGES_PER_UPLOAD,
  validateImageFile,
} from "@/services/storageService";
import { cn } from "@/utils/cn";

export interface WizardScanItem {
  id: string;
  file: File;
  previewUrl: string;
  status: "converting" | "converted" | "uploading" | "ready" | "error";
  webpBlob?: Blob;
  width: number;
  height: number;
  fileSize: number;
  storageKey?: string;
  publicUrl?: string;
  error?: string;
}

interface UploadScansStepProps {
  scans: WizardScanItem[];
  onScansChange: React.Dispatch<React.SetStateAction<WizardScanItem[]>>;
  stagingBusy?: boolean;
  onBack?: () => void;
  onNext: () => void;
}

export function UploadScansStep({
  scans,
  onScansChange,
  stagingBusy = false,
  onBack,
  onNext,
}: UploadScansStepProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [batchError, setBatchError] = useState("");
  const [isDragOver, setIsDragOver] = useState(false);

  const handleFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setBatchError("");

    const remainingSlots = MAX_PAGES_PER_UPLOAD - scans.length;
    if (remainingSlots <= 0) {
      setBatchError(`Maximum ${MAX_PAGES_PER_UPLOAD} pages allowed per question paper.`);
      return;
    }

    const incoming = Array.from(files).slice(0, remainingSlots);
    if (files.length > remainingSlots) {
      setBatchError(`Only ${remainingSlots} more page(s) allowed (max ${MAX_PAGES_PER_UPLOAD} per paper).`);
    }

    const added: WizardScanItem[] = incoming.map((file, idx) => ({
      id: `scan-${Date.now()}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
      file,
      previewUrl: URL.createObjectURL(file),
      status: "converting",
      width: 1200,
      height: 1600,
      fileSize: file.size,
    }));

    const nextAll = [...scans, ...added];
    onScansChange(nextAll);

    // Convert each file to EXIF-stripped WebP (<= 5 MB)
    for (const item of added) {
      const err = validateImageFile(item.file);
      if (err) {
        onScansChange((prev) =>
          prev.map((x) => (x.id === item.id ? { ...x, status: "error", error: err } : x))
        );
        continue;
      }

      try {
        let converted = await convertToWebp(item.file, 0.80, 1400);
        if (converted.size > MAX_COMPRESSED_WEBP_BYTES) {
          converted = await convertToWebp(item.file, 0.70, 1200);
        }
        if (converted.size > MAX_COMPRESSED_WEBP_BYTES) {
          throw new Error("Compressed image still exceeds 5 MB limit.");
        }
        onScansChange((prev) =>
          prev.map((x) =>
            x.id === item.id
              ? {
                  ...x,
                  status: "converted",
                  webpBlob: converted.blob,
                  previewUrl: converted.dataUrl,
                  width: converted.width,
                  height: converted.height,
                  fileSize: converted.size,
                }
              : x
          )
        );
      } catch (convErr: any) {
        onScansChange((prev) =>
          prev.map((x) =>
            x.id === item.id
              ? { ...x, status: "error", error: convErr?.message || "WebP optimization failed" }
              : x
          )
        );
      }
    }
  };

  const moveScan = (idx: number, delta: -1 | 1) => {
    const nextIdx = idx + delta;
    if (nextIdx < 0 || nextIdx >= scans.length) return;
    onScansChange((prev) => {
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(nextIdx, 0, item);
      return copy;
    });
  };

  const removeScan = (id: string) => {
    onScansChange((prev) => {
      const target = prev.find((x) => x.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((x) => x.id !== id);
    });
  };

  const handleProceed = () => {
    setBatchError("");
    if (scans.length === 0) {
      setBatchError("Please add at least one scan image.");
      return;
    }
    if (scans.some((s) => s.status === "converting")) {
      setBatchError("Please wait until all pages finish converting to WebP.");
      return;
    }
    if (scans.some((s) => s.status === "error")) {
      setBatchError("Please remove any failed scan before continuing.");
      return;
    }
    onNext();
  };

  // Whole-page drag & drop support while Step 1 is mounted
  useEffect(() => {
    const onWinDragOver = (e: DragEvent) => {
      e.preventDefault();
      if (e.dataTransfer?.types?.includes("Files")) {
        setIsDragOver(true);
      }
    };
    const onWinDragLeave = (e: DragEvent) => {
      if (e.relatedTarget === null) {
        setIsDragOver(false);
      }
    };
    const onWinDrop = (e: DragEvent) => {
      e.preventDefault();
      setIsDragOver(false);
      if (e.dataTransfer?.files?.length) {
        handleFilesSelected(e.dataTransfer.files);
      }
    };
    window.addEventListener("dragover", onWinDragOver);
    window.addEventListener("dragleave", onWinDragLeave);
    window.addEventListener("drop", onWinDrop);
    return () => {
      window.removeEventListener("dragover", onWinDragOver);
      window.removeEventListener("dragleave", onWinDragLeave);
      window.removeEventListener("drop", onWinDrop);
    };
  });

  const hasScans = scans.length > 0;

  return (
    <div
      className={cn(
        "flex min-h-[calc(100dvh-210px)] flex-col justify-between gap-5 rounded-2xl border bg-white p-5 sm:p-7 shadow-paper transition-colors duration-200",
        isDragOver ? "border-[#2563EB] bg-[#EFF6FF]/20" : "border-[#D9DEE5]"
      )}
    >
      <div className="flex flex-1 flex-col gap-5">
        <div>
          <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
            Step 1 of 3 · Scans &amp; WebP Queue
          </span>
          <h2 className="mt-1 text-lg sm:text-xl font-extrabold text-[#081C2C]">
            Add Question Paper Pages (In Order)
          </h2>
          <p className="mt-1 text-xs text-[#4B5563]">
            Images are optimized client-side to WebP and uploaded concurrently (2 pages at a time). Drag &amp; drop anywhere on this page, or tap the dashed box below.
          </p>
        </div>

        {/* Dashed Dropzone: large when empty, smoothly shrinks upward when scans are added */}
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          className={cn(
            "flex w-full items-center justify-center rounded-2xl border-2 border-dashed text-center transition-all duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] cursor-pointer",
            isDragOver
              ? "border-[#2563EB] bg-[#EFF6FF]/90"
              : "border-[#2563EB]/45 bg-[#EFF6FF]/40 hover:border-[#2563EB] hover:bg-[#EFF6FF]/70",
            hasScans
              ? "min-h-[82px] flex-row justify-between gap-4 px-5 py-3 text-left"
              : "min-h-[300px] sm:min-h-[360px] flex-1 flex-col p-8"
          )}
        >
          <input
            ref={inputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="hidden"
            onChange={(e) => {
              handleFilesSelected(e.target.files);
              e.target.value = "";
            }}
          />

          <div className={cn("flex items-center", hasScans ? "gap-3" : "flex-col")}>
            <UploadIcon
              className={cn(
                "shrink-0 text-[#2563EB] transition-all duration-300",
                hasScans ? "h-5 w-5" : "mb-3 h-9 w-9"
              )}
            />
            <div className={cn(hasScans ? "text-left" : "text-center")}>
              <span className={cn("block font-bold text-[#081C2C]", hasScans ? "text-xs sm:text-sm" : "text-base")}>
                {hasScans
                  ? "Add More Question Paper Pages"
                  : "Tap or Click to Select Question Paper Scans"}
              </span>
              <span className="mt-0.5 block text-xs text-[#667085]">
                JPG, PNG, or WebP · Max 10 MB per page · Drop anywhere on page
              </span>
            </div>
          </div>

          {hasScans && (
            <span className="shrink-0 rounded-lg bg-[#081C2C] px-3 py-1.5 font-mono text-[11px] font-bold text-white">
              + Add Pages ({scans.length})
            </span>
          )}
        </button>

      {/* Scans Grid */}
      {scans.length > 0 && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4">
          {scans.map((scan, idx) => (
            <div
              key={scan.id}
              className="flex flex-col overflow-hidden rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] p-2"
            >
              <div className="relative mb-2 aspect-[3/4] overflow-hidden rounded-lg bg-white border border-[#E5E7EB]">
                <img
                  src={scan.previewUrl}
                  alt={`Scan page ${idx + 1}`}
                  width={180}
                  height={240}
                  className="h-full w-full object-cover"
                />
                <span className="absolute left-1.5 top-1.5 rounded bg-[#081C2C]/85 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">
                  P{idx + 1}
                </span>
              </div>

              <div className="flex items-center justify-between gap-1 text-[10px] font-mono">
                <span className="truncate font-bold">
                  {scan.status === "ready" && (
                    <span className="inline-flex items-center gap-1 text-emerald-700">
                      <CheckCircle2 className="h-3 w-3" /> Ready
                    </span>
                  )}
                  {scan.status === "uploading" && (
                    <span className="inline-flex items-center gap-1 text-[#2563EB]">
                      <Loader2 className="h-3 w-3 animate-spin" /> Uploading
                    </span>
                  )}
                  {scan.status === "converting" && (
                    <span className="inline-flex items-center gap-1 text-[#667085]">
                      <Loader2 className="h-3 w-3 animate-spin" /> Optimizing
                    </span>
                  )}
                  {scan.status === "converted" && (
                    <span className="text-[#081C2C]">WebP Staged</span>
                  )}
                  {scan.status === "error" && (
                    <span className="inline-flex items-center gap-1 text-red-600">
                      <XCircle className="h-3 w-3" /> Error
                    </span>
                  )}
                </span>

                <div className="flex items-center gap-0.5">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => moveScan(idx, -1)}
                    aria-label="Move page up"
                    className="grid h-8 w-8 place-items-center rounded bg-white text-[#081C2C] disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowUp className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === scans.length - 1}
                    onClick={() => moveScan(idx, 1)}
                    aria-label="Move page down"
                    className="grid h-8 w-8 place-items-center rounded bg-white text-[#081C2C] disabled:opacity-30 cursor-pointer"
                  >
                    <ArrowDown className="h-3 w-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeScan(scan.id)}
                    aria-label="Remove page"
                    className="grid h-8 w-8 place-items-center rounded bg-white text-red-600 hover:bg-red-50 cursor-pointer"
                  >
                    <Trash2 className="h-3 w-3" />
                  </button>
                </div>
              </div>

              {scan.error && (
                <p className="mt-1 text-[10px] text-red-600 leading-tight">{scan.error}</p>
              )}
            </div>
          ))}
        </div>
      )}
      </div>

      {batchError && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-800">
          {batchError}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F1F3F5] pt-4">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#D9DEE5] bg-white px-4 py-2 font-mono text-xs font-bold text-[#081C2C] hover:bg-[#F7F7F4] cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </button>
        ) : (
          <div />
        )}

        <button
          type="button"
          disabled={stagingBusy || scans.length === 0 || scans.some((s) => s.status === "converting")}
          onClick={handleProceed}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#081C2C] px-5 py-2.5 font-mono text-xs font-bold text-white shadow-paper hover:bg-[#2563EB] disabled:opacity-40 transition-colors cursor-pointer"
        >
          <span>{stagingBusy ? "Uploading & Scanning..." : "Next: Paper Details"}</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
