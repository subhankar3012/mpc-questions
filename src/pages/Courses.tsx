import { ArrowLeft, ArrowRight, Home, Search, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Container, Page } from "@/components/Layout";
import { CollegeSelector } from "@/components/CollegeSelector";
import { ErrorState } from "@/components/States";
import { routes } from "@/config/routes";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useQuery } from "@/hooks/useQuery";
import { getCourses, getQuestions } from "@/services/api";
import type { Course } from "@/types";
import { cn } from "@/utils/cn";

type CategoryKey = "all" | "ug" | "pg" | "professional" | "pre-phd";

interface CategoryMeta {
  key: CategoryKey;
  label: string;
  badge: string;
  description: string;
}

const CATEGORIES: CategoryMeta[] = [
  { key: "all", label: "All Programmes", badge: "Archive Index", description: "Complete academic degree offerings across college departments." },
  { key: "ug", label: "Undergraduate (UG)", badge: "UG Degrees", description: "Bachelor degree programs across Arts, Science, Commerce, and Self-Financing." },
  { key: "pg", label: "Postgraduate (PG)", badge: "Master Degrees", description: "Postgraduate master degree curricula across Arts, Science, Commerce, and SFC / PPP." },
  { key: "professional", label: "Self-Financing / SFC", badge: "SFC / PPP Mode", description: "Specialized professional, vocational, and self-financing curricula (UG & PG)." },
  { key: "pre-phd", label: "Pre-Ph.D.", badge: "Research Program", description: "Pre-Doctoral research coursework across Commerce, Philosophy, History, and Political Science." },
];

function getCourseCategory(c: Course): CategoryKey[] {
  const cats: CategoryKey[] = ["all"];
  const slug = (c.slug || c.id || "").toLowerCase();
  const typeId = c.courseTypeId;

  const isPhd = typeId === "3d2c0d84-448a-4d2e-8509-42a63017fd34" || slug.startsWith("phd-");
  const isPg =
    typeId === "9c6df462-b081-4128-bac1-5c55963ac4f9" ||
    slug.startsWith("pg-") ||
    slug.startsWith("msc-") ||
    slug.startsWith("ma-") ||
    ["mca", "mba", "mcom", "pgdca", "msw-sfc", "mcom-entrepreneurship"].includes(slug);
  const isSfc =
    Boolean(c.mode && (c.mode.includes("Self-Financing") || c.mode.includes("SFC"))) ||
    ["bca", "bba", "bsc-cs", "bsc-itm", "bsc-ds", "mca", "mba", "pgdca", "msw-sfc"].includes(slug) ||
    slug.includes("-sfc");

  if (isPhd) {
    cats.push("pre-phd");
  } else if (isPg) {
    cats.push("pg");
    if (isSfc) cats.push("professional");
  } else {
    cats.push("ug");
    if (isSfc) cats.push("professional");
  }

  return cats;
}

