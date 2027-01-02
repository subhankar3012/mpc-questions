import { PaperNotes } from "@/components/PaperNotes"
import {
  Bookmark,
  BookmarkCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  Download,
  FileDown,
  Flag,
  ImageDown,
  MoreVertical,
  Share2,
  X,
  ZoomIn,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { AdSlot } from "@/components/AdSlot";
import { AsyncBoundary } from "@/components/AsyncBoundary";
import { ExtractedQuestionsSection } from "@/components/ExtractedQuestionsSection";
import { HOME_CONTAINER_CLASS, Page } from "@/components/Layout";
import { QuestionPostCard } from "@/components/QuestionPostCard";
import { ReportIssueModal } from "@/components/ReportIssueModal";
import { ResilientImage } from "@/components/ResilientImage";
import { PaperViewerSkeleton } from "@/components/Skeletons";
import { useToast } from "@/components/Toast";
import { copyTextWithFallback } from "@/utils/copyToClipboard";
import { getCanonicalUrl } from "@/config/routes";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useQuery } from "@/hooks/useQuery";
import { useUserLibrary } from "@/hooks/useUserLibrary";
import { resolvePageSrc } from "@/lib/paperImage";
import { formatStandardPostTitle } from "@/lib/postNaming";
import { getPaperQuestions, getQuestionHistory } from "@/services/extractedQuestionService";
import {
  downloadCohortBundlePdf,
  downloadPaperImages,
} from "@/services/paperDownloadService";
import {
  getCohortBundlePapers,
  getQuestion,
  searchQuestionPosts,
} from "@/services/questionPaperService";
import { recordRecentlyViewed } from "@/services/userLibraryService";
import { cn } from "@/utils/cn";

