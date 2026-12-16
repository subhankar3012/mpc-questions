import { Wifi, WifiOff } from "lucide-react";
import { useEffect, useRef, useState } from "react";

type StatusState = "hidden" | "offline" | "reconnected";

/**
 * Floating hairline network status indicator.
 * Zero CLS (fixed positioning), listens to browser online/offline events.
 */
export function NetworkStatusBanner() {
  const [status, setStatus] = useState<StatusState>(() =>
    typeof navigator !== "undefined" && navigator.onLine === false ? "offline" : "hidden"
  );
  const wasOfflineRef = useRef(
    typeof navigator !== "undefined" && navigator.onLine === false
  );
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const handleOffline = () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      wasOfflineRef.current = true;
      setStatus("offline");
    };

    const handleOnline = () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (wasOfflineRef.current) {
        wasOfflineRef.current = false;
        setStatus("reconnected");
        timerRef.current = setTimeout(() => {
          setStatus("hidden");
        }, 3000);
      } else {
        setStatus("hidden");
      }
    };

    window.addEventListener("offline", handleOffline);
    window.addEventListener("online", handleOnline);

    return () => {
      window.removeEventListener("offline", handleOffline);
      window.removeEventListener("online", handleOnline);
      if (timerRef.current) clearTimeout(timerRef.current);
    };
  }, []);

  if (status === "hidden") return null;

  const isOffline = status === "offline";

  return (
    <div
      role="status"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-[66px] sm:top-[76px] z-[var(--z-toast)] flex justify-center px-3 print:hidden"
    >
      <div
        className={
          isOffline
            ? "pointer-events-auto inline-flex items-center gap-2 rounded-[10px] border border-amber-300 bg-white px-3.5 py-2 text-xs font-medium text-[#081C2C] shadow-[0_6px_18px_rgba(8,28,44,0.08)]"
            : "pointer-events-auto inline-flex items-center gap-2 rounded-[10px] border border-emerald-300 bg-white px-3.5 py-2 text-xs font-medium text-[#081C2C] shadow-[0_6px_18px_rgba(8,28,44,0.08)]"
        }
      >
        {isOffline ? (
          <WifiOff className="h-3.5 w-3.5 shrink-0 text-amber-600" strokeWidth={1.75} aria-hidden="true" />
        ) : (
          <Wifi className="h-3.5 w-3.5 shrink-0 text-emerald-600" strokeWidth={1.75} aria-hidden="true" />
        )}
        <span>
          {isOffline
            ? "You are offline. Some features may be unavailable."
            : "Back online"}
        </span>
      </div>
    </div>
  );
}
