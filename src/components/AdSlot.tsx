import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { ADMIN_BASE_PATH } from "@/config/routes";

interface AdSlotProps {
  slotId?: string;
  format?: "auto" | "horizontal" | "rectangle";
  className?: string;
}

const SUPPRESSED_PREFIXES = ["/upload", "/syllabus/upload", "/donate", "/admin", ADMIN_BASE_PATH];

/**
 * Policy-safe, CLS-zero Google AdSense container.
 * - Reserves min-height so layout never shifts when ads load.
 * - Automatically suppresses itself on utility, upload, donation, and admin routes.
 * - Renders only when VITE_ADSENSE_CLIENT_ID is configured.
 */
export function AdSlot({ slotId, format = "auto", className = "" }: AdSlotProps) {
  const { pathname } = useLocation();
  const pushedRef = useRef(false);
  const clientId = ((import.meta as any).env?.VITE_ADSENSE_CLIENT_ID || "").trim();

  const isSuppressed =
    !clientId ||
    !slotId ||
    SUPPRESSED_PREFIXES.some((prefix) => pathname.startsWith(prefix));

  useEffect(() => {
    if (isSuppressed || pushedRef.current) return;
    try {
      const adsbygoogle = (window as any).adsbygoogle;
      if (Array.isArray(adsbygoogle)) {
        adsbygoogle.push({});
        pushedRef.current = true;
      }
    } catch {
      // AdSense script blocked or not yet initialized
    }
  }, [isSuppressed]);

  if (isSuppressed) return null;

  return (
    <aside
      aria-label="Sponsored advertisement"
      className={`my-6 flex min-h-[100px] w-full flex-col items-center justify-center rounded-[12px] border border-[rgba(8,28,44,0.08)] bg-white px-4 py-3 ${className}`}
    >
      <span className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-[#64748B]">
        Advertisement
      </span>
      <ins
        className="adsbygoogle block w-full"
        style={{ display: "block", minHeight: "72px" }}
        data-ad-client={clientId}
        data-ad-slot={slotId}
        data-ad-format={format}
        data-full-width-responsive="true"
      />
    </aside>
  );
}
