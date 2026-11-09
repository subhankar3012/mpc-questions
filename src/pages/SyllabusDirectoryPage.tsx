import { ArrowLeft, ArrowRight, ArrowUpDown, BookOpen, Clock, Download, Home, Plus, Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { FilterBar, EMPTY_FILTERS, type FilterValues } from "@/components/FilterBar";
import { Container, Page } from "@/components/Layout";
import { EmptyState, ErrorState, PaperRowSkeleton } from "@/components/States";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useQuery } from "@/hooks/useQuery";
import {
  getColleges,
  getCourses,
  getSubjectTypes,
  getSubjects,
} from "@/services/api";
import {
  getAcademicCategoriesForDegree,
  getDegreeTypes,
} from "@/services/academicStructureService";
import { getSyllabi, SyllabusRecord } from "@/services/syllabusService";
import { routes } from "@/config/routes";
import { cn } from "@/utils/cn";

type SortOption = "newest" | "oldest" | "course";

const REGULATION_YEARS = [2026, 2025, 2024, 2023, 2022, 2021, 2020];

export default function SyllabusDirectoryPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [sortBy, setSortBy] = useState<SortOption>("newest");
  const [searchTerm, setSearchTerm] = useState("");

  const values: FilterValues = {
    college: params.get("college") ?? "",
    courseType: params.get("degree") || params.get("courseType") || "",
    subjectType: params.get("stream") || params.get("subjectType") || "",
    course: params.get("course") ?? "",
    semester: params.get("semester") ?? "",
    subject: params.get("subject") ?? "",
    year: params.get("year") ?? "",
    examType: params.get("exam") || params.get("examType") || "",
  };

  const collegesQuery = useQuery(getColleges);
  const degreeTypesQuery = useQuery(
    () => getDegreeTypes({ collegeId: values.college || undefined }),
    [values.college]
  );
  const streamsQuery = useQuery(
    () =>
      values.college && values.courseType
        ? getAcademicCategoriesForDegree({
            collegeId: values.college,
            courseTypeId: values.courseType,
          })
        : getSubjectTypes(),
    [values.college, values.courseType]
  );
  const coursesQuery = useQuery(
    () =>
      getCourses({
        collegeId: values.college || undefined,
        courseTypeId: values.courseType || undefined,
        subjectTypeId: values.subjectType || undefined,
      }),
    [values.college, values.courseType, values.subjectType]
  );
  const subjectsQuery = useQuery(
    () =>
      getSubjects(
        values.course || undefined,
        values.semester ? Number(values.semester) : undefined,
        values.college || undefined,
      ),
    [values.course, values.semester, values.college]
  );

  // Fetch live syllabi from Supabase
  const syllabiQuery = useQuery(
    () =>
      getSyllabi({
        collegeId: values.college || undefined,
        courseId: values.course || undefined,
        regulationYear: values.year || undefined,
        semester: values.semester ? Number(values.semester) : undefined,
      }),
    [values.college, values.course, values.year, values.semester]
  );

  usePageMeta(
    "Academic Syllabus | MPC Questions",
    "Browse and download official Choice Based Credit System (CBCS) and NEP course syllabi across MPC Autonomous College and affiliated institutions in Odisha."
  );

  const handleFilterChange = (nextValues: FilterValues) => {
    const next = new URLSearchParams();
    if (nextValues.college) next.set("college", nextValues.college);
    if (nextValues.courseType) next.set("degree", nextValues.courseType);
    if (nextValues.subjectType) next.set("stream", nextValues.subjectType);
    if (nextValues.course) next.set("course", nextValues.course);
    if (nextValues.semester) next.set("semester", nextValues.semester);
    if (nextValues.subject) next.set("subject", nextValues.subject);
    if (nextValues.year) next.set("year", nextValues.year);
    if (nextValues.examType) next.set("exam", nextValues.examType);
    setParams(next, { replace: true });
  };

  const rawList: SyllabusRecord[] = syllabiQuery.data ?? [];

  // Filter by local search term if typed
  const filteredList = useMemo(() => {
    if (!searchTerm.trim()) return rawList;
    const q = searchTerm.toLowerCase().trim();
    return rawList.filter(
      (s) =>
        s.title.toLowerCase().includes(q) ||
        (s.course?.name && s.course.name.toLowerCase().includes(q)) ||
        (s.course?.shortName && s.course.shortName.toLowerCase().includes(q)) ||
        (s.college?.name && s.college.name.toLowerCase().includes(q)) ||
        (s.college?.shortName && s.college.shortName.toLowerCase().includes(q)) ||
        s.regulationYear.includes(q)
    );
  }, [rawList, searchTerm]);

  // Sort list
  const sortedList = useMemo(() => {
    const copy = [...filteredList];
    if (sortBy === "newest") {
      copy.sort((a, b) => {
        const yA = parseInt(a.regulationYear || "0", 10);
        const yB = parseInt(b.regulationYear || "0", 10);
        return yB - yA || b.createdAt.localeCompare(a.createdAt);
      });
    } else if (sortBy === "oldest") {
      copy.sort((a, b) => {
        const yA = parseInt(a.regulationYear || "0", 10);
        const yB = parseInt(b.regulationYear || "0", 10);
        return yA - yB || a.createdAt.localeCompare(b.createdAt);
      });
    } else if (sortBy === "course") {
      copy.sort((a, b) => (a.course?.name || "").localeCompare(b.course?.name || ""));
    }
    return copy;
  }, [filteredList, sortBy]);

  return (
    <Page>
      {/* 1. Header Banner (Matches Question Bank Exactly) */}
      <section className="border-b border-[#D9DEE5] bg-[#F7F7F4] py-6 sm:py-12 bg-archive-grid">
        <Container className="max-w-7xl">
          {/* Breadcrumb Navigation & Back to Home */}
          <div className="flex items-center justify-between gap-3 sm:gap-4 mb-4 sm:mb-6">
            <nav
              className="flex items-center gap-1.5 sm:gap-2 text-[10px] sm:text-xs font-mono font-semibold text-[#667085] overflow-x-auto no-scrollbar"
              aria-label="Breadcrumb"
            >
              <Link
                to="/"
                className="inline-flex items-center gap-1 hover:text-[#2563EB] transition-colors shrink-0"
              >
                <Home className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                <span>HOME</span>
              </Link>
              <span>/</span>
              <span className="text-[#081C2C] font-bold shrink-0">
                <span className="sm:hidden">SYL</span>
                <span className="hidden sm:inline">ACADEMIC SYLLABUS</span>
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
              className="group inline-flex items-center gap-1 sm:gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-2.5 py-1 sm:px-3 sm:py-1.5 font-mono text-[11px] sm:text-xs font-bold text-[#081C2C] shadow-2xs hover:bg-[#F1F3F5] hover:text-[#2563EB] transition-all cursor-pointer min-h-[34px] sm:min-h-0 shrink-0"
              title="Go back"
            >
              <ArrowLeft className="h-3 w-3 sm:h-3.5 sm:w-3.5 transition-transform group-hover:-translate-x-0.5" />
              <span>BACK</span>
            </button>
          </div>

          <div className="max-w-3xl">
            {/* Top Insignia Tag */}
            <div className="inline-flex items-center gap-1.5 sm:gap-2 rounded-md border border-[#D9DEE5] bg-white px-2.5 py-0.5 sm:px-3 sm:py-1 font-mono text-[11px] sm:text-xs font-bold text-[#081C2C] shadow-2xs mb-2.5 sm:mb-3">
              <span className="text-[#2563EB]">●</span>
              <span>ARCHIVE / ALL SYLLABI</span>
              <span className="text-[#CBD5E1]">|</span>
              <span className="text-[#667085]">OFFICIAL CURRICULUM</span>
            </div>

            <h1 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#081C2C] leading-tight">
              Academic Syllabus
            </h1>
            <p className="mt-1.5 sm:mt-2 text-xs text-[#4B5563] sm:text-lg leading-relaxed">
              Explore catalogued official course syllabi. Use the filters to narrow down by academic
              course, semester, regulation year, or specific subject.
            </p>

            {/* Large Search Input */}
            <div className="relative mt-4 sm:mt-6">
              <Search className="pointer-events-none absolute left-3.5 sm:left-4 top-1/2 h-4 w-4 sm:h-5 sm:w-5 -translate-y-1/2 text-[#667085]" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by course (BCA, MCA, B.Sc), subject, or regulation year..."
                className="h-10 sm:h-12 w-full rounded-xl border border-[#D9DEE5] bg-white pl-9.5 sm:pl-11 pr-9 sm:pr-10 font-sans text-xs sm:text-sm text-[#081C2C] placeholder:text-[#98A2B3] shadow-paper focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 transition-all"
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

            {/* View Mode Switcher Pill & Dedicated Syllabus Upload Action */}
            <div className="mt-4 sm:mt-6 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
              <div className="inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 sm:px-4 sm:py-2 font-mono text-[11px] sm:text-xs font-bold bg-[#081C2C] text-white shadow-2xs min-h-[36px]">
                <span>ALL SYLLABI</span>
              </div>

              <Link
                to="/syllabus/upload"
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-3.5 py-1.5 sm:px-4 sm:py-2 font-mono text-[11px] sm:text-xs font-bold text-white shadow-paper hover:bg-blue-700 transition-colors min-h-[36px]"
              >
                <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                <span>+ Upload Syllabus</span>
              </Link>
            </div>
          </div>
        </Container>
      </section>

      {/* 2. Main Content Area */}
      <Container className="max-w-7xl py-5 sm:py-12">
        {/* Filter Controls Bar (Scoped for Syllabus: College, Degree, Stream, Course, Regulation Year) */}
        <div className="mb-6">
          <FilterBar
            values={values}
            onChange={handleFilterChange}
            colleges={collegesQuery.data ?? []}
            degreeTypes={degreeTypesQuery.data ?? []}
            streams={streamsQuery.data ?? []}
            courses={coursesQuery.data ?? []}
            years={REGULATION_YEARS}
            hideSemester={true}
            hideSubject={true}
            hideExamType={true}
            itemLabel="syllabi"
            itemLabelSingular="syllabus"
            title="Filter Syllabi"
            totalPapersCount={syllabiQuery.loading ? undefined : filteredList.length}
          />
        </div>

        {/* Results Metadata Bar: Count + Sorting */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#D9DEE5] pb-3 text-xs">
          <div className="font-mono font-bold text-[#081C2C]">
            {syllabiQuery.loading ? (
              <span className="text-[#667085]">SEARCHING ARCHIVE...</span>
            ) : (
              <span>
                {sortedList.length} {sortedList.length === 1 ? "SYLLABUS" : "SYLLABI"} CATALOGUED
              </span>
            )}
          </div>

          <div className="flex items-center gap-2">
            <span className="font-mono text-[#667085] flex items-center gap-1">
              <ArrowUpDown className="h-3 w-3" /> SORT:
            </span>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="rounded-lg border border-[#D9DEE5] bg-white px-3 py-1 font-mono text-xs font-semibold text-[#081C2C] hover:border-[#081C2C] focus:outline-none focus:ring-1 focus:ring-[#2563EB] cursor-pointer shadow-2xs"
            >
              <option value="newest">Newest First</option>
              <option value="oldest">Oldest First</option>
              <option value="course">Course A-Z</option>
            </select>
          </div>
        </div>

        {/* Results Area */}
        {syllabiQuery.error ? (
          <ErrorState error={syllabiQuery.error} onRetry={syllabiQuery.retry} />
        ) : syllabiQuery.loading ? (
          <div className="space-y-3">
            <PaperRowSkeleton count={6} />
          </div>
        ) : sortedList.length === 0 ? (
          <EmptyState
            title="No course syllabi found"
            message="Try broadening your search criteria or be the first to upload this syllabus to help other students."
            actionLabel="Upload Missing Syllabus"
            actionTo="/syllabus/upload"
            onSecondaryAction={() => {
              setSearchTerm("");
              handleFilterChange(EMPTY_FILTERS);
            }}
            secondaryActionLabel="Clear All Filters"
          />
        ) : (
          /* Editorial Document Rows (Identical to Question Bank) */
          <div className="rounded-xl sm:rounded-2xl border border-[#D9DEE5] bg-white divide-y divide-[#D9DEE5] shadow-paper overflow-hidden">
            {sortedList.map((s) => {
              const colSlug = s.college?.slug || "mpc-autonomous-college";
              const courseSlug = s.course?.slug || s.courseId;
              const syllabusUrl = routes.collegeCourseSyllabus(colSlug, courseSlug);

              return (
                <Link
                  key={s.id}
                  to={syllabusUrl}
                  className="group relative flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 p-3.5 sm:px-7 sm:py-5 transition-colors hover:bg-[#F7F7F4] cursor-pointer focus:outline-none focus:bg-[#F7F7F4] block"
                >
                  {/* Expandable blue accent line on hover */}
                  <span className="absolute left-0 top-0 bottom-0 w-1 bg-[#2563EB] scale-y-0 group-hover:scale-y-100 transition-transform duration-150 origin-top" />

                  <div className="flex items-start sm:items-center gap-3 sm:gap-6 min-w-0">
                    {/* Year & Regulation Badge (Pure Year Number) */}
                    <div className="shrink-0 text-left sm:text-center w-12 sm:w-16">
                      <span className="font-mono text-sm sm:text-base font-extrabold text-[#081C2C] group-hover:text-[#2563EB] transition-colors block leading-tight">
                        {s.regulationYear}
                      </span>
                      <span className="font-mono text-[9px] sm:text-[10px] uppercase tracking-wider text-[#667085] block mt-0.5">
                        CBCS
                      </span>
                    </div>

                    {/* Separator Pipe */}
                    <div className="hidden sm:block h-9 w-px bg-[#D9DEE5]" />

                    {/* Syllabus Document Details & Metadata */}
                    <div className="min-w-0">
                      <h3 className="truncate font-sans text-sm sm:text-lg font-bold text-[#081C2C] group-hover:text-[#2563EB] transition-colors leading-snug">
                        {s.title}
                      </h3>
                      <div className="mt-0.5 sm:mt-1 flex flex-wrap items-center gap-1.5 sm:gap-2 font-mono text-[11px] sm:text-xs text-[#667085]">
                        <span className="font-bold text-[#081C2C]">
                          {s.course?.name || s.course?.shortName || "Course"}
                        </span>
                        <span>·</span>
                        <span>
                          {s.semester
                            ? `Semester ${s.semester}`
                            : `${s.course?.durationSemesters || 6} Semesters`}
                        </span>
                        <span>·</span>
                        <span>{s.regulationYear}</span>
                        <span>·</span>
                        <span className="text-[#2563EB] font-medium">
                          {s.college?.name || "Autonomous College"}
                        </span>
                        {s.fileSize && (
                          <>
                            <span>·</span>
                            <span className="text-[#4B5563] font-medium">
                              {s.fileSize}
                            </span>
                          </>
                        )}
                      </div>
                      <div className="mt-0.5 sm:mt-1 text-[11px] sm:text-xs text-[#667085]">
                        <span>Uploaded by: </span>
                        <span className="font-medium text-[#4B5563]">
                          {s.uploadedByName || "Student Contributor"}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Row Actions */}
                  <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                    <span className="inline-flex items-center gap-1 sm:gap-1.5 rounded-lg bg-[#081C2C] px-3 py-1 sm:px-3.5 sm:py-1.5 font-mono text-[11px] sm:text-xs font-bold text-white shadow-2xs group-hover:bg-[#2563EB] transition-colors min-h-[30px] sm:min-h-0">
                      <span>VIEW</span>
                      <ArrowRight className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                    </span>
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
