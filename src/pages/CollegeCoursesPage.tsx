import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Building2,
  Filter,
  Home,
  Layers,
  Search,
  X,
} from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Container, Page } from "@/components/Layout";
import { CourseCardSkeleton, ErrorState } from "@/components/States";
import { routes } from "@/config/routes";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useQuery } from "@/hooks/useQuery";
import { normalizeError } from "@/lib/errorHandler";
import { getPublicCollegeCourses } from "@/services/api";

export default function CollegeCoursesPage() {
  const { collegeSlug = "" } = useParams<{ collegeSlug: string }>();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const selectedDegree = searchParams.get("degree") || "all";
  const selectedStream = searchParams.get("stream") || "all";
  const [searchKeyword, setSearchKeyword] = useState("");

  const coursesQuery = useQuery(
    () =>
      getPublicCollegeCourses({
        collegeSlug,
        degreeSlug: selectedDegree,
        streamSlug: selectedStream,
        search: searchKeyword,
      }),
    [collegeSlug, selectedDegree, selectedStream, searchKeyword]
  );

  const data = coursesQuery.data;
  const college = data?.college;
  const courses = data?.courses ?? [];
  const degrees = data?.degrees ?? [];
  const streams = data?.streams ?? [];

  usePageMeta(
    college
      ? `Courses & Programmes | ${college.name}`
      : "College Courses | MPC Questions",
    college
      ? `Browse all degree programmes and courses at ${college.name}. Access archived semester question papers.`
      : "Explore college courses and examination archives.",
    undefined,
    { isLoading: coursesQuery.loading }
  );

  const updateParam = (key: string, val: string) => {
    const next = new URLSearchParams(searchParams);
    if (!val || val === "all") {
      next.delete(key);
    } else {
      next.set(key, val);
    }
    setSearchParams(next, { replace: true });
  };

  if (coursesQuery.loading) {
    return (
      <Page>
        <Container className="max-w-7xl py-12">
          <div className="space-y-6">
            <div className="h-6 w-36 bg-gray-200 rounded animate-pulse" />
            <div className="h-10 w-96 bg-gray-200 rounded animate-pulse" />
            <div className="grid gap-4 mt-8 md:grid-cols-2">
              {Array.from({ length: 6 }).map((_, i) => (
                <CourseCardSkeleton key={i} />
              ))}
            </div>
          </div>
        </Container>
      </Page>
    );
  }

  if (coursesQuery.error || !data || !college) {
    return (
      <Page>
        <Container className="max-w-xl py-16 text-center">
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-8 shadow-paper">
            <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-lg bg-[#F7F7F4] text-[#667085]">
              <Building2 className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold text-[#081C2C]">College Not Found</h1>
            <p className="mt-2 text-xs text-[#667085] leading-relaxed">
              We couldn&apos;t load courses for this college. Please check the URL or return to colleges list.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Link
                to={routes.colleges()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#081C2C] px-4 py-2 font-mono text-xs font-bold text-white hover:bg-[#2563EB] transition-colors shadow-2xs"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>All Colleges</span>
              </Link>
            </div>
          </div>
        </Container>
      </Page>
    );
  }

  return (
    <Page>
      {/* Editorial Header */}
      <section className="border-b border-[#D9DEE5] bg-[#F7F7F4] py-6 sm:py-14 bg-archive-grid">
        <Container className="max-w-7xl">
          {/* Breadcrumb Navigation */}
          <div className="flex items-center justify-between gap-4 mb-4 sm:mb-6">
            <nav className="flex items-center gap-1.5 sm:gap-2 text-[10px] sm:text-xs font-mono font-semibold text-[#667085] flex-wrap" aria-label="Breadcrumb">
              <Link to={routes.home()} className="inline-flex items-center gap-1 sm:gap-1.5 hover:text-[#2563EB] transition-colors">
                <Home className="h-3.5 w-3.5" />
                <span>HOME</span>
              </Link>
              <span>/</span>
              <Link to={routes.colleges()} className="hover:text-[#2563EB] transition-colors">
                <span className="sm:hidden">CLG</span>
                <span className="hidden sm:inline">COLLEGES</span>
              </Link>
              <span>/</span>
              <Link to={routes.college(college.slug || college.id)} className="hover:text-[#2563EB] transition-colors uppercase">
                {college.shortName}
              </Link>
              <span>/</span>
              <span className="text-[#081C2C] font-bold">
                <span className="sm:hidden">CRS</span>
                <span className="hidden sm:inline">COURSES</span>
              </span>
            </nav>

            <button
              type="button"
              onClick={() => {
                if (window.history.state && typeof window.history.state.idx === "number" && window.history.state.idx > 0) {
                  navigate(-1);
                } else {
                  navigate(routes.college(college.slug || college.id));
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
            <div className="inline-flex items-center gap-2 rounded-md border border-[#D9DEE5] bg-white px-2.5 py-0.5 sm:px-3 sm:py-1 font-mono text-[10px] sm:text-xs font-bold text-[#081C2C] shadow-2xs mb-2.5 sm:mb-4">
              <span className="text-[#2563EB]">●</span>
              <span>{college.shortName} ARCHIVE</span>
              <span className="text-[#CBD5E1]">|</span>
              <span className="text-[#667085]">PROGRAMMES DIRECTORY</span>
            </div>

            <h1 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#081C2C]">
              {college.name} Courses
            </h1>

            <p className="mt-2 sm:mt-3 text-xs sm:text-lg text-[#4B5563] leading-relaxed">
              Explore degree tracks, semesters, and previous-year question papers for {college.name}.
            </p>

            {/* Keyword Search */}
            <div className="relative mt-4 sm:mt-6 max-w-xl">
              <Search className="pointer-events-none absolute left-3.5 sm:left-4 top-1/2 h-3.5 sm:h-4 w-3.5 sm:w-4 -translate-y-1/2 text-[#667085]" />
              <input
                type="text"
                value={searchKeyword}
                onChange={(e) => setSearchKeyword(e.target.value)}
                placeholder="Search programmes by name or code (e.g. BCA, Physics, MCA)..."
                className="h-10 sm:h-11 w-full rounded-xl border border-[#D9DEE5] bg-white pl-9 sm:pl-10 pr-9 sm:pr-10 font-sans text-xs sm:text-sm text-[#081C2C] placeholder:text-[#98A2B3] shadow-paper focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 transition-all"
              />
              {searchKeyword && (
                <button
                  type="button"
                  onClick={() => setSearchKeyword("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#667085] hover:text-[#081C2C] cursor-pointer"
                  title="Clear search"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Degree Filter Tabs */}
            {degrees.length > 0 && (
              <div className="mt-4 sm:mt-6 flex flex-wrap gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={() => updateParam("degree", "all")}
                  className={`rounded-lg px-2.5 py-1 sm:px-3.5 sm:py-1.5 font-mono text-[11px] sm:text-xs font-bold transition-all min-h-[34px] ${
                    selectedDegree === "all"
                      ? "bg-[#081C2C] text-white shadow-paper"
                      : "border border-[#D9DEE5] bg-white text-[#4B5563] hover:border-[#081C2C] hover:text-[#081C2C] shadow-2xs cursor-pointer"
                  }`}
                >
                  All Degrees
                </button>
                {degrees.map((d) => {
                  const isActive = selectedDegree === d.slug;
                  return (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => updateParam("degree", d.slug || d.id)}
                      className={`rounded-lg px-2.5 py-1 sm:px-3.5 sm:py-1.5 font-mono text-[11px] sm:text-xs font-bold transition-all min-h-[34px] ${
                        isActive
                          ? "bg-[#081C2C] text-white shadow-paper"
                          : "border border-[#D9DEE5] bg-white text-[#4B5563] hover:border-[#081C2C] hover:text-[#081C2C] shadow-2xs cursor-pointer"
                      }`}
                    >
                      {d.name}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </Container>
      </section>

      {/* Courses List */}
      <Container className="max-w-7xl py-10 sm:py-14">
        {/* Stream Filter Pills */}
        {streams.length > 0 && (
          <div className="mb-8 flex flex-wrap items-center gap-2">
            <span className="font-mono text-xs font-semibold text-[#667085] mr-1">
              Stream / Category:
            </span>
            <button
              type="button"
              onClick={() => updateParam("stream", "all")}
              className={`rounded-md px-2.5 py-1 font-mono text-xs font-bold transition-all ${
                selectedStream === "all"
                  ? "bg-[#2563EB] text-white shadow-2xs"
                  : "border border-[#D9DEE5] bg-white text-[#4B5563] hover:border-[#081C2C] shadow-2xs cursor-pointer"
              }`}
            >
              All Streams
            </button>
            {streams.map((s) => {
              const isActive = selectedStream === s.slug;
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => updateParam("stream", s.slug || s.id)}
                  className={`rounded-md px-2.5 py-1 font-mono text-xs font-bold transition-all ${
                    isActive
                      ? "bg-[#2563EB] text-white shadow-2xs"
                      : "border border-[#D9DEE5] bg-white text-[#4B5563] hover:border-[#081C2C] shadow-2xs cursor-pointer"
                  }`}
                >
                  {s.name}
                </button>
              );
            })}
          </div>
        )}

        {/* Results Header */}
        <div className="mb-6 flex items-center justify-between border-b border-[#D9DEE5] pb-4">
          <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#081C2C]">
            {searchKeyword ? `Search Results` : `Available Courses`}
          </h2>
          <span className="font-mono text-xs font-bold text-[#2563EB] uppercase tracking-wider">
            {courses.length} {courses.length === 1 ? "Programme" : "Programmes"} Listed
          </span>
        </div>

        {courses.length === 0 ? (
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-12 text-center shadow-paper space-y-3">
            <BookOpen className="mx-auto h-10 w-10 text-[#98A2B3]" />
            <h3 className="text-base font-bold text-[#081C2C]">No programmes found</h3>
            <p className="font-mono text-xs text-[#667085] max-w-md mx-auto">
              No courses match your selected filter criteria. Try clearing filters or search query.
            </p>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => {
                  setSearchKeyword("");
                  setSearchParams(new URLSearchParams(), { replace: true });
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#081C2C] px-4 py-2 font-mono text-xs font-bold text-white hover:bg-[#2563EB] transition-colors cursor-pointer"
              >
                <span>Reset All Filters</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-1">
            {courses.map((c, index) => {
              const formattedIdx = String(index + 1).padStart(2, "0");
              const courseTarget = routes.collegeCourse(college.slug || college.id, c.slug || c.id);

              return (
                <Link
                  key={c.id}
                  to={courseTarget}
                  aria-label={`Browse ${c.code} (${c.name}) question papers`}
                  className="group relative border-b border-[#D9DEE5] py-3.5 sm:py-7 transition-all hover:border-[#2563EB] cursor-pointer hover:bg-white/40 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#2563EB] focus-visible:rounded-xl px-2 -mx-2 block"
                >
                  <div className="flex items-start justify-between gap-3 sm:gap-4">
                    {/* Index + Course Details */}
                    <div className="flex items-start gap-2.5 sm:gap-5 min-w-0">
                      <span className="font-mono text-xs sm:text-base font-bold text-[#2563EB] shrink-0 pt-0.5">
                        {formattedIdx}
                      </span>

                      <div className="min-w-0">
                        {/* Course Code */}
                        <h3 className="font-mono text-base sm:text-xl font-extrabold tracking-tight text-[#081C2C] group-hover:text-[#2563EB] transition-colors">
                          {c.code}
                        </h3>

                        {/* Full Course Name */}
                        <p className="text-xs sm:text-base text-[#4B5563] mt-0.5 font-medium leading-snug">
                          {c.name}
                        </p>

                        {/* Metadata */}
                        <div className="mt-1 sm:mt-2 flex flex-wrap items-center gap-1.5 sm:gap-2 font-mono text-[11px] sm:text-xs text-[#667085]">
                          <span className="font-bold text-[#081C2C]">
                            {c.semesters} Semesters
                          </span>
                          {c.mode && (
                            <>
                              <span>·</span>
                              <span className="text-[#2563EB] font-medium">{c.mode}</span>
                            </>
                          )}
                          <span>·</span>
                          <span className="text-[#667085] font-semibold">
                            {college.name || "Autonomous"}
                          </span>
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
                </Link>
              );
            })}
          </div>
        )}
      </Container>
    </Page>
  );
}
