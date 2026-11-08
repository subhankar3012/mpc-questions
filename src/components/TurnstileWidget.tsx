import { useEffect, useRef, useState } from "react";
import { LordiconShield } from "@/components/UploadIcons";

interface TurnstileWidgetProps {
  onSuccess: (token: string) => void;
  onError?: (error: any) => void;
  onExpire?: () => void;
  action?: string;
  className?: string;
}

declare global {
  interface Window {
    turnstile?: {
      render: (
        container: HTMLElement | string,
        params: {
          sitekey: string;
          callback?: (token: string) => void;
          "error-callback"?: (error: any) => void;
          "expired-callback"?: () => void;
          action?: string;
          theme?: "light" | "dark" | "auto";
          size?: "normal" | "compact" | "flexible";
          "refresh-expired"?: "auto" | "manual" | "never";
        }
      ) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId?: string) => void;
    };
    onloadTurnstileCallback?: () => void;
  }
}

/**
 * Determines the Cloudflare Turnstile public sitekey.
 * Returns the actual production verification site key.
 */
function getEffectiveSiteKey(): string {
  return (
    (import.meta as any).env?.VITE_TURNSTILE_SITE_KEY ||
    "0x4AAAAAAFLdJXoySilodyvv"
  );
}

export function TurnstileWidget({
  onSuccess,
  onError,
  onExpire,
  action = "general",
  className = "",
}: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const [loadError, setLoadError] = useState(false);

  // Keep latest callback references in refs so parent state re-renders never destroy and restart Turnstile
  const onSuccessRef = useRef(onSuccess);
  onSuccessRef.current = onSuccess;

  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  const onExpireRef = useRef(onExpire);
  onExpireRef.current = onExpire;

  useEffect(() => {
    let timer: any = null;
    let isCancelled = false;

    const renderWidget = () => {
      if (isCancelled || !window.turnstile || !containerRef.current) return;

      // If already rendered in this container, do not re-render
      if (widgetIdRef.current) return;

      try {
        const sitekey = getEffectiveSiteKey();
        const id = window.turnstile.render(containerRef.current, {
          sitekey,
          action,
          theme: "light",
          size: "normal",
          "refresh-expired": "auto",
          callback: (token: string) => {
            if (!isCancelled) {
              setLoadError(false);
              onSuccessRef.current?.(token);
            }
          },
          "error-callback": (err: any) => {
            console.warn("[Turnstile] Widget error callback:", err);
            if (!isCancelled) {
              setLoadError(true);
              onErrorRef.current?.(err);
            }
          },
          "expired-callback": () => {
            if (!isCancelled) {
              onExpireRef.current?.();
            }
          },
        });
        widgetIdRef.current = id;
      } catch (err) {
        console.warn("[Turnstile] Render error:", err);
      }
    };

    let scriptEl = document.querySelector(
      'script[src*="challenges.cloudflare.com/turnstile"]'
    ) as HTMLScriptElement | null;

    if (window.turnstile) {
      renderWidget();
    } else {
      if (!scriptEl) {
        scriptEl = document.createElement("script");
        scriptEl.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        scriptEl.async = true;
        scriptEl.defer = true;
        scriptEl.onload = () => {
          if (!isCancelled) {
            setTimeout(renderWidget, 50);
          }
        };
        scriptEl.onerror = () => {
          if (!isCancelled) {
            setLoadError(true);
          }
        };
        document.head.appendChild(scriptEl);
      } else {
        timer = setInterval(() => {
          if (window.turnstile) {
            if (timer) clearInterval(timer);
            timer = null;
            renderWidget();
          }
        }, 100);
      }
    }

    return () => {
      isCancelled = true;
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {}
        widgetIdRef.current = null;
      }
    };
  }, [action]);

  return (
    <div className={`turnstile-container flex flex-col items-center justify-center my-2 w-full ${className}`}>
      {/* Turnstile Container with flexible min-height */}
      <div ref={containerRef} className="min-h-[65px] flex items-center justify-center" />

      {loadError && (
        <div className="flex flex-col items-center gap-2 text-xs text-amber-900 bg-amber-50 border border-amber-200 rounded-xl p-3 mt-2 w-full max-w-sm text-center shadow-2xs">
          <div className="flex items-center gap-2 text-left">
            <LordiconShield className="h-5 w-5 shrink-0" />
            <span className="leading-snug">
              Security check could not initialize. Please verify your internet connection or disable ad-blocker.
            </span>
          </div>

          <button
            type="button"
            onClick={() => {
              setLoadError(false);
              if (widgetIdRef.current && window.turnstile) {
                try {
                  window.turnstile.reset(widgetIdRef.current);
                } catch {}
              }
            }}
            className="mt-1 px-3 py-1 bg-amber-100 hover:bg-amber-200 text-amber-900 rounded-lg font-mono font-bold text-[11px] transition-colors cursor-pointer"
          >
            Retry Verification
          </button>
        </div>
      )}
    </div>
  );
}
