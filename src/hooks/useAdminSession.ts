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
 * Returns the milliseconds remaining before session inactivity timeout.
 */
export function getAdminSessionRemainingMs(timeoutMs: number = ADMIN_SESSION_TIMEOUT_MS): number {
  if (typeof window === "undefined" || !window.localStorage) return timeoutMs;
  const stored = localStorage.getItem(ADMIN_LAST_ACTIVITY_KEY);
  if (!stored) return timeoutMs;
  const lastActive = parseInt(stored, 10);
  if (isNaN(lastActive) || lastActive <= 0) return timeoutMs;
  const elapsed = Date.now() - lastActive;
  return Math.max(0, timeoutMs - elapsed);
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
 * Clears the persistent admin activity timestamp and Supabase browser credentials upon explicit logout or expiration.
 */
export function clearAdminActivity(): void {
  if (typeof window !== "undefined" && window.localStorage) {
    try {
      localStorage.removeItem(ADMIN_LAST_ACTIVITY_KEY);
      // Clean up Supabase tokens to prevent unverified auto-login
      for (let i = localStorage.length - 1; i >= 0; i--) {
        const key = localStorage.key(i);
        if (key && (key.startsWith("sb-") || key.includes("supabase.auth"))) {
          localStorage.removeItem(key);
        }
      }
    } catch {}
  }
}

export function useAdminSession(
  isActiveAdmin: boolean,
  onSessionExpired: () => void,
  timeoutMinutes = ADMIN_SESSION_TIMEOUT_MINUTES
) {
  const [deviceInfo, setDeviceInfo] = useState<SessionDeviceInfo | null>(null);
  const [remainingMinutes, setRemainingMinutes] = useState<number>(timeoutMinutes);
  const timeoutMs = timeoutMinutes * 60 * 1000;
  const lastActiveRef = useRef<number>(Date.now());
  const throttleTimerRef = useRef<number>(0);
  const isExpiringRef = useRef<boolean>(false);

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
    if (!isActiveAdmin) {
      isExpiringRef.current = false;
      return;
    }

    // 1. Initial Check: If session already expired while window/tab was closed, expire immediately
    const stored = localStorage.getItem(ADMIN_LAST_ACTIVITY_KEY);
    if (stored) {
      const lastActive = parseInt(stored, 10);
      if (!isNaN(lastActive) && lastActive > 0) {
        if (Date.now() - lastActive >= timeoutMs) {
          clearAdminActivity();
          supabase.auth.signOut().catch(() => {});
          onSessionExpired();
          return;
        }
        lastActiveRef.current = lastActive;
      } else {
        touchAdminActivity();
        lastActiveRef.current = Date.now();
      }
    } else {
      touchAdminActivity();
      lastActiveRef.current = Date.now();
    }

    // Check expiration helper function
    const checkExpiration = async () => {
      if (isExpiringRef.current) return;

      const currentStored = localStorage.getItem(ADMIN_LAST_ACTIVITY_KEY);
      const lastTime = currentStored ? parseInt(currentStored, 10) : lastActiveRef.current;
      const elapsed = Date.now() - lastTime;
      const remainingMs = Math.max(0, timeoutMs - elapsed);
      const remainingMins = Math.ceil(remainingMs / 60000);

      setRemainingMinutes(remainingMins);

      if (elapsed >= timeoutMs) {
        isExpiringRef.current = true;
        clearAdminActivity();
        try {
          await logAdminAction({
            action: "SESSION_EXPIRED_INACTIVITY",
            metadata: { idleMinutes: Math.round(elapsed / 60000) },
          });
        } catch {}
        try {
          await supabase.auth.signOut();
        } catch {}
        onSessionExpired();
      }
    };

    // Run initial check
    checkExpiration();

    // Throttled activity updater (at most once every 10 seconds on actual user interaction)
    const handleActivity = () => {
      const now = Date.now();
      if (now - throttleTimerRef.current > 10000) {
        throttleTimerRef.current = now;
        lastActiveRef.current = now;
        touchAdminActivity();
        setRemainingMinutes(timeoutMinutes);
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
          const remainingMs = Math.max(0, timeoutMs - (Date.now() - val));
          setRemainingMinutes(Math.ceil(remainingMs / 60000));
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

    // Check inactivity periodically every 5 seconds for precise enforcement
    const interval = setInterval(checkExpiration, 5000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, handleActivity));
      window.removeEventListener("storage", handleStorageChange);
      document.removeEventListener("visibilitychange", handleVisibilityOrFocus);
      window.removeEventListener("focus", handleVisibilityOrFocus);
      clearInterval(interval);
    };
  }, [isActiveAdmin, timeoutMs, onSessionExpired, timeoutMinutes]);

  return { deviceInfo, remainingMinutes };
}
