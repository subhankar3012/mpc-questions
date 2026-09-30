import { Check } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { Button } from "@/components/Button";
import { InputField, SelectField, TextareaField } from "@/components/Field";
import { Container, Page } from "@/components/Layout";
import { usePageMeta } from "@/hooks/usePageMeta";
import { submitContact } from "@/services/api";

const REASONS = [
  { value: "missing", label: "Missing paper" },
  { value: "incorrect", label: "Incorrect information" },
  { value: "upload", label: "Upload issue" },
  { value: "feedback", label: "General feedback" },
];

export default function Contact() {
  usePageMeta("Contact", "Get in touch regarding missing papers, incorrect details, or general feedback.");
  const [params] = useSearchParams();

  const [form, setForm] = useState({
    name: "",
    email: "",
    reason: params.get("reason") ?? "",
    message: "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");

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

    setErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setStatus("sending");
    try {
      await submitContact(form);
      setStatus("sent");
    } catch {
      setStatus("error");
    }
  };

  return (
    <Page>
      <Container className="max-w-lg py-8 sm:py-12">
        <header className="mb-6">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">Contact</h1>
          <p className="mt-1 text-sm text-muted">
            Send us a message regarding missing papers, incorrect details, or feedback.
          </p>
        </header>

        {status === "sent" ? (
          <div className="rounded-md border border-line bg-white p-6 sm:p-8 text-center shadow-xs">
            <div className="mx-auto mb-3 grid h-10 w-10 place-items-center rounded bg-success-soft text-success">
              <Check className="h-5 w-5" strokeWidth={3} />
            </div>
            <h2 className="text-base font-semibold text-ink">Message sent</h2>
            <p className="mt-1 text-xs text-muted">
              Thank you for reaching out. We will review your message shortly.
            </p>
            <div className="mt-5">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  setForm({ name: "", email: "", reason: "", message: "" });
                  setStatus("idle");
                }}
              >
                Send another message
              </Button>
            </div>
          </div>
        ) : (
          <form
            onSubmit={onSubmit}
            noValidate
            className="rounded-md border border-line bg-white p-5 sm:p-6 shadow-xs space-y-4"
          >
            {/* Name */}
            <InputField
              label="Name *"
              value={form.name}
              error={errors.name}
              placeholder="Your full name"
              onChange={(e) => setField("name", e.target.value)}
              autoComplete="name"
            />

            {/* Email */}
            <InputField
              label="Email *"
              type="email"
              value={form.email}
              error={errors.email}
              placeholder="name@example.com"
              onChange={(e) => setField("email", e.target.value)}
              autoComplete="email"
            />

            {/* Reason matching section 21:
                Missing paper
                Incorrect information
                Upload issue
                General feedback
            */}
            <SelectField
              label="Reason *"
              value={form.reason}
              placeholder="Select a reason"
              error={errors.reason}
              options={REASONS}
              onChange={(e) => setField("reason", e.target.value)}
            />

            {/* Message */}
            <TextareaField
              label="Message *"
              value={form.message}
              error={errors.message}
              placeholder="Please provide details..."
              onChange={(e) => setField("message", e.target.value)}
            />

            {status === "error" && (
              <p role="alert" className="text-xs text-danger">
                Failed to send message. Please try again.
              </p>
            )}

            {/* [ Send Message ] */}
            <Button
              type="submit"
              variant="primary"
              size="md"
              className="w-full font-semibold"
              loading={status === "sending"}
            >
              Send Message
            </Button>
          </form>
        )}
      </Container>
    </Page>
  );
}
