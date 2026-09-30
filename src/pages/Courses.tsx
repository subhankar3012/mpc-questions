import { ArrowRight, BookOpen, Layers } from "lucide-react";
import { Link } from "react-router-dom";
import { Container, Page } from "@/components/Layout";
import { CourseCardSkeleton, ErrorState } from "@/components/States";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useQuery } from "@/hooks/useQuery";
import { getCourses, getQuestions } from "@/services/api";

export default function Courses() {
  usePageMeta("Courses", "Browse question papers by academic program and semester.");
  const coursesQuery = useQuery(getCourses);
  const papersQuery = useQuery(() => getQuestions());

  const papers = papersQuery.data ?? [];
  const courseCounts = papers.reduce<Record<string, number>>((acc, p) => {
    acc[p.courseId] = (acc[p.courseId] ?? 0) + 1;
    return acc;
  }, {});

  return (
    <Page>
      <Container className="max-w-4xl py-8 sm:py-12">
        <header className="mb-8">
          <h1 className="text-2xl sm:text-3xl font-bold tracking-tight text-ink">Courses</h1>
          <p className="mt-1 text-sm text-muted">
            Select an academic course to view its semester curriculum and question papers.
          </p>
        </header>

        {coursesQuery.error ? (
          <ErrorState error={coursesQuery.error} onRetry={coursesQuery.retry} />
        ) : coursesQuery.loading || !coursesQuery.data ? (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <CourseCardSkeleton key={i} />
            ))}
          </div>
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {coursesQuery.data.map((c) => {
              const count = courseCounts[c.id] ?? 0;
              return (
                <div
                  key={c.id}
                  className="rounded-md border border-line bg-white p-5 shadow-xs flex flex-col justify-between hover:border-line-strong transition-colors"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-base font-bold text-ink">{c.code}</span>
                      <span className="rounded bg-black/5 px-2 py-0.5 text-xs font-medium text-muted">
                        {c.semesters} Semesters
                      </span>
                    </div>
                    <h2 className="text-xs text-ink-soft line-clamp-2 leading-relaxed mb-4">
                      {c.name}
                    </h2>
                  </div>

                  <div className="pt-3 border-t border-line flex items-center justify-between">
                    <span className="text-xs text-muted">
                      {count} paper{count === 1 ? "" : "s"}
                    </span>
                    <Link
                      to={`/questions?course=${c.id}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-brand hover:underline"
                    >
                      View Papers <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Container>
    </Page>
  );
}
