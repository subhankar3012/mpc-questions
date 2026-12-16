import { AnimatePresence, motion } from "framer-motion";
import { RotateCcw, X } from "lucide-react";
import { useEffect, type ReactNode } from "react";
import { createPortal } from "react-dom";

export interface MobileFilterSheetProps {
  open: boolean;
  onClose: () => void;
  title: string;
  activeCount?: number;
  onReset: () => void;
  applyLabel?: string;
  resetLabel?: string;
  children: ReactNode;
}

/**
 * Native-feeling mobile bottom sheet for /questions and /syllabus filters:
 * - Slides up smoothly from the bottom edge
 * - Locks background page scrolling while open
 * - Keeps header and Reset / Apply footer pinned while options scroll cleanly inside
 */
export function MobileFilterSheet({
  open,
  onClose,
  title,
  activeCount = 0,
  onReset,
  applyLabel = "Show results",
  resetLabel = "Reset",
  children,
}: MobileFilterSheetProps) {
  useEffect(() => {
    if (!open) return;

    const prevBodyOverflow = document.body.style.overflow;
    const prevHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      document.body.style.overflow = prevBodyOverflow;
      document.documentElement.style.overflow = prevHtmlOverflow;
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open, onClose]);

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          className="fixed inset-0 z-[var(--z-modal,60)] md:hidden"
          role="dialog"
          aria-modal="true"
          aria-label={title}
        >
          {/* Dimmed Backdrop */}
          <motion.button
            type="button"
            aria-label="Close filters"
            onClick={onClose}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="absolute inset-0 bg-[#081C2C]/45 backdrop-blur-[2px]"
          />

          {/* Bottom-Anchored Sliding Sheet */}
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            className="absolute inset-x-0 bottom-0 flex max-h-[82dvh] flex-col rounded-t-[20px] border-t border-[#D9DEE5] bg-white shadow-2xl"
          >
            {/* Drag Handle + Header */}
            <div className="shrink-0 border-b border-[rgba(8,28,44,0.08)] px-4 pt-2.5 pb-3">
              <div
                aria-hidden="true"
                className="mx-auto mb-2.5 h-1 w-10 rounded-full bg-[#CBD5E1]"
              />
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-semibold tracking-tight text-[#0F172A]">
                    {title}
                  </h2>
                  {activeCount > 0 && (
                    <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#EFF6FF] px-1.5 font-mono text-[11px] font-semibold text-[#1D4ED8]">
                      {activeCount}
                    </span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close filters"
                  className="grid h-10 w-10 place-items-center rounded-[10px] text-[#64748B] hover:bg-[#F7F7F4] hover:text-[#0F172A] transition-colors cursor-pointer"
                >
                  <X className="h-4 w-4" strokeWidth={1.5} />
                </button>
              </div>
            </div>

            {/* Scrollable Filter Fields */}
            <div className="flex-1 overflow-y-auto overscroll-contain px-4 py-3.5 space-y-3">
              {children}
            </div>

            {/* Pinned Bottom Action Bar */}
            <div className="shrink-0 flex items-center gap-2.5 border-t border-[rgba(8,28,44,0.08)] bg-white px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+12px)]">
              <button
                type="button"
                onClick={onReset}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-[10px] border border-[rgba(8,28,44,0.14)] bg-white px-4 text-xs font-medium text-[#475569] hover:bg-[#F7F7F4] hover:text-[#0F172A] transition-colors cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>{resetLabel}</span>
              </button>
              <button
                type="button"
                onClick={onClose}
                className="inline-flex min-h-[44px] flex-1 items-center justify-center rounded-[10px] bg-[#0F172A] px-5 text-xs font-semibold text-white hover:bg-[#1D4ED8] transition-colors cursor-pointer"
              >
                {applyLabel}
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body
  );
}
