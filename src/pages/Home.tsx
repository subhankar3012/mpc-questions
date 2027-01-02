import {
  ArrowRight,
  BookOpen,
  FileUp,
  ShieldCheck,
  Sparkles,
  Zap,
} from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AsyncBoundary } from "@/components/AsyncBoundary";
import { BrandLogo } from "@/components/BrandLogo";
import { Container, Page } from "@/components/Layout";
import { PaperStackVisual } from "@/components/PaperStackVisual";
import { StepFinder } from "@/components/StepFinder";
import { UploadWorkflowVisual } from "@/components/UploadWorkflowVisual";
import { getCanonicalUrl } from "@/config/routes";
import { initialHomePapers, type InitialHomePaper } from "@/data/initialHomePapers";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useQuery } from "@/hooks/useQuery";
import { getArchiveStats, getProgrammeGroups } from "@/services/archiveStatsService";
import { searchQuestionPosts } from "@/services/questionPaperService";

const STATIC_FALLBACK_STATS = {
  totalPapers: 0,
  totalCourses: 0,
  years: [] as number[],
  earliestYear: null as number | null,
  latestYear: null as number | null,
  yearRange: "2021 to 2025",
  examTypes: ["Regular", "Back"],
  totalSessions: 0,
  examSessionsSummary: "Regular & Back Examination",
};

