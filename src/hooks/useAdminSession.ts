import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { logAdminAction } from "@/services/auditService";

export const ADMIN_LAST_ACTIVITY_KEY = "mpc_admin_last_activity";
export const ADMIN_SESSION_TIMEOUT_MINUTES = 30;
export const ADMIN_SESSION_TIMEOUT_MS = ADMIN_SESSION_TIMEOUT_MINUTES * 60 * 1000;

export interface SessionDeviceInfo {
  browser: string;
  os: string;
  deviceType: "Desktop" | "Mobile" | "Tablet";
  userAgent: string;
  loginTime: string;
}

export function parseUserAgent(ua: string): {
  browser: string;
  os: string;
  deviceType: "Desktop" | "Mobile" | "Tablet";
} {
  let browser = "Web Browser";
  let os = "Unknown OS";
  let deviceType: "Desktop" | "Mobile" | "Tablet" = "Desktop";

  // OS Detection
  if (/Windows/i.test(ua)) os = "Windows";
  else if (/Macintosh|Mac OS X/i.test(ua)) os = "macOS";
  else if (/Android/i.test(ua)) os = "Android";
  else if (/iPhone|iPad|iPod/i.test(ua)) os = "iOS";
  else if (/Linux/i.test(ua)) os = "Linux";

  // Device Type
  if (/iPad|Tablet/i.test(ua)) deviceType = "Tablet";
  else if (/Mobi|Android|iPhone/i.test(ua)) deviceType = "Mobile";

  // Browser Detection
  if (/Edg\//i.test(ua)) browser = "Microsoft Edge";
  else if (/Chrome\//i.test(ua)) browser = "Chrome";
  else if (/Firefox\//i.test(ua)) browser = "Firefox";
  else if (/Safari\//i.test(ua) && !/Chrome/i.test(ua)) browser = "Safari";
  else if (/OPR|Opera/i.test(ua)) browser = "Opera";

  return { browser, os, deviceType };
}

/**
 * Checks whether the stored admin last activity timestamp has exceeded the timeout threshold.
 * Persists in localStorage so that closing the tab or browser window for > 30 minutes
 * will reliably expire the session upon next visit.
 */
export function isStoredAdminSessionExpired(timeoutMs: number = ADMIN_SESSION_TIMEOUT_MS): boolean {
  if (typeof window === "undefined" || !window.localStorage) return false;
  const stored = localStorage.getItem(ADMIN_LAST_ACTIVITY_KEY);
  if (!stored) return false;
  const lastActive = parseInt(stored, 10);
  if (isNaN(lastActive) || lastActive <= 0) return false;
  return Date.now() - lastActive >= timeoutMs;
}

/**
 * Updates the persistent admin last activity timestamp in localStorage.
 */
export function touchAdminActivity(): void {
  if (typeof window !== "undefined" && window.localStorage) {
    try {
      localStorage.setItem(ADMIN_LAST_ACTIVITY_KEY, String(Date.now()));
    } catch {}
  }
}

/**
 * Clears the persistent admin activity timestamp upon explicit logout or expiration.
 */
export function clearAdminActivity(): void {
  if (typeof window !== "undefined" && window.localStorage) {
    try {
      localStorage.removeItem(ADMIN_LAST_ACTIVITY_KEY);
    } catch {}
  }
}

export function useAdminSession(
  isActiveAdmin: boolean,
  onSessionExpired: () => void,
  timeoutMinutes = ADMIN_SESSION_TIMEOUT_MINUTES
) {
  const [deviceInfo, setDeviceInfo] = useState<SessionDeviceInfo | null>(null);
  const timeoutMs = timeoutMinutes * 60 * 1000;
  const lastActiveRef = useRef<number>(Date.now());
  const throttleTimerRef = useRef<number>(0);

  useEffect(() => {
    if (typeof navigator !== "undefined") {
      const ua = navigator.userAgent;
      const parsed = parseUserAgent(ua);
      setDeviceInfo({
        ...parsed,
        userAgent: ua,
        loginTime: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      });
    }
  }, []);

  useEffect(() => {
    if (!isActiveAdmin) return;

    // 1. Check if the session already expired while the browser tab or window was closed
    if (isStoredAdminSessionExpired(timeoutMs)) {
      clearAdminActivity();
      supabase.auth.signOut().catch(() => {});
      onSessionExpired();
      return;
    }

    // Initialize/refresh persistent timestamp on mount
    touchAdminActivity();
    lastActiveRef.current = Date.now();

    // Check expiration helper function
    const checkExpiration = async () => {
      const stored = localStorage.getItem(ADMIN_LAST_ACTIVITY_KEY);
      const lastTime = stored ? parseInt(stored, 10) : lastActiveRef.current;
      const idleTime = Date.now() - lastTime;

      if (idleTime >= timeoutMs) {
        clearAdminActivity();
        try {
          await logAdminAction({
            action: "SESSION_EXPIRED_INACTIVITY",
            metadata: { idleMinutes: Math.round(idleTime / 60000) },
          });
          await supabase.auth.signOut();
        } catch {}
        onSessionExpired();
      }
    };

    // Throttled activity updater (at most once every 10 seconds)
    const handleActivity = () => {
      const now = Date.now();
      if (now - throttleTimerRef.current > 10000) {
        throttleTimerRef.current = now;
        lastActiveRef.current = now;
        touchAdminActivity();
      }
    };

    const events = ["mousedown", "keydown", "touchstart", "scroll", "click"];
    events.forEach((ev) => window.addEventListener(ev, handleActivity, { passive: true }));

    // Synchronize activity across multiple open admin tabs in the same browser
    const handleStorageChange = (e: StorageEvent) => {
      if (e.key === ADMIN_LAST_ACTIVITY_KEY && e.newValue) {
        const val = parseInt(e.newValue, 10);
        if (!isNaN(val)) {
          lastActiveRef.current = val;
        }
      }
    };
    window.addEventListener("storage", handleStorageChange);

    // Visibility / focus listener: when user returns to this tab or wakes screen, immediately check expiration
    const handleVisibilityOrFocus = () => {
      if (document.visibilityState === "visible") {
        checkExpiration();
      }
    };
    document.addEventListener("visibilitychange", handleVisibilityOrFocus);
    window.addEventListener("focus", handleVisibilityOrFocus);

    // Save activity timestamp before window/tab is closed
    const handleBeforeUnload = () => {
      touchAdminActivity();
    };
    window.addEventListener("beforeunload", handleBeforeUnload);

    // Check inactivity periodically every 15 seconds
    const interval = setInterval(checkExpiration, 15000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, handleActivity));
      window.removeEventListener("storage", handleStorageChange);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
      window.removeEventListener("focus", handleVisibilityOrFocus);
      window.removeEventListener("beforeunload", handleBeforeUnload);
      clearInterval(interval);
    };
  }, [isActiveAdmin, timeoutMs, onSessionExpired]);

  return { deviceInfo };
}
