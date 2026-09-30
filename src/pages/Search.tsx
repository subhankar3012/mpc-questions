import { Search as SearchIcon } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { Container, Page } from "@/components/Layout";
import { PaperList } from "@/components/PaperRow";
import { SearchBar } from "@/components/SearchBar";
import { EmptyState, ErrorState, PaperRowSkeleton } from "@/components/States";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useQuery } from "@/hooks/useQuery";
import { searchQuestions } from "@/services/api";

const SUGGESTIONS = ["DBMS", "Operating Systems", "BCA", "2025", "B.Sc ITM", "Java", "Python", "Marketing", "Algorithms"];

export default function Search() {
  const [params] = useSearchParams();
  const q = params.get("q")?.trim() ?? "";
  usePageMeta(q ? `Search results for "${q}"` : "Search Question Papers", "Search previous-year question papers by subject, course, college, year or exam type.");
  const results = useQuery(() => searchQuestions(q), [q]);
  const list = results.data ?? [];

  return (
    <Page>
      <Container className="max-w-5xl py-8 sm:py-12">
        {/* Search Input Bar */}
        <div className="mb-6">
          <SearchBar
            size="hero"
            initialValue={q}
            autoFocus={!q}
            suggestions={false}
            placeholder="Search by subject name, course acronym, or year (e.g. DBMS, BCA, 2024)..."
          />
        </div>

        {!q ? (
          <div className="rounded-2xl border border-line bg-surface p-6 sm:p-8 shadow-xs">
            <h1 className="text-xl font-bold tracking-tight text-navy">
              Search the Question Archive
            </h1>
            <p className="mt-1 text-xs text-ink-muted leading-relaxed">
              Search by subject code, full course name, examination year, or specific semester.
            </p>

            <div className="mt-6 border-t border-line/60 pt-5">
              <p className="text-xs font-bold uppercase tracking-wider text-ink-muted mb-3">
                Frequent Searches
              </p>
              <div className="flex flex-wrap gap-2">
                {SUGGESTIONS.map((s) => (
                  <Link
                    key={s}
                    to={`/search?q=${encodeURIComponent(s)}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface-soft px-3 py-1.5 text-xs font-semibold text-navy hover:border-academic-blue hover:bg-blue-50 hover:text-academic-blue transition-colors shadow-2xs"
                  >
                    <SearchIcon className="h-3 w-3 text-ink-muted" aria-hidden="true" />
                    <span>{s}</span>
                  </Link>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <section className="py-2" aria-live="polite">
            <div className="mb-5 flex items-center justify-between border-b border-line pb-3">
              <div>
                <h1 className="text-xl font-bold tracking-tight text-navy sm:text-2xl">
                  Search results for "{q}"
                </h1>
                <p className="mt-0.5 text-xs text-ink-muted">
                  {results.loading ? "Searching..." : `${list.length} question paper${list.length === 1 ? "" : "s"} matched`}
                </p>
              </div>

              <Link
                to="/questions"
                className="text-xs font-semibold text-academic-blue hover:underline"
              >
                Clear search
              </Link>
            </div>

            {results.error ? (
              <ErrorState error={results.error} onRetry={results.retry} />
            ) : results.loading ? (
              <div className="space-y-3">
                <PaperRowSkeleton count={4} />
              </div>
            ) : list.length === 0 ? (
              <EmptyState
                title={`No papers found for "${q}"`}
                message="Double check the spelling or search using another keyword."
                actionLabel="Upload Missing Paper"
                actionTo="/upload"
                onSecondaryAction={() => window.history.back()}
                secondaryActionLabel="Go Back"
              />
            ) : (
              <PaperList papers={list} showCollege={true} />
            )}
          </section>
        )}
      </Container>
    </Page>
  );
}
