import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Loader2, QrCode as QrIcon, RefreshCw } from "lucide-react";
import { generateUpiUri } from "@/services/donationService";

interface Props {
  upiId: string;
  upiName?: string;
  amount: number;
  staticQrUrl: string;
  className?: string;
}

export function UpiQrView({
  upiId,
  upiName = "MPC Questions",
  amount,
  staticQrUrl,
  className = "",
}: Props) {
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [useStatic, setUseStatic] = useState(false);
  const [genError, setGenError] = useState(false);

  // Generate dynamic QR code client-side whenever UPI ID or amount changes
  useEffect(() => {
    let isCancelled = false;

    async function generateDynamicQr() {
      if (useStatic) return;

      setLoading(true);
      setGenError(false);

      try {
        const uri = generateUpiUri({
          upiId,
          upiName,
          amount,
          note: `MPC Questions Contribution (Rs ${amount})`,
        });

        const dataUrl = await QRCode.toDataURL(uri, {
          width: 280,
          margin: 1.5,
          color: {
            dark: "#081C2C",
            light: "#FFFFFF",
          },
          errorCorrectionLevel: "M",
        });

        if (!isCancelled) {
          setQrDataUrl(dataUrl);
        }
      } catch (err) {
        console.warn("[UpiQrView] Failed to generate dynamic QR, using static fallback:", err);
        if (!isCancelled) {
          setGenError(true);
          setUseStatic(true);
        }
      } finally {
        if (!isCancelled) {
          setLoading(false);
        }
      }
    }

    generateDynamicQr();

    return () => {
      isCancelled = true;
    };
  }, [upiId, upiName, amount, useStatic]);

  const activeSrc = useStatic || genError ? staticQrUrl : qrDataUrl || staticQrUrl;

  return (
    <div className={`flex flex-col items-center ${className}`}>
      {/* QR Code Container */}
      <div className="relative rounded-2xl border-2 border-[#D9DEE5] bg-white p-3.5 shadow-paper transition-all hover:border-[#2563EB]">
        {loading && (
          <div className="absolute inset-0 z-10 flex items-center justify-center rounded-2xl bg-white/80 backdrop-blur-xs">
            <Loader2 className="h-6 w-6 animate-spin text-[#2563EB]" />
          </div>
        )}

        <img
          src={activeSrc}
          alt={`UPI QR Code for ₹${amount}`}
          className="h-56 w-56 sm:h-64 sm:w-64 object-contain rounded-xl"
        />

        {/* Dynamic / Static Status Pill */}
        <div className="mt-2 flex items-center justify-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F7F7F4] border border-[#D9DEE5] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#081C2C]">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            {useStatic ? "Original Static QR" : `₹${amount} Pre-filled QR`}
          </span>
        </div>
      </div>

      {/* Switch between Dynamic (with amount) and Static Original QR */}
      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          onClick={() => setUseStatic(!useStatic)}
          className="inline-flex items-center gap-1 text-[11px] font-mono text-[#667085] hover:text-[#2563EB] transition-colors underline cursor-pointer"
        >
          <RefreshCw className="h-3 w-3" />
          <span>{useStatic ? "Switch to ₹" + amount + " Auto-QR" : "Show Original Static QR"}</span>
        </button>
      </div>
    </div>
  );
}
