import { useAdEligibility } from "@/hooks/useAdEligibility";
import { useEffect, useRef } from "react";
import { useLocation } from "react-router-dom";
import { ADMIN_BASE_PATH } from "@/config/routes";
import { ADSENSE_CLIENT_ID } from "@/lib/consentManager";

interface AdSlotProps {
  paperId?: string;
  slotId?: string;
  format?: "auto" | "horizontal" | "rectangle";
  enabled?: boolean;
  className?: string;
}

const SUPPRESSED_PREFIXES = [
  "/upload",
  "/syllabus/upload",
  "/donate",
  "/contact",
  "/privacy",
  "/terms",
  "/admin",
  ADMIN_BASE_PATH,
];

/**
 * Policy-safe, CLS-zero Google AdSense container.
 * - Reserves min-height so layout never shifts when ads load.
 * - Automatically suppresses itself on utility, upload, legal, donation, admin, and noindex/404 routes.
 * - Renders only when a valid AdSense client + slot ID are configured.
 */
export function AdSlot({
  paperId, slotId,
  format = "auto",
  enabled = true,
  className = "",
}: AdSlotProps) {
  const { pathname } = useLocation();
  const pushedRef = useRef(false);
  const clientId =
    ((import.meta as any).env?.VITE_ADSENSE_CLIENT_ID || "").trim() || ADSENSE_CLIENT_ID;
  const resolvedSlot =
    (slotId || (import.meta as any).env?.VITE_ADSENSE_SLOT_DEFAULT || "").trim();

  const isNoindexPage =
    typeof document !== "undefined" &&
    Boolean(
      document
        .querySelector('meta[name="robots"]')
        ?.getAttribute("content")
        ?.toLowerCase()
        .includes("noindex")
    );

  const eligible = useAdEligibility(paperId);
  const isSuppressed = !eligible ||
    !enabled ||
    !clientId ||
    !resolvedSlot ||
    isNoindexPage ||
    SUPPRESSED_PREFIXES.some((prefix) => pathname.startsWith(prefix));

  useEffect(() => {
    if(isSuppressed){ pushedRef.current=false;return }
    if(pushedRef.current)return;
    try {
      if(!document.getElementById("mpc-adsense-script")){
        const script=document.createElement("script")
        script.id="mpc-adsense-script"
        script.async=true
        script.crossOrigin="anonymous"
        script.src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client="+encodeURIComponent(clientId)
        document.head.appendChild(script)
      }
      const adsbygoogle = ((window as any).adsbygoogle ||= []);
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
      className={`my-8 flex min-h-[108px] w-full flex-col items-center justify-center rounded-[12px] border border-[rgba(8,28,44,0.08)] bg-white px-4 py-3 ${className}`}
    >
      <span className="mb-1.5 font-mono text-[10px] uppercase tracking-wider text-[#64748B]">
        Advertisement
      </span>
      <ins
        className="adsbygoogle block w-full"
        style={{ display: "block", minHeight: "72px" }}
        data-ad-client={clientId}
        data-ad-slot={resolvedSlot}
        data-ad-format={format}
        data-full-width-responsive="true"
      />
    </aside>
  );
}
