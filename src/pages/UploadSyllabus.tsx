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
  Download,
  Eye,
  FileCheck,
  FileText,
  FileUp,
  GraduationCap,
  Home,
  Layers,
  Loader2,
  Plus,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Trash2,
  UploadCloud,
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
  type ChangeEvent,
} from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { BrandLogo } from "@/components/BrandLogo";
import { Container, Page } from "@/components/Layout";
import { SelectDropdown, type DropdownOption } from "@/components/SelectDropdown";
import { HumanErrorAlert } from "@/components/HumanErrorAlert";
import { TurnstileWidget } from "@/components/TurnstileWidget";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useQuery } from "@/hooks/useQuery";
import { useSiteSettings } from "@/hooks/useSiteSettings";
import { normalizeError, type NormalizedError } from "@/lib/errorHandler";
import {
  getAcademicCategoriesForDegree,
  getColleges,
  getCourses,
  getDegreeTypes,
} from "@/services/api";
import { uploadSyllabus, SyllabusRecord } from "@/services/syllabusService";
import { routes } from "@/config/routes";
import { cn } from "@/utils/cn";

const REGULATION_YEARS = ["2026", "2025", "2024", "2023", "2022", "2021", "2020"];

type Errors = Partial<
  Record<
    | "file"
    | "college"
    | "courseType"
    | "subjectType"
    | "course"
    | "title"
    | "year"
    | "uploadedByName",
    string
  >
