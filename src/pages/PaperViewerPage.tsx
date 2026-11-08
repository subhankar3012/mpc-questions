import { ArrowLeft, Bookmark, BookmarkCheck, Check, Columns2, Download, FileText, Flag, Home, Rows, Share2 } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { BrandLogo } from "@/components/BrandLogo";
import { Container, Page } from "@/components/Layout";
import { DonationDialogue } from "@/components/DonationDialogue";
import { AnimatedHeartSvg } from "@/components/GlowingHeart";
import { PaperViewer } from "@/components/PaperViewer";
import { ReportIssueModal } from "@/components/ReportIssueModal";
import { ErrorState, PaperRowSkeleton } from "@/components/States";
import { useToast } from "@/components/Toast";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useQuery } from "@/hooks/useQuery";
import { useUserLibrary } from "@/hooks/useUserLibrary";
import { resolvePageSrc } from "@/lib/paperImage";
import { downloadPaper, getQuestion, getQuestions } from "@/services/api";
import { recordRecentlyViewed } from "@/services/userLibraryService";
import { getCanonicalUrl } from "@/config/routes";
import { ExtractedQuestionsSection } from "@/components/ExtractedQuestionsSection";
import { getPaperQuestions, getQuestionHistory } from "@/services/extractedQuestionService";
import { normalizeError } from "@/lib/errorHandler";
import { cn } from "@/utils/cn";

