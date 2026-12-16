import { ArrowLeft, ArrowRight, Cookie, ExternalLink, FileText, Home, Shield, Sliders } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { Container, Page } from "@/components/Layout";
import { usePageMeta } from "@/hooks/usePageMeta";

export default function Privacy() {
  const navigate = useNavigate();
  usePageMeta(
    "Privacy Policy",
    "Privacy Policy and cookie disclosures for MPC Questions, the student question paper archive."
  );

  const openCookiePreferences = () => {
    window.dispatchEvent(new CustomEvent("open-cookie-settings"));
  };

  return (
    <Page>
      {/* Editorial Header */}
      <section className="border-b border-[#D9DEE5] bg-[#F7F7F4] py-6 sm:py-12 bg-archive-grid">
        <Container className="max-w-7xl">
          {/* Breadcrumb Navigation & Back to Home */}
          <div className="flex items-center justify-between gap-3 sm:gap-4 mb-4 sm:mb-6">
            <nav className="flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-mono font-semibold text-[#667085] overflow-x-auto no-scrollbar" aria-label="Breadcrumb">
              <Link to="/" className="inline-flex items-center gap-1 hover:text-[#2563EB] transition-colors shrink-0">
                <Home className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                <span>HOME</span>
              </Link>
              <span>/</span>
              <span className="text-[#081C2C] font-bold shrink-0">PRIVACY POLICY</span>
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

          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-1.5 sm:gap-2 rounded-md border border-[#D9DEE5] bg-white px-2.5 py-0.5 sm:px-3 sm:py-1 font-mono text-[11px] sm:text-xs font-bold text-[#081C2C] shadow-2xs mb-2.5 sm:mb-4">
              <span className="text-[#2563EB]">●</span>
              <span>LEGAL & TRANSPARENCY</span>
              <span className="text-[#CBD5E1]">|</span>
              <span className="text-[#667085]">DATA PROTECTION</span>
            </div>

            <h1 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#081C2C] leading-tight">
              Privacy Policy
            </h1>
            <p className="mt-1.5 sm:mt-3 text-xs sm:text-lg leading-relaxed text-[#4B5563]">
              Transparent information on how MPC Questions collects, utilizes, and protects information across our student-maintained archive.
            </p>
            <div className="mt-3 sm:mt-4 flex flex-wrap items-center gap-2.5 sm:gap-4 text-[11px] sm:text-xs font-mono text-[#667085]">
              <span>EFFECTIVE DATE: OCTOBER 2026</span>
              <span>•</span>
              <span>JURISDICTION: ODISHA, INDIA</span>
            </div>
          </div>
        </Container>
      </section>

      {/* Main Content */}
      <Container className="py-6 sm:py-16">
        <article className="max-w-4xl space-y-8 sm:space-y-12 text-xs sm:text-base leading-relaxed text-[#4B5563]">

          {/* Section 01: Overview */}
          <div>
            <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#2563EB] block mb-1">
              01 / OVERVIEW
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-[#081C2C] mb-3">
              1. What MPC Questions Is
            </h2>
            <p className="mb-4">
              MPC Questions (<span className="font-mono text-xs text-[#081C2C] bg-[#F1F3F5] px-1.5 py-0.5 rounded">mpcquestions.com</span>) is an independent, non-commercial digital academic archive established by and for students of MPC Autonomous College, Baripada, Odisha. The platform exists solely to organize, preserve, and facilitate easy student access to past examination question papers.
            </p>
            <p>
              We believe academic study materials should be open, accessible, and clutter-free. We do not require visitors to register accounts, sign in, or provide personal credentials to browse, search, or view question papers in our collection.
            </p>
          </div>

          {/* Section 02: Information Collected */}
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-6 sm:p-8 shadow-paper">
            <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#2563EB] block mb-1">
              02 / DATA COLLECTION
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-[#081C2C] mb-3">
              2. Information We Collect
            </h2>
            <p className="mb-4 text-[#081C2C]">
              We adhere strictly to data minimization principles. We collect only what is strictly required to publish question papers or answer student inquiries:
            </p>
            <div className="space-y-4 text-sm text-[#4B5563]">
              <div className="border-l-2 border-[#2563EB] pl-3">
                <strong className="text-[#081C2C] block">A. Voluntary Contributor Details:</strong>
                When you contribute a question paper to the archive, you may optionally provide a contributor display name. You are free to provide your name, a pseudonym, or leave it anonymous. We also record the academic metadata associated with the paper (department/programme, semester, subject name, exam year, and exam type).
              </div>
              <div className="border-l-2 border-[#2563EB] pl-3">
                <strong className="text-[#081C2C] block">B. Contact & Support Communications:</strong>
                If you contact our moderation team via our Contact & Feedback form (for takedown requests, error reports, or suggestions), we receive your name, email address, and the content of your message so we can investigate and reply.
              </div>
              <div className="border-l-2 border-[#2563EB] pl-3">
                <strong className="text-[#081C2C] block">C. Technical & Network Logs:</strong>
                Like virtually all web applications delivered over a Content Delivery Network (CDN), our infrastructure provider (Cloudflare) automatically processes standard network edge telemetry. This includes client IP address, device User-Agent header, requested URL paths, and HTTP response codes. This technical data is processed strictly for security, DDoS defense, bot verification, and edge caching.
              </div>
            </div>
          </div>

          {/* Section 03: Public Uploads */}
          <div>
            <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#2563EB] block mb-1">
              03 / REPOSITORY UPLOADS
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-[#081C2C] mb-3">
              3. Public Question-Paper Uploads
            </h2>
            <p className="mb-4">
              All approved question papers submitted to MPC Questions are published to the public academic repository and are accessible to anyone on the Internet without authentication.
            </p>
            <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-4 text-sm text-amber-900 mb-4">
              <strong className="block font-semibold mb-1">Notice for Student Contributors:</strong>
              Before uploading examination papers, please ensure your scans do not contain handwritten personal information, such as roll numbers, phone numbers, email addresses, or private personal notes. If you notice any personal data accidentally published, please contact us immediately for prompt redaction.
            </div>
            <p>
              Contributor names, if provided, are displayed alongside the paper in the viewer to recognize community contribution. If you ever wish to remove your name attribution, you may request anonymity at any time.
            </p>
          </div>

          {/* Section 04: Cookies & Google Advertising */}
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-6 sm:p-8 shadow-paper">
            <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#2563EB] block mb-1">
              04 / COOKIES & ADVERTISING
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-[#081C2C] mb-3">
              4. Cookies, Similar Technologies & Google Advertising
            </h2>
            <p className="mb-4">
              Cookies are small text files stored on your browser. We utilize cookies and browser storage for the following purposes:
            </p>

            <div className="space-y-4 text-sm mb-6">
              <div className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-4">
                <div className="flex items-center gap-2 text-[#081C2C] font-bold mb-1">
                  <Shield className="h-4 w-4 text-[#2563EB]" />
                  <span>Essential / Strictly Necessary Cookies</span>
                </div>
                <p className="text-[#4B5563]">
                  Essential for website operation, security, Cloudflare Turnstile anti-bot verification, session caching, and preserving your selected cookie choices in <code className="font-mono text-xs bg-white px-1.5 py-0.5 rounded border border-[#E5E7EB]">localStorage</code>. These cookies cannot be switched off.
                </p>
              </div>

              <div className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-4">
                <div className="flex items-center gap-2 text-[#081C2C] font-bold mb-1">
                  <Sliders className="h-4 w-4 text-[#2563EB]" />
                  <span>Analytics & Performance Cookies</span>
                </div>
                <p className="text-[#4B5563]">
                  Optional Google Analytics (consent-gated via Google Consent Mode v2 with IP anonymization) used solely to understand aggregate student traffic across departments and semesters during exam seasons. Disabled by default until you explicitly opt in.
                </p>
              </div>

              <div className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-4">
                <div className="flex items-center gap-2 text-[#081C2C] font-bold mb-1">
                  <Cookie className="h-4 w-4 text-[#2563EB]" />
                  <span>Google AdSense & Third-Party Advertising Cookies</span>
                </div>
                <p className="text-[#4B5563] mb-3">
                  To keep MPC Questions 100% free for all students while covering server hosting, image storage (Cloudflare R2), and domain registration costs, we may display third-party advertisements served by Google AdSense (and DoubleClick partners) when advertising cookies are consented.
                </p>
                <div className="space-y-2 text-xs text-[#4B5563] pl-2 border-l-2 border-[#2563EB]">
                  <p>
                    • <strong>Third-Party Cookie Usage:</strong> Third-party vendors, including Google, use cookies to serve ads based on a user's prior visits to this website or other websites on the internet.
                  </p>
                  <p>
                    • <strong>Advertising Cookies:</strong> Google's use of advertising cookies enables it and its partners to serve ads to users based on their visit to MPC Questions and/or other sites on the Internet.
                  </p>
                  <p>
                    • <strong>Personalized Ad Opt-Out:</strong> Users may opt out of personalized advertising by visiting{" "}
                    <a
                      href="https://adssettings.google.com/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#2563EB] hover:text-[#1D4ED8] font-semibold inline-flex items-center gap-0.5 transition-colors"
                    >
                      Google Ads Settings <ExternalLink className="h-3 w-3 inline" />
                    </a>
                    . Alternatively, you can opt out of third-party vendor cookies for personalized advertising by visiting{" "}
                    <a
                      href="https://www.aboutads.info/choices/"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#2563EB] hover:text-[#1D4ED8] font-semibold inline-flex items-center gap-0.5 transition-colors"
                    >
                      aboutads.info choices <ExternalLink className="h-3 w-3 inline" />
                    </a>
                    .
                  </p>
                  <p>
                    • <strong>Google Partner Site Policy:</strong> To learn how Google uses data when you use partner websites or apps, please review Google’s policy at:{" "}
                    <a
                      href="https://policies.google.com/technologies/partner-sites"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#2563EB] hover:text-[#1D4ED8] font-semibold inline-flex items-center gap-0.5 transition-colors"
                    >
                      policies.google.com/technologies/partner-sites <ExternalLink className="h-3 w-3 inline" />
                    </a>
                    .
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={openCookiePreferences}
                className="inline-flex items-center gap-2 rounded-xl bg-[#081C2C] px-4 py-2 font-mono text-xs font-bold text-white hover:bg-[#2563EB] transition-colors cursor-pointer"
              >
                <Sliders className="h-3.5 w-3.5" />
                <span>MANAGE COOKIE PREFERENCES</span>
              </button>
            </div>
          </div>

          {/* Section 05: Third-Party Infrastructure */}
          <div>
            <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#2563EB] block mb-1">
              05 / INFRASTRUCTURE
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-[#081C2C] mb-3">
              5. Third-Party Services We Utilize
            </h2>
            <p className="mb-4">
              To deliver high-speed image rendering and resilient uptime, MPC Questions integrates with trusted cloud infrastructure providers:
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
              <div className="rounded-xl border border-[#D9DEE5] p-4 bg-white">
                <strong className="text-[#081C2C] block font-semibold mb-1">Cloudflare (CDN, R2 & Turnstile)</strong>
                <p className="text-xs text-[#667085]">
                  Provides edge caching, SSL/TLS certificates, Cloudflare R2 object storage for compressed WebP scans, and Turnstile bot verification to defend against automated upload spam.
                </p>
              </div>
              <div className="rounded-xl border border-[#D9DEE5] p-4 bg-white">
                <strong className="text-[#081C2C] block font-semibold mb-1">Supabase (PostgreSQL Database)</strong>
                <p className="text-xs text-[#667085]">
                  Provides secure, managed database storage for academic paper metadata (courses, semesters, subjects, paper tags) and contact form messages.
                </p>
              </div>
            </div>
          </div>

          {/* Section 06: How Information Is Used */}
          <div>
            <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#2563EB] block mb-1">
              06 / DATA USAGE
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-[#081C2C] mb-3">
              6. How We Use Collected Information
            </h2>
            <ul className="list-disc pl-5 space-y-2 text-sm text-[#4B5563]">
              <li><strong>Academic Indexing:</strong> To catalog, index, and organize question papers by academic department, semester, and year.</li>
              <li><strong>User Support & Takedown Requests:</strong> To respond to feedback, fix broken or blurry scans, and process copyright removal inquiries.</li>
              <li><strong>Archive Reliability & Security:</strong> To prevent denial-of-service attempts, detect automated bot uploads, and maintain fast download speeds.</li>
              <li><strong>Zero Sale of Data:</strong> We never sell, trade, rent, or lease your personal information or contact details to third parties or marketing brokers.</li>
            </ul>
          </div>

          {/* Section 07: Data Retention & User Rights */}
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-6 sm:p-8 shadow-paper">
            <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#2563EB] block mb-1">
              07 / USER RIGHTS
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-[#081C2C] mb-3">
              7. Your Rights & Data Retention
            </h2>
            <p className="mb-4">
              As an academic archive, question papers remain publicly available to assist future student cohorts. However, you maintain full control over your personal data:
            </p>
            <div className="space-y-3 text-sm text-[#4B5563]">
              <p>
                • <strong>Attribution Modification:</strong> You may request to anonymize, alter, or remove your contributor name displayed on any uploaded paper.
              </p>
              <p>
                • <strong>Document Removal / Takedown:</strong> If you are the original rights holder or college faculty and wish to have a document removed, please contact us for immediate review.
              </p>
              <p>
                • <strong>Contact Message Retention:</strong> Messages received via the contact form are retained only for as long as necessary to address the matter, after which they are purged.
              </p>
              <p>
                • <strong>DPDP Act 2023 & Consent Withdrawal:</strong> In alignment with India&apos;s Digital Personal Data Protection (DPDP) Act, 2023, you may withdraw Analytics or Advertising cookie consent at any time via <strong>Cookie Settings</strong> in the footer, or request correction/erasure of submitted contact records.
              </p>
            </div>
          </div>

          {/* Section 08: Security */}
          <div>
            <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#2563EB] block mb-1">
              08 / SECURITY
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-[#081C2C] mb-3">
              8. Security & Data Protection
            </h2>
            <p>
              We implement industry-standard protective measures, including HTTPS/TLS encryption across all data in transit, strict image validation pipelines to strip executable scripts, and Cloudflare perimeter protection. While no internet-based service can guarantee absolute security, we take diligent precautions to safeguard platform integrity.
            </p>
          </div>

          {/* Section 09: Contact Details */}
          <div className="border-t border-[#D9DEE5] pt-8">
            <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#2563EB] block mb-1">
              09 / CONTACT
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-[#081C2C] mb-3">
              9. Privacy Inquiries & Contact
            </h2>
            <p className="mb-6">
              If you have any questions regarding this Privacy Policy, your rights, or wish to exercise data preferences, please contact our student administration team:
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/contact?reason=privacy"
                className="inline-flex items-center gap-2 rounded-xl bg-[#081C2C] px-5 py-3 font-mono text-xs font-bold text-white shadow-paper hover:bg-[#2563EB] transition-all"
              >
                <span>CONTACT PRIVACY MODERATORS</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/terms"
                className="inline-flex items-center gap-2 rounded-xl border border-[#D9DEE5] bg-white px-5 py-3 font-mono text-xs font-semibold text-[#081C2C] hover:border-[#081C2C] transition-colors shadow-2xs"
              >
                <FileText className="h-4 w-4 text-[#667085]" />
                <span>VIEW TERMS OF SERVICE</span>
              </Link>
            </div>
          </div>

        </article>
      </Container>
    </Page>
  );
}
