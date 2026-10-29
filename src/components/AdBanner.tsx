/**
 * MPC Questions: Google AdSense AdBanner Placement Component
 *
 * NOTE: Visible ad placements are temporarily disabled per project policy.
 * The underlying Google AdSense integration, publisher ID, and script loader remain active.
 */

declare global {
  interface Window {
    adsbygoogle?: any[];
  }
}

export type AdVariant = "horizontal" | "in-feed" | "in-article" | "sidebar";

export interface AdBannerProps {
  /**
   * AdSense Ad Slot ID from your dashboard (e.g., "1234567890").
   * If omitted, a standard responsive unit is requested.
   */
  slot?: string;
  variant?: AdVariant;
  className?: string;
}

export const PUBLISHER_ID = "ca-pub-6478099902530820";

export function AdBanner(_props: AdBannerProps) {
  // Visible ad rendering is temporarily disabled.
  // Returns null to prevent rendering ad containers, layout shifts, or blank wrappers.
  return null;
}
