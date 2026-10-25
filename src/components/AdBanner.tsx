import { useEffect, useRef } from "react";

declare global {
  interface Window {
    adsbygoogle?: any[];
  }
}

export type AdVariant = "horizontal" | "in-feed" | "in-article" | "sidebar";

interface AdBannerProps {
  /**
   * AdSense Ad Slot ID from your dashboard (e.g., "1234567890").
   * If omitted, a standard responsive unit is requested.
   */
  slot?: string;
  variant?: AdVariant;
  className?: string;
}

const PUBLISHER_ID = "ca-pub-6478099902530820";

export function AdBanner({ slot, variant = "horizontal", className = "" }: AdBannerProps) {
  const adRef = useRef<HTMLModElement | null>(null);
  const pushedRef = useRef(false);

  useEffect(() => {
    // Only execute if not previously pushed for this instance
    if (pushedRef.current) return;

    try {
      if (typeof window !== "undefined") {
        (window.adsbygoogle = window.adsbygoogle || []).push({});
        pushedRef.current = true;
      }
    } catch (err) {
      // Gracefully handle ad blocker or initial load failure
      console.debug("[AdSense] banner initialization notice:", err);
    }
  }, []);

  // Variant-specific reserved height and shell styling (Zero Layout Shift)
  switch (variant) {
    case "in-feed":
      return (
        <div
          className={`relative rounded-2xl border border-dashed border-[#D9DEE5] bg-[#F7F7F4]/60 p-5 shadow-2xs flex flex-col justify-between overflow-hidden min-h-[260px] ${className}`}
        >
          <div className="flex items-center justify-between mb-3">
            <span className="font-mono text-[10px] font-bold tracking-widest text-[#98A2B3] uppercase">
              Sponsored
            </span>
            <span className="rounded bg-white px-2 py-0.5 font-mono text-[9px] text-[#98A2B3] border border-[#E5E7EB]">
              Ad
            </span>
          </div>
          <div className="flex-1 flex items-center justify-center overflow-hidden">
            <ins
              ref={adRef}
              className="adsbygoogle block w-full text-center"
              style={{ display: "block" }}
              data-ad-client={PUBLISHER_ID}
              {...(slot ? { "data-ad-slot": slot } : {})}
              data-ad-format="fluid"
              data-ad-layout-key="-fb+5w+4e-db+86"
              data-full-width-responsive="true"
            />
          </div>
        </div>
      );

    case "in-article":
      return (
        <div className={`my-8 rounded-xl border border-dashed border-[#D9DEE5] bg-[#F9FAFB]/70 p-4 min-h-[140px] text-center overflow-hidden ${className}`}>
          <div className="text-right mb-1.5">
            <span className="font-mono text-[10px] text-[#98A2B3] uppercase tracking-wider">
              Advertisement
            </span>
          </div>
          <div className="flex items-center justify-center overflow-hidden min-h-[100px]">
            <ins
              ref={adRef}
              className="adsbygoogle block w-full"
              style={{ display: "block", textAlign: "center" }}
              data-ad-client={PUBLISHER_ID}
              {...(slot ? { "data-ad-slot": slot } : {})}
              data-ad-layout="in-article"
              data-ad-format="fluid"
              data-full-width-responsive="true"
            />
          </div>
        </div>
      );

    case "sidebar":
      return (
        <div className={`rounded-xl border border-dashed border-[#D9DEE5] bg-[#F9FAFB]/70 p-3 text-center overflow-hidden min-h-[250px] ${className}`}>
          <div className="text-right mb-1">
            <span className="font-mono text-[9px] text-[#98A2B3] uppercase tracking-wider">
              Advertisement
            </span>
          </div>
          <div className="flex items-center justify-center overflow-hidden min-h-[220px]">
            <ins
              ref={adRef}
              className="adsbygoogle block w-full"
              style={{ display: "block" }}
              data-ad-client={PUBLISHER_ID}
              {...(slot ? { "data-ad-slot": slot } : {})}
              data-ad-format="rectangle,vertical"
              data-full-width-responsive="true"
            />
          </div>
        </div>
      );

    case "horizontal":
    default:
      return (
        <div
          className={`w-full rounded-xl border border-dashed border-[#D9DEE5] bg-[#F7F7F4]/50 p-2 sm:p-3 my-6 min-h-[100px] sm:min-h-[110px] flex flex-col justify-center overflow-hidden ${className}`}
        >
          <div className="flex items-center justify-between mb-1 px-1">
            <span className="font-mono text-[9px] font-bold text-[#98A2B3] uppercase tracking-widest">
              Advertisement
            </span>
            <span className="font-mono text-[9px] text-[#CBD5E1]">MPC Questions</span>
          </div>
          <div className="w-full flex items-center justify-center overflow-hidden min-h-[60px] sm:min-h-[90px]">
            <ins
              ref={adRef}
              className="adsbygoogle block w-full"
              style={{ display: "block" }}
              data-ad-client={PUBLISHER_ID}
              {...(slot ? { "data-ad-slot": slot } : {})}
              data-ad-format="auto"
              data-full-width-responsive="true"
            />
          </div>
        </div>
      );
  }
}
