import { ArrowRight, ArrowUpDown, Download, Search, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { FilterBar, type FilterValues } from "@/components/FilterBar";
import { Container, Page } from "@/components/Layout";
import { EmptyState, ErrorState, PaperRowSkeleton } from "@/components/States";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useQuery } from "@/hooks/useQuery";
import { paperUrl } from "@/lib/format";
import { getColleges, getCourses, getExamTypes, getQuestions, getSubjects, getYears } from "@/services/api";
import type { QuestionPaper } from "@/types";

type SortOption = "newest" | "oldest" | "subject";

export default function QuestionBank() {
  const [params, setParams] = useSearchParams();
  const [sortBy, setSortBy] = useState<SortOption>("newest");
  const [searchTerm, setSearchTerm] = useState("");

  const values: FilterValues = {
    college: params.get("college") ?? "",
    course: params.get("course") ?? "",
    semester: params.get("semester") ?? "",
    subject: params.get("subject") ?? "",
    year: params.get("year") ?? "",
    examType: params.get("exam") ?? "",
  };

  const collegesQuery = useQuery(getColleges);
  const coursesQuery = useQuery(() => getCourses(values.college || undefined), [values.college]);
  const subjectsQuery = useQuery(
    () =>
      values.course
        ? getSubjects(
            values.course,
            values.semester ? Number(values.semester) : undefined,
            values.college || undefined,
          )
        : Promise.resolve([]),
    [values.course, values.semester, values.college],
  );
  const examTypesQuery = useQuery(getExamTypes);
  const yearsQuery = useQuery(getYears);

  const papersQuery = useQuery(
    () =>
      getQuestions({
        college: values.college || undefined,
        course: values.course || undefined,
        semester: values.semester ? Number(values.semester) : undefined,
        subject: values.subject || undefined,
        year: values.year ? Number(values.year) : undefined,
        examType: values.examType || undefined,
      }),
    [values.college, values.course, values.semester, values.subject, values.year, values.examType],
  );

  usePageMeta("Question Bank Archive", "Browse and download previous-year question papers for MPC Autonomous College.");

  const handleFilterChange = (nextValues: FilterValues) => {
    const next = new URLSearchParams();
    if (nextValues.college) next.set("college", nextValues.college);
    if (nextValues.course) next.set("course", nextValues.course);
    if (nextValues.semester) next.set("semester", nextValues.semester);
    if (nextValues.subject) next.set("subject", nextValues.subject);
    if (nextValues.year) next.set("year", nextValues.year);
    if (nextValues.examType) next.set("exam", nextValues.examType);
    setParams(next, { replace: true });
  };

  const rawList = papersQuery.data ?? [];

  // Filter by local search term if typed
  const filteredList = useMemo(() => {
    if (!searchTerm.trim()) return rawList;
    const q = searchTerm.toLowerCase();
    return rawList.filter(
      (p) =>
        p.subject.toLowerCase().includes(q) ||
        p.subjectShort.toLowerCase().includes(q) ||
        p.course.toLowerCase().includes(q) ||
        String(p.year).includes(q) ||
        p.examType.toLowerCase().includes(q),
    );
  }, [rawList, searchTerm]);

  // Sort list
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

  const handleDownload = (paper: QuestionPaper, e: React.MouseEvent) => {
    e.stopPropagation();
    const blob = new Blob(
      [
        `%PDF-1.4\n% MPC Autonomous College, Baripada\nSubject: ${paper.subject}\nCourse: ${paper.course} Sem ${paper.semester}\nYear: ${paper.year} (${paper.examType})`,
      ],
      { type: "application/pdf" },
    );
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${paper.course}-Sem${paper.semester}-${paper.subjectShort}-${paper.year}.pdf`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <Page>
      {/* 15. Header Banner */}
      <section className="border-b border-[#D9DEE5] bg-[#F7F7F4] py-8 sm:py-12 bg-archive-grid">
        <Container className="max-w-7xl">
          <div className="max-w-3xl">
            {/* Top Insignia Tag */}
            <div className="inline-flex items-center gap-2 rounded-md border border-[#D9DEE5] bg-white px-3 py-1 font-mono text-xs font-bold text-[#081C2C] shadow-2xs mb-3">
              <span className="text-[#2563EB]">●</span>
              <span>ARCHIVE / ALL PAPERS</span>
              <span className="text-[#CBD5E1]">|</span>
              <span className="text-[#667085]">MPC AUTONOMOUS</span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#081C2C]">
              Question Bank
            </h1>
            <p className="mt-2 text-base text-[#4B5563] sm:text-lg leading-relaxed">
              Explore catalogued examination papers. Use the filters to narrow down by academic
              course, semester, examination year, or specific subject.
            </p>

            {/* Large Search Input */}
            <div className="relative mt-6">
              <Search className="pointer-events-none absolute left-4 top-1/2 h-5 w-5 -translate-y-1/2 text-[#667085]" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search by subject name (DBMS, C, Java), course (BCA, MCA), or year..."
                className="h-12 w-full rounded-xl border border-[#D9DEE5] bg-white pl-11 pr-10 font-sans text-sm text-[#081C2C] placeholder:text-[#98A2B3] shadow-paper focus:border-[#2563EB] focus:outline-none focus:ring-2 focus:ring-[#2563EB]/20 transition-all"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => setSearchTerm("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-[#667085] hover:text-[#081C2C]"
                  aria-label="Clear search"
                >
                  <X className="h-4 w-4" />
                </button>
              )}
            </div>
          </div>
        </Container>
      </section>

      {/* Main Content Area */}
      <Container className="max-w-7xl py-8 sm:py-12">
        {/* Filter Controls Bar */}
        <div className="mb-6">
          <FilterBar
            values={values}
            onChange={handleFilterChange}
            colleges={collegesQuery.data ?? []}
            courses={coursesQuery.data ?? []}
            subjects={subjectsQuery.data ?? []}
            examTypes={examTypesQuery.data ?? []}
            years={yearsQuery.data ?? []}
          />
        </div>

        {/* Results Metadata Bar: Count + Sorting */}
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-[#D9DEE5] pb-3 text-xs">
          <div className="font-mono font-bold text-[#081C2C]">
            {papersQuery.loading ? (
              <span className="text-[#667085]">SEARCHING ARCHIVE...</span>
            ) : (
              <span>
                {sortedList.length} {sortedList.length === 1 ? "PAPER" : "PAPERS"} CATALOGUED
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
              <option value="subject">Subject A–Z</option>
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
              handleFilterChange({ college: "", course: "", semester: "", subject: "", year: "", examType: "" });
            }}
            secondaryActionLabel="Clear All Filters"
          />
        ) : (
          /* Section 15: Editorial Document Rows */
          <div className="rounded-2xl border border-[#D9DEE5] bg-white divide-y divide-[#D9DEE5] shadow-paper overflow-hidden">
            {sortedList.map((paper) => (
              <div
                key={paper.id}
                className="group relative flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 sm:px-7 sm:py-5 transition-colors hover:bg-[#F7F7F4]"
              >
                {/* Expandable blue accent line on hover */}
                <span className="absolute left-0 top-0 bottom-0 w-1 bg-[#2563EB] scale-y-0 group-hover:scale-y-100 transition-transform duration-150 origin-top" />

                <div className="flex items-start sm:items-center gap-4 sm:gap-6 min-w-0">
                  {/* Year & Exam Badge */}
                  <div className="shrink-0 text-left sm:text-center w-16">
                    <span className="font-mono text-base font-extrabold text-[#081C2C] group-hover:text-[#2563EB] transition-colors block">
                      {paper.year}
                    </span>
                    <span className="font-mono text-[10px] uppercase tracking-wider text-[#667085] block">
                      {paper.examType.replace(" Examination", "")}
                    </span>
                  </div>

                  {/* Separator Pipe */}
                  <div className="hidden sm:block h-9 w-px bg-[#D9DEE5]" />

                  {/* Large Subject Name & Metadata */}
                  <div className="min-w-0">
                    <Link
                      to={paperUrl(paper)}
                      className="group-hover:text-[#2563EB] transition-colors focus:outline-none block"
                    >
                      <h3 className="truncate font-sans text-base sm:text-lg font-bold text-[#081C2C]">
                        {paper.subject.toUpperCase()}
                      </h3>
                    </Link>
                    <div className="mt-1 flex flex-wrap items-center gap-2 font-mono text-xs text-[#667085]">
                      <span className="font-bold text-[#081C2C]">{paper.course}</span>
                      <span>·</span>
                      <span>SEM {paper.semester}</span>
                      <span>·</span>
                      <span>{paper.year}</span>
                      <span>·</span>
                      <span className="text-[#2563EB] font-medium">{paper.examType}</span>
                    </div>
                  </div>
                </div>

                {/* Actions: Direct PDF Download & View Button */}
                <div className="flex items-center gap-2.5 self-end sm:self-center shrink-0">
                  <button
                    type="button"
                    onClick={(e) => handleDownload(paper, e)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-3 py-1.5 font-mono text-xs font-semibold text-[#4B5563] hover:border-[#081C2C] hover:text-[#081C2C] transition-colors shadow-2xs"
                    title="Download PDF directly"
                  >
                    <Download className="h-3.5 w-3.5 text-[#667085]" />
                    <span>PDF</span>
                  </button>

                  <Link
                    to={paperUrl(paper)}
                    className="inline-flex items-center gap-1 rounded-lg bg-[#081C2C] px-3.5 py-1.5 font-mono text-xs font-bold text-white shadow-2xs hover:bg-[#2563EB] transition-all"
                  >
                    <span>VIEW</span>
                    <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </Container>
    </Page>
  );
}
