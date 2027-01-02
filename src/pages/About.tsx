import { ArrowLeft, ArrowRight, BookOpen, FileUp, Home } from "lucide-react";
import { Link, useNavigate } from "react-router-dom";
import { Container, Page } from "@/components/Layout";
import { usePageMeta } from "@/hooks/usePageMeta";

export default function About() {
  const navigate = useNavigate();
  usePageMeta("About MPC Questions | MPC Autonomous College Archive", "A student-focused digital question-paper archive for MPC Autonomous College, Baripada.");

  return (
    <Page>
      {/* Editorial Header */}
      <section className="border-b border-[#D9DEE5] bg-[#F7F7F4] py-6 sm:py-12 bg-archive-grid">
        <Container className="max-w-7xl">
          {/* Breadcrumb Navigation & Back to Home - Spans full width of container */}
          <div className="flex items-center justify-between gap-3 sm:gap-4 mb-4 sm:mb-6">
            <nav className="flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-mono font-semibold text-[#667085] overflow-x-auto no-scrollbar" aria-label="Breadcrumb">
              <Link to="/" className="inline-flex items-center gap-1 hover:text-[#2563EB] transition-colors shrink-0">
                <Home className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                <span>HOME</span>
              </Link>
              <span>/</span>
              <span className="text-[#081C2C] font-bold shrink-0">ABOUT THE REPOSITORY</span>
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
              <span>ARCHIVE MISSION / 18</span>
              <span className="text-[#CBD5E1]">|</span>
              <span className="text-[#667085]">ABOUT THE REPOSITORY</span>
            </div>

            <h1 className="font-serif text-2xl sm:text-4xl lg:text-5xl font-semibold tracking-tight text-[#081C2C] leading-tight">
              About MPC Questions
            </h1>
            <p className="mt-1.5 sm:mt-3 text-xs sm:text-lg leading-relaxed text-[#4B5563]">
              Students maintain MPC Questions independently. Students contribute scans and exam details. Approval makes a scan public. A separate check against the scan is required for a verified transcription. The archive serves students of M.P.C. (Autonomous) College, Takhatpur, Baripada, Mayurbhanj, Odisha - 757003.
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-2 font-mono text-[11px] text-[#4B5563]">
              <span className="rounded-md border border-[#D9DEE5] bg-white px-2.5 py-1">Est. 10 July 1948</span>
              <span className="rounded-md border border-[#D9DEE5] bg-white px-2.5 py-1">UGC Autonomous (Sept. 1999)</span>
              <span className="rounded-md border border-[#D9DEE5] bg-white px-2.5 py-1">68 Sanctioned Programmes</span>
              <span className="rounded-md border border-[#D9DEE5] bg-white px-2.5 py-1">1,15,000+ Library Books</span>
            </div>
          </div>
        </Container>
      </section>

      {/* Structured Editorial Content */}
      <Container className="py-6 sm:py-16">
        <article className="max-w-4xl space-y-8 sm:space-y-12 text-xs sm:text-base leading-relaxed text-[#4B5563]">
          {/* Section 18: The Problem */}
          <div>
            <span className="font-mono text-[11px] sm:text-xs font-bold uppercase tracking-wider text-[#2563EB] block mb-1">
              01 / CONTEXT
            </span>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#081C2C] mb-2 sm:mb-3">
              The Problem
            </h2>
            <p className="mb-3 sm:mb-4">
              Every semester before mid-term and end-term examinations, thousands of students scramble to find previous-year question papers. In most cases, preparation materials are scattered across chaotic WhatsApp groups, inactive Telegram channels, broken Google Drive links, and photocopy binders passed around college corridors.
            </p>
            <p>
              Papers are frequently mislabeled, corrupted, missing pages, or lost completely once a senior batch graduates. Students end up wasting valuable study time hunting for papers instead of analyzing them.
            </p>
          </div>

          {/* Section 18: The Goal */}
          <div className="rounded-xl sm:rounded-2xl border border-[#D9DEE5] bg-white p-4 sm:p-8 shadow-paper">
            <span className="font-mono text-[11px] sm:text-xs font-bold uppercase tracking-wider text-[#2563EB] block mb-1">
              02 / PRINCIPLE
            </span>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#081C2C] mb-2 sm:mb-3">
              The Goal: One Organized Place
            </h2>
            <p className="text-[#081C2C] font-semibold text-sm sm:text-lg mb-2 sm:mb-3">
              MPC Questions was established with a singular, information-first mission: help any student find the exact question paper they need within seconds.
            </p>
            <p className="text-[#4B5563]">
              Free open access, no mandatory account logins, no paywalls, and no corporate clutter. Just a clean, accessible catalog organized systematically by Course, Semester, Subject, and Academic Year.
            </p>
          </div>

          {/* How It Works */}
          <div>
            <span className="font-mono text-[11px] sm:text-xs font-bold uppercase tracking-wider text-[#2563EB] block mb-1">
              03 / COMMUNITY
            </span>
            <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#081C2C] mb-2 sm:mb-3">
              Community Contributions & Standards
            </h2>
            <p className="mb-3 sm:mb-4">
              The repository grows through student contributions. Whenever a student has access to an examination paper that isn't yet catalogued, they can photograph or scan it and upload it directly.
            </p>
            <p>
              Submissions are automatically processed, converted into optimized web-ready pages, and catalogued in the public Question Bank so fellow students can access them immediately.
            </p>
          </div>

          {/* Section 04: Institutional Non-Affiliation & Takedown */}
          <div className="rounded-xl sm:rounded-2xl border border-[#D9DEE5] bg-[#F7F7F4] p-4 sm:p-6">
            <span className="font-mono text-[11px] sm:text-xs font-bold uppercase tracking-wider text-[#2563EB] block mb-1">
              04 / DISCLAIMER
            </span>
            <h2 className="text-lg sm:text-xl font-bold tracking-tight text-[#081C2C] mb-2">
              Independent Student Initiative
            </h2>
            <p className="text-xs sm:text-sm text-[#4B5563] leading-relaxed">
              MPC Questions (<span className="font-mono text-[#081C2C]">mpcquestions.com</span>) is an independent, student-built academic resource and is not an official administrative portal of Maharaja Purna Chandra (Autonomous) College, Takhatpur, Baripada. All archived question papers and syllabi are provided strictly for non-commercial educational reference. Faculty or institutional representatives requesting corrections or takedowns may reach us anytime via the{" "}
              <Link to="/contact" className="font-semibold text-[#2563EB] hover:underline">
                Contact &amp; Takedown page
              </Link>
              .
            </p>
          </div>

          {/* Action CTAs */}
          <div className="flex flex-wrap items-center gap-2.5 sm:gap-3.5 border-t border-[#D9DEE5] pt-6 sm:pt-8">
            <Link
              to="/questions"
              className="group inline-flex items-center gap-2 rounded-xl bg-[#081C2C] px-4 py-2.5 sm:px-5 sm:py-3 font-mono text-xs font-bold text-white shadow-paper hover:bg-[#2563EB] transition-all min-h-[38px]"
            >
              <span>EXPLORE QUESTION BANK</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>

            <Link
              to="/upload"
              className="inline-flex items-center gap-2 rounded-xl border border-[#D9DEE5] bg-white px-4 py-2.5 sm:px-5 sm:py-3 font-mono text-xs font-semibold text-[#081C2C] hover:border-[#081C2C] transition-colors shadow-2xs min-h-[38px]"
            >
              <FileUp className="h-4 w-4 text-[#667085]" />
              <span>CONTRIBUTE A PAPER</span>
            </Link>
          </div>
        </article>
      </Container>
    </Page>
  );
}
