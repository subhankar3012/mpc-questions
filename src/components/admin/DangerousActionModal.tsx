import { AlertTriangle, Trash2, X } from "lucide-react";
import { useState, useEffect, type FormEvent } from "react";
import { Modal } from "@/components/Modal";

interface DangerousActionModalProps {
  open?: boolean;
  isOpen?: boolean;
  onClose: () => void;
  onConfirm: () => Promise<void> | void;
  title: string;
  description?: string;
  warningMessage?: string;
  itemName?: string;
  itemType?: string;
  confirmationKeyword?: string;
  confirmButtonText?: string;
  busy?: boolean;
  loading?: boolean;
  children?: React.ReactNode;
}

export function DangerousActionModal({
  open,
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  warningMessage,
  itemName,
  itemType,
  confirmationKeyword = "DELETE",
  confirmButtonText = "Delete Permanently",
  busy = false,
  loading = false,
  children,
}: DangerousActionModalProps) {
  const isModalOpen = Boolean(open ?? isOpen);
  const isBusy = Boolean(busy || loading);
  const descText = description || warningMessage || "This action cannot be undone.";
  const [typedKeyword, setTypedKeyword] = useState("");

  // Reset input when modal opens or closes
  useEffect(() => {
    if (isModalOpen) {
      setTypedKeyword("");
    }
  }, [isModalOpen]);

  const isConfirmed = typedKeyword.trim().toUpperCase() === confirmationKeyword.toUpperCase();

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (isConfirmed && !isBusy) {
      onConfirm();
    }
  };

  return (
    <Modal open={isModalOpen} onClose={onClose} title={title} size="sm">
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Warning Banner */}
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50/70 p-3.5 text-xs text-red-900 leading-relaxed">
          <AlertTriangle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
          <div>
            <p className="font-semibold text-red-950">Destructive Action Warning</p>
            <p className="mt-0.5">{descText}</p>
          </div>
        </div>

        {itemName && (
          <div className="rounded-lg border border-[#D9DEE5] bg-[#F7F7F4] px-3.5 py-2 font-mono text-xs text-[#081C2C] font-semibold break-all">
            Target: {itemName} {itemType ? `(${itemType})` : ""}
          </div>
        )}

        {children}

        <div>
          <label
            htmlFor="dangerous-action-input"
            className="block text-xs font-bold uppercase tracking-wider text-[#4B5563] mb-1.5"
          >
            Type <span className="font-mono text-red-600 font-extrabold">{confirmationKeyword}</span> to confirm:
          </label>
          <input
            id="dangerous-action-input"
            type="text"
            value={typedKeyword}
            onChange={(e) => setTypedKeyword(e.target.value)}
            placeholder={`Type ${confirmationKeyword}`}
            autoComplete="off"
            className="h-10 w-full rounded-xl border border-[#D9DEE5] bg-white px-3.5 text-sm font-mono text-[#081C2C] placeholder:text-[#9CA3AF] shadow-2xs focus:border-red-500 focus:outline-none focus:ring-2 focus:ring-red-500/15"
          />
        </div>

        <div className="flex justify-end gap-2.5 pt-3 border-t border-[#D9DEE5]">
          <button
            type="button"
            onClick={onClose}
            disabled={isBusy}
            className="rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-xs font-semibold text-[#081C2C] hover:bg-[#F1F3F5] transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={!isConfirmed || isBusy}
            className="inline-flex items-center gap-1.5 rounded-lg bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed shadow-2xs cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>{isBusy ? "Processing..." : confirmButtonText}</span>
          </button>
        </div>
      </form>
    </Modal>
  );
}
