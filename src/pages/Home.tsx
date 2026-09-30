import { ArrowRight, FileUp } from "lucide-react";
import { Link } from "react-router-dom";
import { ButtonLink } from "@/components/Button";
import { Container, Page } from "@/components/Layout";
import { PaperFinder } from "@/components/PaperFinder";
import { PaperList } from "@/components/PaperRow";
import { ErrorState, PaperRowSkeleton } from "@/components/States";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useQuery } from "@/hooks/useQuery";
import { getCourses, getRecentQuestions } from "@/services/api";

export default function Home() {
  usePageMeta("", "Find question papers from your college, course, semester and subject.");
  const coursesQuery = useQuery(getCourses);
  const recentQuery = useQuery(() => getRecentQuestions(5));

  return (
    <Page>
      <Container className="max-w-4xl py-8 sm:py-12">
        {/* 6. Top section: Minimalist, information-first */}
        <section className="mb-8">
          <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            Previous Year Questions,<br />
            <span className="text-ink-soft">All in One Place.</span>
          </h1>
          <p className="mt-2 text-sm text-muted sm:text-base max-w-xl">
            Find question papers from your college, course, semester and subject.
          </p>
        </section>

        {/* 7. Main Paper Finder (Structured progressive selection) */}
        <section className="mb-10">
          <PaperFinder />
        </section>

        {/* 9. Quick Access / Browse by Course */}
        <section className="mb-10">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-xs font-semibold uppercase tracking-wider text-muted">Quick Access</h2>
            <Link to="/courses" className="text-xs font-medium text-brand hover:underline flex items-center gap-1">
              All Courses <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <div className="flex flex-wrap gap-2">
            {(coursesQuery.data ?? []).map((c) => (
              <Link
                key={c.id}
                to={`/questions?course=${c.id}`}
                className="inline-flex items-center gap-1.5 rounded border border-line bg-white px-3.5 py-1.5 text-xs font-semibold text-ink hover:border-line-strong hover:bg-black/[0.02] transition-colors shadow-2xs"
              >
                <span>{c.code}</span>
                <span className="text-muted font-normal">({c.semesters} Sem)</span>
              </Link>
            ))}
            <Link
              to="/courses"
              className="inline-flex items-center gap-1 rounded border border-dashed border-line-strong px-3 py-1.5 text-xs font-medium text-muted hover:text-ink hover:border-ink/40 transition-colors"
            >
              Other Courses →
            </Link>
          </div>
        </section>

        {/* 10. Recently Added Papers */}
        <section className="mb-12">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold tracking-tight text-ink">Recently Added</h2>
            <Link to="/questions" className="text-xs font-medium text-brand hover:underline">
              View all papers
            </Link>
          </div>

          {recentQuery.error ? (
            <ErrorState error={recentQuery.error} onRetry={recentQuery.retry} />
          ) : recentQuery.loading || !recentQuery.data ? (
            <PaperRowSkeleton count={4} />
          ) : (
            <PaperList papers={recentQuery.data} showCollege={false} actionText="View →" />
          )}
        </section>

        {/* 11. Missing Paper CTA */}
        <section className="rounded-md border border-line bg-[#fbfaf6] p-5 sm:p-6 transition-colors">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div>
              <h2 className="text-sm font-semibold text-ink">Can't find a question paper?</h2>
              <p className="mt-1 text-xs text-ink-soft max-w-lg leading-relaxed">
                If you have the paper, upload it and help other students find it.
              </p>
            </div>
            <div className="shrink-0">
              <ButtonLink
                to="/upload"
                variant="secondary"
                size="md"
                className="font-semibold text-xs"
                icon={<FileUp className="h-3.5 w-3.5" />}
              >
                Upload a Paper
              </ButtonLink>
            </div>
          </div>
        </section>
      </Container>
    </Page>
  );
}
