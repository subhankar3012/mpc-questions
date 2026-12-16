import { Image as ImageIcon, Trash2, Upload } from "lucide-react";
import React, { useRef, useState } from "react";

interface NoticeImageUploaderProps {
  currentImageUrl?: string | null;
  onImageSelected: (file: File | null) => void;
  onImageRemoved: () => void;
}

export function NoticeImageUploader({
  currentImageUrl,
  onImageSelected,
  onImageRemoved,
}: NoticeImageUploaderProps) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [localPreview, setLocalPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const activeUrl = localPreview || currentImageUrl;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const file = files[0];
    const validMimes = ["image/jpeg", "image/png", "image/webp"];

    if (!validMimes.includes(file.type)) {
      setError("Please select a valid image file (JPG, PNG, or WebP).");
      return;
    }

    if (file.size > 8 * 1024 * 1024) {
      setError("Selected image must be under 8MB.");
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    setLocalPreview(objectUrl);
    onImageSelected(file);
  };

  const handleRemove = () => {
    setLocalPreview(null);
    setError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
    onImageSelected(null);
    onImageRemoved();
  };

  return (
    <div className="space-y-2">
      <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider">
        Notice Banner Image (Optional)
      </label>

      {error && (
        <div className="rounded-lg border border-red-200 bg-red-50 p-2.5 text-xs text-red-700">
          {error}
        </div>
      )}

      {activeUrl ? (
        <div className="relative overflow-hidden rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] shadow-2xs group">
          <img
            src={activeUrl}
            alt="Notice Banner"
            width={600}
            height={180}
            className="w-full max-h-[180px] object-cover object-center"
          />
          <div className="absolute inset-0 bg-[#081C2C]/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex h-8 items-center gap-1.5 rounded-lg bg-white px-3 text-xs font-bold text-[#081C2C] shadow-paper hover:bg-[#F7F7F4] transition-colors cursor-pointer"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Replace</span>
            </button>
            <button
              type="button"
              onClick={handleRemove}
              className="flex h-8 items-center gap-1.5 rounded-lg bg-red-600 px-3 text-xs font-bold text-white shadow-paper hover:bg-red-700 transition-colors cursor-pointer"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Remove</span>
            </button>
          </div>
        </div>
      ) : (
        <div
          onClick={() => fileInputRef.current?.click()}
          className="flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-[#D9DEE5] bg-[#F7F7F4]/60 p-6 text-center hover:border-[#2563EB] hover:bg-white transition-all cursor-pointer"
        >
          <div className="grid h-10 w-10 place-items-center rounded-xl bg-blue-50 text-[#2563EB]">
            <ImageIcon className="h-5 w-5" />
          </div>
          <div>
            <span className="font-mono text-xs font-bold text-[#2563EB]">
              Click to upload notice banner
            </span>
            <p className="text-[11px] text-[#667085] mt-0.5">
              PNG, JPG or WebP (Auto-optimized to WebP on upload)
            </p>
          </div>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        accept="image/png,image/jpeg,image/webp"
        onChange={handleFileChange}
        className="sr-only"
      />
    </div>
  );
}
