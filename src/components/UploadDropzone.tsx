import { Check, FileText, RefreshCw, UploadCloud } from "lucide-react";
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
        /* Selected State matching section 17:
           ✓ DBMS_2024.pdf
           2.4 MB
           [ Replace ]
        */
        <div className="rounded-md border border-line bg-white p-4 shadow-2xs">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded bg-brand-soft text-brand font-bold text-xs" aria-hidden>
                <Check className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-sm font-semibold text-ink flex items-center gap-1.5">
                  <span>✓</span>
                  <span>{file.name}</span>
                </p>
                <p className="text-xs text-muted">{fileSize(file.size)}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => inputRef.current?.click()}
              className="inline-flex items-center gap-1 rounded border border-line bg-white px-2.5 py-1 text-xs font-medium text-ink hover:border-line-strong hover:bg-black/5 transition-colors"
            >
              <RefreshCw className="h-3 w-3" />
              Replace
            </button>
          </div>
        </div>
      ) : (
        /* Empty Dropzone matching section 17:
           ┌─────────────────────────────────────┐
           │                                     │
           │         Upload Question Paper       │
           │                                     │
           │       Drag & drop or Choose File    │
           │                                     │
           │            PDF · JPG · PNG          │
           │                                     │
           └─────────────────────────────────────┘
        */
        <label
          htmlFor="question-paper-file"
          onDragOver={(e) => {
            e.preventDefault();
            setIsDragOver(true);
          }}
          onDragLeave={() => setIsDragOver(false)}
          onDrop={handleDrop}
          className={cn(
            "flex cursor-pointer flex-col items-center justify-center rounded-md border border-dashed py-8 px-4 text-center transition-colors",
            isDragOver
              ? "border-brand bg-brand-soft/40"
              : displayedError
              ? "border-danger bg-danger-soft/30"
              : "border-line-strong bg-white hover:border-ink/40",
          )}
        >
          <UploadCloud className="h-6 w-6 text-muted mb-2" aria-hidden />
          <p className="text-sm font-semibold text-ink">Upload Question Paper</p>
          <p className="mt-1 text-xs text-ink-soft">Drag & drop or Choose File</p>
          <p className="mt-2 text-[11px] uppercase tracking-wider text-muted">PDF · JPG · PNG</p>
        </label>
      )}

      {displayedError && (
        <p role="alert" className="mt-1.5 text-xs text-danger">
          {displayedError}
        </p>
      )}
    </div>
  );
}
