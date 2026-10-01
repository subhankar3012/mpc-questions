import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Check, ChevronDown, RotateCcw, Search, X } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@/hooks/useQuery";
import {
  getColleges,
  getCourses,
  getCourseTypes,
  getExamTypes,
  getSemesters,
  getSubjectTypes,
  getSubjects,
  getYears,
} from "@/services/api";
import { cn } from "@/utils/cn";

export function StepFinder() {
  const navigate = useNavigate();

  // 8 Hierarchy Fields (Requirement 11)
  const [college, setCollege] = useState("mpc-autonomous-college");
  const [courseType, setCourseType] = useState("");
  const [subjectType, setSubjectType] = useState("");
  const [course, setCourse] = useState("");
  const [semester, setSemester] = useState("");
  const [subject, setSubject] = useState("");
  const [year, setYear] = useState("");
  const [examType, setExamType] = useState("");
  const [activeStep, setActiveStep] = useState<number | null>(null);

  // Queries
  const collegesQuery = useQuery(getColleges);
  const courseTypesQuery = useQuery(getCourseTypes);
  const subjectTypesQuery = useQuery(getSubjectTypes);
  const coursesQuery = useQuery(() => getCourses(college || undefined), [college]);
  const semestersQuery = useQuery(
    () => (course ? getSemesters(course) : Promise.resolve([])),
    [course]
  );
  const subjectsQuery = useQuery(
    () =>
      course
        ? getSubjects(course, semester ? Number(semester) : undefined, college || undefined)
        : Promise.resolve([]),
    [course, semester, college]
  );
  const yearsQuery = useQuery(getYears);
  const examTypesQuery = useQuery(getExamTypes);

  // Filter courses by selected courseType and subjectType
  const filteredCourses = useMemo(() => {
    let list = coursesQuery.data ?? [];
    if (courseType) {
      list = list.filter(
        (c) =>
          c.courseTypeId === courseType ||
          (c.slug && c.slug.includes(courseType))
      );
    }
    if (subjectType) {
      list = list.filter(
        (c) =>
          c.subjectTypeId === subjectType ||
          (c.slug && c.slug.includes(subjectType))
      );
    }
    return list;
  }, [coursesQuery.data, courseType, subjectType]);

  const selectedCollegeObj = collegesQuery.data?.find((c) => c.id === college || c.slug === college);
  const selectedCourseTypeObj = courseTypesQuery.data?.find((ct) => ct.id === courseType || ct.slug === courseType);
  const selectedSubjectTypeObj = subjectTypesQuery.data?.find((st) => st.id === subjectType || st.slug === subjectType);
  const selectedCourseObj = coursesQuery.data?.find((c) => c.id === course || c.slug === course);
  const selectedSubjectObj = subjectsQuery.data?.find((s) => s.id === subject);
  const maxSemesters = selectedCourseObj?.semesters ?? 6;

  // Close dropdown on click outside
  const finderRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (finderRef.current && !finderRef.current.contains(e.target as Node)) {
        setActiveStep(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, []);

  const handleReset = () => {
    setCollege("mpc-autonomous-college");
    setCourseType("");
    setSubjectType("");
    setCourse("");
    setSemester("");
    setSubject("");
    setYear("");
    setExamType("");
    setActiveStep(null);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (college) params.set("college", college);
    if (courseType) params.set("courseType", courseType);
    if (subjectType) params.set("subjectType", subjectType);
    if (course) params.set("course", course);
    if (semester) params.set("semester", semester);
    if (subject) params.set("subject", subject);
    if (year) params.set("year", year);
    if (examType) params.set("exam", examType);
    navigate(`/questions${params.toString() ? `?${params.toString()}` : ""}`);
  };

  // 8 Authoritative Hierarchy Steps
  const steps = [
    {
      num: "01",
      key: "college",
      label: "College",
      value: selectedCollegeObj ? selectedCollegeObj.name : "MPC Autonomous College",
      sub: selectedCollegeObj?.location ?? "Baripada, Takhatpur",
      options: (collegesQuery.data ?? []).map((c) => ({
        id: c.slug || c.id,
        primary: c.name,
        secondary: c.location,
      })),
      onSelect: (id: string) => {
        setCollege(id);
        setActiveStep(1); // Advance to course type
      },
      disabled: false,
    },
    {
      num: "02",
      key: "courseType",
      label: "Level / Type",
      value: selectedCourseTypeObj ? selectedCourseTypeObj.name : "All Levels (UG/PG)",
      sub: selectedCourseTypeObj ? "Programme Level" : "UG, PG, B.Ed, Professional",
      options: [
        { id: "", primary: "All Levels", secondary: "UG, PG, B.Ed, Professional" },
        ...(courseTypesQuery.data ?? []).map((ct) => ({
          id: ct.id,
          primary: ct.name,
          secondary: ct.slug.toUpperCase(),
        })),
      ],
      onSelect: (id: string) => {
        setCourseType(id);
        setCourse("");
        setSemester("");
        setSubject("");
        setActiveStep(2); // Advance to stream
      },
      disabled: false,
    },
    {
      num: "03",
      key: "subjectType",
      label: "Stream / Faculty",
      value: selectedSubjectTypeObj ? selectedSubjectTypeObj.name : "All Streams",
      sub: selectedSubjectTypeObj ? "Department Field" : "Arts, Science, Commerce, CS",
      options: [
        { id: "", primary: "All Streams", secondary: "Show all disciplines" },
        ...(subjectTypesQuery.data ?? []).map((st) => ({
          id: st.id,
          primary: st.name,
          secondary: st.slug,
        })),
      ],
      onSelect: (id: string) => {
        setSubjectType(id);
        setCourse("");
        setSemester("");
        setSubject("");
        setActiveStep(3); // Advance to course
      },
      disabled: false,
    },
    {
      num: "04",
      key: "course",
      label: "Programme",
      value: selectedCourseObj ? `${selectedCourseObj.code} — ${selectedCourseObj.name}` : "Choose Programme...",
      sub: selectedCourseObj ? `${selectedCourseObj.semesters} Semesters` : "BCA, B.Sc CS, B.Com, MCA...",
      options: filteredCourses.map((c) => ({
        id: c.slug || c.id,
        primary: `${c.code} — ${c.name}`,
        secondary: `${c.semesters} Semesters`,
      })),
      onSelect: (id: string) => {
        setCourse(id);
        setSemester("");
        setSubject("");
        setActiveStep(4); // Advance to semester
      },
      disabled: false,
    },
    {
      num: "05",
      key: "semester",
      label: "Semester",
      value: semester ? `Semester ${semester}` : "Select Semester...",
      sub: course ? `1 to ${maxSemesters} Semesters` : "Pick programme first",
      options:
        semestersQuery.data && semestersQuery.data.length > 0
          ? semestersQuery.data.map((s) => ({
              id: String(s.semesterNumber),
              primary: s.name,
              secondary: `Sem ${s.semesterNumber}`,
            }))
          : Array.from({ length: maxSemesters }, (_, i) => ({
              id: String(i + 1),
              primary: `Semester ${i + 1}`,
              secondary: `Sem ${i + 1}`,
            })),
      onSelect: (id: string) => {
        setSemester(id);
        setSubject("");
        setActiveStep(5); // Advance to subject
      },
      disabled: !course,
    },
    {
      num: "06",
      key: "subject",
      label: "Paper / Subject",
      value: selectedSubjectObj ? `${selectedSubjectObj.shortName} — ${selectedSubjectObj.name}` : "All Papers / Subjects",
      sub: course ? "Department Curriculum" : "Pick semester first",
      options: [
        { id: "", primary: "All Papers in Semester", secondary: "Show all subjects" },
        ...(subjectsQuery.data ?? []).map((s) => ({
          id: s.id,
          primary: `${s.shortName} — ${s.name}`,
          secondary: `Sem ${s.semester}`,
        })),
      ],
      onSelect: (id: string) => {
        setSubject(id);
        setActiveStep(6); // Advance to year
      },
      disabled: !course,
    },
    {
      num: "07",
      key: "year",
      label: "Exam Year",
      value: year ? `${year} Examination` : "Any Year...",
      sub: "2021 — 2026 Archive",
      options: [
        { id: "", primary: "All Exam Years", secondary: "Any available year" },
        ...(yearsQuery.data ?? []).map((y) => ({
          id: String(y),
          primary: `${y} Examination`,
          secondary: "Annual Term",
        })),
      ],
      onSelect: (id: string) => {
        setYear(id);
        setActiveStep(7); // Advance to exam type
      },
      disabled: false,
    },
    {
      num: "08",
      key: "examType",
      label: "Exam Type",
      value: examType ? `${examType} Exam` : "All Exam Types...",
      sub: "Regular, Back, Mid, Practical",
      options: [
        { id: "", primary: "All Exam Types", secondary: "Regular, Back, Mid, etc." },
        ...(examTypesQuery.data ?? []).map((et) => ({
          id: et,
          primary: `${et} Exam`,
          secondary: et,
        })),
      ],
      onSelect: (id: string) => {
        setExamType(id);
        setActiveStep(null); // Complete
      },
      disabled: false,
    },
  ];

  return (
    <div
      ref={finderRef}
      className="relative rounded-3xl bg-[#081C2C] p-6 sm:p-8 lg:p-10 text-white shadow-navy-card border border-[#0E2A42] overflow-visible"
    >
      {/* Background subtle archive grid */}
      <div className="pointer-events-none absolute inset-0 rounded-3xl bg-archive-grid-dark opacity-40" />

      {/* Header */}
      <div className="relative mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/10 pb-6">
        <div>
          <div className="inline-flex items-center gap-2 font-mono text-[11px] font-bold uppercase tracking-widest text-[#3B82F6] mb-1.5">
            <span>●</span>
            <span>8-Level Academic Selector Chain</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Find Your Question Paper
          </h2>
          <p className="mt-1 text-sm text-[#98A2B3] max-w-lg">
            Filter through college, programme level, stream, semester and subject to pinpoint exact previous-year papers.
          </p>
        </div>

        {(courseType || subjectType || course || semester || subject || year || examType) && (
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-[#98A2B3] hover:text-white transition-colors"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset Selections</span>
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="relative space-y-4">
        {/* 8-Step Selector Grid (2 rows of 4 columns on large screens) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {steps.map((step, idx) => {
            const isOpen = activeStep === idx;
            const isFilled =
              (step.key === "college" && college) ||
              (step.key === "courseType" && courseType) ||
              (step.key === "subjectType" && subjectType) ||
              (step.key === "course" && course) ||
              (step.key === "semester" && semester) ||
              (step.key === "subject" && subject) ||
              (step.key === "year" && year) ||
              (step.key === "examType" && examType);

            return (
              <div key={step.key} className="relative">
                <button
                  type="button"
                  disabled={step.disabled}
                  onClick={() => setActiveStep(isOpen ? null : idx)}
                  className={cn(
                    "group relative flex w-full flex-col justify-between rounded-2xl p-4 text-left transition-all duration-150 border",
                    step.disabled
                      ? "opacity-35 cursor-not-allowed border-white/5 bg-white/5"
                      : isOpen
                        ? "bg-white text-[#081C2C] border-[#3B82F6] shadow-paper-elevated ring-2 ring-[#3B82F6]/30"
                        : isFilled
                          ? "bg-white/10 hover:bg-white/15 text-white border-[#3B82F6]/50"
                          : "bg-white/5 hover:bg-white/10 text-white border-white/10"
                  )}
                >
                  {/* Step number & label */}
                  <div className="flex items-center justify-between w-full mb-2">
                    <span
                      className={cn(
                        "font-mono text-xs font-bold tracking-wider",
                        isOpen ? "text-[#2563EB]" : "text-[#3B82F6]"
                      )}
                    >
                      {step.num}
                    </span>
                    <span
                      className={cn(
                        "text-[10px] font-mono uppercase tracking-wider",
                        isOpen ? "text-[#667085]" : "text-[#98A2B3]"
                      )}
                    >
                      {step.label}
                    </span>
                  </div>

                  {/* Selected Value & Chevron */}
                  <div className="flex items-end justify-between gap-1 w-full mt-1">
                    <div className="min-w-0 pr-1">
                      <p
                        className={cn(
                          "truncate text-sm font-bold tracking-tight",
                          isOpen ? "text-[#081C2C]" : "text-white"
                        )}
                      >
                        {step.value}
                      </p>
                      <p
                        className={cn(
                          "truncate text-[11px] mt-0.5",
                          isOpen ? "text-[#667085]" : "text-[#98A2B3]"
                        )}
                      >
                        {step.sub}
                      </p>
                    </div>

                    <ChevronDown
                      className={cn(
                        "h-4 w-4 shrink-0 transition-transform duration-200",
                        isOpen ? "rotate-180 text-[#2563EB]" : "text-[#98A2B3]"
                      )}
                    />
                  </div>
                </button>

                {/* Popover Dropdown */}
                <AnimatePresence>
                  {isOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: -6, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -6, scale: 0.98 }}
                      transition={{ duration: 0.15 }}
                      className="absolute left-0 top-[calc(100%+6px)] z-50 w-full min-w-[260px] rounded-2xl border border-[#D9DEE5] bg-white p-2 shadow-paper-elevated text-[#111827]"
                    >
                      <div className="max-h-60 overflow-y-auto space-y-0.5">
                        {step.options.map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => step.onSelect(opt.id)}
                            className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition-colors hover:bg-blue-50 text-[#111827] hover:text-[#2563EB]"
                          >
                            <div className="min-w-0 pr-2">
                              <p className="font-bold truncate">{opt.primary}</p>
                              {opt.secondary && (
                                <p className="text-[10px] text-[#667085] truncate">
                                  {opt.secondary}
                                </p>
                              )}
                            </div>
                            <span className="text-[#3B82F6] font-mono text-xs opacity-0 group-hover:opacity-100">
                              →
                            </span>
                          </button>
                        ))}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>

        {/* Action Bar */}
        <div className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-xs text-[#98A2B3] font-mono">
            {course ? (
              <span className="text-white">
                Filtered: <strong className="text-[#3B82F6]">{selectedCourseObj?.code}</strong>
                {semester && ` • Sem ${semester}`}
                {selectedSubjectObj && ` • ${selectedSubjectObj.shortName}`}
                {year && ` • ${year}`}
                {examType && ` • ${examType}`}
              </span>
            ) : (
              <span>Select academic criteria or click FIND PAPERS to browse all</span>
            )}
          </div>

          <button
            type="submit"
            className="group flex h-12 w-full sm:w-auto items-center justify-center gap-3 rounded-xl bg-[#2563EB] px-8 text-sm font-bold tracking-tight text-white shadow-md hover:bg-[#1D4ED8] transition-all duration-150 active:scale-[0.98]"
          >
            <span>FIND QUESTION PAPERS</span>
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </button>
        </div>
      </form>
    </div>
  );
}
