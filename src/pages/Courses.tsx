import { ArrowRight, BookOpen, Layers } from "lucide-react";
import { useMemo } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Container, Page } from "@/components/Layout";
import { CourseCardSkeleton, ErrorState } from "@/components/States";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useQuery } from "@/hooks/useQuery";
import { getCourses, getQuestions } from "@/services/api";
import type { Course } from "@/types";

type CategoryKey = "all" | "ug" | "pg" | "professional";

interface CategoryMeta {
  key: CategoryKey;
  label: string;
  badge: string;
  description: string;
}

const CATEGORIES: CategoryMeta[] = [
  { key: "all", label: "All Programmes", badge: "Archive Index", description: "Complete academic degree offerings at MPC Autonomous College, Baripada." },
  { key: "ug", label: "Undergraduate (UG)", badge: "3-Year Degree", description: "Bachelor degree programs across Computer Applications, Science, Commerce, and Arts." },
  { key: "pg", label: "Postgraduate (PG)", badge: "Master Degree", description: "Advanced post-graduate master degree curriculums and university papers." },
  { key: "professional", label: "Professional Tracks", badge: "Vocational & Applied", description: "Specialized computer applications, management, and technology programs." },
];

function getCourseCategory(c: Course): CategoryKey[] {
  const cats: CategoryKey[] = ["all"];
  if (c.id === "mca") {
    cats.push("pg", "professional");
  } else {
    cats.push("ug");
    if (["bca", "bsc-itm", "bba", "bsc-cs"].includes(c.id)) {
      cats.push("professional");
    }
  }
  return cats;
}

