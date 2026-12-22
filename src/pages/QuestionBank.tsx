import { Bookmark, Clock, Home as HomeIcon, Layers, Plus, Trash2 } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AdSlot } from "@/components/AdSlot";
import { AsyncBoundary } from "@/components/AsyncBoundary";
import { Container, Page } from "@/components/Layout";
import {
  FeedSkeletonCards,
  ProgressiveLoadMoreButton,
} from "@/components/ProgressiveFeedFooter";
import { QuestionPostCard } from "@/components/QuestionPostCard";
import { QuestionFeedSkeleton } from "@/components/Skeletons";
import {
  EMPTY_UNIFIED_FILTERS,
  UnifiedFilterBar,
  type UnifiedFilterValues,
} from "@/components/UnifiedFilterBar";
import { useToast } from "@/components/Toast";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useIntersectionSentinel } from "@/hooks/useProgressiveFeed";
import { useQuery } from "@/hooks/useQuery";
import { useUserLibrary } from "@/hooks/useUserLibrary";
import {
  getAvailableFacets,
  searchQuestionPosts,
} from "@/services/questionPaperService";
import type { LibraryPaperMeta } from "@/services/userLibraryService";
import type { QuestionPaper } from "@/types";
import { cn } from "@/utils/cn";

function toQuestionPost(item: LibraryPaperMeta): QuestionPaper {
  return {
    id: item.id,
    paperId: item.id,
    slug: item.slug,
    title: item.title,
    paperName: item.paperName || item.subject,
    subject: item.subject,
    subjectShort: item.subjectShort || item.subject,
    course: item.course,
    courseId: item.courseId || "",
    semester: item.semester,
    year: item.year,
    examType: item.examType as QuestionPaper["examType"],
    paperCode: item.paperCode,
    pageCount: item.pageCount,
    status: "approved",
    pages: [],
    collegeId: "mpc",
    college: "MPC",
    uploadedAt: new Date(item.timestamp || Date.now()).toISOString(),
    uploadedByName: "MPC Student Contributor",
  };
}

type ViewTab = "all" | "saved" | "recent";
const PAGE_SIZE = 9;

