import { ArrowRight, BookOpen, FileUp } from "lucide-react";
import { Link } from "react-router-dom";
import { BrandLogo } from "@/components/BrandLogo";
import { Container, Page } from "@/components/Layout";
import { PaperStackVisual } from "@/components/PaperStackVisual";
import { StepFinder } from "@/components/StepFinder";
import { UploadWorkflowVisual } from "@/components/UploadWorkflowVisual";
import { PaperRowSkeleton } from "@/components/States";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useQuery } from "@/hooks/useQuery";
import { paperUrl } from "@/lib/format";
import {
  getArchiveStats,
  getProgrammeGroups,
  getRecentQuestions,
} from "@/services/api";

export default function Home() {
  usePageMeta("", "Digital question paper repository for MPC Autonomous College, Baripada.");

  // Database-driven archive stats, programme groups, and recent additions
  const statsQuery = useQuery(getArchiveStats);
  const groupsQuery = useQuery(getProgrammeGroups);
  const recentQuery = useQuery(() => getRecentQuestions(6));

  const stats = statsQuery.data ?? {
    totalPapers: 0,
    totalCourses: 0,
    years: [],
    earliestYear: null,
    latestYear: null,
    yearRange: "",
    examTypes: [],
    totalSessions: 0,
    examSessionsSummary: "Regular & Back Examination",
  };

  const categories = groupsQuery.data ?? [];
  const archiveYears = stats.years;

  return (
    <Page>
      {/* 5 & 6. HERO SECTION: Split Editorial Composition */}
      <section className="relative overflow-hidden border-b border-[#D9DEE5] bg-[#F7F7F4] py-12 sm:py-16 lg:py-20 bg-archive-grid">
        <Container className="max-w-7xl">
          <div className="grid grid-cols-1 items-center gap-12 lg:grid-cols-12">
            {/* LEFT: Editorial Heading & Context */}
            <div className="lg:col-span-7">
              {/* Official Academic Eyebrow */}
              <div className="inline-flex items-center gap-2.5 rounded-xl border border-[#D9DEE5] bg-white px-3.5 py-1.5 font-mono text-xs font-bold text-[#081C2C] shadow-2xs mb-5">
                <BrandLogo variant="symbol" className="h-5 w-5 object-contain" />
                <span>MPC QUESTIONS</span>
                <span className="text-[#CBD5E1]">|</span>
                <span className="text-[#2563EB]">OFFICIAL ARCHIVE</span>
              </div>

              {/* Large Impact Heading */}
              <h1 className="text-4xl font-extrabold tracking-tight text-[#081C2C] sm:text-5xl lg:text-6xl sm:leading-[1.12]">
                Previous Year <br />
                Questions, <br />
                <span className="text-[#2563EB]">Sorted.</span>
              </h1>

              {/* Supporting Editorial Text */}
              <p className="mt-5 max-w-xl text-base text-[#4B5563] sm:text-lg leading-relaxed">
                Find and download authentic question papers from MPC Autonomous College
                by course, semester, subject and academic year. An open archive built for students.
              </p>

              {/* Hero Action Buttons */}
              <div className="mt-8 flex flex-wrap items-center gap-3.5">
                <Link
                  to="/questions"
                  className="group inline-flex items-center gap-2.5 rounded-xl bg-[#081C2C] px-6 py-3.5 text-sm font-bold text-white shadow-paper hover:bg-[#2563EB] transition-all duration-200"
                >
                  <span>Explore Question Bank</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </Link>

                <Link
                  to="/courses"
                  className="inline-flex items-center gap-2 rounded-xl border border-[#D9DEE5] bg-white px-5 py-3.5 text-sm font-semibold text-[#081C2C] hover:bg-[#F1F3F5] transition-colors shadow-2xs"
                >
                  <BookOpen className="h-4 w-4 text-[#667085]" />
                  <span>Browse Courses</span>
                </Link>
              </div>

              {/* Subtle micro-details */}
              <div className="mt-10 flex items-center gap-6 border-t border-[#D9DEE5] pt-4 font-mono text-[11px] text-[#667085]">
                <span>COLLEGE EST. 1948</span>
                <span>•</span>
                <span>AUTONOMOUS CURRICULUM</span>
                <span>•</span>
                <span>FREE & OPEN ACCESS</span>
              </div>
            </div>

            {/* RIGHT: Authentic Paper Stack Visual Representation with live database stats */}
            <div className="lg:col-span-5">
              <PaperStackVisual
                paperCount={stats.totalPapers}
                yearRange={stats.yearRange}
              />
            </div>
          </div>
        </Container>
      </section>

      {/* 7. THE MAIN FINDER: Dark Navy Section */}
      <section className="relative -mt-6 sm:-mt-8 z-20">
        <Container className="max-w-7xl">
          <StepFinder />
        </Container>
      </section>

      {/* 8. CATEGORY: UG / PG / SFC / PRE-PHD (Large Editorial Cards - Database Driven) */}
      <section className="py-16 sm:py-20">
        <Container className="max-w-7xl">
          <div className="mb-10 flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#D9DEE5] pb-6">
            <div>
              <div className="font-mono text-xs font-bold uppercase tracking-wider text-[#2563EB] mb-1">
                Programme Directory
              </div>
              <h2 className="text-3xl font-extrabold tracking-tight text-[#081C2C]">
                Explore the Archive
              </h2>
              <p className="mt-1 text-sm text-[#667085]">
                Browse question papers categorized by university academic streams.
              </p>
            </div>

            <Link
              to="/courses"
              className="group inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#2563EB] hover:text-[#1D4ED8]"
            >
              <span>
                View All {stats.totalCourses > 0 ? `${stats.totalCourses} ` : ""}Programmes
              </span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>

          {/* Four Large Editorial Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {categories.map((cat) => (
              <Link
                key={cat.num}
                to={cat.path}
                className="group relative flex flex-col justify-between rounded-2xl border border-[#D9DEE5] bg-white p-6 sm:p-7 shadow-paper transition-all duration-200 hover:-translate-y-1 hover:border-[#2563EB] hover:shadow-paper-elevated"
              >
                <div>
                  {/* Top-left bold numbering & thin blue accent line */}
                  <div className="flex items-center justify-between mb-4">
                    <span className="font-mono text-2xl font-black tracking-tighter text-[#081C2C] group-hover:text-[#2563EB] transition-colors">
                      {cat.num}
                    </span>
                    <span className="h-[2px] w-8 bg-[#2563EB] transition-all group-hover:w-12" />
                  </div>

                  <h3 className="text-xl font-extrabold tracking-tight text-[#081C2C] group-hover:text-[#2563EB] transition-colors">
                    {cat.title}
                  </h3>

                  <p className="mt-2 text-xs font-medium text-[#667085] leading-relaxed">
                    {cat.list}
                  </p>
                </div>

                <div className="mt-8 flex items-center justify-between border-t border-[#D9DEE5]/80 pt-4 text-xs font-bold text-[#2563EB]">
                  <span>{cat.tag}</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1.5" />
                </div>
              </Link>
            ))}
          </div>
        </Container>
      </section>

      {/* 12. STATISTICS: Full-width Navy Banner (100% Database-Driven) */}
      <section className="bg-[#081C2C] py-12 text-white border-y border-[#0E2A42] bg-archive-grid-dark">
        <Container className="max-w-7xl">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-6 sm:gap-8 divide-y sm:divide-y-0 sm:divide-x divide-white/10">
            <div className="pt-4 sm:pt-0 sm:px-6 first:pl-0">
              <span className="font-mono text-[10px] uppercase tracking-widest text-[#3B82F6] block mb-1">
                REPOSITORY SIZE
              </span>
              <p className="font-mono text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight">
                {statsQuery.loading ? (
                  <span className="opacity-40 animate-pulse">...</span>
                ) : (
                  stats.totalPapers
                )}
              </p>
              <p className="mt-1 text-xs text-[#98A2B3]">Question Papers Catalogued</p>
            </div>

            <div className="pt-4 sm:pt-0 sm:px-6">
              <span className="font-mono text-[10px] uppercase tracking-widest text-[#3B82F6] block mb-1">
                ACADEMIC PROGRAMMES
              </span>
              <p className="font-mono text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight">
                {statsQuery.loading ? (
                  <span className="opacity-40 animate-pulse">...</span>
                ) : (
                  stats.totalCourses
                )}
              </p>
              <p className="mt-1 text-xs text-[#98A2B3]">Undergraduate & Master Tracks</p>
            </div>

            <div className="pt-4 sm:pt-0 sm:px-6">
              <span className="font-mono text-[10px] uppercase tracking-widest text-[#3B82F6] block mb-1">
                EXAM SESSIONS
              </span>
              <p className="font-mono text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight">
                {statsQuery.loading ? (
                  <span className="opacity-40 animate-pulse">...</span>
                ) : stats.totalSessions > 0 ? (
                  `${stats.totalSessions < 10 ? `0${stats.totalSessions}` : stats.totalSessions}+`
                ) : (
                  "0"
                )}
              </p>
              <p className="mt-1 text-xs text-[#98A2B3]">
                {stats.examSessionsSummary}
              </p>
            </div>

            <div className="pt-4 sm:pt-0 sm:px-6">
              <span className="font-mono text-[10px] uppercase tracking-widest text-[#3B82F6] block mb-1">
                STATUS
              </span>
              <p className="font-mono text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#3B82F6]">
                100%
              </p>
              <p className="mt-1 text-xs text-[#98A2B3]">Free & Open For MPC Students</p>
            </div>
          </div>
        </Container>
      </section>

      {/* 10. RECENT PAPERS: Editorial Document Archive Section (Live Database) */}
      <section className="py-16 sm:py-20">
        <Container className="max-w-7xl">
          <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-[#D9DEE5] pb-5">
            <div>
              <div className="font-mono text-xs font-bold uppercase tracking-wider text-[#2563EB] mb-1">
                Latest Additions
              </div>
              <h2 className="text-3xl font-extrabold tracking-tight text-[#081C2C]">
                Recently Added
              </h2>
              <p className="mt-1 text-sm text-[#667085]">
                Fresh papers catalogued from recent semester examinations.
              </p>
            </div>

            <Link
              to="/questions"
              className="group inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#2563EB] hover:text-[#1D4ED8]"
            >
              <span>View All Archive Papers</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>

          {/* Section 10 Editorial Rows */}
          {recentQuery.loading ? (
            <div className="space-y-3">
              <PaperRowSkeleton count={4} />
            </div>
          ) : (recentQuery.data ?? []).length === 0 ? (
            <div className="rounded-2xl border border-[#D9DEE5] bg-white p-8 text-center text-xs text-[#667085]">
              No question papers catalogued yet. Be the first to upload!
            </div>
          ) : (
            <div className="rounded-2xl border border-[#D9DEE5] bg-white divide-y divide-[#D9DEE5] shadow-paper overflow-hidden">
              {(recentQuery.data ?? []).map((paper) => (
                <Link
                  key={paper.id}
                  to={paperUrl(paper)}
                  className="group relative flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:px-7 sm:py-5 transition-colors hover:bg-[#F7F7F4]"
                >
                  {/* Expandable blue accent line on hover */}
                  <span className="absolute left-0 top-0 bottom-0 w-1 bg-[#2563EB] scale-y-0 group-hover:scale-y-100 transition-transform duration-150 origin-top" />

                  <div className="flex items-start sm:items-center gap-4 sm:gap-6 min-w-0">
                    {/* Year & Exam Badge */}
                    <div className="shrink-0 text-left sm:text-center w-16">
                      <span className="font-mono text-base font-extrabold text-[#081C2C] group-hover:text-[#2563EB] transition-colors block">
                        {paper.year}
                      </span>
                      <span className="font-mono text-[10px] uppercase tracking-wider text-[#667085] block">
                        {paper.examType.replace(" Examination", "")}
                      </span>
                    </div>

                    <div className="min-w-0">
                      <h3 className="text-base sm:text-lg font-bold tracking-tight text-[#081C2C] group-hover:text-[#2563EB] transition-colors truncate">
                        {paper.paperName || paper.subject}
                      </h3>
                      <p className="mt-0.5 text-xs font-mono text-[#667085]">
                        {paper.course} · Semester {paper.semester || 1} · {paper.year} · {paper.examType}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 text-xs font-bold text-[#2563EB] shrink-0 sm:pl-4">
                    <span>VIEW PAPER</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </Container>
      </section>

      {/* 11. YEAR ARCHIVE: Browse by Year (Derived from Database) */}
      {archiveYears.length > 0 && (
        <section className="py-12 border-t border-[#D9DEE5] bg-[#F7F7F4]">
          <Container className="max-w-7xl">
            <div className="mb-6 flex items-center justify-between">
              <div>
                <div className="font-mono text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                  Chronological Index
                </div>
                <h2 className="text-2xl font-extrabold tracking-tight text-[#081C2C]">
                  Browse by Year
                </h2>
              </div>
            </div>

            <div className="space-y-2">
              {archiveYears.map((yr) => (
                <Link
                  key={yr}
                  to={`/questions?year=${yr}`}
                  className="group flex items-center justify-between rounded-xl border border-transparent p-3 sm:px-5 transition-all duration-150 hover:border-[#D9DEE5] hover:bg-white shadow-2xs"
                >
                  <span className="font-mono text-2xl sm:text-3xl font-black tracking-tight text-[#081C2C] group-hover:text-[#2563EB] transition-colors w-24">
                    {yr}
                  </span>

                  <div className="flex-1 mx-4 sm:mx-8 border-b border-dashed border-[#D9DEE5] group-hover:border-[#2563EB]/40 transition-colors" />

                  <div className="flex items-center gap-2 font-mono text-xs font-bold text-[#667085] group-hover:text-[#2563EB]">
                    <span className="hidden sm:inline">VIEW ARCHIVE</span>
                    <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                  </div>
                </Link>
              ))}
            </div>
          </Container>
        </section>
      )}

      {/* 13. UPLOAD CTA: Section with visual paper workflow */}
      <section className="py-16 sm:py-20 border-t border-[#D9DEE5] bg-white">
        <Container className="max-w-7xl">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 sm:gap-12 items-center rounded-3xl border border-[#D9DEE5] bg-[#F7F7F4] p-8 sm:p-12 shadow-paper">
            {/* Left Description */}
            <div className="lg:col-span-7 space-y-6">
              <div>
                <div className="inline-flex items-center gap-2 rounded-full border border-blue-200 bg-blue-50 px-3 py-1 text-xs font-mono font-bold text-[#2563EB] uppercase tracking-wider mb-3">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#2563EB]"></span>
                  Student Contribution Workflow
                </div>
                <h2 className="text-3xl sm:text-4xl lg:text-[40px] font-extrabold tracking-tight text-[#081C2C] leading-tight">
                  Missing a question paper?
                </h2>
                <p className="mt-3 text-base text-[#4B5563] leading-relaxed max-w-xl">
                  Help your batchmates and juniors by adding it to the MPC archive. Anyone can contribute in under 60 seconds — no sign-up or student account required.
                </p>
              </div>

              {/* 3 Key Trust Pillars */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
                <div className="rounded-xl border border-[#D9DEE5] bg-white p-3.5 shadow-2xs">
                  <div className="flex items-center gap-2 text-xs font-mono font-bold text-[#081C2C]">
                    <span className="grid h-5 w-5 place-items-center rounded bg-blue-50 text-[#2563EB] text-[11px]">✓</span>
                    <span>No Login</span>
                  </div>
                  <p className="mt-1 text-[11px] text-[#667085] leading-snug">
                    Zero friction. Upload directly from your phone.
                  </p>
                </div>

                <div className="rounded-xl border border-[#D9DEE5] bg-white p-3.5 shadow-2xs">
                  <div className="flex items-center gap-2 text-xs font-mono font-bold text-[#081C2C]">
                    <span className="grid h-5 w-5 place-items-center rounded bg-amber-50 text-amber-700 text-[11px]">✓</span>
                    <span>Fast WebP</span>
                  </div>
                  <p className="mt-1 text-[11px] text-[#667085] leading-snug">
                    Auto-optimized to load quick on mobile data.
                  </p>
                </div>

                <div className="rounded-xl border border-[#D9DEE5] bg-white p-3.5 shadow-2xs">
                  <div className="flex items-center gap-2 text-xs font-mono font-bold text-[#081C2C]">
                    <span className="grid h-5 w-5 place-items-center rounded bg-emerald-50 text-emerald-700 text-[11px]">✓</span>
                    <span>100% Free</span>
                  </div>
                  <p className="mt-1 text-[11px] text-[#667085] leading-snug">
                    Open archive preserved for upcoming semesters.
                  </p>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex flex-wrap items-center gap-4">
                <Link
                  to="/upload"
                  className="group inline-flex items-center gap-2.5 rounded-xl bg-[#2563EB] px-6 py-3.5 text-sm font-bold text-white shadow-paper hover:bg-[#1D4ED8] transition-all hover:shadow-paper-elevated"
                >
                  <FileUp className="h-4 w-4" />
                  <span>Upload Question Paper</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </Link>

                <Link
                  to="/docs/uploading-papers/how-to-upload-a-question-paper"
                  className="inline-flex items-center gap-2 rounded-xl border border-[#D9DEE5] bg-white px-5 py-3.5 text-sm font-bold text-[#081C2C] shadow-2xs hover:bg-[#F1F3F5] hover:text-[#2563EB] transition-colors"
                >
                  <BookOpen className="h-4 w-4 text-[#667085]" />
                  <span>Upload Guidelines</span>
                </Link>
              </div>
            </div>

            {/* Right: Section 13 Paper Sheets Visual (Upload -> Process -> Archive) */}
            <div className="lg:col-span-5">
              <UploadWorkflowVisual />
            </div>
          </div>
        </Container>
      </section>
    </Page>
  );
}