>;

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export default function UploadSyllabus() {
  usePageMeta(
    "Upload Course Syllabus | MPC Questions",
    "Contribute official CBCS and NEP course syllabi, curriculum documents, and semester subject schemes to the archive."
  );

  const [params] = useSearchParams();
  const navigate = useNavigate();
  const { settings } = useSiteSettings();
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Wizard Step State: 1 = Upload PDF, 2 = Academic Details, 3 = Syllabus Details, 4 = Review & Submit
  const [currentStep, setCurrentStep] = useState<1 | 2 | 3 | 4>(1);

  // File Ingestion State (ONLY PDF)
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");

  // Academic Classification States
  const [collegeId, setCollegeId] = useState<string>(
    params.get("college") ?? params.get("collegeId") ?? ""
  );
  const [courseType, setCourseType] = useState<string>(params.get("courseType") ?? "");
  const [subjectType, setSubjectType] = useState<string>(params.get("subjectType") ?? "");
  const [course, setCourse] = useState<string>(params.get("course") ?? "");

  // Syllabus Specific Metadata
  const [regulationYear, setRegulationYear] = useState<string>(
    params.get("year") || "2024"
  );
  const [customYear, setCustomYear] = useState("");
  const [isCustomYear, setIsCustomYear] = useState(false);
  const [title, setTitle] = useState("");
  const [userEditedTitle, setUserEditedTitle] = useState(false);
  const [academicSession, setAcademicSession] = useState("");
  const [uploadedByName, setUploadedByName] = useState("");
  const [description, setDescription] = useState("");

  // Form Submission Status
  const [errors, setErrors] = useState<Errors>({});
  const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [normalizedError, setNormalizedError] = useState<NormalizedError | null>(null);
  const [submitProgressText, setSubmitProgressText] = useState("");
  const [createdSyllabus, setCreatedSyllabus] = useState<SyllabusRecord | null>(null);

  // Turnstile Callbacks
  const handleTurnstileSuccess = useCallback((token: string) => {
    setTurnstileToken(token);
    setStatus((prev) => (prev === "error" ? "idle" : prev));
    setNormalizedError(null);
  }, []);

  const handleTurnstileExpire = useCallback(() => {
    setTurnstileToken("");
    setNormalizedError(null);
  }, []);

  // Fetch active colleges
  const collegesQuery = useQuery(getColleges);

  // Resolve URL parameter for college if slug/code passed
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

  // Degree Types scoped to selected college
  const degreeTypesQuery = useQuery(
    () => (collegeId ? getDegreeTypes({ collegeId, isActive: true }) : Promise.resolve([])),
    [collegeId]
  );

  // Streams scoped to college + degree type
  const streamsQuery = useQuery(
    () =>
      collegeId && courseType
        ? getAcademicCategoriesForDegree({ collegeId, courseTypeId: courseType })
        : Promise.resolve([]),
    [collegeId, courseType]
  );

  // Courses scoped to college + degree type + stream
  const coursesQuery = useQuery(
    () =>
      collegeId
        ? getCourses({
            collegeId,
            courseTypeId: courseType || undefined,
            subjectTypeId: subjectType || undefined,
          })
        : Promise.resolve([]),
    [collegeId, courseType, subjectType]
  );

  // Resolve initial course from URL params
  useEffect(() => {
    const cParam = (params.get("course") || "").toLowerCase();
    if (cParam && coursesQuery.data && coursesQuery.data.length > 0 && !course) {
      const match = coursesQuery.data.find(
        (c) =>
          c.id.toLowerCase() === cParam ||
          (c.slug && c.slug.toLowerCase() === cParam) ||
          c.code?.toLowerCase() === cParam
      );
      if (match) {
        setCourse(match.id);
      }
    }
  }, [coursesQuery.data, course, params]);

  // Auto-generate title when course, college, or regulation year changes (format: MCA Syllabus 2025 MPC Autonomous College)
  useEffect(() => {
    if (userEditedTitle) return;
    const selectedCourseObj = (coursesQuery.data ?? []).find(
      (c) => c.id === course || c.slug === course
    );
    const selectedCollegeObj = (collegesQuery.data ?? []).find(
      (col) => col.id === collegeId || col.slug === collegeId
    );
    const activeYear = isCustomYear && customYear.trim() ? customYear.trim() : regulationYear;
    if (selectedCourseObj) {
      const courseName = selectedCourseObj.shortName || selectedCourseObj.name;
      const collegeName = selectedCollegeObj ? selectedCollegeObj.name : "MPC Autonomous College";
      setTitle(`${courseName} Syllabus ${activeYear} ${collegeName}`);
    }
  }, [course, collegeId, regulationYear, customYear, isCustomYear, coursesQuery.data, collegesQuery.data, userEditedTitle]);

  // Dropzone File Validation (ONLY PDF)
  const handleFileDrop = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    const file = files[0];

    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setErrors((prev) => ({
        ...prev,
        file: "Only PDF documents (.pdf) are allowed for syllabus upload.",
      }));
      return;
    }

    if (file.size > 30 * 1024 * 1024) {
      setErrors((prev) => ({
        ...prev,
        file: "Syllabus file size cannot exceed 30MB.",
      }));
      return;
    }

    setSelectedFile(file);
    setErrors((prev) => ({ ...prev, file: undefined }));
  };

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    handleFileDrop(e.target.files);
    e.target.value = "";
  };

  const handleRemoveFile = () => {
    setSelectedFile(null);
    setErrors((prev) => ({ ...prev, file: undefined }));
  };

  // Cascading Selection Handlers
  const handleCollegeChange = (newColId: string) => {
    setCollegeId(newColId);
    setCourseType("");
    setSubjectType("");
    setCourse("");
    setTitle("");
    setUserEditedTitle(false);
    if (errors.college) setErrors((prev) => ({ ...prev, college: undefined }));
    if (errors.courseType) setErrors((prev) => ({ ...prev, courseType: undefined }));
    if (errors.subjectType) setErrors((prev) => ({ ...prev, subjectType: undefined }));
    if (errors.course) setErrors((prev) => ({ ...prev, course: undefined }));
  };

  const handleCourseTypeChange = (newCourseType: string) => {
    setCourseType(newCourseType);
    setSubjectType("");
    setCourse("");
    setTitle("");
    setUserEditedTitle(false);
    if (errors.courseType) setErrors((prev) => ({ ...prev, courseType: undefined }));
    if (errors.subjectType) setErrors((prev) => ({ ...prev, subjectType: undefined }));
    if (errors.course) setErrors((prev) => ({ ...prev, course: undefined }));
  };

  const handleSubjectTypeChange = (newSubjectType: string) => {
    setSubjectType(newSubjectType);
    setCourse("");
    if (errors.subjectType) setErrors((prev) => ({ ...prev, subjectType: undefined }));
    if (errors.course) setErrors((prev) => ({ ...prev, course: undefined }));
  };

  const handleCourseChange = (newCourse: string) => {
    setCourse(newCourse);
    if (errors.course) setErrors((prev) => ({ ...prev, course: undefined }));
  };

  // Step 1 readiness
  const isStep1Verified = Boolean(turnstileToken);
  const canContinueStep1 = Boolean(selectedFile) && isStep1Verified;

  // Step Validations
  const validateStep1 = () => {
    const e: Errors = {};
    if (!selectedFile) {
      e.file = "Please upload an official syllabus document in PDF format.";
    } else if (!isStep1Verified) {
      e.file = "Please complete the security check below before continuing.";
    }
    setErrors((prev) => ({ ...prev, ...e }));
    return Object.keys(e).length === 0;
  };

  const validateStep2 = () => {
    const e: Errors = {};
    if (!collegeId) e.college = "Please select a college.";
    if (!courseType) e.courseType = "Please select a degree type.";
    const availableStreams = streamsQuery.data ?? [];
    if (availableStreams.length > 0 && !subjectType) {
      e.subjectType = "Please select a stream / category.";
    }
    if (!course) e.course = "Please select a course programme.";
    setErrors((prev) => ({ ...prev, ...e }));
    return Object.keys(e).length === 0;
  };

  const validateStep3 = () => {
    const e: Errors = {};
    const activeYear = isCustomYear ? customYear.trim() : regulationYear;
    if (!activeYear || !/^\d{4}$/.test(activeYear)) {
      e.year = "Please select or enter a valid 4-digit regulation year (e.g. 2024).";
    }

    const trimmedTitle = title.trim();
    if (!trimmedTitle) {
      e.title = "Please enter the syllabus document title.";
    } else if (trimmedTitle.length < 3) {
      e.title = "Title must be at least 3 characters.";
    }

    const trimmedName = uploadedByName.trim();
    if (!trimmedName) {
      e.uploadedByName = "Your name is required.";
    } else if (trimmedName.length < 2) {
      e.uploadedByName = "Your name must be at least 2 characters.";
    }

    setErrors((prev) => ({ ...prev, ...e }));
    return Object.keys(e).length === 0;
  };

  // Step Navigation Transitions
  const handleContinueStep1 = () => {
    if (validateStep1()) {
      setErrors((prev) => ({ ...prev, file: undefined }));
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
      }));
      setCurrentStep(3);
    }
  };

  const handleContinueStep3 = () => {
    if (validateStep3()) {
      setErrors((prev) => ({
        ...prev,
        title: undefined,
        year: undefined,
        uploadedByName: undefined,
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
    if (currentStep === 1 && !validateStep1()) return;
    if (currentStep === 2 && !validateStep2()) return;
    if (currentStep === 3 && !validateStep3()) return;
    setCurrentStep(targetStep);
  };

  // Final Submission Handler
  const handleSubmit = async () => {
    if (!validateStep1() || !validateStep2() || !validateStep3()) {
      return;
    }

    if (!selectedFile) return;

    setStatus("submitting");
    setSubmitProgressText("Uploading official syllabus PDF to Cloudflare R2...");

    try {
      const activeYear = isCustomYear && customYear.trim() ? customYear.trim() : regulationYear;

      const record = await uploadSyllabus({
        collegeId,
        courseId: course,
        regulationYear: activeYear,
        academicSession: academicSession.trim() || undefined,
        title: title.trim(),
        file: selectedFile,
        description: description.trim() || undefined,
        uploadedByName: uploadedByName.trim(),
        turnstileToken,
      });

      setCreatedSyllabus(record);
      setStatus("success");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err: any) {
      console.error("[UploadSyllabus] Submission failed:", err);
      const normalized = normalizeError(err, "syllabus_upload");
      setTurnstileToken("");
      setNormalizedError(normalized);
      setStatus("error");
    }
  };

  // Lookup Objects for Review (Step 4)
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
    return (coursesQuery.data ?? []).find((c) => c.id === course || c.slug === course);
  }, [coursesQuery.data, course]);

  // Dropdown options
  const collegeOptions: DropdownOption[] = useMemo(() => {
    return [
      { value: "", label: "Select a college..." },
      ...(collegesQuery.data ?? []).map((c) => ({
        value: c.id,
        label: c.name,
        badge: c.code || c.shortName || "COLLEGE",
      })),
    ];
  }, [collegesQuery.data]);

  const courseTypeOptions: DropdownOption[] = useMemo(() => {
    if (!collegeId) return [{ value: "", label: "Select college first..." }];
    const types = degreeTypesQuery.data ?? [];
    if (types.length === 0 && !degreeTypesQuery.loading) {
      return [{ value: "", label: "No degree types configured for this college" }];
    }
    return [
      { value: "", label: "Select degree level..." },
      ...types.map((ct) => ({
        value: ct.id,
        label: ct.name,
        badge: ct.slug.toUpperCase(),
      })),
    ];
  }, [collegeId, degreeTypesQuery.data, degreeTypesQuery.loading]);

  const streamOptions: DropdownOption[] = useMemo(() => {
    if (!collegeId) return [{ value: "", label: "Select college first..." }];
    if (!courseType) return [{ value: "", label: "Select degree type first..." }];
    const streams = streamsQuery.data ?? [];
    if (streams.length === 0 && !streamsQuery.loading) {
      return [{ value: "", label: "All streams / No stream division" }];
    }
    return [
      { value: "", label: "Select a stream / category..." },
      ...streams.map((st) => ({
        value: st.id,
        label: st.name,
        badge: st.slug,
      })),
    ];
  }, [collegeId, courseType, streamsQuery.data, streamsQuery.loading]);

  const courseOptions: DropdownOption[] = useMemo(() => {
    if (!collegeId) return [{ value: "", label: "Select college first..." }];
    const courses = coursesQuery.data ?? [];
    if (courses.length === 0 && !coursesQuery.loading) {
      return [{ value: "", label: "No courses found for this selection" }];
    }
    return [
      { value: "", label: "Select a course programme..." },
      ...courses.map((c) => ({
        value: c.id,
        label: c.code && c.code !== c.name ? `${c.code}: ${c.name}` : c.name,
        badge: `${c.semesters || 6} Sem`,
      })),
    ];
  }, [collegeId, coursesQuery.data, coursesQuery.loading]);

  const wizardSteps = [
    { number: 1, title: "Upload PDF", shortTitle: "PDF" },
    { number: 2, title: "Academic Course", shortTitle: "Course" },
    { number: 3, title: "Syllabus Details", shortTitle: "Details" },
    { number: 4, title: "Review & Submit", shortTitle: "Review" },
  ];

  // Success view
  if (status === "success" && createdSyllabus) {
    const colSlug = createdSyllabus.college?.slug || selectedCollegeObj?.slug || "mpc-autonomous-college";
    const courseSlug = createdSyllabus.course?.slug || selectedCourseObj?.slug || createdSyllabus.courseId;
    const syllabusUrl = routes.collegeCourseSyllabus(colSlug, courseSlug);

    return (
      <Page>
        <Container className="max-w-xl py-12 sm:py-16 text-center">
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-8 shadow-paper">
            <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-600 shadow-2xs">
              <CheckCircle2 className="h-8 w-8" />
            </div>

            <div className="inline-flex items-center gap-2 rounded-md border border-emerald-200 bg-emerald-50/50 px-2.5 py-0.5 font-mono text-[11px] font-bold text-emerald-800 mb-3">
              <span>●</span>
              <span>DIRECTLY PUBLISHED</span>
              <span className="text-emerald-300">|</span>
              <span>LIVE IN SYLLABUS DIRECTORY</span>
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-[#081C2C]">
              Course Syllabus Published!
            </h1>
            <p className="mt-2 text-sm text-[#4B5563] leading-relaxed max-w-md mx-auto">
              Thank you for contributing! Your official syllabus document has been saved to the archive and is now instantly viewable and downloadable by all students.
            </p>

            <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50/40 p-3 font-mono text-xs font-semibold text-emerald-900">
              {createdSyllabus.title}
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Link
                to={syllabusUrl}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#2563EB] px-4 py-2.5 text-xs font-semibold text-white shadow-2xs hover:bg-[#1D4ED8] transition-colors"
              >
                <Eye className="h-3.5 w-3.5" />
                <span>View Course Syllabus</span>
              </Link>
              <Link
                to="/syllabus"
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-4 py-2.5 text-xs font-semibold text-[#081C2C] shadow-2xs hover:bg-[#F7F7F4] transition-colors"
              >
                <span>Browse Syllabus Archive</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <button
                type="button"
                onClick={() => {
                  setStatus("idle");
                  setCurrentStep(1);
                  setSelectedFile(null);
                  setTurnstileToken("");
                  setCollegeId("");
                  setCourseType("");
                  setSubjectType("");
                  setCourse("");
                  setTitle("");
                  setUserEditedTitle(false);
                  setUploadedByName("");
                  setDescription("");
                  setCreatedSyllabus(null);
                  setErrors({});
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-4 py-2.5 text-xs font-semibold text-[#081C2C] hover:bg-[#F7F7F4] transition-colors shadow-2xs cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Upload Another Syllabus</span>
              </button>
            </div>
          </div>
        </Container>
      </Page>
    );
  }

  return (
    <Page>
      {/* Editorial Header Banner */}
      <section className="border-b border-[#D9DEE5] bg-[#F7F7F4] py-8 sm:py-12 bg-archive-grid">
        <Container className="max-w-7xl">
          {/* Breadcrumb Navigation & Back to Syllabus Archive */}
          <div className="flex items-center justify-between gap-4 mb-6">
            <nav
              className="flex items-center gap-2 text-xs font-mono font-semibold text-[#667085]"
              aria-label="Breadcrumb"
            >
              <Link to="/" className="inline-flex items-center gap-1.5 hover:text-[#2563EB] transition-colors">
                <Home className="h-3.5 w-3.5" />
                <span>HOME</span>
              </Link>
              <span>/</span>
              <Link to="/syllabus" className="hover:text-[#2563EB] transition-colors">
                ACADEMIC SYLLABUS
              </Link>
              <span>/</span>
              <span className="text-[#081C2C] font-bold">UPLOAD SYLLABUS</span>
            </nav>

            <button
              type="button"
              onClick={() => {
                if (window.history.state && typeof window.history.state.idx === "number" && window.history.state.idx > 0) {
                  navigate(-1);
                } else {
                  navigate("/syllabus");
                }
              }}
              className="group inline-flex items-center gap-1.5 rounded-lg border border-[#D9DEE5] bg-white px-3 py-1.5 font-mono text-xs font-bold text-[#081C2C] shadow-2xs hover:bg-[#F1F3F5] hover:text-[#2563EB] transition-all cursor-pointer"
              title="Go back"
            >
              <ArrowLeft className="h-3.5 w-3.5 transition-transform group-hover:-translate-x-0.5" />
              <span>BACK</span>
            </button>
          </div>

          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-xl border border-[#D9DEE5] bg-white px-3 py-1 font-mono text-xs font-bold text-[#081C2C] shadow-2xs mb-3">
              <BrandLogo variant="symbol" className="h-4 w-4 object-contain" />
              <span>SYLLABUS ARCHIVE</span>
              <span className="text-[#CBD5E1]">|</span>
              <span className="text-[#667085]">OFFICIAL CURRICULUM UPLOAD</span>
            </div>

            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#081C2C]">
              Upload Course Syllabus
            </h1>
            <p className="mt-2 text-base text-[#4B5563] sm:text-lg leading-relaxed">
              Contribute official CBCS and NEP curriculum documents, semester structures, and prescribed syllabi for your college.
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
            </div>
          </div>
        )}

        {/* LOCKED WIZARD SHELL (STRICT ZERO-LAYOUT-SHIFT APP FRAME) */}
        <div className="w-full rounded-3xl border border-[#D9DEE5] bg-white shadow-paper flex flex-col relative">
          {/* 1. LOCKED WIZARD HEADER & PROGRESS STEPPER */}
          <header className="border-b border-[#D9DEE5] bg-[#F7F7F4] p-5 sm:p-6 shrink-0 relative rounded-t-3xl">
            <div className="flex items-center justify-between gap-4 mb-4">
              <div className="inline-flex items-center gap-2 font-mono text-[11px] font-bold text-[#081C2C]">
                <span className="text-[#2563EB]">●</span>
                <span>CURRICULUM ARCHIVE</span>
                <span className="text-[#CBD5E1]">|</span>
                <span className="text-[#667085]">OFFICIAL PDF PIPELINE</span>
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
              {/* SEGMENT 1: UPLOAD OFFICIAL PDF */}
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
                        Upload Syllabus PDF Document
                      </h2>
                    </div>
                    <span className="font-mono text-xs text-[#2563EB] font-bold bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-lg">
                      PDF ONLY (MAX 30MB)
                    </span>
                  </div>

                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="application/pdf,.pdf"
                    onChange={handleFileInputChange}
                    className="sr-only"
                    id="syllabus-file-input"
                  />

                  {/* STRICT ZERO-LAYOUT-SHIFT CONTAINER: EXACTLY 260px IN BOTH EMPTY & ATTACHED STATES */}
                  <div className="h-[260px] w-full relative rounded-2xl overflow-hidden border border-[#D9DEE5] bg-white shadow-2xs">
                    {!selectedFile ? (
                      /* STATE A: Elevated Bento Drag & Drop Zone (100% Clickable Surface) */
                      <div
                        role="button"
                        tabIndex={0}
                        onClick={() => fileInputRef.current?.click()}
                        onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && fileInputRef.current?.click()}
                        onDragOver={(e) => {
                          e.preventDefault();
                          setIsDragOver(true);
                        }}
                        onDragLeave={() => setIsDragOver(false)}
                        onDrop={(e) => {
                          e.preventDefault();
                          setIsDragOver(false);
                          handleFileDrop(e.dataTransfer.files);
                        }}
                        className={cn(
                          "group h-full w-full flex flex-col items-center justify-center p-6 text-center transition-all duration-200 cursor-pointer select-none",
                          isDragOver
                            ? "bg-blue-50/70 ring-4 ring-blue-500/20"
                            : errors.file
                            ? "bg-red-50/20"
                            : "bg-white hover:bg-[#F7F7F4]/80"
                        )}
                      >
                        <div className="relative mb-3">
                          <div className="grid h-14 w-14 place-items-center rounded-2xl bg-gradient-to-b from-blue-50 to-blue-100 text-[#2563EB] border border-blue-200 shadow-sm transition-transform duration-200 group-hover:scale-110 group-hover:-translate-y-0.5">
                            <UploadCloud className="h-7 w-7 stroke-[2.2]" />
                          </div>
                          <div className="absolute -bottom-1 -right-1 rounded-full bg-[#081C2C] p-1 text-white shadow-xs">
                            <Plus className="h-3 w-3 stroke-[3]" />
                          </div>
                        </div>

                        <p className="text-base font-extrabold text-[#081C2C] tracking-tight">
                          Select or drag syllabus PDF document
                        </p>
                        <p className="mt-1 text-xs text-[#667085] max-w-sm leading-relaxed">
                          Upload official CBCS or NEP curriculum guidelines. PDF documents up to 30MB are supported.
                        </p>

                        <div className="mt-3.5 flex flex-wrap items-center justify-center gap-1.5 font-mono text-[10px]">
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#D9DEE5] bg-[#F7F7F4] px-2.5 py-0.5 font-medium text-[#4B5563]">
                            <span className="h-1.5 w-1.5 rounded-full bg-blue-600" />
                            PDF FORMAT ONLY
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#D9DEE5] bg-[#F7F7F4] px-2.5 py-0.5 font-medium text-[#4B5563]">
                            <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                            Up to 30MB
                          </span>
                          <span className="inline-flex items-center gap-1 rounded-full border border-[#D9DEE5] bg-[#F7F7F4] px-2.5 py-0.5 font-medium text-[#4B5563]">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#081C2C]" />
                            CBCS / NEP Regulations
                          </span>
                        </div>

                        <div className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#081C2C] px-4 py-2 font-mono text-xs font-bold text-white shadow-xs group-hover:bg-[#2563EB] transition-colors">
                          <span>BROWSE COMPUTER</span>
                        </div>
                      </div>
                    ) : (
                      /* STATE B: Attached PDF File Preview State (Locked 260px Height) */
                      <div className="h-full w-full flex flex-col justify-between bg-white p-6">
                        <div className="flex items-center justify-between border-b border-[#D9DEE5] pb-3">
                          <div className="flex items-center gap-2">
                            <span className="rounded bg-emerald-100 border border-emerald-300 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-800 uppercase">
                              PDF READY FOR ARCHIVING
                            </span>
                          </div>

                          <button
                            type="button"
                            onClick={handleRemoveFile}
                            className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 font-mono text-xs font-bold text-red-600 hover:bg-red-100 transition-colors cursor-pointer"
                            title="Remove file and select another"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            <span>Remove</span>
                          </button>
                        </div>

                        <div className="flex items-center gap-4 py-4">
                          <div className="grid h-16 w-16 place-items-center rounded-2xl bg-blue-50 border border-blue-200 text-[#2563EB] shadow-xs shrink-0">
                            <FileText className="h-8 w-8" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="truncate font-sans text-base font-extrabold text-[#081C2C]">
                              {selectedFile.name}
                            </p>
                            <div className="mt-1 flex items-center gap-2 font-mono text-xs text-[#667085]">
                              <span>{formatFileSize(selectedFile.size)}</span>
                              <span>•</span>
                              <span>Official PDF Document</span>
                            </div>
                          </div>
                        </div>

                        <div className="rounded-xl border border-blue-200 bg-blue-50/50 p-3 flex items-center justify-between">
                          <span className="font-mono text-xs text-[#2563EB] font-bold">
                            Document ready to link with course metadata
                          </span>
                          <button
                            type="button"
                            onClick={() => fileInputRef.current?.click()}
                            className="font-mono text-xs font-bold text-[#081C2C] hover:underline cursor-pointer"
                          >
                            Replace PDF
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Reserved Fixed-Height Error Rail */}
                  <div className="h-5 flex items-center px-1">
                    {errors.file ? (
                      <span className="inline-flex items-center gap-1 font-mono text-xs font-bold text-red-600 animate-fadeIn">
                        <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                        <span className="truncate">{errors.file}</span>
                      </span>
                    ) : (
                      <span className="font-mono text-[10px] text-[#98A2B3]">
                        Official syllabus documents are indexed into the verified CBCS / NEP public directory.
                      </span>
                    )}
                  </div>

                  {/* Reserved Fixed-Height Turnstile Slot (Exact 72px) */}
                  <div className="h-[72px] w-full rounded-2xl border border-[#D9DEE5] bg-[#F7F7F4]/60 flex items-center justify-center p-2 overflow-hidden">
                    {isStep1Verified ? (
                      <div className="flex items-center justify-center gap-2 text-xs font-semibold text-emerald-800">
                        <CheckCircle2 className="h-4 w-4 text-emerald-600 shrink-0" />
                        <span>Security Check Verified (Cloudflare Turnstile)</span>
                      </div>
                    ) : (
                      <TurnstileWidget
                        action="upload_syllabus"
                        onSuccess={handleTurnstileSuccess}
                        onExpire={handleTurnstileExpire}
                      />
                    )}
                  </div>
                </motion.div>
              )}

              {/* SEGMENT 2: ACADEMIC & COURSE DETAILS */}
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
                      Curriculum Filter
                    </span>
                  </div>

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
                          2. Degree Level *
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
                        options={streamOptions}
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
                  </div>
                </motion.div>
              )}

              {/* SEGMENT 3: SYLLABUS & REGULATION DETAILS */}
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
                        Regulation &amp; Contributor Details
                      </h2>
                    </div>
                    <span className="font-mono text-xs text-[#2563EB] font-bold bg-blue-50 border border-blue-200 px-2.5 py-1 rounded-lg">
                      Metadata
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-5 gap-y-3.5">
                    {/* 1. Regulation Year with 100% Clickable Tactile Chips (Span 2) */}
                    <div className="sm:col-span-2 flex flex-col">
                      <div className="h-5 flex items-center justify-between mb-1.5">
                        <label className="block text-xs font-mono font-bold uppercase tracking-wider text-[#081C2C]">
                          1. Regulation Year *
                        </label>
                        <div className="h-5 flex items-center justify-end shrink-0 pl-2">
                          {errors.year ? (
                            <span className="inline-flex items-center gap-1 font-mono text-[10px] font-bold text-red-600 bg-red-50 border border-red-200 px-1.5 py-0.5 rounded animate-fadeIn">
                              <AlertCircle className="h-3 w-3" />
                              <span className="truncate max-w-[140px]">{errors.year}</span>
                            </span>
                          ) : (
                            <span className="font-mono text-[10px] text-[#98A2B3]">Tap year pill</span>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
                        {REGULATION_YEARS.map((yr) => {
                          const isSelected = !isCustomYear && regulationYear === yr;
                          return (
                            <button
                              key={yr}
                              type="button"
                              onClick={() => {
                                setIsCustomYear(false);
                                setRegulationYear(yr);
                                if (errors.year) setErrors((prev) => ({ ...prev, year: undefined }));
                              }}
                              className={cn(
                                "h-10 w-full rounded-xl border font-mono text-xs font-bold transition-all cursor-pointer flex items-center justify-center select-none",
                                isSelected
                                  ? "bg-[#2563EB] text-white border-blue-600 shadow-xs ring-2 ring-blue-500/20"
                                  : "bg-[#F7F7F4] hover:bg-white text-[#081C2C] border-[#D9DEE5] hover:border-[#2563EB]"
                              )}
                            >
                              {yr}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* 2. Syllabus Title (Span 2) */}
                    <div className="sm:col-span-2 flex flex-col">
                      <div className="h-5 flex items-center justify-between mb-1.5">
                        <label className="block text-xs font-mono font-bold uppercase tracking-wider text-[#081C2C]">
                          2. Syllabus Document Title *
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
                          if (errors.title) setErrors((prev) => ({ ...prev, title: undefined }));
                        }}
                        placeholder="e.g. MCA Syllabus 2025 MPC Autonomous College"
                        className="h-11 w-full rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] px-3.5 text-xs font-semibold text-[#081C2C] placeholder:text-[#98A2B3] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#2563EB] transition-colors"
                      />
                    </div>

                    {/* 3. Contributor Name */}
                    <div className="flex flex-col">
                      <div className="h-5 flex items-center justify-between mb-1.5">
                        <label className="block text-xs font-mono font-bold uppercase tracking-wider text-[#081C2C]">
                          3. Your Name (Contributor) *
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
                        placeholder="e.g. Amit Kumar Mohanty"
                        className="h-11 w-full rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] px-3.5 text-xs text-[#081C2C] placeholder:text-[#98A2B3] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#2563EB] transition-colors"
                      />
                    </div>

                    {/* 4. Academic Session (Optional) */}
                    <div className="flex flex-col">
                      <div className="h-5 flex items-center justify-between mb-1.5">
                        <label className="block text-xs font-mono font-bold uppercase tracking-wider text-[#081C2C]">
                          4. Academic Session (Optional)
                        </label>
                        <div className="h-5 flex items-center justify-end shrink-0 pl-2">
                          <span className="font-mono text-[10px] text-[#98A2B3]">Optional</span>
                        </div>
                      </div>
                      <input
                        type="text"
                        value={academicSession}
                        onChange={(e) => setAcademicSession(e.target.value)}
                        placeholder="e.g. 2024-2026, 2023-2027"
                        className="h-11 w-full rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] px-3.5 font-mono text-xs text-[#081C2C] placeholder:text-[#98A2B3] focus:border-[#2563EB] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#2563EB] transition-colors"
                      />
                    </div>
                  </div>
                </motion.div>
              )}

              {/* SEGMENT 4: VERIFICATION TICKET & REVIEW */}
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
                        Curriculum Verification Ticket
                      </h2>
                    </div>
                    <span className="font-mono text-[11px] text-[#667085] bg-[#F7F7F4] border border-[#D9DEE5] px-2 py-0.5 rounded">
                      VERIFIED REPOSITORY
                    </span>
                  </div>

                  <div className="rounded-2xl border border-[#D9DEE5] bg-[#F7F7F4] p-4.5 space-y-4">
                    {/* 2x3 Metadata Grid */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs font-mono">
                      <div className="rounded-xl border border-[#D9DEE5] bg-white p-2.5">
                        <span className="text-[#667085] block text-[10px] font-bold uppercase">COLLEGE</span>
                        <span className="font-bold text-[#081C2C] truncate block mt-0.5">
                          {selectedCollegeObj?.name || "College"}
                        </span>
                      </div>

                      <div className="rounded-xl border border-[#D9DEE5] bg-white p-2.5">
                        <span className="text-[#667085] block text-[10px] font-bold uppercase">PROGRAMME</span>
                        <span className="font-bold text-[#081C2C] truncate block mt-0.5">
                          {selectedCourseObj?.name || course}
                        </span>
                      </div>

                      <div className="rounded-xl border border-[#D9DEE5] bg-white p-2.5">
                        <span className="text-[#667085] block text-[10px] font-bold uppercase">REGULATION YEAR</span>
                        <span className="font-bold text-[#2563EB] block mt-0.5">
                          {isCustomYear ? customYear : regulationYear}
                        </span>
                      </div>

                      <div className="rounded-xl border border-[#D9DEE5] bg-white p-2.5">
                        <span className="text-[#667085] block text-[10px] font-bold uppercase">CONTRIBUTOR</span>
                        <span className="font-bold text-[#081C2C] truncate block mt-0.5">
                          {uploadedByName}
                        </span>
                      </div>

                      <div className="rounded-xl border border-[#D9DEE5] bg-white p-2.5">
                        <span className="text-[#667085] block text-[10px] font-bold uppercase">DOCUMENT FORMAT</span>
                        <span className="font-bold text-emerald-600 block mt-0.5">
                          Official PDF
                        </span>
                      </div>

                      <div className="rounded-xl border border-[#D9DEE5] bg-white p-2.5">
                        <span className="text-[#667085] block text-[10px] font-bold uppercase">DOCUMENT SIZE</span>
                        <span className="font-bold text-[#081C2C] block mt-0.5">
                          {selectedFile ? formatFileSize(selectedFile.size) : "0 MB"}
                        </span>
                      </div>
                    </div>

                    {/* Paper Title Banner */}
                    <div className="rounded-xl border border-blue-200 bg-blue-50/60 p-3">
                      <span className="font-mono text-[10px] font-bold uppercase text-[#2563EB] block">
                        FINAL ARCHIVE TITLE
                      </span>
                      <p className="font-bold text-[#081C2C] text-sm mt-0.5">
                        {title}
                      </p>
                    </div>

                    {/* Attached PDF Pill */}
                    {selectedFile && (
                      <div className="flex items-center justify-between rounded-xl border border-[#D9DEE5] bg-white p-3">
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="grid h-10 w-10 place-items-center rounded-lg bg-blue-50 border border-blue-200 text-[#2563EB] shrink-0">
                            <FileText className="h-5 w-5" />
                          </div>
                          <div className="min-w-0">
                            <p className="truncate text-xs font-bold text-[#081C2C]">
                              {selectedFile.name}
                            </p>
                            <span className="font-mono text-[10px] text-[#667085]">
                              {formatFileSize(selectedFile.size)} · Ready for upload
                            </span>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => setCurrentStep(1)}
                          className="font-mono text-xs font-bold text-[#2563EB] hover:underline cursor-pointer shrink-0 ml-2"
                        >
                          Change PDF
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Submission Error Banner */}
                  {status === "error" && normalizedError && (
                    <HumanErrorAlert
                      error={normalizedError}
                      onRetry={normalizedError.canRetry ? () => handleSubmit() : undefined}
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
          <footer className="border-t border-[#D9DEE5] bg-[#F7F7F4] px-5 py-3.5 sm:px-8 sm:py-4 flex items-center justify-between gap-4 shrink-0 rounded-b-3xl relative z-10">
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
                  {!selectedFile ? (
                    <>
                      <span>Select PDF Document</span>
                      <ArrowRight className="h-4 w-4" />
                    </>
                  ) : !isStep1Verified ? (
                    <>
                      <ShieldCheck className="h-4 w-4 text-amber-300" />
                      <span>Security Check</span>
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
                  className="h-11 min-w-[200px] sm:min-w-[250px] rounded-xl bg-[#081C2C] hover:bg-[#2563EB] px-5 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-paper transition-all cursor-pointer flex items-center justify-center gap-2 tabular-nums"
                >
                  <span>Review Submission</span>
                  <ArrowRight className="h-4 w-4" />
                </button>
              )}

              {/* Step 4 Primary CTA */}
              {currentStep === 4 && (
                <button
                  type="button"
                  onClick={() => handleSubmit()}
                  disabled={
                    status === "submitting" ||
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
                      <span>PUBLISH SYLLABUS</span>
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
              {!selectedFile ? (
                <>
                  <span>Select PDF</span>
                  <ArrowRight className="h-4 w-4" />
                </>
              ) : !isStep1Verified ? (
                <>
                  <ShieldCheck className="h-4 w-4 text-amber-300" />
                  <span>Security Check</span>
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
              className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[#081C2C] px-4 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-paper hover:bg-[#2563EB] transition-all cursor-pointer"
            >
              <span>Review Submission</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          )}

          {currentStep === 4 && (
            <button
              type="button"
              onClick={() => handleSubmit()}
              disabled={
                status === "submitting" ||
                !turnstileToken ||
                settings.maintenanceMode
              }
              className="flex h-12 flex-1 items-center justify-center gap-2 rounded-xl bg-[#081C2C] px-4 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-paper hover:bg-[#2563EB] transition-all disabled:opacity-50 cursor-pointer"
            >
              <FileUp className="h-4 w-4" />
              <span className="truncate">
                {status === "submitting" ? "SUBMITTING..." : "PUBLISH SYLLABUS"}
              </span>
            </button>
          )}
        </aside>
      </Container>
    </Page>
  );
}
