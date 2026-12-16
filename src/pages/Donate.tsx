import {
  ArrowLeft,
  Check,
  ChevronDown,
  ChevronUp,
  Coffee,
  Copy,
  ExternalLink,
  Flame,
  Home,
  QrCode,
  ShieldCheck,
  Smartphone,
  Sparkles,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { AsyncBoundary } from "@/components/AsyncBoundary";
import { BrandLogo } from "@/components/BrandLogo";
import { Container, Page } from "@/components/Layout";
import { DonationCertificateModal } from "@/components/DonationCertificateModal";
import { DonationDialogue } from "@/components/DonationDialogue";
import { AnimatedHeartSvg, GlowingHeart } from "@/components/GlowingHeart";
import { useToast } from "@/components/Toast";
import { usePageMeta } from "@/hooks/usePageMeta";
import { UpiQrView } from "@/components/UpiQrView";
import {
  generateUpiUri,
  getDonationSettings,
  type DonationSettings,
} from "@/services/donationService";
import { cn } from "@/utils/cn";
import { copyTextWithFallback } from "@/utils/copyToClipboard";

export default function Donate() {
  usePageMeta(
    "Support MPC Questions Archive | MPC Questions",
    "Help cover Cloudflare R2 storage, servers and domain costs for MPC Autonomous College students.",
    undefined,
    { isNoindex: true }
  );

  const toast = useToast();
  const navigate = useNavigate();
  const [settings, setSettings] = useState<DonationSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<unknown>(null);
  const [copied, setCopied] = useState(false);
  const [showCertModal, setShowCertModal] = useState(false);
  const [showMobileQr, setShowMobileQr] = useState(false);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const s = await getDonationSettings();
      setSettings(s);
    } catch (err) {
      setError(err);
    } finally {
      setLoading(false);
    }
  }, []);

  // Load server-side donation settings from Supabase
  useEffect(() => {
    void loadSettings();
  }, [loadSettings]);

  const upiId = settings?.upi_id || "mpcquestions@upi";
  const upiName = settings?.upi_name || "MPC Questions Archive";
  const staticQrUrl =
    settings?.qr_image_url ||
    "https://pub-ca460f094fec4b0d9566c50cc2847595.r2.dev/question-papers/settings/upi-qr.png";

  // Blank amount UPI intent URI: mobile UPI app opens with blank amount so student can enter any amount
  const upiUri = useMemo(() => {
    return generateUpiUri({
      upiId,
      upiName,
      note: "Support MPC Questions Archive",
    });
  }, [upiId, upiName]);

  const handleCopyUpi = async () => {
    const ok = await copyTextWithFallback(upiId);
    if (ok) {
      setCopied(true);
      toast(`UPI ID (${upiId}) copied to clipboard!`);
      setTimeout(() => setCopied(false), 2500);
    } else {
      toast("Unable to copy UPI ID automatically.", "error");
    }
  };

  return (
    <Page>
      {/* Compact Responsive Header */}
      <section className="border-b border-[#D9DEE5] bg-[#F7F7F4] py-5 sm:py-10 bg-archive-grid">
        <Container className="max-w-7xl">
          {/* Breadcrumb Navigation & Back to Home - Spans full width of container */}
          <div className="flex items-center justify-between gap-3 sm:gap-4 mb-4 sm:mb-6">
            <nav className="flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-mono font-semibold text-[#667085] overflow-x-auto no-scrollbar" aria-label="Breadcrumb">
              <Link to="/" className="inline-flex items-center gap-1 hover:text-[#2563EB] transition-colors shrink-0">
                <Home className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                <span>HOME</span>
              </Link>
              <span>/</span>
              <span className="text-[#081C2C] font-bold shrink-0">SUPPORT ARCHIVE</span>
            </nav>

            <button
              type="button"
              onClick={() => {
                if (window.history.state && typeof window.history.state.idx === "number" && window.history.state.idx > 0) {
                  navigate(-1);
                } else {
                  navigate("/");
                }
              }}
              className="group inline-flex items-center gap-1 sm:gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-2.5 py-1 sm:px-3 sm:py-1.5 font-mono text-[11px] sm:text-xs font-bold text-[#081C2C] shadow-2xs hover:bg-[#F1F3F5] hover:text-[#2563EB] transition-all cursor-pointer min-h-[34px] sm:min-h-0 shrink-0"
              title="Go back"
            >
              <ArrowLeft className="h-3 w-3 sm:h-3.5 sm:w-3.5 transition-transform group-hover:-translate-x-0.5" />
              <span>BACK</span>
            </button>
          </div>

          <div className="max-w-4xl mx-auto text-center">
            <div className="inline-flex items-center gap-1.5 sm:gap-2 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 sm:px-3.5 sm:py-1 font-mono text-[10px] sm:text-xs font-bold text-amber-900 shadow-2xs mb-2 sm:mb-3">
              <BrandLogo variant="symbol" className="h-3.5 w-3.5 sm:h-4 sm:w-4 object-contain" />
              <span>COMMUNITY-POWERED ARCHIVE</span>
              <span className="text-amber-300">|</span>
              <span>100% FREE FOR STUDENTS</span>
            </div>

            <h1 className="text-xl sm:text-4xl font-extrabold tracking-tight text-[#081C2C] leading-tight">
              {settings?.headline || "Help Keep MPC Questions Running"}
            </h1>
            <p className="mt-1 sm:mt-1.5 text-xs sm:text-sm text-[#4B5563] max-w-xl mx-auto leading-relaxed">
              {settings?.tagline ||
                "MPC Questions is an independent, community-driven academic repository for students of MPC Autonomous College, Baripada. Zero paywalls, 100% free access. Your small contribution covers Cloudflare R2 image storage, database hosting, and server costs."}
            </p>

            {/* Odia / Student dialogue right near top CTA */}
            <div className="mt-2.5 sm:mt-4 max-w-xl mx-auto">
              <DonationDialogue />
            </div>
          </div>
        </Container>
      </section>

      {/* Main Support Grid */}
      <Container className="py-4 sm:py-8">
        <AsyncBoundary
          loading={loading}
          error={error}
          onRetry={loadSettings}
          errorContext="general"
          skeletonPreset="detail"
        >
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 sm:gap-8 items-start">
          {/* Left Column: Contribution Options & Pitch */}
          <div className="lg:col-span-7 space-y-3.5 sm:space-y-6">
            {/* Voluntary Open Contribution Card */}
            <div className="rounded-xl sm:rounded-2xl border border-[#D9DEE5] bg-white p-3.5 sm:p-6 shadow-paper space-y-3 sm:space-y-4">
              <div className="flex items-center justify-between border-b border-[#D9DEE5] pb-2.5">
                <h2 className="text-sm sm:text-base font-bold text-[#081C2C] flex items-center gap-2">
                  <Coffee className="h-4 w-4 text-amber-600" />
                  <span>Voluntary Student Contribution</span>
                </h2>
                <span className="font-mono text-xs text-[#2563EB] font-bold">100% Direct UPI</span>
              </div>

              <p className="text-xs sm:text-sm text-[#4B5563] leading-relaxed">
                MPC Questions is 100% open, independent, and free for every student of MPC Autonomous College. There are no fixed subscription charges or payment tiers. You can contribute <strong>any voluntary amount</strong> (even ₹10 or ₹20 for a cutting chai) directly via any UPI app or QR scanner to keep Cloudflare R2 image servers alive.
              </p>

              {/* 3 Steps Guide on Desktop */}
              <div className="hidden sm:grid grid-cols-3 gap-2.5 pt-1">
                <div className="rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] p-3 text-center">
                  <span className="inline-block rounded-full bg-blue-100 text-[#2563EB] text-xs font-mono font-bold w-5 h-5 leading-5 mb-1.5">1</span>
                  <p className="text-xs font-bold text-[#081C2C]">Scan or Tap Pay</p>
                  <p className="text-[11px] text-[#667085] mt-0.5">Use QR code or Pay via UPI button</p>
                </div>
                <div className="rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] p-3 text-center">
                  <span className="inline-block rounded-full bg-blue-100 text-[#2563EB] text-xs font-mono font-bold w-5 h-5 leading-5 mb-1.5">2</span>
                  <p className="text-xs font-bold text-[#081C2C]">Enter Any Amount</p>
                  <p className="text-[11px] text-[#667085] mt-0.5">Amount is open: pay what you wish</p>
                </div>
                <div className="rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] p-3 text-center">
                  <span className="inline-block rounded-full bg-blue-100 text-[#2563EB] text-xs font-mono font-bold w-5 h-5 leading-5 mb-1.5">3</span>
                  <p className="text-xs font-bold text-[#081C2C]">Get Certificate</p>
                  <p className="text-[11px] text-[#667085] mt-0.5">Enter UTR & claim your Patron Pass</p>
                </div>
              </div>

              {/* MOBILE ONLY IMMEDIATE ACTION BUTTONS (Fits on first screen without scrolling!) */}
              <div className="block lg:hidden mt-2 pt-3 border-t border-[#D9DEE5] space-y-2 sm:space-y-2.5">
                <a
                  href={upiUri}
                  className="group relative flex h-11 sm:h-12 w-full items-center justify-center gap-2 sm:gap-2.5 overflow-hidden rounded-xl sm:rounded-2xl bg-gradient-to-r from-[#081C2C] via-[#0f2d44] to-[#081C2C] px-3.5 sm:px-4 font-mono text-[11px] sm:text-xs font-bold text-white shadow-lg ring-2 ring-blue-500/50 hover:shadow-[0_0_24px_rgba(37,99,235,0.4)] transition-all cursor-pointer min-h-[42px]"
                >
                  <span className="pointer-events-none absolute inset-0 animate-cta-shimmer bg-gradient-to-r from-transparent via-white/10 to-transparent" />
                  <Smartphone className="h-3.5 w-3.5 sm:h-4 sm:w-4 relative z-10" />
                  <span className="relative z-10">PAY VIA ANY UPI APP</span>
                </a>

                <button
                  type="button"
                  onClick={() => setShowCertModal(true)}
                  className="group relative flex h-11 sm:h-12 w-full items-center justify-center gap-2 sm:gap-2.5 overflow-hidden rounded-xl sm:rounded-2xl bg-gradient-to-r from-rose-600 via-red-500 to-rose-700 px-3.5 sm:px-4 font-mono text-[11px] sm:text-xs font-bold text-white shadow-lg animate-glowing-outline hover:scale-[1.01] active:scale-[0.98] transition-all cursor-pointer min-h-[42px]"
                >
                  <span className="pointer-events-none absolute inset-0 animate-cta-shimmer bg-gradient-to-r from-transparent via-white/20 to-transparent" />
                  <AnimatedHeartSvg size={18} color="white" />
                  <span className="relative z-10">Maine Pay Kar Diya (Get Certificate)</span>
                </button>

                {/* Mobile Copy UPI Row */}
                <div className="flex items-center justify-between rounded-lg border border-[#D9DEE5] bg-[#F7F7F4] px-2.5 sm:px-3 py-1.5 text-xs font-mono">
                  <span className="text-[#667085] truncate text-[11px] sm:text-xs">UPI: {upiId}</span>
                  <button
                    type="button"
                    onClick={handleCopyUpi}
                    className="inline-flex items-center gap-1 rounded bg-white border border-[#D9DEE5] px-2 py-0.5 text-[10px] sm:text-[11px] font-bold text-[#2563EB] hover:bg-blue-50 shadow-2xs cursor-pointer shrink-0 min-h-[28px] sm:min-h-0"
                  >
                    {copied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                    <span>{copied ? "Copied" : "Copy"}</span>
                  </button>
                </div>

                {/* Mobile QR Accordion Toggle */}
                <button
                  type="button"
                  onClick={() => setShowMobileQr(!showMobileQr)}
                  className="flex w-full items-center justify-center gap-1.5 py-1 text-xs font-mono font-semibold text-[#667085] hover:text-[#081C2C]"
                >
                  <QrCode className="h-3.5 w-3.5 text-[#2563EB]" />
                  <span>{showMobileQr ? "Hide QR Code" : "Show QR Code to Scan"}</span>
                  {showMobileQr ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                </button>

                {showMobileQr && (
                  <div className="pt-2 pb-1 flex justify-center animate-fadeIn">
                    <UpiQrView
                      upiId={upiId}
                      staticQrUrl={staticQrUrl}
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Where Does Your Money Go Card */}
            <div className="rounded-2xl border border-[#D9DEE5] bg-white p-4 sm:p-5 shadow-paper space-y-2.5">
              <h3 className="text-xs sm:text-sm font-bold text-[#081C2C] flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                <span>100% Student-First Transparency</span>
              </h3>
              <ul className="space-y-1.5 text-xs text-[#4B5563] leading-relaxed">
                <li className="flex items-start gap-2">
                  <span className="text-emerald-600 font-bold font-mono">✓</span>
                  <span><strong>Cloudflare R2 Object Storage:</strong> High-resolution WebP question paper scans require monthly bucket storage.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-emerald-600 font-bold font-mono">✓</span>
                  <span><strong>Supabase Cloud Database:</strong> Academic metadata catalog for all courses, semesters, and subjects.</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-emerald-600 font-bold font-mono">✓</span>
                  <span><strong>Zero Paywalls:</strong> Forever open-access, subscription-free, and accessible to every student across colleges.</span>
                </li>
              </ul>
            </div>
          </div>

          {/* Right Column: Full Desktop Dynamic QR Code & Action Center */}
          <div className="hidden lg:block lg:col-span-5 space-y-5">
            <div className="rounded-2xl border border-[#D9DEE5] bg-white p-6 shadow-paper text-center">
              <div className="inline-flex items-center gap-1.5 rounded-md bg-blue-50 px-2.5 py-1 font-mono text-xs font-bold text-[#2563EB] mb-3">
                <QrCode className="h-3.5 w-3.5" />
                <span>SCAN WITH ANY UPI APP</span>
              </div>

              <p className="text-xs font-bold uppercase tracking-wider text-[#667085]">
                Direct UPI Contribution
              </p>
              <p className="text-xl sm:text-2xl font-extrabold text-[#081C2C] mt-0.5 font-mono">
                {upiId}
              </p>

              {/* Authentic Static QR View */}
              <div className="my-4 flex justify-center">
                <UpiQrView
                  upiId={upiId}
                  staticQrUrl={staticQrUrl}
                />
              </div>

              {/* Action Buttons */}
              <div className="space-y-3 mt-4">
                <a
                  href={upiUri}
                  className="group relative flex h-12 w-full items-center justify-center gap-2.5 overflow-hidden rounded-2xl bg-gradient-to-r from-[#081C2C] via-[#0f2d44] to-[#081C2C] px-5 font-mono text-xs font-bold text-white shadow-lg ring-2 ring-blue-500/50 hover:shadow-[0_0_28px_rgba(37,99,235,0.45)] transition-all cursor-pointer"
                >
                  <span className="pointer-events-none absolute inset-0 animate-cta-shimmer bg-gradient-to-r from-transparent via-white/10 to-transparent" />
                  <Smartphone className="h-4 w-4 relative z-10" />
                  <span className="relative z-10">PAY VIA ANY UPI APP</span>
                </a>

                <button
                  type="button"
                  onClick={() => setShowCertModal(true)}
                  className="group relative flex h-12 w-full items-center justify-center gap-2.5 overflow-hidden rounded-2xl bg-gradient-to-r from-rose-600 via-red-500 to-rose-700 px-4 font-mono text-xs font-bold text-white shadow-lg animate-glowing-outline hover:scale-[1.01] active:scale-[0.98] transition-all cursor-pointer"
                >
                  <span className="pointer-events-none absolute inset-0 animate-cta-shimmer bg-gradient-to-r from-transparent via-white/20 to-transparent" />
                  <AnimatedHeartSvg size={20} color="white" />
                  <span className="relative z-10 font-bold">Maine Pay Kar Diya (Get Certificate)</span>
                </button>
              </div>

              {/* Copy UPI ID Box */}
              <div className="mt-4 rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] p-2.5 text-center">
                <p className="text-[10px] font-mono text-[#667085] uppercase">Pay directly to UPI ID:</p>
                <div className="mt-0.5 flex items-center justify-center gap-2 font-mono text-sm font-bold text-[#081C2C]">
                  <span>{upiId}</span>
                  <button
                    type="button"
                    onClick={handleCopyUpi}
                    className="inline-flex items-center gap-1 rounded-md bg-white border border-[#D9DEE5] px-2 py-0.5 text-xs text-[#2563EB] hover:bg-blue-50 transition-colors cursor-pointer shadow-2xs"
                    title="Copy UPI ID"
                  >
                    {copied ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
                    <span>{copied ? "Copied" : "Copy"}</span>
                  </button>
                </div>
              </div>

              <p className="mt-3 text-[10px] font-mono text-[#667085]">
                Supported: Google Pay • PhonePe • Paytm • BHIM • CRED
              </p>
            </div>
          </div>
        </div>
        </AsyncBoundary>
      </Container>

      {/* Official Certificate Claim & Presentation Modal */}
      <DonationCertificateModal
        isOpen={showCertModal}
        onClose={() => setShowCertModal(false)}
        defaultAmount={50}
        upiId={upiId}
        upiName={upiName}
      />
    </Page>
  );
}
