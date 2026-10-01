import { ShieldCheck, RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";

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
        }
      ) => string;
      reset: (widgetId?: string) => void;
      remove: (widgetId?: string) => void;
    };
    onloadTurnstileCallback?: () => void;
  }
}

const DEFAULT_SITE_KEY =
  (import.meta as any).env?.VITE_TURNSTILE_SITE_KEY || "0x4AAAAAAFLdJXoySilodyvv";

export function TurnstileWidget({
  onSuccess,
  onError,
  onExpire,
  action = "general",
  className = "",
}: TurnstileWidgetProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const widgetIdRef = useRef<string | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    let scriptEl = document.querySelector(
      'script[src*="challenges.cloudflare.com/turnstile"]'
    ) as HTMLScriptElement | null;

    const renderWidget = () => {
      if (!window.turnstile || !containerRef.current) return;

      // If already rendered in this container, remove first
      if (widgetIdRef.current) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {}
        widgetIdRef.current = null;
      }

      try {
        const id = window.turnstile.render(containerRef.current, {
          sitekey: DEFAULT_SITE_KEY,
          action,
          theme: "light",
          size: "normal",
          callback: (token: string) => {
            onSuccess(token);
          },
          "error-callback": (err: any) => {
            if (onError) onError(err);
          },
          "expired-callback": () => {
            if (onExpire) onExpire();
          },
        });
        widgetIdRef.current = id;
        setIsLoaded(true);
      } catch (err) {
        console.warn("[Turnstile] Render error:", err);
      }
    };

    if (window.turnstile) {
      renderWidget();
    } else {
      if (!scriptEl) {
        scriptEl = document.createElement("script");
        scriptEl.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
        scriptEl.async = true;
        scriptEl.defer = true;
        scriptEl.onload = () => {
          setTimeout(renderWidget, 50);
        };
        scriptEl.onerror = () => {
          setLoadError(true);
        };
        document.head.appendChild(scriptEl);
      } else {
        const timer = setInterval(() => {
          if (window.turnstile) {
            clearInterval(timer);
            renderWidget();
          }
        }, 100);
        return () => clearInterval(timer);
      }
    }

    return () => {
      if (widgetIdRef.current && window.turnstile) {
        try {
          window.turnstile.remove(widgetIdRef.current);
        } catch {}
        widgetIdRef.current = null;
      }
    };
  }, [action, onSuccess, onError, onExpire]);

  return (
    <div className={`turnstile-container flex flex-col items-center justify-center my-3 ${className}`}>
      <div ref={containerRef} className="min-h-[65px] flex items-center justify-center" />

      {loadError && (
        <div className="flex items-center gap-2 text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2 mt-1">
          <ShieldCheck className="h-4 w-4 shrink-0" />
          <span>Security verification could not load. Please check your internet connection or ad-blocker.</span>
        </div>
      )}
    </div>
  );
}
