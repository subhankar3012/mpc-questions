import { AnimatePresence, motion } from "framer-motion";
import { Check, Cookie, ExternalLink, ShieldCheck, Sliders, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

import {
  COOKIE_CONSENT_STORAGE_KEY,
  applyConsentPreferences,
  type CookiePreferences,
} from "@/lib/consentManager";
import { safeGetJsonStorage, safeSetJsonStorage } from "@/utils/safeStorage";

export type { CookiePreferences };

const STORAGE_KEY = COOKIE_CONSENT_STORAGE_KEY;

export function CookieConsent() {
  const [preferences, setPreferences] = useState<CookiePreferences | null>(null);
  const [showBanner, setShowBanner] = useState(false);
  const [showModal, setShowModal] = useState(false);

  // Form state for customization modal
  const [customAnalytics, setCustomAnalytics] = useState(false);
  const [customAdvertising, setCustomAdvertising] = useState(false);

  useEffect(() => {
    const parsed = safeGetJsonStorage<CookiePreferences | null>(STORAGE_KEY, null);
    if (parsed) {
      setPreferences(parsed);
      setCustomAnalytics(Boolean(parsed.analytics));
      setCustomAdvertising(Boolean(parsed.advertising));
      applyConsentPreferences(parsed);
    } else {
      applyConsentPreferences(null);
      const timer = setTimeout(() => setShowBanner(true), 800);
      return () => clearTimeout(timer);
    }
  }, []);

  // Listen for global "open-cookie-settings" custom event
  useEffect(() => {
    const handleOpenSettings = () => {
      setShowModal(true);
    };

    window.addEventListener("open-cookie-settings", handleOpenSettings);
    return () => {
      window.removeEventListener("open-cookie-settings", handleOpenSettings);
    };
  }, []);

  const savePreferences = (prefs: CookiePreferences) => {
    safeSetJsonStorage(STORAGE_KEY, prefs);
    applyConsentPreferences(prefs);
    setPreferences(prefs);
    setCustomAnalytics(prefs.analytics);
    setCustomAdvertising(prefs.advertising);
    setShowBanner(false);
    setShowModal(false);
  };

  const handleAcceptAll = () => {
    savePreferences({
      necessary: true,
      analytics: true,
      advertising: true,
      timestamp: new Date().toISOString(),
    });
  };

  const handleRejectNonEssential = () => {
    savePreferences({
      necessary: true,
      analytics: false,
      advertising: false,
      timestamp: new Date().toISOString(),
    });
  };

  const handleSaveCustom = () => {
    savePreferences({
      necessary: true,
      analytics: customAnalytics,
      advertising: customAdvertising,
      timestamp: new Date().toISOString(),
    });
  };

  return (
    <>
      {/* Floating Bottom Banner */}
      <AnimatePresence>
        {showBanner && !showModal && (
          <motion.aside
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 12 }}
            transition={{ duration: 0.18, ease: "easeOut" }}
            aria-label="Cookie consent banner"
            className="fixed bottom-3 left-3 right-3 z-[var(--z-overlay)] sm:left-auto sm:right-5 sm:bottom-5 max-w-[376px] w-auto pointer-events-auto"
          >
            <div className="rounded-xl border border-[#D9DEE5] bg-white p-3.5 shadow-[0_8px_24px_rgba(8,28,44,0.08)]">
              <div className="flex items-start gap-2.5">
                <div className="grid h-7 w-7 shrink-0 place-items-center rounded-lg bg-blue-50 text-[#2563EB] mt-0.5">
                  <Cookie className="h-4 w-4" />
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <h4 className="text-xs font-bold text-[#081C2C] tracking-tight">
                      Cookie Choices
                    </h4>
                    <button
                      type="button"
                      onClick={handleRejectNonEssential}
                      className="grid min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 place-items-center text-[#9CA3AF] hover:text-[#081C2C] p-1 transition-colors cursor-pointer"
                      title="Dismiss"
                      aria-label="Dismiss cookie notice"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <p className="mt-0.5 text-[11px] leading-snug text-[#4B5563]">
                    We use cookies to maintain repository speed and keep it free.{" "}
                    <Link to="/privacy" className="text-[#2563EB] font-medium underline hover:text-[#081C2C] transition-colors">
                      Privacy
                    </Link>
                  </p>

                  <div className="mt-2.5 flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={handleAcceptAll}
                        className="min-h-[44px] sm:min-h-[34px] rounded-lg bg-[#081C2C] px-3.5 py-2 sm:py-1 font-mono text-[11px] font-bold text-white shadow-2xs hover:bg-[#2563EB] transition-colors cursor-pointer"
                      >
                        ACCEPT
                      </button>
                      <button
                        type="button"
                        onClick={handleRejectNonEssential}
                        className="min-h-[44px] sm:min-h-[34px] rounded-lg border border-[#D9DEE5] bg-white px-3 py-2 sm:py-1 font-mono text-[11px] font-semibold text-[#081C2C] hover:bg-[#F1F3F5] transition-colors cursor-pointer"
                      >
                        ESSENTIAL
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setShowModal(true)}
                      className="inline-flex min-h-[44px] sm:min-h-[34px] items-center gap-1 px-2 py-2 sm:py-1 font-mono text-[11px] font-semibold text-[#667085] hover:text-[#2563EB] transition-colors cursor-pointer"
                      title="Customize cookie preferences"
                    >
                      <Sliders className="h-3 w-3" />
                      <span className="hidden xs:inline">CUSTOMIZE</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>

      {/* Preferences Modal */}
      <AnimatePresence>
        {showModal && (
          <div className="fixed inset-0 z-[var(--z-modal)] flex items-center justify-center p-4">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowModal(false)}
              className="fixed inset-0 bg-[#081C2C]/50 backdrop-blur-xs"
            />

            {/* Modal Dialog */}
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 10 }}
              transition={{ duration: 0.2 }}
              role="dialog"
              aria-modal="true"
              aria-labelledby="cookie-settings-title"
              className="relative w-full max-w-lg rounded-2xl border border-[#D9DEE5] bg-white p-6 shadow-2xl z-10 max-h-[90vh] overflow-y-auto"
            >
              <div className="flex items-center justify-between border-b border-[#E5E7EB] pb-4 mb-5">
                <div className="flex items-center gap-2.5">
                  <div className="grid h-8 w-8 place-items-center rounded-lg bg-blue-50 text-[#2563EB]">
                    <Cookie className="h-4 w-4" />
                  </div>
                  <div>
                    <h2 id="cookie-settings-title" className="text-base font-bold text-[#081C2C]">
                      Cookie & Privacy Settings
                    </h2>
                    <p className="text-xs text-[#667085]">
                      Manage your cookie preferences for MPC Questions
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="rounded-lg p-1.5 text-[#667085] hover:bg-[#F1F3F5] hover:text-[#081C2C] transition-colors cursor-pointer"
                  aria-label="Close modal"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <p className="text-xs text-[#4B5563] mb-5 leading-relaxed">
                We respect your privacy. You can choose which cookies you want to permit. Essential cookies are required to deliver basic services like bot verification and fast page navigation.
              </p>

              {/* Cookie Categories */}
              <div className="space-y-4">
                {/* 1. Necessary */}
                <div className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-3.5">
                  <div className="flex items-center justify-between gap-3 mb-1">
                    <div className="flex items-center gap-2">
                      <ShieldCheck className="h-4 w-4 text-[#2563EB]" />
                      <span className="text-xs font-bold text-[#081C2C]">
                        Strictly Necessary Cookies
                      </span>
                    </div>
                    <span className="rounded bg-emerald-100 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-800">
                      ALWAYS ACTIVE
                    </span>
                  </div>
                  <p className="text-xs text-[#667085] leading-relaxed">
                    Required for core website functionality, security defense against automated scrapers (Cloudflare Turnstile), paper viewer rendering, and remembering your privacy settings.
                  </p>
                </div>

                {/* 2. Analytics */}
                <div className="rounded-xl border border-[#E5E7EB] bg-white p-3.5">
                  <div className="flex items-center justify-between gap-3 mb-1">
                    <label htmlFor="toggle-analytics" className="text-xs font-bold text-[#081C2C] cursor-pointer">
                      Analytics & Performance
                    </label>
                    <input
                      id="toggle-analytics"
                      type="checkbox"
                      checked={customAnalytics}
                      onChange={(e) => setCustomAnalytics(e.target.checked)}
                      className="h-4 w-4 rounded border-gray-300 text-[#2563EB] focus:ring-[#2563EB] cursor-pointer"
                    />
                  </div>
                  <p className="text-xs text-[#667085] leading-relaxed">
                    Helps us understand aggregated, anonymous visitor statistics, like which semesters or departments have highest student demand during exam weeks, allowing us to optimize server resources.
                  </p>
                </div>

                {/* 3. Advertising */}
                <div className="rounded-xl border border-[#E5E7EB] bg-white p-3.5">
                  <div className="flex items-center justify-between gap-3 mb-1">
                    <label htmlFor="toggle-advertising" className="text-xs font-bold text-[#081C2C] cursor-pointer">
                      Google Advertising & Partners
                    </label>
                    <input
                      id="toggle-advertising"
                      type="checkbox"
                      checked={customAdvertising}
                      onChange={(e) => setCustomAdvertising(e.target.checked)}
                      className="h-4 w-4 rounded border-gray-300 text-[#2563EB] focus:ring-[#2563EB] cursor-pointer"
                    />
                  </div>
                  <p className="text-xs text-[#667085] leading-relaxed mb-2">
                    Used by Google AdSense and third-party advertising partners to deliver relevant advertisements to fund server hosting and domain renewal.
                  </p>
                  <a
                    href="https://policies.google.com/technologies/partner-sites"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-[#2563EB] hover:text-[#1D4ED8] transition-colors"
                  >
                    <span>How Google uses information from sites that use its services</span>
                    <ExternalLink className="h-3 w-3" />
                  </a>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-[#E5E7EB] pt-4">
                <button
                  type="button"
                  onClick={handleAcceptAll}
                  className="rounded-lg border border-[#D9DEE5] bg-[#F1F3F5] px-3.5 py-2 font-mono text-xs font-bold text-[#081C2C] hover:bg-[#E5E7EB] transition-colors cursor-pointer"
                >
                  ACCEPT ALL
                </button>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="rounded-lg px-3 py-2 font-mono text-xs font-semibold text-[#667085] hover:text-[#081C2C] cursor-pointer"
                  >
                    CANCEL
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveCustom}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#081C2C] px-4 py-2 font-mono text-xs font-bold text-white hover:bg-[#2563EB] transition-colors cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>SAVE PREFERENCES</span>
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
}
