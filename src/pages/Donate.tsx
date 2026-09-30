import { Check, Copy, Heart, QrCode, ShieldCheck } from "lucide-react";
import { useState } from "react";
import { Container, Page } from "@/components/Layout";
import { useToast } from "@/components/Toast";
import { usePageMeta } from "@/hooks/usePageMeta";
import { cn } from "@/utils/cn";

const PRESET_AMOUNTS = [50, 100, 200, 500];

export default function Donate() {
  usePageMeta("Support MPC Questions", "Help cover hosting, storage and maintenance for the student archive.");
  const toast = useToast();
  const [selected, setSelected] = useState<number | "custom">(100);
  const [customVal, setCustomVal] = useState("");
  const [copied, setCopied] = useState(false);

  const finalAmount = selected === "custom" ? Number(customVal) || 100 : selected;

  const handleCopyUpi = () => {
    navigator.clipboard.writeText("mpcquestions@upi");
    setCopied(true);
    toast("UPI ID copied to clipboard");
    setTimeout(() => setCopied(false), 2500);
  };

  return (
    <Page>
      <Container className="max-w-xl py-10 sm:py-16">
        <div className="rounded-2xl border border-line bg-surface p-6 sm:p-8 shadow-subtle">
          {/* Header */}
          <div className="mb-6">
            <div className="inline-flex items-center gap-1.5 rounded bg-blue-50 px-2 py-0.5 text-[11px] font-bold uppercase tracking-wider text-academic-blue mb-2">
              <Heart className="h-3 w-3 text-academic-blue" /> Student Initiative
            </div>
            <h1 className="text-2xl font-bold tracking-tight text-navy sm:text-3xl">
              Help Keep MPC Questions Running
            </h1>
            <p className="mt-2 text-sm text-ink-secondary leading-relaxed">
              MPC Questions is a free, non-profit community project built for students of MPC Autonomous College.
              Your contributions directly fund server hosting, PDF storage and domain renewals.
            </p>
          </div>

          {/* Amount Selection */}
          <div className="mb-6">
            <label className="text-xs font-bold uppercase tracking-wider text-ink-muted mb-2.5 block">
              Select Contribution Amount
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 mb-3">
              {PRESET_AMOUNTS.map((amt) => {
                const isSelected = selected === amt;
                return (
                  <button
                    key={amt}
                    type="button"
                    onClick={() => setSelected(amt)}
                    className={cn(
                      "flex h-11 items-center justify-center rounded-xl border text-sm font-bold transition-all shadow-2xs",
                      isSelected
                        ? "border-academic-blue bg-blue-50 text-academic-blue ring-2 ring-blue-500/15"
                        : "border-line bg-surface text-navy hover:border-line-strong hover:bg-surface-soft",
                    )}
                  >
                    ₹{amt}
                  </button>
                );
              })}
            </div>

            {/* Custom Amount */}
            <div className="mt-3">
              <div className="relative">
                <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-sm font-bold text-ink-muted">
                  ₹
                </span>
                <input
                  type="number"
                  min="10"
                  max="10000"
                  value={selected === "custom" ? customVal : ""}
                  onChange={(e) => {
                    setSelected("custom");
                    setCustomVal(e.target.value);
                  }}
                  onFocus={() => setSelected("custom")}
                  placeholder="Enter custom amount..."
                  className={cn(
                    "h-11 w-full rounded-xl border bg-surface pl-8 pr-4 text-sm font-semibold text-navy placeholder:font-normal placeholder:text-ink-faint shadow-2xs focus:outline-none",
                    selected === "custom"
                      ? "border-academic-blue ring-2 ring-blue-500/15"
                      : "border-line hover:border-line-strong",
                  )}
                />
              </div>
            </div>
          </div>

          {/* UPI Payment Box */}
          <div className="rounded-xl border border-line bg-surface-soft p-5 text-center">
            <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-xl bg-surface border border-line text-academic-blue shadow-2xs">
              <QrCode className="h-6 w-6" />
            </div>

            <p className="text-xs font-bold uppercase tracking-wider text-ink-muted">
              UPI Direct Contribution
            </p>
            <p className="text-xl font-bold text-navy mt-1">
              ₹{finalAmount}
            </p>

            <div className="mt-4 flex items-center justify-center gap-2 rounded-lg border border-line bg-surface px-3 py-2 text-xs font-mono text-navy shadow-2xs max-w-xs mx-auto">
              <span>mpcquestions@upi</span>
              <button
                type="button"
                onClick={handleCopyUpi}
                className="text-academic-blue hover:text-academic-blue-dark font-sans font-semibold inline-flex items-center gap-1 pl-2 border-l border-line"
                title="Copy UPI ID"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-600" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? "Copied" : "Copy"}</span>
              </button>
            </div>

            <p className="mt-3 text-[11px] text-ink-muted">
              Scan with Google Pay, PhonePe, Paytm, BHIM or any UPI app.
            </p>
          </div>

          {/* Transparency Commitment */}
          <div className="mt-6 flex items-start gap-2.5 text-xs text-ink-muted border-t border-line/60 pt-4">
            <ShieldCheck className="h-4 w-4 text-emerald-600 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              100% of received contributions go toward cloud infrastructure and archive preservation.
              No advertising, no paywalls, forever free for students.
            </p>
          </div>
        </div>
      </Container>
    </Page>
  );
}