export default function Home() {
  usePageMeta(
    "MPC Questions | M.P.C. Autonomous College Papers & Syllabus",
    "Find approved previous-year question papers and official CBCS/NEP syllabi for M.P.C. Autonomous College, Baripada across 67+ UG and PG programmes.",
    "MPC Questions | M.P.C. Autonomous College Papers & Syllabus"
  );

  const statsQuery = useQuery(() => getArchiveStats(), []);
  const groupsQuery = useQuery(() => getProgrammeGroups(), []);
  const recentQuery = useQuery(() => searchQuestionPosts({ page: 1, pageSize: 12 }), []);

  useEffect(() => {
    const prev = document.getElementById("mpc-home-jsonld");
    if (prev) prev.remove();

    const script = document.createElement("script");
    script.id = "mpc-home-jsonld";
    script.type = "application/ld+json";
    script.textContent = JSON.stringify({
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "WebSite",
          "@id": `${getCanonicalUrl("/")}#website`,
          name: "MPC Questions",
          alternateName: ["MPC Autonomous College Questions", "mpcquestions.com"],
          url: getCanonicalUrl("/"),
          potentialAction: {
            "@type": "SearchAction",
            target: `${getCanonicalUrl("/questions")}?q={search_term_string}`,
            "query-input": "required name=search_term_string",
          },
        },
        {
          "@type": "EducationalOrganization",
          "@id": `${getCanonicalUrl("/")}#organization`,
          name: "MPC Questions",
          alternateName: "Maharaja Purna Chandra (Autonomous) College, Baripada",
          url: getCanonicalUrl("/"),
          logo: {
            "@type": "ImageObject",
            url: `${getCanonicalUrl("/")}logo-512.png`,
            width: 512,
            height: 512,
          },
          address: {
            "@type": "PostalAddress",
            streetAddress: "Takhatpur",
            addressLocality: "Baripada",
            addressRegion: "Odisha",
            postalCode: "757003",
            addressCountry: "IN",
          },
          sameAs: ["https://www.instagram.com/mpcquestions/"],
        },
      ],
    });
    document.head.appendChild(script);
    return () => {
      document.getElementById("mpc-home-jsonld")?.remove();
    };
  }, []);

  const [latestPapers, setLatestPapers] = useState<Array<InitialHomePaper | any>>(initialHomePapers);
  const [isLoadingPapers, setIsLoadingPapers] = useState(initialHomePapers.length === 0);
  const [hasLoadedLive, setHasLoadedLive] = useState(false);
  const [papersFetchError, setPapersFetchError] = useState<unknown>(null);

  useEffect(() => {
    if (recentQuery.loading) return;
    if (recentQuery.error) {
      setPapersFetchError(recentQuery.error);
      setIsLoadingPapers(false);
      return;
    }
    if (recentQuery.data) {
      setHasLoadedLive(true);
      setIsLoadingPapers(false);
      setPapersFetchError(null);
      if (recentQuery.data.papers.length > 0) {
        setLatestPapers(recentQuery.data.papers);
      } else {
        setLatestPapers([]);
      }
    }
  }, [recentQuery.loading, recentQuery.error, recentQuery.data]);

  const stats = statsQuery.data ?? STATIC_FALLBACK_STATS;
  const categories = groupsQuery.data ?? [];
  const recentPapers = latestPapers;
  const archiveYears = stats.years;

  return (
    <Page>
      {/* HERO SECTION: Split Editorial Composition */}
      <section className="relative overflow-hidden border-b border-[#D9DEE5] bg-[#F7F7F4] py-8 sm:py-16 lg:py-20 bg-archive-grid">
        <Container className="max-w-7xl">
          <div className="grid grid-cols-1 items-center gap-8 sm:gap-12 lg:grid-cols-12">
            {/* LEFT: Editorial Heading & Context */}
            <div className="lg:col-span-7">
              <div className="inline-flex items-center gap-2 sm:gap-2.5 rounded-xl border border-[#D9DEE5] bg-white px-2.5 py-1 sm:px-3.5 sm:py-1.5 font-mono text-[11px] sm:text-xs font-bold text-[#081C2C] shadow-2xs mb-3.5 sm:mb-5">
                <BrandLogo variant="symbol" className="h-4 w-4 sm:h-5 sm:w-5 object-contain" />
                <span>MPC QUESTIONS</span>
                <span className="text-[#CBD5E1]">|</span>
                <span className="text-[#2563EB]">STUDENT-BUILT ARCHIVE</span>
              </div>

              <h1 className="text-2xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-[#081C2C] leading-tight sm:leading-[1.12]">
                MPC Questions
              </h1>

              <p className="mt-2 sm:mt-3 text-base sm:text-2xl font-bold text-[#2563EB] leading-snug sm:leading-normal">
                Previous-year question papers from MPC Autonomous College, Baripada
              </p>
              <p className="mt-2.5 sm:mt-4 max-w-2xl text-xs sm:text-lg text-[#4B5563] leading-relaxed">
                Find question papers by department, course, semester, subject, year, and exam type. Built to make previous-year papers accessible to every student.
              </p>

              {/* Hero Action Buttons */}
              <div className="mt-5 sm:mt-8 flex flex-wrap items-center gap-2.5 sm:gap-3.5">
                <Link
                  to="/questions"
                  className="group inline-flex items-center gap-2 sm:gap-2.5 rounded-xl bg-[#081C2C] px-4 py-2.5 sm:px-6 sm:py-3.5 text-xs sm:text-sm font-bold text-white shadow-paper hover:bg-[#2563EB] transition-all duration-200 min-h-[44px]"
                >
                  <span>Explore Question Bank</span>
                  <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
                </Link>

                <Link
                  to="/upload"
                  className="inline-flex items-center gap-2 rounded-xl border border-[#D9DEE5] bg-white px-3.5 py-2.5 sm:px-5 sm:py-3.5 text-xs sm:text-sm font-semibold text-[#081C2C] hover:bg-[#F1F3F5] transition-colors shadow-2xs min-h-[44px]"
                >
                  <FileUp className="h-4 w-4 text-[#667085]" />
                  <span>Upload Question Paper</span>
                </Link>
              </div>

              {/* Subtle micro-details */}
              <div className="mt-6 sm:mt-10 flex flex-wrap items-center gap-3 sm:gap-6 border-t border-[#D9DEE5] pt-3 sm:pt-4 font-mono text-[10px] sm:text-[11px] text-[#667085]">
                <span>COLLEGE EST. 1948</span>
                <span>•</span>
                <span>AUTONOMOUS CURRICULUM</span>
                <span>•</span>
                <span>FREE &amp; OPEN ACCESS</span>
              </div>
            </div>

            {/* RIGHT: Authentic Paper Stack Visual Representation with live database stats */}
            <div className="lg:col-span-5">
              <PaperStackVisual
                paperCount={stats.totalPapers}
                yearRange={stats.yearRange || "2021 to 2025"}
              />
            </div>
          </div>
        </Container>
      </section>

      {/* THE MAIN FINDER: Dark Navy Section */}
      <section className="relative -mt-4 sm:-mt-8 z-[var(--z-raised)]">
        <Container className="max-w-7xl">
          <StepFinder />
        </Container>
      </section>

      {/* PROGRAMME / DEPARTMENT DIRECTORY (Large Editorial Cards - Database Driven) */}
      <section className="py-10 sm:py-20">
        <Container className="max-w-7xl">
          <div className="mb-6 sm:mb-10 flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-4 border-b border-[#D9DEE5] pb-4 sm:pb-6">
            <div>
              <div className="font-mono text-[11px] sm:text-xs font-bold uppercase tracking-wider text-[#2563EB] mb-1">
                Programme Directory
              </div>
              <h2 className="text-xl sm:text-3xl font-extrabold tracking-tight text-[#081C2C]">
                Explore the Archive
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-[#667085]">
                Browse question papers categorized by MPC Autonomous College academic departments.
              </p>
            </div>

            <Link
              to="/questions"
              className="group inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#2563EB] hover:text-[#1D4ED8] min-h-[44px] sm:min-h-0"
            >
              <span>
                View All {stats.totalCourses > 1 ? `${stats.totalCourses - 1}+ ` : stats.totalCourses > 0 ? `${stats.totalCourses} ` : ""}Programmes
              </span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>

          <AsyncBoundary
            loading={groupsQuery.loading}
            error={groupsQuery.error}
            isEmpty={!groupsQuery.loading && categories.length === 0}
            onRetry={groupsQuery.retry}
            errorContext="course_load"
            skeletonPreset="grid"
            emptyTitle="No populated departments yet"
            emptyMessage="Upload a question paper to populate MPC Autonomous College department listings."
            emptyActionTo="/upload"
            emptyActionLabel="Upload Paper"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-6">
              {categories.map((cat) => (
                <Link
                  key={cat.num}
                  to={cat.path}
                  className="group relative flex flex-col justify-between rounded-xl sm:rounded-2xl border border-[#D9DEE5] bg-white p-4 sm:p-7 shadow-paper transition-all duration-300 hover:-translate-y-1.5 hover:border-[#2563EB] hover:shadow-paper-elevated no-underline"
                >
                  <div>
                    <div className="flex items-center justify-between mb-3 sm:mb-4">
                      <span className="font-mono text-xl sm:text-2xl font-black tracking-tighter text-[#081C2C] group-hover:text-[#2563EB] transition-colors duration-200">
                        {cat.num}
                      </span>
                      <span className="h-[2px] w-6 sm:w-8 bg-[#2563EB] rounded-full transition-all duration-300 group-hover:w-14" />
                    </div>

                    <h3 className="text-base sm:text-xl font-extrabold tracking-tight text-[#081C2C] group-hover:text-[#2563EB] transition-colors duration-200">
                      {cat.title}
                    </h3>

                    <p className="mt-1.5 sm:mt-2 text-xs font-medium text-[#667085] leading-relaxed group-hover:text-[#4B5563] transition-colors duration-200">
                      {cat.list}
                    </p>
                  </div>

                  <div className="mt-5 sm:mt-8 flex items-center justify-between border-t border-[#D9DEE5]/80 pt-3 sm:pt-4 text-xs font-bold text-[#2563EB]">
                    <span>{cat.tag}</span>
                    <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-1.5" />
                  </div>
                </Link>
              ))}
            </div>
          </AsyncBoundary>
        </Container>
      </section>

      {/* STATISTICS: Full-width Navy Banner (100% Database-Driven) */}
      <section className="bg-[#081C2C] py-8 sm:py-12 text-white border-y border-[#0E2A42] bg-archive-grid-dark">
        <Container className="max-w-7xl">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 sm:gap-8 divide-y sm:divide-y-0 sm:divide-x divide-white/10">
            <div className="pt-3 sm:pt-0 sm:px-6 first:pl-0">
              <span className="font-mono text-[9px] sm:text-[10px] uppercase tracking-widest text-[#3B82F6] block mb-0.5 sm:mb-1">
                REPOSITORY SIZE
              </span>
              <p className="font-mono text-2xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight">
                {stats.totalPapers > 1 ? `${stats.totalPapers - 1}+` : stats.totalPapers}
              </p>
              <p className="mt-0.5 sm:mt-1 text-[11px] sm:text-xs text-[#98A2B3]">
                Question Papers Catalogued
              </p>
            </div>

            <div className="pt-3 sm:pt-0 sm:px-6">
              <span className="font-mono text-[9px] sm:text-[10px] uppercase tracking-widest text-[#3B82F6] block mb-0.5 sm:mb-1">
                ACADEMIC PROGRAMMES
              </span>
              <p className="font-mono text-2xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight">
                {stats.totalCourses > 1 ? `${stats.totalCourses - 1}+` : stats.totalCourses}
              </p>
              <p className="mt-0.5 sm:mt-1 text-[11px] sm:text-xs text-[#98A2B3]">
                Undergraduate &amp; Master Tracks
              </p>
            </div>

            <div className="pt-3 sm:pt-0 sm:px-6">
              <span className="font-mono text-[9px] sm:text-[10px] uppercase tracking-widest text-[#3B82F6] block mb-0.5 sm:mb-1">
                EXAM SESSIONS
              </span>
              <p className="font-mono text-2xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight">
                {stats.totalSessions > 0
                  ? stats.totalSessions < 10
                    ? `0${stats.totalSessions}`
                    : String(stats.totalSessions)
                  : "00"}
              </p>
              <p className="mt-0.5 sm:mt-1 text-[11px] sm:text-xs text-[#98A2B3]">
                {stats.examSessionsSummary || STATIC_FALLBACK_STATS.examSessionsSummary}
              </p>
            </div>

            <div className="pt-3 sm:pt-0 sm:px-6">
              <span className="font-mono text-[9px] sm:text-[10px] uppercase tracking-widest text-[#3B82F6] block mb-0.5 sm:mb-1">
                STATUS
              </span>
              <p className="font-mono text-2xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#3B82F6]">
                100%
              </p>
              <p className="mt-0.5 sm:mt-1 text-[11px] sm:text-xs text-[#98A2B3]">
                Free &amp; Open For MPC Students
              </p>
            </div>
          </div>
        </Container>
      </section>

      {/* RECENT PAPERS: Editorial Document Archive Section (Live Database) */}
      <section className="py-10 sm:py-20">
        <Container className="max-w-7xl">
          <div className="mb-5 sm:mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-4 border-b border-[#D9DEE5] pb-3 sm:pb-5">
            <div>
              <div className="font-mono text-[11px] sm:text-xs font-bold uppercase tracking-wider text-[#2563EB] mb-1">
                Latest Additions
              </div>
              <h2 className="text-xl sm:text-3xl font-extrabold tracking-tight text-[#081C2C]">
                Latest Question Papers
              </h2>
              <p className="mt-0.5 sm:mt-1 text-xs sm:text-sm text-[#667085]">
                Fresh papers catalogued from recent semester examinations.
              </p>
            </div>

            <Link
              to="/questions"
              className="group inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#2563EB] hover:text-[#1D4ED8] min-h-[44px] sm:min-h-0"
            >
              <span>View All Archive Papers</span>
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
            </Link>
          </div>

          <AsyncBoundary
            loading={isLoadingPapers && recentPapers.length === 0}
            error={recentPapers.length === 0 ? papersFetchError : null}
            isEmpty={!isLoadingPapers && hasLoadedLive && !papersFetchError && recentPapers.length === 0}
            onRetry={recentQuery.retry}
            errorContext="question_paper_load"
            skeletonPreset="list"
            emptyTitle="No question papers catalogued yet"
            emptyMessage="Be the first to upload an MPC Autonomous College examination paper."
            emptyActionTo="/upload"
            emptyActionLabel="Upload Question Paper"
          >
            <div className="rounded-2xl border border-[#D9DEE5] bg-white divide-y divide-[#D9DEE5] shadow-paper overflow-hidden">
              {recentPapers.map((paper) => (
                <Link
                  key={paper.id}
                  to={`/questions/${encodeURIComponent(paper.slug || paper.id)}`}
                  className="group relative flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4 p-3.5 sm:px-7 sm:py-5 transition-colors hover:bg-[#F7F7F4]"
                >
                  <span className="absolute left-0 top-0 bottom-0 w-1 bg-[#2563EB] scale-y-0 group-hover:scale-y-100 transition-transform duration-150 origin-top" />

                  <div className="flex items-start sm:items-center gap-3 sm:gap-6 min-w-0">
                    <div className="shrink-0 text-left sm:text-center w-12 sm:w-16">
                      <span className="font-mono text-sm sm:text-base font-extrabold text-[#081C2C] group-hover:text-[#2563EB] transition-colors block">
                        {paper.year}
                      </span>
                      <span className="font-mono text-[9px] sm:text-[10px] uppercase tracking-wider text-[#667085] block">
                        {String(paper.examType).replace(" Examination", "")}
                      </span>
                    </div>

                    <div className="min-w-0">
                      <h3 className="text-sm sm:text-lg font-bold tracking-tight text-[#081C2C] group-hover:text-[#2563EB] transition-colors leading-snug line-clamp-2 break-words">
                        {paper.paperName || paper.subject}
                      </h3>
                      <p className="mt-0.5 text-[11px] sm:text-xs font-mono text-[#667085] truncate">
                        {paper.course} · Semester {paper.semester || 1} · {paper.year} · {paper.examType}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 text-[11px] sm:text-xs font-bold text-[#2563EB] shrink-0 sm:pl-4">
                    <span>VIEW PAPER</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
                  </div>
                </Link>
              ))}
            </div>
          </AsyncBoundary>
        </Container>
      </section>

      {/* YEAR ARCHIVE: Browse by Year (Derived from Database) */}
      {archiveYears.length > 0 && (
        <section className="py-8 sm:py-12 border-t border-[#D9DEE5] bg-[#F7F7F4]">
          <Container className="max-w-7xl">
            <div className="mb-4 sm:mb-6 flex items-center justify-between">
              <div>
                <div className="font-mono text-[11px] sm:text-xs font-bold uppercase tracking-wider text-[#2563EB]">
                  Chronological Index
                </div>
                <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#081C2C]">
                  Browse by Year
                </h2>
              </div>
            </div>

            <div className="space-y-1.5 sm:space-y-2">
              {archiveYears.map((yr) => (
                <Link
                  key={yr}
                  to={`/questions?year=${yr}`}
                  className="group flex items-center justify-between rounded-xl border border-transparent p-2 sm:px-5 transition-all duration-150 hover:border-[#D9DEE5] hover:bg-white shadow-2xs min-h-[44px]"
                >
                  <span className="font-mono text-xl sm:text-3xl font-black tracking-tight text-[#081C2C] group-hover:text-[#2563EB] transition-colors w-16 sm:w-24">
                    {yr}
                  </span>

                  <div className="flex-1 mx-3 sm:mx-8 border-b border-dashed border-[#D9DEE5] group-hover:border-[#2563EB]/40 transition-colors" />

                  <div className="flex items-center gap-1.5 sm:gap-2 font-mono text-[11px] sm:text-xs font-bold text-[#667085] group-hover:text-[#2563EB]">
                    <span className="hidden sm:inline">VIEW ARCHIVE</span>
                    <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4 transition-transform group-hover:translate-x-1" />
                  </div>
                </Link>
              ))}
            </div>
          </Container>
        </section>
      )}

      {/* ABOUT: People-First Semantic Section */}
      <section className="py-8 sm:py-16 border-t border-[#D9DEE5] bg-[#F7F7F4]">
        <Container className="max-w-7xl">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6 sm:gap-8 items-center">
            <div className="md:col-span-8">
              <div className="font-mono text-[11px] sm:text-xs font-bold uppercase tracking-wider text-[#2563EB] mb-1.5 sm:mb-2">
                About the Archive
              </div>
              <h2 className="text-xl sm:text-3xl font-extrabold tracking-tight text-[#081C2C]">
                About MPC Questions
              </h2>
              <p className="mt-2 sm:mt-3 text-xs sm:text-base text-[#4B5563] leading-relaxed">
                MPC Questions is an independent, student-built archive created to help students of Maharaja Purna Chandra (Autonomous) College, Baripada find previous-year examination papers quickly. Papers are contributed by students, reviewed for legibility, and organized by department, course, semester, subject, exam type, and year.
              </p>
              <div className="mt-4 sm:mt-5 flex flex-wrap items-center gap-3 sm:gap-4 text-xs font-bold">
                <Link
                  to="/about"
                  className="inline-flex items-center gap-1.5 text-[#2563EB] hover:text-[#1D4ED8] min-h-[44px] sm:min-h-0"
                >
                  <span>Learn more about this project</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <span className="text-[#D9DEE5] hidden sm:inline">|</span>
                <Link
                  to="/questions"
                  className="text-[#667085] hover:text-[#081C2C] min-h-[44px] sm:min-h-0 inline-flex items-center"
                >
                  Browse all question papers
                </Link>
              </div>
            </div>
            <div className="md:col-span-4 rounded-xl sm:rounded-2xl border border-[#D9DEE5] bg-white p-4 sm:p-5 text-xs text-[#667085] space-y-1.5 sm:space-y-2">
              <div className="font-bold text-[#081C2C]">Campus Location</div>
              <p>Takhatpur, Baripada, Mayurbhanj, Odisha 757003</p>
              <div className="pt-2 border-t border-[#D9DEE5] font-mono text-[10px] sm:text-[11px]">
                Maharaja Purna Chandra Autonomous College (Est. 1948)
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* UPLOAD CTA: Section with visual paper workflow */}
      <section className="py-10 sm:py-20 border-t border-[#D9DEE5] bg-white">
        <Container className="max-w-7xl">
          <div className="relative overflow-hidden rounded-2xl sm:rounded-3xl border border-[#D9DEE5]/80 bg-[#FBFBFA] p-5 sm:p-10 lg:p-12 shadow-[0_12px_35px_rgba(15,23,42,0.04)]">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 sm:gap-10 xl:gap-12 items-center">
              {/* Left Description */}
              <div className="lg:col-span-7 space-y-4 sm:space-y-6">
                <div>
                  <div className="inline-flex items-center gap-2 rounded-full border border-blue-200/80 bg-blue-50/70 px-2.5 py-0.5 sm:px-3 sm:py-1 font-mono text-[10px] sm:text-[11px] font-bold text-[#2563EB] uppercase tracking-wider mb-2.5 sm:mb-4">
                    <span className="h-1.5 w-1.5 rounded-full bg-[#2563EB]" />
                    <span>Student Contribution Workflow</span>
                  </div>
                  <h2 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#081C2C] leading-tight sm:leading-[1.06]">
                    Missing a <br className="hidden sm:inline" />
                    <span className="text-[#2563EB] inline-flex items-center">
                      question paper?
                      <svg
                        className="ml-1.5 -mt-3 sm:-mt-4 h-6 w-6 sm:h-7 sm:w-7 text-[#2563EB] shrink-0"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.5"
                        strokeLinecap="round"
                        aria-hidden="true"
                      >
                        <path d="M14 5c2.5-1.5 4.5-1.5 6.5-1" />
                        <path d="M15 11c3 .5 5 0 6.5-.5" />
                        <path d="M14 17c2.5 1.5 4.5 2 6.5 2" />
                      </svg>
                    </span>
                  </h2>
                  <p className="mt-2 sm:mt-4 text-xs sm:text-[17px] text-[#4B5563] leading-relaxed max-w-xl">
                    Have a paper that is missing from the archive? Upload a clear copy and help another MPC student find it.
                  </p>
                </div>

                {/* 3 Key Trust Pillars */}
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 sm:gap-3 pt-1">
                  <div className="rounded-xl sm:rounded-2xl border border-[#E2E8F0] bg-white p-2.5 sm:p-4 shadow-[0_4px_16px_rgba(15,23,42,0.03)] hover:border-[#2563EB]/40 transition-colors">
                    <div className="flex sm:flex-col lg:flex-row items-center sm:items-start lg:items-center gap-2.5 sm:gap-3">
                      <div className="grid h-8 w-8 sm:h-10 sm:w-10 shrink-0 place-items-center rounded-lg sm:rounded-xl bg-blue-50 text-[#2563EB] border border-blue-100/60">
                        <Zap className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                      </div>
                      <div>
                        <h3 className="text-xs sm:text-sm font-bold text-[#081C2C]">No Login</h3>
                        <p className="text-[11px] sm:text-xs text-[#667085] leading-snug mt-0.5">
                          Upload directly from your phone.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl sm:rounded-2xl border border-[#E2E8F0] bg-white p-2.5 sm:p-4 shadow-[0_4px_16px_rgba(15,23,42,0.03)] hover:border-amber-400/40 transition-colors">
                    <div className="flex sm:flex-col lg:flex-row items-center sm:items-start lg:items-center gap-2.5 sm:gap-3">
                      <div className="grid h-8 w-8 sm:h-10 sm:w-10 shrink-0 place-items-center rounded-lg sm:rounded-xl bg-amber-50 text-amber-600 border border-amber-100/60">
                        <Sparkles className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                      </div>
                      <div>
                        <h3 className="text-xs sm:text-sm font-bold text-[#081C2C]">Fast WebP</h3>
                        <p className="text-[11px] sm:text-xs text-[#667085] leading-snug mt-0.5">
                          Auto-optimized for quick viewing.
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-xl sm:rounded-2xl border border-[#E2E8F0] bg-white p-2.5 sm:p-4 shadow-[0_4px_16px_rgba(15,23,42,0.03)] hover:border-emerald-400/40 transition-colors">
                    <div className="flex sm:flex-col lg:flex-row items-center sm:items-start lg:items-center gap-2.5 sm:gap-3">
                      <div className="grid h-8 w-8 sm:h-10 sm:w-10 shrink-0 place-items-center rounded-lg sm:rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100/60">
                        <ShieldCheck className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                      </div>
                      <div>
                        <h3 className="text-xs sm:text-sm font-bold text-[#081C2C]">100% Free</h3>
                        <p className="text-[11px] sm:text-xs text-[#667085] leading-snug mt-0.5">
                          Open archive for MPC students.
                        </p>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="pt-2 flex flex-wrap items-center gap-2.5 sm:gap-3.5">
                  <Link
                    to="/upload"
                    className="group inline-flex items-center gap-2 sm:gap-2.5 rounded-xl bg-[#2563EB] px-4 py-2.5 sm:px-6 sm:py-3.5 text-xs sm:text-sm font-bold text-white shadow-[0_4px_14px_rgba(37,99,235,0.25)] hover:bg-[#1D4ED8] hover:shadow-[0_6px_20px_rgba(37,99,235,0.35)] hover:-translate-y-0.5 transition-all duration-200 min-h-[44px]"
                  >
                    <FileUp className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                    <span>Upload Question Paper</span>
                    <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4 transition-transform duration-200 group-hover:translate-x-1" />
                  </Link>

                  <Link
                    to="/docs/uploading-papers/how-to-upload-a-question-paper"
                    className="inline-flex items-center gap-2 rounded-xl border border-[#D9DEE5] bg-white px-3.5 py-2.5 sm:px-5 sm:py-3.5 text-xs sm:text-sm font-bold text-[#081C2C] shadow-2xs hover:bg-[#F8FAFC] hover:border-[#081C2C]/30 hover:-translate-y-0.5 transition-all duration-200 min-h-[44px]"
                  >
                    <BookOpen className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-[#667085]" />
                    <span>Upload Guidelines</span>
                  </Link>
                </div>
              </div>

              {/* Right: Paper Sheets Visual (Upload -> Process -> Archive) */}
              <div className="lg:col-span-5">
                <UploadWorkflowVisual />
              </div>
            </div>
          </div>
        </Container>
      </section>

      <Container>
        <section className="py-8 border-t border-[#D9DEE5]"><h2 className="text-xl font-semibold">Student guides</h2><div className="mt-4 flex flex-wrap gap-5 text-sm underline"><Link to="/articles/nep-2020-ug-exam-pattern-marks-passing-rules">UG exam pattern and passing rules</Link><Link to="/articles/how-to-calculate-sgpa-cgpa-percentage-mpc-college">Calculate SGPA and CGPA</Link><Link to="/articles">All guides</Link></div></section>
      </Container>
    </Page>
  );
}
