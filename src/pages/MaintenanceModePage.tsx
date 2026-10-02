import {
  AlertTriangle,
  Clock,
  ExternalLink,
  Lock,
  Mail,
  RefreshCw,
  Shield,
  ShieldCheck,
  Terminal,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ADMIN_BASE_PATH } from "@/config/routes";
import { usePageMeta } from "@/hooks/usePageMeta";
import type { SiteSettings } from "@/services/siteSettingsService";

interface MaintenanceModePageProps {
  settings?: SiteSettings | null;
}

interface TimeRemaining {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalMs: number;
  isExpired: boolean;
}

function calculateTimeRemaining(targetIso?: string | null): TimeRemaining | null {
  if (!targetIso) return null;
  const targetTime = new Date(targetIso).getTime();
  if (isNaN(targetTime)) return null;

  const now = Date.now();
  const totalMs = targetTime - now;

  if (totalMs <= 0) {
    return { days: 0, hours: 0, minutes: 0, seconds: 0, totalMs: 0, isExpired: true };
  }

  const seconds = Math.floor((totalMs / 1000) % 60);
  const minutes = Math.floor((totalMs / (1000 * 60)) % 60);
  const hours = Math.floor((totalMs / (1000 * 60 * 60)) % 24);
  const days = Math.floor(totalMs / (1000 * 60 * 60 * 24));

  return { days, hours, minutes, seconds, totalMs, isExpired: false };
}

