import { useEffect, useRef, useState } from "react";
import { supabase } from "@/lib/supabase";
import { logAdminAction } from "@/services/auditService";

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

export function useAdminSession(
  isActiveAdmin: boolean,
  onSessionExpired: () => void,
  timeoutMinutes = 30
) {
  const [deviceInfo, setDeviceInfo] = useState<SessionDeviceInfo | null>(null);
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

    const timeoutMs = timeoutMinutes * 60 * 1000;
    lastActiveRef.current = Date.now();

    // Throttled activity updater (at most once every 15 seconds)
    const handleActivity = () => {
      const now = Date.now();
      if (now - throttleTimerRef.current > 15000) {
        throttleTimerRef.current = now;
        lastActiveRef.current = now;
      }
    };

    const events = ["mousedown", "keydown", "touchstart", "scroll", "click"];
    events.forEach((ev) => window.addEventListener(ev, handleActivity, { passive: true }));

    // Check inactivity every 30 seconds
    const interval = setInterval(async () => {
      const idleTime = Date.now() - lastActiveRef.current;
      if (idleTime >= timeoutMs) {
        clearInterval(interval);
        try {
          await logAdminAction({
            action: "SESSION_EXPIRED_INACTIVITY",
            metadata: { idleMinutes: Math.round(idleTime / 60000) },
          });
          await supabase.auth.signOut();
        } catch {}
        onSessionExpired();
      }
    }, 30000);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, handleActivity));
      clearInterval(interval);
    };
  }, [isActiveAdmin, timeoutMinutes, onSessionExpired]);

  return { deviceInfo };
}
