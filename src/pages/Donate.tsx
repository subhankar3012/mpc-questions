import { Check, Loader2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/Button";
import { InputField } from "@/components/Field";
import { Container, Page } from "@/components/Layout";
import { Modal } from "@/components/Modal";
import { usePageMeta } from "@/hooks/usePageMeta";
import { cn } from "@/utils/cn";

const PRESET_AMOUNTS = [50, 100, 200, 500];

export default function Donate() {
  usePageMeta("Support MPC Questions", "Your contribution helps cover hosting, storage and maintenance.");
  const [selected, setSelected] = useState<number | "custom">(100);
  const [customVal, setCustomVal] = useState("");
  const [customError, setCustomError] = useState("");
  const [modalOpen, setModalOpen] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const finalAmount = selected === "custom" ? Number(customVal) : selected;

  const handleSelect = (amt: number | "custom") => {
    setSelected(amt);
    setCustomError("");
  };

  const handleContinue = () => {
    if (selected === "custom") {
      const num = Number(customVal);
      if (!num || num < 10) {
        setCustomError("Please enter at least ₹10.");
        return;
      }
    }
    setModalOpen(true);
    setIsProcessing(true);
    setIsSuccess(false);

    // Simulate clean, fast payment session
    setTimeout(() => {
      setIsProcessing(false);
    }, 700);
  };

  const handleConfirmPayment = () => {
    setIsProcessing(true);
    setTimeout(() => {
      setIsProcessing(false);
      setIsSuccess(true);
    }, 900);
  };

  return (
    <Page>
      <Container className="max-w-md py-12 sm:py-16">
        {/* 19. Clean donation page layout matching prompt */}
        <div className="rounded-md border border-line bg-white p-6 sm:p-8 shadow-xs">
          <header className="mb-6">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-ink">Support MPC Questions</h1>
            <div className="mt-3 text-sm text-ink-soft space-y-1">
              <p>MPC Questions is free for students.</p>
              <p className="text-muted">Your contribution helps cover hosting, storage and maintenance.</p>
            </div>
          </header>

          {/* Amount buttons: ₹50  ₹100  ₹200  ₹500 */}
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 mb-3">
            {PRESET_AMOUNTS.map((amt) => {
              const active = selected === amt;
              return (
                <button
                  key={amt}
                  type="button"
                  onClick={() => handleSelect(amt)}
                  className={cn(
                    "flex h-11 items-center justify-center rounded border text-sm font-semibold transition-colors",
                    active
                      ? "border-brand bg-brand-soft text-brand"
                      : "border-line bg-white text-ink hover:border-line-strong hover:bg-black/[0.02]",
                  )}
                >
                  ₹{amt}
                </button>
              );
            })}
          </div>

          {/* Custom option */}
          <div className="mb-6">
            <button
              type="button"
              onClick={() => handleSelect("custom")}
              className={cn(
                "w-full h-10 flex items-center justify-center rounded border text-xs font-semibold uppercase tracking-wider transition-colors",
                selected === "custom"
                  ? "border-brand bg-brand-soft text-brand"
                  : "border-line bg-white text-muted hover:border-line-strong hover:text-ink",
              )}
            >
              Custom Amount
            </button>

            {selected === "custom" && (
              <div className="mt-3">
                <InputField
                  label="Enter amount in Rupees (₹)"
                  type="number"
                  placeholder="e.g. 250"
                  min={10}
                  value={customVal}
                  error={customError}
                  onChange={(e) => {
                    setCustomVal(e.target.value);
                    setCustomError("");
                  }}
                  autoFocus
                />
              </div>
            )}
          </div>

          {/* [ Continue ] Button */}
          <Button
            variant="primary"
            size="md"
            className="w-full font-semibold"
            onClick={handleContinue}
          >
            Continue
          </Button>
        </div>

        {/* Minimal Payment Simulation Modal */}
        <Modal
          open={modalOpen}
          onClose={() => setModalOpen(false)}
          title={isSuccess ? "Thank you" : "Contribution"}
          description={isSuccess ? "Your support keeps the archive running." : `Contributing ₹${finalAmount} to MPC Questions`}
        >
          {isSuccess ? (
            <div className="text-center py-4">
              <div className="mx-auto mb-3 grid h-10 w-10 place-items-center rounded bg-success-soft text-success">
                <Check className="h-5 w-5" strokeWidth={3} />
              </div>
              <p className="text-sm font-semibold text-ink">Contribution received</p>
              <p className="mt-1 text-xs text-muted">
                Thank you for helping support free open access to question papers.
              </p>
              <div className="mt-5">
                <Button variant="secondary" size="sm" onClick={() => setModalOpen(false)} className="w-full">
                  Close
                </Button>
              </div>
            </div>
          ) : isProcessing ? (
            <div className="py-8 text-center">
              <Loader2 className="mx-auto h-6 w-6 animate-spin text-muted" />
              <p className="mt-3 text-xs text-muted">Preparing secure payment...</p>
            </div>
          ) : (
            <div className="space-y-4 pt-2">
              <div className="rounded border border-line bg-[#fbfaf6] p-3 text-xs text-ink-soft">
                <div className="flex justify-between py-1">
                  <span className="text-muted">Amount</span>
                  <span className="font-semibold text-ink">₹{finalAmount}</span>
                </div>
                <div className="flex justify-between py-1 border-t border-line/60">
                  <span className="text-muted">Purpose</span>
                  <span>Hosting & Storage</span>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-line">
                <Button variant="secondary" size="sm" onClick={() => setModalOpen(false)}>
                  Cancel
                </Button>
                <Button variant="primary" size="sm" onClick={handleConfirmPayment}>
                  Pay ₹{finalAmount}
                </Button>
              </div>
            </div>
          )}
        </Modal>
      </Container>
    </Page>
  );
}