export default function MaintenanceModePage({ settings }: MaintenanceModePageProps) {
  usePageMeta(
    "Scheduled Maintenance — MPC Questions",
    "MPC Questions is temporarily offline for scheduled system optimization and database maintenance."
  );

  const institutionName =
    settings?.institutionName || "Maharaja Purna Chandra Autonomous College";
  const institutionShort = settings?.institutionShort || "MPC Autonomous College";
  const contactEmail = settings?.contactEmail || "contact@mpcquestions.com";
  const maintenanceMessage =
    settings?.maintenanceMessage ||
    "The repository is currently undergoing scheduled maintenance. Please check back shortly.";
  const maintenanceUntil = settings?.maintenanceUntil;

  // Real-time ticking countdown state
  const [timeLeft, setTimeLeft] = useState<TimeRemaining | null>(() =>
    calculateTimeRemaining(maintenanceUntil)
  );

  useEffect(() => {
    if (!maintenanceUntil) {
      setTimeLeft(null);
      return;
    }

    const interval = setInterval(() => {
      const remaining = calculateTimeRemaining(maintenanceUntil);
      setTimeLeft(remaining);
      // Auto-reload when timer expires to check if maintenance mode was turned off
      if (remaining && remaining.isExpired) {
        clearInterval(interval);
        setTimeout(() => {
          window.location.reload();
        }, 3000);
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [maintenanceUntil]);

  return (
    <div className="min-h-screen py-10 sm:py-16 px-4 sm:px-6 flex items-center justify-center bg-[#F8FAFC]">
      <div className="w-full max-w-3xl relative">
        {/* Main Architectural Containment Card */}
        <div className="relative rounded-3xl border border-[#D9DEE5] bg-white p-6 sm:p-12 shadow-xs overflow-hidden">
          {/* Background Blueprint Grid */}
          <div
            className="absolute inset-0 opacity-[0.03] pointer-events-none"
            style={{
              backgroundImage:
                "linear-gradient(#081C2C 1px, transparent 1px), linear-gradient(90deg, #081C2C 1px, transparent 1px)",
              backgroundSize: "24px 24px",
            }}
          />

          {/* Precision Corner Crosshairs */}
          <div className="absolute top-3 left-4 font-mono text-[10px] font-bold text-[#9CA3AF] select-none">
            + [MAINTENANCE_LOCK]
          </div>
          <div className="absolute top-3 right-4 font-mono text-[10px] font-bold text-[#9CA3AF] select-none">
            [MODE: RESTRICTED] +
          </div>
          <div className="absolute bottom-3 left-4 font-mono text-[10px] font-bold text-[#9CA3AF] select-none">
            + [ISOLATION: ACTIVE]
          </div>
          <div className="absolute bottom-3 right-4 font-mono text-[10px] font-bold text-[#9CA3AF] select-none">
            [AAL2: READY] +
          </div>

          <div className="relative z-10 space-y-7 pt-3">
            {/* Top Status Header */}
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E7EB] pb-4">
              <div className="inline-flex items-center gap-2 rounded-full border border-amber-300 bg-amber-50 px-3 py-1 font-mono text-[11px] font-bold uppercase tracking-wider text-amber-900">
                <span className="h-2 w-2 rounded-full bg-amber-500 animate-pulse" />
                <span>Scheduled System Optimization Active</span>
              </div>
              <div className="font-mono text-xs text-[#6B7280]">{institutionShort}</div>
            </div>

            {/* Headline & Institutional Branding */}
            <div>
              <div className="font-mono text-xs font-bold uppercase tracking-wider text-[#2563EB] mb-1">
                Academic Repository Workstation
              </div>
              <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[#081C2C] leading-tight">
                Archive Temporarily Paused for Maintenance
              </h1>
              <p className="mt-2 text-xs sm:text-sm text-[#4B5563] leading-relaxed">
                {institutionName} digital archives are currently undergoing infrastructural upgrades,
                database schema hardening, or exam catalog updates.
              </p>
            </div>

            {/* Official Administrator Announcement Box */}
            <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-4 sm:p-5 space-y-2">
              <div className="flex items-center gap-2 text-xs font-bold text-[#081C2C] uppercase tracking-wider font-mono">
                <Terminal className="h-4 w-4 text-[#2563EB]" />
                <span>Notice from System Administrators:</span>
              </div>
              <div className="text-xs sm:text-sm text-[#1F2937] leading-relaxed select-text font-sans">
                "{maintenanceMessage}"
              </div>
            </div>

            {/* Countdown Timer (Rendered if maintenanceUntil is configured) */}
            {timeLeft && (
              <div className="rounded-2xl border border-[#D9DEE5] bg-[#F8FAFC] p-4 sm:p-6 text-center space-y-3">
                <div className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase tracking-wider text-[#6B7280]">
                  <Clock className="h-3.5 w-3.5 text-[#2563EB]" />
                  <span>
                    {timeLeft.isExpired
                      ? "Maintenance Window Concluded"
                      : "Estimated Service Restoration Countdown"}
                  </span>
                </div>

                {timeLeft.isExpired ? (
                  <div className="py-2">
                    <div className="inline-flex items-center gap-2 text-sm font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-4 py-2 rounded-xl animate-pulse">
                      <RefreshCw className="h-4 w-4 animate-spin" />
                      <span>Finalizing database migrations. Reloading site shortly...</span>
                    </div>
                  </div>
                ) : (
                  <div className="grid grid-cols-4 gap-2 sm:gap-4 max-w-md mx-auto">
                    {/* Days */}
                    <div className="rounded-xl border border-[#D9DEE5] bg-white p-2.5 sm:p-3 shadow-2xs">
                      <div className="font-mono text-xl sm:text-3xl font-black text-[#081C2C] tabular-nums">
                        {String(timeLeft.days).padStart(2, "0")}
                      </div>
                      <div className="font-mono text-[9px] sm:text-[10px] font-bold text-[#9CA3AF] uppercase">
                        Days
                      </div>
                    </div>

                    {/* Hours */}
                    <div className="rounded-xl border border-[#D9DEE5] bg-white p-2.5 sm:p-3 shadow-2xs">
                      <div className="font-mono text-xl sm:text-3xl font-black text-[#081C2C] tabular-nums">
                        {String(timeLeft.hours).padStart(2, "0")}
                      </div>
                      <div className="font-mono text-[9px] sm:text-[10px] font-bold text-[#9CA3AF] uppercase">
                        Hours
                      </div>
                    </div>

                    {/* Minutes */}
                    <div className="rounded-xl border border-[#D9DEE5] bg-white p-2.5 sm:p-3 shadow-2xs">
                      <div className="font-mono text-xl sm:text-3xl font-black text-[#081C2C] tabular-nums">
                        {String(timeLeft.minutes).padStart(2, "0")}
                      </div>
                      <div className="font-mono text-[9px] sm:text-[10px] font-bold text-[#9CA3AF] uppercase">
                        Mins
                      </div>
                    </div>

                    {/* Seconds */}
                    <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-2.5 sm:p-3 shadow-2xs">
                      <div className="font-mono text-xl sm:text-3xl font-black text-[#2563EB] tabular-nums">
                        {String(timeLeft.seconds).padStart(2, "0")}
                      </div>
                      <div className="font-mono text-[9px] sm:text-[10px] font-bold text-[#2563EB] uppercase">
                        Secs
                      </div>
                    </div>
                  </div>
                )}

                <p className="text-[11px] text-[#6B7280]">
                  Target Restoration: {new Date(maintenanceUntil!).toLocaleString()}
                </p>
              </div>
            )}

            {/* Reassurance & Transparency Checklist */}
            <div className="space-y-2 text-xs text-[#4B5563]">
              <div className="flex items-start gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
                <span>
                  <strong>Zero Data Loss:</strong> All past question papers, syllabi, scanned pages,
                  and student contributions remain safe in distributed Cloudflare R2 storage.
                </span>
              </div>
              <div className="flex items-start gap-2">
                <RefreshCw className="h-4 w-4 text-[#2563EB] mt-0.5 shrink-0" />
                <span>
                  <strong>Automatic Restoration:</strong> You do not need to alter any bookmarks.
                  The full repository will resume normal public operations immediately once
                  maintenance completes.
                </span>
              </div>
            </div>

            {/* Action Bar */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-[#E5E7EB]">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-[#D9DEE5] bg-white px-4 py-2 text-xs font-semibold text-[#081C2C] hover:bg-[#F9FAFB] hover:border-[#2563EB] transition-colors shadow-2xs cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Check If Service is Restored</span>
              </button>

              <div className="flex items-center gap-2 text-xs text-[#6B7280]">
                <Mail className="h-3.5 w-3.5 text-[#2563EB]" />
                <span>Urgent inquiries:</span>
                <a
                  href={`mailto:${contactEmail}`}
                  className="font-mono text-[#2563EB] hover:underline font-bold"
                >
                  {contactEmail}
                </a>
              </div>
            </div>

            {/* Bottom Discreet Admin Bypass Access Gateway */}
            <div className="pt-4 border-t border-[#E5E7EB] flex items-center justify-between text-[11px] text-[#9CA3AF]">
              <span>MPC Questions Digital Archive System</span>
              <Link
                to={ADMIN_BASE_PATH}
                className="inline-flex items-center gap-1.5 font-mono text-[#9CA3AF] hover:text-[#081C2C] transition-colors"
                title="Authorized Administrator Gateway"
              >
                <Lock className="h-3 w-3" />
                <span>Authorized Administrator Access →</span>
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
