import { useEffect, useState } from "react";
import { getActivePublicNotice, type Notice } from "@/services/noticeService";
import { NoticeModal } from "./NoticeModal";

export function ActiveNoticeModal() {
  const [notice, setNotice] = useState<Notice | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    let isMounted = true;

    // Purge any legacy persistent dismissal keys from localStorage
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (
          key &&
          (key.startsWith("notice_dismissed") ||
            key.includes("dismissedNotice") ||
            key.includes("noticeDismissed") ||
            key.includes("alreadySeen"))
        ) {
          keysToRemove.push(key);
        }
      }
      for (const k of keysToRemove) {
        localStorage.removeItem(k);
      }
    } catch {
      // Graceful fallback for restricted storage environments
    }

    async function loadActiveNotice() {
      try {
        const active = await getActivePublicNotice();
        if (!active || !isMounted) return;

        // Display notice immediately in foreground on every visit / refresh
        setNotice(active);
        setIsOpen(true);
      } catch (err) {
        console.warn("[Notice] Failed to load active notice:", err);
      }
    }

    loadActiveNotice();

    return () => {
      isMounted = false;
    };
  }, []);

  const handleClose = () => {
    // Closes the popup for the current React render/page session only.
    // Zero localStorage or persistent storage used.
    console.log("[Notice] Popup closed for current view session.");
    setIsOpen(false);
  };

  if (!notice || !isOpen) return null;

  return (
    <NoticeModal
      notice={notice}
      isOpen={isOpen}
      onClose={handleClose}
      isPreview={false}
    />
  );
}
