import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Eye,
  FileUp,
  Home,
  Loader2,
  Pencil,
  RotateCcw,
  ShieldCheck,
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
  getAcademicCategoriesForDegree,
  getColleges,
  getCourses,
  getDegreeTypes,
  getExamTypes,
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

type Errors = Partial<
  Record<
    | "files"
    | "college"
    | "courseType"
    | "subjectType"
    | "course"
    | "semester"
    | "paperName"
    | "paperCode"
    | "title"
    | "uploadedByName"
    | "year"
    | "examType"
    | "duplicate",
    string
  >
>;

export default function Upload() {
  usePageMeta(
    "Upload a Question Paper",
    "Contribute previous-year question papers to the question bank archive."
  );
  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { settings } = useSiteSettings();

  // Wizard Step State: 1 = Upload, 2 = Academic Details, 3 = Paper Details, 4 = Review & Submit
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4>(1);

  // 1. Canonical UUID Pipeline Session & Managed Pages
  const [paperSessionId, setPaperSessionId] = useState<string>(() => generateUuid());
  const [managedPages, setManagedPages] = useState<ManagedPageItem[]>([]);
  const promisesRef = useRef<Map<string, Promise<ManagedPageItem>>>(new Map());
  const [turnstileToken, setTurnstileToken] = useState("");

  // Eager page processing handler: inspects format, converts if needed, and uploads immediately to Cloudflare R2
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

  // 2. Academic Details Cascading States (All start unselected / empty by default)
  const [collegeId, setCollegeId] = useState<string>(
    params.get("college") ?? params.get("collegeId") ?? ""
  );
  const [courseType, setCourseType] = useState<string>(params.get("courseType") ?? "");
  const [subjectType, setSubjectType] = useState<string>(params.get("subjectType") ?? "");
  const [course, setCourse] = useState<string>(params.get("course") ?? "");

  // 3. Semester (Mandatory)
  const [semester, setSemester] = useState<string>(params.get("semester") ?? "");
  const [semesterId, setSemesterId] = useState<string>("");

  // 4. Paper Details
  const [paperName, setPaperName] = useState("");
  const [paperCode, setPaperCode] = useState("");
  const [paperShortTag, setPaperShortTag] = useState("");
  const [suggestedPaper, setSuggestedPaper] = useState<PaperTag | null>(null);
  const [confirmedPaper, setConfirmedPaper] = useState<PaperTag | null>(null);

  // 5. Question Paper & Contributor Details (Unselected / empty placeholders by default)
  const [title, setTitle] = useState("");
  const [userEditedTitle, setUserEditedTitle] = useState(false);
  const [uploadedByName, setUploadedByName] = useState("");
  const [year, setYear] = useState<string>(params.get("year") ?? "");
  const [examType, setExamType] = useState<string>(params.get("exam") ?? "");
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

  // 1. Fetch active colleges
  const collegesQuery = useQuery(getColleges);

  // If a URL parameter for college was explicitly provided (e.g. ?college=mpc), resolve its UUID
  useEffect(() => {
    const paramVal = (params.get("college") || params.get("collegeId") || "").toLowerCase();
    if (paramVal && collegesQuery.data && collegesQuery.data.length > 0 && !collegeId) {
      const match = collegesQuery.data.find(
        (c) =>
          c.id.toLowerCase() === paramVal ||
          c.slug.toLowerCase() === paramVal ||
          c.code?.toLowerCase() === paramVal
      );
      if (match) {
        setCollegeId(match.id);
      }
    }
  }, [collegesQuery.data, collegeId, params]);

  // 2. Degree Types: strictly scoped to the selected college (only categories configured or used by this college)
  const degreeTypesQuery = useQuery(
    () => (collegeId ? getDegreeTypes({ collegeId, isActive: true }) : Promise.resolve([])),
    [collegeId]
  );

  // 3. Streams / Academic Categories: strictly scoped to this college and selected degree type
  const streamsQuery = useQuery(
    () =>
      collegeId && courseType
        ? getAcademicCategoriesForDegree({ collegeId, courseTypeId: courseType, isActive: true })
        : Promise.resolve([]),
    [collegeId, courseType]
  );

  // 4. Courses: strictly scoped to this college, degree type, and stream
  const coursesQuery = useQuery(
    () =>
      collegeId
        ? getCourses({
            collegeId,
            courseTypeId: courseType || undefined,
            subjectTypeId: subjectType || undefined,
            isActive: true,
          })
        : Promise.resolve([]),
    [collegeId, courseType, subjectType]
  );

  // 5. Semesters: dynamically loaded for the selected course
  const semestersQuery = useQuery(
    () => (course ? getSemesters(course) : Promise.resolve([])),
    [course]
  );

  // 6. Exam Types list
  const examTypesQuery = useQuery(getExamTypes);

  // Cascading Dropdown Options
  const collegeOptions: DropdownOption[] = useMemo(() => [
    { value: "", label: "Select college..." },
    ...(collegesQuery.data ?? []).map((c) => ({
      value: c.id,
      label: c.name,
      badge: c.shortName || c.code || "COLLEGE",
    })),
  ], [collegesQuery.data]);

  const courseTypeOptions: DropdownOption[] = useMemo(() => {
    if (!collegeId) {
      return [{ value: "", label: "Select college first..." }];
    }
    const types = degreeTypesQuery.data ?? [];
    if (types.length === 0 && !degreeTypesQuery.loading) {
      return [{ value: "", label: "No degree types configured for this college" }];
    }
    return [
      { value: "", label: "Select degree type..." },
      ...types.map((ct) => ({
        value: ct.id,
        label: ct.name,
        badge: ct.slug.toUpperCase(),
      })),
    ];
  }, [collegeId, degreeTypesQuery.data, degreeTypesQuery.loading]);

  const subjectTypeOptions: DropdownOption[] = useMemo(() => {
    if (!collegeId) {
      return [{ value: "", label: "Select college first..." }];
    }
    if (!courseType) {
      return [{ value: "", label: "Select degree type first..." }];
    }
    const streams = streamsQuery.data ?? [];
    if (streams.length === 0 && !streamsQuery.loading) {
      return [{ value: "", label: "All streams / No stream division" }];
    }
    return [
      { value: "", label: "Select stream / category..." },
      ...streams.map((st) => ({
        value: st.id,
        label: st.name,
        badge: st.slug,
      })),
    ];
  }, [collegeId, courseType, streamsQuery.data, streamsQuery.loading]);

  const courseOptions: DropdownOption[] = useMemo(() => {
    if (!collegeId) {
      return [{ value: "", label: "Select college first..." }];
    }
    const courses = coursesQuery.data ?? [];
    if (courses.length === 0 && !coursesQuery.loading) {
      return [{ value: "", label: "No courses found for this selection" }];
    }
    return [
      { value: "", label: "Select course programme..." },
      ...courses.map((c) => ({
        value: c.slug || c.id,
        label: c.code && c.code !== c.name ? `${c.code}: ${c.name}` : c.name,
        badge: `${c.semesters || 6} Sem`,
      })),
    ];
  }, [collegeId, coursesQuery.data, coursesQuery.loading]);

  const semesterOptions: DropdownOption[] = useMemo(() => {
    if (!course) {
      return [{ value: "", label: "Select course first..." }];
    }
    const semesters = semestersQuery.data ?? [];
    return [
      { value: "", label: "Select semester..." },
      ...semesters.map((s) => ({
        value: String(s.semesterNumber),
        label: s.name || `Semester ${s.semesterNumber}`,
        badge: `Sem ${s.semesterNumber}`,
      })),
    ];
  }, [course, semestersQuery.data]);

  const yearOptions: DropdownOption[] = useMemo(() => [
    { value: "", label: "Select examination year..." },
    ...YEARS.map((y) => ({
      value: String(y),
      label: `${y} Examination`,
      badge: String(y),
    })),
  ], []);

  const examTypeOptions: DropdownOption[] = useMemo(() => [
    { value: "", label: "Select exam type..." },
    ...(examTypesQuery.data ?? []).map((et) => ({
      value: et,
      label: et,
    })),
  ], [examTypesQuery.data]);

  // Cascading Selection Resets
  const handleCollegeChange = (newColId: string) => {
    setCollegeId(newColId);
    setCourseType("");
    setSubjectType("");
    setCourse("");
    setSemester("");
    setSemesterId("");
    setPaperName("");
    setPaperCode("");
    setPaperShortTag("");
    setConfirmedPaper(null);
    setSuggestedPaper(null);
    setTitle("");
    setUserEditedTitle(false);
    if (errors.college) setErrors((prev) => ({ ...prev, college: undefined }));
    if (errors.courseType) setErrors((prev) => ({ ...prev, courseType: undefined }));
    if (errors.subjectType) setErrors((prev) => ({ ...prev, subjectType: undefined }));
    if (errors.course) setErrors((prev) => ({ ...prev, course: undefined }));
    if (errors.semester) setErrors((prev) => ({ ...prev, semester: undefined }));
  };

  const handleCourseTypeChange = (newCourseType: string) => {
    setCourseType(newCourseType);
    setSubjectType("");
    setCourse("");
    setSemester("");
    setSemesterId("");
    setPaperName("");
    setPaperCode("");
    setConfirmedPaper(null);
    setSuggestedPaper(null);
    setTitle("");
    setUserEditedTitle(false);
    if (errors.courseType) setErrors((prev) => ({ ...prev, courseType: undefined }));
    if (errors.subjectType) setErrors((prev) => ({ ...prev, subjectType: undefined }));
    if (errors.course) setErrors((prev) => ({ ...prev, course: undefined }));
    if (errors.semester) setErrors((prev) => ({ ...prev, semester: undefined }));
  };

  const handleSubjectTypeChange = (newSubjectType: string) => {
    setSubjectType(newSubjectType);
    setCourse("");
    setSemester("");
    setSemesterId("");
    if (errors.subjectType) setErrors((prev) => ({ ...prev, subjectType: undefined }));
    if (errors.course) setErrors((prev) => ({ ...prev, course: undefined }));
    if (errors.semester) setErrors((prev) => ({ ...prev, semester: undefined }));
  };

  const handleCourseChange = (newCourse: string) => {
    setCourse(newCourse);
    setSemester("");
    setSemesterId("");
    if (errors.course) setErrors((prev) => ({ ...prev, course: undefined }));
    if (errors.semester) setErrors((prev) => ({ ...prev, semester: undefined }));
  };

  // Auto-generate suggested Question Paper Title if user has not manually customized it
  useEffect(() => {
    if (userEditedTitle) return;

    if (!course || !semester || !paperName.trim()) {
      return;
    }

    const selectedCourseObj = (coursesQuery.data ?? []).find(
      (c) => c.slug === course || c.id === course
    );
    const courseCode =
      (selectedCourseObj as any)?.short_name ||
      selectedCourseObj?.shortName ||
      selectedCourseObj?.code ||
      selectedCourseObj?.name ||
      course.toUpperCase();
    const cleanPaper = paperName.trim();

    if (courseCode && cleanPaper) {
      const generated = formatQuestionPaperTitle(courseCode, semester, cleanPaper);
      if (generated) {
        setTitle(generated);
      }
    }
  }, [course, semester, paperName, coursesQuery.data, userEditedTitle]);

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

  // Step 1 readiness indicators
  const isStep1UploadingOrConverting = managedPages.some(
    (p) => p.status === "inspecting" || p.status === "converting" || p.status === "uploading"
  );
  const hasStep1Errors = managedPages.some((p) => p.status === "error");
  const isStep1Verified = Boolean(turnstileToken);
  const isStep1AllPagesReady =
    managedPages.length > 0 &&
    managedPages.every((p) => p.status === "ready");

  const canContinueStep1 =
    managedPages.length > 0 &&
    isStep1Verified &&
    isStep1AllPagesReady &&
    !hasStep1Errors &&
    !isStep1UploadingOrConverting;

  // Step Validation Helpers
  const validateStep1 = () => {
    const e: Errors = {};
    if (managedPages.length === 0) {
      e.files = "Please upload at least one page of the question paper.";
    } else if (!isStep1Verified) {
      e.files = "Please complete the security check below before continuing.";
    } else if (isStep1UploadingOrConverting) {
      e.files = "Please wait for all pages to finish WebP conversion and uploading to Cloudflare R2.";
    } else if (!isStep1AllPagesReady) {
      e.files = "Pages are still being processed. Please wait for them to finish.";
    } else {
      const errorPage = managedPages.find((p) => p.status === "error");
      if (errorPage) {
        e.files =
          errorPage.errorMessage ||
          "One or more pages failed to process. Please retry or remove them before continuing.";
      }
    }
    setErrors((prev) => ({ ...prev, ...e }));
    return Object.keys(e).length === 0;
  };

  const validateStep2 = () => {
    const e: Errors = {};
    if (!collegeId) {
      e.college = "Please select a college.";
    }
    if (!courseType) {
      e.courseType = "Please select a degree type.";
    }
    const availableStreams = streamsQuery.data ?? [];
    if (availableStreams.length > 0 && !subjectType) {
      e.subjectType = "Please select a stream / category.";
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

    setErrors((prev) => ({ ...prev, ...e }));
    return Object.keys(e).length === 0;
  };

  const validateStep3 = () => {
    const e: Errors = {};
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

    if (duplicateWarning.exists) {
      e.duplicate = "A question paper for this subject, year, and exam type already exists.";
    }

    setErrors((prev) => ({ ...prev, ...e }));
    return Object.keys(e).length === 0;
  };

  // Step Transitions
  const handleContinueStep1 = () => {
    if (!canContinueStep1) return;
    if (validateStep1()) {
      setErrors((prev) => ({ ...prev, files: undefined }));
      setCurrentStep(2);
      window.scrollTo({ top: 200, behavior: "smooth" });
    }
  };

  const handleContinueStep2 = () => {
    if (validateStep2()) {
      setErrors((prev) => ({
        ...prev,
        college: undefined,
        courseType: undefined,
        subjectType: undefined,
        course: undefined,
        semester: undefined,
        paperName: undefined,
        paperCode: undefined,
      }));
      setCurrentStep(3);
      window.scrollTo({ top: 200, behavior: "smooth" });
    }
  };

  const handleContinueStep3 = () => {
    if (validateStep3()) {
      setErrors((prev) => ({
        ...prev,
        title: undefined,
        uploadedByName: undefined,
        year: undefined,
        examType: undefined,
        duplicate: undefined,
      }));
      setCurrentStep(4);
      window.scrollTo({ top: 200, behavior: "smooth" });
    }
  };

  const handleGoToStep = (targetStep: 1 | 2 | 3 | 4) => {
    if (targetStep === currentStep) return;
    if (targetStep < currentStep) {
      setCurrentStep(targetStep);
      window.scrollTo({ top: 200, behavior: "smooth" });
      return;
    }
    // Jumping forward requires validating earlier steps
    if (currentStep === 1 && (!canContinueStep1 || !validateStep1())) return;
    if (currentStep === 2 && !validateStep2()) return;
    if (currentStep === 3 && !validateStep3()) return;
    setCurrentStep(targetStep);
    window.scrollTo({ top: 200, behavior: "smooth" });
  };

  // Final Submission Pipeline
  const handleFinalSubmit = async (ev?: FormEvent) => {
    if (ev) ev.preventDefault();

    if (!validateStep1() || !validateStep2() || !validateStep3()) {
      window.scrollTo({ top: 200, behavior: "smooth" });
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

    setStatus("submitting");
    setSubmitProgressText("Verifying security check...");

    // Server-side Turnstile verification
    const isLocalhost =
      typeof window !== "undefined" &&
      (window.location.hostname === "localhost" ||
        window.location.hostname === "127.0.0.1");

    if (turnstileToken && turnstileToken !== "local-dev-verified" && !isLocalhost) {
      const verifyRes = await verifyTurnstileToken(turnstileToken, "upload");
      if (!verifyRes.success) {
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
        return;
      }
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
      return;
    }

    const unreadyPage = managedPages.find((p) => p.status !== "ready" || !p.storageKey);
    if (unreadyPage) {
      setNormalizedError(
        normalizeError(
          new Error(
            "Some pages have not completed uploading to Cloudflare R2. Please wait a moment and try again."
          ),
          "upload"
        )
      );
      setStatus("error");
      return;
    }

    setSubmitProgressText("Archiving question paper to repository...");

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
        newPaperShortTag:
          !confirmedPaper && paperShortTag.trim()
            ? paperShortTag.trim().replace(/^#/, "")
            : undefined,
      });

      setCreatedPaperId(res.id);
      setUploadedTitle(res.title);
      setUploadedStatus(res.status || "approved");
      setStatus("success");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      const normalized = normalizeError(err, "upload");
      setNormalizedError(normalized);
      setStatus("error");
      window.scrollTo({ top: 350, behavior: "smooth" });
    }
  };

  // Helper metadata lookups for Step 4 Review
  const selectedCollegeObj = useMemo(() => {
    return (collegesQuery.data ?? []).find((c) => c.id === collegeId);
  }, [collegesQuery.data, collegeId]);

  const selectedCourseTypeObj = useMemo(() => {
    return (degreeTypesQuery.data ?? []).find((ct) => ct.id === courseType);
  }, [degreeTypesQuery.data, courseType]);

  const selectedSubjectTypeObj = useMemo(() => {
    return (streamsQuery.data ?? []).find((st) => st.id === subjectType);
  }, [streamsQuery.data, subjectType]);

  const selectedCourseObj = useMemo(() => {
    return (coursesQuery.data ?? []).find((c) => c.slug === course || c.id === course);
  }, [coursesQuery.data, course]);

  // Progress bar steps definition
  const wizardSteps = [
    { number: 1, title: "Upload", shortTitle: "Upload" },
    { number: 2, title: "Academic Details", shortTitle: "Academic" },
    { number: 3, title: "Paper Details", shortTitle: "Details" },
    { number: 4, title: "Review", shortTitle: "Review" },
  ];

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
                  setCurrentStep(1);
                  setManagedPages([]);
                  setPaperSessionId(generateUuid());
                  setTurnstileToken("");
                  setCollegeId("");
                  setCourseType("");
                  setSubjectType("");
                  setCourse("");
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
                  setYear("");
                  setExamType("");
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
      <section className="border-b border-[#D9DEE5] bg-[#F7F7F4] py-8 sm:py-12 bg-archive-grid">
        <Container className="max-w-7xl">
          {/* Breadcrumb Navigation & Back to Home */}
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
              <span>QUESTION ARCHIVE</span>
              <span className="text-[#CBD5E1]">|</span>
              <span className="text-[#667085]">COMMUNITY UPLOAD</span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#081C2C]">
              Upload a Question Paper
            </h1>
            <p className="mt-2 text-base text-[#4B5563] sm:text-lg leading-relaxed">
              Upload clear previous-year question papers for your college. Papers publish to the archive for all students to discover and download.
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

        {/* COMPACT PROGRESS INDICATOR */}
        <nav
          aria-label="Upload progress"
          className="mb-8 rounded-2xl border border-[#D9DEE5] bg-white p-2.5 sm:p-4 shadow-paper"
        >
          <ol className="flex items-center justify-between gap-1 sm:gap-2">
            {wizardSteps.map((s, idx) => {
              const isCurrent = currentStep === s.number;
              const isCompleted = currentStep > s.number;
              const canClick = s.number < currentStep;

              return (
                <li key={s.number} className="flex-1 flex items-center">
                  <button
                    type="button"
                    disabled={!canClick}
                    onClick={() => handleGoToStep(s.number as 1 | 2 | 3 | 4)}
                    className={cn(
                      "group flex items-center gap-2 sm:gap-3 w-full text-left rounded-xl px-2 py-1.5 sm:px-3 sm:py-2 transition-all",
                      canClick ? "cursor-pointer hover:bg-[#F7F7F4]" : "cursor-default",
                      isCurrent && "bg-[#F7F7F4] border border-[#D9DEE5]/80"
                    )}
                  >
                    <div
                      className={cn(
                        "grid h-7 w-7 sm:h-8 sm:w-8 shrink-0 place-items-center rounded-lg font-mono text-xs font-bold transition-all",
                        isCompleted
                          ? "bg-emerald-600 text-white shadow-2xs"
                          : isCurrent
                          ? "bg-[#081C2C] text-white shadow-2xs"
                          : "bg-[#F1F3F5] text-[#667085] border border-[#D9DEE5]"
                      )}
                    >
                      {isCompleted ? (
                        <CheckCircle2 className="h-4 w-4" />
                      ) : (
                        <span>{s.number}</span>
                      )}
                    </div>

                    <div className="min-w-0 hidden sm:block">
                      <p
                        className={cn(
                          "font-mono text-[10px] font-bold uppercase tracking-wider",
                          isCurrent
                            ? "text-[#2563EB]"
                            : isCompleted
                            ? "text-emerald-700"
                            : "text-[#94A3B8]"
                        )}
                      >
                        Step {s.number}
                      </p>
                      <p
                        className={cn(
                          "text-xs font-bold truncate",
                          isCurrent
                            ? "text-[#081C2C]"
                            : isCompleted
                            ? "text-[#081C2C]"
                            : "text-[#667085]"
                        )}
                      >
                        {s.title}
                      </p>
                    </div>

                    {/* Mobile Label */}
                    <div className="min-w-0 block sm:hidden">
                      <p
                        className={cn(
                          "text-[11px] font-bold truncate",
                          isCurrent
                            ? "text-[#081C2C]"
                            : isCompleted
                            ? "text-emerald-700"
                            : "text-[#94A3B8]"
                        )}
                      >
                        {s.shortTitle}
                      </p>
                    </div>
                  </button>

                  {idx < wizardSteps.length - 1 && (
                    <div
                      className="mx-1 sm:mx-2 hidden xs:block text-[#CBD5E1]"
                      aria-hidden="true"
                    >
                      <ArrowRight className="h-3 w-3 sm:h-3.5 sm:w-3.5" />
                    </div>
                  )}
                </li>
              );
            })}
          </ol>
        </nav>

        {/* STEP 1: UPLOAD QUESTION PAPER */}
        {currentStep === 1 && (
          <div className="space-y-6">
            <div className="rounded-2xl border border-[#D9DEE5] bg-white p-5 sm:p-7 shadow-paper">
              <div className="flex items-center justify-between border-b border-[#D9DEE5] pb-3 mb-5">
                <div>
                  <h2 className="text-base font-bold text-[#081C2C]">
                    1. Upload Question Paper
                  </h2>
                  <p className="mt-0.5 text-xs text-[#667085]">
                    Select or drag-and-drop clear images of each page in order.
                  </p>
                </div>
                <span className="font-mono text-xs text-[#667085]">JPG, PNG, WEBP</span>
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

              {/* Turnstile Security Check */}
              <div className="mt-4 pt-3 border-t border-[#E5E7EB]">
                {isStep1Verified ? (
                  <div className="flex items-center justify-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-emerald-800">
                    <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                    <span className="font-semibold">Security Check Verified (Cloudflare Turnstile)</span>
                  </div>
                ) : (
                  <TurnstileWidget
                    action="upload"
                    onSuccess={handleTurnstileSuccess}
                    onExpire={handleTurnstileExpire}
                  />
                )}
              </div>
            </div>

            <div className="flex items-center justify-end">
              <button
                type="button"
                onClick={handleContinueStep1}
                disabled={!canContinueStep1}
                className={cn(
                  "flex h-12 items-center justify-center gap-2 rounded-xl px-8 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-paper transition-all duration-150 cursor-pointer",
                  canContinueStep1
                    ? "bg-[#081C2C] hover:bg-[#2563EB]"
                    : "bg-[#94A3B8] opacity-60 cursor-not-allowed"
                )}
              >
                {managedPages.length === 0 ? (
                  <>
                    <span>Select Pages to Continue</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                ) : !isStep1Verified ? (
                  <>
                    <ShieldCheck className="h-4 w-4 text-amber-300" />
                    <span>Complete Security Check Below</span>
                  </>
                ) : isStep1UploadingOrConverting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin text-blue-200" />
                    <span>Converting & Uploading to R2...</span>
                  </>
                ) : hasStep1Errors ? (
                  <>
                    <AlertCircle className="h-4 w-4 text-rose-300" />
                    <span>Fix Page Errors</span>
                  </>
                ) : (
                  <>
                    <span>Continue</span>
                    <ArrowRight className="h-4 w-4" />
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {/* STEP 2: ACADEMIC DETAILS */}
        {currentStep === 2 && (
          <div className="space-y-6">
            <div className="rounded-2xl border border-[#D9DEE5] bg-white p-5 sm:p-7 shadow-paper">
              <div className="flex items-center justify-between border-b border-[#D9DEE5] pb-3 mb-5">
                <div>
                  <h2 className="text-base font-bold text-[#081C2C]">
                    2. Academic Details
                  </h2>
                  <p className="mt-0.5 text-xs text-[#667085]">
                    Select your college to display its specific academic degrees, streams, and programmes.
                  </p>
                </div>
                <span className="font-mono text-xs text-[#2563EB] font-bold">Step 2 of 4</span>
              </div>

              <div className="space-y-5">
                {/* 1. College * */}
                <div>
                  <SelectDropdown
                    label="College *"
                    value={collegeId}
                    options={collegeOptions}
                    onChange={handleCollegeChange}
                    searchable
                  />
                  {errors.college && (
                    <p className="mt-1 text-xs text-red-600 font-medium">{errors.college}</p>
                  )}
                </div>

                {/* 2. Degree Type * & 3. Stream / Category * */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <SelectDropdown
                      label="Degree Type *"
                      value={courseType}
                      options={courseTypeOptions}
                      onChange={handleCourseTypeChange}
                      disabled={!collegeId}
                    />
                    {!collegeId && (
                      <p className="mt-1 text-[11px] text-[#667085]">
                        Please select a college first.
                      </p>
                    )}
                    {errors.courseType && (
                      <p className="mt-1 text-xs text-red-600 font-medium">{errors.courseType}</p>
                    )}
                  </div>

                  <div>
                    <SelectDropdown
                      label="Stream / Category *"
                      value={subjectType}
                      options={subjectTypeOptions}
                      onChange={handleSubjectTypeChange}
                      disabled={!collegeId || !courseType}
                    />
                    {collegeId && !courseType && (
                      <p className="mt-1 text-[11px] text-[#667085]">
                        Please select a degree type first.
                      </p>
                    )}
                    {errors.subjectType && (
                      <p className="mt-1 text-xs text-red-600 font-medium">{errors.subjectType}</p>
                    )}
                  </div>
                </div>

                {/* 4. Course / Programme * */}
                <div>
                  <SelectDropdown
                    label="Course / Programme *"
                    value={course}
                    options={courseOptions}
                    onChange={handleCourseChange}
                    searchable
                    disabled={!collegeId}
                  />
                  {collegeId && !courseType && (
                    <p className="mt-1 text-[11px] text-[#667085]">
                      Showing courses for selected college. You can select a degree type and stream above to narrow down.
                    </p>
                  )}
                  {errors.course && (
                    <p className="mt-1 text-xs text-red-600 font-medium">{errors.course}</p>
                  )}
                </div>

                {/* 5. Semester * */}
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
                    disabled={!course}
                  />
                  <p className="mt-1.5 text-xs text-[#667085]">
                    {course
                      ? `Semesters dynamically loaded for selected course.`
                      : "Please select a Course Programme first to view available semesters."}
                  </p>
                  {errors.semester && (
                    <p className="mt-1 text-xs text-red-600 font-medium">{errors.semester}</p>
                  )}
                </div>

                {/* 6. Paper / Subject Name * */}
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

                  {/* Similarity Suggestion */}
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

                  {/* Confirmed existing paper badge */}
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
                        Paper Short Form / Tag{" "}
                        <span className="text-[#667085] font-normal lowercase">(e.g. OS, AI, DAA)</span>
                      </label>
                      <span className="inline-flex items-center rounded-md bg-blue-100 px-2 py-0.5 font-mono text-[11px] font-bold text-[#2563EB]">
                        {paperShortTag.trim()
                          ? `#${paperShortTag.trim().toUpperCase().replace(/^#/, "")}`
                          : "#TAG"}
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
                      Since this is a new paper in the repository, adding a short form creates a searchable tag (like <strong>#OS</strong> for Operating Systems) so students can find it easily.
                    </p>
                  </div>
                )}

                {/* 7. Paper Code (Optional) */}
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
                    placeholder="e.g. CA-1.5, PHY-CC-101"
                    className="w-full rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] px-4 py-2.5 text-sm font-mono text-[#081C2C] placeholder:text-[#667085] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#2563EB] transition-colors"
                  />
                  <p className="mt-1 text-xs text-[#667085]">
                    Optional paper/subject code from syllabus or question paper header.
                  </p>
                  {errors.paperCode && (
                    <p className="mt-1 text-xs text-red-600 font-medium">{errors.paperCode}</p>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setCurrentStep(1)}
                className="flex h-12 items-center justify-center gap-2 rounded-xl border border-[#D9DEE5] bg-white px-6 font-mono text-xs font-bold uppercase tracking-wider text-[#081C2C] shadow-2xs hover:bg-[#F7F7F4] transition-all cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Back</span>
              </button>

              <button
                type="button"
                onClick={handleContinueStep2}
                className="flex h-12 items-center justify-center gap-2 rounded-xl bg-[#081C2C] px-8 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-paper hover:bg-[#2563EB] transition-all duration-150 cursor-pointer"
              >
                <span>Continue</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 3: CONTRIBUTOR / PAPER DETAILS */}
        {currentStep === 3 && (
          <div className="space-y-6">
            <div className="rounded-2xl border border-[#D9DEE5] bg-white p-5 sm:p-7 shadow-paper">
              <div className="flex items-center justify-between border-b border-[#D9DEE5] pb-3 mb-5">
                <div>
                  <h2 className="text-base font-bold text-[#081C2C]">
                    3. Contributor & Paper Details
                  </h2>
                  <p className="mt-0.5 text-xs text-[#667085]">
                    Title, examination metadata, and contributor attribution.
                  </p>
                </div>
                <span className="font-mono text-xs text-[#2563EB] font-bold">Step 3 of 4</span>
              </div>

              <div className="space-y-5">
                {/* 1. Question Paper Title * */}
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
                    Suggested default title based on course, semester, and paper name. You can edit it if needed.
                  </p>
                  {errors.title && (
                    <p className="mt-1 text-xs text-red-600 font-medium">{errors.title}</p>
                  )}
                </div>

                {/* 2. Your Name * */}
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
                    This name will be displayed with the archived question paper as contributor attribution.
                  </p>
                  {errors.uploadedByName && (
                    <p className="mt-1 text-xs text-red-600 font-medium">{errors.uploadedByName}</p>
                  )}
                </div>

                {/* 3. Year * & 4. Exam Type * */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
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
                    {errors.year && (
                      <p className="mt-1 text-xs text-red-600 font-medium">{errors.year}</p>
                    )}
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

                {/* 5. Additional Note (Optional) */}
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

            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setCurrentStep(2)}
                className="flex h-12 items-center justify-center gap-2 rounded-xl border border-[#D9DEE5] bg-white px-6 font-mono text-xs font-bold uppercase tracking-wider text-[#081C2C] shadow-2xs hover:bg-[#F7F7F4] transition-all cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" />
                <span>Back</span>
              </button>

              <button
                type="button"
                onClick={handleContinueStep3}
                disabled={duplicateWarning.exists}
                className="flex h-12 items-center justify-center gap-2 rounded-xl bg-[#081C2C] px-8 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-paper hover:bg-[#2563EB] transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
              >
                <span>Review</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* STEP 4: REVIEW & SUBMIT */}
        {currentStep === 4 && (
          <div className="space-y-6">
            {/* Section A: Question Paper Pages */}
            <div className="rounded-2xl border border-[#D9DEE5] bg-white p-5 sm:p-7 shadow-paper">
              <div className="flex items-center justify-between border-b border-[#D9DEE5] pb-3 mb-5">
                <div className="flex items-center gap-2.5">
                  <h2 className="text-base font-bold text-[#081C2C]">
                    Section A: Question Paper
                  </h2>
                  <span className="inline-flex items-center rounded-md bg-blue-50 border border-blue-200 px-2 py-0.5 font-mono text-[11px] font-bold text-[#2563EB]">
                    {managedPages.length} {managedPages.length === 1 ? "page" : "pages"}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setCurrentStep(1)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-3 py-1 font-mono text-xs font-bold text-[#081C2C] shadow-2xs hover:bg-[#F7F7F4] hover:text-[#2563EB] transition-all cursor-pointer"
                >
                  <Pencil className="h-3 w-3" />
                  <span>Edit</span>
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3">
                {managedPages.map((page, idx) => (
                  <button
                    key={page.id}
                    type="button"
                    onClick={() => setActiveInspectIndex(idx)}
                    className="group relative aspect-3/4 rounded-xl border border-[#D9DEE5] overflow-hidden bg-slate-50 shadow-2xs hover:border-[#2563EB] hover:shadow-md transition-all cursor-pointer text-left"
                    title={`View Page ${idx + 1}`}
                  >
                    <img
                      src={page.previewUrl || ""}
                      alt={`Page ${idx + 1}`}
                      className="h-full w-full object-cover group-hover:scale-105 transition-transform"
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-1.5 text-center">
                      <span className="font-mono text-[10px] font-bold text-white">
                        Page {idx + 1}
                      </span>
                    </div>
                    <div className="absolute top-1.5 right-1.5 opacity-0 group-hover:opacity-100 transition-opacity bg-black/60 rounded-md p-1 text-white">
                      <Eye className="h-3 w-3" />
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Section B: Academic Details */}
            <div className="rounded-2xl border border-[#D9DEE5] bg-white p-5 sm:p-7 shadow-paper">
              <div className="flex items-center justify-between border-b border-[#D9DEE5] pb-3 mb-5">
                <h2 className="text-base font-bold text-[#081C2C]">
                  Section B: Academic Details
                </h2>

                <button
                  type="button"
                  onClick={() => setCurrentStep(2)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-3 py-1 font-mono text-xs font-bold text-[#081C2C] shadow-2xs hover:bg-[#F7F7F4] hover:text-[#2563EB] transition-all cursor-pointer"
                >
                  <Pencil className="h-3 w-3" />
                  <span>Edit</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="rounded-xl border border-[#D9DEE5]/80 bg-[#F7F7F4]/60 p-3">
                  <span className="font-mono text-[10px] font-bold uppercase text-[#667085]">
                    COLLEGE
                  </span>
                  <p className="font-bold text-[#081C2C] text-sm mt-0.5">
                    {selectedCollegeObj?.name || "Selected College"}
                  </p>
                </div>

                <div className="rounded-xl border border-[#D9DEE5]/80 bg-[#F7F7F4]/60 p-3">
                  <span className="font-mono text-[10px] font-bold uppercase text-[#667085]">
                    DEGREE TYPE
                  </span>
                  <p className="font-bold text-[#081C2C] text-sm mt-0.5">
                    {selectedCourseTypeObj?.name || courseType.toUpperCase()}
                  </p>
                </div>

                <div className="rounded-xl border border-[#D9DEE5]/80 bg-[#F7F7F4]/60 p-3">
                  <span className="font-mono text-[10px] font-bold uppercase text-[#667085]">
                    STREAM / CATEGORY
                  </span>
                  <p className="font-bold text-[#081C2C] text-sm mt-0.5">
                    {selectedSubjectTypeObj?.name || (subjectType ? subjectType : "All Streams")}
                  </p>
                </div>

                <div className="rounded-xl border border-[#D9DEE5]/80 bg-[#F7F7F4]/60 p-3">
                  <span className="font-mono text-[10px] font-bold uppercase text-[#667085]">
                    COURSE / PROGRAMME
                  </span>
                  <p className="font-bold text-[#081C2C] text-sm mt-0.5">
                    {selectedCourseObj?.name || course.toUpperCase()}
                  </p>
                </div>

                <div className="rounded-xl border border-[#D9DEE5]/80 bg-[#F7F7F4]/60 p-3">
                  <span className="font-mono text-[10px] font-bold uppercase text-[#667085]">
                    SEMESTER
                  </span>
                  <p className="font-bold text-[#081C2C] text-sm mt-0.5">
                    Semester {semester}
                  </p>
                </div>

                <div className="rounded-xl border border-[#D9DEE5]/80 bg-[#F7F7F4]/60 p-3">
                  <span className="font-mono text-[10px] font-bold uppercase text-[#667085]">
                    PAPER / SUBJECT NAME
                  </span>
                  <p className="font-bold text-[#081C2C] text-sm mt-0.5">
                    {paperName}
                  </p>
                </div>

                {paperCode && (
                  <div className="rounded-xl border border-[#D9DEE5]/80 bg-[#F7F7F4]/60 p-3">
                    <span className="font-mono text-[10px] font-bold uppercase text-[#667085]">
                      PAPER CODE
                    </span>
                    <p className="font-mono font-bold text-[#081C2C] text-sm mt-0.5">
                      {paperCode}
                    </p>
                  </div>
                )}

                {((!confirmedPaper && paperShortTag.trim()) || confirmedPaper?.shortTag) && (
                  <div className="rounded-xl border border-[#D9DEE5]/80 bg-[#F7F7F4]/60 p-3">
                    <span className="font-mono text-[10px] font-bold uppercase text-[#667085]">
                      SHORT TAG
                    </span>
                    <p className="font-mono font-bold text-[#2563EB] text-sm mt-0.5">
                      #{confirmedPaper?.shortTag || paperShortTag.trim().toUpperCase()}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Section C: Contributor Details */}
            <div className="rounded-2xl border border-[#D9DEE5] bg-white p-5 sm:p-7 shadow-paper">
              <div className="flex items-center justify-between border-b border-[#D9DEE5] pb-3 mb-5">
                <h2 className="text-base font-bold text-[#081C2C]">
                  Section C: Contributor Details
                </h2>

                <button
                  type="button"
                  onClick={() => setCurrentStep(3)}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-3 py-1 font-mono text-xs font-bold text-[#081C2C] shadow-2xs hover:bg-[#F7F7F4] hover:text-[#2563EB] transition-all cursor-pointer"
                >
                  <Pencil className="h-3 w-3" />
                  <span>Edit</span>
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                <div className="sm:col-span-2 rounded-xl border border-[#D9DEE5]/80 bg-[#F7F7F4]/60 p-3">
                  <span className="font-mono text-[10px] font-bold uppercase text-[#667085]">
                    QUESTION PAPER TITLE
                  </span>
                  <p className="font-bold text-[#081C2C] text-sm mt-0.5">
                    {title}
                  </p>
                </div>

                <div className="rounded-xl border border-[#D9DEE5]/80 bg-[#F7F7F4]/60 p-3">
                  <span className="font-mono text-[10px] font-bold uppercase text-[#667085]">
                    CONTRIBUTOR NAME
                  </span>
                  <p className="font-bold text-[#081C2C] text-sm mt-0.5">
                    {uploadedByName}
                  </p>
                </div>

                <div className="rounded-xl border border-[#D9DEE5]/80 bg-[#F7F7F4]/60 p-3">
                  <span className="font-mono text-[10px] font-bold uppercase text-[#667085]">
                    EXAMINATION YEAR & TYPE
                  </span>
                  <p className="font-bold text-[#081C2C] text-sm mt-0.5">
                    {year} - {examType}
                  </p>
                </div>

                {note && (
                  <div className="sm:col-span-2 rounded-xl border border-[#D9DEE5]/80 bg-[#F7F7F4]/60 p-3">
                    <span className="font-mono text-[10px] font-bold uppercase text-[#667085]">
                      ADDITIONAL NOTE
                    </span>
                    <p className="text-[#081C2C] text-sm mt-0.5">
                      {note}
                    </p>
                  </div>
                )}
              </div>
            </div>

            {/* Security Verification & Final Submit */}
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-xl border border-blue-200 bg-blue-50/50 p-4 text-xs text-[#081C2C]">
                <CheckCircle2 className="h-4 w-4 text-[#2563EB] shrink-0 mt-0.5" />
                <p className="leading-relaxed">
                  <span className="font-bold text-[#081C2C]">Archive Submission: </span>
                  Your question paper will be submitted to the question bank archive. Maintainers verify page readability and syllabus alignment to keep the repository accurate for all students.
                </p>
              </div>

              {/* Turnstile Security Check */}
              {turnstileToken ? (
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5 text-xs text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                  <span className="font-medium">Human verification completed. Ready for archive submission.</span>
                </div>
              ) : (
                <TurnstileWidget
                  action="upload"
                  onSuccess={handleTurnstileSuccess}
                  onExpire={handleTurnstileExpire}
                />
              )}

              {status === "error" && normalizedError && (
                <HumanErrorAlert
                  error={normalizedError}
                  onRetry={normalizedError.canRetry ? () => handleFinalSubmit() : undefined}
                  onDismiss={() => {
                    setNormalizedError(null);
                    setStatus("idle");
                  }}
                />
              )}

              <div className="flex items-center justify-between gap-4 pt-2">
                <button
                  type="button"
                  onClick={() => setCurrentStep(3)}
                  disabled={status === "submitting"}
                  className="flex h-12 items-center justify-center gap-2 rounded-xl border border-[#D9DEE5] bg-white px-6 font-mono text-xs font-bold uppercase tracking-wider text-[#081C2C] shadow-2xs hover:bg-[#F7F7F4] transition-all cursor-pointer disabled:opacity-50"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Back</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleFinalSubmit()}
                  disabled={
                    status === "submitting" ||
                    duplicateWarning.exists ||
                    !turnstileToken ||
                    settings.maintenanceMode
                  }
                  className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[#081C2C] px-6 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-paper hover:bg-[#2563EB] transition-all duration-150 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                >
                  <FileUp className="h-4 w-4" />
                  <span>
                    {settings.maintenanceMode
                      ? "UPLOADS PAUSED (MAINTENANCE)"
                      : status === "submitting"
                      ? submitProgressText || "SUBMITTING QUESTION PAPER..."
                      : "SUBMIT QUESTION PAPER"}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}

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
