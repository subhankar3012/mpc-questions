import { ArrowLeft, ArrowRight, CheckCircle, Home, ShieldCheck } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { Container, Page } from "@/components/Layout";
import { usePageMeta } from "@/hooks/usePageMeta";

export default function Terms() {
  const navigate = useNavigate();
  usePageMeta(
    "Terms of Service",
    "Terms of Service, educational reference disclaimer, and copyright takedown guidelines for MPC Questions."
  );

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
              <span className="text-[#081C2C] font-bold shrink-0">TERMS OF SERVICE</span>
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
              <span>TERMS & POLICIES</span>
              <span className="text-[#CBD5E1]">|</span>
              <span className="text-[#667085]">USER AGREEMENT</span>
            </div>

            <h1 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#081C2C] leading-tight">
              Terms of Service
            </h1>
            <p className="mt-1.5 sm:mt-3 text-xs sm:text-lg leading-relaxed text-[#4B5563]">
              Rules, contributor responsibilities, educational reference disclaimers, and intellectual property policies governing MPC Questions.
            </p>
            <div className="mt-3 sm:mt-4 flex flex-wrap items-center gap-2.5 sm:gap-4 text-[11px] sm:text-xs font-mono text-[#667085]">
              <span>EFFECTIVE DATE: OCTOBER 2026</span>
              <span>•</span>
              <span>STUDENT REPOSITORY GUIDELINES</span>
            </div>
          </div>
        </Container>
      </section>

      {/* Main Content */}
      <Container className="py-6 sm:py-16">
        <article className="max-w-4xl space-y-8 sm:space-y-12 text-xs sm:text-base leading-relaxed text-[#4B5563]">

          {/* Section 01: About MPC Questions */}
          <div>
            <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#2563EB] block mb-1">
              01 / INTRODUCTION
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-[#081C2C] mb-3">
              1. About MPC Questions
            </h2>
            <p className="mb-4">
              MPC Questions is a volunteer-maintained, digital academic question paper archive built by and for students affiliated with MPC Autonomous College, Baripada, Odisha. By accessing, browsing, downloading from, or contributing materials to this website, you agree to comply with and be bound by these Terms of Service.
            </p>
            <p>
              If you disagree with any portion of these Terms, your sole recourse is to discontinue using the repository.
            </p>
          </div>

          {/* Section 02: Educational Reference & Fair-Use Disclaimer */}
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-6 sm:p-8 shadow-paper">
            <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#2563EB] block mb-1">
              02 / LEGAL DISCLAIMER
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-[#081C2C] mb-3">
              2. Educational Reference & Fair-Use Disclaimer
            </h2>
            <p className="mb-4 text-[#081C2C] font-medium">
              MPC Questions provides past examination papers strictly as a non-profit, educational reference resource to aid students in revision, syllabus familiarity, and academic preparation.
            </p>

            <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-4 text-sm text-[#081C2C] mb-4 space-y-2">
              <p>
                <strong>Important Notice on Fair Use & Copyright:</strong> MPC Questions does not make a blanket determination that every uploaded document qualifies as fair use or any particular copyright exception.
              </p>
              <p className="text-xs text-[#4B5563]">
                Copyright ownership in examination questions, layout, and institutional marks belongs to the respective colleges, universities, autonomous academic boards, professors, or original rights holders. The repository acts as an indexing and archiving medium for public academic study.
              </p>
            </div>

            <p className="text-sm text-[#4B5563]">
              Users agree to utilize all materials solely for personal, non-commercial educational study, examination research, and historical academic reference.
            </p>
          </div>

          {/* Section 03: Using the Archive */}
          <div>
            <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#2563EB] block mb-1">
              03 / ACCESS
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-[#081C2C] mb-3">
              3. Using the Archive
            </h2>
            <p className="mb-4">
              Access to view, search, and download question papers is open to all students free of charge. No student is required to create an account, purchase a subscription, or pay any fee to access question papers.
            </p>
            <p>
              You agree not to misuse access, attempt unauthorized entry into administrative controls, bypass rate limiting, or disrupt service availability for fellow students.
            </p>
          </div>

          {/* Section 04: Upload Guidelines & Contributor Responsibilities */}
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-6 sm:p-8 shadow-paper">
            <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#2563EB] block mb-1">
              04 / CONTRIBUTIONS
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-[#081C2C] mb-3">
              4. Question-Paper Uploads & Contributor Responsibility
            </h2>
            <p className="mb-4">
              When you submit question papers to MPC Questions through our upload interface, you affirm and agree to the following standards:
            </p>
            <div className="space-y-3 text-sm text-[#4B5563]">
              <div className="flex items-start gap-2.5">
                <CheckCircle className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
                <span><strong>Concluded Past Examinations Only:</strong> Uploaded papers must be from academic exams that have concluded in full. Uploading ongoing, active, or upcoming examination questions is strictly prohibited.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <CheckCircle className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
                <span><strong>No Confidential or Embargoed Material:</strong> You must not upload internal faculty memos, confidential test bank drafts, or materials with explicit non-disclosure restrictions.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <CheckCircle className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
                <span><strong>Sanitization of Personal Information:</strong> Contributors must review scans to verify that handwritten personal student info (roll numbers, phone numbers, personal notes, student names) is omitted or redacted.</span>
              </div>
              <div className="flex items-start gap-2.5">
                <CheckCircle className="h-4 w-4 text-emerald-600 mt-0.5 shrink-0" />
                <span><strong>Accurate Metadata:</strong> You agree to provide accurate academic categorization (course, semester, subject, exam year) to maintain repository quality.</span>
              </div>
            </div>
          </div>

          {/* Section 05: Content Accuracy */}
          <div>
            <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#2563EB] block mb-1">
              05 / ACCURACY
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-[#081C2C] mb-3">
              5. Content Accuracy & Disclaimers
            </h2>
            <p className="mb-4">
              Documents on MPC Questions are submitted by student peers and processed on a best-effort basis. While our moderation pipeline validates document readability and categorization, MPC Questions makes no guarantee that:
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-sm text-[#4B5563] mb-4">
              <li>Every question paper is complete or free of missing pages or typographic imperfections.</li>
              <li>A paper reflects the current, active syllabus or examination pattern of any college or university.</li>
              <li>The materials carry official sanction, approval, or endorsement from college administrators or university authorities.</li>
            </ul>
            <p className="text-sm">
              Students must always verify current syllabus guidelines and official exam notifications through their college department and university administration.
            </p>
          </div>

          {/* Section 06: Copyright & Ownership */}
          <div>
            <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#2563EB] block mb-1">
              06 / INTELLECTUAL PROPERTY
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-[#081C2C] mb-3">
              6. Copyright and Ownership
            </h2>
            <p className="mb-4">
              MPC Questions claims no copyright ownership over the contents of uploaded past question papers. All intellectual property rights in examination questions remain with the respective institutions, examination bodies, or original creators.
            </p>
            <p>
              The MPC Questions website interface, branding, curated taxonomy, software source code, and metadata structure are protected under relevant intellectual property laws.
            </p>
          </div>

          {/* Section 07: Takedown and Removal Procedure */}
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-6 sm:p-8 shadow-paper">
            <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#2563EB] block mb-1">
              07 / TAKEDOWN POLICY
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-[#081C2C] mb-3">
              7. Copyright Takedown & Removal Procedure
            </h2>
            <p className="mb-4">
              We respect the intellectual property rights of institutions, educators, and authors. If you are an authorized representative of an academic institution, university department, or copyright holder and believe that a document hosted in our archive infringes your rights or should be unlisted, please notify us immediately.
            </p>

            <div className="rounded-xl border border-[#E5E7EB] bg-[#F9FAFB] p-4 text-sm mb-4">
              <strong className="text-[#081C2C] block font-semibold mb-2">How to Request Removal:</strong>
              <p className="text-xs text-[#4B5563] mb-3">
                Send a notice to our student moderation team via our Contact & Feedback page selecting the category <strong>"Request Paper Removal / Copyright Takedown"</strong>. Please include:
              </p>
              <ul className="list-disc pl-5 space-y-1 text-xs text-[#4B5563]">
                <li>Direct URL of the question paper or paper identifier.</li>
                <li>Institution name, course, and department.</li>
                <li>Your relationship to the material or statement of authority.</li>
                <li>Reason for the requested removal or correction.</li>
              </ul>
            </div>

            <p className="text-xs text-[#667085]">
              Upon receiving a verified request, our moderation team will review and unlist or delete the identified material promptly.
            </p>
          </div>

          {/* Section 08: Prohibited Use */}
          <div>
            <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#2563EB] block mb-1">
              08 / ACCEPTABLE USE
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-[#081C2C] mb-3">
              8. Prohibited Conduct
            </h2>
            <p className="mb-3">You agree not to engage in any of the following activities:</p>
            <ul className="list-disc pl-5 space-y-2 text-sm text-[#4B5563]">
              <li>Commercial exploitation, sale, or sublicensing of downloaded papers or metadata.</li>
              <li>Automated scraping or aggressive crawling that degrades performance for actual student visitors.</li>
              <li>Uploading malicious files, viruses, executable scripts, or disguised malware.</li>
              <li>Uploading non-academic, defamatory, discriminatory, or harassing content.</li>
              <li>Attempting to bypass security safeguards, Cloudflare Turnstile bot challenges, or access restricted administrative routes.</li>
            </ul>
          </div>

          {/* Section 09: Limitation of Liability */}
          <div>
            <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#2563EB] block mb-1">
              09 / LIABILITY
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-[#081C2C] mb-3">
              9. Disclaimer of Warranties & Limitation of Liability
            </h2>
            <p className="mb-4 text-sm">
              The repository is provided on an "as-is" and "as-available" basis without warranties of any kind, whether express or implied. MPC Questions and its student maintainers disclaim any liability for:
            </p>
            <ul className="list-disc pl-5 space-y-1.5 text-sm text-[#4B5563] mb-4">
              <li>Academic outcomes, exam performance, or grading consequences resulting from reliance on the archive.</li>
              <li>Temporary site downtime, slow loading speeds, or loss of access.</li>
              <li>Errors, inaccuracies, or incomplete scans submitted by third-party contributors.</li>
            </ul>
            <p className="text-sm">
              To the fullest extent permitted by applicable law in Odisha, India, our liability shall be limited to zero.
            </p>
          </div>

          {/* Section 10: Contact & Updates */}
          <div className="border-t border-[#D9DEE5] pt-8">
            <span className="font-mono text-xs font-bold uppercase tracking-wider text-[#2563EB] block mb-1">
              10 / CONTACT
            </span>
            <h2 className="text-2xl font-bold tracking-tight text-[#081C2C] mb-3">
              10. Inquiries and Changes to Terms
            </h2>
            <p className="mb-6">
              We reserve the right to revise these Terms of Service as repository operations evolve. For questions regarding these terms, please contact our team:
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Link
                to="/contact"
                className="inline-flex items-center gap-2 rounded-xl bg-[#081C2C] px-5 py-3 font-mono text-xs font-bold text-white shadow-paper hover:bg-[#2563EB] transition-all"
              >
                <span>CONTACT MODERATION TEAM</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/privacy"
                className="inline-flex items-center gap-2 rounded-xl border border-[#D9DEE5] bg-white px-5 py-3 font-mono text-xs font-semibold text-[#081C2C] hover:border-[#081C2C] transition-colors shadow-2xs"
              >
                <ShieldCheck className="h-4 w-4 text-[#667085]" />
                <span>READ PRIVACY POLICY</span>
              </Link>
            </div>
          </div>

        </article>
      </Container>
    </Page>
  );
}
