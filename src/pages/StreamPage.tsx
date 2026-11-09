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
import { getPublicStreamDetails } from "@/services/api";

export default function StreamPage() {
  const {
    collegeSlug = "",
    degreeSlug,
    streamSlug = "",
  } = useParams<{
    collegeSlug: string;
    degreeSlug?: string;
    streamSlug: string;
  }>();

  const navigate = useNavigate();
  const [courseFilter, setCourseFilter] = useState("");

  const detailsQuery = useQuery(
    () => getPublicStreamDetails({ collegeSlug, degreeSlug, streamSlug }),
    [collegeSlug, degreeSlug, streamSlug]
  );

  const data = detailsQuery.data;
  const college = data?.college;
  const degree = data?.degree;
  const stream = data?.stream;
  const courses = data?.courses ?? [];

  usePageMeta(
    stream && college
      ? `${stream.name} Courses | ${college.name}`
      : "Academic Stream | MPC Questions",
    stream && college
      ? `Explore ${stream.name} courses and previous-year examination papers for ${degree?.name || ""} students at ${college.name}.`
      : "Browse academic stream courses.",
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
        (c.slug && c.slug.toLowerCase().includes(q))
    );
  }, [courses, courseFilter]);

  if (detailsQuery.loading) {
    return (
      <Page>
        <Container className="max-w-7xl py-12">
          <div className="space-y-6">
            <div className="h-6 w-36 bg-gray-200 rounded animate-pulse" />
            <div className="h-10 w-96 bg-gray-200 rounded animate-pulse" />
            <div className="grid gap-4 mt-8 md:grid-cols-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <CourseCardSkeleton key={i} />
              ))}
            </div>
          </div>
        </Container>
      </Page>
    );
  }

  if (detailsQuery.error || !data || !college || !stream) {
    return (
      <Page>
        <Container className="max-w-xl py-16 text-center">
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-8 shadow-paper">
            <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-lg bg-[#F7F7F4] text-[#667085]">
              <Layers className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold text-[#081C2C]">Stream Not Found</h1>
            <p className="mt-2 text-xs text-[#667085] leading-relaxed">
              We couldn&apos;t find this academic stream for {collegeSlug}. It may not exist or the link may be incorrect.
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

  const backTarget = degreeSlug
    ? routes.collegeDegree(college.slug || college.id, degreeSlug)
    : routes.college(college.slug || college.id);

  return (
    <Page>
      {/* Editorial Header */}
      <section className="border-b border-[#D9DEE5] bg-[#F7F7F4] py-6 sm:py-14 bg-archive-grid">
        <Container className="max-w-7xl">
          {/* Breadcrumb Navigation */}
          <div className="flex items-center justify-between gap-3 sm:gap-4 mb-4 sm:mb-6">
            <nav className="flex items-center gap-1.5 sm:gap-2 text-[10px] sm:text-xs font-mono font-semibold text-[#667085] overflow-x-auto no-scrollbar" aria-label="Breadcrumb">
              <Link to={routes.home()} className="inline-flex items-center gap-1 hover:text-[#2563EB] transition-colors shrink-0">
                <Home className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                <span>HOME</span>
              </Link>
              <span>/</span>
              <Link to={routes.colleges()} className="hover:text-[#2563EB] transition-colors shrink-0">
                <span className="sm:hidden">CLG</span>
                <span className="hidden sm:inline">COLLEGES</span>
              </Link>
              <span>/</span>
              <Link to={routes.college(college.slug || college.id)} className="hover:text-[#2563EB] transition-colors uppercase shrink-0">
                {college.shortName}
              </Link>
              {degree && (
                <>
                  <span>/</span>
                  <Link
                    to={routes.collegeDegree(college.slug || college.id, degree.slug || degree.id)}
                    className="hover:text-[#2563EB] transition-colors uppercase shrink-0"
                  >
                    {degree.name}
                  </Link>
                </>
              )}
              <span>/</span>
              <span className="text-[#081C2C] font-bold uppercase shrink-0">{stream.name}</span>
            </nav>

            <button
              type="button"
              onClick={() => navigate(backTarget)}
              className="group inline-flex items-center gap-1 sm:gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-2.5 py-1 sm:px-3 sm:py-1.5 font-mono text-[11px] sm:text-xs font-bold text-[#081C2C] shadow-2xs hover:bg-[#F1F3F5] hover:text-[#2563EB] transition-all cursor-pointer shrink-0 min-h-[34px] sm:min-h-0"
              title="Return"
            >
              <ArrowLeft className="h-3 w-3 sm:h-3.5 sm:w-3.5 transition-transform group-hover:-translate-x-0.5" />
              <span>BACK</span>
            </button>
          </div>

          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-1.5 sm:gap-2 rounded-md border border-[#D9DEE5] bg-white px-2.5 py-0.5 sm:px-3 sm:py-1 font-mono text-[11px] sm:text-xs font-bold text-[#081C2C] shadow-2xs mb-3 sm:mb-4">
              <span className="text-[#2563EB]">●</span>
              <span>{college.shortName}</span>
              {degree && (
                <>
                  <span className="text-[#CBD5E1]">|</span>
                  <span>{degree.name}</span>
                </>
              )}
              <span className="text-[#CBD5E1]">|</span>
              <span className="text-[#667085]">{stream.name.toUpperCase()} STREAM</span>
            </div>

            <h1 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#081C2C] leading-tight">
              {stream.name} Courses
            </h1>

            <p className="mt-2 sm:mt-3 text-xs sm:text-lg leading-relaxed text-[#4B5563]">
              Explore degree courses, syllabus, and archived examination question papers under the {stream.name} branch at {college.name}.
            </p>

            <div className="mt-3 sm:mt-4 flex items-center gap-2.5 sm:gap-3 font-mono text-[11px] sm:text-xs text-[#667085]">
              <span className="font-bold text-[#2563EB]">{courses.length} {courses.length === 1 ? "Programme" : "Programmes"} catalogued</span>
            </div>
          </div>
        </Container>
      </section>

      {/* Courses List */}
      <Container className="max-w-7xl py-6 sm:py-14">
        <div className="mb-5 sm:mb-8 flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 border-b border-[#D9DEE5] pb-3.5 sm:pb-4">
          <div>
            <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-[#081C2C]">
              Available Programmes ({filteredCourses.length})
            </h2>
            <p className="mt-0.5 sm:mt-1 text-xs sm:text-sm text-[#667085]">
              Select a programme to view semester-wise question papers.
            </p>
          </div>

          {/* Search within stream */}
          <div className="relative max-w-xs w-full">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#667085]" />
            <input
              type="text"
              value={courseFilter}
              onChange={(e) => setCourseFilter(e.target.value)}
              placeholder="Search programmes..."
              className="h-9 sm:h-10 w-full rounded-lg border border-[#D9DEE5] bg-white pl-9 pr-3 font-sans text-xs text-[#081C2C] placeholder:text-[#98A2B3] focus:border-[#2563EB] focus:outline-none"
            />
          </div>
        </div>

        {filteredCourses.length === 0 ? (
          <div className="rounded-xl sm:rounded-2xl border border-[#D9DEE5] bg-white p-6 sm:p-12 text-center shadow-paper space-y-2.5 sm:space-y-3">
            <BookOpen className="mx-auto h-8 w-8 sm:h-10 sm:w-10 text-[#98A2B3]" />
            <h3 className="text-sm sm:text-base font-bold text-[#081C2C]">No programmes found</h3>
            <p className="font-mono text-xs text-[#667085] max-w-md mx-auto">
              {courseFilter
                ? `No programmes match "${courseFilter}".`
                : "No active courses are currently catalogued in this stream."}
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
            {filteredCourses.map((c, idx) => {
              const formattedIdx = String(idx + 1).padStart(2, "0");
              const courseTarget = routes.collegeCourse(college.slug || college.id, c.slug || c.id);

              return (
                <Link
                  key={c.id}
                  to={courseTarget}
                  className="group rounded-xl sm:rounded-2xl border border-[#D9DEE5] bg-white p-3.5 sm:p-5 shadow-paper hover:border-[#2563EB] transition-all flex items-start justify-between min-h-[44px]"
                >
                  <div className="flex items-start gap-2.5 sm:gap-4">
                    <span className="font-mono text-xs sm:text-sm font-bold text-[#2563EB] pt-0.5">
                      {formattedIdx}
                    </span>

                    <div>
                      <div className="flex items-center gap-1.5 sm:gap-2 mb-0.5 sm:mb-1">
                        <span className="font-mono text-sm sm:text-base font-extrabold text-[#081C2C] group-hover:text-[#2563EB] transition-colors">
                          {c.code}
                        </span>
                        {c.mode && (
                          <span className="font-mono text-[9px] sm:text-[10px] text-[#667085] bg-[#F1F3F5] px-1.5 py-0.5 rounded">
                            {c.mode}
                          </span>
                        )}
                      </div>

                      <h3 className="text-xs sm:text-sm font-semibold text-[#4B5563] leading-snug">
                        {c.name}
                      </h3>

                      <p className="mt-1 sm:mt-2 font-mono text-[11px] sm:text-xs text-[#667085]">
                        {c.semesters} Semesters
                      </p>
                    </div>
                  </div>

                  <ArrowRight className="h-4 w-4 sm:h-5 sm:w-5 text-[#98A2B3] group-hover:text-[#2563EB] group-hover:translate-x-1 transition-all shrink-0 ml-3 sm:ml-4 pt-0.5 sm:pt-1" />
                </Link>
              );
            })}
          </div>
        )}
      </Container>
    </Page>
  );
}
