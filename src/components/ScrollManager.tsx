import { useEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

const scrollPositions = new Map<string, number>();

/**
 * Manages route scroll cleanly:
 * - Scrolls to top on forward navigation to new routes
 * - Restores scroll position on browser POP navigation back to list feeds (/questions, /syllabus)
 */
export function ScrollManager() {
  const { pathname, search } = useLocation();
  const navType = useNavigationType();
  const prevKeyRef = useRef<string>(`${pathname}${search}`);

  useEffect(() => {
    const saveCurrent = () => {
      scrollPositions.set(`${pathname}${search}`, window.scrollY);
    };
    window.addEventListener("scroll", saveCurrent, { passive: true });
    return () => {
      saveCurrent();
      window.removeEventListener("scroll", saveCurrent);
    };
  }, [pathname, search]);

  useEffect(() => {
    const fullKey = `${pathname}${search}`;
    const prevKey = prevKeyRef.current;
    prevKeyRef.current = fullKey;

    if (navType === "POP") {
      const saved = scrollPositions.get(fullKey);
      if (typeof saved === "number" && saved > 0) {
        requestAnimationFrame(() => window.scrollTo(0, saved));
        return;
      }
    }

    const prevPath = prevKey.split("?")[0];
    // Preserve scroll when only query filters change within the same feed
    if (prevPath === pathname) return;

    window.scrollTo(0, 0);
  }, [pathname, search, navType]);

  return null;
}
