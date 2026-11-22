import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  FileImage,
  FileText,
  FileUp,
  GraduationCap,
  Hash,
  Home,
  Layers,
  Loader2,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  User,
  X,
} from "lucide-react";
import {
  LordiconAcademic,
  LordiconDetails,
  LordiconGuidelines,
  LordiconShield,
  LordiconSparkle,
  LordiconSuccess,
  LordiconTicket,
} from "@/components/UploadIcons";
import { AnimatePresence, motion } from "framer-motion";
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
import { UploadDropzone } from "@/components/UploadDropzone";
import { normalizeError, type NormalizedError } from "@/lib/errorHandler";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useQuery } from "@/hooks/useQuery";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import { generateUuid } from "@/lib/uuid";
import { fileSize, formatQuestionPaperTitle } from "@/lib/format";
import {
  checkDuplicateQuestionPaper,
  findSimilarPaper,
  getColleges,
  getCourses,
  getPapersForCourse,
  getSemesters,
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
const EXAM_TYPES = ["Regular", "Back", "Mid-Sem", "Practical"] as const;
type FormExamType = (typeof EXAM_TYPES)[number];

type Errors = Partial<
  Record<
    | "files"
    | "college"
    | "course"
    | "semester"
    | "paperName"
    | "paperCode"
    | "title"
    | "uploadedByName"
    | "year"
    | "examType"
    | "turnstile"
    | "duplicate",
    string
  >
>;

export default function Upload() {
  usePageMeta(
    "Upload a Question Paper",
    "Contribute previous-year question papers to the question bank archive for MPC Autonomous College."
  );
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { settings } = useSiteSettings();

  // Wizard Step State: 1 = Upload, 2 = Academic Details, 3 = Paper Details, 4 = Review & Submit
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4>(1);

  // 1. Session & Managed Pages
  const [paperSessionId, setPaperSessionId] = useState<string>(() => generateUuid());
  const [managedPages, setManagedPages] = useState<ManagedPageItem[]>([]);
  const promisesRef = useRef<Map<string, Promise<ManagedPageItem>>>(new Map());
  const [turnstileToken, setTurnstileToken] = useState("");

  // Eager upload handler: inspects format, converts to WebP, and uploads immediately to Cloudflare R2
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

  const handleClearAllPages = () => {
    managedPages.forEach((p) => {
      if (p.previewUrl) URL.revokeObjectURL(p.previewUrl);
    });
    promisesRef.current.clear();
    setManagedPages([]);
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

  // 2. Academic & Paper Details State
  const [collegeId, setCollegeId] = useState<string>(
    params.get("college") ?? params.get("collegeId") ?? ""
  );
  const [course, setCourse] = useState<string>(params.get("course") ?? "");
  const [semester, setSemester] = useState<string>(params.get("semester") ?? "");
  const [semesterId, setSemesterId] = useState<string>("");

  // Paper Details (Input field with debounced suggestions)
  const [paperName, setPaperName] = useState("");
  const [paperCode, setPaperCode] = useState("");
  const [confirmedPaper, setConfirmedPaper] = useState<PaperTag | null>(null);

  // Debounced search for suggestions while typing in the subject input field
  const [debouncedSubjectQuery, setDebouncedSubjectQuery] = useState("");
  const [isSubjectSuggestionsOpen, setIsSubjectSuggestionsOpen] = useState(false);
  const debounceSubjectTimerRef = useRef<NodeJS.Timeout | null>(null);
  const subjectInputContainerRef = useRef<HTMLDivElement>(null);

  // Meta & Contributor
  const [title, setTitle] = useState("");
  const [userEditedTitle, setUserEditedTitle] = useState(false);
  const [uploadedByName, setUploadedByName] = useState("");
  const [year, setYear] = useState<string>(params.get("year") ?? "2026");
  const [examType, setExamType] = useState<string>(params.get("exam") ?? "Regular");
  const [note, setNote] = useState("");

  // Duplicate Check
  const [duplicateWarning, setDuplicateWarning] = useState<{
    exists: boolean;
    existingId?: string;
    title?: string;
  }>({ exists: false });

  // Submission Status
  const [errors, setErrors] = useState<Errors>({});
  const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [normalizedError, setNormalizedError] = useState<NormalizedError | null>(null);
  const [createdPaperId, setCreatedPaperId] = useState("");
  const [uploadedTitle, setUploadedTitle] = useState("");
  const [uploadedStatus, setUploadedStatus] = useState<"approved" | "pending">("approved");
  const [activeInspectIndex, setActiveInspectIndex] = useState<number | null>(null);
  const [submitProgressText, setSubmitProgressText] = useState("");

  const handleTurnstileSuccess = useCallback((token: string) => {
    setTurnstileToken(token);
    setStatus((prev) => (prev === "error" ? "idle" : prev));
    setNormalizedError(null);
    setErrors((prev) => ({ ...prev, turnstile: undefined }));
  }, []);

  const handleTurnstileExpire = useCallback(() => {
    setTurnstileToken("");
    setNormalizedError(null);
  }, []);

  const abortControllerRef = useRef<AbortController | null>(null);

  const handleCancelUpload = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setStatus("idle");
    setSubmitProgressText("");
    setTurnstileToken("");
    setNormalizedError(
      normalizeError(new Error("Upload cancelled by user."), "upload")
    );
  }, []);

  // 1. Fetch Colleges
  const collegesQuery = useQuery(getColleges);

  // Auto-default college to MPC Autonomous College if none selected
  useEffect(() => {
    if (!collegeId && collegesQuery.data && collegesQuery.data.length > 0) {
      const paramVal = (params.get("college") || params.get("collegeId") || "").toLowerCase();
      if (paramVal) {
        const match = collegesQuery.data.find(
          (c) =>
            c.id.toLowerCase() === paramVal ||
            c.slug.toLowerCase() === paramVal ||
            c.code?.toLowerCase() === paramVal ||
            c.shortName?.toLowerCase() === paramVal
        );
        if (match) {
          setCollegeId(match.id);
          return;
        }
      }
      const mpcCol = collegesQuery.data.find(
        (c) => c.slug.includes("mpc") || c.name.toLowerCase().includes("mpc")
      );
      setCollegeId(mpcCol ? mpcCol.id : collegesQuery.data[0].id);
    }
  }, [collegesQuery.data, collegeId, params]);

  // 2. Fetch all courses for selected college
  const coursesQuery = useQuery(
    () => (collegeId ? getCourses({ collegeId, isActive: true }) : Promise.resolve([])),
    [collegeId]
  );

  // If a URL parameter for course was provided, match it
  useEffect(() => {
    if (!coursesQuery.data || coursesQuery.data.length === 0) return;
    const initialCourseParam = params.get("course");
    if (!initialCourseParam) return;

    const matchedCourse = coursesQuery.data.find(
      (c) =>
        c.slug?.toLowerCase() === initialCourseParam.toLowerCase() ||
        c.id?.toLowerCase() === initialCourseParam.toLowerCase() ||
        c.code?.toLowerCase() === initialCourseParam.toLowerCase()
    );

    if (matchedCourse) {
      const canonicalCourseVal = matchedCourse.slug || matchedCourse.id;
      if (course !== canonicalCourseVal) {
        setCourse(canonicalCourseVal);
      }
    }
  }, [coursesQuery.data, course, params]);

  // Derive selected course metadata (Degree Type, Stream, Max Semesters)
  const selectedCourseObj = useMemo(() => {
    if (!course || !coursesQuery.data) return null;
    return (
      coursesQuery.data.find(
        (c) =>
          c.slug?.toLowerCase() === course.toLowerCase() ||
          c.id?.toLowerCase() === course.toLowerCase() ||
          c.code?.toLowerCase() === course.toLowerCase()
      ) || null
    );
  }, [course, coursesQuery.data]);

  const selectedCollegeObj = useMemo(() => {
    if (!collegeId || !collegesQuery.data) return null;
    return collegesQuery.data.find((c) => c.id === collegeId) || null;
  }, [collegeId, collegesQuery.data]);

  // 3. Semesters Query: dynamically loaded for the selected course
  const semestersQuery = useQuery(
    () => (course ? getSemesters(course, collegeId) : Promise.resolve([])),
    [course, collegeId]
  );

  // 4. Fetch existing paper tags / subjects for this course
  const coursePapersQuery = useQuery(
    () => (course ? getPapersForCourse(course) : Promise.resolve([])),
    [course]
  );

  // Clamp semester if course changes (e.g. switching from BCA with 6 sems to MCA with 4 sems)
  useEffect(() => {
    if (selectedCourseObj && semester) {
      const maxSem = selectedCourseObj.durationSemesters || selectedCourseObj.semesters || 6;
      if (Number(semester) > maxSem) {
        setSemester("");
        setSemesterId("");
      }
    }
  }, [selectedCourseObj, semester]);

  // Auto-generate canonical Question Paper Title
  useEffect(() => {
    if (!course || !semester || !paperName.trim()) {
      if (!userEditedTitle) setTitle("");
      return;
    }
    if (userEditedTitle) return;

    const courseCode = selectedCourseObj?.code || selectedCourseObj?.name || course;
    const cleanPaper = paperName.trim();
    const cleanCode = paperCode.trim();

    const baseTitle = formatQuestionPaperTitle(courseCode, Number(semester) || 1, cleanPaper);
    const suffix = [cleanCode, year, examType].filter(Boolean).join(" · ");
    const generated = suffix ? `${baseTitle} (${suffix})` : baseTitle;
    setTitle(generated);
  }, [course, semester, paperName, paperCode, year, examType, selectedCourseObj, userEditedTitle]);

  // Check for duplicate question paper whenever course, paper, year, or examType changes
  useEffect(() => {
    const activePaperId = confirmedPaper?.id || paperName.trim();
    if (!course || !activePaperId || !year || !examType) {
      setDuplicateWarning({ exists: false });
      return;
    }
    let cancelled = false;
    checkDuplicateQuestionPaper(course, activePaperId, Number(year), examType).then((res) => {
      if (!cancelled) {
        setDuplicateWarning(res);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [course, confirmedPaper, paperName, year, examType]);

  // Close subject suggestions dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        subjectInputContainerRef.current &&
        !subjectInputContainerRef.current.contains(e.target as Node)
      ) {
        setIsSubjectSuggestionsOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Filter subject suggestions based on debounced typed query
  const filteredSubjectSuggestions = useMemo(() => {
    if (!debouncedSubjectQuery || !coursePapersQuery.data) return [];
    const q = debouncedSubjectQuery.toLowerCase();
    return coursePapersQuery.data
      .filter(
        (p) =>
          p.name.toLowerCase().includes(q) ||
          (p.code && p.code.toLowerCase().includes(q)) ||
          (p.shortTag && p.shortTag.toLowerCase().includes(q))
      )
      .slice(0, 8); // Top 8 relevant suggestions
  }, [debouncedSubjectQuery, coursePapersQuery.data]);

  // Handle typing in the Subject / Paper Name input field with debounce
  const handlePaperNameInputChange = (val: string) => {
    setPaperName(val);
    setConfirmedPaper(null);
    if (errors.paperName) setErrors((prev) => ({ ...prev, paperName: undefined }));

    // Reset debounce timer
    if (debounceSubjectTimerRef.current) {
      clearTimeout(debounceSubjectTimerRef.current);
    }

    // Debounce: Wait 250ms after user pauses typing before searching and showing suggestions
    debounceSubjectTimerRef.current = setTimeout(() => {
      const trimmed = val.trim();
      setDebouncedSubjectQuery(trimmed);
      setIsSubjectSuggestionsOpen(trimmed.length >= 1);
    }, 250);
  };

  const handleSelectSubjectSuggestion = (p: PaperTag) => {
    setPaperName(p.name);
    if (p.code) setPaperCode(p.code);
    setConfirmedPaper(p);
    setIsSubjectSuggestionsOpen(false);
  };

  // Cascading Dropdown Options
  const collegeOptions: DropdownOption[] = useMemo(() => [
    { value: "", label: "Select college..." },
    ...(collegesQuery.data ?? []).map((c) => ({
      value: c.id,
      label: c.name,
      badge: c.shortName || c.code || "COLLEGE",
    })),
  ], [collegesQuery.data]);

  const courseOptions: DropdownOption[] = useMemo(() => {
    if (!collegeId) {
      return [{ value: "", label: "Select college first..." }];
    }
    const courses = coursesQuery.data ?? [];
    if (courses.length === 0 && !coursesQuery.loading) {
      return [{ value: "", label: "No courses found for this college" }];
    }
    return [
      { value: "", label: "Search or select course programme..." },
      ...courses.map((c) => ({
        value: c.slug || c.id,
        label: c.code && c.code !== c.name ? `${c.code}: ${c.name}` : c.name,
        sublabel: c.courseType?.name ? `${c.courseType.name} · ${c.subjectType?.name || c.mode || ""}` : undefined,
        badge: `${c.semesters || c.durationSemesters || 6} Sem`,
      })),
    ];
  }, [collegeId, coursesQuery.data, coursesQuery.loading]);

  const semesterOptions: DropdownOption[] = useMemo(() => {
    if (!course) {
      return [{ value: "", label: "Select course first..." }];
    }
    const maxSem = selectedCourseObj?.durationSemesters || selectedCourseObj?.semesters || 6;
    const semesters = semestersQuery.data ?? [];

    if (semesters.length > 0) {
      return [
        { value: "", label: "Select semester..." },
        ...semesters.map((s) => ({
          value: String(s.semesterNumber),
          label: s.name || `Semester ${s.semesterNumber}`,
          badge: `Sem ${s.semesterNumber}`,
        })),
      ];
    }

    return [
      { value: "", label: "Select semester..." },
      ...Array.from({ length: maxSem }, (_, i) => ({
        value: String(i + 1),
        label: `Semester ${i + 1}`,
        badge: `Sem ${i + 1}`,
      })),
    ];
  }, [course, selectedCourseObj, semestersQuery.data]);

  const yearOptions: DropdownOption[] = useMemo(() => [
    { value: "", label: "Select examination year..." },
    ...YEARS.map((y) => ({
      value: String(y),
      label: `${y} Examination`,
      badge: String(y),
    })),
  ], []);

  // Handlers
  const handleCollegeChange = (newColId: string) => {
    setCollegeId(newColId);
    setCourse("");
    setSemester("");
    setSemesterId("");
    setPaperName("");
    setPaperCode("");
    setConfirmedPaper(null);
    setTitle("");
    setUserEditedTitle(false);
    setErrors({});
  };

  const handleCourseChange = (newCourse: string) => {
    setCourse(newCourse);
    setSemester("");
    setSemesterId("");
    setPaperName("");
    setPaperCode("");
    setConfirmedPaper(null);
    setTitle("");
    setUserEditedTitle(false);
    if (errors.course) setErrors((prev) => ({ ...prev, course: undefined }));
  };

  // Step 1 readiness indicators
  const isStep1UploadingOrConverting = managedPages.some(
    (p) => p.status === "inspecting" || p.status === "converting" || p.status === "uploading"
  );
  const hasStep1Errors = managedPages.some((p) => p.status === "error");
  const isStep1Verified = Boolean(turnstileToken);
  const isStep1AllPagesReady =
    managedPages.length > 0 &&
    managedPages.every((p) => p.status === "ready" && Boolean(p.storageKey));

  const canContinueStep1 =
    managedPages.length > 0 &&
    isStep1AllPagesReady &&
    !hasStep1Errors &&
    !isStep1UploadingOrConverting;

  // Step Validations
  const validateStep1 = () => {
    if (managedPages.length === 0) {
      setErrors((prev) => ({ ...prev, files: "Please upload at least one page image." }));
      return false;
    } else if (isStep1UploadingOrConverting) {
      setErrors((prev) => ({ ...prev, files: "Please wait until all pages finish converting and uploading." }));
      return false;
    } else if (!isStep1AllPagesReady) {
      setErrors((prev) => ({ ...prev, files: "Some pages encountered processing errors. Please retry or remove them." }));
      return false;
    }
    return true;
  };

  const validateStep2 = () => {
    const e: Errors = {};
    if (!collegeId) e.college = "College is required.";
    if (!course) e.course = "Course programme is required.";
    if (!semester) e.semester = "Semester is required.";

    setErrors((prev) => ({
      ...prev,
      college: e.college,
      course: e.course,
      semester: e.semester,
    }));
    return Object.keys(e).length === 0;
  };

  const validateStep3 = () => {
    const e: Errors = {};
    const trimmedPaperName = paperName.trim();
    if (!trimmedPaperName) {
      e.paperName = "Subject / paper name is required.";
    } else if (trimmedPaperName.length < 2) {
      e.paperName = "At least 2 characters required.";
    } else if (trimmedPaperName.length > 150) {
      e.paperName = "Max 150 characters allowed.";
    }

    if (!year) e.year = "Year is required.";
    if (!examType) e.examType = "Exam type is required.";

    setErrors((prev) => ({
      ...prev,
      paperName: e.paperName,
      year: e.year,
      examType: e.examType,
    }));
    return Object.keys(e).length === 0;
  };

  // Step Transitions
  const handleContinueStep1 = () => {
    if (!canContinueStep1) return;
    if (validateStep1()) {
      setCurrentStep(2);
    }
  };

  const handleContinueStep2 = () => {
    if (validateStep2()) {
      setCurrentStep(3);
    }
  };

  const handleContinueStep3 = () => {
    if (validateStep3()) {
      setCurrentStep(4);
    }
  };

  const handleGoToStep = (targetStep: 1 | 2 | 3 | 4) => {
    if (targetStep === currentStep) return;
    if (targetStep < currentStep) {
      setCurrentStep(targetStep);
      return;
    }
    if (currentStep === 1 && (!canContinueStep1 || !validateStep1())) return;
    if (currentStep === 2 && !validateStep2()) return;
    if (currentStep === 3 && !validateStep3()) return;
    setCurrentStep(targetStep);
  };

  // Final Submit Handler
  const handleFinalSubmit = async () => {
    if (!validateStep1() || !validateStep2() || !validateStep3()) {
      return;
    }

    if (duplicateWarning.exists) return;

    if (!turnstileToken) {
      setNormalizedError(
        normalizeError(
          new Error("Please complete the human security check before submitting."),
          "upload"
        )
      );
      setStatus("error");
      return;
    }

    setStatus("submitting");
    setSubmitProgressText("Verifying security check...");

    abortControllerRef.current = new AbortController();
    const signal = abortControllerRef.current.signal;

    const verifyRes = await verifyTurnstileToken(turnstileToken, "upload", signal);
    if (!verifyRes.success) {
      if (signal.aborted) return;
      setNormalizedError(
        normalizeError(
          new Error(
            verifyRes.error ||
              "Security verification failed. Please complete the verification check again."
          ),
          "upload"
        )
      );
      setStatus("error");
      setTurnstileToken("");
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    setSubmitProgressText("Archiving question paper to repository...");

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
        collegeId: collegeId || undefined,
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
        signal,
      });

      setCreatedPaperId(res.id);
      setUploadedTitle(res.title);
      setUploadedStatus(res.status || "approved");
      setStatus("success");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err: any) {
      if (signal.aborted) return;
      const normalized = normalizeError(err, "upload");
      setNormalizedError(normalized);
      setStatus("error");
      setTurnstileToken("");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } finally {
      abortControllerRef.current = null;
    }
  };

  // Progress bar steps definition with enhanced titles & subtitles
  const wizardSteps = [
    { number: 1, title: "Upload Pages", subtitle: "Scans & Photos", shortTitle: "Pages" },
    { number: 2, title: "Classification", subtitle: "Course & Stream", shortTitle: "Academic" },
    { number: 3, title: "Paper Details", subtitle: "Subject & Year", shortTitle: "Details" },
    { number: 4, title: "Review & Archive", subtitle: "Verify Ticket", shortTitle: "Review" },
  ];

  // Success view: Direct live publication OR Pending moderation view
  if (status === "success") {
    const isLive = uploadedStatus === "approved";

    return (
      <Page>
        <Container className="max-w-xl py-12 sm:py-16 text-center">
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-6 sm:p-8 shadow-paper">
            {isLive ? (
              <>
                <div className="mx-auto mb-4 flex items-center justify-center">
                  <LordiconSuccess className="h-16 w-16" />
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
              <div
                className={cn(
                  "mt-4 rounded-xl border p-3 font-mono text-xs font-semibold",
                  isLive
                    ? "border-emerald-200 bg-emerald-50/40 text-emerald-900"
                    : "border-slate-200 bg-slate-50 text-slate-800"
                )}
              >
                {uploadedTitle}
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              {createdPaperId && (
                <Link
                  to={`/questions/${createdPaperId}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-4 py-2.5 text-xs font-semibold text-[#081C2C] shadow-2xs hover:bg-[#F7F7F4] transition-colors"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>View in Question Bank</span>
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
                  setCurrentStep(1);
                  handleClearAllPages();
                  setPaperSessionId(generateUuid());
                  setTurnstileToken("");
                  setCourse("");
                  setSemester("");
                  setSemesterId("");
                  setPaperName("");
                  setPaperCode("");
                  setConfirmedPaper(null);
                  setTitle("");
                  setUserEditedTitle(false);
                  setUploadedByName("");
                  setYear("2026");
                  setExamType("Regular");
                  setNote("");
                  setCreatedPaperId("");
                  setErrors({});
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
      <section className="border-b border-[#D9DEE5] bg-[#F7F7F4] py-6 sm:py-10 bg-archive-grid">
        <Container className="max-w-7xl">
          {/* Breadcrumb Navigation & Back to Home */}
          <div className="flex items-center justify-between gap-3 sm:gap-4 mb-4 sm:mb-6">
            <nav className="flex items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs font-mono font-semibold text-[#667085] overflow-x-auto no-scrollbar" aria-label="Breadcrumb">
              <Link to="/" className="inline-flex items-center gap-1 hover:text-[#2563EB] transition-colors shrink-0">
                <Home className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                <span>HOME</span>
              </Link>
              <span>/</span>
              <span className="text-[#081C2C] font-bold shrink-0">UPLOAD QUESTION PAPER</span>
            </nav>

            <button
              type="button"
              onClick={() => {
                if (window.history.state && typeof window.history.state.idx === "number" && window.history.state.idx > 0) {
                  navigate(-1);
                } else {
                  navigate("/");
                }
              }}
              className="group inline-flex items-center gap-1 sm:gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-2.5 py-1 sm:px-3 sm:py-1.5 font-mono text-[11px] sm:text-xs font-bold text-[#081C2C] shadow-2xs hover:bg-[#F1F3F5] hover:text-[#2563EB] transition-all cursor-pointer min-h-[34px] sm:min-h-0 shrink-0"
              title="Go back"
            >
              <ArrowLeft className="h-3 w-3 sm:h-3.5 sm:w-3.5 transition-transform group-hover:-translate-x-0.5" />
              <span>BACK</span>
            </button>
          </div>

          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-1.5 sm:gap-2 rounded-xl border border-[#D9DEE5] bg-white px-2.5 py-0.5 sm:px-3 sm:py-1 font-mono text-[11px] sm:text-xs font-bold text-[#081C2C] shadow-2xs mb-2.5 sm:mb-3">
              <BrandLogo variant="symbol" className="h-3.5 w-3.5 sm:h-4 sm:w-4 object-contain" />
              <span>QUESTION ARCHIVE</span>
              <span className="text-[#CBD5E1]">|</span>
              <span className="text-[#667085]">COMMUNITY UPLOAD</span>
            </div>

            <h1 className="text-2xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#081C2C] leading-tight">
              Upload a Question Paper
            </h1>
            <p className="mt-1.5 sm:mt-2 text-xs text-[#4B5563] sm:text-base leading-relaxed">
              Upload clear previous-year question papers for MPC Autonomous College. Four guided steps to archive your paper accurately.
            </p>
          </div>
        </Container>
      </section>

      <Container className="max-w-4xl py-5 sm:py-10 pb-24 sm:pb-16">
        {settings.maintenanceMode && (
          <div className="mb-5 rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950 flex items-start gap-3 shadow-xs">
            <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
            <div className="space-y-1">
              <h3 className="font-bold uppercase tracking-wider text-amber-950 font-mono text-xs">
                Uploads Paused During Scheduled Maintenance
              </h3>
              <p className="text-amber-900 leading-relaxed text-xs">
                {settings.maintenanceMessage}
              </p>
            </div>
          </div>
        )}

        {normalizedError && (
          <div className="mb-5">
            <HumanErrorAlert error={normalizedError} />
          </div>
        )}

        {/* LOCKED WIZARD SHELL (STRICT ZERO-LAYOUT-SHIFT APP FRAME) */}
        <div className="w-full rounded-2xl sm:rounded-3xl border border-[#D9DEE5] bg-white shadow-paper flex flex-col relative">
          {/* 1. PROGRESS STEPPER HEADER */}
          <header className="border-b border-[#D9DEE5] bg-[#F7F7F4] p-4 sm:p-6 shrink-0 relative rounded-t-2xl sm:rounded-t-3xl">
            <div className="flex items-center justify-between gap-3 sm:gap-4 mb-4 sm:mb-5">
              <div className="inline-flex items-center gap-2 font-mono text-[11px] sm:text-xs font-bold text-[#081C2C]">
                <span className="relative flex h-2.5 w-2.5">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-[#2563EB]" />
                </span>
                <span>MPC QUESTIONS ARCHIVE</span>
                <span className="text-[#CBD5E1]">|</span>
                <span className="text-[#667085] hidden xs:inline">INGESTION PIPELINE</span>
              </div>
              <div className="inline-flex items-center gap-1.5 font-mono text-[11px] sm:text-xs font-bold text-[#2563EB] bg-blue-50 border border-blue-200/90 px-3 py-1 rounded-full shadow-2xs">
                <span>STAGE {currentStep} OF 4</span>
              </div>
            </div>

            {/* Desktop & Tablet Stepper */}
            <nav aria-label="Upload progress" className="hidden sm:block relative">
              {/* Connecting Track between Column Centers (12.5% to 87.5%) */}
              <div className="absolute top-[20px] left-[12.5%] right-[12.5%] h-1 bg-[#E2E8F0] rounded-full z-0">
                <div
                  className="h-full bg-gradient-to-r from-blue-600 via-[#2563EB] to-indigo-600 transition-all duration-300 rounded-full shadow-xs"
                  style={{
                    width:
                      currentStep === 1
                        ? "0%"
                        : currentStep === 2
                        ? "33.33%"
                        : currentStep === 3
                        ? "66.66%"
                        : "100%",
                  }}
                />
              </div>

              {/* 4 Evenly Balanced Columns */}
              <ol className="relative z-10 grid grid-cols-4">
                {wizardSteps.map((s) => {
                  const isCurrent = currentStep === s.number;
                  const isCompleted = currentStep > s.number;
                  const canClick = s.number < currentStep;

                  return (
                    <li key={s.number} className="flex flex-col items-center">
                      <button
                        type="button"
                        disabled={!canClick}
                        onClick={() => handleGoToStep(s.number as 1 | 2 | 3 | 4)}
                        className={cn(
                          "group flex flex-col items-center gap-2 transition-all text-center w-full max-w-[170px]",
                          canClick ? "cursor-pointer" : "cursor-default"
                        )}
                      >
                        {/* Stepper Node Circle */}
                        <div
                          className={cn(
                            "grid h-10 w-10 place-items-center rounded-2xl font-mono text-xs font-bold transition-all duration-200 border-2",
                            isCompleted
                              ? "bg-[#081C2C] text-white border-[#081C2C] shadow-sm group-hover:scale-105"
                              : isCurrent
                              ? "bg-[#2563EB] text-white border-blue-600 ring-4 ring-blue-500/20 shadow-paper scale-110"
                              : "bg-white text-[#667085] border-[#D9DEE5]"
                          )}
                        >
                          {isCompleted ? (
                            <Check className="h-4.5 w-4.5 stroke-[2.5] text-emerald-400" />
                          ) : (
                            <span>{s.number}</span>
                          )}
                        </div>

                        {/* Node Label & Subtitle */}
                        <div className="flex flex-col items-center">
                          <span
                            className={cn(
                              "font-sans text-xs font-bold tracking-tight transition-colors whitespace-nowrap",
                              isCurrent
                                ? "text-[#081C2C] font-extrabold"
                                : isCompleted
                                ? "text-[#081C2C]"
                                : "text-[#94A3B8]"
                            )}
                          >
                            {s.title}
                          </span>
                          <span
                            className={cn(
                              "font-mono text-[10px] uppercase tracking-wider",
                              isCurrent
                                ? "text-[#2563EB] font-bold"
                                : isCompleted
                                ? "text-emerald-700 font-semibold"
                                : "text-[#94A3B8]"
                            )}
                          >
                            {isCompleted ? "Completed" : s.subtitle}
                          </span>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </nav>

            {/* Mobile-Optimized Stepper Bar (< 640px) */}
            <div className="sm:hidden space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-[#081C2C]">
                  {wizardSteps[currentStep - 1].title}
                </span>
                <span className="font-mono text-[11px] font-bold text-[#2563EB]">
                  {wizardSteps[currentStep - 1].subtitle}
                </span>
              </div>
              <div className="grid grid-cols-4 gap-1.5">
                {wizardSteps.map((s) => {
                  const isCurrent = currentStep === s.number;
                  const isCompleted = currentStep > s.number;

                  return (
                    <div
                      key={s.number}
                      className={cn(
                        "h-1.5 rounded-full transition-all duration-300",
                        isCurrent
                          ? "bg-[#2563EB] shadow-xs"
                          : isCompleted
                          ? "bg-[#081C2C]"
                          : "bg-slate-200"
                      )}
                    />
                  );
                })}
              </div>
            </div>
          </header>

          {/* 2. RESPONSIVE WORKSPACE VIEWPORT */}
          <main className="min-h-[440px] px-4 py-5 sm:px-8 sm:py-6 relative bg-white">
            <AnimatePresence mode="wait">
              
              {/* SEGMENT 1: UPLOAD QUESTION PAPER PAGES */}
              {currentStep === 1 && (
                <motion.div
                  key="step-1"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.15, ease: "easeOut" }}
                  className="space-y-4"
                >
                  <div className="flex items-center justify-between border-b border-[#D9DEE5] pb-3 mb-2">
                    <div>
                      <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#2563EB]">
                        SEGMENT 1 OF 4
                      </span>
                      <h2 className="text-base sm:text-lg font-extrabold text-[#081C2C] tracking-tight">
                        Attach Question Paper Pages
                      </h2>
                    </div>
                    <span className="font-mono text-xs text-[#2563EB] font-bold bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-lg">
                      {managedPages.length} {managedPages.length === 1 ? "Page" : "Pages"}
                    </span>
                  </div>

                  <UploadDropzone
                    pages={managedPages}
                    onAddFiles={handleAddFiles}
                    onRemovePage={handleRemovePage}
                    onMovePage={handleMovePage}
                    onRetryPage={handleRetryPage}
                    onPreviewPage={(idx) => setActiveInspectIndex(idx)}
                    onClearAll={handleClearAllPages}
                    error={errors.files}
                    isProcessing={isStep1UploadingOrConverting}
                  />

                  {/* Quality Guidelines */}
                  <div className="rounded-2xl border border-[#D9DEE5] bg-[#F7F7F4] p-4 text-xs">
                    <div className="font-mono text-[11px] font-bold text-[#081C2C] uppercase tracking-wider flex items-center gap-2 mb-2.5">
                      <LordiconGuidelines className="h-5 w-5" />
                      <span>Quality &amp; Capture Guidelines</span>
                    </div>
                    <ul className="grid grid-cols-1 sm:grid-cols-3 gap-2 text-[11px] text-[#4B5563] leading-relaxed">
                      <li className="flex items-start gap-2">
                        <span className="shrink-0 flex h-4 w-4 items-center justify-center rounded-full bg-blue-100 font-mono text-[9px] font-bold text-blue-700">1</span>
                        <span>Capture pages in natural lighting with flat, clear printed text.</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="shrink-0 flex h-4 w-4 items-center justify-center rounded-full bg-blue-100 font-mono text-[9px] font-bold text-blue-700">2</span>
                        <span>Ensure questions, marks, and formulas are fully legible.</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <span className="shrink-0 flex h-4 w-4 items-center justify-center rounded-full bg-blue-100 font-mono text-[9px] font-bold text-blue-700">3</span>
                        <span>Multi-page papers can be reordered using arrow handles.</span>
                      </li>
                    </ul>
                  </div>
                </motion.div>
              )}

              {/* SEGMENT 2: ACADEMIC CLASSIFICATION */}
              {currentStep === 2 && (
                <motion.div
                  key="step-2"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.15, ease: "easeOut" }}
                  className="space-y-4"
                >
                  <div className="flex items-center justify-between border-b border-[#D9DEE5] pb-3 mb-2">
                    <div className="flex items-center gap-2.5">
                      <LordiconAcademic className="h-7 w-7 shrink-0 hidden sm:block" />
                      <div>
                        <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#2563EB]">
                          SEGMENT 2 OF 4
                        </span>
                        <h2 className="text-base sm:text-lg font-extrabold text-[#081C2C] tracking-tight">
                          Academic Classification
                        </h2>
                      </div>
                    </div>
                    <span className="font-mono text-xs text-[#2563EB] font-bold bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-lg">
                      Auto-Linked Scheme
                    </span>
                  </div>

                  <div className="space-y-4">
                    {/* College */}
                    <div>
                      <label className="block text-xs font-mono font-bold uppercase tracking-wider text-[#081C2C] mb-1.5">
                        College / Institution *
                      </label>
                      <SelectDropdown
                        label="College"
                        placeholder="Select college..."
                        value={collegeId}
                        options={collegeOptions}
                        onChange={handleCollegeChange}
                        icon={<Building2 className="h-4 w-4 text-[#667085]" />}
                      />
                      {errors.college && (
                        <span className="mt-1 text-xs font-semibold text-red-600 font-mono block">
                          {errors.college}
                        </span>
                      )}
                    </div>

                    {/* Course / Programme Searchable Dropdown */}
                    <div>
                      <label className="block text-xs font-mono font-bold uppercase tracking-wider text-[#081C2C] mb-1.5">
                        Course / Programme *
                      </label>
                      <SelectDropdown
                        label="Course / Programme"
                        placeholder="Search or select course (e.g. MCA, BCA, Physics, Zoology)..."
                        value={course}
                        options={courseOptions}
                        onChange={handleCourseChange}
                        searchable={true}
                        clearable={true}
                        icon={<GraduationCap className="h-4 w-4 text-[#667085]" />}
                      />
                      {errors.course && (
                        <span className="mt-1 text-xs font-semibold text-red-600 font-mono block">
                          {errors.course}
                        </span>
                      )}

                      {/* Auto-associated Degree Type, Stream, & Duration Badges */}
                      {selectedCourseObj && (
                        <div className="mt-2.5 flex flex-wrap items-center gap-2 font-mono text-xs">
                          {selectedCourseObj.courseType?.name && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-blue-50 border border-blue-200 px-2.5 py-1 text-blue-700 font-bold">
                              <GraduationCap className="h-3.5 w-3.5 text-blue-600" />
                              <span>Degree: {selectedCourseObj.courseType.name}</span>
                            </span>
                          )}
                          {selectedCourseObj.subjectType?.name && (
                            <span className="inline-flex items-center gap-1 rounded-md bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-emerald-700 font-bold">
                              <Layers className="h-3.5 w-3.5 text-emerald-600" />
                              <span>Stream: {selectedCourseObj.subjectType.name}</span>
                            </span>
                          )}
                          <span className="inline-flex items-center gap-1 rounded-md bg-slate-100 border border-slate-200 px-2.5 py-1 text-slate-700 font-bold">
                            <span>{selectedCourseObj.durationSemesters || selectedCourseObj.semesters || 6} Semesters</span>
                          </span>
                        </div>
                      )}
                    </div>

                    {/* Semester Selection (Dynamically Capped) */}
                    <div>
                      <label className="block text-xs font-mono font-bold uppercase tracking-wider text-[#081C2C] mb-1.5">
                        Semester *
                      </label>
                      <SelectDropdown
                        label="Semester"
                        placeholder={course ? "Select semester..." : "Select course first..."}
                        value={semester}
                        options={semesterOptions}
                        onChange={(val) => {
                          setSemester(val);
                          if (errors.semester) setErrors((prev) => ({ ...prev, semester: undefined }));
                        }}
                        disabled={!course}
                        icon={<Layers className="h-4 w-4 text-[#667085]" />}
                      />
                      {errors.semester && (
                        <span className="mt-1 text-xs font-semibold text-red-600 font-mono block">
                          {errors.semester}
                        </span>
                      )}
                    </div>
                  </div>
                </motion.div>
              )}

              {/* SEGMENT 3: PAPER & EXAM DETAILS */}
              {currentStep === 3 && (
                <motion.div
                  key="step-3"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.15, ease: "easeOut" }}
                  className="space-y-4"
                >
                  <div className="flex items-center justify-between border-b border-[#D9DEE5] pb-3 mb-2">
                    <div className="flex items-center gap-2.5">
                      <LordiconDetails className="h-7 w-7 shrink-0 hidden sm:block" />
                      <div>
                        <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#2563EB]">
                          SEGMENT 3 OF 4
                        </span>
                        <h2 className="text-base sm:text-lg font-extrabold text-[#081C2C] tracking-tight">
                          Paper &amp; Examination Details
                        </h2>
                      </div>
                    </div>
                    <span className="font-mono text-xs text-[#2563EB] font-bold bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-lg">
                      Paper Metadata
                    </span>
                  </div>

                  <div className="space-y-4">
                    {/* Subject / Paper Name: Real Input field with debounced suggestions */}
                    <div ref={subjectInputContainerRef} className="relative">
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="font-mono text-xs font-bold uppercase tracking-wider text-[#081C2C] flex items-center gap-1.5">
                          <BookOpen className="h-3.5 w-3.5 text-[#2563EB]" />
                          <span>Subject / Paper Name *</span>
                        </label>
                        <span className="text-[10px] text-[#667085] font-sans">
                          Type name; suggestions appear automatically
                        </span>
                      </div>

                      <div className="relative">
                        <input
                          type="text"
                          value={paperName}
                          onChange={(e) => handlePaperNameInputChange(e.target.value)}
                          onFocus={() => {
                            if (debouncedSubjectQuery.trim() && filteredSubjectSuggestions.length > 0) {
                              setIsSubjectSuggestionsOpen(true);
                            }
                          }}
                          placeholder="e.g. Design and Analysis of Algorithms, Computer Networks..."
                          className={cn(
                            "w-full rounded-lg border bg-white px-3.5 py-2.5 text-sm font-semibold text-[#081C2C] placeholder:text-[#98A2B3] focus:border-[#2563EB] focus:ring-2 focus:ring-blue-500/15 transition-all outline-none",
                            errors.paperName ? "border-red-300 bg-red-50/20" : "border-[#D9DEE5]"
                          )}
                        />
                        {paperName && (
                          <button
                            type="button"
                            onClick={() => {
                              setPaperName("");
                              setPaperCode("");
                              setConfirmedPaper(null);
                              setIsSubjectSuggestionsOpen(false);
                            }}
                            className="absolute right-3 top-1/2 -translate-y-1/2 text-[#98A2B3] hover:text-[#081C2C] p-0.5 rounded cursor-pointer"
                            title="Clear input"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        )}
                      </div>

                      {errors.paperName && (
                        <span className="mt-1 text-xs font-semibold text-red-600 font-mono block">
                          {errors.paperName}
                        </span>
                      )}

                      {/* Debounced Suggestion Dropdown Popup */}
                      {isSubjectSuggestionsOpen && filteredSubjectSuggestions.length > 0 && (
                        <div className="absolute left-0 right-0 top-full mt-1.5 z-50 rounded-xl border border-[#D9DEE5] bg-white shadow-popover overflow-hidden animate-fadeIn">
                          <div className="bg-[#F7F7F4] px-3 py-1.5 border-b border-[#D9DEE5] flex items-center justify-between text-[10px] font-mono font-bold text-[#667085]">
                            <span>MATCHING SUBJECTS FOR {selectedCourseObj?.name || course}</span>
                            <span>{filteredSubjectSuggestions.length} found</span>
                          </div>
                          <ul className="max-h-52 overflow-y-auto divide-y divide-slate-100">
                            {filteredSubjectSuggestions.map((item) => (
                              <li key={item.id}>
                                <button
                                  type="button"
                                  onClick={() => handleSelectSubjectSuggestion(item)}
                                  className="w-full text-left px-3.5 py-2.5 hover:bg-blue-50 flex items-center justify-between gap-2 transition-colors cursor-pointer group"
                                >
                                  <div className="min-w-0">
                                    <div className="text-xs font-bold text-[#081C2C] group-hover:text-[#2563EB] truncate">
                                      {item.name}
                                    </div>
                                    {item.shortTag && (
                                      <span className="text-[10px] font-mono text-[#667085]">
                                        #{item.shortTag}
                                      </span>
                                    )}
                                  </div>
                                  {item.code && (
                                    <span className="shrink-0 rounded bg-blue-50 border border-blue-200 px-2 py-0.5 font-mono text-[10px] font-bold text-blue-700">
                                      {item.code}
                                    </span>
                                  )}
                                </button>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>

                    {/* Paper Code (Optional) */}
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <label className="font-mono text-xs font-bold uppercase tracking-wider text-[#081C2C] flex items-center gap-1.5">
                          <Hash className="h-3.5 w-3.5 text-[#2563EB]" />
                          <span>Paper Code (Optional)</span>
                        </label>
                        <span className="text-[10px] text-[#667085] font-sans">
                          Auto-filled or manual (e.g. MCA-302, CS-401)
                        </span>
                      </div>
                      <input
                        type="text"
                        value={paperCode}
                        onChange={(e) => setPaperCode(e.target.value)}
                        placeholder="e.g. MCA-302, CS-401, CORE-XI"
                        className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm font-semibold text-[#081C2C] placeholder:text-[#98A2B3] focus:border-[#2563EB] focus:ring-2 focus:ring-blue-500/15 transition-all outline-none"
                      />
                    </div>

                    {/* Exam Year & Exam Type Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div>
                        <label className="block text-xs font-mono font-bold uppercase tracking-wider text-[#081C2C] mb-1.5">
                          Examination Year *
                        </label>
                        <SelectDropdown
                          label="Year"
                          placeholder="Select year..."
                          value={year}
                          options={yearOptions}
                          onChange={(val) => {
                            setYear(val);
                            if (errors.year) setErrors((prev) => ({ ...prev, year: undefined }));
                          }}
                          icon={<Calendar className="h-4 w-4 text-[#667085]" />}
                        />
                        {errors.year && (
                          <span className="mt-1 text-xs font-semibold text-red-600 font-mono block">
                            {errors.year}
                          </span>
                        )}
                      </div>

                      <div>
                        <label className="block text-xs font-mono font-bold uppercase tracking-wider text-[#081C2C] mb-1.5">
                          Examination Type *
                        </label>
                        <div className="grid grid-cols-2 gap-1.5">
                          {EXAM_TYPES.map((et) => {
                            const isSelected = examType === et;
                            return (
                              <button
                                key={et}
                                type="button"
                                onClick={() => {
                                  setExamType(et);
                                  if (errors.examType) setErrors((prev) => ({ ...prev, examType: undefined }));
                                }}
                                className={cn(
                                  "rounded-lg border px-2.5 py-2 font-mono text-xs font-bold transition-all cursor-pointer flex items-center justify-center gap-1 text-center min-h-[38px]",
                                  isSelected
                                    ? "border-[#2563EB] bg-[#2563EB] text-white shadow-2xs"
                                    : "border-[#D9DEE5] bg-white text-[#081C2C] hover:border-[#CBD5E1] hover:bg-[#F7F7F4]"
                                )}
                              >
                                {isSelected && <Check className="h-3 w-3" />}
                                <span>{et}</span>
                              </button>
                            );
                          })}
                        </div>
                        {errors.examType && (
                          <span className="mt-1 text-xs font-semibold text-red-600 font-mono block">
                            {errors.examType}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Contributor Name (Optional) */}
                    <div>
                      <label className="font-mono text-xs font-bold uppercase tracking-wider text-[#081C2C] flex items-center justify-between mb-1.5">
                        <span className="flex items-center gap-1.5">
                          <User className="h-3.5 w-3.5 text-[#2563EB]" />
                          <span>Contributor Name (Optional)</span>
                        </span>
                        <span className="text-[10px] text-[#667085] font-sans">
                          Recognized in public paper archive
                        </span>
                      </label>
                      <input
                        type="text"
                        value={uploadedByName}
                        onChange={(e) => setUploadedByName(e.target.value)}
                        placeholder="e.g. Rahul Sahu, MCA 2026 Batch"
                        className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm font-semibold text-[#081C2C] placeholder:text-[#98A2B3] focus:border-[#2563EB] focus:ring-2 focus:ring-blue-500/15 transition-all outline-none"
                      />
                    </div>

                    {/* Note / Remarks (Optional) */}
                    <div>
                      <label className="font-mono text-xs font-bold uppercase tracking-wider text-[#081C2C] flex items-center gap-1.5 mb-1.5">
                        <FileText className="h-3.5 w-3.5 text-[#2563EB]" />
                        <span>Notes / Paper Remarks (Optional)</span>
                      </label>
                      <textarea
                        rows={2}
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="e.g. Complete question paper with Section A, B, and C."
                        className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm text-[#081C2C] placeholder:text-[#98A2B3] focus:border-[#2563EB] focus:ring-2 focus:ring-blue-500/15 transition-all outline-none resize-none"
                      />
                    </div>
                  </div>
                </motion.div>
              )}

              {/* SEGMENT 4: REVIEW & ARCHIVE (ALL INPUT INFORMATION DISPLAYED) */}
              {currentStep === 4 && (
                <motion.div
                  key="step-4"
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -6 }}
                  transition={{ duration: 0.15, ease: "easeOut" }}
                  className="space-y-4"
                >
                  <div className="flex items-center justify-between border-b border-[#D9DEE5] pb-3 mb-2">
                    <div className="flex items-center gap-2.5">
                      <LordiconTicket className="h-7 w-7 shrink-0 hidden sm:block" />
                      <div>
                        <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#2563EB]">
                          SEGMENT 4 OF 4
                        </span>
                        <h2 className="text-base sm:text-lg font-extrabold text-[#081C2C] tracking-tight">
                          Archive Verification Ticket
                        </h2>
                      </div>
                    </div>
                    <span className="font-mono text-[11px] text-[#667085] bg-[#F7F7F4] border border-[#D9DEE5] px-2 py-0.5 rounded font-bold">
                      SESSION {paperSessionId.slice(0, 6)}
                    </span>
                  </div>

                  {/* Comprehensive Input Information Review Grid */}
                  <div className="rounded-2xl border border-[#D9DEE5] bg-[#F7F7F4] p-4 sm:p-5 space-y-4">
                    
                    {/* Repository Title Banner */}
                    <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3.5">
                      <div className="flex items-center justify-between mb-1">
                        <span className="font-mono text-[10px] font-bold uppercase text-[#2563EB] flex items-center gap-1.5">
                          <LordiconSparkle className="h-3.5 w-3.5" />
                          <span>Generated Repository Title</span>
                        </span>
                        <span className="font-mono text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.5 rounded">
                          Ready for Indexing
                        </span>
                      </div>
                      <p className="font-bold text-[#081C2C] text-sm sm:text-base leading-snug">
                        {title || "Question Paper"}
                      </p>
                    </div>

                    {/* All Input Information Details */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs font-mono">
                      
                      {/* College */}
                      <div className="rounded-xl border border-[#D9DEE5] bg-white p-2.5 sm:p-3">
                        <span className="text-[#667085] block text-[10px] font-bold uppercase">COLLEGE</span>
                        <span className="font-bold text-[#081C2C] truncate block mt-0.5">
                          {selectedCollegeObj?.shortName || selectedCollegeObj?.name || "MPC College"}
                        </span>
                      </div>

                      {/* Course */}
                      <div className="rounded-xl border border-[#D9DEE5] bg-white p-2.5 sm:p-3">
                        <span className="text-[#667085] block text-[10px] font-bold uppercase">PROGRAMME</span>
                        <span className="font-bold text-[#081C2C] truncate block mt-0.5">
                          {selectedCourseObj?.name || course}
                        </span>
                      </div>

                      {/* Degree Type (Auto) */}
                      <div className="rounded-xl border border-[#D9DEE5] bg-white p-2.5 sm:p-3">
                        <span className="text-[#667085] block text-[10px] font-bold uppercase">DEGREE TYPE</span>
                        <span className="font-bold text-blue-700 block mt-0.5">
                          {selectedCourseObj?.courseType?.name || "Post Graduate / UG"}
                        </span>
                      </div>

                      {/* Stream (Auto) */}
                      <div className="rounded-xl border border-[#D9DEE5] bg-white p-2.5 sm:p-3">
                        <span className="text-[#667085] block text-[10px] font-bold uppercase">STREAM / MODE</span>
                        <span className="font-bold text-emerald-700 truncate block mt-0.5">
                          {selectedCourseObj?.subjectType?.name || selectedCourseObj?.mode || "Standard"}
                        </span>
                      </div>

                      {/* Semester */}
                      <div className="rounded-xl border border-[#D9DEE5] bg-white p-2.5 sm:p-3">
                        <span className="text-[#667085] block text-[10px] font-bold uppercase">SEMESTER</span>
                        <span className="font-bold text-[#2563EB] block mt-0.5">
                          Semester {semester}
                        </span>
                      </div>

                      {/* Exam Cycle */}
                      <div className="rounded-xl border border-[#D9DEE5] bg-white p-2.5 sm:p-3">
                        <span className="text-[#667085] block text-[10px] font-bold uppercase">EXAM CYCLE</span>
                        <span className="font-bold text-[#081C2C] block mt-0.5">
                          {year} · {examType}
                        </span>
                      </div>

                      {/* Subject Name */}
                      <div className="rounded-xl border border-[#D9DEE5] bg-white p-2.5 sm:p-3 col-span-2">
                        <span className="text-[#667085] block text-[10px] font-bold uppercase">SUBJECT / PAPER NAME</span>
                        <span className="font-bold text-[#081C2C] truncate block mt-0.5">
                          {paperName}
                        </span>
                      </div>

                      {/* Paper Code */}
                      <div className="rounded-xl border border-[#D9DEE5] bg-white p-2.5 sm:p-3">
                        <span className="text-[#667085] block text-[10px] font-bold uppercase">PAPER CODE</span>
                        <span className="font-bold text-[#081C2C] block mt-0.5">
                          {paperCode || "None Specified"}
                        </span>
                      </div>

                      {/* Contributor */}
                      <div className="rounded-xl border border-[#D9DEE5] bg-white p-2.5 sm:p-3">
                        <span className="text-[#667085] block text-[10px] font-bold uppercase">CONTRIBUTOR</span>
                        <span className="font-bold text-[#081C2C] truncate block mt-0.5">
                          {uploadedByName || "Anonymous"}
                        </span>
                      </div>

                      {/* Notes / Remarks */}
                      <div className="rounded-xl border border-[#D9DEE5] bg-white p-2.5 sm:p-3 col-span-2">
                        <span className="text-[#667085] block text-[10px] font-bold uppercase">REMARKS</span>
                        <span className="text-[#4B5563] truncate block mt-0.5">
                          {note || "No additional remarks"}
                        </span>
                      </div>
                    </div>

                    {/* Attached Pages Gallery */}
                    <div className="pt-2">
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-mono text-[11px] font-bold text-[#081C2C] uppercase">
                          Attached Pages ({managedPages.length})
                        </span>
                        <button
                          type="button"
                          onClick={() => setCurrentStep(1)}
                          className="font-mono text-xs text-[#2563EB] hover:underline cursor-pointer flex items-center gap-1"
                        >
                          <Pencil className="h-3 w-3" />
                          <span>Edit Pages</span>
                        </button>
                      </div>

                      <div className="flex items-center gap-2.5 overflow-x-auto pb-2 scrollbar-thin">
                        {managedPages.map((page, idx) => (
                          <div
                            key={page.id}
                            role="button"
                            tabIndex={0}
                            onClick={() => setActiveInspectIndex(idx)}
                            onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && setActiveInspectIndex(idx)}
                            className="group relative w-20 h-28 shrink-0 rounded-lg border border-[#D9DEE5] overflow-hidden bg-slate-100 cursor-pointer shadow-2xs hover:border-[#2563EB] transition-all"
                            title={`Inspect page ${idx + 1}`}
                          >
                            {page.previewUrl ? (
                              <img
                                src={page.previewUrl}
                                alt={`Page ${idx + 1}`}
                                className="h-full w-full object-cover transition-transform group-hover:scale-105"
                              />
                            ) : (
                              <div className="grid h-full place-items-center text-slate-400">
                                <FileImage className="h-5 w-5" />
                              </div>
                            )}
                            <div className="absolute top-1 left-1 rounded bg-[#081C2C]/80 px-1 font-mono text-[8px] font-bold text-white">
                              P{idx + 1}
                            </div>
                            <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 flex items-center justify-center text-white transition-opacity">
                              <Eye className="h-4 w-4" />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Duplicate Warning Indicator */}
                    {duplicateWarning.exists && (
                      <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700 flex items-start gap-2 shadow-2xs">
                        <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 text-red-600" />
                        <div>
                          <div className="font-bold">Duplicate Question Paper Found</div>
                          <div className="mt-0.5 text-[11px] text-red-600">
                            A question paper for this subject, year ({year}), and exam type ({examType}) has already been archived.
                          </div>
                          {duplicateWarning.existingId && (
                            <Link
                              to={`/questions/${duplicateWarning.existingId}`}
                              className="mt-1.5 inline-flex items-center gap-1 font-semibold text-red-800 underline hover:text-red-900"
                            >
                              View existing paper <ArrowRight className="h-3 w-3" />
                            </Link>
                          )}
                        </div>
                      </div>
                    )}

                    {/* Step 4 Security Verification (Fresh Token Guaranteed) */}
                    <div className="rounded-2xl border border-[#D9DEE5] bg-[#F7F7F4] p-4 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-2xs">
                      <div>
                        <div className="flex items-center gap-2 font-mono text-[11px] font-bold text-[#081C2C] uppercase tracking-wider mb-1">
                          <LordiconShield className="h-5 w-5" />
                          <span>Human Security Verification</span>
                        </div>
                        <p className="text-[11px] text-[#667085] leading-relaxed">
                          Complete the verification challenge below to finalize publication to the archive.
                        </p>
                      </div>

                      <div className="flex justify-center shrink-0">
                        <TurnstileWidget
                          action="upload"
                          onSuccess={handleTurnstileSuccess}
                          onExpire={handleTurnstileExpire}
                        />
                      </div>
                    </div>

                    {/* Step 4 Inline Real Error Notice */}
                    {status === "error" && normalizedError && (
                      <div className="pt-1">
                        <HumanErrorAlert
                          error={normalizedError}
                          onRetry={() => handleFinalSubmit()}
                        />
                      </div>
                    )}
                  </div>
                </motion.div>
              )}

            </AnimatePresence>
          </main>

          {/* 3. LOCKED FOOTER ACTION BAR */}
          <footer className="border-t border-[#D9DEE5] bg-[#F7F7F4] px-4 py-3.5 sm:px-8 sm:py-4 flex items-center justify-between gap-3 sm:gap-4 shrink-0 rounded-b-2xl sm:rounded-b-3xl relative z-10">
            <div className="flex items-center gap-2 sm:gap-3">
              {currentStep > 1 ? (
                <button
                  type="button"
                  onClick={() => setCurrentStep((prev) => (prev > 1 ? ((prev - 1) as any) : prev))}
                  disabled={status === "submitting"}
                  className="h-10 sm:h-11 min-w-[90px] sm:min-w-[120px] rounded-xl border border-[#D9DEE5] bg-white text-[#081C2C] font-mono text-xs font-bold uppercase tracking-wider shadow-2xs hover:bg-slate-100 transition-all cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Back</span>
                </button>
              ) : (
                <div className="h-10 sm:h-11 min-w-[90px] sm:min-w-[120px] invisible" />
              )}

              <div className="hidden sm:flex items-center gap-2 font-mono text-xs text-[#667085]">
                <span className="font-bold text-[#081C2C]">STEP {currentStep}/4</span>
                <span>•</span>
                <span>{wizardSteps[currentStep - 1].shortTitle}</span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {/* Step 1 CTA */}
              {currentStep === 1 && (
                <button
                  type="button"
                  onClick={handleContinueStep1}
                  disabled={!canContinueStep1}
                  className={cn(
                    "h-10 sm:h-11 min-w-[180px] sm:min-w-[240px] rounded-xl px-4 sm:px-5 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-paper transition-all cursor-pointer flex items-center justify-center gap-2 tabular-nums",
                    canContinueStep1
                      ? "bg-[#081C2C] hover:bg-[#2563EB]"
                      : "bg-[#94A3B8] opacity-60 cursor-not-allowed"
                  )}
                >
                  {managedPages.length === 0 ? (
                    <>
                      <span>Select Pages</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  ) : isStep1UploadingOrConverting ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin text-blue-200" />
                      <span>Converting to WebP...</span>
                    </>
                  ) : (
                    <>
                      <span>Continue to Academic</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  )}
                </button>
              )}

              {/* Step 2 CTA */}
              {currentStep === 2 && (
                <button
                  type="button"
                  onClick={handleContinueStep2}
                  className="h-10 sm:h-11 min-w-[180px] sm:min-w-[240px] rounded-xl bg-[#081C2C] hover:bg-[#2563EB] px-4 sm:px-5 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-paper transition-all cursor-pointer flex items-center justify-center gap-2"
                >
                  <span>Continue to Details</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}

              {/* Step 3 CTA */}
              {currentStep === 3 && (
                <button
                  type="button"
                  onClick={handleContinueStep3}
                  disabled={duplicateWarning.exists}
                  className="h-10 sm:h-11 min-w-[180px] sm:min-w-[240px] rounded-xl bg-[#081C2C] hover:bg-[#2563EB] px-4 sm:px-5 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-paper transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <span>Review Submission</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}

              {/* Step 4 Final Submit CTA & Cancel Button */}
              {currentStep === 4 && (
                <div className="flex items-center gap-2 sm:gap-3">
                  {status === "submitting" && (
                    <button
                      type="button"
                      onClick={handleCancelUpload}
                      className="h-10 sm:h-11 px-3.5 sm:px-4 rounded-xl border border-rose-300 bg-rose-50 hover:bg-rose-100 text-rose-700 font-mono text-xs font-bold uppercase tracking-wider transition-all flex items-center gap-1.5 cursor-pointer shadow-2xs"
                      title="Cancel submission"
                    >
                      <X className="h-4 w-4" />
                      <span>Cancel</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => handleFinalSubmit()}
                    disabled={
                      status === "submitting" ||
                      duplicateWarning.exists ||
                      !turnstileToken ||
                      settings.maintenanceMode
                    }
                    className="h-10 sm:h-11 min-w-[180px] sm:min-w-[240px] rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] px-4 sm:px-5 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-paper transition-all cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {status === "submitting" ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin text-white" />
                        <span>{submitProgressText || "SUBMITTING..."}</span>
                      </>
                    ) : (
                      <>
                        <FileUp className="h-4 w-4" />
                        <span>SUBMIT QUESTION PAPER</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          </footer>
        </div>

        {/* MOBILE DOCKED BOTTOM BAR (<768px) */}
        <aside
          aria-label="Mobile actions"
          className="sm:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-md border-t border-[#D9DEE5] p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-popover flex items-center gap-2"
        >
          {currentStep > 1 && (
            <button
              type="button"
              onClick={() => setCurrentStep((prev) => (prev > 1 ? ((prev - 1) as any) : prev))}
              disabled={status === "submitting"}
              className="h-12 w-12 shrink-0 grid place-items-center rounded-xl border border-[#D9DEE5] bg-white text-[#081C2C] shadow-2xs hover:bg-[#F7F7F4] transition-all cursor-pointer disabled:opacity-50"
              aria-label="Previous step"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>
          )}

          {currentStep === 1 && (
            <button
              type="button"
              onClick={handleContinueStep1}
              disabled={!canContinueStep1}
              className={cn(
                "flex h-12 flex-1 items-center justify-center gap-2 rounded-xl px-4 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-paper transition-all cursor-pointer",
                canContinueStep1
                  ? "bg-[#081C2C] hover:bg-[#2563EB]"
                  : "bg-[#94A3B8] opacity-60 cursor-not-allowed"
              )}
            >
              {managedPages.length === 0 ? (
                <>
                  <span>Select Pages</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              ) : isStep1UploadingOrConverting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Converting...</span>
                </>
              ) : (
                <>
                  <span>Continue</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              )}
            </button>
          )}

          {currentStep === 2 && (
            <button
              type="button"
              onClick={handleContinueStep2}
              className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[#081C2C] px-4 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-paper hover:bg-[#2563EB] transition-all cursor-pointer"
            >
              <span>Continue to Details</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          )}

          {currentStep === 3 && (
            <button
              type="button"
              onClick={handleContinueStep3}
              disabled={duplicateWarning.exists}
              className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[#081C2C] px-4 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-paper hover:bg-[#2563EB] transition-all disabled:opacity-50 cursor-pointer"
            >
              <span>Review Submission</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          )}

          {currentStep === 4 && (
            <div className="flex flex-1 items-center gap-2">
              {status === "submitting" && (
                <button
                  type="button"
                  onClick={handleCancelUpload}
                  className="h-12 px-3 rounded-xl border border-rose-300 bg-rose-50 text-rose-700 font-mono text-xs font-bold uppercase tracking-wider flex items-center justify-center gap-1 shrink-0"
                  title="Cancel submission"
                >
                  <X className="h-4 w-4" />
                  <span>Cancel</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => handleFinalSubmit()}
                disabled={
                  status === "submitting" ||
                  duplicateWarning.exists ||
                  !turnstileToken ||
                  settings.maintenanceMode
                }
                className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[#2563EB] hover:bg-[#1D4ED8] px-4 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-paper transition-all disabled:opacity-50 cursor-pointer"
              >
                {status === "submitting" ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin text-white" />
                    <span className="truncate">{submitProgressText || "SUBMITTING..."}</span>
                  </>
                ) : (
                  <>
                    <FileUp className="h-4 w-4" />
                    <span className="truncate">SUBMIT PAPER</span>
                  </>
                )}
              </button>
            </div>
          )}
        </aside>

        {/* High Resolution Image Preview Modal */}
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
