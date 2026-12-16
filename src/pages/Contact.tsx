import { ArrowLeft, Building2, CheckCircle2, Home, Mail, Send, ShieldAlert } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Container, Page } from "@/components/Layout";
import { SelectDropdown, type DropdownOption } from "@/components/SelectDropdown";
import { TurnstileWidget } from "@/components/TurnstileWidget";
import { usePageMeta } from "@/hooks/usePageMeta";
import { submitContact } from "@/services/api";

const REASONS: DropdownOption[] = [
  { value: "missing", label: "Missing Paper Request", sublabel: "Request a specific MPC semester/year paper" },
  { value: "incorrect", label: "Report Broken / Blurry Paper", sublabel: "Wrong year, department, subject, or blurry scan" },
  { value: "takedown", label: "Request Paper Removal / Copyright Takedown", sublabel: "Institutional or copyright inquiry" },
  { value: "upload", label: "Upload Issue", sublabel: "Trouble submitting a paper or syllabus" },
  { value: "feedback", label: "General Feedback / Suggestion", sublabel: "Ideas to improve MPC Questions" },
  { value: "privacy", label: "Privacy / Data Request", sublabel: "Inquiries regarding privacy or contributor data" },
];

export default function Contact() {
  usePageMeta("Contact & Support", "Get in touch with the student maintainers of MPC Questions for support, paper requests, or takedown inquiries.");
  const [params] = useSearchParams();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: "",
    email: "",
    reason: params.get("reason") ?? "missing",
    message: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [turnstileToken, setTurnstileToken] = useState("");
  const [submitError, setSubmitError] = useState("");

  const setField = (key: keyof typeof form, val: string) => {
    setForm((prev) => ({ ...prev, [key]: val }));
    setErrors((prev) => ({ ...prev, [key]: "" }));
  };

  const onSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!form.name.trim()) errs.name = "Please enter your name.";
    if (!/^\S+@\S+\.\S+$/.test(form.email)) errs.email = "Please enter a valid email address.";
    if (!form.reason) errs.reason = "Please select a reason.";
    if (!form.message.trim()) errs.message = "Please enter a message.";
    if (!turnstileToken) errs.turnstile = "Please complete the human verification check.";

    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setStatus("sending");
    setSubmitError("");
    try {
      await submitContact({ ...form, turnstileToken });
      setStatus("sent");
    } catch (err: any) {
      setSubmitError(err?.message || "Failed to send message. Please try again.");
      setStatus("error");
    }
  };

  if (status === "sent") {
    return (
      <Page>
        <Container className="max-w-7xl py-8 sm:py-12">
          {/* Breadcrumb Navigation & Back to Home */}
          <div className="flex items-center justify-between gap-4 mb-8">
            <nav className="flex items-center gap-2 text-xs font-mono font-semibold text-[#667085]" aria-label="Breadcrumb">
              <Link to="/" className="inline-flex items-center gap-1.5 hover:text-[#2563EB] transition-colors">
                <Home className="h-3.5 w-3.5" />
                <span>HOME</span>
              </Link>
              <span>/</span>
              <span className="text-[#081C2C] font-bold">CONTACT & FEEDBACK</span>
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
              className="group inline-flex items-center gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-3 py-1.5 font-mono text-xs font-bold text-[#081C2C] shadow-2xs hover:bg-[#F1F3F5] hover:text-[#2563EB] transition-all cursor-pointer"
              title="Go back"
            >
              <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
              <span>BACK</span>
            </button>
          </div>

          <div className="max-w-md mx-auto text-center">
            <div className="rounded-2xl border border-line bg-surface p-8 shadow-subtle">
              <div className="mx-auto mb-3.5 grid h-12 w-12 place-items-center rounded-2xl bg-emerald-50 text-emerald-600">
                <CheckCircle2 className="h-6 w-6" />
              </div>
              <h1 className="text-xl font-bold text-navy">Message Received</h1>
              <p className="mt-1.5 text-xs text-ink-muted leading-relaxed">
                Thank you for reaching out. The student moderation team will review your message shortly.
              </p>
              <button
                type="button"
                onClick={() => {
                  setStatus("idle");
                  setForm({ name: "", email: "", reason: "missing", message: "" });
                }}
                className="mt-6 rounded-lg bg-academic-blue px-4 py-2 text-xs font-semibold text-white shadow-xs cursor-pointer hover:bg-academic-blue-dark transition-colors"
              >
                Send Another Note
              </button>
            </div>
          </div>
        </Container>
      </Page>
    );
  }

  return (
    <Page>
      <Container className="max-w-7xl py-6 sm:py-12">
        {/* Breadcrumb Navigation & Back to Home - Spans full width of container */}
        <div className="flex items-center justify-between gap-3 sm:gap-4 mb-5 sm:mb-8">
          <nav className="flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-mono font-semibold text-[#667085] overflow-x-auto no-scrollbar" aria-label="Breadcrumb">
            <Link to="/" className="inline-flex items-center gap-1 hover:text-[#2563EB] transition-colors shrink-0">
              <Home className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
              <span>HOME</span>
            </Link>
            <span>/</span>
            <span className="text-[#081C2C] font-bold shrink-0">CONTACT & FEEDBACK</span>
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

        <div className="max-w-xl mx-auto">
          <header className="mb-5 sm:mb-8">
            <div className="inline-flex items-center gap-1.5 rounded bg-blue-50 px-2 py-0.5 text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-academic-blue mb-1.5 sm:mb-2">
              Get In Touch
            </div>
            <h1 className="text-xl sm:text-3xl font-bold tracking-tight text-navy leading-tight">
              Contact & Feedback
            </h1>
            <p className="mt-1 text-xs sm:text-sm text-ink-secondary">
              Notice a blurry paper, report a copyright/takedown matter, or suggest an archive enhancement? Send us a note.
            </p>
          </header>

          {/* Dedicated Notice for Adding an Institution */}
          {form.reason === "add_college" && (
            <div className="mb-3.5 sm:mb-4 rounded-xl border border-blue-200 bg-blue-50/70 p-3 sm:p-4 text-xs text-blue-900 leading-relaxed">
              <div className="flex items-center gap-1.5 font-bold mb-1 text-blue-950">
                <Building2 className="h-4 w-4 text-blue-600" />
                <span>Onboard Any College (+2, Degree, Private, or Autonomous) for ₹0</span>
              </div>
              Please include your college name, district, university/board affiliation, and courses or +2 streams. If you already have question paper scans or syllabus PDFs (Google Drive link or files), feel free to share. Our community team sets up dedicated college directories within 24 to 48 hours!
            </div>
          )}

          {/* Dedicated Notice for Removal / Copyright */}
          {form.reason === "takedown" && (
            <div className="mb-3.5 sm:mb-4 rounded-xl border border-amber-200 bg-amber-50/70 p-3 sm:p-4 text-xs text-amber-900 leading-relaxed">
              <div className="flex items-center gap-1.5 font-bold mb-1 text-amber-950">
                <ShieldAlert className="h-4 w-4 text-amber-600" />
                <span>Notice for Rights Holders & Faculty</span>
              </div>
              Please include the direct URL or title of the paper, your institution or relationship to the material, and the reason for removal. Our team will review and take prompt action in accordance with our{" "}
              <Link to="/terms" className="font-semibold text-amber-950 hover:text-amber-800 transition-colors">
                Terms of Service
              </Link>.
            </div>
          )}

          <form onSubmit={onSubmit} className="rounded-xl sm:rounded-2xl border border-line bg-surface p-4 sm:p-8 shadow-xs space-y-3 sm:space-y-4">
            <div>
              <label className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-ink-muted mb-1 sm:mb-1.5 block">
                Your Name
              </label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setField("name", e.target.value)}
                placeholder="e.g. Ramesh Kumar"
                className="h-10 sm:h-11 w-full rounded-xl border border-line bg-surface px-3 sm:px-3.5 text-xs sm:text-sm text-ink placeholder:text-ink-faint shadow-2xs focus:border-academic-blue focus:outline-none focus:ring-2 focus:ring-blue-500/15"
              />
              {errors.name && <p className="mt-1 text-xs text-danger font-medium">{errors.name}</p>}
            </div>

            <div>
              <label className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-ink-muted mb-1 sm:mb-1.5 block">
                Email Address
              </label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setField("email", e.target.value)}
                placeholder="e.g. student@gmail.com"
                className="h-10 sm:h-11 w-full rounded-xl border border-line bg-surface px-3 sm:px-3.5 text-xs sm:text-sm text-ink placeholder:text-ink-faint shadow-2xs focus:border-academic-blue focus:outline-none focus:ring-2 focus:ring-blue-500/15"
              />
              {errors.email && <p className="mt-1 text-xs text-danger font-medium">{errors.email}</p>}
            </div>

            <div>
              <SelectDropdown
                label="Topic / Reason"
                value={form.reason}
                options={REASONS}
                onChange={(v) => setField("reason", v)}
              />
              {errors.reason && <p className="mt-1 text-xs text-danger font-medium">{errors.reason}</p>}
            </div>

            <div>
              <label className="text-[11px] sm:text-xs font-bold uppercase tracking-wider text-ink-muted mb-1 sm:mb-1.5 block">
                Message Details
              </label>
              <textarea
                rows={4}
                value={form.message}
                onChange={(e) => setField("message", e.target.value)}
                placeholder={
                  form.reason === "takedown"
                    ? "Provide paper URL/title, institution, and removal details..."
                    : "Provide course, semester, subject details or your feedback..."
                }
                className="w-full rounded-xl border border-line bg-surface p-2.5 sm:p-3 text-xs sm:text-sm text-ink placeholder:text-ink-faint shadow-2xs focus:border-academic-blue focus:outline-none focus:ring-2 focus:ring-blue-500/15"
              />
              {errors.message && <p className="mt-1 text-xs text-danger font-medium">{errors.message}</p>}
            </div>

            <div>
              <TurnstileWidget
                action="general"
                onSuccess={(token) => {
                  setTurnstileToken(token);
                  setErrors((prev) => ({ ...prev, turnstile: "" }));
                }}
                onExpire={() => setTurnstileToken("")}
                onError={() => setTurnstileToken("")}
              />
              {errors.turnstile && <p className="mt-1 text-xs text-danger font-medium">{errors.turnstile}</p>}
              {submitError && <p className="mt-1 text-xs text-danger font-medium">{submitError}</p>}
            </div>

            <button
              type="submit"
              disabled={status === "sending"}
              className="flex h-10 sm:h-11 w-full items-center justify-center gap-2 rounded-xl bg-academic-blue px-4 sm:px-5 text-xs sm:text-sm font-semibold text-white shadow-xs hover:bg-academic-blue-dark transition-colors disabled:opacity-50 cursor-pointer min-h-[40px]"
            >
              <Send className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              <span>{status === "sending" ? "Sending..." : "Submit Message"}</span>
            </button>
          </form>
        </div>
      </Container>
    </Page>
  );
}
