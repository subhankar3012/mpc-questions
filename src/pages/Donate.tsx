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
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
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

interface AmountBadge {
  amount: number;
  label: string;
  icon: string;
  tag: string;
}

const AMOUNT_BADGES: AmountBadge[] = [
  { amount: 30, label: "Cutting Chai", icon: "☕", tag: "Ek chai" },
  { amount: 50, label: "Baripada Roll", icon: "🥪", tag: "Canteen fav" },
  { amount: 100, label: "Exam Xerox Pass", icon: "📄", tag: "Most Popular" },
  { amount: 200, label: "Semester Saviour", icon: "🚀", tag: "Back bachao" },
  { amount: 500, label: "Archive Legend", icon: "👑", tag: "MPC Patron" },
];

export default function Donate() {
  usePageMeta(
    "Support MPC Questions — Keep the Archive Free",
    "Help cover Cloudflare R2 storage, servers and domain costs for MPC Autonomous College students."
  );

  const toast = useToast();
  const navigate = useNavigate();
  const [settings, setSettings] = useState<DonationSettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedAmount, setSelectedAmount] = useState<number | "custom">(100);
  const [customAmount, setCustomAmount] = useState("");
  const [copied, setCopied] = useState(false);
  const [showCertModal, setShowCertModal] = useState(false);
  const [showMobileQr, setShowMobileQr] = useState(false);

  // Load server-side donation settings from Supabase
  useEffect(() => {
    getDonationSettings()
      .then((s) => setSettings(s))
      .finally(() => setLoading(false));
  }, []);

  const upiId = settings?.upi_id || "mpcquestions@upi";
  const upiName = settings?.upi_name || "MPC Questions Archive";
  const staticQrUrl =
    settings?.qr_image_url ||
    "https://pub-ca460f094fec4b0d9566c50cc2847595.r2.dev/question-papers/settings/upi-qr.png";

  const finalAmount = useMemo(() => {
    if (selectedAmount === "custom") {
      const parsed = Number(customAmount);
      return parsed > 0 ? parsed : 100;
    }
    return selectedAmount;
  }, [selectedAmount, customAmount]);

  const upiUri = useMemo(() => {
    return generateUpiUri({
      upiId,
      upiName,
      amount: finalAmount,
      note: `MPC Questions Archive Contribution (Rs ${finalAmount})`,
    });
  }, [upiId, upiName, finalAmount]);

  const handleCopyUpi = () => {
    navigator.clipboard.writeText(upiId);
    setCopied(true);
    toast(`UPI ID (${upiId}) copied to clipboard!`);
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <Page>
      {/* Compact Responsive Header */}
      <section className="border-b border-[#D9DEE5] bg-[#F7F7F4] py-6 sm:py-10 bg-archive-grid">
        <Container className="max-w-7xl">
          {/* Breadcrumb Navigation & Back to Home — Spans full width of container */}
          <div className="flex items-center justify-between gap-4 mb-6">
            <nav className="flex items-center gap-2 text-xs font-mono font-semibold text-[#667085]" aria-label="Breadcrumb">
              <Link to="/" className="inline-flex items-center gap-1.5 hover:text-[#2563EB] transition-colors">
                <Home className="h-3.5 w-3.5" />
                <span>HOME</span>
              </Link>
              <span>/</span>
              <span className="text-[#081C2C] font-bold">SUPPORT ARCHIVE</span>
            </nav>

            <button
              type="button"
              onClick={() => navigate("/")}
              className="group inline-flex items-center gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-3 py-1.5 font-mono text-xs font-bold text-[#081C2C] shadow-2xs hover:bg-[#F1F3F5] hover:text-[#2563EB] transition-all cursor-pointer"
              title="Go back to Home"
            >
              <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
              <span>BACK TO HOME</span>
            </button>
          </div>

          <div className="max-w-4xl mx-auto text-center">
            <div className="inline-flex items-center gap-2 rounded-full border border-amber-300 bg-amber-50 px-3.5 py-1 font-mono text-[10px] sm:text-xs font-bold text-amber-900 shadow-2xs mb-2 sm:mb-3">
              <BrandLogo variant="symbol" className="h-4 w-4 object-contain" />
              <span>COMMUNITY-POWERED ARCHIVE</span>
              <span className="text-amber-300">|</span>
              <span>100% FREE FOR STUDENTS</span>
            </div>

            <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[#081C2C]">
              {settings?.headline || "Help Keep MPC Questions Running"}
            </h1>
            <p className="mt-1.5 text-xs sm:text-sm text-[#4B5563] max-w-xl mx-auto leading-relaxed">
              {settings?.tagline ||
                "MPC Questions is an independent, non-profit repository for students of MPC Autonomous College, Baripada. Zero ads, zero paywalls. Your small contribution covers Cloudflare R2 image storage and server costs."}
            </p>

            {/* Odia / Student dialogue right near top CTA */}
            <div className="mt-3 sm:mt-4 max-w-xl mx-auto">
              <DonationDialogue />
            </div>
          </div>
        </Container>
      </section>

      {/* Main Support Grid */}
      <Container className="max-w-5xl py-4 sm:py-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 sm:gap-8 items-start">
          {/* Left Column: Contribution Options & Pitch */}
          <div className="lg:col-span-7 space-y-4 sm:space-y-6">
            {/* Amount Selection Card */}
            <div className="rounded-2xl border border-[#D9DEE5] bg-white p-4 sm:p-6 shadow-paper">
              <div className="flex items-center justify-between border-b border-[#D9DEE5] pb-2.5 mb-3.5">
                <h2 className="text-sm sm:text-base font-bold text-[#081C2C] flex items-center gap-2">
                  <Coffee className="h-4 w-4 text-amber-600" />
                  <span>Choose Contribution</span>
                </h2>
                <span className="font-mono text-xs text-[#2563EB] font-bold">100% Direct UPI</span>
              </div>

              {/* Amount Badges Grid - Compact 3x2 on mobile, 2 cols on tablet */}
              <div className="grid grid-cols-3 sm:grid-cols-2 gap-2 sm:gap-3 mb-3">
                {AMOUNT_BADGES.map((b) => {
                  const isSelected = selectedAmount === b.amount;
                  return (
                    <button
                      key={b.amount}
                      type="button"
                      onClick={() => setSelectedAmount(b.amount)}
                      className={cn(
                        "relative flex flex-col sm:flex-row items-center sm:justify-between p-2.5 sm:p-3.5 rounded-xl border text-center sm:text-left transition-all cursor-pointer shadow-2xs",
                        isSelected
                          ? "border-[#2563EB] bg-blue-50/70 ring-2 ring-[#2563EB]/20 shadow-paper"
                          : "border-[#D9DEE5] bg-[#F7F7F4] hover:bg-white hover:border-[#2563EB]"
                      )}
                    >
                      <div className="flex flex-col sm:flex-row items-center gap-1 sm:gap-2.5">
                        <span className="text-lg sm:text-2xl">{b.icon}</span>
                        <div>
                          <p className="text-xs sm:text-sm font-bold text-[#081C2C]">
                            ₹{b.amount}
                          </p>
                          <p className="hidden sm:block text-[11px] text-[#667085] font-medium truncate">
                            {b.label}
                          </p>
                        </div>
                      </div>
                      <span className="hidden sm:inline-block font-mono text-[9px] font-bold px-1.5 py-0.5 rounded bg-white border border-[#D9DEE5] text-[#081C2C]">
                        {b.tag}
                      </span>
                    </button>
                  );
                })}

                {/* Custom Amount Button in the grid */}
                <button
                  type="button"
                  onClick={() => setSelectedAmount("custom")}
                  className={cn(
                    "flex flex-col sm:flex-row items-center justify-center sm:justify-between p-2.5 sm:p-3.5 rounded-xl border text-center sm:text-left transition-all cursor-pointer shadow-2xs",
                    selectedAmount === "custom"
                      ? "border-[#2563EB] bg-blue-50/70 ring-2 ring-[#2563EB]/20 shadow-paper"
                      : "border-[#D9DEE5] bg-[#F7F7F4] hover:bg-white hover:border-[#2563EB]"
                  )}
                >
                  <div className="flex flex-col sm:flex-row items-center gap-1 sm:gap-2.5">
                    <span className="text-lg sm:text-2xl">✍️</span>
                    <div>
                      <p className="text-xs sm:text-sm font-bold text-[#081C2C]">Custom</p>
                      <p className="hidden sm:block text-[11px] text-[#667085] font-medium">Your choice</p>
                    </div>
                  </div>
                </button>
              </div>

              {/* Custom Amount Input Field (visible when custom selected) */}
              {selectedAmount === "custom" && (
                <div className="pt-2 animate-fadeIn">
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-sm font-bold text-[#081C2C]">
                      ₹
                    </span>
                    <input
                      type="number"
                      min="10"
                      max="10000"
                      autoFocus
                      value={customAmount}
                      onChange={(e) => setCustomAmount(e.target.value)}
                      placeholder="Enter amount (e.g. 150)"
                      className="h-10 sm:h-11 w-full rounded-xl border border-[#2563EB] ring-2 ring-[#2563EB]/20 bg-white pl-8 pr-3 font-mono text-sm font-bold text-[#081C2C] focus:outline-none"
                    />
                  </div>
                </div>
              )}

              {/* MOBILE ONLY IMMEDIATE ACTION BUTTONS (Fits on first screen without scrolling!) */}
              <div className="block lg:hidden mt-3 pt-3 border-t border-[#D9DEE5] space-y-2.5">
                <a
                  href={upiUri}
                  className="group relative flex h-12 w-full items-center justify-center gap-2.5 overflow-hidden rounded-2xl bg-gradient-to-r from-[#081C2C] via-[#0f2d44] to-[#081C2C] px-4 font-mono text-xs font-bold text-white shadow-lg ring-2 ring-blue-500/50 hover:shadow-[0_0_24px_rgba(37,99,235,0.4)] transition-all cursor-pointer"
                >
                  <span className="pointer-events-none absolute inset-0 animate-cta-shimmer bg-gradient-to-r from-transparent via-white/10 to-transparent" />
                  <Smartphone className="h-4 w-4 relative z-10" />
                  <span className="relative z-10">PAY ₹{finalAmount} VIA ANY UPI APP</span>
                </a>

                <button
                  type="button"
                  onClick={() => setShowCertModal(true)}
                  className="group relative flex h-12 w-full items-center justify-center gap-2.5 overflow-hidden rounded-2xl bg-gradient-to-r from-rose-600 via-red-500 to-rose-700 px-4 font-mono text-xs font-bold text-white shadow-lg animate-glowing-outline hover:scale-[1.01] active:scale-[0.98] transition-all cursor-pointer"
                >
                  <span className="pointer-events-none absolute inset-0 animate-cta-shimmer bg-gradient-to-r from-transparent via-white/20 to-transparent" />
                  <AnimatedHeartSvg size={20} color="white" />
                  <span className="relative z-10">Maine Pay Kar Diya (Get Certificate)</span>
                </button>

                {/* Mobile Copy UPI Row */}
                <div className="flex items-center justify-between rounded-lg border border-[#D9DEE5] bg-[#F7F7F4] px-3 py-1.5 text-xs font-mono">
                  <span className="text-[#667085] truncate">UPI: {upiId}</span>
                  <button
                    type="button"
                    onClick={handleCopyUpi}
                    className="inline-flex items-center gap-1 rounded bg-white border border-[#D9DEE5] px-2 py-0.5 text-[11px] font-bold text-[#2563EB] hover:bg-blue-50 shadow-2xs cursor-pointer shrink-0"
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
                      upiName={upiName}
                      amount={finalAmount}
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
                  <span><strong>Zero Commercial Ads:</strong> Forever ad-free, popup-free, and accessible to every student without paywalls.</span>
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
              <p className="text-3xl font-extrabold text-[#081C2C] mt-0.5 font-mono">
                ₹{finalAmount}
              </p>

              {/* Dynamic & Fallback QR View */}
              <div className="my-4 flex justify-center">
                <UpiQrView
                  upiId={upiId}
                  upiName={upiName}
                  amount={finalAmount}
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
                  <span className="relative z-10">PAY ₹{finalAmount} VIA ANY UPI APP</span>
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
      </Container>

      {/* Official Certificate Claim & Presentation Modal */}
      <DonationCertificateModal
        isOpen={showCertModal}
        onClose={() => setShowCertModal(false)}
        defaultAmount={finalAmount}
        upiId={upiId}
        upiName={upiName}
      />
    </Page>
  );
}