export default function PaperViewerPage() {
  const { slug = "", id = "" } = useParams<{ slug?: string; id?: string }>();
  const lookupKey = slug || id;
  const navigate = useNavigate();
  const toast = useToast();

  const paperQuery = useQuery(() => getQuestion(lookupKey), [lookupKey]);
  const paper = paperQuery.data;

  const [currentIdx, setCurrentIdx] = useState(0);
  const [zoomOpen, setZoomOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [downloadMenuOpen, setDownloadMenuOpen] = useState(false);
  const [downloadPlacement, setDownloadPlacement] = useState<{
    vertical: "top" | "bottom";
    horizontal: "left" | "right";
  }>({ vertical: "bottom", horizontal: "left" });
  const [downloadingMode, setDownloadingMode] = useState<"image" | "pdf" | null>(null);
  const [copied, setCopied] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);

  const carouselRef = useRef<HTMLDivElement | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const downloadRef = useRef<HTMLDivElement | null>(null);

  const { isSaved, toggleSave } = useUserLibrary();
  const saved = paper ? isSaved(paper.id) : false;

  // Canonicalize UUID URLs to clean `/questions/:slug` (only when loaded paper matches the UUID lookupKey)
  useEffect(() => {
    if (
      !paperQuery.loading &&
      paper?.slug &&
      lookupKey &&
      paper.id === lookupKey &&
      lookupKey !== paper.slug
    ) {
      navigate(`/questions/${encodeURIComponent(paper.slug)}`, { replace: true });
    }
  }, [paperQuery.loading, paper?.id, paper?.slug, lookupKey, navigate]);

  useEffect(() => {
    setCurrentIdx(0);
    if (carouselRef.current) carouselRef.current.scrollLeft = 0;
    if (paper) recordRecentlyViewed(paper);
  }, [paper?.id]);

  // Close popovers on outside click / Escape
  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setMenuOpen(false);
      }
      if (downloadRef.current && !downloadRef.current.contains(e.target as Node)) {
        setDownloadMenuOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMenuOpen(false);
        setDownloadMenuOpen(false);
        setZoomOpen(false);
      }
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const updateDownloadPlacement = () => {
    const el = downloadRef.current;
    if (!el || typeof window === "undefined") return;
    const rect = el.getBoundingClientRect();
    const spaceBelow = window.innerHeight - rect.bottom;
    const spaceAbove = rect.top;
    const estimatedHeight = 148;
    const vertical: "top" | "bottom" =
      spaceBelow < estimatedHeight && spaceAbove > spaceBelow ? "top" : "bottom";
    const horizontal: "left" | "right" =
      rect.left + 264 > window.innerWidth - 12 && rect.right >= 264 ? "right" : "left";
    setDownloadPlacement({ vertical, horizontal });
  };

  useEffect(() => {
    if (!downloadMenuOpen) return;
    updateDownloadPlacement();
    window.addEventListener("scroll", updateDownloadPlacement, { passive: true });
    window.addEventListener("resize", updateDownloadPlacement);
    return () => {
      window.removeEventListener("scroll", updateDownloadPlacement);
      window.removeEventListener("resize", updateDownloadPlacement);
    };
  }, [downloadMenuOpen]);

  const cohortQuery = useQuery(
    () =>
      paper?.departmentId
        ? getCohortBundlePapers({
            departmentId: paper.departmentId,
            semester: paper.semester,
            examType: String(paper.examType || "Semester"),
            year: paper.year,
          })
        : Promise.resolve([]),
    [paper?.id, paper?.departmentId, paper?.semester, paper?.examType, paper?.year]
  );

  const questionsQuery = useQuery(
    () => (paper ? getPaperQuestions(paper.id) : Promise.resolve([])),
    [paper?.id]
  );

  const historyQuery = useQuery(
    () => (paper ? getQuestionHistory(paper.paperName || paper.subject, paper.id) : Promise.resolve([])),
    [paper?.paperName, paper?.subject, paper?.id]
  );

  const relatedQuery = useQuery(
    () =>
      paper
        ? searchQuestionPosts({
            department: paper.departmentId || paper.courseId,
            semester: paper.semester,
            page: 1,
            pageSize: 7,
          }).then((r) => r.papers.filter((x) => x.id !== paper.id).slice(0, 6))
        : Promise.resolve([]),
    [paper?.id, paper?.departmentId, paper?.courseId, paper?.semester]
  );

  const displayTitle = paper
    ? paper.title ||
      formatStandardPostTitle({
        courseShortName: paper.course,
        semester: paper.semester,
        subjectName: paper.paperName || paper.subject,
        paperCode: paper.paperCode,
        examType: String(paper.examType),
        examYear: paper.year,
      })
    : "Question Paper | MPC Questions";

  const seoTitle = paper
    ? `${paper.course || "MPC"} Sem ${paper.semester} ${paper.paperCode || paper.paperName || paper.subject} ${paper.year} | MPC Questions`
    : "Question Paper | MPC Questions";

  const description = paper
    ? `Scanned pages for ${paper.paperName || paper.subject} (${paper.course} Sem ${paper.semester}, ${paper.year} ${paper.examType}) — MPC Autonomous College, Baripada.`
    : undefined;

  const isConfirmedNotFound =
    !paperQuery.loading &&
    ((paperQuery.error as any)?.kind === "not_found" || (!paperQuery.error && !paper));

  usePageMeta(seoTitle, description, seoTitle, {
    isLoading: paperQuery.loading,
    isNotFound: isConfirmedNotFound,
    image: paper?.pages?.[0],
  });

  // Inject single-institution Article + BreadcrumbList JSON-LD
  useEffect(() => {
    const prev = document.getElementById("mpc-article-jsonld");
    if (prev) prev.remove();
    if (!paper) return;

    const canonicalUrl = getCanonicalUrl(`/questions/${paper.slug || paper.id}`);
    const script = document.createElement("script");
    script.id = "mpc-article-jsonld";
    script.type = "application/ld+json";
    script.textContent = JSON.stringify({
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": ["Article", "LearningResource"],
          headline: displayTitle,
          datePublished: paper.uploadedAt,
          author: { "@type": "Organization", name: "MPC Questions" },
          publisher: {
            "@type": "Organization",
            name: "MPC Questions",
          },
          about: paper.paperName || paper.subject,
          url: canonicalUrl,
          image: paper.pages?.[0],
        },
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: getCanonicalUrl("/") },
            { "@type": "ListItem", position: 2, name: "Question Bank", item: getCanonicalUrl("/questions") },
            { "@type": "ListItem", position: 3, name: displayTitle, item: canonicalUrl },
          ],
        },
      ],
    });
    document.head.appendChild(script);
    return () => {
      document.getElementById("mpc-article-jsonld")?.remove();
    };
  }, [paper?.id, paper?.slug, displayTitle]);

  const resolvedPages = (paper?.pages || []).map((p) =>
    resolvePageSrc(p, {
      subject: paper?.paperName || paper?.subject || "",
      subjectShort: paper?.subjectShort || paper?.course || "",
      course: paper?.course || "",
      semester: paper?.semester || 1,
      year: paper?.year || new Date().getFullYear(),
      examType: String(paper?.examType || "Semester"),
    })
  );

  const totalPages = resolvedPages.length;

  const scrollToSlide = (idx: number) => {
    const el = carouselRef.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(totalPages - 1, idx));
    setCurrentIdx(clamped);
    el.scrollTo({ left: clamped * el.clientWidth, behavior: "smooth" });
  };

  const handleCarouselScroll = () => {
    const el = carouselRef.current;
    if (!el || el.clientWidth === 0) return;
    const nextIdx = Math.round(el.scrollLeft / el.clientWidth);
    if (nextIdx !== currentIdx && nextIdx >= 0 && nextIdx < totalPages) {
      setCurrentIdx(nextIdx);
    }
  };

  const handleDownloadImage = async () => {
    if (!paper || downloadingMode) return;
    setDownloadMenuOpen(false);
    setDownloadingMode("image");
    try {
      const count = await downloadPaperImages(paper);
      toast(
        count > 1 ? `Downloaded ${count} paper images` : "Downloaded paper image",
        "success"
      );
    } catch (err: any) {
      toast(err?.message || "Unable to download image right now.", "error");
    } finally {
      setDownloadingMode(null);
    }
  };

  const handleDownloadBundlePdf = async () => {
    if (!paper || downloadingMode) return;
    setDownloadMenuOpen(false);
    setDownloadingMode("pdf");
    try {
      const cohort =
        cohortQuery.data && cohortQuery.data.length > 0 ? cohortQuery.data : [paper];
      const file = await downloadCohortBundlePdf(cohort, {
        course: paper.course,
        semester: paper.semester,
        examType: String(paper.examType || "Semester"),
        year: paper.year,
      });
      toast(`Downloaded ${file}`, "success");
    } catch (err: any) {
      toast(err?.message || "Unable to generate bundle PDF right now.", "error");
    } finally {
      setDownloadingMode(null);
    }
  };

  const handleShare = async () => {
    const url = window.location.href;
    if (navigator.share) {
      try {
        await navigator.share({ title: displayTitle, url });
        return;
      } catch {
        /* fallback to clipboard */
      }
    }
    const copiedOk = await copyTextWithFallback(url);
    if (copiedOk) {
      setCopied(true);
      toast("Post link copied", "success");
      setTimeout(() => setCopied(false), 2000);
    } else {
      toast("Unable to copy link", "error");
    }
  };

  const cohortSiblings = (cohortQuery.data || []).filter((p) => p.id !== paper?.id);
  const metaLine = paper
    ? [
        paper.course,
        `Sem ${paper.semester}`,
        String(paper.examType || "Semester"),
        String(paper.year),
        paper.paperCode || null,
      ]
        .filter(Boolean)
        .join(" · ")
    : "";

  useEffect(() => {
    const onArrowNav = (e: KeyboardEvent) => {
      if (totalPages <= 1) return;
      const target = e.target as HTMLElement | null;
      const tag = target?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea" || tag === "select" || target?.isContentEditable) {
        return;
      }
      if (e.key === "ArrowLeft" && currentIdx > 0) {
        e.preventDefault();
        scrollToSlide(currentIdx - 1);
      } else if (e.key === "ArrowRight" && currentIdx < totalPages - 1) {
        e.preventDefault();
        scrollToSlide(currentIdx + 1);
      }
    };
    document.addEventListener("keydown", onArrowNav);
    return () => document.removeEventListener("keydown", onArrowNav);
  }, [currentIdx, totalPages]);

  return (
    <Page className="bg-[#F7F7F4] pb-16">
      <div className={cn(HOME_CONTAINER_CLASS, "pt-3 sm:pt-6")}>
        <AsyncBoundary
          loading={paperQuery.loading}
          error={isConfirmedNotFound ? null : paperQuery.error}
          isEmpty={isConfirmedNotFound}
          onRetry={paperQuery.retry}
          errorContext="question_paper_load"
          skeleton={<PaperViewerSkeleton />}
          emptyTitle="This resource is unavailable or under review"
          emptyMessage="This question paper may be pending moderation or the link is no longer active."
          emptyActionTo="/questions"
          emptyActionLabel="Back to Question Bank"
        >
          {paper && (
            <article className="space-y-10">
              {/* Desktop Split View: Left = Sticky Swipeable Post Track, Right = Extracted HTML Questions */}
              <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-stretch">
                {/* LEFT COLUMN: Full-height stretch track with sticky inner viewer */}
                <div className="lg:col-span-6">
                  <div className="w-full max-w-[640px] lg:sticky lg:top-[84px] lg:self-start">
                  {/* 1. Minimal Post Header Line (Zero Boxes, Zero Back Button) */}
                  <header className="flex items-start justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <h1 className="text-base sm:text-lg font-semibold leading-snug text-[#081C2C]">
                        {displayTitle}
                      </h1>
                      <p className="mt-0.5 font-mono text-xs text-[#64748B] truncate">
                        {metaLine}
                      </p>
                    </div>

                    {/* Single 3-Dot Menu holding Report issue */}
                    <div className="relative shrink-0" ref={menuRef}>
                      <button
                        type="button"
                        onClick={() => setMenuOpen((v) => !v)}
                        aria-label="Post options"
                        aria-expanded={menuOpen}
                        className="grid h-11 w-11 place-items-center rounded-[8px] text-[#475569] hover:bg-white hover:text-[#0F172A] transition-colors duration-200 cursor-pointer"
                      >
                        <MoreVertical className="h-5 w-5" strokeWidth={1.5} />
                      </button>

                      {menuOpen && (
                        <div
                          role="menu"
                          className="absolute right-0 top-12 z-[var(--z-dropdown)] w-44 rounded-[8px] border border-[rgba(8,28,44,0.1)] bg-white py-1 shadow-paper"
                        >
                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              setMenuOpen(false);
                              setShowReportModal(true);
                            }}
                            className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-xs font-medium text-red-600 hover:bg-[#F7F7F4] cursor-pointer"
                          >
                            <Flag className="h-3.5 w-3.5" strokeWidth={1.5} />
                            <span>Report issue</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </header>

                  {/* 2. Swipeable Paper Image Carousel */}
                  <div className="relative w-full overflow-hidden bg-white rounded-[12px] border border-[#D9DEE5]">
                    <div
                      ref={carouselRef}
                      onScroll={handleCarouselScroll}
                      className="flex w-full snap-x snap-mandatory overflow-x-auto no-scrollbar scroll-smooth"
                      aria-label="Paper scan pages"
                    >
                      {resolvedPages.map((src, idx) => (
                        <div
                          key={`${paper.id}-p-${idx}`}
                          className="relative w-full shrink-0 snap-center bg-white aspect-[3/4]"
                        >
                          <ResilientImage
                            src={src}
                            alt={`${paper.paperName || paper.subject} page ${idx + 1} of ${totalPages}`}
                            width={640}
                            height={850}
                            loading={idx === 0 ? "eager" : "lazy"}
                            fetchPriority={idx === 0 ? "high" : "auto"}
                            onClick={() => setZoomOpen(true)}
                            className="mx-auto h-full max-h-[70dvh] w-full object-contain cursor-zoom-in select-none"
                          />
                        </div>
                      ))}
                    </div>

                    {/* Top-right 1 / N pill */}
                    {totalPages > 0 && (
                      <span className="pointer-events-none absolute right-3 top-3 rounded-[6px] bg-[#0F172A]/80 px-2 py-0.5 font-mono text-[11px] font-medium text-white">
                        {currentIdx + 1} / {totalPages}
                      </span>
                    )}

                    {/* Tap-to-zoom hint button */}
                    <button
                      type="button"
                      onClick={() => setZoomOpen(true)}
                      aria-label="Zoom paper scan"
                      className="absolute bottom-3 right-3 grid h-9 w-9 place-items-center rounded-[8px] bg-[#0F172A]/75 text-white hover:bg-[#0F172A] transition-colors cursor-pointer"
                    >
                      <ZoomIn className="h-4 w-4" strokeWidth={1.5} />
                    </button>

                    {/* Desktop Prev/Next Carousel Controls */}
                    {totalPages > 1 && currentIdx > 0 && (
                      <button
                        type="button"
                        onClick={() => scrollToSlide(currentIdx - 1)}
                        aria-label="Previous page"
                        className="hidden sm:grid absolute left-2 top-1/2 -translate-y-1/2 h-9 w-9 place-items-center rounded-full bg-[#0F172A]/70 text-white hover:bg-[#0F172A] transition-colors cursor-pointer"
                      >
                        <ChevronLeft className="h-4 w-4" strokeWidth={1.5} />
                      </button>
                    )}
                    {totalPages > 1 && currentIdx < totalPages - 1 && (
                      <button
                        type="button"
                        onClick={() => scrollToSlide(currentIdx + 1)}
                        aria-label="Next page"
                        className="hidden sm:grid absolute right-2 top-1/2 -translate-y-1/2 h-9 w-9 place-items-center rounded-full bg-[#0F172A]/70 text-white hover:bg-[#0F172A] transition-colors cursor-pointer"
                      >
                        <ChevronRight className="h-4 w-4" strokeWidth={1.5} />
                      </button>
                    )}
                  </div>

                  {/* Pagination Dots */}
                  {totalPages > 1 && (
                    <div className="flex items-center justify-center gap-1.5 pt-2.5">
                      {resolvedPages.map((_, idx) => (
                        <button
                          key={`dot-${idx}`}
                          type="button"
                          onClick={() => scrollToSlide(idx)}
                          aria-label={`Go to page ${idx + 1}`}
                          className="!min-h-0 flex items-center justify-center p-1 cursor-pointer"
                        >
                          <span
                            className={cn(
                              "block h-1.5 rounded-full transition-all duration-200",
                              idx === currentIdx
                                ? "w-4 bg-[#1D4ED8]"
                                : "w-1.5 bg-[rgba(8,28,44,0.2)]"
                            )}
                          />
                        </button>
                      ))}
                    </div>
                  )}

                  {/* 3. Instagram-Style Action Row Below Image */}
                  <div className="flex items-center justify-between py-2">
                    <div className="flex items-center gap-1">
                      {/* 2-Option Download Trigger */}
                      <div className="relative" ref={downloadRef}>
                        <button
                          type="button"
                          onClick={() => {
                            if (!downloadMenuOpen) updateDownloadPlacement();
                            setDownloadMenuOpen((v) => !v);
                          }}
                          disabled={Boolean(downloadingMode)}
                          aria-label="Download options"
                          aria-expanded={downloadMenuOpen}
                          className="inline-flex h-11 items-center gap-1.5 rounded-[8px] px-2.5 text-xs font-medium text-[#0F172A] hover:bg-white transition-colors duration-200 cursor-pointer disabled:opacity-50"
                        >
                          <Download className="h-5 w-5" strokeWidth={1.5} />
                          <span>
                            {downloadingMode === "image"
                              ? "Downloading..."
                              : downloadingMode === "pdf"
                              ? "Building PDF..."
                              : "Download"}
                          </span>
                        </button>

                        {downloadMenuOpen && (
                          <div
                            role="menu"
                            className={cn(
                              "absolute z-[var(--z-dropdown)] w-64 max-w-[calc(100vw-1.5rem)] max-h-[calc(100dvh-2rem)] overflow-y-auto rounded-[8px] border border-[rgba(8,28,44,0.1)] bg-white py-1.5 shadow-paper",
                              downloadPlacement.vertical === "top" ? "bottom-12" : "top-12",
                              downloadPlacement.horizontal === "right" ? "right-0" : "left-0"
                            )}
                          >
                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => void handleDownloadImage()}
                              className="flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-xs font-medium text-[#0F172A] hover:bg-[#F7F7F4] cursor-pointer"
                            >
                              <ImageDown className="h-4 w-4 text-[#1D4ED8]" strokeWidth={1.5} />
                              <div>
                                <div>Download this paper (Image)</div>
                                <div className="text-[11px] text-[#64748B]">
                                  Save {totalPages} scan {totalPages === 1 ? "image" : "images"}
                                </div>
                              </div>
                            </button>

                            <button
                              type="button"
                              role="menuitem"
                              onClick={() => void handleDownloadBundlePdf()}
                              className="flex w-full items-center gap-2.5 border-t border-[rgba(8,28,44,0.06)] px-3.5 py-2.5 text-left text-xs font-medium text-[#0F172A] hover:bg-[#F7F7F4] cursor-pointer"
                            >
                              <FileDown className="h-4 w-4 text-[#0F172A]" strokeWidth={1.5} />
                              <div>
                                <div>Download full bundle (PDF)</div>
                                <div className="text-[11px] text-[#64748B]">
                                  {(cohortQuery.data?.length || 1)} serial-sorted{" "}
                                  {cohortQuery.data && cohortQuery.data.length === 1 ? "paper" : "papers"} (Q1→Q{cohortQuery.data?.length || 1})
                                </div>
                              </div>
                            </button>
                          </div>
                        )}
                      </div>

                      {/* Share Button */}
                      <button
                        type="button"
                        onClick={handleShare}
                        aria-label="Share paper"
                        className="inline-flex h-11 items-center gap-1.5 rounded-[8px] px-2.5 text-xs font-medium text-[#0F172A] hover:bg-white transition-colors duration-200 cursor-pointer"
                      >
                        {copied ? (
                          <Check className="h-5 w-5 text-emerald-600" strokeWidth={1.5} />
                        ) : (
                          <Share2 className="h-5 w-5" strokeWidth={1.5} />
                        )}
                        <span>{copied ? "Copied" : "Share"}</span>
                      </button>
                    </div>

                    {/* Right: Bookmark / Save */}
                    <button
                      type="button"
                      onClick={() => toggleSave(paper)}
                      aria-label={saved ? "Remove from saved" : "Save paper"}
                      aria-pressed={saved}
                      className={cn(
                        "grid h-11 w-11 place-items-center rounded-[8px] transition-colors duration-200 cursor-pointer",
                        saved ? "text-[#1D4ED8]" : "text-[#0F172A] hover:bg-white"
                      )}
                    >
                      {saved ? (
                        <BookmarkCheck className="h-5 w-5" strokeWidth={1.5} />
                      ) : (
                        <Bookmark className="h-5 w-5" strokeWidth={1.5} />
                      )}
                    </button>
                  </div>

                  {/* 4. Clean Caption, Contributor Credit & Cohort Siblings */}
                  <div className="space-y-3 pb-4">
                    {paper.note && (
                      <p className="text-sm text-[#334155] leading-relaxed">{paper.note}</p>
                    )}
                    <p className="font-mono text-xs text-[#64748B]">
                      {paper.uploadedByName && paper.uploadedByName!=="Student Contributor" ? "Contributed by "+paper.uploadedByName : "Student submission"}
                    </p>

                    {cohortSiblings.length > 0 && (
                      <div className="border-t border-[rgba(8,28,44,0.08)] pt-3">
                        <div className="mb-1.5 flex items-center justify-between">
                          <span className="text-xs font-medium text-[#475569]">
                            Same session bundle ({paper.examType} {paper.year})
                          </span>
                          <Link
                            to={`/questions?dept=${encodeURIComponent(paper.courseId)}&semester=${paper.semester}&year=${paper.year}&exam=${encodeURIComponent(String(paper.examType))}`}
                            className="text-xs font-medium text-[#1D4ED8] hover:underline"
                          >
                            View all
                          </Link>
                        </div>
                        <div className="flex flex-col divide-y divide-[rgba(8,28,44,0.06)]">
                          {cohortSiblings.map((sib) => (
                            <Link
                              key={sib.id}
                              to={`/questions/${encodeURIComponent(sib.slug || sib.id)}`}
                              className="flex items-center justify-between gap-3 py-2 text-xs font-medium text-[#0F172A] hover:text-[#1D4ED8] transition-colors"
                            >
                              <span className="truncate">{sib.paperName || sib.subject}</span>
                              {sib.paperCode && (
                                <span className="shrink-0 font-mono text-[11px] text-[#64748B]">
                                  {sib.paperCode}
                                </span>
                              )}
                            </Link>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                  </div>
                </div>

                {/* RIGHT COLUMN: SEO-Indexable Extracted Questions HTML Article */}
                <div className="lg:col-span-6 space-y-5">
                  <ExtractedQuestionsSection
                    paper={paper}
                    questions={questionsQuery.data || []}
                  />

                  <PaperNotes key={paper.id} paper={paper}/>
                  {historyQuery.data && historyQuery.data.length > 0 && (
                    <section aria-label="Topic recurrence" className="border-t border-[rgba(8,28,44,0.08)] pt-4">
                      <h2 className="font-mono text-[11px] font-medium uppercase tracking-wider text-[#475569]">
                        Topic recurrence in past exams
                      </h2>
                      <div className="mt-2.5 flex flex-wrap gap-2">
                        {historyQuery.data.slice(0, 8).map((item) => (
                          <span
                            key={item.topic}
                            className="rounded-[8px] border border-[rgba(8,28,44,0.1)] bg-white px-2.5 py-1 text-xs font-medium text-[#0F172A]"
                          >
                            {item.topic} ·{" "}
                            <span className="font-mono text-[#1D4ED8]">
                              {item.appearancesCount}x ({item.years.join(", ")})
                            </span>
                          </span>
                        ))}
                      </div>
                    </section>
                  )}
                </div>
              </div>

              {/* BELOW: Related Question Papers Suggestions */}
              {relatedQuery.data && relatedQuery.data.length > 0 && (
                <section
                  aria-labelledby="related-papers-heading"
                  className="border-t border-[rgba(8,28,44,0.08)] px-4 pt-8 sm:px-0"
                >
                  <div className="mb-4 flex items-center justify-between gap-3">
                    <h2
                      id="related-papers-heading"
                      className="text-base sm:text-lg font-medium text-[#0F172A]"
                    >
                      Related {paper.course} question papers
                    </h2>
                    <Link
                      to={`/questions?dept=${encodeURIComponent(paper.courseId)}`}
                      className="text-xs font-medium text-[#1D4ED8] hover:underline"
                    >
                      View all
                    </Link>
                  </div>

                  <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
                    {relatedQuery.data.map((rel) => (
                      <QuestionPostCard
                        key={rel.id}
                        post={rel}
                        isSaved={isSaved(rel.id)}
                        onToggleSave={(x) => toggleSave(x)}
                      />
                    ))}
                  </div>
                </section>
              )}
              <AdSlot key={paper.id} paperId={paper.id} enabled={Boolean(paper)} format="horizontal" />
            </article>
          )}
        </AsyncBoundary>
      </div>

      {/* Fullscreen Pinch/Tap Zoom Overlay */}
      {zoomOpen && resolvedPages[currentIdx] && (
        <div
          className="fixed inset-0 z-[var(--z-modal)] flex flex-col bg-[#0F172A]/95"
          role="dialog"
          aria-modal="true"
          aria-label="Zoomed paper scan"
        >
          <div className="flex items-center justify-between px-4 py-3 text-white">
            <span className="font-mono text-xs">
              Page {currentIdx + 1} of {totalPages}
            </span>
            <button
              type="button"
              onClick={() => setZoomOpen(false)}
              aria-label="Close zoom view"
              className="grid h-10 w-10 place-items-center rounded-[8px] bg-white/10 text-white hover:bg-white/20 cursor-pointer"
            >
              <X className="h-5 w-5" strokeWidth={1.5} />
            </button>
          </div>
          <div className="flex-1 overflow-auto p-3 flex items-center justify-center">
            <img
              src={resolvedPages[currentIdx]}
              alt={`Zoomed page ${currentIdx + 1}`}
              className="max-h-full max-w-full object-contain"
            />
          </div>
        </div>
      )}

      {showReportModal && paper && (
        <ReportIssueModal
          isOpen={showReportModal}
          onClose={() => setShowReportModal(false)}
          questionPaperId={paper.id}
          paperTitle={displayTitle}
        />
      )}
    </Page>
  );
}