export default function QuestionBank() {
  const [params, setParams] = useSearchParams();
  const [viewTab, setViewTab] = useState<ViewTab>(
    (params.get("tab") as ViewTab) || "all"
  );
  const toast = useToast();

  const { savedPapers, recentPapers, isSaved, toggleSave, clearSaved, clearRecent } =
    useUserLibrary();

  const values: UnifiedFilterValues = {
    q: params.get("q") ?? "",
    department: params.get("dept") ?? params.get("stream") ?? "",
    course: params.get("course") ?? "",
    semester: params.get("semester") ?? params.get("sem") ?? "",
    subject: params.get("subject") ?? "",
    year: params.get("year") ?? "",
    examType: params.get("exam") ?? params.get("type") ?? params.get("examType") ?? "",
  };

  const facetsQuery = useQuery(() => getAvailableFacets(), []);

  // Progressive infinite feed state (9 posts per viewport batch)
  const [posts, setPosts] = useState<QuestionPaper[]>([]);
  const [totalCount, setTotalCount] = useState(0);
  const [page, setPage] = useState(1);
  const [initialLoading, setInitialLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [fetchError, setFetchError] = useState<Error | null>(null);
  const activeAbortRef = useRef<AbortController | null>(null);
  const hasLoadedOnceRef = useRef(false);

  const filterKey = JSON.stringify({
    q: values.q,
    d: values.department,
    c: values.course,
    s: values.semester,
    sub: values.subject,
    y: values.year,
    e: values.examType,
  });

  const loadPage = useCallback(
    async (targetPage: number, replace: boolean) => {
      activeAbortRef.current?.abort();
      const controller = new AbortController();
      activeAbortRef.current = controller;

      if (replace) {
        if (!hasLoadedOnceRef.current) {
          setInitialLoading(true);
        } else {
          setIsRefreshing(true);
        }
        setFetchError(null);
      } else {
        setLoadingMore(true);
      }

      try {
        const res = await searchQuestionPosts({
          searchQuery: values.q || undefined,
          department: values.department || undefined,
          course: values.course || undefined,
          semester: values.semester ? Number(values.semester) : undefined,
          subject: values.subject || undefined,
          year: values.year ? Number(values.year) : undefined,
          examType: values.examType || undefined,
          page: targetPage,
          pageSize: PAGE_SIZE,
          signal: controller.signal,
        });

        if (controller.signal.aborted) return;

        hasLoadedOnceRef.current = true;
        setTotalCount(res.totalCount);
        setPage(targetPage);
        setPosts((prev) => {
          if (replace) return res.papers;
          const existing = new Set(prev.map((p) => p.id));
          return [...prev, ...res.papers.filter((p) => !existing.has(p.id))];
        });
      } catch (err: any) {
        if (controller.signal.aborted) return;
        setFetchError(err instanceof Error ? err : new Error("Failed to load question papers"));
      } finally {
        if (!controller.signal.aborted) {
          setInitialLoading(false);
          setIsRefreshing(false);
          setLoadingMore(false);
        }
      }
    },
    [
      values.q,
      values.department,
      values.course,
      values.semester,
      values.subject,
      values.year,
      values.examType,
    ]
  );

  // Reset and load first 9 posts whenever filterKey changes
  useEffect(() => {
    void loadPage(1, true);
  }, [filterKey, loadPage]);

  const hasMore = viewTab === "all" && posts.length < totalCount;

  // Shared IntersectionObserver sentinel for seamless progressive loading
  const sentinelRef = useIntersectionSentinel({
    enabled: hasMore && !initialLoading && !loadingMore,
    onLoadMore: () => void loadPage(page + 1, false),
  });

  const isEmptySearch =
    viewTab === "all" &&
    hasLoadedOnceRef.current &&
    !initialLoading &&
    !fetchError &&
    posts.length === 0;
  const activeFiltersSummary = [
    values.q.trim() ? `Query: "${values.q.trim()}"` : null,
    values.department || values.course ? `Dept: ${values.department || values.course}` : null,
    values.semester ? `Sem ${values.semester}` : null,
    values.year ? `Year ${values.year}` : null,
    values.examType ? values.examType : null,
    values.subject ? values.subject : null,
  ].filter(Boolean);
  const hasFilterSelection = activeFiltersSummary.length > 0;
  const isDeptOnlyEmpty =
    !values.q.trim() &&
    Boolean(values.department || values.course || values.semester) &&
    isEmptySearch;

  usePageMeta(
    "Question Bank | MPC Autonomous College | MPC Questions",
    "Browse verified previous-year question papers by department, semester, exam year, and exam type for MPC Autonomous College, Baripada.",
    undefined,
    { isNoindex: hasFilterSelection && isEmptySearch }
  );

  const syncParams = (next: UnifiedFilterValues, nextTab = viewTab) => {
    const p = new URLSearchParams();
    if (next.q.trim()) p.set("q", next.q);
    if (next.department) p.set("dept", next.department);
    if (next.course) p.set("course", next.course);
    if (next.semester) p.set("semester", next.semester);
    if (next.subject) p.set("subject", next.subject);
    if (next.year) p.set("year", next.year);
    if (next.examType) p.set("exam", next.examType);
    if (nextTab !== "all") p.set("tab", nextTab);
    setParams(p, { replace: true });
  };

  const handleFilterChange = (next: UnifiedFilterValues) => {
    if (viewTab !== "all") setViewTab("all");
    syncParams(next, "all");
  };

  const handleTabChange = (nextTab: ViewTab) => {
    setViewTab(nextTab);
    syncParams(values, nextTab);
  };

  const displayedPosts: QuestionPaper[] =
    viewTab === "saved"
      ? savedPapers.map(toQuestionPost)
      : viewTab === "recent"
      ? recentPapers.map(toQuestionPost)
      : posts;

  return (
    <Page className="pb-16 bg-[#F7F7F4]">
      {/* Hybrid Intro Header (Dotted Archive Grid + SEO Description, No AI Pill) */}
      <section className="border-b border-[#D9DEE5] bg-[#F7F7F4] bg-archive-grid py-6 sm:py-8">
        <Container>
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="max-w-2xl">
              <nav
                className="mb-2 flex items-center gap-2 font-mono text-xs font-semibold text-[#667085]"
                aria-label="Breadcrumb"
              >
                <Link to="/" className="inline-flex items-center gap-1 hover:text-[#2563EB] transition-colors">
                  <HomeIcon className="h-3.5 w-3.5" />
                  <span>HOME</span>
                </Link>
                <span>/</span>
                <span className="font-bold text-[#081C2C]">QUESTION BANK</span>
              </nav>
              <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#081C2C]">
                Question Bank
              </h1>
              <p className="mt-1.5 text-xs sm:text-sm text-[#4B5563] leading-relaxed">
                Explore catalogued examination papers from MPC Autonomous College, Baripada. Filter by department, semester, examination year, or exam type.
              </p>
            </div>

            <Link
              to="/upload"
              className="inline-flex min-h-[44px] shrink-0 items-center gap-1.5 rounded-xl bg-[#081C2C] px-4 py-2 font-mono text-xs font-bold text-white shadow-paper hover:bg-[#2563EB] transition-colors duration-200"
            >
              <Plus className="h-4 w-4" strokeWidth={2} />
              <span>Upload Paper</span>
            </Link>
          </div>
        </Container>
      </section>

      {/* Sticky Search & 4-Filter Bar (Strictly below Navbar z-50 -> z-30) */}
      <div className="sticky top-[58px] sm:top-[68px] z-30 border-b border-[#D9DEE5] bg-white/95 backdrop-blur-md">
        {isRefreshing && (
          <div className="h-0.5 w-full overflow-hidden bg-[#E5E9EF]" aria-hidden="true">
            <div className="h-full w-1/2 animate-pulse bg-[#1D4ED8]" />
          </div>
        )}
        <Container className="py-2 sm:py-3">
          <UnifiedFilterBar
            values={values}
            onChange={handleFilterChange}
            facets={facetsQuery.data}
          />

          <div className="mt-2 flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
            <div className="flex items-center gap-1.5" role="tablist" aria-label="Question views">
              <button
                type="button"
                role="tab"
                aria-selected={viewTab === "all"}
                onClick={() => handleTabChange("all")}
                className={cn(
                  "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[8px] border px-3 text-xs font-medium transition-colors duration-200 cursor-pointer",
                  viewTab === "all"
                    ? "border-[#0F172A] bg-[#0F172A] text-white"
                    : "border-[rgba(8,28,44,0.1)] bg-white text-[#475569] hover:text-[#0F172A]"
                )}
              >
                <Layers className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>All archive</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={viewTab === "saved"}
                onClick={() => handleTabChange("saved")}
                className={cn(
                  "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[8px] border px-3 text-xs font-medium transition-colors duration-200 cursor-pointer",
                  viewTab === "saved"
                    ? "border-[#1D4ED8] bg-[#1D4ED8] text-white"
                    : "border-[rgba(8,28,44,0.1)] bg-white text-[#475569] hover:text-[#0F172A]"
                )}
              >
                <Bookmark className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>Saved</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={viewTab === "recent"}
                onClick={() => handleTabChange("recent")}
                className={cn(
                  "inline-flex h-8 shrink-0 items-center gap-1.5 rounded-[8px] border px-3 text-xs font-medium transition-colors duration-200 cursor-pointer",
                  viewTab === "recent"
                    ? "border-[#0F172A] bg-[#0F172A] text-white"
                    : "border-[rgba(8,28,44,0.1)] bg-white text-[#475569] hover:text-[#0F172A]"
                )}
              >
                <Clock className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>Recent</span>
              </button>
            </div>

            {viewTab === "saved" && savedPapers.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  clearSaved();
                  toast("Cleared saved papers", "info");
                }}
                className="inline-flex h-8 shrink-0 items-center gap-1 rounded-[8px] px-2 text-xs font-medium text-red-600 hover:bg-red-50 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>Clear</span>
              </button>
            )}

            {viewTab === "recent" && recentPapers.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  clearRecent();
                  toast("Cleared viewing history", "info");
                }}
                className="inline-flex h-8 shrink-0 items-center gap-1 rounded-[8px] px-2 text-xs font-medium text-red-600 hover:bg-red-50 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" strokeWidth={1.5} />
                <span>Clear</span>
              </button>
            )}
          </div>
        </Container>
      </div>

      {/* Instagram-Style Post Feed (3 columns desktop, 1 full-width column mobile) */}
      <section className="pt-6">
        <Container>
          <AsyncBoundary
            loading={viewTab === "all" && initialLoading}
            error={viewTab === "all" ? fetchError : null}
            isEmpty={displayedPosts.length === 0}
            onRetry={() => void loadPage(1, true)}
            errorContext="search"
            skeleton={<QuestionFeedSkeleton count={6} />}
            emptyTitle={
              viewTab === "saved"
                ? "No saved question papers"
                : viewTab === "recent"
                ? "No recently viewed papers"
                : isDeptOnlyEmpty
                ? "No papers uploaded for this selection yet"
                : "No question papers match those filters"
            }
            emptyMessage={
              viewTab === "all"
                ? hasFilterSelection
                  ? `Active filters: ${activeFiltersSummary.join(" · ")}. Reset filters or help fellow students by uploading the first paper.`
                  : "No papers uploaded for this selection yet. Be the first to contribute!"
                : "Browse the archive to bookmark or view question papers."
            }
            emptyActionTo="/upload"
            emptyActionLabel={isDeptOnlyEmpty ? "Upload first paper" : "Upload a Paper"}
            onClearFilters={
              viewTab === "all" && hasFilterSelection
                ? () => handleFilterChange(EMPTY_UNIFIED_FILTERS)
                : undefined
            }
            clearFiltersLabel="Reset filters"
          >
            <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
              {displayedPosts.map((post, idx) => (
                <QuestionPostCard
                  key={post.id}
                  post={post}
                  isSaved={isSaved(post.id)}
                  onToggleSave={(p) => toggleSave(p)}
                  priority={idx < 3}
                />
              ))}

              {loadingMore && <FeedSkeletonCards count={3} />}
            </div>

            <ProgressiveLoadMoreButton
              sentinelRef={sentinelRef}
              hasMore={hasMore}
              loadingMore={loadingMore}
              loadedCount={posts.length}
              totalCount={totalCount}
              itemLabel="papers"
              onLoadMore={() => void loadPage(page + 1, false)}
            />
            <AdSlot enabled={!(viewTab === "all" && initialLoading) && displayedPosts.length > 0} format="horizontal" />
          </AsyncBoundary>
        </Container>
      </section>
    </Page>
  );
}
