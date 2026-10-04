import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Building2,
  FileText,
  GraduationCap,
  Home,
  Layers,
  MapPin,
  Search,
} from "lucide-react";
import { useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Container, Page } from "@/components/Layout";
import { CourseCardSkeleton, ErrorState } from "@/components/States";
import { routes } from "@/config/routes";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useQuery } from "@/hooks/useQuery";
import { normalizeError } from "@/lib/errorHandler";
import { getPublicCollegeOverview } from "@/services/api";

export default function CollegeLandingPage() {
  const { collegeSlug = "" } = useParams<{ collegeSlug: string }>();
  const navigate = useNavigate();
  const [searchInCollege, setSearchInCollege] = useState("");

  const overviewQuery = useQuery(
    () => getPublicCollegeOverview(collegeSlug),
    [collegeSlug]
  );
  const data = overviewQuery.data;
  const college = data?.college;

  usePageMeta(
    college ? `${college.name} Question Papers | MPC Questions` : "College | MPC Questions",
    college
      ? `Browse previous-year question papers, degree programmes, and semester archives for ${college.name}, ${college.city || "Baripada"}.`
      : "Explore college previous-year question papers."
  );

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!college) return;
    const query = searchInCollege.trim();
    if (query) {
      navigate(`/search?college=${college.slug || college.id}&q=${encodeURIComponent(query)}`);
    } else {
      navigate(`/search?college=${college.slug || college.id}`);
    }
  };

  if (overviewQuery.loading) {
    return (
      <Page>
        <Container className="max-w-7xl py-12">
          <div className="space-y-6">
            <div className="h-6 w-36 bg-gray-200 rounded animate-pulse" />
            <div className="h-10 w-96 bg-gray-200 rounded animate-pulse" />
            <div className="h-5 w-64 bg-gray-200 rounded animate-pulse" />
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

  if (overviewQuery.error || !data || !college) {
    return (
      <Page>
        <Container className="max-w-xl py-16 text-center">
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-8 shadow-paper">
            <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-lg bg-[#F7F7F4] text-[#667085]">
              <Building2 className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold text-[#081C2C]">College Not Found</h1>
            <p className="mt-2 text-xs text-[#667085] leading-relaxed">
              We couldn&apos;t find this college. It may have been removed or the link may be incorrect.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Link
                to={routes.colleges()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#081C2C] px-4 py-2 font-mono text-xs font-bold text-white hover:bg-[#2563EB] transition-colors shadow-2xs"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>View All Colleges</span>
              </Link>
            </div>
          </div>
        </Container>
      </Page>
    );
  }

  const locationStr = [college.city, college.district, college.state].filter(Boolean).join(", ") || "Baripada, Mayurbhanj, Odisha";

  return (
    <Page>
      {/* College Hero Header */}
      <section className="border-b border-[#D9DEE5] bg-[#F7F7F4] py-10 sm:py-14 bg-archive-grid">
        <Container className="max-w-7xl">
          {/* Breadcrumb Navigation */}
          <div className="flex items-center justify-between gap-4 mb-6">
            <nav className="flex items-center gap-2 text-xs font-mono font-semibold text-[#667085]" aria-label="Breadcrumb">
              <Link to={routes.home()} className="inline-flex items-center gap-1.5 hover:text-[#2563EB] transition-colors">
                <Home className="h-3.5 w-3.5" />
                <span>HOME</span>
              </Link>
              <span>/</span>
              <Link to={routes.colleges()} className="hover:text-[#2563EB] transition-colors">
                COLLEGES
              </Link>
              <span>/</span>
              <span className="text-[#081C2C] font-bold uppercase">{college.shortName}</span>
            </nav>

            <button
              type="button"
              onClick={() => navigate(routes.colleges())}
              className="group inline-flex items-center gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-3 py-1.5 font-mono text-xs font-bold text-[#081C2C] shadow-2xs hover:bg-[#F1F3F5] hover:text-[#2563EB] transition-all cursor-pointer"
              title="Return to Colleges"
            >
              <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
              <span>ALL COLLEGES</span>
            </button>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-6">
            <div className="max-w-3xl">
              <div className="inline-flex items-center gap-2 rounded-md border border-[#D9DEE5] bg-white px-3 py-1 font-mono text-xs font-bold text-[#081C2C] shadow-2xs mb-4">
                <span className="text-[#2563EB]">●</span>
                <span>{college.shortName} ARCHIVE</span>
                <span className="text-[#CBD5E1]">|</span>
                <span className="text-[#667085]">ACADEMIC STRUCTURE</span>
              </div>

              <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#081C2C]">
                {college.name}
              </h1>

              <p className="mt-2 flex items-center gap-2 font-mono text-xs text-[#667085]">
                <MapPin className="h-3.5 w-3.5 text-[#2563EB]" />
                <span>{locationStr}</span>
              </p>

              <p className="mt-3 text-base text-[#4B5563] sm:text-lg leading-relaxed">
                {college.description || "Browse previous-year question papers, degree offerings, and semester examination records for this institution."}
              </p>

              {/* Scoped Search Box */}
              <form onSubmit={handleSearchSubmit} className="relative mt-6 max-w-xl">
                <Search className="pointer-events-none absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#667085]" />
                <input
                  type="text"
                  value={searchInCollege}
                  onChange={(e) => setSearchInCollege(e.target.value)}
                  placeholder={`Search papers in ${college.shortName} (e.g. BCA, DBMS, Math)...`}
                  className="h-11 w-full rounded-xl border border-[#D9DEE5] bg-white pl-10 pr-24 font-sans text-xs sm:text-sm text-[#081C2C] placeholder:text-[#98A2B3] shadow-paper focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 transition-all"
                />
                <button
                  type="submit"
                  className="absolute right-1.5 top-1.5 bottom-1.5 rounded-lg bg-[#081C2C] px-3.5 font-mono text-xs font-bold text-white hover:bg-[#2563EB] transition-colors cursor-pointer"
                >
                  Search
                </button>
              </form>
            </div>

            {/* Metrics Pill Box */}
            <div className="flex flex-wrap lg:flex-col gap-3 font-mono text-xs">
              <div className="rounded-xl border border-[#D9DEE5] bg-white p-3 shadow-2xs">
                <span className="text-[10px] text-[#667085] uppercase block">Total Courses</span>
                <span className="text-lg font-bold text-[#081C2C]">{data.totalCourses} Programmes</span>
              </div>
              <div className="rounded-xl border border-[#D9DEE5] bg-white p-3 shadow-2xs">
                <span className="text-[10px] text-[#667085] uppercase block">Question Papers</span>
                <span className="text-lg font-bold text-[#2563EB]">{data.totalQuestionPapers} Catalogued</span>
              </div>
            </div>
          </div>
        </Container>
      </section>

      {/* Degree Types Section */}
      <Container className="max-w-7xl py-10 sm:py-14">
        <div className="mb-8 border-b border-[#D9DEE5] pb-4">
          <h2 className="text-2xl font-extrabold tracking-tight text-[#081C2C]">
            Academic Degree Types
          </h2>
          <p className="mt-1 text-xs sm:text-sm text-[#667085]">
            Select a degree category to browse academic streams and associated courses.
          </p>
        </div>

        {data.degrees.length === 0 ? (
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-8 text-center text-sm text-[#667085]">
            <p>No degree categories currently configured for this college.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {data.degrees.map((deg) => {
              const degreeTarget = routes.collegeDegree(college.slug || college.id, deg.slug || deg.id);
              return (
                <Link
                  key={deg.id}
                  to={degreeTarget}
                  className="group rounded-2xl border border-[#D9DEE5] bg-white p-6 shadow-paper hover:border-[#2563EB] transition-all flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between gap-3 mb-3">
                      <span className="rounded-md bg-blue-50 border border-blue-200 px-2.5 py-1 font-mono text-xs font-bold text-[#2563EB]">
                        {deg.name}
                      </span>
                      <span className="font-mono text-xs font-bold text-[#081C2C]">
                        {deg.courseCount} {deg.courseCount === 1 ? "Course" : "Courses"}
                      </span>
                    </div>

                    <h3 className="text-xl font-bold text-[#081C2C] group-hover:text-[#2563EB] transition-colors">
                      {deg.name === "UG"
                        ? "Undergraduate (UG)"
                        : deg.name === "PG"
                        ? "Postgraduate (PG)"
                        : deg.name}
                    </h3>

                    <p className="mt-2 text-xs text-[#667085] leading-relaxed">
                      {deg.description || `Degree coursework and semester archives under ${deg.name}.`}
                    </p>
                  </div>

                  <div className="mt-6 pt-4 border-t border-[#F1F3F5] flex items-center justify-between text-xs font-mono font-bold text-[#2563EB]">
                    <span>EXPLORE {deg.name}</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </div>
                </Link>
              );
            })}
          </div>
        )}

        {/* Popular / Available Courses Preview Section */}
        <div className="mt-14 border-t border-[#D9DEE5] pt-10">
          <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h2 className="text-2xl font-extrabold tracking-tight text-[#081C2C]">
                Available Courses Preview
              </h2>
              <p className="mt-1 text-xs sm:text-sm text-[#667085]">
                Frequently accessed programmes and syllabi at {college.name}.
              </p>
            </div>

            <Link
              to={routes.collegeCourses(college.slug || college.id)}
              className="inline-flex items-center gap-1.5 font-mono text-xs font-bold text-[#2563EB] hover:text-[#1D4ED8] transition-colors"
            >
              <span>View all {data.totalCourses} courses</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {data.popularCourses.length === 0 ? (
            <div className="rounded-2xl border border-[#D9DEE5] bg-white p-8 text-center text-sm text-[#667085]">
              <p>No courses catalogued for this college yet.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {data.popularCourses.map((c) => {
                const courseTarget = routes.collegeCourse(college.slug || college.id, c.slug || c.id);
                return (
                  <Link
                    key={c.id}
                    to={courseTarget}
                    className="group rounded-xl border border-[#D9DEE5] bg-white p-4 shadow-2xs hover:border-[#2563EB] transition-all flex flex-col justify-between"
                  >
                    <div>
                      <span className="font-mono text-xs font-bold text-[#2563EB] block mb-1">
                        {c.code}
                      </span>
                      <h3 className="text-sm font-bold text-[#081C2C] group-hover:text-[#2563EB] transition-colors line-clamp-1">
                        {c.name}
                      </h3>
                      <p className="mt-1 font-mono text-[11px] text-[#667085]">
                        {c.semesters} Semesters {c.mode ? `· ${c.mode}` : ""}
                      </p>
                    </div>

                    <div className="mt-3 pt-2 border-t border-[#F1F3F5] text-right font-mono text-[11px] font-bold text-[#2563EB]">
                      PAPERS →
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
