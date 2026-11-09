import { ArrowLeft, ArrowRight, BookOpen, Calendar, FileText, Home, Layers, Search, UploadCloud, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { Container, Page } from "@/components/Layout";
import { PaperList, PaperRow } from "@/components/PaperRow";
import { CourseCardSkeleton, ErrorState } from "@/components/States";
import { routes } from "@/config/routes";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useQuery } from "@/hooks/useQuery";
import { normalizeError } from "@/lib/errorHandler";
import { getCourse, getCourses, getQuestions } from "@/services/api";
import { cn } from "@/utils/cn";

export default function CourseDetailPage() {
  const navigate = useNavigate();
  const { courseSlug = "" } = useParams<{ courseSlug: string }>();
  const [searchParams, setSearchParams] = useSearchParams();

  const [searchTerm, setSearchTerm] = useState("");
  const selectedSemester = searchParams.get("semester") ? Number(searchParams.get("semester")) : null;

  // 1. Fetch Course metadata
  const courseQuery = useQuery(() => getCourse(courseSlug), [courseSlug]);
  const course = courseQuery.data;

  // 3. Fetch Question Papers belonging to this course
  const papersQuery = useQuery(
    () => (courseSlug ? getQuestions({ course: courseSlug }) : Promise.resolve([])),
    [courseSlug]
  );
  const papers = papersQuery.data ?? [];

  // 4. Fetch all courses for related quick navigation
  const allCoursesQuery = useQuery(getCourses);
  const siblingCourses = (allCoursesQuery.data ?? []).filter((c) => c.id !== courseSlug && c.slug !== courseSlug);

  // Dynamic Page SEO Metadata
  usePageMeta(
    course ? `${course.name} Question Papers | MPC Questions` : "Courses | MPC Questions",
    course
      ? `Browse authentic ${course.name} (${course.code}) question papers by semester, subject, year, and exam type at MPC Autonomous College, Baripada.`
      : "Browse academic course papers and semester archives.",
    course ? `https://mpcquestions.com/colleges/mpc-autonomous-college/courses/${course.slug || course.id}` : undefined
  );

  // Client-side 308 redirect strategy to canonical college course URL
  useEffect(() => {
    if (course) {
      const collegeSlug =
        course.collegeSlug ||
        (course.collegeId === "a58cc112-04d2-46f3-9feb-5149acb9c735" || !course.collegeId
          ? "mpc-autonomous-college"
          : typeof course.college === "string"
            ? course.college.toLowerCase()
            : course.college?.slug || "mpc-autonomous-college");

      const targetPath = selectedSemester
        ? routes.collegeCourseSemester(collegeSlug, course.slug || course.id, selectedSemester)
        : routes.collegeCourse(collegeSlug, course.slug || course.id);

      navigate(targetPath, { replace: true });
    }
  }, [course, selectedSemester, navigate]);

  const breadcrumbJsonLd = useMemo(() => {
    if (!course) return null;
    return {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      "itemListElement": [
        { "@type": "ListItem", "position": 1, "name": "Home", "item": "https://mpcquestions.com/" },
        { "@type": "ListItem", "position": 2, "name": "Courses", "item": "https://mpcquestions.com/courses" },
        { "@type": "ListItem", "position": 3, "name": `${course.code} Question Papers`, "item": `https://mpcquestions.com/courses/${course.slug || course.id}` }
      ]
    };
  }, [course]);

  // Filter papers by selected semester and search term
  const filteredPapers = useMemo(() => {
    return papers.filter((p) => {
      if (selectedSemester !== null && p.semester !== selectedSemester) {
        return false;
      }
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const matchesName = p.paperName?.toLowerCase().includes(q) || p.subject.toLowerCase().includes(q);
        const matchesCode = p.paperCode?.toLowerCase().includes(q);
        const matchesYear = String(p.year).includes(q);
        if (!matchesName && !matchesCode && !matchesYear) return false;
      }
      return true;
    });
  }, [papers, selectedSemester, searchTerm]);

  const handleSelectSemester = (sem: number | null) => {
    const next = new URLSearchParams(searchParams);
    if (sem === null) {
      next.delete("semester");
    } else {
      next.set("semester", String(sem));
    }
    setSearchParams(next);
  };

  if (courseQuery.loading) {
    return (
      <Page>
        <Container className="max-w-7xl py-12">
          <div className="space-y-6">
            <div className="h-6 w-36 bg-gray-200 rounded animate-pulse" />
            <div className="h-10 w-96 bg-gray-200 rounded animate-pulse" />
            <div className="h-5 w-64 bg-gray-200 rounded animate-pulse" />
            <div className="grid gap-4 mt-8">
              {Array.from({ length: 4 }).map((_, i) => (
                <CourseCardSkeleton key={i} />
              ))}
            </div>
          </div>
        </Container>
      </Page>
    );
  }

  if (courseQuery.error) {
    const normalized = normalizeError(courseQuery.error, "course_load");
    return (
      <Page>
        <Container className="max-w-xl py-16 text-center space-y-4">
          <ErrorState
            error={normalized}
            context="course_load"
            onRetry={courseQuery.retry}
          />
          <div className="flex justify-center">
            <Link
              to={routes.courses()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#D9DEE5] bg-white px-4 py-2 font-mono text-xs font-bold text-[#081C2C] hover:bg-[#F1F3F5] transition-colors shadow-2xs"
            >
              <ArrowLeft className="h-3.5 w-3.5 text-[#667085]" />
              <span>Browse All Programmes</span>
            </Link>
          </div>
        </Container>
      </Page>
    );
  }

  if (!course) {
    return (
      <Page>
        <Container className="max-w-xl py-16 text-center">
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-8 shadow-paper">
            <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-lg bg-[#F7F7F4] text-[#667085]">
              <Layers className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold text-[#081C2C]">Programme Not Found</h1>
            <p className="mt-2 text-xs text-[#667085] leading-relaxed">
              We couldn&apos;t find an academic programme with code or slug &ldquo;{courseSlug}&rdquo; in the MPC Autonomous College catalog.
            </p>
            <div className="mt-6 flex justify-center gap-3">
              <Link
                to={routes.courses()}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#081C2C] px-4 py-2 font-mono text-xs font-bold text-white hover:bg-[#2563EB] transition-colors shadow-2xs"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Browse All Programmes</span>
              </Link>
            </div>
          </div>
        </Container>
      </Page>
    );
  }

  const durationSemesters = course.semesters || 6;

  return (
    <Page>
      {breadcrumbJsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd) }}
        />
      )}
      {/* Editorial Programme Header */}
      <section className="border-b border-[#D9DEE5] bg-[#F7F7F4] py-6 sm:py-12 bg-archive-grid">
        <Container className="max-w-7xl">
          {/* Breadcrumb Navigation & Back Button */}
          <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4 mb-3 sm:mb-4">
            <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 sm:gap-2 font-mono text-[10px] sm:text-xs text-[#667085] overflow-x-auto no-scrollbar">
              <Link to={routes.home()} className="inline-flex items-center gap-1 hover:text-[#081C2C] transition-colors shrink-0">
                <Home className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                <span>Home</span>
              </Link>
              <span>/</span>
              <Link to={routes.courses()} className="hover:text-[#081C2C] transition-colors shrink-0">
                <span className="sm:hidden">CRS</span>
                <span className="hidden sm:inline">Programmes</span>
              </Link>
              <span>/</span>
              <span className="font-bold text-[#081C2C] shrink-0">{course.code}</span>
            </nav>

            <button
              type="button"
              onClick={() => {
                if (window.history.state && typeof window.history.state.idx === "number" && window.history.state.idx > 0) {
                  navigate(-1);
                } else {
                  navigate("/courses");
                }
              }}
              className="group inline-flex items-center gap-1 sm:gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-2.5 py-1 sm:px-3 sm:py-1.5 font-mono text-[11px] sm:text-xs font-bold text-[#081C2C] shadow-2xs hover:bg-[#F1F3F5] hover:text-[#2563EB] transition-all cursor-pointer min-h-[34px] sm:min-h-0"
              title="Go back"
            >
              <ArrowLeft className="h-3 w-3 sm:h-3.5 sm:w-3.5 transition-transform group-hover:-translate-x-0.5" />
              <span>BACK</span>
            </button>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 sm:gap-6">
            <div>
              {/* Badge */}
              <div className="inline-flex items-center gap-1.5 sm:gap-2 rounded-md border border-[#D9DEE5] bg-white px-2.5 py-0.5 sm:px-3 sm:py-1 font-mono text-[11px] sm:text-xs font-bold text-[#081C2C] shadow-2xs mb-2 sm:mb-3">
                <span className="text-[#2563EB]">●</span>
                <span>MPC ARCHIVE</span>
                <span className="text-[#CBD5E1]">|</span>
                <span className="text-[#667085]">ACADEMIC CURRICULUM</span>
              </div>

              {/* Course Title & Code (Rule 8) */}
              <h1 className="text-xl sm:text-3xl lg:text-4xl font-extrabold tracking-tight text-[#081C2C] leading-tight">
                {course.code} Question Papers
              </h1>
              <p className="text-sm sm:text-lg font-semibold text-[#2563EB] mt-0.5 sm:mt-1">
                {course.name}
              </p>

              {/* Subtitle / Department (Rule 8) */}
              <p className="mt-1.5 sm:mt-2 text-xs sm:text-base text-[#4B5563] leading-relaxed max-w-2xl">
                Browse {course.code} question papers by semester, subject, year, and exam type for MPC Autonomous College, Baripada.
              </p>

              {/* Badges / Metrics */}
              <div className="mt-3 sm:mt-4 flex flex-wrap items-center gap-2 sm:gap-3 font-mono text-[11px] sm:text-xs">
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-2.5 py-0.5 sm:px-3 sm:py-1 font-bold text-[#081C2C] shadow-2xs">
                  <Calendar className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-[#2563EB]" />
                  {durationSemesters} Semesters
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-2.5 py-0.5 sm:px-3 sm:py-1 font-bold text-[#081C2C] shadow-2xs">
                  <FileText className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-emerald-600" />
                  {papers.length} {papers.length === 1 ? "Paper" : "Papers"} Catalogued
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-2.5 py-0.5 sm:px-3 sm:py-1 font-bold text-[#667085] shadow-2xs">
                  Autonomous Affiliated
                </span>
              </div>
            </div>

            {/* Quick Upload CTA */}
            <div className="shrink-0 flex items-center gap-2.5">
              <Link
                to={`/upload?college=${course.collegeSlug || "mpc-autonomous-college"}&course=${course.slug || course.id}`}
                className="inline-flex items-center gap-1.5 sm:gap-2 rounded-xl bg-[#081C2C] px-3.5 py-2 sm:px-4 sm:py-2.5 font-mono text-xs font-bold text-white shadow-paper hover:bg-[#2563EB] transition-colors cursor-pointer min-h-[38px]"
              >
                <UploadCloud className="h-3.5 w-3.5 sm:h-4 sm:w-4 text-emerald-400" />
                <span>Upload {course.code} Paper</span>
              </Link>
            </div>
          </div>
        </Container>
      </section>

      {/* Main Content Area */}
      <Container className="max-w-7xl py-5 sm:py-10">
        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6 sm:gap-8">
          {/* Main 3-Column: Semester Filters + Paper List */}
          <div className="lg:col-span-3 space-y-4 sm:space-y-6">
            {/* Semester Tabs Navigation */}
            <div>
              <p className="font-mono text-[11px] sm:text-xs font-bold uppercase tracking-wider text-[#667085] mb-2 sm:mb-2.5">
                Filter by Semester
              </p>
              <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={() => handleSelectSemester(null)}
                  className={cn(
                    "rounded-xl px-2.5 py-1 sm:px-3.5 sm:py-1.5 font-mono text-[11px] sm:text-xs font-bold transition-colors cursor-pointer min-h-[34px]",
                    selectedSemester === null
                      ? "bg-[#081C2C] text-white shadow-2xs"
                      : "border border-[#D9DEE5] bg-white text-[#081C2C] hover:border-[#2563EB]"
                  )}
                >
                  All Semesters ({papers.length})
                </button>

                {Array.from({ length: durationSemesters }, (_, i) => {
                  const semNum = i + 1;
                  const isSelected = selectedSemester === semNum;
                  const countForSem = papers.filter((p) => p.semester === semNum).length;

                  return (
                    <button
                      key={semNum}
                      type="button"
                      onClick={() => handleSelectSemester(semNum)}
                      className={cn(
                        "rounded-xl px-2.5 py-1 sm:px-3.5 sm:py-1.5 font-mono text-[11px] sm:text-xs font-bold transition-colors cursor-pointer min-h-[34px]",
                        isSelected
                          ? "bg-[#2563EB] text-white shadow-2xs"
                          : "border border-[#D9DEE5] bg-white text-[#081C2C] hover:border-[#2563EB] hover:bg-blue-50/50"
                      )}
                    >
                      Sem {semNum} {countForSem > 0 && <span className="opacity-75">({countForSem})</span>}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* In-Course Search Input */}
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#667085]" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={`Search ${course.code} papers by subject name, paper code, or exam year...`}
                className="h-10 sm:h-11 w-full rounded-xl border border-[#D9DEE5] bg-white pl-9 sm:pl-10 pr-9 sm:pr-10 font-sans text-xs sm:text-sm text-[#081C2C] placeholder:text-[#98A2B3] shadow-paper focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 transition-all"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#667085] hover:text-[#081C2C] cursor-pointer"
                  aria-label="Clear search"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>

            {/* Paper List */}
            {papersQuery.loading ? (
              <div className="space-y-3">
                {Array.from({ length: 4 }).map((_, i) => (
                  <div key={i} className="h-20 bg-gray-100 rounded-xl animate-pulse" />
                ))}
              </div>
            ) : filteredPapers.length === 0 ? (
              <div className="rounded-xl sm:rounded-2xl border border-[#D9DEE5] bg-white p-6 sm:p-8 text-center shadow-paper space-y-2.5 sm:space-y-3">
                <BookOpen className="mx-auto h-7 w-7 sm:h-8 sm:w-8 text-[#98A2B3]" />
                <h3 className="text-xs sm:text-sm font-bold text-[#081C2C]">
                  {searchTerm
                    ? `No ${course.code} papers match "${searchTerm}"`
                    : selectedSemester
                    ? `No question papers archived yet for ${course.code} Semester ${selectedSemester}`
                    : `No question papers archived yet for ${course.code}`}
                </h3>
                <p className="text-xs text-[#667085] max-w-md mx-auto">
                  Have this paper from your previous exams? Help your fellow students by uploading it to the archive!
                </p>
                <div className="pt-1 sm:pt-2">
                  <Link
                    to={`/upload?college=${course.collegeSlug || "mpc-autonomous-college"}&course=${course.slug || course.id}${selectedSemester ? `&semester=${selectedSemester}` : ""}`}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#081C2C] px-3.5 py-2 font-mono text-xs font-bold text-white hover:bg-[#2563EB] transition-colors min-h-[36px]"
                  >
                    Upload this Paper
                  </Link>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5 sm:space-y-3">
                <div className="flex items-center justify-between font-mono text-[11px] sm:text-xs text-[#667085] pb-1">
                  <span>
                    Showing {filteredPapers.length} {filteredPapers.length === 1 ? "paper" : "papers"}
                    {selectedSemester ? ` for Semester ${selectedSemester}` : ""}
                  </span>
                  <Link
                    to={routes.questions({ course: course.id, semester: selectedSemester || undefined })}
                    className="font-bold text-[#2563EB] hover:text-[#1D4ED8] transition-colors inline-flex items-center gap-1 group no-underline"
                  >
                    <span>View in Question Bank</span>
                    <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </div>

                <PaperList papers={filteredPapers} showCollege={false} />
              </div>
            )}
          </div>

          {/* Right 1-Column: Sibling Programmes & Helpful Academic Links */}
          <div className="space-y-4 sm:space-y-6">
            {/* Quick Information Card */}
            <div className="rounded-xl sm:rounded-2xl border border-[#D9DEE5] bg-white p-4 sm:p-5 shadow-paper space-y-2.5 sm:space-y-3">
              <h4 className="font-mono text-[11px] sm:text-xs font-bold uppercase tracking-wider text-[#081C2C] border-b border-[#D9DEE5] pb-2">
                Programme Details
              </h4>
              <div className="space-y-1.5 sm:space-y-2 text-xs">
                <div className="flex justify-between text-[#667085]">
                  <span>Code:</span>
                  <strong className="font-mono text-[#081C2C]">{course.code}</strong>
                </div>
                <div className="flex justify-between text-[#667085]">
                  <span>Duration:</span>
                  <span className="font-medium text-[#081C2C]">{durationSemesters} Semesters</span>
                </div>
                <div className="flex justify-between text-[#667085]">
                  <span>College:</span>
                  <span className="font-medium text-[#081C2C]">MPC (Autonomous)</span>
                </div>
                <div className="flex justify-between text-[#667085]">
                  <span>Status:</span>
                  <span className="font-semibold text-emerald-600">Active Curriculum</span>
                </div>
              </div>
            </div>

            {/* Other Academic Programmes */}
            {siblingCourses.length > 0 && (
              <div className="rounded-xl sm:rounded-2xl border border-[#D9DEE5] bg-white p-4 sm:p-5 shadow-paper space-y-2.5 sm:space-y-3">
                <h4 className="font-mono text-[11px] sm:text-xs font-bold uppercase tracking-wider text-[#081C2C] border-b border-[#D9DEE5] pb-2">
                  Other Programmes
                </h4>
                <div className="space-y-1.5 sm:space-y-2">
                  {siblingCourses.slice(0, 6).map((sc) => (
                    <Link
                      key={sc.id}
                      to={routes.course(sc.slug || sc.id)}
                      className="group flex items-center justify-between rounded-lg p-1.5 hover:bg-[#F7F7F4] transition-colors"
                    >
                      <span className="font-mono text-xs font-bold text-[#081C2C] group-hover:text-[#2563EB] transition-colors">
                        {sc.code}
                      </span>
                      <span className="text-[11px] text-[#667085] truncate max-w-[130px]">
                        {sc.name}
                      </span>
                    </Link>
                  ))}
                  <div className="pt-2 border-t border-[#D9DEE5]/60 text-center">
                    <Link
                      to={routes.courses()}
                      className="font-mono text-xs font-bold text-[#2563EB] hover:text-[#1D4ED8] transition-colors inline-block"
                    >
                      View all {allCoursesQuery.data?.length || 9} programmes →
                    </Link>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </Container>
    </Page>
  );
}
