import {
  Award,
  CheckCircle2,
  Download,
  Flame,
  X,
} from "lucide-react";
import { useRef, useState } from "react";
import { toPng } from "html-to-image";
import { BrandLogo } from "@/components/BrandLogo";
import { useToast } from "@/components/Toast";
import {
  generateCertificateId,
  submitDonationConfirmation,
  type DonationConfirmation,
} from "@/services/donationService";
import { TurnstileWidget } from "@/components/TurnstileWidget";
import { verifyTurnstileToken } from "@/lib/turnstile";
import { HumanErrorAlert } from "@/components/HumanErrorAlert";
import { normalizeError, type NormalizedError } from "@/lib/errorHandler";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  defaultAmount?: number;
  upiId: string;
  upiName: string;
}

export function DonationCertificateModal({
  isOpen,
  onClose,
  defaultAmount = 100,
  upiId,
  upiName,
}: Props) {
  const toast = useToast();
  const [step, setStep] = useState<"form" | "certificate">("form");
  const [busy, setBusy] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [error, setError] = useState<NormalizedError | null>(null);
  const [turnstileToken, setTurnstileToken] = useState("");

  // Form State
  const [donorName, setDonorName] = useState("");
  const [donorCourse, setDonorCourse] = useState("");
  const [amount, setAmount] = useState<number>(defaultAmount);
  const [utrNumber, setUtrNumber] = useState("");

  // Generated Certificate Data
  const [certificateData, setCertificateData] = useState<DonationConfirmation | null>(null);

  // Exact reference to the bordered certificate element
  const certificateRef = useRef<HTMLDivElement>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!donorName.trim()) {
      setError(
        normalizeError(new Error("Please enter your name."), "donation")
      );
      return;
    }

    if (!amount || amount <= 0) {
      setError(
        normalizeError(new Error("Please enter a valid contribution amount."), "donation")
      );
      return;
    }

    if (!turnstileToken) {
      setError(
        normalizeError(
          new Error("Please complete the security check before generating your certificate."),
          "donation"
        )
      );
      return;
    }

    setBusy(true);

    // Verify Turnstile server-side
    const verifyRes = await verifyTurnstileToken(turnstileToken, "donation");
    if (!verifyRes.success) {
      setError(
        normalizeError(
          new Error(verifyRes.error || "Security verification failed. Please try again."),
          "donation"
        )
      );
      setBusy(false);
      return;
    }

    const certId = generateCertificateId();

    try {
      const record = await submitDonationConfirmation({
        certificate_id: certId,
        donor_name: donorName.trim(),
        donor_course: donorCourse.trim() || "MPCian Contributor",
        amount: Number(amount),
        utr_number: utrNumber.trim(),
        upi_id_paid_to: upiId,
      });

      setCertificateData(record);
      setStep("certificate");
      toast("Certificate generated successfully! 🎓", "success");
    } catch (err: any) {
      setError(normalizeError(err, "donation"));
    } finally {
      setBusy(false);
    }
  };

  /**
   * Captures ONLY the bordered certificate artwork inside its outer boundary
   * and exports it as a single high-resolution PNG image.
   */
  const handleDownloadPng = async () => {
    if (!certificateRef.current) return;
    setDownloading(true);

    try {
      // Wait for fonts to fully settle and render
      if (document.fonts) {
        await document.fonts.ready;
      }

      // Allow microtask/render cycle to complete
      await new Promise((resolve) => setTimeout(resolve, 80));

      const certNode = certificateRef.current;

      let dataUrl: string;
      try {
        dataUrl = await toPng(certNode, {
          pixelRatio: 2,
          cacheBust: true,
          style: {
            boxShadow: "none",
            margin: "0",
          },
        });
      } catch (fontErr) {
        // Fallback with skipFonts if external stylesheet inspection has CORS constraints
        dataUrl = await toPng(certNode, {
          pixelRatio: 2,
          cacheBust: true,
          skipFonts: true,
          style: {
            boxShadow: "none",
            margin: "0",
          },
        });
      }

      const certId = (certificateData?.certificate_id || "patron")
        .toLowerCase()
        .replace(/[^a-z0-9_-]/g, "-");
      const filename = `mpc-patron-certificate-${certId}.png`;

      const link = document.createElement("a");
      link.download = filename;
      link.href = dataUrl;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);

      toast("Certificate downloaded as PNG! 🎓", "success");
    } catch (err: any) {
      console.error("Failed to download certificate as PNG:", err);
      toast("Could not download certificate. Please try again.", "error");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#081C2C]/80 backdrop-blur-xs overflow-y-auto">
      <div className="relative w-full max-w-2xl rounded-2xl bg-white shadow-2xl border border-[#D9DEE5] overflow-hidden my-auto">
        {/* Dedicated Modal Top Bar: Close button is strictly outside the certificate artwork */}
        <div className="flex items-center justify-between border-b border-[#D9DEE5] bg-white px-4 sm:px-6 py-3.5">
          <div className="flex items-center gap-2">
            {step === "certificate" ? (
              <div className="flex items-center gap-2 text-xs font-bold text-emerald-700">
                <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                <span>Verified Contribution Recorded!</span>
              </div>
            ) : (
              <div className="inline-flex items-center gap-1.5 rounded-md bg-blue-50 px-2.5 py-1 font-mono text-[11px] font-bold text-[#2563EB]">
                <Award className="h-3.5 w-3.5 shrink-0" />
                <span>OFFICIAL PATRON CERTIFICATE</span>
              </div>
            )}
          </div>

          {/* Close button placed neatly in top bar, outside certificate */}
          <button
            type="button"
            onClick={onClose}
            className="grid h-8 w-8 place-items-center rounded-full bg-[#F7F7F4] text-[#667085] hover:bg-[#D9DEE5] hover:text-[#081C2C] transition-colors cursor-pointer shrink-0"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {step === "form" ? (
          /* STEP 1: VERIFICATION & CLAIM FORM */
          <div className="p-5 sm:p-8 space-y-5">
            {/* Header */}
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold text-[#081C2C] tracking-tight">
                Claim Your MPC Patron Certificate 🎓
              </h2>
              <p className="text-xs text-[#667085] mt-1 leading-relaxed">
                Thank you for contributing to the archive! Enter your details to record your support and receive your official digital certificate.
              </p>
            </div>

            {/* Honest Student Disclaimer */}
            <div className="rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs text-amber-900 leading-relaxed font-medium space-y-1">
              <div className="flex items-center gap-1.5 font-bold text-amber-950">
                <Flame className="h-4 w-4 text-amber-600 fill-amber-500 shrink-0" />
                <span>Dosto, Dhoka Mat Dena! Please pehle sach me pay karein 🙏</span>
              </div>
              <p className="text-[11px] text-amber-800">
                Website ke Cloudflare R2 aur server hosting ka bill sach me lagta hai. Fake UTR mat daalna bhai, bhagwan sab dekh rahe hain aur semester exam bhi paas hai! 😉
              </p>
              <p className="font-odia text-[11px] text-amber-900 italic pt-0.5">
                “ଦୋସ୍ତ, ଧୋକା ଦେବନି ଭାଇ! ସତରେ pay କରିକି certificate ନିଅ । Server bill ସତରେ ଲାଗେ । 😂”
              </p>
            </div>

            {/* Official Banking & UPI Info Card */}
            <div className="rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] p-3.5 text-xs space-y-2">
              <div className="flex items-center justify-between border-b border-[#D9DEE5] pb-2">
                <span className="font-mono text-[11px] font-bold uppercase text-[#667085]">
                  Official Payee Name:
                </span>
                <span className="font-bold text-[#081C2C]">{upiName}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] font-bold uppercase text-[#667085]">
                  Official UPI ID:
                </span>
                <span className="font-mono font-bold text-[#2563EB]">{upiId}</span>
              </div>
              <p className="text-[11px] text-[#4B5563] pt-1 leading-snug border-t border-[#D9DEE5]">
                ✓ <em>Agar ye data correct hai aur aapka payment hamare is UPI ID par successfully credit ho gaya hai, toh aapka donation is website ko zinda rakhne aur hazaron students tak free PYQ pahunchane me safal ho gaya hai! Dil se dhanyawad!</em> 💙
              </p>
            </div>

            {error && (
              <HumanErrorAlert
                error={error}
                compact
                onDismiss={() => setError(null)}
              />
            )}

            {/* Form */}
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1">
                    Your Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={donorName}
                    onChange={(e) => setDonorName(e.target.value)}
                    placeholder="e.g. Rahul Sahu"
                    className="w-full rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] px-3.5 py-2 text-sm text-[#081C2C] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1">
                    Course / Department (Optional)
                  </label>
                  <input
                    type="text"
                    value={donorCourse}
                    onChange={(e) => setDonorCourse(e.target.value)}
                    placeholder="e.g. BCA 4th Sem / B.Sc ITM"
                    className="w-full rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] px-3.5 py-2 text-sm text-[#081C2C] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1">
                    Amount Paid (₹) *
                  </label>
                  <div className="relative">
                    <span className="absolute left-3.5 top-1/2 -translate-y-1/2 font-mono text-sm font-bold text-[#081C2C]">
                      ₹
                    </span>
                    <input
                      type="number"
                      required
                      min="1"
                      value={amount}
                      onChange={(e) => setAmount(Number(e.target.value))}
                      className="w-full rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] pl-8 pr-3.5 py-2 text-sm font-mono font-bold text-[#081C2C] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1">
                    UPI Ref / UTR No. (12 digits)
                  </label>
                  <input
                    type="text"
                    maxLength={16}
                    value={utrNumber}
                    onChange={(e) => setUtrNumber(e.target.value)}
                    placeholder="e.g. 408219485721"
                    className="w-full rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] px-3.5 py-2 text-sm font-mono text-[#081C2C] focus:border-[#2563EB] focus:bg-white focus:outline-none placeholder:font-sans"
                  />
                </div>
              </div>

              <TurnstileWidget
                action="donation"
                onSuccess={(token) => {
                  setTurnstileToken(token);
                  setError(null);
                }}
                onExpire={() => setTurnstileToken("")}
              />

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={busy || !turnstileToken}
                  className="flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#081C2C] px-5 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-paper hover:bg-[#2563EB] transition-all disabled:opacity-50 cursor-pointer"
                >
                  <Award className="h-4 w-4" />
                  <span>{busy ? "Validating & Recording..." : "Claim My Patron Certificate 🎖️"}</span>
                </button>
              </div>
            </form>
          </div>
        ) : (
          /* STEP 2: HIGH-RES OFFICIAL CERTIFICATE VIEW & PNG EXPORT */
          <div className="p-4 sm:p-6 space-y-4">
            {/* EXACT CERTIFICATE BOUNDARY TARGET FOR PNG EXPORT */}
            <div
              ref={certificateRef}
              data-certificate-export="true"
              id="mpc-patron-certificate"
              className="relative rounded-2xl border-4 border-[#081C2C] bg-[#FAF8F5] p-6 sm:p-8 text-center shadow-paper space-y-4 overflow-hidden"
              style={{
                backgroundImage:
                  "radial-gradient(#081C2C 0.5px, transparent 0.5px), radial-gradient(#2563EB 0.5px, #FAF8F5 0.5px)",
                backgroundSize: "20px 20px",
                backgroundPosition: "0 0, 10px 10px",
              }}
            >
              {/* Corner Accents */}
              <div className="absolute top-2 left-2 text-[#081C2C] text-xs font-serif opacity-40">❖</div>
              <div className="absolute top-2 right-2 text-[#081C2C] text-xs font-serif opacity-40">❖</div>
              <div className="absolute bottom-2 left-2 text-[#081C2C] text-xs font-serif opacity-40">❖</div>
              <div className="absolute bottom-2 right-2 text-[#081C2C] text-xs font-serif opacity-40">❖</div>

              {/* Institution Header */}
              <div className="space-y-1.5 flex flex-col items-center">
                <BrandLogo variant="horizontal" className="h-8 sm:h-9 w-auto object-contain mx-auto" />
                <div>
                  <p className="font-mono text-[10px] sm:text-xs font-bold uppercase tracking-widest text-[#2563EB]">
                    MPC AUTONOMOUS COLLEGE ACADEMIC REPOSITORY
                  </p>
                  <p className="font-mono text-[9px] uppercase tracking-wider text-[#667085]">
                    TAKHATPUR, BARIPADA, MAYURBHANJ, ODISHA
                  </p>
                </div>
              </div>

              {/* Certificate Title */}
              <div className="py-1">
                <h1 className="text-xl sm:text-2xl lg:text-3xl font-serif font-extrabold tracking-tight text-[#081C2C] uppercase">
                  Certificate of Appreciation
                </h1>
                <p className="font-mono text-[11px] font-bold text-amber-700 uppercase tracking-widest mt-0.5">
                  ★ OFFICIAL ARCHIVE PATRON ★
                </p>
              </div>

              {/* Recipient */}
              <div className="py-1">
                <p className="text-xs text-[#667085] italic font-serif">This certificate is proudly awarded to</p>
                <h2 className="text-xl sm:text-2xl font-extrabold text-[#081C2C] tracking-tight mt-1 border-b-2 border-[#081C2C]/30 pb-1 max-w-sm mx-auto">
                  {certificateData?.donor_name || donorName}
                </h2>
                <p className="font-mono text-xs font-bold text-[#2563EB] mt-1">
                  {certificateData?.donor_course || donorCourse || "MPCian Contributor"}
                </p>
              </div>

              {/* Citation */}
              <p className="text-xs sm:text-[13px] text-[#2F3E4E] leading-relaxed max-w-lg mx-auto font-serif italic">
                “In grateful recognition of your generous contribution of{" "}
                <strong className="text-[#081C2C] font-mono not-italic font-bold">
                  ₹{certificateData?.amount || amount}
                </strong>{" "}
                toward Cloudflare R2 infrastructure, digital storage preservation, and helping keep previous-year examination papers 100% free for all students of MPC Autonomous College.”
              </p>

              {/* Metadata & Seal Grid */}
              <div className="pt-4 border-t border-[#D9DEE5] grid grid-cols-3 gap-2 items-center text-left">
                {/* Left: ID & Date */}
                <div className="space-y-0.5 font-mono text-[9px] sm:text-[10px] text-[#667085]">
                  <p>
                    <strong className="text-[#081C2C]">CERT ID:</strong>{" "}
                    {certificateData?.certificate_id}
                  </p>
                  <p>
                    <strong className="text-[#081C2C]">DATE:</strong>{" "}
                    {new Date().toLocaleDateString("en-IN", {
                      day: "2-digit",
                      month: "short",
                      year: "numeric",
                    })}
                  </p>
                  {certificateData?.utr_number && (
                    <p className="truncate">
                      <strong className="text-[#081C2C]">UTR:</strong>{" "}
                      {certificateData.utr_number}
                    </p>
                  )}
                </div>

                {/* Center: Official Seal */}
                <div className="flex justify-center">
                  <div className="h-16 w-16 sm:h-20 sm:w-20 rounded-full border-2 border-dashed border-[#2563EB] p-1 flex items-center justify-center bg-blue-50/50 shadow-2xs">
                    <div className="h-full w-full rounded-full border border-[#2563EB] bg-white flex flex-col items-center justify-center p-1 text-center">
                      <BrandLogo variant="symbol" className="h-6 w-6 sm:h-7 sm:w-7 object-contain drop-shadow-xs" />
                      <span className="font-mono text-[7px] font-bold text-[#081C2C] uppercase leading-tight mt-0.5">
                        VERIFIED PATRON
                      </span>
                    </div>
                  </div>
                </div>

                {/* Right: Signature */}
                <div className="text-right space-y-0.5">
                  <div className="h-7 border-b border-[#081C2C]/50 flex items-end justify-end pb-0.5">
                    <span className="font-serif italic text-xs font-bold text-[#081C2C]">
                      MPC Archive Team
                    </span>
                  </div>
                  <p className="font-mono text-[8px] sm:text-[9px] uppercase tracking-wider text-[#667085]">
                    Preservation Initiative
                  </p>
                </div>
              </div>
            </div>

            {/* Bottom Actions: Single PNG Download */}
            <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-[#D9DEE5]/60">
              <p className="text-[11px] text-[#667085] text-center sm:text-left">
                Download your official high-resolution certificate to keep or share!
              </p>
              <div className="flex items-center gap-2.5 w-full sm:w-auto justify-end">
                <button
                  type="button"
                  onClick={handleDownloadPng}
                  disabled={downloading}
                  className="flex-1 sm:flex-none inline-flex items-center justify-center gap-2 rounded-xl bg-[#081C2C] px-5 py-2.5 font-mono text-xs font-bold text-white shadow-paper hover:bg-[#2563EB] transition-all disabled:opacity-50 cursor-pointer"
                >
                  <Download className="h-4 w-4 text-emerald-400" />
                  <span>{downloading ? "Downloading PNG..." : "Download Certificate"}</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex items-center justify-center rounded-xl border border-[#D9DEE5] bg-white px-4 py-2.5 font-mono text-xs font-bold text-[#667085] hover:bg-[#F7F7F4] hover:text-[#081C2C] transition-colors cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
