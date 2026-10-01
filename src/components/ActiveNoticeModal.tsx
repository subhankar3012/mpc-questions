import { useEffect, useState } from "react";
import { getActivePublicNotice, type Notice } from "@/services/noticeService";
import { NoticeModal } from "./NoticeModal";

export function ActiveNoticeModal() {
  const [notice, setNotice] = useState<Notice | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    let isMounted = true;

    async function loadActiveNotice() {
      try {
        const active = await getActivePublicNotice();
        if (!active || !isMounted) return;

        // Check dismissal persistence
        const dismissedKey = `notice_dismissed_${active.id}`;
        const isDismissed = localStorage.getItem(dismissedKey);

        if (!isDismissed) {
          setNotice(active);
          setIsOpen(true);
        }
      } catch (err) {
        // Silently catch to prevent disruption of student browsing
        console.warn("[ActiveNoticeModal] Failed to load notice:", err);
      }
    }

    loadActiveNotice();

    return () => {
      isMounted = false;
    };
  }, []);

  const handleClose = () => {
    if (notice?.id) {
      try {
        localStorage.setItem(`notice_dismissed_${notice.id}`, "true");
      } catch (e) {
        // Handle private browsing quota exceptions gracefully
      }
    }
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
