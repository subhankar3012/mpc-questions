import { useState } from "react";
import { AlertCircle, CheckCircle2, Flag, X } from "lucide-react";
import { submitIssueReport, ISSUE_TYPES } from "@/services/issueReportService";
import { useToast } from "@/components/Toast";
import { TurnstileWidget } from "@/components/TurnstileWidget";
import { verifyTurnstileToken } from "@/lib/turnstile";
import { HumanErrorAlert } from "@/components/HumanErrorAlert";
import { normalizeError, type NormalizedError } from "@/lib/errorHandler";

interface Props {
  isOpen: boolean;
  onClose: () => void;
  questionPaperId: string;
  paperTitle: string;
  currentPage?: number;
  totalLength?: number;
}

export function ReportIssueModal({
  isOpen,
  onClose,
  questionPaperId,
  paperTitle,
  currentPage,
  totalLength,
}: Props) {
  const toast = useToast();
  const [issueType, setIssueType] = useState<string>(ISSUE_TYPES[0]);
  const [pageNumber, setPageNumber] = useState<string>(currentPage ? String(currentPage) : "");
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<NormalizedError | null>(null);
  const [turnstileToken, setTurnstileToken] = useState("");

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!turnstileToken) {
      setError(
        normalizeError(
          new Error("Please complete the security check before submitting a report."),
          "report"
        )
      );
      return;
    }

    setBusy(true);

    const verifyRes = await verifyTurnstileToken(turnstileToken, "report");
    if (!verifyRes.success) {
      setError(
        normalizeError(
          new Error(verifyRes.error || "Security verification failed. Please try again."),
          "report"
        )
      );
      setBusy(false);
      return;
    }

    try {
      await submitIssueReport({
        questionPaperId,
        issueType,
        pageNumber: pageNumber ? parseInt(pageNumber, 10) : undefined,
        message,
      });

      setSubmitted(true);
      toast("Issue reported. Thank you for helping keep the archive accurate! 🙏");
    } catch (err: any) {
      setError(normalizeError(err, "report"));
    } finally {
      setBusy(false);
    }
  };

  const handleReset = () => {
    setSubmitted(false);
    setMessage("");
    setError(null);
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-[#081C2C]/70 backdrop-blur-xs">
      <div className="relative w-full max-w-md rounded-2xl bg-white shadow-2xl border border-[#D9DEE5] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-[#D9DEE5] bg-white px-5 py-3.5">
          <div className="flex items-center gap-2">
            <div className="grid h-7 w-7 place-items-center rounded-lg bg-amber-50 text-amber-600 border border-amber-200">
              <Flag className="h-3.5 w-3.5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-[#081C2C]">Report an Issue</h3>
              <p className="text-[10px] font-mono text-[#667085] truncate max-w-[240px]">
                {paperTitle}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleReset}
            className="rounded-lg p-1 text-[#667085] hover:bg-[#F1F3F5] hover:text-[#081C2C] transition-colors"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-5">
          {submitted ? (
            <div className="py-6 text-center space-y-3">
              <div className="mx-auto grid h-12 w-12 place-items-center rounded-full bg-emerald-50 text-emerald-600 border border-emerald-200">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h4 className="text-base font-bold text-[#081C2C]">Report Received</h4>
              <p className="text-xs text-[#667085] max-w-xs mx-auto leading-relaxed">
                Thank you! Our maintainers will inspect this question paper and correct any issues.
              </p>
              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleReset}
                  className="rounded-xl bg-[#081C2C] px-5 py-2 font-mono text-xs font-bold text-white shadow-2xs hover:bg-[#2563EB] transition-colors cursor-pointer"
                >
                  Close
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              {error && (
                <HumanErrorAlert
                  error={error}
                  compact
                  onDismiss={() => setError(null)}
                />
              )}

              {/* Issue Type */}
              <div>
                <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                  Issue Type *
                </label>
                <select
                  value={issueType}
                  onChange={(e) => setIssueType(e.target.value)}
                  className="w-full rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] px-3.5 py-2.5 text-xs text-[#081C2C] font-semibold focus:border-[#2563EB] focus:bg-white focus:outline-none"
                >
                  {ISSUE_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>

              {/* Page Number (optional) */}
              <div>
                <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                  Specific Page Number (Optional)
                </label>
                <input
                  type="number"
                  min="1"
                  max={totalLength || 20}
                  value={pageNumber}
                  onChange={(e) => setPageNumber(e.target.value)}
                  placeholder={currentPage ? `Current page: ${currentPage}` : "e.g. 2"}
                  className="w-full rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] px-3.5 py-2 text-xs font-mono text-[#081C2C] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                />
              </div>

              {/* Details / Message (optional) */}
              <div>
                <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                  Details / Message (Optional)
                </label>
                <textarea
                  rows={3}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder="Describe the issue (e.g. Question 4 on page 2 is cut off, wrong exam year, etc.)..."
                  className="w-full rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] px-3.5 py-2 text-xs text-[#081C2C] focus:border-[#2563EB] focus:bg-white focus:outline-none resize-none leading-relaxed"
                />
              </div>

              <TurnstileWidget
                action="report"
                onSuccess={(token) => {
                  setTurnstileToken(token);
                  setError(null);
                }}
                onExpire={() => setTurnstileToken("")}
              />

              {/* Actions */}
              <div className="flex items-center justify-end gap-2.5 pt-2 border-t border-[#D9DEE5]">
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-xl border border-[#D9DEE5] px-4 py-2 font-mono text-xs font-semibold text-[#667085] hover:bg-[#F7F7F4] hover:text-[#081C2C] transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busy || !turnstileToken}
                  className="rounded-xl bg-[#081C2C] px-5 py-2 font-mono text-xs font-bold text-white shadow-paper hover:bg-[#2563EB] transition-colors disabled:opacity-50 cursor-pointer"
                >
                  {busy ? "Submitting..." : "Submit Report"}
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
