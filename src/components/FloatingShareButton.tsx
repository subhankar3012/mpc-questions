import { Check, Copy, Share2, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useLocation } from "react-router-dom";
import { IconTelegram, IconWhatsApp, IconX } from "@/components/SocialIcons";
import { useToast } from "@/components/Toast";
import { getCanonicalUrl, ADMIN_BASE_PATH } from "@/config/routes";
import { cn } from "@/utils/cn";
import { copyTextWithFallback } from "@/utils/copyToClipboard";

export function FloatingShareButton() {
  const [open, setOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const { pathname, search } = useLocation();
  const toast = useToast();

  // Hide on admin portal
  const isAdmin = pathname.startsWith(ADMIN_BASE_PATH) || pathname.startsWith("/admin");

  // Close on route change
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  // Close on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    if (open) {
      document.addEventListener("mousedown", handleClickOutside);
      return () => document.removeEventListener("mousedown", handleClickOutside);
    }
  }, [open]);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && open) {
        setOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  if (isAdmin) return null;

  const getShareData = () => {
    const isPaper = pathname.startsWith("/questions/") || pathname.startsWith("/paper/");
    const title = document.title || "MPC Questions: Academic Archive";
    const text = isPaper
      ? `Check out this previous year question paper on MPC Questions:`
      : `Explore previous year question papers for MPC Autonomous College on MPC Questions:`;
    const url = getCanonicalUrl(`${pathname}${search || ""}`);
    return { title, text, url, isPaper };
  };

  const handleMainClick = async () => {
    const { title, text, url } = getShareData();

    // Prefer native Web Share API on supported devices (mobile browsers, Safari, Edge)
    if (navigator.share) {
      try {
        await navigator.share({ title, text, url });
        return;
      } catch (err) {
        if ((err as Error).name === "AbortError") {
          return; // User cancelled share sheet
        }
      }
    }

    // Fallback: toggle compact popup
    setOpen((prev) => !prev);
  };

  const handleCopyLink = async () => {
    const { url } = getShareData();
    const ok = await copyTextWithFallback(url);
    if (ok) {
      setCopied(true);
      toast("Link copied to clipboard");
      setTimeout(() => setCopied(false), 2000);
    } else {
      toast("Failed to copy link", "error");
    }
  };

  const { title, text, url, isPaper } = getShareData();
  const encodedUrl = encodeURIComponent(url);
  const encodedText = encodeURIComponent(`${text} ${url}`);

  return (
    <div
      ref={containerRef}
      className="fixed bottom-5 right-5 z-[var(--z-overlay)] sm:bottom-6 sm:right-6 print:hidden"
    >
      {/* Popover Fallback Menu */}
      {open && (
        <div
          role="dialog"
          aria-label="Share Options"
          className="absolute bottom-14 right-0 w-72 rounded-2xl border border-[#D9DEE5] bg-white p-4 shadow-paper-elevated animate-fadeIn"
        >
          <div className="flex items-center justify-between border-b border-[#D9DEE5] pb-2.5 mb-3">
            <div>
              <p className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#2563EB]">
                {isPaper ? "Share Question Paper" : "Share Archive"}
              </p>
              <h4 className="text-xs font-bold text-[#081C2C] truncate max-w-[190px]">
                {title}
              </h4>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="grid h-6 w-6 place-items-center rounded-md text-[#667085] hover:bg-[#F1F3F5] hover:text-[#081C2C] transition-colors"
              aria-label="Close share dialog"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="space-y-2">
            {/* Direct Copy Button */}
            <button
              type="button"
              onClick={handleCopyLink}
              className="flex w-full items-center justify-between rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] px-3 py-2 text-xs font-semibold text-[#081C2C] hover:bg-white hover:border-[#2563EB] transition-colors cursor-pointer"
            >
              <span className="flex items-center gap-2">
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5 text-[#667085]" />
                )}
                <span>{copied ? "Copied to Clipboard!" : "Copy Page Link"}</span>
              </span>
              <span className="font-mono text-[10px] text-[#667085]">URL</span>
            </button>

            {/* Quick Share Platforms */}
            <div className="grid grid-cols-3 gap-1.5 pt-1">
              <a
                href={`https://api.whatsapp.com/send?text=${encodedText}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex flex-col items-center justify-center gap-1 rounded-xl border border-[#D9DEE5] bg-white p-2.5 text-[11px] font-semibold text-[#081C2C] hover:border-emerald-500 hover:text-emerald-600 transition-colors"
                aria-label="Share on WhatsApp"
              >
                <IconWhatsApp size={16} className="text-emerald-600" />
                <span>WhatsApp</span>
              </a>

              <a
                href={`https://t.me/share/url?url=${encodedUrl}&text=${encodeURIComponent(text)}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex flex-col items-center justify-center gap-1 rounded-xl border border-[#D9DEE5] bg-white p-2.5 text-[11px] font-semibold text-[#081C2C] hover:border-[#0088cc] hover:text-[#0088cc] transition-colors"
                aria-label="Share on Telegram"
              >
                <IconTelegram size={16} className="text-[#0088cc]" />
                <span>Telegram</span>
              </a>

              <a
                href={`https://twitter.com/intent/tweet?text=${encodeURIComponent(text)}&url=${encodedUrl}`}
                target="_blank"
                rel="noopener noreferrer"
                className="flex flex-col items-center justify-center gap-1 rounded-xl border border-[#D9DEE5] bg-white p-2.5 text-[11px] font-semibold text-[#081C2C] hover:border-[#081C2C] transition-colors"
                aria-label="Share on X (Twitter)"
              >
                <IconX size={15} className="text-[#081C2C]" />
                <span>X / Post</span>
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Trigger Button: Clean, compact, accessible, non-intrusive */}
      <button
        type="button"
        onClick={handleMainClick}
        aria-label="Share this page"
        aria-expanded={open}
        className={cn(
          "flex h-11 w-11 items-center justify-center rounded-full border shadow-paper transition-all duration-200 cursor-pointer focus:outline-none focus:ring-2 focus:ring-[#2563EB]/40",
          open
            ? "border-[#2563EB] bg-[#081C2C] text-white shadow-paper-elevated scale-105"
            : "border-[#D9DEE5] bg-white text-[#081C2C] hover:border-[#2563EB] hover:text-[#2563EB] hover:shadow-paper-elevated active:scale-95"
        )}
      >
        <Share2 className="h-4.5 w-4.5" />
      </button>
    </div>
  );
}