export default function Courses() {
  usePageMeta(
    "Courses | MPC Questions",
    "Explore academic degree programmes and courses across colleges. Access archived examination question papers for BCA, MCA, B.Sc, B.Com, and BA programmes."
  );
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const [courseSearch, setCourseSearch] = useState("");
  const [visibleCount, setVisibleCount] = useState(20);
  const currentCategory = (searchParams.get("category") as CategoryKey) || "all";
  const selectedCollege = searchParams.get("college") || "";
  const selectedSemester = searchParams.get("semester") || "";

  // Reset pagination when search query, category, college or semester changes
  useEffect(() => {
    setVisibleCount(20);
  }, [courseSearch, currentCategory, selectedCollege, selectedSemester]);

  const coursesQuery = useQuery(() => getCourses(selectedCollege || undefined), [selectedCollege]);
  const papersQuery = useQuery(() => getQuestions({ college: selectedCollege || undefined }), [selectedCollege]);

  const handleCollegeChange = (nextCollegeId: string) => {
    const next = new URLSearchParams(searchParams);
    if (nextCollegeId) {
      next.set("college", nextCollegeId);
    } else {
      next.delete("college");
    }
    setSearchParams(next, { replace: true });
  };

  const papers = papersQuery.data ?? [];
  const courseCounts = useMemo(() => {
    return papers.reduce<Record<string, number>>((acc, p) => {
      acc[p.courseId] = (acc[p.courseId] ?? 0) + 1;
      return acc;
    }, {});
  }, [papers]);

  const allCourses = coursesQuery.data ?? [];

  const filteredCourses = useMemo(() => {
    let list = allCourses;
    if (currentCategory !== "all") {
      list = list.filter((c) => getCourseCategory(c).includes(currentCategory));
    }
    if (selectedSemester) {
      const semNum = Number(selectedSemester);
      list = list.filter((c) => (c.semesters ?? c.durationSemesters ?? 6) >= semNum);
    }
    if (courseSearch.trim()) {
      const q = courseSearch.toLowerCase().trim();
      list = list.filter((c) => {
        const codeMatch = (c.code || "").toLowerCase().includes(q);
        const nameMatch = (c.name || "").toLowerCase().includes(q);
        const slugMatch = (c.slug || "").toLowerCase().includes(q);
        const descMatch = (c.description || "").toLowerCase().includes(q);
        const modeMatch = (c.mode || "").toLowerCase().includes(q);
        return codeMatch || nameMatch || slugMatch || descMatch || modeMatch;
      });
    }
    return list;
  }, [allCourses, currentCategory, selectedSemester, courseSearch]);

  const activeCategoryMeta = CATEGORIES.find((c) => c.key === currentCategory) || CATEGORIES[0];

  return (
    <Page>
      {/* Editorial Header */}
      <section className="border-b border-[#D9DEE5] bg-[#F7F7F4] py-6 sm:py-14 bg-archive-grid">
        <Container className="max-w-7xl">
          {/* Breadcrumb Navigation & Back to Home - Spans full width of container */}
          <div className="flex items-center justify-between gap-4 mb-4 sm:mb-6">
            <nav className="flex items-center gap-1.5 sm:gap-2 text-[10px] sm:text-xs font-mono font-semibold text-[#667085]" aria-label="Breadcrumb">
              <Link to="/" className="inline-flex items-center gap-1 sm:gap-1.5 hover:text-[#2563EB] transition-colors">
                <Home className="h-3.5 w-3.5" />
                <span>HOME</span>
              </Link>
              <span>/</span>
              <span className="text-[#081C2C] font-bold">
                <span className="sm:hidden">CRS</span>
                <span className="hidden sm:inline">PROGRAMMES & COURSES</span>
              </span>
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
              className="group inline-flex items-center gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-2.5 py-1 sm:px-3 sm:py-1.5 font-mono text-[11px] sm:text-xs font-bold text-[#081C2C] shadow-2xs hover:bg-[#F1F3F5] hover:text-[#2563EB] transition-all cursor-pointer min-h-[36px]"
              title="Go back"
            >
              <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
              <span>BACK</span>
            </button>
          </div>

          <div className="max-w-3xl">

            {/* Top insignia tag */}
            <div className="inline-flex items-center gap-2 rounded-md border border-[#D9DEE5] bg-white px-2.5 py-0.5 sm:px-3 sm:py-1 font-mono text-[10px] sm:text-xs font-bold text-[#081C2C] shadow-2xs mb-2.5 sm:mb-4">
              <span className="text-[#2563EB]">●</span>
              <span>MPC ARCHIVE / 09</span>
              <span className="text-[#CBD5E1]">|</span>
              <span className="text-[#667085]">ACADEMIC CURRICULUM</span>
            </div>

            <h1 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#081C2C]">
              Programmes & Courses
            </h1>
            <p className="mt-2 sm:mt-3 text-xs sm:text-lg text-[#4B5563] leading-relaxed">
              Explore autonomous curricula, semester papers, and verified examination records across
              college programmes and departments.
            </p>
          </div>

          {/* Filter Controls: College Selector + Search Input */}
          <div className="mt-4 sm:mt-6 flex flex-col sm:flex-row items-stretch gap-2.5 sm:gap-3 w-full">
            <div className="w-full sm:w-72 lg:w-80 shrink-0">
              <CollegeSelector
                value={selectedCollege}
                onChange={handleCollegeChange}
                includeAllOption={true}
                allOptionLabel="All Colleges"
                placeholder="Filter by college..."
                label="Select College"
                className="[&>button]:h-[44px] sm:[&>button]:h-[52px]"
              />
            </div>

            <div className="relative flex-1 min-w-0 w-full">
              <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#667085]" />
              <input
                type="text"
                value={courseSearch}
                onChange={(e) => setCourseSearch(e.target.value)}
                placeholder="Search programmes by name (e.g. Computer Science, Botany) or code (BCA, MCA)..."
                className="h-[44px] sm:h-[52px] w-full rounded-lg border border-[#D9DEE5] bg-white pl-10 pr-10 font-sans text-xs sm:text-sm text-[#081C2C] placeholder:text-[#98A2B3] shadow-xs focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 transition-all"
              />
              {courseSearch && (
                <button
                  type="button"
                  onClick={() => setCourseSearch("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#667085] hover:text-[#081C2C] cursor-pointer"
                  aria-label="Clear programme search"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>

          {/* Category tabs */}
          <div className="mt-4 sm:mt-6 flex flex-wrap gap-1.5 sm:gap-2 w-full">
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
                  className={`rounded-lg px-2.5 py-1.5 sm:px-3.5 sm:py-2 font-sans text-[11px] sm:text-xs font-semibold transition-all min-h-[36px] ${
                    isActive
                      ? "bg-[#081C2C] text-white shadow-paper"
                      : "border border-[#D9DEE5] bg-white text-[#4B5563] hover:border-[#081C2C] hover:text-[#081C2C] shadow-2xs cursor-pointer"
                  }`}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>

          {/* Semester quick filter pills */}
          <div className="mt-2.5 sm:mt-3 flex flex-wrap items-center gap-1 sm:gap-1.5 w-full">
            <span className="font-mono text-[11px] sm:text-xs font-bold text-[#667085] uppercase tracking-wider mr-1">
              Semester:
            </span>
            {[
              { value: "", label: "All Semesters" },
              { value: "1", label: "Sem 1" },
              { value: "2", label: "Sem 2" },
              { value: "3", label: "Sem 3" },
              { value: "4", label: "Sem 4" },
              { value: "5", label: "Sem 5" },
              { value: "6", label: "Sem 6" },
              { value: "7", label: "Sem 7" },
              { value: "8", label: "Sem 8" },
            ].map((sem) => {
              const isActive = selectedSemester === sem.value;
              return (
                <button
                  key={sem.value || "all"}
                  type="button"
                  onClick={() => {
                    const next = new URLSearchParams(searchParams);
                    if (!sem.value) {
                      next.delete("semester");
                    } else {
                      next.set("semester", sem.value);
                    }
                    setSearchParams(next, { replace: true });
                  }}
                  className={`rounded-md px-2.5 py-1 font-mono text-xs font-semibold transition-all cursor-pointer ${
                    isActive
                      ? "bg-[#2563EB] text-white shadow-xs"
                      : "border border-[#D9DEE5] bg-white text-[#4B5563] hover:border-[#2563EB] hover:text-[#2563EB]"
                  }`}
                >
                  {sem.label}
                </button>
              );
            })}
            {selectedSemester && (
              <button
                type="button"
                onClick={() => {
                  const next = new URLSearchParams(searchParams);
                  next.delete("semester");
                  setSearchParams(next, { replace: true });
                }}
                className="inline-flex items-center gap-1 text-xs font-mono text-[#DC2626] hover:underline ml-1 cursor-pointer"
              >
                <X className="h-3 w-3" /> Clear Sem
              </button>
            )}
          </div>
        </Container>
      </section>

      {/* Main Directory Section */}
      <Container className="max-w-7xl py-10 sm:py-14">
        {/* Section Heading & Count */}
        <div className="mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-3 border-b border-[#D9DEE5] pb-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#081C2C]">
              {courseSearch ? "Search Results" : activeCategoryMeta.label}
            </h2>
            <p className="mt-1 text-xs sm:text-sm text-[#667085]">
              {courseSearch
                ? `Showing programmes matching "${courseSearch}" in ${activeCategoryMeta.label.toLowerCase()}`
                : activeCategoryMeta.description}
            </p>
          </div>
          <div className="flex items-center gap-2">
            {courseSearch && (
              <button
                type="button"
                onClick={() => setCourseSearch("")}
                className="font-mono text-xs font-semibold text-[#2563EB] hover:text-[#1D4ED8] transition-colors cursor-pointer mr-2"
              >
                Clear Search
              </button>
            )}
            <div className="font-mono text-xs font-bold text-[#2563EB] uppercase tracking-wider">
              {filteredCourses.length > 20 ? (
                <>Showing {Math.min(visibleCount, filteredCourses.length)} of {filteredCourses.length} Programmes</>
              ) : (
                <>{filteredCourses.length} {filteredCourses.length === 1 ? "Programme" : "Programmes"} found</>
              )}
            </div>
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
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-12 text-center shadow-paper space-y-3">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-amber-50 text-amber-600 border border-amber-200">
              <Search className="h-5 w-5" />
            </div>
            <h3 className="text-base font-bold text-[#081C2C]">
              {courseSearch
                ? `No programmes found matching "${courseSearch}"`
                : `No programmes catalogued in ${activeCategoryMeta.label}`}
            </h3>
            <p className="font-mono text-xs text-[#667085] max-w-md mx-auto">
              {courseSearch
                ? "Try searching with a shorter keyword or switch category to 'All Programmes'."
                : "Check back soon as new autonomous curricula are catalogued."}
            </p>
            {courseSearch && (
              <div className="pt-2">
                <button
                  type="button"
                  onClick={() => setCourseSearch("")}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#081C2C] px-4 py-2 font-mono text-xs font-bold text-white hover:bg-[#2563EB] transition-colors cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>Clear Search Query</span>
                </button>
              </div>
            )}
          </div>
        ) : (
          /* Section 9: 2-Column Editorial Directory Layout */
          <>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-1">
              {filteredCourses.slice(0, visibleCount).map((c, index) => {
                const count = courseCounts[c.id] ?? 0;
                const formattedIndex = String(index + 1).padStart(2, "0");
                const colSlug =
                  c.collegeSlug ||
                  (typeof c.college === "object" && (c.college as any)?.slug) ||
                  "mpc-autonomous-college";
                const collegeDisplayName =
                  c.collegeName ||
                  (typeof c.college === "object" ? (c.college as any)?.name : null) ||
                  (colSlug === "nc-autonomous-college" ? "NC Autonomous College" : "MPC Autonomous College");
                const courseTarget = routes.collegeCourse(colSlug, c.slug || c.id);

                return (
                  <div
                    key={c.id}
                    role="link"
                    tabIndex={0}
                    aria-label={`Browse all ${c.code} (${c.name}) question papers`}
                    onClick={(e) => {
                      if ((e.target as HTMLElement).closest("a, button")) return;
                      navigate(courseTarget);
                    }}
                    onKeyDown={(e) => {
                      if (e.target !== e.currentTarget) return;
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        navigate(courseTarget);
                      }
                    }}
                    className="group relative border-b border-[#D9DEE5] py-3.5 sm:py-7 transition-all hover:border-[#2563EB] cursor-pointer hover:bg-white/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:rounded-xl px-2 -mx-2"
                  >
                    <div className="flex items-start justify-between gap-3 sm:gap-4">
                      {/* Index + Course Details */}
                      <div className="flex items-start gap-2.5 sm:gap-5 min-w-0">
                        {/* Monospace editorial numbering 01, 02... */}
                        <span className="font-mono text-xs sm:text-base font-bold text-[#2563EB] shrink-0 pt-0.5">
                          {formattedIndex}
                        </span>

                        <div className="min-w-0">
                          {/* Course Code */}
                          <h3 className="font-mono text-base sm:text-xl font-extrabold tracking-tight text-[#081C2C] group-hover:text-[#2563EB] transition-colors">
                            {c.code}
                          </h3>

                          {/* Full Degree Name */}
                          <p className="text-xs sm:text-base text-[#4B5563] mt-0.5 font-medium leading-snug">
                            {c.name}
                          </p>

                          {/* Paper count and college badge */}
                          <div className="mt-1.5 sm:mt-2 flex flex-wrap items-center gap-1.5 sm:gap-2 font-mono text-[11px] sm:text-xs text-[#667085]">
                            <span className="font-bold text-[#081C2C]">
                              {count > 0 ? `${count} Papers` : "Archive Seeded"}
                            </span>
                            <span>·</span>
                            <span>{c.semesters} Semesters</span>
                            {c.mode && (
                              <>
                                <span>·</span>
                                <span className="text-[#2563EB] font-medium">{c.mode}</span>
                              </>
                            )}
                            <span>·</span>
                            <span className="text-[#667085] font-semibold">{collegeDisplayName}</span>
                          </div>

                          {/* Direct Semester Quick Links */}
                          <div className="mt-2 sm:mt-3.5 flex flex-wrap items-center gap-1 sm:gap-1.5">
                            {Array.from({ length: c.semesters || 6 }, (_, i) => (
                              <Link
                                key={i}
                                to={routes.collegeCourseSemester(colSlug, c.slug || c.id, i + 1)}
                                onClick={(e) => e.stopPropagation()}
                                className="relative z-10 rounded border border-[#D9DEE5] bg-white px-1.5 sm:px-2 py-0.5 font-mono text-[10px] sm:text-[11px] font-semibold text-[#081C2C] hover:border-[#2563EB] hover:bg-blue-50 hover:text-[#2563EB] transition-colors shadow-2xs"
                                title={`View ${c.code} Semester ${i + 1} papers`}
                              >
                                Sem {i + 1}
                              </Link>
                            ))}
                          </div>
                        </div>
                      </div>

                      {/* Right Arrow Navigation Indicator */}
                      <div
                        className="shrink-0 p-1 sm:p-2 text-[#98A2B3] group-hover:text-[#2563EB] group-hover:translate-x-1 transition-all"
                        aria-hidden="true"
                      >
                        <ArrowRight className="h-4 w-4 sm:h-5 sm:w-5" />
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Show More Pagination Button */}
            {filteredCourses.length > visibleCount && (
              <div className="mt-10 flex flex-col items-center justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setVisibleCount((prev) => prev + 20)}
                  className="group inline-flex items-center gap-2 rounded-xl bg-[#081C2C] px-6 py-3 font-mono text-xs sm:text-sm font-bold text-white shadow-paper hover:bg-[#2563EB] transition-all cursor-pointer min-h-[44px]"
                >
                  <span>SHOW MORE PROGRAMMES</span>
                  <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-mono font-bold">
                    +{Math.min(20, filteredCourses.length - visibleCount)}
                  </span>
                </button>
                <p className="font-mono text-[11px] text-[#667085]">
                  Showing {Math.min(visibleCount, filteredCourses.length)} of {filteredCourses.length} programmes
                </p>
              </div>
            )}
          </>
        )}
      </Container>
    </Page>
  );
}