export default function Courses() {
  usePageMeta("Academic Curriculum Directory", "Browse question papers by academic program and semester at MPC Autonomous College.");
  const [searchParams, setSearchParams] = useSearchParams();
  const currentCategory = (searchParams.get("category") as CategoryKey) || "all";

  const coursesQuery = useQuery(getCourses);
  const papersQuery = useQuery(() => getQuestions());

  const papers = papersQuery.data ?? [];
  const courseCounts = useMemo(() => {
    return papers.reduce<Record<string, number>>((acc, p) => {
      acc[p.courseId] = (acc[p.courseId] ?? 0) + 1;
      return acc;
    }, {});
  }, [papers]);

  const allCourses = coursesQuery.data ?? [];

  const filteredCourses = useMemo(() => {
    if (currentCategory === "all") return allCourses;
    return allCourses.filter((c) => getCourseCategory(c).includes(currentCategory));
  }, [allCourses, currentCategory]);

  const activeCategoryMeta = CATEGORIES.find((c) => c.key === currentCategory) || CATEGORIES[0];

  return (
    <Page>
      {/* Editorial Header */}
      <section className="border-b border-[#D9DEE5] bg-[#F7F7F4] py-10 sm:py-14 bg-archive-grid">
        <Container className="max-w-7xl">
          <div className="max-w-3xl">
            {/* Top insignia tag */}
            <div className="inline-flex items-center gap-2 rounded-md border border-[#D9DEE5] bg-white px-3 py-1 font-mono text-xs font-bold text-[#081C2C] shadow-2xs mb-4">
              <span className="text-[#2563EB]">●</span>
              <span>MPC ARCHIVE / 09</span>
              <span className="text-[#CBD5E1]">|</span>
              <span className="text-[#667085]">ACADEMIC CURRICULUM</span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#081C2C]">
              Programmes & Courses
            </h1>
            <p className="mt-3 text-base text-[#4B5563] sm:text-lg leading-relaxed">
              Explore autonomous curricula, semester papers, and verified examination records for
              all departments at MPC Autonomous College, Baripada.
            </p>

            {/* Category tabs */}
            <div className="mt-8 flex flex-wrap gap-2">
              {CATEGORIES.map((cat) => {
                const isActive = currentCategory === cat.key;
                return (
                  <button
                    key={cat.key}
                    type="button"
                    onClick={() => {
                      const next = new URLSearchParams(searchParams);
                      if (cat.key === "all") {
                        next.delete("category");
                      } else {
                        next.set("category", cat.key);
                      }
                      setSearchParams(next, { replace: true });
                    }}
                    className={`rounded-lg px-3.5 py-2 font-mono text-xs font-bold transition-all ${
                      isActive
                        ? "bg-[#081C2C] text-white shadow-paper"
                        : "border border-[#D9DEE5] bg-white text-[#4B5563] hover:border-[#081C2C] hover:text-[#081C2C] shadow-2xs"
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
          </div>
        </Container>
      </section>

      {/* Main Directory Section */}
      <Container className="max-w-7xl py-10 sm:py-14">
        {/* Section Heading & Count */}
        <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-[#D9DEE5] pb-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#081C2C]">
              {activeCategoryMeta.label}
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#667085]">
              {activeCategoryMeta.description}
            </p>
          </div>
          <div className="font-mono text-xs font-bold text-[#2563EB] uppercase tracking-wider">
            {filteredCourses.length} {filteredCourses.length === 1 ? "Programme" : "Programmes"} catalogued
          </div>
        </div>

        {coursesQuery.error ? (
          <ErrorState error={coursesQuery.error} onRetry={coursesQuery.retry} />
        ) : coursesQuery.loading ? (
          <div className="grid gap-6 md:grid-cols-2">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="animate-pulse border-b border-[#D9DEE5] py-5">
                <div className="h-6 w-24 bg-gray-200 rounded mb-2" />
                <div className="h-4 w-48 bg-gray-200 rounded mb-3" />
                <div className="h-3 w-32 bg-gray-200 rounded" />
              </div>
            ))}
          </div>
        ) : filteredCourses.length === 0 ? (
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-12 text-center shadow-paper">
            <p className="font-mono text-sm text-[#667085]">No programmes match this category filter.</p>
          </div>
        ) : (
          /* Section 9: 2-Column Editorial Directory Layout */
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-1">
            {filteredCourses.map((c, index) => {
              const count = courseCounts[c.id] ?? 0;
              const formattedIndex = String(index + 1).padStart(2, "0");

              return (
                <div
                  key={c.id}
                  className="group relative border-b border-[#D9DEE5] py-6 sm:py-7 transition-colors hover:border-[#2563EB]"
                >
                  <div className="flex items-start justify-between gap-4">
                    {/* Index + Course Details */}
                    <div className="flex items-start gap-4 sm:gap-5 min-w-0">
                      {/* Monospace editorial numbering 01, 02... */}
                      <span className="font-mono text-sm sm:text-base font-bold text-[#2563EB] shrink-0 pt-0.5">
                        {formattedIndex}
                      </span>

                      <div className="min-w-0">
                        {/* Course Code Link */}
                        <Link
                          to={`/questions?course=${c.id}`}
                          className="group-hover:text-[#2563EB] transition-colors focus:outline-none"
                        >
                          <h3 className="font-mono text-lg sm:text-xl font-extrabold tracking-tight text-[#081C2C]">
                            {c.code}
                          </h3>
                        </Link>

                        {/* Full Degree Name */}
                        <p className="text-sm sm:text-base text-[#4B5563] mt-0.5 font-medium leading-snug">
                          {c.name}
                        </p>

                        {/* Paper count and college badge */}
                        <div className="mt-2 flex flex-wrap items-center gap-2 font-mono text-xs text-[#667085]">
                          <span className="font-bold text-[#081C2C]">
                            {count > 0 ? `${count} Papers` : "Archive Seeded"}
                          </span>
                          <span>·</span>
                          <span>{c.semesters} Semesters</span>
                          <span>·</span>
                          <span className="text-[#98A2B3]">Autonomous</span>
                        </div>

                        {/* Direct Semester Quick Links */}
                        <div className="mt-3.5 flex flex-wrap items-center gap-1.5">
                          {Array.from({ length: c.semesters }, (_, i) => (
                            <Link
                              key={i}
                              to={`/questions?course=${c.id}&semester=${i + 1}`}
                              className="rounded border border-[#D9DEE5] bg-white px-2 py-0.5 font-mono text-[11px] font-semibold text-[#081C2C] hover:border-[#2563EB] hover:bg-blue-50 hover:text-[#2563EB] transition-colors shadow-2xs"
                              title={`View ${c.code} Semester ${i + 1} papers`}
                            >
                              Sem {i + 1}
                            </Link>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* Right Arrow Navigation Indicator */}
                    <Link
                      to={`/questions?course=${c.id}`}
                      className="shrink-0 p-2 text-[#98A2B3] group-hover:text-[#2563EB] group-hover:translate-x-1 transition-all focus:outline-none"
                      aria-label={`Browse all ${c.code} papers`}
                    >
                      <ArrowRight className="h-5 w-5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Container>
    </Page>
  );
}
