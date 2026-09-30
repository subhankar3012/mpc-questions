import { Check, FileText, Trash2, Upload, UploadCloud } from "lucide-react";
import { useRef, useState, type DragEvent } from "react";
import { fileSize } from "@/lib/format";
import { validateFile } from "@/services/api";
import { cn } from "@/utils/cn";

type Props = {
  file: File | null;
  onChange: (file: File | null) => void;
  error?: string;
};

export function UploadDropzone({ file, onChange, error }: Props) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [validationError, setValidationError] = useState<string | null>(null);

  const handleSelect = (f: File | undefined) => {
    if (!f) return;
    const err = validateFile(f);
    setValidationError(err);
    onChange(err ? null : f);
  };

  const handleDrop = (e: DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    handleSelect(e.dataTransfer.files?.[0]);
  };

  const displayedError = validationError ?? error;

  return (
    <div>
      <input
        ref={inputRef}
        type="file"
        accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
        className="sr-only"
        id="question-paper-file"
        onChange={(e) => handleSelect(e.target.files?.[0])}
      />

      {file ? (
        /* Selected State: filename, file size, icon, remove */
        <div className="rounded-xl border border-line bg-surface p-4 shadow-xs">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-blue-50 text-academic-blue" aria-hidden="true">
                <FileText className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold text-navy flex items-center gap-1.5">
                  <Check className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span className="truncate">{file.name}</span>
                </p>
                <p className="text-xs text-ink-muted mt-0.5">
                  {fileSize(file.size)} • Ready for submission
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => inputRef.current?.click()}
                className="rounded-lg border border-line px-2.5 py-1.5 text-xs font-semibold text-navy hover:bg-surface-soft shadow-2xs"
              >
                Change
              </button>
              <button
                type="button"
                onClick={() => onChange(null)}
                className="grid h-8 w-8 place-items-center rounded-lg text-ink-muted hover:text-danger hover:bg-danger-soft transition-colors"
                title="Remove file"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      ) : (
        /* Dropzone Box matching Section 16 */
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
            "group relative flex flex-col items-center justify-center rounded-2xl border-2 border-dashed p-8 text-center transition-all duration-150 cursor-pointer",
            isDragOver
              ? "border-academic-blue bg-blue-50/50"
              : displayedError
                ? "border-danger bg-danger-soft/20"
                : "border-line bg-surface hover:border-academic-blue/60 hover:bg-surface-soft/40 shadow-xs",
          )}
        >
          <div className="mb-3 grid h-12 w-12 place-items-center rounded-xl bg-blue-50 text-academic-blue group-hover:scale-105 transition-transform">
            <Upload className="h-6 w-6" />
          </div>

          <p className="text-sm font-bold text-navy">
            Drop your paper here
          </p>
          <p className="mt-1 text-xs text-ink-muted">
            or <span className="font-semibold text-academic-blue group-hover:underline">browse files</span> from your computer
          </p>

          <span className="mt-3 rounded-full bg-surface-soft px-2.5 py-0.5 text-[11px] font-medium text-ink-muted">
            PDF, JPG, PNG (up to 15MB)
          </span>
        </div>
      )}

      {displayedError && (
        <p className="mt-2 text-xs font-semibold text-danger flex items-center gap-1">
          <span>●</span> {displayedError}
        </p>
      )}
    </div>
  );
}
