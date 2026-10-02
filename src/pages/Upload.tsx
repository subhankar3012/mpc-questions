import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  FileUp,
  Home,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { BrandLogo } from "@/components/BrandLogo";
import { Container, Page } from "@/components/Layout";
import { SelectDropdown, type DropdownOption } from "@/components/SelectDropdown";
import { HumanErrorAlert } from "@/components/HumanErrorAlert";
import { cn } from "@/utils/cn";
import { ImagePreviewModal } from "@/components/ImagePreviewModal";
import { SubmissionPreviewModal } from "@/components/SubmissionPreviewModal";
import { UploadDropzone } from "@/components/UploadDropzone";
import { normalizeError, type NormalizedError } from "@/lib/errorHandler";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useQuery } from "@/hooks/useQuery";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import { generateUuid } from "@/lib/uuid";
import { formatQuestionPaperTitle } from "@/lib/format";
import {
  checkDuplicateQuestionPaper,
  findSimilarPaper,
  getCourses,
  getCourseTypes,
  getExamTypes,
  getSemesters,
  getSubjectTypes,
  submitUpload,
} from "@/services/api";
import {
  createManagedPageItem,
  processAndUploadSinglePage,
  type ManagedPageItem,
} from "@/services/imageUploadPipeline";
import { TurnstileWidget } from "@/components/TurnstileWidget";
import { verifyTurnstileToken } from "@/lib/turnstile";
import type { ExamType, PaperTag } from "@/types";

const YEARS = Array.from({ length: 9 }, (_, i) => 2026 - i);

type Errors = Partial<
  Record<
    | "files"
    | "course"
    | "semester"
    | "paperName"
    | "paperCode"
    | "title"
    | "uploadedByName"
    | "year"
    | "examType",
    string
  >
>;

