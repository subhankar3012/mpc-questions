/**
 * Consent Mode v2 Manager for GA4 & Google AdSense
 * - Google Analytics (`G-RMJ6MGDPR3`) loads strictly after explicit analytics opt-in.
 * - Google AdSense (`ca-pub-6478099902530820`) loads in `<head>` with Consent Mode v2
 *   default `'denied'` (non-personalized / limited ads and crawler verification) and
 *   upgrades to personalized ads once advertising consent is granted.
 */

export interface CookiePreferences {
  necessary: boolean;
  analytics: boolean;
  advertising: boolean;
  timestamp: string;
}

export const COOKIE_CONSENT_STORAGE_KEY = "mpc_cookie_consent";
export const GA_MEASUREMENT_ID = "G-RMJ6MGDPR3";
export const ADSENSE_CLIENT_ID = "ca-pub-6478099902530820";

declare global {
  interface Window {
    dataLayer?: any[];
    gtag?: (...args: any[]) => void;
    [key: `ga-disable-${string}`]: boolean | undefined;
  }
}

function ensureGtag(): (...args: any[]) => void {
  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== "function") {
    window.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params
      window.dataLayer!.push(arguments);
    };
  }
  return window.gtag;
}

function injectScriptOnce(id: string, src: string, extraAttrs: Record<string, string> = {}): void {
  if (typeof document === "undefined") return;
  if (document.getElementById(id)) return;
  const s = document.createElement("script");
  s.id = id;
  s.async = true;
  s.src = src;
  for (const [k, v] of Object.entries(extraAttrs)) {
    s.setAttribute(k, v);
  }
  document.head.appendChild(s);
}

/**
 * Applies saved or updated cookie consent preferences to Google Consent Mode
 * and dynamically loads GA/AdSense scripts strictly when consented.
 */
export function applyConsentPreferences(prefs: CookiePreferences | null): void {
  if (typeof window === "undefined") return;

  const analyticsGranted = Boolean(prefs?.analytics);
  const adsGranted = Boolean(prefs?.advertising);
  const gtag = ensureGtag();

  window[`ga-disable-${GA_MEASUREMENT_ID}`] = !analyticsGranted;

  gtag("consent", "update", {
    analytics_storage: analyticsGranted ? "granted" : "denied",
    ad_storage: adsGranted ? "granted" : "denied",
    ad_user_data: adsGranted ? "granted" : "denied",
    ad_personalization: adsGranted ? "granted" : "denied",
  });

  if (analyticsGranted) {
    injectScriptOnce(
      "mpc-ga-script",
      `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`
    );
    gtag("js", new Date());
    gtag("config", GA_MEASUREMENT_ID, { anonymize_ip: true });
  }

  if (adsGranted) {
    injectScriptOnce(
      "mpc-adsense-script",
      `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT_ID}`,
      { crossorigin: "anonymous" }
    );
  }

  window.dispatchEvent(
    new CustomEvent("mpc:consent-updated", {
      detail: {
        necessary: true,
        analytics: analyticsGranted,
        advertising: adsGranted,
        timestamp: prefs?.timestamp || new Date().toISOString(),
      },
    })
  );
}

export function readStoredConsent(): CookiePreferences | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(COOKIE_CONSENT_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as CookiePreferences) : null;
  } catch {
    return null;
  }
}
