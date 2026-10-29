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
  ShieldCheck,
  Sparkles,
  Trash2,
  User,
  X,
} from "lucide-react";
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
    if (paramVal && collegesQuery.data && collegesQuery.data.length > 0) {
      const match = collegesQuery.data.find(
        (c) =>
          c.id.toLowerCase() === paramVal ||
          c.slug.toLowerCase() === paramVal ||
          c.code?.toLowerCase() === paramVal ||
          c.shortName?.toLowerCase() === paramVal
      );
      if (match && collegeId !== match.id) {
        setCollegeId(match.id);
      }
    }
  }, [collegesQuery.data, collegeId, params]);

  // 2. Degree Types: strictly scoped to the selected college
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

  // If a URL parameter for course was provided, resolve its cascading degree & stream and canonical course slug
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
      if (!courseType && matchedCourse.courseTypeId) {
        setCourseType(matchedCourse.courseTypeId);
      }
      if (!subjectType && matchedCourse.subjectTypeId) {
        setSubjectType(matchedCourse.subjectTypeId);
      }
      const canonicalCourseVal = matchedCourse.slug || matchedCourse.id;
      if (course !== canonicalCourseVal) {
        setCourse(canonicalCourseVal);
      }
    }
  }, [coursesQuery.data, courseType, subjectType, course, params]);

  // 5. Semesters: dynamically loaded for the selected course
  const semestersQuery = useQuery(
    () => (course ? getSemesters(course, collegeId) : Promise.resolve([])),
    [course, collegeId]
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
      e.files = "Please wait for pages to finish WebP conversion & uploading to R2.";
    } else if (!isStep1AllPagesReady) {
      e.files = "Pages are still being processed. Please wait for them to finish.";
    } else {
      const errorPage = managedPages.find((p) => p.status === "error");
      if (errorPage) {
        e.files =
          errorPage.errorMessage ||
          "One or more pages failed to process. Please retry or remove them.";
      }
    }
    setErrors((prev) => ({ ...prev, ...e }));
    return Object.keys(e).length === 0;
  };

  const validateStep2 = () => {
    const e: Errors = {};
    if (!collegeId) {
      e.college = "College selection is required.";
    }
    if (!courseType) {
      e.courseType = "Degree type is required.";
    }
    const availableStreams = streamsQuery.data ?? [];
    if (availableStreams.length > 0 && !subjectType) {
      e.subjectType = "Stream / category is required.";
    }
    if (!course) {
      e.course = "Course programme is required.";
    }
    if (!semester) {
      e.semester = "Semester selection is required.";
    }

    const trimmedPaperName = paperName.trim();
    if (!trimmedPaperName) {
      e.paperName = "Paper name is required.";
    } else if (trimmedPaperName.length < 2) {
      e.paperName = "At least 2 characters required.";
    } else if (trimmedPaperName.length > 150) {
      e.paperName = "Max 150 characters allowed.";
    }

    const trimmedCode = paperCode.trim();
    if (trimmedCode.length > 50) {
      e.paperCode = "Max 50 characters allowed.";
    }

    setErrors((prev) => ({ ...prev, ...e }));
    return Object.keys(e).length === 0;
  };

  const validateStep3 = () => {
    const e: Errors = {};
    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      e.title = "Question paper title is required.";
    } else if (trimmedTitle.length < 3) {
      e.title = "At least 3 characters required.";
    }

    const trimmedName = uploadedByName.trim();
    if (!trimmedName) {
      e.uploadedByName = "Your name is required.";
    } else if (trimmedName.length < 2) {
      e.uploadedByName = "At least 2 characters required.";
    } else if (trimmedName.length > 100) {
      e.uploadedByName = "Max 100 characters allowed.";
    }

    if (!year) e.year = "Exam year is required.";
    if (!examType) e.examType = "Exam type is required.";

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
    }
  };

  const handleGoToStep = (targetStep: 1 | 2 | 3 | 4) => {
    if (targetStep === currentStep) return;
    if (targetStep < currentStep) {
      setCurrentStep(targetStep);
      return;
    }
    // Jumping forward requires validating earlier steps
    if (currentStep === 1 && (!canContinueStep1 || !validateStep1())) return;
    if (currentStep === 2 && !validateStep2()) return;
    if (currentStep === 3 && !validateStep3()) return;
    setCurrentStep(targetStep);
  };

  // Final Submission Pipeline
  const handleFinalSubmit = async (ev?: FormEvent) => {
    if (ev) ev.preventDefault();

    if (!validateStep1() || !validateStep2() || !validateStep3()) {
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
        setTurnstileToken("");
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
      setTurnstileToken("");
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
    { number: 1, title: "Paper Files", shortTitle: "Files" },
    { number: 2, title: "Academic Course", shortTitle: "Course" },
    { number: 3, title: "Paper Details", shortTitle: "Details" },
    { number: 4, title: "Review & Submit", shortTitle: "Review" },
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

      <Container className="max-w-4xl py-8 sm:py-12 pb-28 sm:pb-16">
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

        {/* LOCKED WIZARD SHELL (STRICT ZERO-LAYOUT-SHIFT APP FRAME) */}
        <div className="w-full rounded-3xl border border-[#D9DEE5] bg-white shadow-paper overflow-hidden flex flex-col">
          {/* 1. LOCKED WIZARD HEADER & PROGRESS STEPPER */}
          <header className="border-b border-[#D9DEE5] bg-[#F7F7F4] p-5 sm:p-6 shrink-0 relative">
            <div className="flex items-center justify-between gap-4 mb-4">
              <div className="inline-flex items-center gap-2 font-mono text-[11px] font-bold text-[#081C2C]">
                <span className="text-[#2563EB]">●</span>
                <span>MPC QUESTIONS ARCHIVE</span>
                <span className="text-[#CBD5E1]">|</span>
                <span className="text-[#667085]">INGESTION PIPELINE</span>
              </div>
              <div className="font-mono text-xs font-bold text-[#2563EB] bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-md">
                STEP {currentStep} OF 4
              </div>
            </div>

            {/* Desktop & Tablet Stepper */}
            <nav aria-label="Upload progress" className="relative">
              {/* Connecting progress track */}
              <div className="absolute top-[18px] left-6 right-6 h-1 bg-[#E2E8F0] -z-0">
                <div
                  className="h-full bg-gradient-to-r from-blue-600 via-[#2563EB] to-indigo-600 transition-all duration-300 rounded-full"
                  style={{
                    width:
                      currentStep === 1
                        ? "0%"
                        : currentStep === 2
                        ? "33.3%"
                        : currentStep === 3
                        ? "66.6%"
                        : "100%",
                  }}
                />
              </div>

              <ol className="relative z-10 flex items-center justify-between">
                {wizardSteps.map((s) => {
                  const isCurrent = currentStep === s.number;
                  const isCompleted = currentStep > s.number;
                  const canClick = s.number < currentStep;

                  return (
                    <li key={s.number} className="flex-1 flex justify-center first:justify-start last:justify-end">
                      <button
                        type="button"
                        disabled={!canClick}
                        onClick={() => handleGoToStep(s.number as 1 | 2 | 3 | 4)}
                        className={cn(
                          "group flex flex-col items-center gap-1.5 transition-all text-center",
                          canClick ? "cursor-pointer" : "cursor-default"
                        )}
                      >
                        <div
                          className={cn(
                            "grid h-9 w-9 place-items-center rounded-xl font-mono text-xs font-bold transition-all duration-200 border",
                            isCompleted
                              ? "bg-[#081C2C] text-white border-[#081C2C] shadow-xs"
                              : isCurrent
                              ? "bg-[#2563EB] text-white border-blue-600 ring-4 ring-blue-500/20 shadow-md scale-105"
                              : "bg-white text-[#667085] border-[#D9DEE5]"
                          )}
                        >
                          {isCompleted ? <Check className="h-4 w-4" /> : <span>{s.number}</span>}
                        </div>
                        <span
                          className={cn(
                            "font-mono text-[11px] font-bold uppercase tracking-wider hidden sm:inline whitespace-nowrap",
                            isCurrent
                              ? "text-[#2563EB]"
                              : isCompleted
                              ? "text-[#081C2C]"
                              : "text-[#94A3B8]"
                          )}
                        >
                          {s.title}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </nav>
          </header>

          {/* 2. LOCKED WORKSPACE VIEWPORT (Height locked: exactly 540px on Desktop, smooth internal scroll) */}
          <main className="h-[520px] sm:h-[540px] overflow-y-auto px-5 py-5 sm:px-8 sm:py-6 relative scrollbar-thin bg-white">
            <AnimatePresence mode="wait">
              {/* SEGMENT 1: UPLOAD QUESTION PAPER */}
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
                        Upload Question Paper Pages
                      </h2>
                    </div>
                    <span className="font-mono text-xs text-[#667085] bg-[#F7F7F4] border border-[#D9DEE5] px-2.5 py-1 rounded-lg">
                      JPG, PNG, WEBP
                    </span>
                  </div>

                  {/* Upgraded In-Place Morphing Dropzone (Exact 260px Height) */}
                  <UploadDropzone
                    pages={managedPages}
                    onAddFiles={handleAddFiles}
                    onRemovePage={handleRemovePage}
                    onMovePage={handleMovePage}
                    onRetryPage={handleRetryPage}
                    onPreviewPage={(idx) => setActiveInspectIndex(idx)}
                    onClearAll={handleClearAllPages}
                    error={errors.files}
                    isProcessing={status === "submitting"}
                  />

                  {/* Reserved Fixed-Height Turnstile Slot (Exact 72px) */}
                  <div className="h-[72px] w-full rounded-2xl border border-[#D9DEE5] bg-[#F7F7F4]/60 flex items-center justify-center p-2 overflow-hidden">
                    {isStep1Verified ? (
                      <div className="flex items-center justify-center gap-2 text-xs font-semibold text-emerald-800">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                        <span>Security Check Verified (Cloudflare Turnstile)</span>
                      </div>
                    ) : (
                      <TurnstileWidget
                        action="upload"
                        onSuccess={handleTurnstileSuccess}
                        onExpire={handleTurnstileExpire}
                      />
                    )}
                  </div>
                </motion.div>
              )}

              {/* SEGMENT 2: ACADEMIC & COURSE CLASSIFICATION */}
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
                    <div>
                      <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#2563EB]">
                        SEGMENT 2 OF 4
                      </span>
                      <h2 className="text-base sm:text-lg font-extrabold text-[#081C2C] tracking-tight">
                        Academic &amp; Course Classification
                      </h2>
                    </div>
                    <span className="font-mono text-xs text-[#2563EB] font-bold bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-lg">
                      Syllabus Filter
                    </span>
                  </div>

                  {/* Strict 2-Column CSS Grid with Pre-Reserved Header Rows */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-3.5">
                    {/* 1. College */}
                    <div className="flex flex-col">
                      <div className="h-5 flex items-center justify-between mb-1.5">
                        <label className="block text-xs font-mono font-bold uppercase tracking-wider text-[#081C2C]">
                          1. College *
                        </label>
                        <div className="h-5 flex items-center justify-end shrink-0 pl-2">
                          {errors.college ? (
                            <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-red-600 bg-red-50 border border-red-200 px-1.5 py-0.5 rounded animate-fadeIn">
                              <AlertCircle className="h-3 w-3" />
                              <span className="truncate max-w-[140px]">{errors.college}</span>
                            </span>
                          ) : (
                            <span className="font-mono text-[10px] text-[#98A2B3]">Required</span>
                          )}
                        </div>
                      </div>
                      <SelectDropdown
                        label=""
                        value={collegeId}
                        options={collegeOptions}
                        onChange={handleCollegeChange}
                        searchable
                      />
                    </div>

                    {/* 2. Degree Type */}
                    <div className="flex flex-col">
                      <div className="h-5 flex items-center justify-between mb-1.5">
                        <label className="block text-xs font-mono font-bold uppercase tracking-wider text-[#081C2C]">
                          2. Degree Type *
                        </label>
                        <div className="h-5 flex items-center justify-end shrink-0 pl-2">
                          {errors.courseType ? (
                            <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-red-600 bg-red-50 border border-red-200 px-1.5 py-0.5 rounded animate-fadeIn">
                              <AlertCircle className="h-3 w-3" />
                              <span className="truncate max-w-[140px]">{errors.courseType}</span>
                            </span>
                          ) : (
                            <span className="font-mono text-[10px] text-[#98A2B3]">Required</span>
                          )}
                        </div>
                      </div>
                      <SelectDropdown
                        label=""
                        value={courseType}
                        options={courseTypeOptions}
                        onChange={handleCourseTypeChange}
                        disabled={!collegeId}
                      />
                    </div>

                    {/* 3. Stream / Category */}
                    <div className="flex flex-col">
                      <div className="h-5 flex items-center justify-between mb-1.5">
                        <label className="block text-xs font-mono font-bold uppercase tracking-wider text-[#081C2C]">
                          3. Stream / Category *
                        </label>
                        <div className="h-5 flex items-center justify-end shrink-0 pl-2">
                          {errors.subjectType ? (
                            <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-red-600 bg-red-50 border border-red-200 px-1.5 py-0.5 rounded animate-fadeIn">
                              <AlertCircle className="h-3 w-3" />
                              <span className="truncate max-w-[140px]">{errors.subjectType}</span>
                            </span>
                          ) : (
                            <span className="font-mono text-[10px] text-[#98A2B3]">Required</span>
                          )}
                        </div>
                      </div>
                      <SelectDropdown
                        label=""
                        value={subjectType}
                        options={subjectTypeOptions}
                        onChange={handleSubjectTypeChange}
                        disabled={!collegeId || !courseType}
                      />
                    </div>

                    {/* 4. Course / Programme */}
                    <div className="flex flex-col">
                      <div className="h-5 flex items-center justify-between mb-1.5">
                        <label className="block text-xs font-mono font-bold uppercase tracking-wider text-[#081C2C]">
                          4. Course Programme *
                        </label>
                        <div className="h-5 flex items-center justify-end shrink-0 pl-2">
                          {errors.course ? (
                            <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-red-600 bg-red-50 border border-red-200 px-1.5 py-0.5 rounded animate-fadeIn">
                              <AlertCircle className="h-3 w-3" />
                              <span className="truncate max-w-[140px]">{errors.course}</span>
                            </span>
                          ) : (
                            <span className="font-mono text-[10px] text-[#98A2B3]">Required</span>
                          )}
                        </div>
                      </div>
                      <SelectDropdown
                        label=""
                        value={course}
                        options={courseOptions}
                        onChange={handleCourseChange}
                        searchable
                        disabled={!collegeId}
                      />
                    </div>

                    {/* 5. Semester * with 100% Clickable Tactile Chips (Span 2) */}
                    <div className="sm:col-span-2 flex flex-col">
                      <div className="h-5 flex items-center justify-between mb-1.5">
                        <label className="block text-xs font-mono font-bold uppercase tracking-wider text-[#081C2C]">
                          5. Semester (Term) *
                        </label>
                        <div className="h-5 flex items-center justify-end shrink-0 pl-2">
                          {errors.semester ? (
                            <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-red-600 bg-red-50 border border-red-200 px-1.5 py-0.5 rounded animate-fadeIn">
                              <AlertCircle className="h-3 w-3" />
                              <span className="truncate max-w-[140px]">{errors.semester}</span>
                            </span>
                          ) : semester ? (
                            <span className="font-mono text-[10px] font-bold text-[#2563EB]">
                              Semester {semester} Selected
                            </span>
                          ) : (
                            <span className="font-mono text-[10px] text-[#98A2B3]">Tap a semester pill</span>
                          )}
                        </div>
                      </div>

                      {/* Tactile 8-Pill Matrix (100% Full-Surface Clickable) */}
                      <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5">
                        {Array.from({ length: 8 }, (_, i) => i + 1).map((semNum) => {
                          const valStr = String(semNum);
                          const isSelected = semester === valStr;
                          return (
                            <button
                              key={semNum}
                              type="button"
                              onClick={() => {
                                setSemester(valStr);
                                const sObj = (semestersQuery.data ?? []).find(
                                  (item) => item.semesterNumber === semNum
                                );
                                setSemesterId(sObj?.id || "");
                                if (errors.semester) {
                                  setErrors((prev) => ({ ...prev, semester: undefined }));
                                }
                              }}
                              className={cn(
                                "h-10 w-full rounded-xl border font-mono text-xs font-bold transition-all cursor-pointer flex items-center justify-center select-none",
                                isSelected
                                  ? "bg-[#2563EB] text-white border-blue-600 shadow-xs ring-2 ring-blue-500/20"
                                  : "bg-[#F7F7F4] hover:bg-white text-[#081C2C] border-[#D9DEE5] hover:border-[#2563EB]"
                              )}
                            >
                              Sem {semNum}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* 6. Paper / Subject Name */}
                    <div className="flex flex-col">
                      <div className="h-5 flex items-center justify-between mb-1.5">
                        <label className="block text-xs font-mono font-bold uppercase tracking-wider text-[#081C2C]">
                          6. Subject Name *
                        </label>
                        <div className="h-5 flex items-center justify-end shrink-0 pl-2">
                          {errors.paperName ? (
                            <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-red-600 bg-red-50 border border-red-200 px-1.5 py-0.5 rounded animate-fadeIn">
                              <AlertCircle className="h-3 w-3" />
                              <span className="truncate max-w-[140px]">{errors.paperName}</span>
                            </span>
                          ) : (
                            <span className="font-mono text-[10px] text-[#98A2B3]">Required</span>
                          )}
                        </div>
                      </div>
                      <input
                        type="text"
                        value={paperName}
                        onChange={(e) => {
                          setPaperName(e.target.value);
                          if (errors.paperName) {
                            setErrors((prev) => ({ ...prev, paperName: undefined }));
                          }
                        }}
                        placeholder="e.g. Operating Systems, Financial Accounting"
                        className="h-11 w-full rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] px-3.5 text-xs font-semibold text-[#081C2C] placeholder:text-[#98A2B3] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#2563EB] transition-colors"
                      />
                    </div>

                    {/* 7. Paper Code */}
                    <div className="flex flex-col">
                      <div className="h-5 flex items-center justify-between mb-1.5">
                        <label className="block text-xs font-mono font-bold uppercase tracking-wider text-[#081C2C]">
                          7. Paper Code (Optional)
                        </label>
                        <div className="h-5 flex items-center justify-end shrink-0 pl-2">
                          <span className="font-mono text-[10px] text-[#98A2B3]">Optional</span>
                        </div>
                      </div>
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
                        className="h-11 w-full rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] px-3.5 font-mono text-xs font-semibold text-[#081C2C] placeholder:text-[#98A2B3] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#2563EB] transition-colors"
                      />
                    </div>
                  </div>
                </motion.div>
              )}

              {/* SEGMENT 3: EXAMINATION & CONTRIBUTOR DETAILS */}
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
                    <div>
                      <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#2563EB]">
                        SEGMENT 3 OF 4
                      </span>
                      <h2 className="text-base sm:text-lg font-extrabold text-[#081C2C] tracking-tight">
                        Examination &amp; Contributor Details
                      </h2>
                    </div>
                    <span className="font-mono text-xs text-[#2563EB] font-bold bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-lg">
                      Metadata
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-3.5">
                    {/* 1. Paper Title (Span 2) */}
                    <div className="sm:col-span-2 flex flex-col">
                      <div className="h-5 flex items-center justify-between mb-1.5">
                        <label className="block text-xs font-mono font-bold uppercase tracking-wider text-[#081C2C]">
                          1. Question Paper Title *
                        </label>
                        <div className="h-5 flex items-center justify-end shrink-0 pl-2">
                          {errors.title ? (
                            <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-red-600 bg-red-50 border border-red-200 px-1.5 py-0.5 rounded animate-fadeIn">
                              <AlertCircle className="h-3 w-3" />
                              <span className="truncate max-w-[180px]">{errors.title}</span>
                            </span>
                          ) : (
                            <span className="font-mono text-[10px] text-[#98A2B3]">Auto-Generated</span>
                          )}
                        </div>
                      </div>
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
                        className="h-11 w-full rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] px-3.5 text-xs font-semibold text-[#081C2C] placeholder:text-[#98A2B3] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#2563EB] transition-colors"
                      />
                    </div>

                    {/* 2. Contributor Name */}
                    <div className="flex flex-col">
                      <div className="h-5 flex items-center justify-between mb-1.5">
                        <label className="block text-xs font-mono font-bold uppercase tracking-wider text-[#081C2C]">
                          2. Your Name (Contributor) *
                        </label>
                        <div className="h-5 flex items-center justify-end shrink-0 pl-2">
                          {errors.uploadedByName ? (
                            <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-red-600 bg-red-50 border border-red-200 px-1.5 py-0.5 rounded animate-fadeIn">
                              <AlertCircle className="h-3 w-3" />
                              <span className="truncate max-w-[140px]">{errors.uploadedByName}</span>
                            </span>
                          ) : (
                            <span className="font-mono text-[10px] text-[#98A2B3]">Public Attribution</span>
                          )}
                        </div>
                      </div>
                      <input
                        type="text"
                        value={uploadedByName}
                        onChange={(e) => {
                          setUploadedByName(e.target.value);
                          if (errors.uploadedByName) {
                            setErrors((prev) => ({ ...prev, uploadedByName: undefined }));
                          }
                        }}
                        placeholder="e.g. Priya Sharma, Rahul Sahu"
                        className="h-11 w-full rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] px-3.5 text-xs text-[#081C2C] placeholder:text-[#98A2B3] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#2563EB] transition-colors"
                      />
                    </div>

                    {/* 3. Additional Note */}
                    <div className="flex flex-col">
                      <div className="h-5 flex items-center justify-between mb-1.5">
                        <label className="block text-xs font-mono font-bold uppercase tracking-wider text-[#081C2C]">
                          3. Additional Note (Optional)
                        </label>
                        <div className="h-5 flex items-center justify-end shrink-0 pl-2">
                          <span className="font-mono text-[10px] text-[#98A2B3]">Optional</span>
                        </div>
                      </div>
                      <input
                        type="text"
                        value={note}
                        onChange={(e) => setNote(e.target.value)}
                        placeholder="e.g. Morning Session, Model Syllabus"
                        className="h-11 w-full rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] px-3.5 text-xs text-[#081C2C] placeholder:text-[#98A2B3] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#2563EB] transition-colors"
                      />
                    </div>

                    {/* 4. Exam Year with 100% Clickable Tactile Chips */}
                    <div className="flex flex-col">
                      <div className="h-5 flex items-center justify-between mb-1.5">
                        <label className="block text-xs font-mono font-bold uppercase tracking-wider text-[#081C2C]">
                          4. Exam Year *
                        </label>
                        <div className="h-5 flex items-center justify-end shrink-0 pl-2">
                          {errors.year ? (
                            <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-red-600 bg-red-50 border border-red-200 px-1.5 py-0.5 rounded animate-fadeIn">
                              <AlertCircle className="h-3 w-3" />
                              <span className="truncate max-w-[120px]">{errors.year}</span>
                            </span>
                          ) : (
                            <span className="font-mono text-[10px] text-[#98A2B3]">Tap year pill</span>
                          )}
                        </div>
                      </div>
                      <div className="grid grid-cols-4 gap-1.5">
                        {YEARS.slice(0, 8).map((y) => {
                          const yStr = String(y);
                          const isSelected = year === yStr;
                          return (
                            <button
                              key={y}
                              type="button"
                              onClick={() => {
                                setYear(yStr);
                                if (errors.year) {
                                  setErrors((prev) => ({ ...prev, year: undefined }));
                                }
                              }}
                              className={cn(
                                "h-10 w-full rounded-xl border font-mono text-xs font-bold transition-all cursor-pointer flex items-center justify-center select-none",
                                isSelected
                                  ? "bg-[#2563EB] text-white border-blue-600 shadow-xs ring-2 ring-blue-500/20"
                                  : "bg-[#F7F7F4] hover:bg-white text-[#081C2C] border-[#D9DEE5] hover:border-[#2563EB]"
                              )}
                            >
                              {y}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* 5. Exam Type with 100% Clickable Tactile Chips */}
                    <div className="flex flex-col">
                      <div className="h-5 flex items-center justify-between mb-1.5">
                        <label className="block text-xs font-mono font-bold uppercase tracking-wider text-[#081C2C]">
                          5. Exam Type *
                        </label>
                        <div className="h-5 flex items-center justify-end shrink-0 pl-2">
                          {errors.examType ? (
                            <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-red-600 bg-red-50 border border-red-200 px-1.5 py-0.5 rounded animate-fadeIn">
                              <AlertCircle className="h-3 w-3" />
                              <span className="truncate max-w-[120px]">{errors.examType}</span>
                            </span>
                          ) : (
                            <span className="font-mono text-[10px] text-[#98A2B3]">Tap type pill</span>
                          )}
                        </div>
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        {["Regular", "Back", "Mid-Sem", "Improvement"].map((et) => {
                          const isSelected = examType === et;
                          return (
                            <button
                              key={et}
                              type="button"
                              onClick={() => {
                                setExamType(et);
                                if (errors.examType) {
                                  setErrors((prev) => ({ ...prev, examType: undefined }));
                                }
                              }}
                              className={cn(
                                "h-10 w-full rounded-xl border text-xs font-bold transition-all cursor-pointer flex items-center justify-center select-none",
                                isSelected
                                  ? "bg-[#2563EB] text-white border-blue-600 shadow-xs ring-2 ring-blue-500/20"
                                  : "bg-[#F7F7F4] hover:bg-white text-[#081C2C] border-[#D9DEE5] hover:border-[#2563EB]"
                              )}
                            >
                              {et}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  </div>

                  {/* Duplicate Question Paper Warning Banner */}
                  {duplicateWarning.exists && (
                    <div className="flex items-start gap-3 rounded-xl border border-red-300 bg-red-50 p-3 text-xs text-red-900 mt-2">
                      <AlertCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-bold text-xs">Duplicate Question Paper Detected</p>
                        <p className="mt-0.5 leading-relaxed text-[11px]">
                          A question paper for this subject, year ({year}), and exam type ({examType}) has already been archived.
                        </p>
                        {duplicateWarning.existingId && (
                          <Link
                            to={`/questions/${duplicateWarning.existingId}`}
                            target="_blank"
                            className="mt-1 inline-flex items-center gap-1 font-semibold text-red-700 underline text-[11px]"
                          >
                            <span>View existing archived paper</span>
                            <ArrowRight className="h-3 w-3" />
                          </Link>
                        )}
                      </div>
                    </div>
                  )}
                </motion.div>
              )}

              {/* SEGMENT 4: ARCHIVE VERIFICATION TICKET & REVIEW */}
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
                    <div>
                      <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[#2563EB]">
                        SEGMENT 4 OF 4
                      </span>
                      <h2 className="text-base sm:text-lg font-extrabold text-[#081C2C] tracking-tight">
                        Archive Verification Ticket
                      </h2>
                    </div>
                    <span className="font-mono text-[11px] text-[#667085] bg-[#F7F7F4] border border-[#D9DEE5] px-2 py-0.5 rounded">
                      SESSION {paperSessionId.slice(0, 6)}
                    </span>
                  </div>

                  {/* High-Craft Boarding-Pass Verification Summary */}
                  <div className="rounded-2xl border border-[#D9DEE5] bg-[#F7F7F4] p-4.5 space-y-4">
                    {/* 2x3 Metadata Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs font-mono">
                      <div className="rounded-xl border border-[#D9DEE5] bg-white p-2.5">
                        <span className="text-[#667085] block text-[10px] font-bold uppercase">COLLEGE</span>
                        <span className="font-bold text-[#081C2C] truncate block mt-0.5">
                          {selectedCollegeObj?.shortName || selectedCollegeObj?.name || "College"}
                        </span>
                      </div>

                      <div className="rounded-xl border border-[#D9DEE5] bg-white p-2.5">
                        <span className="text-[#667085] block text-[10px] font-bold uppercase">PROGRAMME</span>
                        <span className="font-bold text-[#081C2C] truncate block mt-0.5">
                          {selectedCourseObj?.name || course}
                        </span>
                      </div>

                      <div className="rounded-xl border border-[#D9DEE5] bg-white p-2.5">
                        <span className="text-[#667085] block text-[10px] font-bold uppercase">SEMESTER</span>
                        <span className="font-bold text-[#2563EB] block mt-0.5">
                          Semester {semester}
                        </span>
                      </div>

                      <div className="rounded-xl border border-[#D9DEE5] bg-white p-2.5">
                        <span className="text-[#667085] block text-[10px] font-bold uppercase">EXAM CYCLE</span>
                        <span className="font-bold text-[#081C2C] block mt-0.5">
                          {year} · {examType}
                        </span>
                      </div>

                      <div className="rounded-xl border border-[#D9DEE5] bg-white p-2.5">
                        <span className="text-[#667085] block text-[10px] font-bold uppercase">CONTRIBUTOR</span>
                        <span className="font-bold text-[#081C2C] truncate block mt-0.5">
                          {uploadedByName}
                        </span>
                      </div>

                      <div className="rounded-xl border border-[#D9DEE5] bg-white p-2.5">
                        <span className="text-[#667085] block text-[10px] font-bold uppercase">ATTACHED PAGES</span>
                        <span className="font-bold text-emerald-600 block mt-0.5">
                          {managedPages.length} Pages Verified
                        </span>
                      </div>
                    </div>

                    {/* Paper Title Banner */}
                    <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-3">
                      <span className="font-mono text-[10px] font-bold uppercase text-[#2563EB] block">
                        FINAL REPOSITORY TITLE
                      </span>
                      <p className="font-bold text-[#081C2C] text-sm mt-0.5">
                        {title}
                      </p>
                    </div>

                    {/* Clickable Page Thumbnails Strip (100% Clickable to Inspect) */}
                    <div>
                      <div className="flex items-center justify-between mb-2">
                        <span className="font-mono text-[11px] font-bold text-[#081C2C] uppercase">
                          Attached Pages ({managedPages.length})
                        </span>
                        <button
                          type="button"
                          onClick={() => setCurrentStep(1)}
                          className="font-mono text-[11px] font-bold text-[#2563EB] hover:underline cursor-pointer"
                        >
                          Modify Pages
                        </button>
                      </div>

                      <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-thin">
                        {managedPages.map((page, idx) => (
                          <button
                            key={page.id}
                            type="button"
                            onClick={() => setActiveInspectIndex(idx)}
                            className="w-14 h-18 shrink-0 rounded-lg border border-[#D9DEE5] bg-white overflow-hidden relative group cursor-pointer shadow-2xs hover:border-[#2563EB]"
                            title={`Inspect Page ${idx + 1}`}
                          >
                            <img
                              src={page.previewUrl || ""}
                              alt={`Page ${idx + 1}`}
                              className="h-full w-full object-cover"
                            />
                            <div className="absolute inset-x-0 bottom-0 bg-black/70 p-0.5 text-center">
                              <span className="font-mono text-[8px] font-bold text-white">
                                P{idx + 1}
                              </span>
                            </div>
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* Submission Error Banner */}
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
                </motion.div>
              )}
            </AnimatePresence>
          </main>

          {/* 3. LOCKED FOOTER ACTION BAR (Pinned at exact coordinates across all 4 steps) */}
          <footer className="border-t border-[#D9DEE5] bg-[#F7F7F4] px-5 py-3.5 sm:px-8 sm:py-4 flex items-center justify-between gap-4 shrink-0">
            <div className="flex items-center gap-3">
              {currentStep > 1 ? (
                <button
                  type="button"
                  onClick={() => setCurrentStep((prev) => (prev > 1 ? ((prev - 1) as any) : prev))}
                  disabled={status === "submitting"}
                  className="h-11 min-w-[110px] sm:min-w-[130px] rounded-xl border border-[#D9DEE5] bg-white text-[#081C2C] font-mono text-xs font-bold uppercase tracking-wider shadow-2xs hover:bg-slate-100 transition-all cursor-pointer flex items-center justify-center gap-1.5 disabled:opacity-50"
                >
                  <ArrowLeft className="h-4 w-4" />
                  <span>Back</span>
                </button>
              ) : (
                <div className="h-11 min-w-[110px] sm:min-w-[130px] invisible" />
              )}

              <div className="hidden sm:flex items-center gap-2 font-mono text-xs text-[#667085]">
                <span className="font-bold text-[#081C2C]">STEP {currentStep}/4</span>
                <span>•</span>
                <span>{wizardSteps[currentStep - 1].shortTitle}</span>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {/* Step 1 Primary CTA */}
              {currentStep === 1 && (
                <button
                  type="button"
                  onClick={handleContinueStep1}
                  disabled={!canContinueStep1}
                  className={cn(
                    "h-11 min-w-[200px] sm:min-w-[250px] rounded-xl px-5 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-paper transition-all cursor-pointer flex items-center justify-center gap-2 tabular-nums",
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
                  ) : !isStep1Verified ? (
                    <>
                      <ShieldCheck className="h-4 w-4 text-amber-300" />
                      <span>Complete Security Check</span>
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

              {/* Step 2 Primary CTA */}
              {currentStep === 2 && (
                <button
                  type="button"
                  onClick={handleContinueStep2}
                  className="h-11 min-w-[200px] sm:min-w-[250px] rounded-xl bg-[#081C2C] hover:bg-[#2563EB] px-5 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-paper transition-all cursor-pointer flex items-center justify-center gap-2 tabular-nums"
                >
                  <span>Continue to Details</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}

              {/* Step 3 Primary CTA */}
              {currentStep === 3 && (
                <button
                  type="button"
                  onClick={handleContinueStep3}
                  disabled={duplicateWarning.exists}
                  className="h-11 min-w-[200px] sm:min-w-[250px] rounded-xl bg-[#081C2C] hover:bg-[#2563EB] px-5 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-paper transition-all cursor-pointer flex items-center justify-center gap-2 tabular-nums disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <span>Review Submission</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}

              {/* Step 4 Primary CTA */}
              {currentStep === 4 && (
                <button
                  type="button"
                  onClick={() => handleFinalSubmit()}
                  disabled={
                    status === "submitting" ||
                    duplicateWarning.exists ||
                    !turnstileToken ||
                    settings.maintenanceMode
                  }
                  className="h-11 min-w-[200px] sm:min-w-[250px] rounded-xl bg-[#081C2C] hover:bg-[#2563EB] px-5 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-paper transition-all cursor-pointer flex items-center justify-center gap-2 tabular-nums disabled:opacity-50 disabled:cursor-not-allowed"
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
              ) : !isStep1Verified ? (
                <>
                  <ShieldCheck className="h-4 w-4 text-amber-300" />
                  <span>Security Check</span>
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
            <button
              type="button"
              onClick={() => handleFinalSubmit()}
              disabled={
                status === "submitting" ||
                duplicateWarning.exists ||
                !turnstileToken ||
                settings.maintenanceMode
              }
              className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[#081C2C] px-4 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-paper hover:bg-[#2563EB] transition-all disabled:opacity-50 cursor-pointer"
            >
              <FileUp className="h-4 w-4" />
              <span className="truncate">
                {status === "submitting" ? "SUBMITTING..." : "SUBMIT PAPER"}
              </span>
            </button>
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
