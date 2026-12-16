import { AnimatePresence, motion } from "framer-motion";
import { ExternalLink, X } from "lucide-react";
import { useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { NOTICE_TYPES, type Notice, type NoticeButton } from "@/services/noticeService";
import { sanitizeHtml } from "@/utils/sanitizeHtml";

interface NoticeModalProps {
  notice: Notice | null;
  isOpen: boolean;
  onClose: () => void;
  isPreview?: boolean;
}

export function NoticeModal({
  notice,
  isOpen,
  onClose,
  isPreview = false,
}: NoticeModalProps) {
  const navigate = useNavigate();
  const modalRef = useRef<HTMLDivElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  // Lock background scroll when open
  useEffect(() => {
    if (isOpen) {
      const prevOverflow = document.body.style.overflow;
      document.body.style.overflow = "hidden";
      closeButtonRef.current?.focus();

      const handleKeyDown = (e: KeyboardEvent) => {
        if (e.key === "Escape") {
          e.preventDefault();
          onClose();
        }
      };
      window.addEventListener("keydown", handleKeyDown);

      return () => {
        document.body.style.overflow = prevOverflow;
        window.removeEventListener("keydown", handleKeyDown);
      };
    }
  }, [isOpen, onClose]);

  if (!isOpen || !notice) return null;

  const typeConfig = NOTICE_TYPES.find((t) => t.id === notice.notice_type) || NOTICE_TYPES[0];
  const sanitizedContent = sanitizeHtml(notice.content);
  const buttons: NoticeButton[] = notice.buttons && notice.buttons.length > 0
    ? [...notice.buttons].sort((a, b) => a.sort_order - b.sort_order)
    : [];

  const handleButtonClick = (btn: NoticeButton) => {
    if (btn.action_type === "internal") {
      onClose();
      navigate(btn.target);
    } else {
      window.open(btn.target, "_blank", "noopener,noreferrer");
      if (!isPreview) {
        onClose();
      }
    }
  };

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
        {/* Backdrop */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="fixed inset-0 bg-[#081C2C]/55 backdrop-blur-2xs"
          onClick={onClose}
          aria-hidden="true"
        />

        {/* Modal Card */}
        <motion.div
          ref={modalRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby="notice-modal-title"
          aria-describedby="notice-modal-content"
          initial={{ opacity: 0, scale: 0.96, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 8 }}
          transition={{ duration: 0.2, ease: "easeOut" }}
          className="relative z-10 w-full max-w-[540px] rounded-2xl border border-[#D9DEE5] bg-white shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
        >
          {/* Preview Banner if in admin preview */}
          {isPreview && (
            <div className="bg-[#2563EB] text-white px-4 py-1 text-center font-mono text-[10px] font-bold uppercase tracking-wider">
              Admin Live Preview Mode: Not Saved Yet
            </div>
          )}

          {/* Close Button Header Bar */}
          <div className="flex items-center justify-between border-b border-[#D9DEE5]/60 px-5 sm:px-6 pt-4 pb-3">
            <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#2563EB] bg-blue-50 px-2 py-0.5 rounded-md">
              {typeConfig.badge}
            </span>

            <button
              ref={closeButtonRef}
              type="button"
              onClick={onClose}
              className="grid h-8 w-8 place-items-center rounded-lg text-[#667085] hover:bg-[#F1F3F5] hover:text-[#081C2C] transition-colors cursor-pointer"
              aria-label="Close notice"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Scrollable Body Container */}
          <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-4">
            {/* Optional Banner Image */}
            {notice.image_url && (
              <div className="overflow-hidden rounded-xl border border-[#D9DEE5] bg-[#F7F7F4]">
                <img
                  src={notice.image_url}
                  alt={notice.title}
                  width={800}
                  height={400}
                  className="w-full max-h-[220px] object-cover object-center"
                  loading="eager"
                />
              </div>
            )}

            {/* Notice Title */}
            <h2
              id="notice-modal-title"
              className="text-lg sm:text-xl font-extrabold tracking-tight text-[#081C2C] leading-snug"
            >
              {notice.title}
            </h2>

            {/* Rich Content (Sanitized) */}
            <div
              id="notice-modal-content"
              className="text-xs sm:text-sm text-[#4B5563] leading-relaxed space-y-2.5 prose-notice"
              dangerouslySetInnerHTML={{ __html: sanitizedContent }}
            />
          </div>

          {/* Action Buttons Footer */}
          {buttons.length > 0 && (
            <div className="border-t border-[#D9DEE5] bg-[#F7F7F4]/60 px-5 sm:px-6 py-4">
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-end gap-2.5">
                {buttons.map((btn, index) => {
                  const isPrimary = btn.style === "primary";
                  return (
                    <button
                      key={btn.id || index}
                      type="button"
                      onClick={() => handleButtonClick(btn)}
                      className={
                        isPrimary
                          ? "flex h-10 items-center justify-center gap-2 rounded-xl bg-[#081C2C] px-5 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-paper hover:bg-[#2563EB] transition-all cursor-pointer"
                          : "flex h-10 items-center justify-center gap-2 rounded-xl border border-[#D9DEE5] bg-white px-5 font-mono text-xs font-bold uppercase tracking-wider text-[#081C2C] hover:bg-[#F1F3F5] transition-all cursor-pointer"
                      }
                    >
                      <span>{btn.label}</span>
                      {btn.action_type === "external" && (
                        <ExternalLink className="h-3.5 w-3.5 opacity-70" />
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </motion.div>
      </div>
    </AnimatePresence>
  );
}
