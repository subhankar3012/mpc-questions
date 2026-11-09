import { useState, useMemo, useEffect } from "react";
import { Link, useParams, useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Building2,
  Calendar,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FileCheck,
  FileText,
  FileUp,
  GraduationCap,
  Home,
  Layers,
  Loader2,
  Maximize2,
  Minimize2,
  Plus,
  RefreshCw,
  Share2,
  Smartphone,
  Sparkles,
  X,
} from "lucide-react";
import { Container, Page } from "@/components/Layout";
import { EmptyState, ErrorState, PaperRowSkeleton } from "@/components/States";
import { useToast } from "@/components/Toast";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useQuery } from "@/hooks/useQuery";
import { downloadFileFromUrl } from "@/lib/downloadFile";
import { getPublicCourseDetails } from "@/services/api";
import { getCourseSyllabi, SyllabusRecord } from "@/services/syllabusService";
import { SyllabusUploadModal } from "@/components/SyllabusUploadModal";
import { routes } from "@/config/routes";
import { cn } from "@/utils/cn";

const COMMON_YEARS = ["2026", "2025", "2024", "2023", "2022", "2021", "2020"];

export default function CourseSyllabusPage() {
  const { collegeSlug = "", courseSlug = "" } = useParams<{
    collegeSlug: string;
    courseSlug: string;
  }>();

  const navigate = useNavigate();
  const [selectedYear, setSelectedYear] = useState<string>("2024");
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isPdfLoading, setIsPdfLoading] = useState(true);
  const [isMobile, setIsMobile] = useState<boolean>(() => {
    if (typeof window === "undefined") return false;
    return (
      window.innerWidth < 768 ||
      /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent)
    );
  });
  const [viewerMode, setViewerMode] = useState<"google" | "native">(() => {
    if (typeof window === "undefined") return "google";
    const mobile =
      window.innerWidth < 768 ||
      /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
    return mobile ? "google" : "native";
  });
  const toast = useToast();

  useEffect(() => {
    const handleResize = () => {
      const mobile =
        window.innerWidth < 768 ||
        /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
      setIsMobile(mobile);
    };
    window.addEventListener("resize", handleResize);
    return () => window.removeEventListener("resize", handleResize);
  }, []);

  // 1. Fetch Course details & college info
  const courseDetailsQuery = useQuery(
    () => getPublicCourseDetails({ collegeSlug, courseSlug }),
    [collegeSlug, courseSlug]
  );
  const courseData = courseDetailsQuery.data;
  const college = courseData?.college;
  const course = courseData?.course;

  // 2. Fetch Syllabi for this college & course from Supabase
  const syllabiQuery = useQuery(
    () =>
      collegeSlug && courseSlug
        ? getCourseSyllabi(collegeSlug, courseSlug)
        : Promise.resolve([]),
    [collegeSlug, courseSlug]
  );
  const syllabiList = syllabiQuery.data || [];

  // Years that actually have an uploaded syllabus
  const uploadedYears = useMemo(() => {
    return new Set(syllabiList.map((s) => s.regulationYear));
  }, [syllabiList]);

  // Set default selected year to latest uploaded year if available
  useMemo(() => {
    if (syllabiList.length > 0 && !uploadedYears.has(selectedYear)) {
      setSelectedYear(syllabiList[0].regulationYear);
    }
  }, [syllabiList, uploadedYears, selectedYear]);

  // Selected syllabus (matches selectedYear)
  const activeSyllabus: SyllabusRecord | undefined = useMemo(() => {
    if (syllabiList.length === 0) return undefined;
    return (
      syllabiList.find((s) => s.regulationYear === selectedYear) ||
      syllabiList[0]
    );
  }, [syllabiList, selectedYear]);

  usePageMeta(
    course && college
      ? `${course.code} Official Syllabus | ${college.name}`
      : "Course Syllabus | MPC Questions",
    course && college
      ? `Download official syllabus for ${course.name} (${course.code}) at ${college.name}. Check regulation years, semester subjects, credits, and evaluation scheme.`
      : "Download official college course syllabi.",
    undefined,
    { isLoading: !course || !college }
  );

  const handleShare = () => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  // On mobile browsers (Android Chrome, iOS Safari), direct iframe embedding of PDF fails
  // or causes automatic background downloads. Google Docs Viewer transforms it into smooth, touchable HTML/SVG.
  const pdfSrc = useMemo(() => {
    if (!activeSyllabus?.fileUrl) return "";
    if (viewerMode === "google" || isMobile) {
      return `https://docs.google.com/viewer?url=${encodeURIComponent(activeSyllabus.fileUrl)}&embedded=true`;
    }
    return `${activeSyllabus.fileUrl}#toolbar=1&navpanes=1&scrollbar=1&view=FitH`;
  }, [activeSyllabus?.fileUrl, viewerMode, isMobile]);

  // Reset PDF viewer loading state whenever active syllabus or engine changes
  useEffect(() => {
    setIsPdfLoading(true);
    // Auto-dismiss safety timer: if mobile device doesn't fire iframe onLoad, hide spinner after 2.5s
    const timer = setTimeout(() => {
      setIsPdfLoading(false);
    }, 2500);
    return () => clearTimeout(timer);
  }, [pdfSrc]);

  // Handle Fullscreen Escape key and lock body scroll
  useEffect(() => {
    if (!isFullscreen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsFullscreen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = originalOverflow;
    };
  }, [isFullscreen]);

  // Direct PDF Download Handler
  const handleDownload = async () => {
    if (!activeSyllabus) return;
    setIsDownloading(true);
    toast("Starting syllabus download...", "info");
    try {
      const collegeName = college?.shortName || college?.name || "College";
      const courseCode = course?.code || course?.shortName || course?.name || "Course";
      const rawFilename = `${courseCode}_Syllabus_${activeSyllabus.regulationYear}_${collegeName}`;
      const filename = rawFilename.replace(/[^a-zA-Z0-9_-]/g, "_");
      await downloadFileFromUrl(activeSyllabus.fileUrl, filename);
      toast("Syllabus PDF downloaded successfully!", "success");
    } catch (err) {
      console.error("Direct syllabus download failed:", err);
      toast("Could not download file directly. Opening in browser...", "error");
    } finally {
      setIsDownloading(false);
    }
  };

  const collegeCourseUrl = routes.collegeCourse(
    college?.slug || collegeSlug,
    course?.slug || courseSlug
  );

  return (
    <Page>
      {/* 1. Header Banner (Matching Question Bank Style) */}
      <section className="border-b border-[#D9DEE5] bg-[#F7F7F4] py-6 sm:py-12 bg-archive-grid">
        <Container className="max-w-7xl">
          {/* Breadcrumb Navigation & Back to Syllabus Directory */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 sm:gap-3 mb-4 sm:mb-6">
            <nav
              className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-[10px] sm:text-xs font-mono font-semibold text-[#667085] min-w-0"
              aria-label="Breadcrumb"
            >
              <Link
                to="/"
                className="inline-flex items-center gap-1 hover:text-[#2563EB] transition-colors shrink-0"
              >
                <Home className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                <span>HOME</span>
              </Link>
              <span>/</span>
              <Link
                to="/colleges"
                className="hover:text-[#2563EB] transition-colors"
              >
                <span className="sm:hidden">CLG</span>
                <span className="hidden sm:inline">COLLEGES</span>
              </Link>
              <span>/</span>
              <Link
                to={routes.college(college?.slug || collegeSlug)}
                className="hover:text-[#2563EB] transition-colors uppercase truncate max-w-[90px] sm:max-w-none"
              >
                {college?.shortName || collegeSlug}
              </Link>
              <span>/</span>
              <Link
                to={routes.syllabus({ college: college?.slug || collegeSlug })}
                className="hover:text-[#2563EB] transition-colors shrink-0"
              >
                <span className="sm:hidden">SYL</span>
                <span className="hidden sm:inline">SYLLABUS</span>
              </Link>
              <span>/</span>
              <span className="text-[#081C2C] font-bold uppercase truncate max-w-[110px] sm:max-w-none">
                {course?.code || courseSlug}
              </span>
            </nav>

            <button
              type="button"
              onClick={() => {
                if (window.history.state && typeof window.history.state.idx === "number" && window.history.state.idx > 0) {
                  navigate(-1);
                } else {
                  navigate(routes.syllabus({ college: college?.slug || collegeSlug }));
                }
              }}
              className="group inline-flex items-center gap-1 sm:gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-2.5 sm:px-3 py-1 sm:py-1.5 font-mono text-[11px] sm:text-xs font-bold text-[#081C2C] shadow-2xs hover:bg-[#F1F3F5] hover:text-[#2563EB] transition-all cursor-pointer shrink-0 min-h-[34px] sm:min-h-0"
              title="Go back"
            >
              <ArrowLeft className="h-3 w-3 sm:h-3.5 sm:w-3.5 transition-transform group-hover:-translate-x-0.5" />
              <span>BACK</span>
            </button>
          </div>

          <div className="flex flex-col lg:flex-row lg:items-end lg:justify-between gap-4 sm:gap-6">
            <div className="max-w-3xl min-w-0">
              {/* Top Insignia Tag */}
              <div className="inline-flex flex-wrap items-center gap-1.5 sm:gap-2 rounded-md border border-[#D9DEE5] bg-white px-2 sm:px-3 py-0.5 sm:py-1 font-mono text-[10px] sm:text-xs font-bold text-[#081C2C] shadow-2xs mb-2 sm:mb-3 max-w-full">
                <span className="text-[#2563EB]">●</span>
                <span className="truncate max-w-[200px] sm:max-w-none">{college?.name || "INSTITUTION"}</span>
                <span className="text-[#CBD5E1]">|</span>
                <span className="text-[#667085] shrink-0">OFFICIAL CURRICULUM</span>
              </div>

              <h1 className="text-xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#081C2C] break-words leading-tight">
                {course?.name || courseSlug}
              </h1>

              <p className="mt-1 sm:mt-2 text-xs sm:text-lg font-bold text-[#2563EB] font-mono break-words">
                {course?.code} · {course?.semesters || 6} Semesters · {college?.name}
              </p>

              {course?.description && (
                <p className="mt-2 text-xs sm:text-base text-[#4B5563] leading-relaxed">
                  {course.description}
                </p>
              )}
            </div>

            {/* Quick Actions (Matching Question Bank Style) */}
            <div className="shrink-0 flex flex-col sm:flex-row lg:flex-col gap-2 w-full sm:w-auto">
              {activeSyllabus ? (
                <button
                  type="button"
                  onClick={handleDownload}
                  disabled={isDownloading}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#081C2C] px-4 py-2.5 sm:px-5 sm:py-3 font-mono text-xs font-bold text-white shadow-paper hover:bg-[#2563EB] transition-colors cursor-pointer disabled:opacity-75 min-h-[40px]"
                >
                  {isDownloading ? (
                    <Loader2 className="h-4 w-4 animate-spin text-emerald-400" />
                  ) : (
                    <Download className="h-4 w-4 text-emerald-400" />
                  )}
                  <span>
                    {isDownloading
                      ? "Downloading PDF..."
                      : `Download Syllabus (${activeSyllabus.fileSize || "PDF"})`}
                  </span>
                </button>
              ) : (
                <Link
                  to={routes.syllabusUpload({
                    college: college?.slug || collegeSlug,
                    course: course?.slug || courseSlug,
                    year: selectedYear,
                  })}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2.5 sm:px-5 sm:py-3 font-mono text-xs font-bold text-white shadow-paper hover:bg-blue-700 transition-colors min-h-[40px]"
                >
                  <Plus className="h-4 w-4" />
                  <span>Upload {selectedYear} Syllabus</span>
                </Link>
              )}

              <div className="flex items-center gap-2">
                <Link
                  to={collegeCourseUrl}
                  className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#D9DEE5] bg-white px-3 py-2 sm:px-3.5 sm:py-2 font-mono text-xs font-bold text-[#081C2C] hover:bg-[#F1F3F5] hover:text-[#2563EB] transition-colors shadow-2xs min-h-[38px]"
                >
                  <BookOpen className="h-3.5 w-3.5 text-[#2563EB]" />
                  <span>Question Papers</span>
                </Link>

                <button
                  type="button"
                  onClick={handleShare}
                  className="inline-flex items-center justify-center rounded-xl border border-[#D9DEE5] bg-white p-2 text-[#081C2C] hover:bg-[#F1F3F5] hover:text-[#2563EB] transition-colors shadow-2xs cursor-pointer min-h-[38px] min-w-[38px]"
                  title="Share Syllabus Link"
                >
                  <Share2 className="h-4 w-4" />
                </button>
              </div>

              {copied && (
                <p className="text-center font-mono text-[11px] font-bold text-emerald-600">
                  Link copied to clipboard!
                </p>
              )}
            </div>
          </div>
        </Container>
      </section>

      {/* 2. Tactile Year Bar (PURE NUMBERS ONLY) */}
      <div className="border-b border-[#D9DEE5] bg-white py-2.5 sm:py-4 shadow-xs">
        <Container className="max-w-7xl">
          <div className="flex flex-wrap items-center justify-between gap-3 sm:gap-4">
            <div className="flex flex-wrap items-center gap-1 sm:gap-1.5">
              <span className="font-mono text-[11px] sm:text-xs font-bold text-[#667085] mr-1.5 sm:mr-2">
                REGULATION YEAR:
              </span>
              {COMMON_YEARS.map((yr) => {
                const isUploaded = uploadedYears.has(yr);
                const isSelected = selectedYear === yr;
                return (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => setSelectedYear(yr)}
                    className={cn(
                      "relative rounded-lg px-2.5 py-1 sm:px-3 sm:py-1 font-mono text-[11px] sm:text-xs font-bold transition-all cursor-pointer min-h-[32px] sm:min-h-0",
                      isSelected
                        ? "bg-[#081C2C] text-white shadow-2xs"
                        : isUploaded
                        ? "border border-blue-200 bg-blue-50/60 text-[#2563EB] hover:border-[#2563EB]"
                        : "border border-[#D9DEE5] bg-white text-[#667085] hover:text-[#081C2C] hover:border-[#081C2C]"
                    )}
                  >
                    <span>{yr}</span>
                    {isUploaded && !isSelected && (
                      <span className="ml-1 text-[9px] text-[#2563EB]">●</span>
                    )}
                  </button>
                );
              })}
            </div>

            <Link
              to={routes.syllabusUpload({
                college: college?.slug || collegeSlug,
                course: course?.slug || courseSlug,
                year: selectedYear,
              })}
              className="inline-flex items-center gap-1.5 text-[11px] sm:text-xs font-mono font-bold text-[#2563EB] hover:underline"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Contribute / Upload Year Syllabus</span>
            </Link>
          </div>
        </Container>
      </div>

      {/* 3. Main Syllabus Viewer & Metadata Card */}
      <Container className="max-w-7xl py-6 sm:py-14">
        {courseDetailsQuery.loading || syllabiQuery.loading ? (
          <div className="space-y-4">
            <PaperRowSkeleton count={4} />
          </div>
        ) : activeSyllabus ? (
          <div className="space-y-5 sm:space-y-8">
            {/* Active Document Card (Question Bank Styled Container) */}
            <div className="rounded-xl sm:rounded-2xl border border-[#D9DEE5] bg-white p-3.5 sm:p-8 shadow-paper">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4 border-b border-[#F1F3F5] pb-3.5 sm:pb-6 mb-3.5 sm:mb-6">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-1.5 sm:mb-2">
                    <span className="rounded bg-blue-50 border border-blue-200 px-2 py-0.5 font-mono text-[11px] sm:text-xs font-bold text-[#2563EB]">
                      REGULATION {activeSyllabus.regulationYear}
                    </span>
                    <span className="rounded bg-emerald-50 border border-emerald-200 px-2 py-0.5 font-mono text-[11px] sm:text-xs font-bold text-emerald-700">
                      VERIFIED CURRICULUM
                    </span>
                  </div>
                  <h2 className="text-lg sm:text-2xl font-bold text-[#081C2C] break-words">
                    {activeSyllabus.title}
                  </h2>
                  <p className="mt-0.5 sm:mt-1 text-[11px] sm:text-xs font-mono text-[#667085] break-words">
                    Prescribed by {college?.name}
                    {activeSyllabus.uploadedByName && (
                      <span> · Uploaded by {activeSyllabus.uploadedByName}</span>
                    )}
                  </p>
                </div>

                <div className="flex items-center gap-2 sm:gap-3 shrink-0">
                  <button
                    type="button"
                    onClick={handleDownload}
                    disabled={isDownloading}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#081C2C] px-3.5 py-2 sm:px-4 sm:py-2.5 font-mono text-xs font-bold text-white hover:bg-[#2563EB] transition-colors shadow-2xs cursor-pointer disabled:opacity-75 min-h-[38px]"
                  >
                    {isDownloading ? (
                      <Loader2 className="h-4 w-4 animate-spin text-white" />
                    ) : (
                      <Download className="h-4 w-4" />
                    )}
                    <span>{isDownloading ? "DOWNLOADING..." : "DOWNLOAD PDF"}</span>
                  </button>
                </div>
              </div>

              {/* 4 Architectural Fact Tiles */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 sm:gap-3">
                <div className="rounded-lg sm:rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] p-3 sm:p-4 text-xs font-mono">
                  <span className="text-[#667085] uppercase block text-[9px] sm:text-[10px] font-bold">
                    Regulation Year
                  </span>
                  <span className="font-extrabold text-base sm:text-lg text-[#081C2C] mt-0.5 sm:mt-1 block">
                    {activeSyllabus.regulationYear}
                  </span>
                </div>

                <div className="rounded-lg sm:rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] p-3 sm:p-4 text-xs font-mono">
                  <span className="text-[#667085] uppercase block text-[9px] sm:text-[10px] font-bold">
                    Total Duration
                  </span>
                  <span className="font-extrabold text-base sm:text-lg text-[#081C2C] mt-0.5 sm:mt-1 block">
                    {course?.semesters || 6} Semesters
                  </span>
                </div>

                <div className="rounded-lg sm:rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] p-3 sm:p-4 text-xs font-mono">
                  <span className="text-[#667085] uppercase block text-[9px] sm:text-[10px] font-bold">
                    Document Size
                  </span>
                  <span className="font-extrabold text-base sm:text-lg text-[#2563EB] mt-0.5 sm:mt-1 block">
                    {activeSyllabus.fileSize || "Official PDF"}
                  </span>
                </div>

                <div className="rounded-lg sm:rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] p-3 sm:p-4 text-xs font-mono">
                  <span className="text-[#667085] uppercase block text-[9px] sm:text-[10px] font-bold">
                    Curriculum System
                  </span>
                  <span className="font-extrabold text-base sm:text-lg text-[#081C2C] mt-0.5 sm:mt-1 block">
                    CBCS / NEP
                  </span>
                </div>
              </div>

              {activeSyllabus.description && (
                <div className="mt-4 sm:mt-6 pt-4 sm:pt-6 border-t border-[#F1F3F5] text-xs text-[#4B5563] leading-relaxed">
                  <p>{activeSyllabus.description}</p>
                </div>
              )}
            </div>

            {/* 4. Interactive Embedded PDF Reader Canvas */}
            <div className="rounded-xl sm:rounded-2xl border border-[#D9DEE5] bg-white shadow-paper overflow-hidden">
              {/* Reader Header Toolbar */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#D9DEE5] bg-[#F7F7F4] p-3 sm:px-6 sm:py-3.5">
                <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                  <div className="grid h-8 w-8 sm:h-9 sm:w-9 place-items-center rounded-xl bg-blue-50 border border-blue-200 text-[#2563EB] shrink-0 shadow-2xs">
                    <BookOpen className="h-4 w-4" />
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                      <span className="font-mono text-xs font-extrabold text-[#081C2C] uppercase tracking-wide truncate">
                        OFFICIAL SYLLABUS
                      </span>
                      <span className="rounded-md bg-blue-50 border border-blue-200 px-1.5 sm:px-2 py-0.5 font-mono text-[9px] sm:text-[10px] font-bold text-[#2563EB]">
                        REG {activeSyllabus.regulationYear}
                      </span>
                      <span className="hidden sm:inline-flex rounded-md bg-white border border-[#D9DEE5] px-2 py-0.5 font-mono text-[10px] font-bold text-[#667085]">
                        {activeSyllabus.fileSize || "Official PDF"}
                      </span>
                    </div>
                    <p className="text-[11px] sm:text-xs font-mono text-[#667085] truncate mt-0.5">
                      {activeSyllabus.title}
                    </p>
                  </div>
                </div>

                {/* Reader Toolbar Actions */}
                <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
                  {/* Engine Switcher Button */}
                  <button
                    type="button"
                    onClick={() => setViewerMode(viewerMode === "google" ? "native" : "google")}
                    className="inline-flex items-center gap-1 rounded-lg sm:rounded-xl border border-[#D9DEE5] bg-white px-2.5 sm:px-3 py-1.5 sm:py-2 font-mono text-[11px] sm:text-xs font-bold text-[#081C2C] hover:bg-[#F1F3F5] hover:text-[#2563EB] transition-colors shadow-2xs cursor-pointer"
                    title="Switch between Google Docs Engine and Direct PDF Engine"
                  >
                    <RefreshCw className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-[#2563EB]" />
                    <span className="hidden md:inline">{viewerMode === "google" ? "Google View" : "Direct View"}</span>
                    <span className="md:hidden">{viewerMode === "google" ? "Google" : "Direct"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleDownload}
                    disabled={isDownloading}
                    className="inline-flex items-center gap-1 rounded-lg sm:rounded-xl border border-[#D9DEE5] bg-white px-2.5 sm:px-3 py-1.5 sm:py-2 font-mono text-[11px] sm:text-xs font-bold text-[#081C2C] hover:bg-[#F1F3F5] hover:text-[#2563EB] transition-colors shadow-2xs cursor-pointer disabled:opacity-60"
                    title="Download PDF directly to your device"
                  >
                    {isDownloading ? (
                      <Loader2 className="h-3 w-3 sm:h-3.5 sm:w-3.5 animate-spin text-[#2563EB]" />
                    ) : (
                      <Download className="h-3 w-3 sm:h-3.5 sm:w-3.5 text-emerald-600" />
                    )}
                    <span className="hidden sm:inline">{isDownloading ? "Downloading..." : "Download PDF"}</span>
                    <span className="sm:hidden">{isDownloading ? "..." : "Save"}</span>
                  </button>

                  <a
                    href={activeSyllabus.fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg sm:rounded-xl border border-[#D9DEE5] bg-white px-2.5 sm:px-3 py-1.5 sm:py-2 font-mono text-[11px] sm:text-xs font-bold text-[#081C2C] hover:bg-[#F1F3F5] hover:text-[#2563EB] transition-colors shadow-2xs"
                    title="Open PDF in a new browser tab or mobile reader app"
                  >
                    <ExternalLink className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                    <span className="hidden sm:inline">New Tab</span>
                    <span className="sm:hidden">Open</span>
                  </a>

                  <button
                    type="button"
                    onClick={() => setIsFullscreen(true)}
                    className="inline-flex items-center gap-1 rounded-lg sm:rounded-xl bg-[#081C2C] px-2.5 sm:px-3.5 py-1.5 sm:py-2 font-mono text-[11px] sm:text-xs font-bold text-white hover:bg-[#2563EB] transition-colors shadow-2xs cursor-pointer"
                    title="Open Fullscreen Reader"
                  >
                    <Maximize2 className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                    <span className="hidden sm:inline">Fullscreen</span>
                  </button>
                </div>
              </div>

              {/* Mobile Fast Action Header Banner */}
              <div className="sm:hidden bg-[#EFF6FF] border-b border-blue-200 px-4 py-2.5 flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-1.5 text-[#1E40AF] font-mono text-[11px] truncate">
                  <Smartphone className="h-3.5 w-3.5 shrink-0 text-[#2563EB]" />
                  <span className="font-bold">Mobile View</span>
                  <span className="text-blue-300">·</span>
                  <span className="text-[#3B82F6]">{viewerMode === "google" ? "Google Engine" : "Direct PDF"}</span>
                </div>
                <div className="flex items-center gap-1.5 shrink-0">
                  <a
                    href={activeSyllabus.fileUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="rounded-lg bg-[#2563EB] text-white px-2.5 py-1 font-mono text-[11px] font-bold shadow-2xs flex items-center gap-1 hover:bg-blue-700 transition-colors"
                  >
                    <ExternalLink className="h-3 w-3" />
                    <span>Open App</span>
                  </a>
                  <button
                    type="button"
                    onClick={() => setViewerMode(viewerMode === "google" ? "native" : "google")}
                    className="rounded-lg border border-blue-300 bg-white text-[#1E40AF] px-2 py-1 font-mono text-[10px] font-bold shadow-2xs hover:bg-blue-50 transition-colors"
                    title="Switch Engine"
                  >
                    Switch
                  </button>
                </div>
              </div>

              {/* Embedded PDF Canvas Container */}
              <div className="relative w-full bg-[#F1F3F5] h-[68vh] min-h-[480px] sm:min-h-[820px] lg:min-h-[920px] flex flex-col">
                {isPdfLoading && (
                  <div className="absolute inset-0 z-10 flex flex-col items-center justify-center bg-white/90 backdrop-blur-xs gap-3">
                    <div className="grid h-12 w-12 place-items-center rounded-2xl bg-blue-50 border border-blue-200 text-[#2563EB] shadow-2xs">
                      <Loader2 className="h-6 w-6 animate-spin" />
                    </div>
                    <p className="font-mono text-xs font-bold text-[#081C2C]">
                      Loading official syllabus document...
                    </p>
                    <p className="font-mono text-[11px] text-[#667085]">
                      Rendering {activeSyllabus.fileSize || "PDF"} directly inside the page
                    </p>
                  </div>
                )}

                <iframe
                  key={`${activeSyllabus.fileUrl}-${viewerMode}`}
                  src={pdfSrc}
                  title={`${activeSyllabus.title} PDF Reader`}
                  className="w-full flex-1 h-[68vh] min-h-[480px] sm:min-h-[820px] lg:min-h-[920px] border-0 bg-white"
                  onLoad={() => setIsPdfLoading(false)}
                  allow="fullscreen"
                />

                {/* Mobile Quick Action Footer Bar */}
                <div className="sm:hidden border-t border-[#D9DEE5] bg-[#F7F7F4] px-4 py-2.5 flex items-center justify-between gap-3 text-xs">
                  <span className="font-mono text-[11px] text-[#667085]">
                    Mobile view: tap Fullscreen for best reading
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setIsFullscreen(true)}
                      className="rounded-lg bg-[#081C2C] px-3 py-1 font-mono text-[11px] font-bold text-white shadow-2xs"
                    >
                      Fullscreen
                    </button>
                    <button
                      type="button"
                      onClick={handleDownload}
                      disabled={isDownloading}
                      className="rounded-lg border border-[#D9DEE5] bg-white px-3 py-1 font-mono text-[11px] font-bold text-[#081C2C] shadow-2xs"
                    >
                      {isDownloading ? "..." : "Save PDF"}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Quick Link to Question Papers */}
            <div className="rounded-xl sm:rounded-2xl border border-[#D9DEE5] bg-white p-4 sm:p-6 shadow-paper flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4">
              <div>
                <h3 className="text-sm sm:text-base font-bold text-[#081C2C]">
                  Practice with Authentic Previous Year Question Papers
                </h3>
                <p className="mt-0.5 sm:mt-1 text-[11px] sm:text-xs text-[#667085]">
                  Browse semester-by-semester exam papers, mid-sem tests, and solutions for {course?.name}.
                </p>
              </div>

              <Link
                to={collegeCourseUrl}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#081C2C] px-3.5 py-2 sm:px-4 sm:py-2 font-mono text-xs font-bold text-white hover:bg-[#2563EB] transition-colors shadow-2xs shrink-0 min-h-[38px]"
              >
                <span>OPEN QUESTION BANK</span>
                <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
              </Link>
            </div>
          </div>
        ) : (
          /* Empty State when no syllabus exists for this selected year */
          <div className="rounded-xl sm:rounded-2xl border border-dashed border-[#D9DEE5] bg-white p-6 sm:p-14 text-center max-w-2xl mx-auto shadow-paper">
            <div className="w-12 h-12 sm:w-14 sm:h-14 mx-auto rounded-xl sm:rounded-2xl bg-blue-50 border border-blue-200 text-[#2563EB] flex items-center justify-center mb-3 sm:mb-4">
              <FileUp className="h-6 w-6 sm:h-7 sm:w-7" />
            </div>

            <h2 className="text-lg sm:text-xl font-bold text-[#081C2C]">
              No Syllabus Uploaded for {selectedYear}
            </h2>

            <p className="mt-1.5 sm:mt-2 text-xs sm:text-sm text-[#667085] leading-relaxed">
              The syllabus document for {course?.name} ({course?.code}) under regulation year {selectedYear} has not been contributed to the archive yet.
            </p>

            <div className="mt-4 sm:mt-6 flex flex-wrap justify-center gap-2.5 sm:gap-3">
              <Link
                to={routes.syllabusUpload({
                  college: college?.slug || collegeSlug,
                  course: course?.slug || courseSlug,
                  year: selectedYear,
                })}
                className="inline-flex items-center gap-2 rounded-xl bg-[#2563EB] px-4 py-2 sm:px-5 sm:py-2.5 font-mono text-xs font-bold text-white hover:bg-blue-700 transition-colors shadow-paper min-h-[38px]"
              >
                <Plus className="h-4 w-4" />
                <span>Upload {selectedYear} Syllabus</span>
              </Link>

              <Link
                to={collegeCourseUrl}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#D9DEE5] bg-white px-3.5 py-2 sm:px-4 sm:py-2.5 font-mono text-xs font-bold text-[#081C2C] hover:bg-[#F1F3F5] transition-colors shadow-2xs min-h-[38px]"
              >
                <span>View Question Papers</span>
              </Link>
            </div>
          </div>
        )}
      </Container>

      {/* Syllabus Upload Modal */}
      <SyllabusUploadModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        onSuccess={() => syllabiQuery.retry()}
        initialCollegeSlug={college?.slug || collegeSlug}
        initialCourseSlug={course?.slug || courseSlug}
        initialYear={selectedYear}
      />

      {/* Fullscreen Syllabus Reader Modal */}
      {isFullscreen && activeSyllabus && (
        <div className="fixed inset-0 z-50 flex flex-col bg-[#081C2C]/95 backdrop-blur-md p-2 sm:p-4">
          {/* Fullscreen Header Bar */}
          <div className="flex items-center justify-between gap-4 pb-3 px-2 text-white">
            <div className="flex items-center gap-3 min-w-0">
              <div className="grid h-9 w-9 place-items-center rounded-xl bg-white/10 text-white shrink-0 border border-white/10">
                <BookOpen className="h-4 w-4" />
              </div>
              <div className="min-w-0">
                <h3 className="font-mono text-sm font-bold truncate">
                  {activeSyllabus.title}
                </h3>
                <p className="font-mono text-xs text-blue-200 truncate">
                  Regulation {activeSyllabus.regulationYear} · {college?.name}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={handleDownload}
                disabled={isDownloading}
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 px-3.5 py-1.5 font-mono text-xs font-bold text-white transition-colors cursor-pointer"
                title="Download PDF directly to device"
              >
                {isDownloading ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5 text-emerald-400" />
                )}
                <span className="hidden sm:inline">Download</span>
              </button>

              <a
                href={activeSyllabus.fileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 px-3 py-1.5 font-mono text-xs font-bold text-white transition-colors"
                title="Open PDF in new tab"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">New Tab</span>
              </a>

              <button
                type="button"
                onClick={() => setIsFullscreen(false)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 hover:bg-red-700 px-3.5 py-1.5 font-mono text-xs font-bold text-white transition-colors cursor-pointer shadow-2xs"
                title="Exit Fullscreen (Esc)"
              >
                <X className="h-4 w-4" />
                <span className="hidden sm:inline">Exit (Esc)</span>
              </button>
            </div>
          </div>

          {/* Fullscreen Iframe Canvas */}
          <div className="flex-1 w-full rounded-2xl overflow-hidden bg-white border border-white/10 shadow-2xl">
            <iframe
              key={`fs-${activeSyllabus.fileUrl}-${viewerMode}`}
              src={pdfSrc}
              title={`${activeSyllabus.title} Fullscreen Reader`}
              className="w-full h-full border-0 bg-white"
              allow="fullscreen"
            />
          </div>
        </div>
      )}
    </Page>
  );
}