export default function PaperViewerPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const paper = useQuery(() => getQuestion(id), [id]);
  const p = paper.data;
  const [downloading, setDownloading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const { isSaved, toggleSave } = useUserLibrary();
  const saved = p ? isSaved(p.id) : false;
  const [layoutMode, setLayoutMode] = useState<"split" | "stacked">("split");

  useEffect(() => {
    if (p) {
      recordRecentlyViewed(p);
    }
  }, [p?.id]);

  // Fetch sibling papers for same course & subject
  const siblingsQuery = useQuery(
    () =>
      p
        ? getQuestions({ course: p.courseId, subject: p.subjectId })
        : Promise.resolve([]),
    [p?.courseId, p?.subjectId],
  );

  // Fetch extracted questions
  const questionsQuery = useQuery(
    () => (p ? getPaperQuestions(p.id) : Promise.resolve([])),
    [p?.id]
  );

  // Fetch question history across years
  const historyQuery = useQuery(
    () => (p ? getQuestionHistory(p.subjectShort || p.subject, p.id) : Promise.resolve([])),
    [p?.subjectShort, p?.subject, p?.id]
  );

  const historyMap = useMemo(() => {
    const map = new Map<string, { appearancesCount: number; otherPapers: { id: string; title: string; year: number; examType: string }[] }>();
    if (!historyQuery.data) return map;

    historyQuery.data.forEach((item) => {
      const otherPapersMap = new Map<string, { id: string; title: string; year: number; examType: string }>();
      item.questions.forEach((q) => {
        if (q.paperId !== p?.id && q.year && q.examType) {
          otherPapersMap.set(q.paperId, {
            id: q.paperId,
            title: q.paperTitle || `${q.year} ${q.examType}`,
            year: q.year,
            examType: q.examType,
          });
        }
      });

      map.set(item.topic.toLowerCase(), {
        appearancesCount: item.appearancesCount,
        otherPapers: Array.from(otherPapersMap.values()),
      });
    });

    return map;
  }, [historyQuery.data, p?.id]);

  const unbrandedTitle = p
    ? `${p.paperName || p.subject}${p.paperCode ? ` (${p.paperCode})` : ""} ${p.year} Question Paper — Full Questions & PDF`
    : "Question Paper | MPC Questions";
  const unbrandedDescription = p
    ? `Complete transcribed questions and original scanned PDF for ${p.paperName || p.subject} (${p.course} Semester ${p.semester}, ${p.year} ${p.examType}). Includes all sections, choices, marks, and formulas.`
    : undefined;

  usePageMeta(
    unbrandedTitle,
    unbrandedDescription,
    undefined,
    { isLoading: !p }
  );

  const pages = useMemo(() => (p ? p.pages.map((u) => resolvePageSrc(u, p)) : []), [p]);

  const jsonLd = useMemo(() => {
    if (!p) return null;
    const paperName = p.paperName || p.subject;
    const questionsList = (p.extractedQuestionsJson && p.extractedQuestionsJson.length > 0)
      ? p.extractedQuestionsJson.map((q) => ({
          "@type": "Question",
          name: q.q_no || "Question",
          text: q.question_html.replace(/<[^>]+>/g, " ").trim(),
          eduQuestionType: "Examination Question",
        }))
      : (questionsQuery.data || []).map((q) => ({
          "@type": "Question",
          name: `Question ${q.questionNumber}`,
          text: q.questionText,
          eduQuestionType: "Examination Question",
        }));

    return {
      "@context": "https://schema.org",
      "@graph": [
        {
          "@type": "LearningResource",
          "@id": `https://mpcquestions.com/questions/${p.id}#resource`,
          name: `${paperName} (${p.paperCode || p.year}) Question Paper`,
          headline: `${paperName} Question Paper, ${p.course} Semester ${p.semester}, ${p.year}`,
          educationalLevel: `${p.course} Semester ${p.semester}`,
          learningResourceType: "Examination Paper",
          about: paperName,
          provider: {
            "@type": "EducationalOrganization",
            name: "MPC Autonomous College, Baripada",
          },
          publisher: {
            "@type": "Organization",
            name: "MPC Questions",
            url: "https://mpcquestions.com",
          },
          datePublished: p.uploadedAt,
          hasPart: questionsList,
        },
        {
          "@type": "Quiz",
          name: `${paperName} Examination Questions`,
          hasPart: questionsList,
        },
        {
          "@type": "BreadcrumbList",
          itemListElement: [
            { "@type": "ListItem", position: 1, name: "Home", item: "https://mpcquestions.com/" },
            { "@type": "ListItem", position: 2, name: "Question Papers", item: "https://mpcquestions.com/questions" },
            { "@type": "ListItem", position: 3, name: p.course, item: `https://mpcquestions.com/courses/${p.courseId || ""}` },
            { "@type": "ListItem", position: 4, name: `${p.year} ${paperName}`, item: `https://mpcquestions.com/questions/${p.id}` }
          ]
        }
      ]
    };
  }, [p, questionsQuery.data]);

  const onDownload = async () => {
    if (!p) return;
    setDownloading(true);
    try {
      await downloadPaper(p);
      toast("Paper downloaded successfully");
    } catch (err) {
      const normalized = normalizeError(err, "download");
      toast(normalized.message, "error");
    } finally {
      setDownloading(false);
    }
  };

  const onShare = async () => {
    if (!p) return;
    const paperName = p.paperName || p.subject;
    const url = getCanonicalUrl(`/questions/${p.id}`);
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${paperName} Question Paper, ${p.course} Sem ${p.semester}, ${p.year}`,
          text: `View ${paperName} (${p.year} ${p.examType}) question paper on MPC Questions`,
          url,
        });
      } else {
        await navigator.clipboard.writeText(url);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
        toast("Link copied to clipboard");
      }
    } catch (e) {
      if ((e as Error).name !== "AbortError") {
        await navigator.clipboard.writeText(url);
        toast("Link copied to clipboard");
      }
    }
  };

  if (paper.error) {
    const normalized = normalizeError(paper.error, "question_paper_load");
    const isNotFound = normalized.category === "NOT_FOUND";
    return (
      <Container className="max-w-xl py-16 text-center">
        {isNotFound ? (
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-8 shadow-paper">
            <div className="mx-auto mb-3 grid h-12 w-12 place-items-center rounded-lg bg-[#F7F7F4] text-[#667085]">
              <FileText className="h-6 w-6" />
            </div>
            <h1 className="text-xl font-bold text-[#081C2C]">{normalized.title}</h1>
            <p className="mt-1 text-xs text-[#667085] leading-relaxed">
              {normalized.message}
            </p>
            <div className="mt-5 flex justify-center gap-3">
              <Link
                to="/questions"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#081C2C] px-4 py-2 font-mono text-xs font-bold text-white shadow-2xs hover:bg-[#2563EB] transition-colors"
              >
                Back to Questions
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <ErrorState error={normalized} context="question_paper_load" onRetry={paper.retry} />
            <div className="flex justify-center">
              <Link
                to="/questions"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-4 py-2 font-mono text-xs font-bold text-[#081C2C] hover:bg-[#F1F3F5] transition-colors shadow-2xs"
              >
                <ArrowLeft className="h-3.5 w-3.5 text-[#667085]" />
                <span>Back to Questions</span>
              </Link>
            </div>
          </div>
        )}
      </Container>
    );
  }

  if (paper.loading || !p) {
    return (
      <Container className="max-w-5xl py-8">
        <PaperRowSkeleton count={3} />
      </Container>
    );
  }

  const otherYears = (siblingsQuery.data ?? []).filter((x) => x.id !== p.id);

  return (
    <Page>
      {jsonLd && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      )}
      {/* 14. Document Header: Academic Archive Header */}
      <div className="border-b border-[#D9DEE5] bg-[#F7F7F4] py-5 sm:py-10 bg-archive-grid">
        <Container className="max-w-6xl">
          {/* Breadcrumb Navigation & Back buttons */}
          <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4 mb-3 sm:mb-4">
            <nav className="flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-mono font-semibold text-[#667085] flex-wrap" aria-label="Breadcrumb">
              <Link to="/" className="inline-flex items-center gap-1 sm:gap-1.5 hover:text-[#2563EB] transition-colors">
                <Home className="h-3.5 w-3.5" />
                <span>HOME</span>
              </Link>
              <span>/</span>
              {p.college && (
                <>
                  <Link to={`/questions?college=${p.collegeId || ""}`} className="hover:text-[#2563EB] transition-colors">
                    {p.college}
                  </Link>
                  <span>/</span>
                </>
              )}
              <Link to="/questions" className="hover:text-[#2563EB] transition-colors">
                QUESTION BANK
              </Link>
              {p.course && (
                <>
                  <span>/</span>
                  <Link to={`/questions?course=${p.courseId}&college=${p.collegeId || ""}`} className="hover:text-[#2563EB] transition-colors">
                    {p.course}
                  </Link>
                </>
              )}
              <span>/</span>
              <span className="text-[#081C2C] font-bold truncate max-w-[160px] sm:max-w-[200px]">{p.subjectShort || p.paperName}</span>
            </nav>

            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => {
                  if (window.history.state && typeof window.history.state.idx === "number" && window.history.state.idx > 0) {
                    navigate(-1);
                  } else {
                    navigate("/questions");
                  }
                }}
                className="group inline-flex items-center gap-1 sm:gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-2.5 py-1 sm:px-3 sm:py-1.5 font-mono text-[11px] sm:text-xs font-bold text-[#081C2C] shadow-2xs hover:bg-[#F1F3F5] hover:text-[#2563EB] transition-all cursor-pointer min-h-[34px]"
                title="Go back"
              >
                <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
                <span>BACK</span>
              </button>

              <Link
                to="/"
                className="inline-flex items-center gap-1 sm:gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-2.5 py-1 sm:px-3 sm:py-1.5 font-mono text-[11px] sm:text-xs font-bold text-[#081C2C] shadow-2xs hover:bg-[#F1F3F5] hover:text-[#2563EB] transition-all min-h-[34px]"
                title="Go to Home"
              >
                <Home className="h-3.5 w-3.5" />
                <span>HOME</span>
              </Link>
            </div>
          </div>

          <div className="flex flex-col md:flex-row md:items-start justify-between gap-4 sm:gap-6">
            <div>
              {/* Top Tag: QUESTION PAPER / COLLEGE / YEAR / COURSE */}
              <div className="inline-flex items-center gap-1.5 sm:gap-2 rounded-xl border border-[#D9DEE5] bg-white px-2.5 py-0.5 sm:px-3 sm:py-1 font-mono text-[10px] sm:text-xs font-bold text-[#081C2C] shadow-2xs mb-2 sm:mb-3">
                <BrandLogo variant="symbol" className="h-3.5 w-3.5 sm:h-4 sm:w-4 object-contain" />
                <span>QUESTION PAPER / {p.college || "MPC"} / {p.year} / {p.course}</span>
                <span className="text-[#CBD5E1]">|</span>
                <span className="text-[#667085]">ARCHIVE</span>
              </div>

              {/* Question Paper Title */}
              <h1 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#081C2C]">
                {p.title || p.paperName}
              </h1>

              {/* Separate metadata */}
              <div className="mt-2.5 sm:mt-4 flex flex-wrap items-center gap-1.5 sm:gap-2.5 text-[10px] sm:text-xs">
                <div className="inline-flex items-center gap-1 sm:gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-2 py-0.5 sm:px-2.5 sm:py-1 font-mono text-[#081C2C] shadow-2xs">
                  <span className="text-[#667085]">College:</span>
                  <span className="font-bold">{p.college || "MPC Autonomous College"}</span>
                </div>

                <div className="inline-flex items-center gap-1 sm:gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-2 py-0.5 sm:px-2.5 sm:py-1 font-mono text-[#081C2C] shadow-2xs">
                  <span className="text-[#667085]">Paper:</span>
                  <span className="font-bold">{p.paperName || p.subject}</span>
                </div>

                <div className="inline-flex items-center gap-1 sm:gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-2 py-0.5 sm:px-2.5 sm:py-1 font-mono text-[#081C2C] shadow-2xs">
                  <span className="text-[#667085]">Course:</span>
                  <span className="font-bold">{p.course}</span>
                </div>

                <div className="inline-flex items-center gap-1 sm:gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-2 py-0.5 sm:px-2.5 sm:py-1 font-mono text-[#081C2C] shadow-2xs">
                  <span className="text-[#667085]">Semester:</span>
                  <span className="font-bold">Semester {p.semester || 1}</span>
                </div>

                <div className="inline-flex items-center gap-1 sm:gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-2 py-0.5 sm:px-2.5 sm:py-1 font-mono text-[#081C2C] shadow-2xs">
                  <span className="text-[#667085]">Year:</span>
                  <span className="font-bold">{p.year}</span>
                </div>

                <div className="inline-flex items-center gap-1 sm:gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-2 py-0.5 sm:px-2.5 sm:py-1 font-mono text-[#081C2C] shadow-2xs">
                  <span className="text-[#667085]">Exam Type:</span>
                  <span className="font-bold text-[#2563EB]">{p.examType}</span>
                </div>

                {p.paperCode && (
                  <div className="inline-flex items-center gap-1 sm:gap-1.5 rounded-lg border border-emerald-200 bg-[#EAEFE9] px-2 py-0.5 sm:px-2.5 sm:py-1 font-mono text-[#081C2C] shadow-2xs">
                    <span className="text-[#667085]">Paper Code:</span>
                    <span className="font-bold">{p.paperCode}</span>
                  </div>
                )}

                <div className="inline-flex items-center gap-1 sm:gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-2 py-0.5 sm:px-2.5 sm:py-1 font-mono text-[#667085] shadow-2xs">
                  <span>Uploaded by:</span>
                  <span className="font-semibold text-[#081C2C]">{p.uploadedByName || "Student Contributor"}</span>
                </div>
              </div>
            </div>

            {/* Actions: Download PDF, Buy Me a Coffee, Share */}
            <div className="flex flex-col items-start md:items-end gap-2 shrink-0">
              <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                <button
                  type="button"
                  onClick={onDownload}
                  disabled={downloading}
                  className="inline-flex items-center gap-1.5 sm:gap-2 rounded-xl bg-[#081C2C] px-3.5 py-2 sm:px-5 sm:py-2.5 font-mono text-[11px] sm:text-xs font-bold text-white shadow-paper hover:bg-[#2563EB] transition-all disabled:opacity-50 cursor-pointer min-h-[38px]"
                >
                  <Download className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                  <span>{downloading ? "DOWNLOADING..." : "DOWNLOAD PAPER"}</span>
                </button>

                <Link
                  to="/donate"
                  className="group relative inline-flex items-center gap-1.5 sm:gap-2 overflow-hidden rounded-xl bg-gradient-to-r from-rose-600 via-red-500 to-rose-600 px-3 py-2 sm:px-4 sm:py-2.5 font-mono text-[11px] sm:text-xs font-bold text-white shadow-lg transition-all animate-glowing-outline hover:scale-[1.03] active:scale-[0.98] min-h-[38px]"
                >
                  <span className="pointer-events-none absolute inset-0 animate-cta-shimmer bg-gradient-to-r from-transparent via-white/20 to-transparent" />
                  <AnimatedHeartSvg size={16} color="white" />
                  <span className="relative z-10 font-extrabold tracking-wide">SUPPORT US</span>
                </Link>

                <button
                  type="button"
                  onClick={() => {
                    if (!p) return;
                    const isNowSaved = toggleSave(p);
                    toast(isNowSaved ? "Paper saved to bookmarks" : "Paper removed from bookmarks");
                  }}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 font-mono text-xs font-bold transition-colors shadow-2xs cursor-pointer",
                    saved
                      ? "border-[#2563EB] bg-[#EFF6FF] text-[#2563EB]"
                      : "border-[#D9DEE5] bg-white text-[#081C2C] hover:border-[#081C2C]"
                  )}
                  title={saved ? "Remove from saved papers" : "Save this question paper"}
                >
                  {saved ? (
                    <BookmarkCheck className="h-4 w-4 text-[#2563EB]" />
                  ) : (
                    <Bookmark className="h-4 w-4" />
                  )}
                  <span>{saved ? "SAVED" : "SAVE"}</span>
                </button>

                <button
                  type="button"
                  onClick={onShare}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#D9DEE5] bg-white px-3.5 py-2.5 font-mono text-xs font-bold text-[#081C2C] hover:border-[#081C2C] transition-colors shadow-2xs cursor-pointer"
                  title="Share link"
                >
                  {copied ? <Check className="h-4 w-4 text-emerald-600" /> : <Share2 className="h-4 w-4" />}
                  <span>{copied ? "COPIED" : "SHARE"}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowReportModal(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-[#D9DEE5] bg-white px-3.5 py-2.5 font-mono text-xs font-semibold text-[#667085] hover:text-amber-700 hover:border-amber-300 transition-colors shadow-2xs cursor-pointer"
                  title="Report an issue with this question paper"
                >
                  <Flag className="h-4 w-4" />
                  <span>REPORT</span>
                </button>
              </div>

              {/* Subtle student dialogue near Download & Support area */}
              <div className="mt-2 w-full max-w-md">
                <DonationDialogue linkToDonate />
              </div>
            </div>
          </div>
        </Container>
      </div>

      {/* Main Document Viewer Canvas: Split-Screen on Desktop, Stacked List on Mobile */}
      <section className="bg-[#F7F7F4] py-6 sm:py-10 border-b border-[#D9DEE5]">
        <Container className="max-w-[1680px] px-3 sm:px-6 lg:px-8">
          {/* Desktop Layout Mode Switcher */}
          <div className="hidden lg:flex items-center justify-between gap-4 mb-5 pb-3 border-b border-[#D9DEE5]">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-[#081C2C] uppercase tracking-wider">
                Reading View
              </span>
              <span className="text-xs text-[#667085]">
                • Side-by-side synchronized original scan &amp; verified questions
              </span>
            </div>

            <div className="flex items-center gap-1.5 bg-white p-1 rounded-xl border border-[#D9DEE5] shadow-2xs text-xs font-mono">
              <button
                type="button"
                onClick={() => setLayoutMode("split")}
                className={cn(
                  "inline-flex items-center gap-1.5 px-3 py-1 rounded-lg font-bold transition-all cursor-pointer",
                  layoutMode === "split"
                    ? "bg-[#081C2C] text-white shadow-xs"
                    : "text-[#667085] hover:text-[#081C2C] hover:bg-[#F1F3F5]"
                )}
                title="Split screen side-by-side view"
              >
                <Columns2 className="h-3.5 w-3.5" />
                <span>SPLIT VIEW</span>
              </button>

              <button
                type="button"
                onClick={() => setLayoutMode("stacked")}
                className={cn(
                  "inline-flex items-center gap-1.5 px-3 py-1 rounded-lg font-bold transition-all cursor-pointer",
                  layoutMode === "stacked"
                    ? "bg-[#081C2C] text-white shadow-xs"
                    : "text-[#667085] hover:text-[#081C2C] hover:bg-[#F1F3F5]"
                )}
                title="Stacked full-width view"
              >
                <Rows className="h-3.5 w-3.5" />
                <span>STACKED VIEW</span>
              </button>
            </div>
          </div>

          {/* Split Screen or Stacked Layout */}
          <div
            className={cn(
              layoutMode === "split"
                ? "grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-start"
                : "flex flex-col gap-8 max-w-5xl mx-auto"
            )}
          >
            {/* Left Column: Scanned Question Paper Viewer (Sticky Pinned on Desktop) */}
            <div
              className={cn(
                layoutMode === "split"
                  ? "lg:col-span-6 xl:col-span-6 lg:sticky lg:top-20 lg:self-start lg:max-h-[calc(100vh-5.5rem)] lg:overflow-y-auto space-y-3"
                  : "w-full space-y-3"
              )}
            >
              <div className="flex items-center justify-between px-1">
                <div className="inline-flex items-center gap-2 font-mono text-xs font-bold text-[#081C2C] uppercase tracking-wider">
                  <span className="h-2 w-2 rounded-full bg-[#2563EB]" />
                  <span>Original Examination Scans ({pages.length} {pages.length === 1 ? "Page" : "Pages"})</span>
                </div>
                <span className="text-[11px] font-mono text-[#667085] hidden sm:inline">
                  Scroll &amp; zoom paper
                </span>
              </div>

              <div className="rounded-2xl border border-[#D9DEE5] bg-white p-2.5 sm:p-5 shadow-paper-elevated">
                <PaperViewer
                  key={p.id}
                  pages={pages}
                  title={`${p.subject} (${p.year} ${p.examType})`}
                  onDownload={onDownload}
                  downloading={downloading}
                />
              </div>
            </div>

            {/* Right Column: Extracted Questions (Scrolls smoothly alongside) */}
            <div
              className={cn(
                layoutMode === "split"
                  ? "lg:col-span-6 xl:col-span-6 space-y-3"
                  : "w-full space-y-3"
              )}
            >
              <div className="flex items-center justify-between px-1">
                <div className="inline-flex items-center gap-2 font-mono text-xs font-bold text-[#081C2C] uppercase tracking-wider">
                  <span className="h-2 w-2 rounded-full bg-emerald-500" />
                  <span>Transcribed Question Article</span>
                </div>
                <span className="text-[11px] font-mono text-emerald-800 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-full font-semibold">
                  OCR Verified Text
                </span>
              </div>

              <ExtractedQuestionsSection
                paper={p}
                questions={questionsQuery.data || []}
                historyMap={historyMap}
              />
            </div>
          </div>

          {/* Sibling Examination Years for Same Subject */}
          {otherYears.length > 0 && (
            <div className="mt-12 rounded-2xl border border-[#D9DEE5] bg-white p-6 shadow-paper">
              <div className="font-mono text-xs font-bold uppercase tracking-wider text-[#2563EB] mb-1">
                Examination History
              </div>
              <h3 className="text-base sm:text-lg font-bold text-[#081C2C] mb-4">
                Other Catalogued Years for {p.subjectShort}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {otherYears.map((other) => (
                  <Link
                    key={other.id}
                    to={`/questions/${other.id}`}
                    className="group flex items-center justify-between rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] px-4 py-3 text-xs transition-colors hover:border-[#2563EB] hover:bg-white"
                  >
                    <div>
                      <span className="font-mono text-sm font-extrabold text-[#081C2C] group-hover:text-[#2563EB]">
                        {other.year}
                      </span>
                      <span className="ml-2 font-mono text-[11px] text-[#667085]">{other.examType}</span>
                    </div>
                    <span className="font-mono font-bold text-[#2563EB]">VIEW →</span>
                  </Link>
                ))}
              </div>
            </div>
          )}
        </Container>
      </section>

      {/* Report Issue Modal */}
      {p && (
        <ReportIssueModal
          isOpen={showReportModal}
          onClose={() => setShowReportModal(false)}
          questionPaperId={p.id}
          paperTitle={p.title}
          totalLength={pages.length}
        />
      )}
    </Page>
  );
}
