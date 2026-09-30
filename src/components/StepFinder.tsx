import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, Check, ChevronDown, RotateCcw, Search, X } from "lucide-react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@/hooks/useQuery";
import { getColleges, getCourses, getSubjects, getYears } from "@/services/api";
import { cn } from "@/utils/cn";

export function StepFinder() {
  const navigate = useNavigate();

  const [college, setCollege] = useState("mpc");
  const [course, setCourse] = useState("");
  const [semester, setSemester] = useState("");
  const [subject, setSubject] = useState("");
  const [year, setYear] = useState("");
  const [activeStep, setActiveStep] = useState<number | null>(null);

  const collegesQuery = useQuery(getColleges);
  const coursesQuery = useQuery(() => getCourses(college || undefined), [college]);
  const subjectsQuery = useQuery(
    () =>
      course
        ? getSubjects(course, semester ? Number(semester) : undefined, college || undefined)
        : Promise.resolve([]),
    [course, semester, college],
  );
  const yearsQuery = useQuery(getYears);

  const selectedCollegeObj = collegesQuery.data?.find((c) => c.id === college);
  const selectedCourseObj = coursesQuery.data?.find((c) => c.id === course);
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
    setCollege("mpc");
    setCourse("");
    setSemester("");
    setSubject("");
    setYear("");
    setActiveStep(null);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (college) params.set("college", college);
    if (course) params.set("course", course);
    if (semester) params.set("semester", semester);
    if (subject) params.set("subject", subject);
    if (year) params.set("year", year);
    navigate(`/questions${params.toString() ? `?${params.toString()}` : ""}`);
  };

  const steps = [
    {
      num: "01",
      key: "college",
      label: "College",
      value: selectedCollegeObj ? selectedCollegeObj.name : "MPC Autonomous College",
      sub: selectedCollegeObj?.location ?? "Baripada",
      options: (collegesQuery.data ?? []).map((c) => ({
        id: c.id,
        primary: c.name,
        secondary: c.location,
      })),
      onSelect: (id: string) => {
        setCollege(id);
        setCourse("");
        setSemester("");
        setSubject("");
        setActiveStep(1); // Advance to course
      },
      disabled: false,
    },
    {
      num: "02",
      key: "programme",
      label: "Programme",
      value: selectedCourseObj ? `${selectedCourseObj.code} — ${selectedCourseObj.name}` : "Choose Programme...",
      sub: selectedCourseObj ? `${selectedCourseObj.semesters} Semesters` : "BCA, B.Sc ITM, B.Com, BA...",
      options: (coursesQuery.data ?? []).map((c) => ({
        id: c.id,
        primary: `${c.code} — ${c.name}`,
        secondary: `${c.semesters} Semesters`,
      })),
      onSelect: (id: string) => {
        setCourse(id);
        setSemester("");
        setSubject("");
        setActiveStep(2); // Advance to semester
      },
      disabled: !college,
    },
    {
      num: "03",
      key: "semester",
      label: "Semester",
      value: semester ? `Semester ${semester}` : "Select Semester...",
      sub: course ? `1 to ${maxSemesters}` : "Pick programme first",
      options: Array.from({ length: maxSemesters }, (_, i) => ({
        id: String(i + 1),
        primary: `Semester ${i + 1}`,
        secondary: `Term ${i + 1}`,
      })),
      onSelect: (id: string) => {
        setSemester(id);
        setSubject("");
        setActiveStep(3); // Advance to subject
      },
      disabled: !course,
    },
    {
      num: "04",
      key: "subject",
      label: "Subject",
      value: selectedSubjectObj ? `${selectedSubjectObj.shortName} — ${selectedSubjectObj.name}` : "Select Subject...",
      sub: course ? "Specific course curriculum" : "Pick semester first",
      options: (subjectsQuery.data ?? []).map((s) => ({
        id: s.id,
        primary: `${s.shortName} — ${s.name}`,
        secondary: `Sem ${s.semester}`,
      })),
      onSelect: (id: string) => {
        setSubject(id);
        setActiveStep(4); // Advance to year
      },
      disabled: !course,
    },
    {
      num: "05",
      key: "year",
      label: "Academic Year",
      value: year ? `${year} Examination` : "Any Year...",
      sub: "2021 — 2025 papers",
      options: (yearsQuery.data ?? []).map((y) => ({
        id: String(y),
        primary: `${y} Examination`,
        secondary: "Annual Term",
      })),
      onSelect: (id: string) => {
        setYear(id);
        setActiveStep(null);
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
            <span>Step-Based Archive Finder</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
            Find Your Paper
          </h2>
          <p className="mt-1 text-sm text-[#98A2B3] max-w-md">
            Choose a course, semester and subject to find the exact examination paper you need.
          </p>
        </div>

        {(course || semester || subject || year) && (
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
        {/* Step-based Selector Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {steps.map((step, idx) => {
            const isOpen = activeStep === idx;
            const isFilled =
              (step.key === "college" && college) ||
              (step.key === "programme" && course) ||
              (step.key === "semester" && semester) ||
              (step.key === "subject" && subject) ||
              (step.key === "year" && year);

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
                          : "bg-white/5 hover:bg-white/10 text-white border-white/10",
                  )}
                >
                  {/* Step number & label */}
                  <div className="flex items-center justify-between w-full mb-2">
                    <span
                      className={cn(
                        "font-mono text-xs font-bold tracking-wider",
                        isOpen ? "text-[#2563EB]" : "text-[#3B82F6]",
                      )}
                    >
                      {step.num}
                    </span>
                    <span
                      className={cn(
                        "text-[10px] font-mono uppercase tracking-wider",
                        isOpen ? "text-[#667085]" : "text-[#98A2B3]",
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
                          isOpen ? "text-[#081C2C]" : "text-white",
                        )}
                      >
                        {step.value}
                      </p>
                      <p
                        className={cn(
                          "truncate text-[11px] mt-0.5",
                          isOpen ? "text-[#667085]" : "text-[#98A2B3]",
                        )}
                      >
                        {step.sub}
                      </p>
                    </div>

                    <ChevronDown
                      className={cn(
                        "h-4 w-4 shrink-0 transition-transform duration-200",
                        isOpen ? "rotate-180 text-[#2563EB]" : "text-[#98A2B3]",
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
                      className="absolute left-0 top-[calc(100%+6px)] z-50 w-full min-w-[240px] rounded-2xl border border-[#D9DEE5] bg-white p-2 shadow-paper-elevated text-[#111827]"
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

        {/* Action Button Bar */}
        <div className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-xs text-[#98A2B3] font-mono">
            {course ? (
              <span className="text-white">
                Filtered: <strong className="text-[#3B82F6]">{selectedCourseObj?.code}</strong>
                {semester && ` • Sem ${semester}`}
                {selectedSubjectObj && ` • ${selectedSubjectObj.shortName}`}
                {year && ` • ${year}`}
              </span>
            ) : (
              <span>Select programme to begin search</span>
            )}
          </div>

          <button
            type="submit"
            className="group flex h-12 w-full sm:w-auto items-center justify-center gap-3 rounded-xl bg-[#2563EB] px-8 text-sm font-bold tracking-tight text-white shadow-md hover:bg-[#1D4ED8] transition-all duration-150 active:scale-[0.98]"
          >
            <span>FIND PAPER</span>
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" />
          </button>
        </div>
      </form>
    </div>
  );
}
