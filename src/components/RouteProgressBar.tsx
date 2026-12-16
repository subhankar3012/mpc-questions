import { useEffect, useState } from "react";
import { useLocation } from "react-router-dom";

/**
 * Crisp 2px monochrome hairline progress bar at the top edge of the viewport
 * during route transitions and Suspense lazy loading (zero CLS).
 */
export function RouteProgressBar({ active = false }: { active?: boolean }) {
  const { pathname } = useLocation();
  const [navLoading, setNavLoading] = useState(false);

  useEffect(() => {
    setNavLoading(true);
    const id = setTimeout(() => setNavLoading(false), 240);
    return () => clearTimeout(id);
  }, [pathname]);

  if (!active && !navLoading) return null;

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-0 z-[var(--z-modal)] h-[2px] overflow-hidden bg-transparent print:hidden"
    >
      <div className="h-full w-2/3 animate-pulse bg-[#081C2C]" />
    </div>
  );
}
