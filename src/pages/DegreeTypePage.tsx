import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Building2,
  GraduationCap,
  Home,
  Layers,
  Search,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Container, Page } from "@/components/Layout";
import { CourseCardSkeleton, ErrorState } from "@/components/States";
import { routes } from "@/config/routes";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useQuery } from "@/hooks/useQuery";
import { normalizeError } from "@/lib/errorHandler";
import { getPublicDegreeTypeDetails } from "@/services/api";

export default function DegreeTypePage() {
  const { collegeSlug = "", degreeSlug = "" } = useParams<{
    collegeSlug: string;
    degreeSlug: string;
  }>();
  const navigate = useNavigate();
  const [courseFilter, setCourseFilter] = useState("");

  const detailsQuery = useQuery(
    () => getPublicDegreeTypeDetails({ collegeSlug, degreeSlug }),
    [collegeSlug, degreeSlug]
  );
  const data = detailsQuery.data;
  const college = data?.college;
  const degree = data?.degree;
  const streams = data?.streams ?? [];
  const courses = data?.courses ?? [];

  usePageMeta(
    degree && college
      ? `${degree.name} Programmes | ${college.name}`
      : "Degree Programmes | MPC Questions",
    degree && college
      ? `Browse ${degree.name} academic streams and course question papers at ${college.name}.`
      : "Explore degree programmes and courses.",
    undefined,
    { isLoading: detailsQuery.loading }
  );

  const filteredCourses = useMemo(() => {
    if (!courseFilter.trim()) return courses;
    const q = courseFilter.toLowerCase().trim();
    return courses.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        (c.code && c.code.toLowerCase().includes(q)) ||
        (c.slug && c.slug.toLowerCase().includes(q)) ||
        (c.mode && c.mode.toLowerCase().includes(q))
    );
  }, [courses, courseFilter]);

  if (detailsQuery.loading) {
    return (
      <Page>
        <Container className="max-w-7xl py-12">
          <div className="space-y-6">
            <div className="h-6 w-36 bg-gray-200 rounded animate-pulse" />
            <div className="h-10 w-96 bg-gray-200 rounded animate-pulse" />
            <div className="grid gap-4 mt-8 md:grid-cols-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <CourseCardSkeleton key={i} />
              ))}
            </div>
          </div>
        </Container>
      </Page>
    );
  }

  if (detailsQuery.error || !data || !college || !degree) {
    return (
      <Page>
        <Container className="max-w-xl py-16 text-center">
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-8 shadow-paper">
            <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-lg bg-[#F7F7F4] text-[#667085]">
              <GraduationCap className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold text-[#081C2C]">Degree Type Not Found</h1>
            <p className="mt-2 text-xs text-[#667085] leading-relaxed">
              We couldn&apos;t find this degree category for {collegeSlug}. It may not be enabled or the link may be incorrect.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Link
                to={routes.college(collegeSlug)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#081C2C] px-4 py-2 font-mono text-xs font-bold text-white hover:bg-[#2563EB] transition-colors shadow-2xs"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>BACK</span>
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
              <span className="text-[#081C2C] font-bold uppercase">{degree.name}</span>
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
              <span>{college.shortName}</span>
              <span className="text-[#CBD5E1]">|</span>
              <span className="text-[#667085]">{degree.name} DEGREE CURRICULUM</span>
            </div>

            <h1 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#081C2C]">
              {degree.name} Programmes
            </h1>

            <p className="mt-2 sm:mt-3 text-xs sm:text-lg text-[#4B5563] leading-relaxed">
              Explore academic streams, branches, and degree courses under {degree.name} at {college.name}.
            </p>

            <div className="mt-3 sm:mt-4 flex flex-wrap items-center gap-2 sm:gap-3 font-mono text-[11px] sm:text-xs text-[#667085]">
              <span className="font-bold text-[#081C2C]">{streams.length} Academic Streams</span>
              <span>·</span>
              <span className="font-bold text-[#2563EB]">{courses.length} Degree Courses</span>
            </div>
          </div>
        </Container>
      </section>

      {/* Available Academic Streams Section */}
      <Container className="max-w-7xl py-6 sm:py-14">
        <div className="mb-5 sm:mb-8 border-b border-[#D9DEE5] pb-3 sm:pb-4">
          <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#081C2C]">
            Academic Streams / Categories
          </h2>
          <p className="mt-0.5 sm:mt-1 text-xs sm:text-sm text-[#667085]">
            Select an academic stream to view courses belonging to that branch.
          </p>
        </div>

        {streams.length === 0 ? (
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-6 sm:p-8 text-center text-xs sm:text-sm text-[#667085]">
            <p>No specific streams configured for this degree type.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-5">
            {streams.map((stream) => {
              const streamTarget = routes.collegeStream(
                college.slug || college.id,
                degree.slug || degree.id,
                stream.slug || stream.id
              );

              return (
                <Link
                  key={stream.id}
                  to={streamTarget}
                  className="group rounded-xl sm:rounded-2xl border border-[#D9DEE5] bg-white p-3.5 sm:p-5 shadow-paper hover:border-[#2563EB] transition-all flex flex-col justify-between"
                >
                  <div>
                    <span className="inline-block rounded bg-blue-50 text-[#2563EB] px-2 py-0.5 font-mono text-[10px] sm:text-[11px] font-bold mb-1.5 sm:mb-2">
                      STREAM
                    </span>
                    <h3 className="text-base sm:text-lg font-bold text-[#081C2C] group-hover:text-[#2563EB] transition-colors">
                      {stream.name}
                    </h3>
                    <p className="mt-0.5 sm:mt-1 font-mono text-[11px] sm:text-xs text-[#667085]">
                      {stream.courseCount} {stream.courseCount === 1 ? "Course" : "Courses"}
                    </p>
                  </div>

                  <div className="mt-3 sm:mt-4 pt-2.5 sm:pt-3 border-t border-[#F1F3F5] flex items-center justify-between text-xs font-mono font-bold text-[#2563EB]">
                    <span>VIEW STREAM</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </div>
                </Link>
              );
            })}
          </div>
        )}

        {/* All Courses Under This Degree */}
        <div className="mt-8 sm:mt-14 border-t border-[#D9DEE5] pt-6 sm:pt-10">
          <div className="mb-4 sm:mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#081C2C]">
                {degree.name} Courses ({filteredCourses.length})
              </h2>
              <p className="mt-0.5 sm:mt-1 text-xs sm:text-sm text-[#667085]">
                Complete listing of {degree.name} programmes at {college.name}.
              </p>
            </div>

            {/* In-Degree Course Search */}
            <div className="relative max-w-xs w-full">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#667085]" />
              <input
                type="text"
                value={courseFilter}
                onChange={(e) => setCourseFilter(e.target.value)}
                placeholder="Filter courses..."
                className="h-9 w-full rounded-lg border border-[#D9DEE5] bg-white pl-9 pr-3 font-sans text-xs text-[#081C2C] placeholder:text-[#98A2B3] focus:border-[#2563EB] focus:outline-none"
              />
            </div>
          </div>

          {filteredCourses.length === 0 ? (
            <div className="rounded-2xl border border-[#D9DEE5] bg-white p-6 sm:p-8 text-center text-xs sm:text-sm text-[#667085]">
              <p>No courses match your filter.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-12 gap-y-1">
              {filteredCourses.map((c, index) => {
                const formattedIndex = String(index + 1).padStart(2, "0");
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
                          {formattedIndex}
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
        </div>
      </Container>
    </Page>
  );
}
