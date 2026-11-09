import { ArrowLeft, ArrowRight, ArrowUpDown, Bookmark, BookmarkCheck, Clock, Home, Search, Trash2, X } from "lucide-react";
import { Fragment, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { FilterBar, EMPTY_FILTERS, type FilterValues } from "@/components/FilterBar";
import { Container, Page } from "@/components/Layout";
import { EmptyState, ErrorState, PaperRowSkeleton } from "@/components/States";
import { useToast } from "@/components/Toast";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useQuery } from "@/hooks/useQuery";
import { useUserLibrary } from "@/hooks/useUserLibrary";
import { paperUrl } from "@/lib/format";
import {
  getColleges,
  getCourses,
  getExamTypes,
  getQuestions,
  getSubjectTypes,
  getSubjects,
  getYears,
} from "@/services/api";
import {
  getAcademicCategoriesForDegree,
  getDegreeTypes,
} from "@/services/academicStructureService";
import type { QuestionPaper } from "@/types";
import { cn } from "@/utils/cn";

type SortOption = "newest" | "oldest" | "subject";
type ViewTab = "all" | "saved" | "recent";

function formatRelativeTime(ts: number): string {
  const diff = Date.now() - ts;
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days}d ago`;
  return new Date(ts).toLocaleDateString();
}

export default function QuestionBank() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [sortBy, setSortBy] = useState<SortOption>("newest");
  const [searchTerm, setSearchTerm] = useState("");
  const [viewTab, setViewTab] = useState<ViewTab>("all");
  const [visibleCount, setVisibleCount] = useState(20);
  const toast = useToast();

  // Reset pagination when search query, filter values or active tab changes
  useEffect(() => {
    setVisibleCount(20);
  }, [searchTerm, params, viewTab]);

  const {
    savedPapers,
    recentPapers,
    isSaved,
    toggleSave,
    removeSaved,
    clearSaved,
    clearRecent,
  } = useUserLibrary();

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
    [values.course, values.semester, values.college],
  );
  const examTypesQuery = useQuery(getExamTypes);
  const yearsQuery = useQuery(getYears);

  const papersQuery = useQuery(
    () =>
      getQuestions({
        college: values.college || undefined,
        courseType: values.courseType || undefined,
        subjectType: values.subjectType || undefined,
        course: values.course || undefined,
        semester: values.semester ? Number(values.semester) : undefined,
        subject: values.subject || undefined,
        year: values.year ? Number(values.year) : undefined,
        examType: values.examType || undefined,
      }),
    [
      values.college,
      values.courseType,
      values.subjectType,
      values.course,
      values.semester,
      values.subject,
      values.year,
      values.examType,
    ],
  );

  usePageMeta(
    "Previous Year Question Papers | MPC Questions",
    "Browse and search previous-year question papers from MPC Autonomous College, Baripada across all courses, semesters, and subjects."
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

  const rawList = papersQuery.data ?? [];

  // Filter by local search term if typed (supports paper name, code, search tag, or course)
  const filteredList = useMemo(() => {
    if (!searchTerm.trim()) return rawList;
    const q = searchTerm.toLowerCase().trim().replace(/^#/, "");
    return rawList.filter(
      (p) =>
        (p.paperName && p.paperName.toLowerCase().includes(q)) ||
        (p.subject && p.subject.toLowerCase().includes(q)) ||
        (p.shortTag && p.shortTag.toLowerCase().includes(q)) ||
        (p.paperCode && p.paperCode.toLowerCase().includes(q)) ||
        p.course.toLowerCase().includes(q) ||
        String(p.year).includes(q) ||
        p.examType.toLowerCase().includes(q),
    );
  }, [rawList, searchTerm]);

  // Sort list for All Papers
  const sortedList = useMemo(() => {
    const copy = [...filteredList];
    if (sortBy === "newest") {
      copy.sort((a, b) => b.year - a.year || b.uploadedAt.localeCompare(a.uploadedAt));
    } else if (sortBy === "oldest") {
      copy.sort((a, b) => a.year - b.year || a.uploadedAt.localeCompare(b.uploadedAt));
    } else if (sortBy === "subject") {
      copy.sort((a, b) => a.subjectShort.localeCompare(b.subjectShort));
    }
    return copy;
  }, [filteredList, sortBy]);

  // Filtered Saved Papers by search term
  const savedFilteredList = useMemo(() => {
    if (!searchTerm.trim()) return savedPapers;
    const q = searchTerm.toLowerCase().trim();
    return savedPapers.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.subject.toLowerCase().includes(q) ||
        p.course.toLowerCase().includes(q) ||
        String(p.year).includes(q) ||
        p.examType.toLowerCase().includes(q),
    );
  }, [savedPapers, searchTerm]);

  // Filtered Recently Viewed Papers by search term
  const recentFilteredList = useMemo(() => {
    if (!searchTerm.trim()) return recentPapers;
    const q = searchTerm.toLowerCase().trim();
    return recentPapers.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.subject.toLowerCase().includes(q) ||
        p.course.toLowerCase().includes(q) ||
        String(p.year).includes(q) ||
        p.examType.toLowerCase().includes(q),
    );
  }, [recentPapers, searchTerm]);

  return (
    <Page>
      {/* 15. Header Banner */}
      <section className="border-b border-[#D9DEE5] bg-[#F7F7F4] py-6 sm:py-12 bg-archive-grid">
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
                <span className="sm:hidden">QB</span>
                <span className="hidden sm:inline">QUESTION BANK</span>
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

            {/* Top Insignia Tag */}
            <div className="inline-flex items-center gap-2 rounded-md border border-[#D9DEE5] bg-white px-2.5 py-0.5 sm:px-3 sm:py-1 font-mono text-[10px] sm:text-xs font-bold text-[#081C2C] shadow-2xs mb-2.5 sm:mb-3">
              <span className="text-[#2563EB]">●</span>
              <span>ARCHIVE / ALL PAPERS</span>
              <span className="text-[#CBD5E1]">|</span>
              <span className="text-[#667085]">MPC AUTONOMOUS</span>
            </div>

            <h1 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#081C2C]">
              Question Bank
            </h1>
            <p className="mt-1.5 sm:mt-2 text-xs sm:text-lg text-[#4B5563] leading-relaxed">
              Explore catalogued examination papers. Use the filters to narrow down by academic
              course, semester, examination year, or specific subject.
            </p>

            {/* View Mode Switcher: All Papers / Saved Papers / Recently Viewed */}
            <div className="mt-4 sm:mt-6 flex flex-wrap items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => setViewTab("all")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 sm:px-4 sm:py-2 font-mono text-[11px] sm:text-xs font-bold transition-all cursor-pointer min-h-[36px]",
                  viewTab === "all"
                    ? "bg-[#081C2C] text-white shadow-2xs"
                    : "border border-[#D9DEE5] bg-white text-[#667085] hover:text-[#081C2C] hover:bg-[#F1F3F5]"
                )}
              >
                <span>ALL PAPERS</span>
              </button>

              <button
                type="button"
                onClick={() => setViewTab("saved")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 sm:px-4 sm:py-2 font-mono text-[11px] sm:text-xs font-bold transition-all cursor-pointer min-h-[36px]",
                  viewTab === "saved"
                    ? "bg-[#081C2C] text-white shadow-2xs"
                    : "border border-[#D9DEE5] bg-white text-[#667085] hover:text-[#081C2C] hover:bg-[#F1F3F5]"
                )}
              >
                <Bookmark className="h-3.5 w-3.5" />
                <span>SAVED PAPERS</span>
                {savedPapers.length > 0 && (
                  <span
                    className={cn(
                      "ml-1 rounded-full px-1.5 py-0.5 text-[10px] font-mono font-extrabold",
                      viewTab === "saved" ? "bg-[#2563EB] text-white" : "bg-[#EAEFE9] text-[#081C2C]"
                    )}
                  >
                    {savedPapers.length}
                  </span>
                )}
              </button>

              <button
                type="button"
                onClick={() => setViewTab("recent")}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 sm:px-4 sm:py-2 font-mono text-[11px] sm:text-xs font-bold transition-all cursor-pointer min-h-[36px]",
                  viewTab === "recent"
                    ? "bg-[#081C2C] text-white shadow-2xs"
                    : "border border-[#D9DEE5] bg-white text-[#667085] hover:text-[#081C2C] hover:bg-[#F1F3F5]"
                )}
              >
                <Clock className="h-3.5 w-3.5" />
                <span>RECENTLY VIEWED</span>
                {recentPapers.length > 0 && (
                  <span
                    className={cn(
                      "ml-1 rounded-full px-1.5 py-0.5 text-[10px] font-mono font-extrabold",
                      viewTab === "recent" ? "bg-[#2563EB] text-white" : "bg-[#EAEFE9] text-[#081C2C]"
                    )}
                  >
                    {recentPapers.length}
                  </span>
                )}
              </button>
            </div>
          </div>
        </Container>
      </section>

      {/* Sticky Search Bar - Sticks directly below Navbar while scrolling */}
      <div className="sticky top-[58px] sm:top-[68px] z-30 bg-[#F7F7F4]/95 backdrop-blur-md border-b border-[#D9DEE5] py-2.5 sm:py-3 shadow-2xs transition-all">
        <Container className="max-w-7xl">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3.5 sm:left-4 top-1/2 h-4 w-4 sm:h-5 sm:w-5 -translate-y-1/2 text-[#667085]" />
            <input
              type="text"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search by subject name (DBMS, C, Java), course (BCA, MCA), or year..."
              className="h-10 sm:h-12 w-full rounded-xl border border-[#D9DEE5] bg-white pl-10 sm:pl-11 pr-9 sm:pr-10 font-sans text-xs sm:text-sm text-[#081C2C] placeholder:text-[#98A2B3] shadow-paper focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 transition-all"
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
        </Container>
      </div>

      {/* Main Content Area */}
      <Container className="max-w-7xl py-8 sm:py-12">
        {/* ==================================================== */}
        {/* VIEW TAB: ALL PAPERS (Standard Archive with Filters) */}
        {/* ==================================================== */}
        {viewTab === "all" && (
          <>
            {/* Filter Controls Bar */}
            <div className="mb-6">
              <FilterBar
                values={values}
                onChange={handleFilterChange}
                colleges={collegesQuery.data ?? []}
                degreeTypes={degreeTypesQuery.data ?? []}
                streams={streamsQuery.data ?? []}
                courses={coursesQuery.data ?? []}
                subjects={subjectsQuery.data ?? []}
                examTypes={examTypesQuery.data ?? []}
                years={yearsQuery.data ?? []}
                totalPapersCount={papersQuery.loading ? undefined : filteredList.length}
              />
            </div>

            {/* Results Metadata Bar: Count + Sorting */}
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#D9DEE5] pb-3 text-xs">
              <div className="font-mono font-bold text-[#081C2C]">
                {papersQuery.loading ? (
                  <span className="text-[#667085]">SEARCHING ARCHIVE...</span>
                ) : (
                  <span>
                    {sortedList.length > 20 ? (
                      <>
                        SHOWING {Math.min(visibleCount, sortedList.length)} OF {sortedList.length} PAPERS CATALOGUED
                      </>
                    ) : (
                      <>
                        {sortedList.length} {sortedList.length === 1 ? "PAPER" : "PAPERS"} CATALOGUED
                      </>
                    )}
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
                  <option value="subject">Subject A-Z</option>
                </select>
              </div>
            </div>

            {/* Results Area */}
            {papersQuery.error ? (
              <ErrorState error={papersQuery.error} onRetry={papersQuery.retry} />
            ) : papersQuery.loading ? (
              <div className="space-y-3">
                <PaperRowSkeleton count={6} />
              </div>
            ) : sortedList.length === 0 ? (
              <EmptyState
                title="No question papers found"
                message="Try broadening your search criteria or be the first to upload this paper to help other students."
                actionLabel="Upload Missing Paper"
                actionTo="/upload"
                onSecondaryAction={() => {
                  setSearchTerm("");
                  handleFilterChange(EMPTY_FILTERS);
                }}
                secondaryActionLabel="Clear All Filters"
              />
            ) : (
              /* Editorial Document Rows */
              <>
                <div className="rounded-2xl border border-[#D9DEE5] bg-white divide-y divide-[#D9DEE5] shadow-paper overflow-hidden">
                  {sortedList.slice(0, visibleCount).map((paper) => {
                    const paperSaved = isSaved(paper.id);
                    return (
                      <Fragment key={paper.id}>
                        <Link
                          to={paperUrl(paper)}
                          className="group relative flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4 p-3.5 sm:px-7 sm:py-5 transition-colors hover:bg-[#F7F7F4] cursor-pointer focus:outline-none focus:bg-[#F7F7F4] block"
                        >
                        {/* Expandable blue accent line on hover */}
                        <span className="absolute left-0 top-0 bottom-0 w-1 bg-[#2563EB] scale-y-0 group-hover:scale-y-100 transition-transform duration-150 origin-top" />

                        <div className="flex items-start sm:items-center gap-3 sm:gap-6 min-w-0">
                          {/* Year & Exam Badge */}
                          <div className="shrink-0 text-left sm:text-center w-12 sm:w-16">
                            <span className="font-mono text-sm sm:text-base font-extrabold text-[#081C2C] group-hover:text-[#2563EB] transition-colors block">
                              {paper.year}
                            </span>
                            <span className="font-mono text-[9px] sm:text-[10px] uppercase tracking-wider text-[#667085] block">
                              {paper.examType.replace(" Examination", "")}
                            </span>
                          </div>

                          {/* Separator Pipe */}
                          <div className="hidden sm:block h-9 w-px bg-[#D9DEE5]" />

                          {/* Large Subject Name & Metadata */}
                          <div className="min-w-0">
                            <h3 className="font-sans text-sm sm:text-lg font-bold text-[#081C2C] group-hover:text-[#2563EB] transition-colors leading-snug line-clamp-2 break-words">
                              {paper.paperName || paper.subject}
                            </h3>
                            <div className="mt-0.5 sm:mt-1 flex flex-wrap items-center gap-1.5 sm:gap-2 font-mono text-[11px] sm:text-xs text-[#667085]">
                              <span className="font-bold text-[#081C2C]">{paper.course}</span>
                              <span>·</span>
                              <span>Semester {paper.semester || 1}</span>
                              <span>·</span>
                              <span>{paper.year}</span>
                              <span>·</span>
                              <span className="text-[#2563EB] font-medium">{paper.examType}</span>
                              {paper.paperCode && (
                                <>
                                  <span>·</span>
                                  <span className="text-[#4B5563] font-medium">{paper.paperCode}</span>
                                </>
                              )}
                              {paper.pageCount ? (
                                <>
                                  <span>·</span>
                                  <span>{paper.pageCount} {paper.pageCount === 1 ? "page" : "pages"}</span>
                                </>
                              ) : null}
                            </div>
                            <div className="mt-0.5 sm:mt-1 text-[11px] sm:text-xs text-[#667085]">
                              <span>Uploaded by: </span>
                              <span className="font-medium text-[#4B5563]">{paper.uploadedByName || "Student Contributor"}</span>
                            </div>
                          </div>
                        </div>

                        {/* Row Actions: Bookmark toggle & View */}
                        <div className="flex items-center gap-2 sm:gap-2.5 self-end sm:self-center shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              const nowSaved = toggleSave(paper);
                              toast(nowSaved ? "Paper saved to bookmarks" : "Paper removed from bookmarks");
                            }}
                            className={cn(
                              "grid h-8 w-8 place-items-center rounded-lg border transition-colors cursor-pointer",
                              paperSaved
                                ? "border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]"
                                : "border-[#D9DEE5] bg-white text-[#667085] hover:border-[#081C2C] hover:text-[#081C2C]"
                            )}
                            title={paperSaved ? "Remove from bookmarks" : "Save paper"}
                            aria-label={paperSaved ? "Remove from bookmarks" : "Save paper"}
                          >
                            {paperSaved ? (
                              <BookmarkCheck className="h-4 w-4 fill-[#2563EB]" />
                            ) : (
                              <Bookmark className="h-4 w-4" />
                            )}
                          </button>

                          <span
                            className="inline-flex items-center gap-1 rounded-lg bg-[#081C2C] px-2.5 py-1 sm:px-3.5 sm:py-1.5 font-mono text-[11px] sm:text-xs font-bold text-white shadow-2xs group-hover:bg-[#2563EB] transition-all min-h-[32px]"
                          >
                            <span>VIEW</span>
                            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                          </span>
                        </div>
                      </Link>
                    </Fragment>
                  );
                })}
              </div>

              {/* Show More Pagination Button */}
              {sortedList.length > visibleCount && (
                <div className="mt-8 flex flex-col items-center justify-center gap-2">
                  <button
                    type="button"
                    onClick={() => setVisibleCount((prev) => prev + 20)}
                    className="group inline-flex items-center gap-2 rounded-xl bg-[#081C2C] px-6 py-3 font-mono text-xs sm:text-sm font-bold text-white shadow-paper hover:bg-[#2563EB] transition-all cursor-pointer min-h-[44px]"
                  >
                    <span>SHOW MORE PAPERS</span>
                    <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-mono font-bold">
                      +{Math.min(20, sortedList.length - visibleCount)}
                    </span>
                  </button>
                  <p className="font-mono text-[11px] text-[#667085]">
                    Showing {Math.min(visibleCount, sortedList.length)} of {sortedList.length} question papers
                  </p>
                </div>
              )}
            </>
          )}
        </>
      )}

        {/* ==================================================== */}
        {/* VIEW TAB: SAVED PAPERS (Client-side localStorage)     */}
        {/* ==================================================== */}
        {viewTab === "saved" && (
          <div>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#D9DEE5] pb-3 text-xs">
              <div className="font-mono font-bold text-[#081C2C]">
                <span>
                  {savedFilteredList.length} {savedFilteredList.length === 1 ? "SAVED PAPER" : "SAVED PAPERS"}
                </span>
                <span className="ml-2 font-normal text-[#667085]">(Stored locally on this device)</span>
              </div>

              {savedPapers.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    clearSaved();
                    toast("Cleared all saved papers");
                  }}
                  className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[#667085] hover:text-rose-600 transition-colors cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Clear All Saved</span>
                </button>
              )}
            </div>

            {savedFilteredList.length === 0 ? (
              <EmptyState
                title="No saved papers found"
                message={
                  savedPapers.length === 0
                    ? "Click the SAVE button on any question paper to bookmark it here for fast revision during your exams."
                    : "No saved papers match your search term."
                }
                actionLabel="Explore Question Bank"
                actionTo="/questions"
                onSecondaryAction={() => {
                  setSearchTerm("");
                  setViewTab("all");
                }}
                secondaryActionLabel="Browse All Papers"
              />
            ) : (
              <>
                <div className="rounded-2xl border border-[#D9DEE5] bg-white divide-y divide-[#D9DEE5] shadow-paper overflow-hidden">
                  {savedFilteredList.slice(0, visibleCount).map((paper) => (
                    <Link
                      key={paper.id}
                      to={`/questions/${paper.id}`}
                      className="group relative flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4 p-3.5 sm:px-7 sm:py-5 transition-colors hover:bg-[#F7F7F4] cursor-pointer focus:outline-none focus:bg-[#F7F7F4] block"
                    >
                      <span className="absolute left-0 top-0 bottom-0 w-1 bg-[#2563EB] scale-y-0 group-hover:scale-y-100 transition-transform duration-150 origin-top" />

                      <div className="flex items-start sm:items-center gap-3 sm:gap-6 min-w-0">
                        <div className="shrink-0 text-left sm:text-center w-12 sm:w-16">
                          <span className="font-mono text-sm sm:text-base font-extrabold text-[#081C2C] group-hover:text-[#2563EB] transition-colors block">
                            {paper.year}
                          </span>
                          <span className="font-mono text-[9px] sm:text-[10px] uppercase tracking-wider text-[#667085] block">
                            {paper.examType.replace(" Examination", "")}
                          </span>
                        </div>

                        <div className="hidden sm:block h-9 w-px bg-[#D9DEE5]" />

                        <div className="min-w-0">
                          <h3 className="font-sans text-sm sm:text-lg font-bold text-[#081C2C] group-hover:text-[#2563EB] transition-colors leading-snug line-clamp-2 break-words">
                            {paper.paperName || paper.subject || paper.title}
                          </h3>
                          <div className="mt-0.5 sm:mt-1 flex flex-wrap items-center gap-1.5 sm:gap-2 font-mono text-[11px] sm:text-xs text-[#667085]">
                            <span className="font-bold text-[#081C2C]">{paper.course}</span>
                            <span>·</span>
                            <span>Semester {paper.semester || 1}</span>
                            <span>·</span>
                            <span>{paper.year}</span>
                            <span>·</span>
                            <span className="text-[#2563EB] font-medium">{paper.examType}</span>
                            {paper.paperCode && (
                              <>
                                <span>·</span>
                                <span className="text-[#4B5563] font-medium">{paper.paperCode}</span>
                              </>
                            )}
                            <span>·</span>
                            <span className="text-[#98A2B3]">Saved {formatRelativeTime(paper.timestamp)}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2.5 self-end sm:self-center shrink-0">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.preventDefault();
                            e.stopPropagation();
                            removeSaved(paper.id);
                            toast("Removed from bookmarks");
                          }}
                          className="grid h-8 w-8 place-items-center rounded-lg border border-[#2563EB] bg-[#EFF6FF] text-[#2563EB] hover:bg-rose-50 hover:border-rose-300 hover:text-rose-600 transition-colors cursor-pointer"
                          title="Remove from bookmarks"
                          aria-label="Remove from bookmarks"
                        >
                          <BookmarkCheck className="h-4 w-4 fill-[#2563EB]" />
                        </button>

                        <span
                          className="inline-flex items-center gap-1 rounded-lg bg-[#081C2C] px-3.5 py-1.5 font-mono text-xs font-bold text-white shadow-2xs group-hover:bg-[#2563EB] transition-all"
                        >
                          <span>VIEW</span>
                          <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                        </span>
                      </div>
                    </Link>
                  ))}
                </div>

                {savedFilteredList.length > visibleCount && (
                  <div className="mt-8 flex flex-col items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => setVisibleCount((prev) => prev + 20)}
                      className="group inline-flex items-center gap-2 rounded-xl bg-[#081C2C] px-6 py-3 font-mono text-xs sm:text-sm font-bold text-white shadow-paper hover:bg-[#2563EB] transition-all cursor-pointer min-h-[44px]"
                    >
                      <span>SHOW MORE SAVED</span>
                      <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-mono font-bold">
                        +{Math.min(20, savedFilteredList.length - visibleCount)}
                      </span>
                    </button>
                    <p className="font-mono text-[11px] text-[#667085]">
                      Showing {Math.min(visibleCount, savedFilteredList.length)} of {savedFilteredList.length} saved papers
                    </p>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* ==================================================== */}
        {/* VIEW TAB: RECENTLY VIEWED (Client-side localStorage) */}
        {/* ==================================================== */}
        {viewTab === "recent" && (
          <div>
            <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#D9DEE5] pb-3 text-xs">
              <div className="font-mono font-bold text-[#081C2C]">
                <span>
                  {recentFilteredList.length} {recentFilteredList.length === 1 ? "RECENT PAPER" : "RECENT PAPERS"}
                </span>
                <span className="ml-2 font-normal text-[#667085]">(Last viewed in this browser)</span>
              </div>

              {recentPapers.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    clearRecent();
                    toast("Cleared recent paper history");
                  }}
                  className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-[#667085] hover:text-rose-600 transition-colors cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>Clear History</span>
                </button>
              )}
            </div>

            {recentFilteredList.length === 0 ? (
              <EmptyState
                title="No recently viewed papers"
                message={
                  recentPapers.length === 0
                    ? "Question papers you open from the archive will appear here automatically for quick re-reading."
                    : "No recently viewed papers match your search term."
                }
                actionLabel="Explore Question Bank"
                actionTo="/questions"
                onSecondaryAction={() => {
                  setSearchTerm("");
                  setViewTab("all");
                }}
                secondaryActionLabel="Browse All Papers"
              />
            ) : (
              <>
                <div className="rounded-2xl border border-[#D9DEE5] bg-white divide-y divide-[#D9DEE5] shadow-paper overflow-hidden">
                  {recentFilteredList.slice(0, visibleCount).map((paper) => {
                    const paperSaved = isSaved(paper.id);
                    return (
                      <Link
                        key={paper.id}
                        to={`/questions/${paper.id}`}
                        className="group relative flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4 p-3.5 sm:px-7 sm:py-5 transition-colors hover:bg-[#F7F7F4] cursor-pointer focus:outline-none focus:bg-[#F7F7F4] block"
                      >
                        <span className="absolute left-0 top-0 bottom-0 w-1 bg-[#2563EB] scale-y-0 group-hover:scale-y-100 transition-transform duration-150 origin-top" />

                        <div className="flex items-start sm:items-center gap-3 sm:gap-6 min-w-0">
                          <div className="shrink-0 text-left sm:text-center w-12 sm:w-16">
                            <span className="font-mono text-sm sm:text-base font-extrabold text-[#081C2C] group-hover:text-[#2563EB] transition-colors block">
                              {paper.year}
                            </span>
                            <span className="font-mono text-[9px] sm:text-[10px] uppercase tracking-wider text-[#667085] block">
                              {paper.examType.replace(" Examination", "")}
                            </span>
                          </div>

                          <div className="hidden sm:block h-9 w-px bg-[#D9DEE5]" />

                          <div className="min-w-0">
                            <h3 className="font-sans text-sm sm:text-lg font-bold text-[#081C2C] group-hover:text-[#2563EB] transition-colors leading-snug line-clamp-2 break-words">
                              {paper.paperName || paper.subject || paper.title}
                            </h3>
                            <div className="mt-0.5 sm:mt-1 flex flex-wrap items-center gap-1.5 sm:gap-2 font-mono text-[11px] sm:text-xs text-[#667085]">
                              <span className="font-bold text-[#081C2C]">{paper.course}</span>
                              <span>·</span>
                              <span>Semester {paper.semester || 1}</span>
                              <span>·</span>
                              <span>{paper.year}</span>
                              <span>·</span>
                              <span className="text-[#2563EB] font-medium">{paper.examType}</span>
                              {paper.paperCode && (
                                <>
                                  <span>·</span>
                                  <span className="text-[#4B5563] font-medium">{paper.paperCode}</span>
                                </>
                              )}
                              <span>·</span>
                              <span className="text-[#98A2B3]">Viewed {formatRelativeTime(paper.timestamp)}</span>
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-2.5 self-end sm:self-center shrink-0">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              const savedPaper: QuestionPaper = {
                                id: paper.id,
                                paperId: paper.id,
                                status: "approved",
                                title: paper.title,
                                paperName: paper.paperName || paper.title,
                                subject: paper.subject,
                                subjectShort: paper.subjectShort,
                                course: paper.course,
                                courseId: paper.courseId || "general",
                                semester: paper.semester,
                                year: paper.year,
                                examType: paper.examType,
                                paperCode: paper.paperCode,
                                pageCount: paper.pageCount,
                                college: "MPC Autonomous College",
                                collegeId: "mpc",
                                uploadedAt: new Date(paper.timestamp).toISOString(),
                                pages: [],
                              };
                              const nowSaved = toggleSave(savedPaper);
                              toast(nowSaved ? "Paper saved to bookmarks" : "Paper removed from bookmarks");
                            }}
                            className={cn(
                              "grid h-8 w-8 place-items-center rounded-lg border transition-colors cursor-pointer",
                              paperSaved
                                ? "border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]"
                                : "border-[#D9DEE5] bg-white text-[#667085] hover:border-[#081C2C] hover:text-[#081C2C]"
                            )}
                            title={paperSaved ? "Remove from bookmarks" : "Save paper"}
                            aria-label={paperSaved ? "Remove from bookmarks" : "Save paper"}
                          >
                            {paperSaved ? (
                              <BookmarkCheck className="h-4 w-4 fill-[#2563EB]" />
                            ) : (
                              <Bookmark className="h-4 w-4" />
                            )}
                          </button>

                          <span
                            className="inline-flex items-center gap-1 rounded-lg bg-[#081C2C] px-3.5 py-1.5 font-mono text-xs font-bold text-white shadow-2xs group-hover:bg-[#2563EB] transition-all"
                          >
                            <span>VIEW</span>
                            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                          </span>
                        </div>
                      </Link>
                    );
                  })}
                </div>

                {recentFilteredList.length > visibleCount && (
                  <div className="mt-8 flex flex-col items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => setVisibleCount((prev) => prev + 20)}
                      className="group inline-flex items-center gap-2 rounded-xl bg-[#081C2C] px-6 py-3 font-mono text-xs sm:text-sm font-bold text-white shadow-paper hover:bg-[#2563EB] transition-all cursor-pointer min-h-[44px]"
                    >
                      <span>SHOW MORE RECENT</span>
                      <span className="rounded-full bg-white/20 px-2 py-0.5 text-[11px] font-mono font-bold">
                        +{Math.min(20, recentFilteredList.length - visibleCount)}
                      </span>
                    </button>
                    <p className="font-mono text-[11px] text-[#667085]">
                      Showing {Math.min(visibleCount, recentFilteredList.length)} of {recentFilteredList.length} recent papers
                    </p>
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </Container>
    </Page>
  );
}