export default function Upload() {
  usePageMeta(
    "Upload a Question Paper",
    "Contribute previous-year question papers to the MPC Autonomous College archive."
  );
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { settings } = useSiteSettings();

  // 1. Canonical UUID Pipeline Session & Managed Pages
  const [paperSessionId, setPaperSessionId] = useState<string>(() => generateUuid());
  const [managedPages, setManagedPages] = useState<ManagedPageItem[]>([]);
  const promisesRef = useRef<Map<string, Promise<ManagedPageItem>>>(new Map());
  const [turnstileToken, setTurnstileToken] = useState("");

  // Eager page processing handler: inspects format, converts if needed, and uploads immediately to R2
  const handleAddFiles = (newFiles: File[]) => {
    const newItems = newFiles.map(createManagedPageItem);
    const startSlot = managedPages.length;

    setManagedPages((prev) => {
      const combined = [...prev, ...newItems];
      if (errors.files) {
        setErrors((e) => ({ ...e, files: undefined }));
      }
      return combined;
    });

    // Fire eager processing immediately for each selected page
    newItems.forEach((item, i) => {
      const slot = startSlot + i + 1;
      const p = processAndUploadSinglePage(item, paperSessionId, slot, (updated) => {
        setManagedPages((current) =>
          current.map((page) => (page.id === updated.id ? { ...updated } : page))
        );
      });
      promisesRef.current.set(item.id, p);
    });
  };

  const handleRemovePage = (index: number) => {
    setManagedPages((prev) => {
      const target = prev[index];
      if (target) {
        promisesRef.current.delete(target.id);
        if (target.previewUrl) URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((_, i) => i !== index);
    });
  };

  const handleMovePage = (from: number, to: number) => {
    if (to < 0 || to >= managedPages.length) return;
    setManagedPages((prev) => {
      const updated = [...prev];
      const [moved] = updated.splice(from, 1);
      updated.splice(to, 0, moved);
      return updated;
    });
  };

  const handleRetryPage = (index: number) => {
    const page = managedPages[index];
    if (!page) return;
    page.status = "inspecting";
    page.errorMessage = undefined;
    page.statusMessage = "Retrying format inspection & upload...";
    setManagedPages((prev) => [...prev]);

    const p = processAndUploadSinglePage(page, paperSessionId, index + 1, (updated) => {
      setManagedPages((current) =>
        current.map((item) => (item.id === updated.id ? { ...updated } : item))
      );
    });
    promisesRef.current.set(page.id, p);
  };

  // 2. Course Programme Filters & Selection
  const [courseType, setCourseType] = useState(params.get("courseType") ?? "");
  const [subjectType, setSubjectType] = useState(params.get("subjectType") ?? "");
  const [course, setCourse] = useState(params.get("course") ?? "mca");

  // 3. Semester (Mandatory)
  const [semester, setSemester] = useState(params.get("semester") ?? "");
  const [semesterId, setSemesterId] = useState("");

  // 4. Paper Details
  const [paperName, setPaperName] = useState("");
  const [paperCode, setPaperCode] = useState("");
  const [paperShortTag, setPaperShortTag] = useState("");
  const [suggestedPaper, setSuggestedPaper] = useState<PaperTag | null>(null);
  const [confirmedPaper, setConfirmedPaper] = useState<PaperTag | null>(null);

  // 5. Question Paper & Contributor Details
  const [title, setTitle] = useState("");
  const [userEditedTitle, setUserEditedTitle] = useState(false);
  const [uploadedByName, setUploadedByName] = useState("");
  const [year, setYear] = useState(params.get("year") ?? "2025");
  const [examType, setExamType] = useState<string>(params.get("exam") ?? "Regular");
  const [note, setNote] = useState("");

  // Duplicate Check
  const [duplicateWarning, setDuplicateWarning] = useState<{
    exists: boolean;
    existingId?: string;
    title?: string;
  }>({ exists: false });

  // Form Submission Status
  const [errors, setErrors] = useState<Errors>({});
  const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [normalizedError, setNormalizedError] = useState<NormalizedError | null>(null);
  const [createdPaperId, setCreatedPaperId] = useState("");
  const [uploadedTitle, setUploadedTitle] = useState("");
  const [uploadedStatus, setUploadedStatus] = useState<"approved" | "pending">("approved");
  const [activeInspectIndex, setActiveInspectIndex] = useState<number | null>(null);
  const [showPreviewModal, setShowPreviewModal] = useState(false);
  const [submitProgressText, setSubmitProgressText] = useState("");

  const handleTurnstileSuccess = useCallback((token: string) => {
    setTurnstileToken(token);
    setStatus((prev) => (prev === "error" ? "idle" : prev));
    setNormalizedError(null);
  }, []);

  const handleTurnstileExpire = useCallback(() => {
    setTurnstileToken("");
    setNormalizedError(null);
  }, []);

  // Data Queries
  const courseTypesQuery = useQuery(getCourseTypes);
  const subjectTypesQuery = useQuery(getSubjectTypes);
  const coursesQuery = useQuery(getCourses);
  const examTypesQuery = useQuery(getExamTypes);
  const semestersQuery = useQuery(
    () => (course ? getSemesters(course) : Promise.resolve([])),
    [course]
  );

  // Reset semester selection when course programme changes
  useEffect(() => {
    setSemester("");
    setSemesterId("");
  }, [course]);

  // Filter courses based on optional category and stream
  const filteredCourses = useMemo(() => {
    let list = coursesQuery.data ?? [];
    if (courseType) {
      list = list.filter((c) => c.courseTypeId === courseType);
    }
    if (subjectType) {
      list = list.filter((c) => c.subjectTypeId === subjectType);
    }
    return list;
  }, [coursesQuery.data, courseType, subjectType]);

  // Auto-generate suggested Question Paper Title if user has not manually customized it
  // Format: "{Course} {ordinal} Semester {Paper Name}"
  useEffect(() => {
    if (userEditedTitle) return;

    const selectedCourseObj = (coursesQuery.data ?? []).find(
      (c) => c.slug === course || c.id === course
    );
    const courseCode =
      (selectedCourseObj as any)?.short_name ||
      selectedCourseObj?.shortName ||
      selectedCourseObj?.code ||
      selectedCourseObj?.name ||
      (course ? course.toUpperCase() : "");
    const cleanPaper = paperName.trim();

    if (courseCode && cleanPaper) {
      const generated = formatQuestionPaperTitle(courseCode, semester, cleanPaper);
      if (generated) {
        setTitle(generated);
      }
    }
  }, [course, semester, paperName, year, examType, coursesQuery.data, userEditedTitle]);

  // Lightweight search against existing papers for convenience matching
  useEffect(() => {
    const trimmed = paperName.trim();
    if (trimmed.length < 2) {
      setSuggestedPaper(null);
      return;
    }

    if (confirmedPaper && confirmedPaper.name.toLowerCase() === trimmed.toLowerCase()) {
      setSuggestedPaper(null);
      return;
    }

    const timer = setTimeout(async () => {
      const match = await findSimilarPaper(trimmed);
      if (match && (!confirmedPaper || confirmedPaper.id !== match.id)) {
        setSuggestedPaper(match);
      } else {
        setSuggestedPaper(null);
      }
    }, 250);

    return () => clearTimeout(timer);
  }, [paperName, confirmedPaper]);

  // Check for duplicate question paper whenever course, paper, year, or examType changes
  useEffect(() => {
    const activePaperId = confirmedPaper?.id;
    if (!course || !activePaperId || !year || !examType) {
      setDuplicateWarning({ exists: false });
      return;
    }

    let isMounted = true;
    checkDuplicateQuestionPaper(course, activePaperId, Number(year), examType).then((res) => {
      if (isMounted) setDuplicateWarning(res);
    });

    return () => {
      isMounted = false;
    };
  }, [course, confirmedPaper, year, examType]);

  // Validation
  const validate = () => {
    const e: Errors = {};

    if (managedPages.length === 0) {
      e.files = "Please upload at least one page of the question paper.";
    }

    if (!course) {
      e.course = "Please select a course programme.";
    }

    if (!semester) {
      e.semester = "Please select a semester.";
    }

    const trimmedPaperName = paperName.trim();
    if (!trimmedPaperName) {
      e.paperName = "Please enter the paper or subject name.";
    } else if (trimmedPaperName.length < 2) {
      e.paperName = "Paper name must be at least 2 characters.";
    } else if (trimmedPaperName.length > 150) {
      e.paperName = "Paper name cannot exceed 150 characters.";
    }

    const trimmedCode = paperCode.trim();
    if (trimmedCode.length > 50) {
      e.paperCode = "Paper code cannot exceed 50 characters.";
    }

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      e.title = "Please enter the question paper title.";
    } else if (trimmedTitle.length < 3) {
      e.title = "Title must be at least 3 characters.";
    }

    const trimmedName = uploadedByName.trim();
    if (!trimmedName) {
      e.uploadedByName = "Your name is required.";
    } else if (trimmedName.length < 2) {
      e.uploadedByName = "Your name must be at least 2 characters.";
    } else if (trimmedName.length > 100) {
      e.uploadedByName = "Your name cannot exceed 100 characters.";
    }

    if (!year) e.year = "Please select an exam year.";
    if (!examType) e.examType = "Please select an exam type.";

    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const onSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!validate()) {
      window.scrollTo({ top: 300, behavior: "smooth" });
      return;
    }
    if (duplicateWarning.exists) return;

    if (!turnstileToken) {
      setNormalizedError(
        normalizeError(
          new Error("Please complete the security check before submitting the question paper."),
          "upload"
        )
      );
      setStatus("error");
      return;
    }

    // Check every selected page: If any page failed conversion or upload, do NOT publish!
    const errorPage = managedPages.find((p) => p.status === "error");
    if (errorPage) {
      setNormalizedError(
        normalizeError(
          new Error(
            errorPage.errorMessage ||
              "Unsupported file or image processing issue. Please upload a JPG, PNG, or WebP image."
          ),
          "upload"
        )
      );
      setStatus("error");
      return;
    }

    // Open the submission preview modal so user can review all details and pages before final submit
    setShowPreviewModal(true);
  };

  const handleFinalSubmit = async () => {
    setStatus("submitting");
    setSubmitProgressText("Verifying security check...");

    // Server-side Turnstile verification
    const verifyRes = await verifyTurnstileToken(turnstileToken, "upload");
    if (!verifyRes.success) {
      setNormalizedError(
        normalizeError(
          new Error(verifyRes.error || "Security verification failed. Please try again."),
          "upload"
        )
      );
      setStatus("error");
      setShowPreviewModal(false);
      return;
    }

    // Check if any pages are still being inspected, converted, or uploaded to R2
    const hasPending = managedPages.some(
      (p) => p.status === "inspecting" || p.status === "converting" || p.status === "uploading"
    );

    if (hasPending) {
      setSubmitProgressText("Optimizing pages and uploading to Cloudflare R2...");
      try {
        const promises = managedPages.map((p) => promisesRef.current.get(p.id) || Promise.resolve(p));
        await Promise.all(promises);
      } catch (waitErr: any) {
        setNormalizedError(normalizeError(waitErr, "upload"));
        setStatus("error");
        setShowPreviewModal(false);
        return;
      }
    }

    // Re-check after awaiting: All pages must be READY
    const postErrorPage = managedPages.find((p) => p.status === "error");
    if (postErrorPage) {
      setNormalizedError(
        normalizeError(
          new Error("A page image failed to upload to storage. Please retry or re-select the image."),
          "upload"
        )
      );
      setStatus("error");
      setShowPreviewModal(false);
      return;
    }

    const unreadyPage = managedPages.find((p) => p.status !== "ready" || !p.storageKey);
    if (unreadyPage) {
      setNormalizedError(
        normalizeError(
          new Error("Some pages have not completed uploading to Cloudflare R2. Please wait a moment and try again."),
          "upload"
        )
      );
      setStatus("error");
      setShowPreviewModal(false);
      return;
    }

    setSubmitProgressText("Archiving question paper to MPC repository...");

    // All pages are verified READY in Cloudflare R2! Finalize question paper
    try {
      const readyPages = managedPages.map((p, idx) => ({
        storageKey: p.storageKey!,
        publicUrl: p.publicUrl,
        fileSize: p.webpSize || p.originalSize,
        width: p.width || 1200,
        height: p.height || 1600,
        originalFilename: p.originalName,
        pageNumber: idx + 1,
      }));

      const res = await submitUpload({
        courseId: course,
        semester: Number(semester),
        semesterId: semesterId || undefined,
        paperId: confirmedPaper?.id,
        paperName: paperName.trim(),
        paperCode: paperCode.trim() || undefined,
        title: title.trim(),
        year: Number(year),
        examType: examType as ExamType,
        note: note.trim() || undefined,
        uploadedByName: uploadedByName.trim(),
        files: managedPages.map((p) => p.file),
        paperSessionId,
        readyPages,
        newPaperShortTag: !confirmedPaper && paperShortTag.trim() ? paperShortTag.trim().replace(/^#/, "") : undefined,
      });

      setCreatedPaperId(res.id);
      setUploadedTitle(res.title);
      setUploadedStatus(res.status || "approved");
      setStatus("success");
      setShowPreviewModal(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      const normalized = normalizeError(err, "upload");
      setNormalizedError(normalized);
      setStatus("error");
      setShowPreviewModal(false);
      window.scrollTo({ top: 350, behavior: "smooth" });
    }
  };

  // Dropdown options
  const courseTypeOptions: DropdownOption[] = [
    { value: "", label: "All Course Categories (UG, PG, etc.)" },
    ...(courseTypesQuery.data ?? []).map((ct) => ({
      value: ct.id,
      label: ct.name,
      badge: ct.slug.toUpperCase(),
    })),
  ];

  const subjectTypeOptions: DropdownOption[] = [
    { value: "", label: "All Streams / Subjects" },
    ...(subjectTypesQuery.data ?? []).map((st) => ({
      value: st.id,
      label: st.name,
      badge: st.slug,
    })),
  ];

  const courseOptions: DropdownOption[] = [
    { value: "", label: "Select course programme..." },
    ...filteredCourses.map((c) => ({
      value: c.slug || c.id,
      label: c.code && c.code !== c.name ? `${c.code}: ${c.name}` : c.name,
      badge: `${c.semesters || 6} Sem`,
    })),
  ];

  const semesterOptions: DropdownOption[] = [
    { value: "", label: "Select semester..." },
    ...(semestersQuery.data ?? []).map((s) => ({
      value: String(s.semesterNumber),
      label: s.name || `Semester ${s.semesterNumber}`,
      badge: `Sem ${s.semesterNumber}`,
    })),
  ];

  const yearOptions: DropdownOption[] = [
    { value: "", label: "Select examination year..." },
    ...YEARS.map((y) => ({
      value: String(y),
      label: `${y} Examination`,
      badge: String(y),
    })),
  ];

  const examTypeOptions: DropdownOption[] = (examTypesQuery.data ?? []).map((et) => ({
    value: et,
    label: et,
  }));

  // Success view: Direct live publication OR Pending moderation view
  if (status === "success") {
    const isLive = uploadedStatus === "approved";

    return (
      <Page>
        <Container className="max-w-xl py-12 sm:py-16 text-center">
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-8 shadow-paper">
            {isLive ? (
              <>
                <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-600 shadow-2xs">
                  <CheckCircle2 className="h-8 w-8" />
                </div>

                <div className="inline-flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50/50 px-2.5 py-0.5 font-mono text-[11px] font-bold text-emerald-800 mb-3">
                  <span>●</span>
                  <span>DIRECTLY PUBLISHED</span>
                  <span className="text-emerald-300">|</span>
                  <span>LIVE IN ARCHIVE</span>
                </div>

                <h1 className="text-2xl font-bold tracking-tight text-[#081C2C]">
                  Question Paper Published Live!
                </h1>
                <p className="mt-2 text-sm text-[#4B5563] leading-relaxed max-w-md mx-auto">
                  Thank you for contributing! Your question paper has been archived and is now instantly discoverable in the public question bank.
                </p>
              </>
            ) : (
              <>
                <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-amber-50 text-amber-600 shadow-2xs">
                  <Clock className="h-8 w-8" />
                </div>

                <div className="inline-flex items-center gap-2 rounded-md border border-amber-200 bg-amber-50/50 px-2.5 py-0.5 font-mono text-[11px] font-bold text-amber-800 mb-3">
                  <span>●</span>
                  <span>PENDING APPROVAL</span>
                  <span className="text-amber-300">|</span>
                  <span>AWAITING REVIEW</span>
                </div>

                <h1 className="text-2xl font-bold tracking-tight text-[#081C2C]">
                  Pending for Approval
                </h1>
                <p className="mt-2 text-sm text-[#4B5563] leading-relaxed max-w-md mx-auto">
                  Thank you for contributing. Your question paper has been received and queued for review before being published.
                </p>

                <div className="mt-4 rounded-xl border border-amber-200/80 bg-amber-50/50 p-3 text-xs text-amber-900 text-left leading-relaxed">
                  Our moderators verify page readability, semester matching, and subject code accuracy. Once approved, your submission will appear in the public question bank.
                </div>
              </>
            )}

            {uploadedTitle && (
              <div className={cn(
                "mt-4 rounded-xl border p-3 font-mono text-xs font-semibold",
                isLive
                  ? "border-emerald-200 bg-emerald-50/40 text-emerald-900"
                  : "border-slate-200 bg-slate-50 text-slate-800"
              )}>
                {uploadedTitle}
              </div>
            )}

            <div className="mt-7 flex flex-wrap justify-center gap-3">
              {isLive && createdPaperId && (
                <Link
                  to={`/questions/${createdPaperId}`}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#081C2C] px-4 py-2.5 text-xs font-semibold text-white shadow-2xs hover:bg-[#2563EB] transition-colors"
                >
                  <span>View Question Paper</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              )}
              <Link
                to="/questions"
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white shadow-2xs hover:bg-[#1D4ED8] transition-colors"
              >
                <span>Browse Question Bank</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <button
                type="button"
                onClick={() => {
                  setStatus("idle");
                  setManagedPages([]);
                  setPaperSessionId(generateUuid());
                  setSemester("");
                  setSemesterId("");
                  setPaperName("");
                  setPaperCode("");
                  setPaperShortTag("");
                  setSuggestedPaper(null);
                  setConfirmedPaper(null);
                  setTitle("");
                  setUserEditedTitle(false);
                  setUploadedByName("");
                  setNote("");
                  setCreatedPaperId("");
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-4 py-2.5 text-xs font-semibold text-[#081C2C] hover:bg-[#F7F7F4] transition-colors shadow-2xs cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Upload Another Paper</span>
              </button>
            </div>
          </div>
        </Container>
      </Page>
    );
  }

  return (
    <Page>
      {/* Editorial Header */}
      <section className="border-b border-[#D9DEE5] bg-[#F7F7F4] py-8 sm:py-12 bg-archive-grid">
        <Container className="max-w-7xl">
          {/* Breadcrumb Navigation & Back to Home - Spans full width of container */}
          <div className="flex items-center justify-between gap-4 mb-6">
            <nav className="flex items-center gap-2 text-xs font-mono font-semibold text-[#667085]" aria-label="Breadcrumb">
              <Link to="/" className="inline-flex items-center gap-1.5 hover:text-[#2563EB] transition-colors">
                <Home className="h-3.5 w-3.5" />
                <span>HOME</span>
              </Link>
              <span>/</span>
              <span className="text-[#081C2C] font-bold">UPLOAD QUESTION PAPER</span>
            </nav>

            <button
              type="button"
              onClick={() => navigate("/")}
              className="group inline-flex items-center gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-3 py-1.5 font-mono text-xs font-bold text-[#081C2C] shadow-2xs hover:bg-[#F1F3F5] hover:text-[#2563EB] transition-all cursor-pointer"
              title="Go back to Home"
            >
              <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
              <span>BACK TO HOME</span>
            </button>
          </div>

          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-xl border border-[#D9DEE5] bg-white px-3 py-1 font-mono text-xs font-bold text-[#081C2C] shadow-2xs mb-3">
              <BrandLogo variant="symbol" className="h-4 w-4 object-contain" />
              <span>MPC ARCHIVE</span>
              <span className="text-[#CBD5E1]">|</span>
              <span className="text-[#667085]">COMMUNITY UPLOAD</span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#081C2C]">
              Upload a Question Paper
            </h1>
            <p className="mt-2 text-base text-[#4B5563] sm:text-lg leading-relaxed">
              Upload clear previous-year question papers for MPC Autonomous College. Papers publish directly to the archive for all students to access.
            </p>
          </div>
        </Container>
      </section>

      <Container className="max-w-3xl py-8 sm:py-12">
        {settings.maintenanceMode && (
          <div className="mb-8 rounded-2xl border border-amber-300 bg-amber-50 p-5 text-xs text-amber-950 flex items-start gap-3.5 shadow-xs">
            <AlertTriangle className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h3 className="font-bold uppercase tracking-wider text-amber-950 font-mono text-xs">
                Uploads Paused During Scheduled Maintenance
              </h3>
              <p className="text-amber-900 leading-relaxed text-xs">
                {settings.maintenanceMessage}
              </p>
              <p className="text-[11px] text-amber-800 font-medium">
                You can still browse, search, and download existing question papers in the archive while maintenance is underway.
              </p>
            </div>
          </div>
        )}

        <form onSubmit={onSubmit} className="space-y-8">
          {/* SECTION 1: UPLOAD QUESTION PAPER */}
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-5 sm:p-7 shadow-paper">
            <div className="flex items-center justify-between border-b border-[#D9DEE5] pb-3 mb-5">
              <h2 className="text-base font-bold text-[#081C2C]">
                1. Upload Question Paper
              </h2>
              <span className="font-mono text-xs text-[#667085]">Page Images (JPG, PNG, WEBP)</span>
            </div>

            <UploadDropzone
              pages={managedPages}
              onAddFiles={handleAddFiles}
              onRemovePage={handleRemovePage}
              onMovePage={handleMovePage}
              onRetryPage={handleRetryPage}
              onPreviewPage={(idx) => setActiveInspectIndex(idx)}
              error={errors.files}
              isProcessing={status === "submitting"}
            />
          </div>

          {/* SECTION 2: COURSE PROGRAMME */}
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-5 sm:p-7 shadow-paper">
            <div className="flex items-center justify-between border-b border-[#D9DEE5] pb-3 mb-5">
              <h2 className="text-base font-bold text-[#081C2C]">
                2. Course Programme
              </h2>
              <span className="font-mono text-xs text-[#667085]">Academic Hierarchy</span>
            </div>

            <div className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <SelectDropdown
                  label="Category (Optional filter)"
                  value={courseType}
                  options={courseTypeOptions}
                  onChange={(ct) => {
                    setCourseType(ct);
                  }}
                />

                <SelectDropdown
                  label="Stream (Optional filter)"
                  value={subjectType}
                  options={subjectTypeOptions}
                  onChange={(st) => {
                    setSubjectType(st);
                  }}
                />
              </div>

              <div>
                <SelectDropdown
                  label="Course Programme *"
                  value={course}
                  options={courseOptions}
                  onChange={(c) => {
                    setCourse(c);
                    if (errors.course) {
                      setErrors((prev) => ({ ...prev, course: undefined }));
                    }
                  }}
                  searchable
                />
                {errors.course && (
                  <p className="mt-1 text-xs text-red-600 font-medium">{errors.course}</p>
                )}
              </div>
            </div>
          </div>

          {/* SECTION 3: SEMESTER (MANDATORY) */}
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-5 sm:p-7 shadow-paper">
            <div className="flex items-center justify-between border-b border-[#D9DEE5] pb-3 mb-5">
              <h2 className="text-base font-bold text-[#081C2C]">
                3. Semester
              </h2>
              <span className="font-mono text-xs font-semibold text-[#2563EB]">Mandatory</span>
            </div>

            <div>
              <SelectDropdown
                label="Semester *"
                value={semester}
                options={semesterOptions}
                onChange={(s) => {
                  setSemester(s);
                  const sObj = (semestersQuery.data ?? []).find(
                    (item) => String(item.semesterNumber) === s
                  );
                  setSemesterId(sObj?.id || "");
                  if (errors.semester) {
                    setErrors((prev) => ({ ...prev, semester: undefined }));
                  }
                }}
              />
              <p className="mt-1.5 text-xs text-[#667085]">
                {course
                  ? `Semesters dynamically loaded for ${course.toUpperCase()}.`
                  : "Please select a Course Programme first to view available semesters."}
              </p>
              {errors.semester && (
                <p className="mt-1 text-xs text-red-600 font-medium">{errors.semester}</p>
              )}
            </div>
          </div>

          {/* SECTION 4: PAPER DETAILS */}
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-5 sm:p-7 shadow-paper">
            <div className="flex items-center justify-between border-b border-[#D9DEE5] pb-3 mb-5">
              <h2 className="text-base font-bold text-[#081C2C]">
                4. Paper Details
              </h2>
              <span className="font-mono text-xs text-[#667085]">Academic Subject</span>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                  Paper / Subject Name *
                </label>
                <input
                  type="text"
                  value={paperName}
                  onChange={(e) => {
                    setPaperName(e.target.value);
                    if (
                      confirmedPaper &&
                      confirmedPaper.name.toLowerCase() !== e.target.value.toLowerCase()
                    ) {
                      setConfirmedPaper(null);
                    }
                    if (errors.paperName) {
                      setErrors((prev) => ({ ...prev, paperName: undefined }));
                    }
                  }}
                  placeholder="Enter paper or subject name"
                  className="w-full rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] px-4 py-2.5 text-sm text-[#081C2C] placeholder:text-[#667085] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#2563EB] transition-colors"
                />
                {errors.paperName && (
                  <p className="mt-1 text-xs text-red-600 font-medium">{errors.paperName}</p>
                )}

                {/* Internal Matching Suggestion */}
                {suggestedPaper && (
                  <div className="mt-2.5 flex items-center justify-between gap-3 rounded-xl border border-blue-200 bg-blue-50/70 p-3 text-xs text-[#081C2C]">
                    <div className="flex items-center gap-2 min-w-0">
                      <Sparkles className="h-4 w-4 text-[#2563EB] shrink-0" />
                      <p className="truncate">
                        Similar paper found:{" "}
                        <span className="font-bold text-[#081C2C]">{suggestedPaper.name}</span>
                        {suggestedPaper.code && (
                          <span className="ml-1 font-mono text-[11px] text-[#667085]">
                            ({suggestedPaper.code})
                          </span>
                        )}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setPaperName(suggestedPaper.name);
                        if (suggestedPaper.code && !paperCode) {
                          setPaperCode(suggestedPaper.code);
                        }
                        setConfirmedPaper(suggestedPaper);
                        setSuggestedPaper(null);
                        setErrors((prev) => ({ ...prev, paperName: undefined }));
                      }}
                      className="shrink-0 rounded-lg bg-[#2563EB] px-3 py-1 font-semibold text-white shadow-2xs hover:bg-[#1D4ED8] transition-colors cursor-pointer"
                    >
                      Use existing
                    </button>
                  </div>
                )}

                {/* Confirmed existing paper feedback */}
                {confirmedPaper && (
                  <div className="mt-2 flex items-center justify-between text-xs text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-1.5">
                    <span className="font-medium">
                      ✓ Linked to existing paper: <strong>{confirmedPaper.name}</strong>
                    </span>
                    <button
                      type="button"
                      onClick={() => setConfirmedPaper(null)}
                      className="text-[11px] font-semibold text-emerald-900 hover:text-red-700 transition-colors ml-2 cursor-pointer"
                    >
                      Clear
                    </button>
                  </div>
                )}
              </div>

              {/* Conditional Short Form / Tag for New Papers */}
              {!confirmedPaper && paperName.trim().length >= 2 && (
                <div className="rounded-xl border border-blue-200/80 bg-blue-50/50 p-3.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider">
                      Paper Short Form / Tag <span className="text-[#667085] font-normal lowercase">(e.g. OS, AI, DAA)</span>
                    </label>
                    <span className="inline-flex items-center rounded-md bg-blue-100 px-2 py-0.5 font-mono text-[11px] font-bold text-[#2563EB]">
                      {paperShortTag.trim() ? `#${paperShortTag.trim().toUpperCase().replace(/^#/, "")}` : "#TAG"}
                    </span>
                  </div>
                  <input
                    type="text"
                    value={paperShortTag}
                    onChange={(e) => setPaperShortTag(e.target.value.replace(/^#/, "").toUpperCase())}
                    placeholder="e.g. OS, DAA, TOC, CN, AI"
                    maxLength={15}
                    className="w-full rounded-xl border border-[#D9DEE5] bg-white px-4 py-2 text-sm font-mono font-bold text-[#081C2C] placeholder:text-[#94A3B8] placeholder:font-normal focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB] transition-colors"
                  />
                  <p className="text-[11px] text-[#667085] leading-relaxed">
                    Since this is a new paper in the database, adding a short form creates a searchable tag (like <strong>#OS</strong> for Operating Systems) so students can find it easily.
                  </p>
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                  Paper Code <span className="text-[#667085] font-normal lowercase">(optional)</span>
                </label>
                <input
                  type="text"
                  value={paperCode}
                  onChange={(e) => {
                    setPaperCode(e.target.value);
                    if (errors.paperCode) {
                      setErrors((prev) => ({ ...prev, paperCode: undefined }));
                    }
                  }}
                  placeholder="e.g. CA-1.5"
                  className="w-full rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] px-4 py-2.5 text-sm font-mono text-[#081C2C] placeholder:text-[#667085] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#2563EB] transition-colors"
                />
                <p className="mt-1 text-xs text-[#667085]">
                  Optional paper/subject code from syllabus or exam paper.
                </p>
                {errors.paperCode && (
                  <p className="mt-1 text-xs text-red-600 font-medium">{errors.paperCode}</p>
                )}
              </div>
            </div>
          </div>

          {/* SECTION 5: QUESTION PAPER & CONTRIBUTOR DETAILS */}
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-5 sm:p-7 shadow-paper">
            <div className="flex items-center justify-between border-b border-[#D9DEE5] pb-3 mb-5">
              <h2 className="text-base font-bold text-[#081C2C]">
                5. Question Paper & Contributor Details
              </h2>
              <span className="font-mono text-xs text-[#667085]">Metadata & Ownership</span>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                  Question Paper Title *
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => {
                    setTitle(e.target.value);
                    setUserEditedTitle(true);
                    if (errors.title) {
                      setErrors((prev) => ({ ...prev, title: undefined }));
                    }
                  }}
                  placeholder="e.g. MCA 2nd Semester Database Management Systems"
                  className="w-full rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] px-4 py-2.5 text-sm font-semibold text-[#081C2C] placeholder:text-[#667085] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#2563EB] transition-colors"
                />
                <p className="mt-1 text-xs text-[#667085]">
                  Auto-suggested default title based on course, semester, and paper name. You can edit it manually.
                </p>
                {errors.title && (
                  <p className="mt-1 text-xs text-red-600 font-medium">{errors.title}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                  Your Name *
                </label>
                <input
                  type="text"
                  value={uploadedByName}
                  onChange={(e) => {
                    setUploadedByName(e.target.value);
                    if (errors.uploadedByName) {
                      setErrors((prev) => ({ ...prev, uploadedByName: undefined }));
                    }
                  }}
                  placeholder="Enter your name"
                  className="w-full rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] px-4 py-2.5 text-sm text-[#081C2C] placeholder:text-[#667085] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#2563EB] transition-colors"
                />
                <p className="mt-1 text-xs text-[#667085]">
                  This name will be displayed with the archived question paper.
                </p>
                {errors.uploadedByName && (
                  <p className="mt-1 text-xs text-red-600 font-medium">{errors.uploadedByName}</p>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <SelectDropdown
                    label="Year *"
                    value={year}
                    options={yearOptions}
                    onChange={(y) => {
                      setYear(y);
                      if (errors.year) {
                        setErrors((prev) => ({ ...prev, year: undefined }));
                      }
                    }}
                  />
                  {errors.year && <p className="mt-1 text-xs text-red-600 font-medium">{errors.year}</p>}
                </div>

                <div>
                  <SelectDropdown
                    label="Exam Type *"
                    value={examType}
                    options={examTypeOptions}
                    onChange={(et) => {
                      setExamType(et);
                      if (errors.examType) {
                        setErrors((prev) => ({ ...prev, examType: undefined }));
                      }
                    }}
                  />
                  {errors.examType && (
                    <p className="mt-1 text-xs text-red-600 font-medium">{errors.examType}</p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                  Additional Note <span className="text-[#667085] font-normal lowercase">(optional)</span>
                </label>
                <input
                  type="text"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                  placeholder="e.g. Morning Session, Special Back Examination, Model Syllabus"
                  className="w-full rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] px-4 py-2.5 text-sm text-[#081C2C] placeholder:text-[#667085] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#2563EB] transition-colors"
                />
              </div>

              {/* Duplicate Question Paper Warning Banner */}
              {duplicateWarning.exists && (
                <div className="flex items-start gap-3 rounded-xl border border-red-300 bg-red-50 p-4 text-xs text-red-900">
                  <AlertCircle className="h-5 w-5 text-red-600 shrink-0 mt-0.5" />
                  <div>
                    <p className="font-bold text-sm">Duplicate Question Paper</p>
                    <p className="mt-1">
                      A question paper for this subject, year ({year}), and exam type ({examType}) has already been archived.
                    </p>
                    {duplicateWarning.existingId && (
                      <Link
                        to={`/questions/${duplicateWarning.existingId}`}
                        target="_blank"
                        className="mt-2 inline-flex items-center gap-1 font-semibold text-red-700 hover:text-red-900 transition-colors"
                      >
                        <span>View existing archived paper</span>
                        <ArrowRight className="h-3 w-3" />
                      </Link>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* SECTION 6: SUBMIT */}
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50/50 p-4 text-xs text-[#081C2C]">
              <CheckCircle2 className="h-4 w-4 text-[#2563EB] shrink-0 mt-0.5" />
              <p className="leading-relaxed">
                <span className="font-bold text-[#081C2C]">Archive Submission: </span>
                Your question paper will be submitted to the MPC Questions repository. Maintainers will review the submission to keep the archive clean and accurate for all students.
              </p>
            </div>

            <TurnstileWidget
              action="upload"
              onSuccess={handleTurnstileSuccess}
              onExpire={handleTurnstileExpire}
            />

            {status === "error" && normalizedError && (
              <HumanErrorAlert
                error={normalizedError}
                onRetry={normalizedError.canRetry ? handleFinalSubmit : undefined}
                onDismiss={() => {
                  setNormalizedError(null);
                  setStatus("idle");
                }}
              />
            )}

            <div>
              <button
                type="submit"
                disabled={status === "submitting" || duplicateWarning.exists || !turnstileToken || settings.maintenanceMode}
                className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#081C2C] px-6 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-paper hover:bg-[#2563EB] transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <FileUp className="h-4 w-4" />
                <span>
                  {settings.maintenanceMode
                    ? "UPLOADS PAUSED (MAINTENANCE)"
                    : status === "submitting"
                    ? managedPages.some((p) => p.status !== "ready")
                      ? "PROCESSING & UPLOADING TO R2..."
                      : "SUBMITTING QUESTION PAPER..."
                    : "REVIEW & SUBMIT QUESTION PAPER"}
                </span>
              </button>
            </div>
          </div>
        </form>

        {/* 7. SUBMISSION PREVIEW MODAL */}
        <SubmissionPreviewModal
          open={showPreviewModal}
          onClose={() => setShowPreviewModal(false)}
          onConfirm={handleFinalSubmit}
          isSubmitting={status === "submitting"}
          submitProgressText={submitProgressText}
          pages={managedPages}
          onInspectPage={(idx) => setActiveInspectIndex(idx)}
          data={{
            courseName:
              (coursesQuery.data ?? []).find((c) => c.slug === course || c.id === course)?.name ||
              course.toUpperCase(),
            courseCode:
              (coursesQuery.data ?? []).find((c) => c.slug === course || c.id === course)?.shortName ||
              (coursesQuery.data ?? []).find((c) => c.slug === course || c.id === course)?.code ||
              course.toUpperCase(),
            semester: semester || "1",
            paperName: paperName.trim(),
            paperCode: paperCode.trim() || undefined,
            year,
            examType,
            title: title.trim(),
            uploadedByName: uploadedByName.trim(),
            note: note.trim() || undefined,
          }}
        />

        {/* 8. HIGH RESOLUTION IMAGE INSPECTOR MODAL */}
        <ImagePreviewModal
          open={activeInspectIndex !== null}
          onClose={() => setActiveInspectIndex(null)}
          images={managedPages.map((p) => ({
            url: p.previewUrl || "",
            title: p.originalName,
          }))}
          initialIndex={activeInspectIndex ?? 0}
        />
      </Container>
    </Page>
  );
}
