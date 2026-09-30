import { ChevronDown, SlidersHorizontal } from "lucide-react";
import { useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { FilterBar, type FilterValues } from "@/components/FilterBar";
import { Container, Page } from "@/components/Layout";
import { PaperList } from "@/components/PaperRow";
import { EmptyState, ErrorState, PaperRowSkeleton } from "@/components/States";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useQuery } from "@/hooks/useQuery";
import { getColleges, getCourses, getExamTypes, getQuestions, getSubjects, getYears } from "@/services/api";
import type { QuestionPaper } from "@/types";

type SortOption = "newest" | "oldest" | "subject";

export default function QuestionBank() {
  const [params, setParams] = useSearchParams();
  const [sortBy, setSortBy] = useState<SortOption>("newest");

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
        ? getSubjects(values.course, values.semester ? Number(values.semester) : undefined, values.college || undefined)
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

  usePageMeta("Question Bank", "Browse all available previous-year question papers.");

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

  const uploadHref = useMemo(() => {
    const q = new URLSearchParams();
    if (values.college) q.set("college", values.college);
    if (values.course) q.set("course", values.course);
    if (values.semester) q.set("semester", values.semester);
    if (values.subject) q.set("subject", values.subject);
    if (values.year) q.set("year", values.year);
    if (values.examType) q.set("exam", values.examType);
    return `/upload${q.toString() ? `?${q.toString()}` : ""}`;
  }, [values]);

  const rawList = papersQuery.data ?? [];

  const sortedList = useMemo(() => {
    const copy = [...rawList];
    if (sortBy === "oldest") {
      return copy.sort((a, b) => a.year - b.year || a.subject.localeCompare(b.subject));
    }
    if (sortBy === "subject") {
      return copy.sort((a, b) => a.subject.localeCompare(b.subject) || b.year - a.year);
    }
    // "newest" by default
    return copy.sort((a, b) => b.year - a.year || b.uploadedAt.localeCompare(a.uploadedAt));
  }, [rawList, sortBy]);

  return (
    <Page>
      <Container className="max-w-5xl py-8 sm:py-12">
        {/* 12. Page heading and supporting text */}
        <header className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">Question Bank</h1>
          <p className="mt-1 text-sm text-muted">Browse all available previous-year question papers.</p>
        </header>

        {/* Filter Panel */}
        <section className="mb-8">
          <FilterBar
            values={values}
            onChange={handleFilterChange}
            colleges={collegesQuery.data ?? []}
            courses={coursesQuery.data ?? []}
            subjects={subjectsQuery.data ?? []}
            examTypes={examTypesQuery.data ?? []}
            years={yearsQuery.data ?? []}
          />
        </section>

        {/* 13. Results header with count and optional sorting */}
        <section aria-live="polite">
          <div className="mb-3 flex items-center justify-between gap-4">
            <h2 className="text-sm font-semibold tracking-tight text-ink">
              {papersQuery.loading ? (
                "Loading papers…"
              ) : (
                <span>
                  {sortedList.length} question paper{sortedList.length === 1 ? "" : "s"}
                </span>
              )}
            </h2>

            {/* Optional Sorting Dropdown */}
            <div className="flex items-center gap-1.5 text-xs text-muted">
              <span>Sort:</span>
              <div className="relative">
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value as SortOption)}
                  className="appearance-none rounded border border-line bg-white py-1 pl-2 pr-6 text-xs font-medium text-ink focus:border-brand focus:outline-none"
                  aria-label="Sort papers"
                >
                  <option value="newest">Newest first</option>
                  <option value="oldest">Oldest first</option>
                  <option value="subject">Subject (A–Z)</option>
                </select>
                <ChevronDown className="pointer-events-none absolute right-1.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted" />
              </div>
            </div>
          </div>

          {/* Results rows */}
          {papersQuery.error ? (
            <ErrorState error={papersQuery.error} onRetry={papersQuery.retry} />
          ) : papersQuery.loading ? (
            <PaperRowSkeleton count={6} />
          ) : sortedList.length === 0 ? (
            <EmptyState
              title="No question papers found."
              message="We don't have a matching paper yet."
              uploadHref={uploadHref}
              actionLabel="Upload It"
            />
          ) : (
            <PaperList papers={sortedList} showCollege={true} actionText="View Paper →" />
          )}
        </section>
      </Container>
    </Page>
  );
}
