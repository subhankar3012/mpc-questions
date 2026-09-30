import { Search as SearchIcon } from "lucide-react";
import { Link, useSearchParams } from "react-router-dom";
import { Container, Page } from "@/components/Layout";
import { PaperList } from "@/components/PaperRow";
import { SearchBar } from "@/components/SearchBar";
import { EmptyState, ErrorState, PaperRowSkeleton } from "@/components/States";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useQuery } from "@/hooks/useQuery";
import { searchQuestions } from "@/services/api";

const SUGGESTIONS = ["DBMS", "Operating Systems", "BCA", "2025", "Mid Semester", "Java", "Python", "Marketing"];

export default function Search() {
  const [params] = useSearchParams();
  const q = params.get("q")?.trim() ?? "";
  usePageMeta(q ? `Search results for "${q}"` : "Search", "Search previous-year question papers by subject, course, college, year or exam type.");
  const results = useQuery(() => searchQuestions(q), [q]);
  const list = results.data ?? [];

  return (
    <Page>
      <Container className="max-w-4xl py-8 sm:py-12">
        {/* Search Input Bar */}
        <div className="mb-6">
          <SearchBar size="hero" initialValue={q} autoFocus={!q} suggestions={false} placeholder="Search question papers..." />
        </div>

        {!q ? (
          <div className="py-6">
            <h1 className="text-lg font-bold tracking-tight text-ink">Search the Question Bank</h1>
            <p className="mt-1 text-xs text-muted">
              Search by subject name, course acronym, college name, year, or exam type.
            </p>
            <div className="mt-4">
              <p className="text-xs font-semibold uppercase tracking-wider text-muted mb-2">Common searches</p>
              <div className="flex flex-wrap gap-2">
                {SUGGESTIONS.map((s) => (
                  <Link
                    key={s}
                    to={`/search?q=${encodeURIComponent(s)}`}
                    className="inline-flex items-center gap-1.5 rounded border border-line bg-white px-3 py-1 text-xs font-medium text-ink-soft hover:border-line-strong hover:text-ink transition-colors"
                  >
                    <SearchIcon className="h-3 w-3 text-muted" aria-hidden /> {s}
                  </Link>
                ))}
              </div>
            </div>
          </div>
        ) : (
          /* Results matching prompt section 14:
             Search results for "DBMS"
             12 papers found
             DBMS
             MPC · BCA · Semester 4
             2025 · End Semester
          */
          <section className="py-4" aria-live="polite">
            <div className="mb-4">
              <h1 className="text-xl font-bold tracking-tight text-ink sm:text-2xl">
                Search results for "{q}"
              </h1>
              <p className="mt-1 text-xs text-muted">
                {results.loading ? "Searching repository…" : `${list.length} paper${list.length === 1 ? "" : "s"} found`}
              </p>
            </div>

            {results.error ? (
              <ErrorState error={results.error} onRetry={results.retry} />
            ) : results.loading ? (
              <PaperRowSkeleton count={5} />
            ) : list.length === 0 ? (
              <EmptyState
                title="No question papers found."
                message={`We couldn't find any papers matching "${q}".`}
                uploadHref={`/upload`}
                actionLabel="Upload It"
              >
                <div className="mt-3">
                  <Link to="/questions" className="text-xs font-semibold text-brand hover:underline">
                    Browse All Papers in Question Bank →
                  </Link>
                </div>
              </EmptyState>
            ) : (
              <PaperList papers={list} showCollege={true} actionText="View Paper →" />
            )}
          </section>
        )}
      </Container>
    </Page>
  );
}
