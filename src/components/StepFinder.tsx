import { AnimatePresence, motion } from "framer-motion";
import { ArrowRight, ChevronDown, Loader2, RotateCcw } from "lucide-react";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@/hooks/useQuery";
import { getAvailableFacets } from "@/services/questionPaperService";
import { cn } from "@/utils/cn";

export function StepFinder() {
  const navigate = useNavigate();

  const [department, setDepartment] = useState("");
  const [semester, setSemester] = useState("");
  const [year, setYear] = useState("");
  const [examType, setExamType] = useState("");
  const [activeStep, setActiveStep] = useState<number | null>(null);

  const finderRef = useRef<HTMLDivElement>(null);
  const facetsQuery = useQuery(() => getAvailableFacets(), []);
  const facets = facetsQuery.data;

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (finderRef.current && !finderRef.current.contains(e.target as Node)) {
        setActiveStep(null);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setActiveStep(null);
    };
    document.addEventListener("mousedown", onDocClick);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onDocClick);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, []);

  const selectedDeptObj = useMemo(
    () => facets?.departments.find((d) => d.id === department || d.slug === department),
    [facets?.departments, department]
  );

  const availableSemesters = useMemo(() => {
    const list = facets?.semesters ?? [];
    const filtered = selectedDeptObj
      ? list.filter((s) => s.departmentId === selectedDeptObj.id)
      : list;
    const dedup = new Map<number, number>();
    for (const item of filtered) {
      dedup.set(item.semester, (dedup.get(item.semester) ?? 0) + item.count);
    }
    return Array.from(dedup.entries())
      .map(([sem, count]) => ({ semester: sem, count }))
      .sort((a, b) => a.semester - b.semester);
  }, [facets?.semesters, selectedDeptObj]);

  const availableYears = useMemo(() => facets?.years ?? [], [facets?.years]);
  const availableExamTypes = useMemo(() => facets?.examTypes ?? [], [facets?.examTypes]);

  const handleReset = () => {
    setDepartment("");
    setSemester("");
    setYear("");
    setExamType("");
    setActiveStep(null);
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (department) params.set("dept", department);
    if (semester) params.set("semester", semester);
    if (year) params.set("year", year);
    if (examType) params.set("exam", examType);
    const qs = params.toString();
    navigate(qs ? `/questions?${qs}` : "/questions");
  };

  const steps = [
    {
      num: "01",
      key: "department",
      label: "Department (UG / PG)",
      value: selectedDeptObj
        ? `${selectedDeptObj.name} (${selectedDeptObj.programLevel})`
        : "All Departments...",
      sub: selectedDeptObj
        ? `${selectedDeptObj.programLevel === "PG" ? "4 Semesters" : "8 Semesters"} · ${selectedDeptObj.count} papers`
        : "MPC Autonomous College",
      options: [
        { id: "", primary: "All Departments", secondary: "Browse across UG & PG streams" },
        ...(facets?.departments ?? []).map((d) => ({
          id: d.slug || d.id,
          primary: `${d.name} (${d.programLevel})`,
          secondary: `${d.programLevel === "PG" ? "1–4 Sem" : "1–8 Sem"} · ${d.count} papers`,
        })),
      ],
      onSelect: (id: string) => {
        setDepartment(id);
        setSemester("");
        setActiveStep(1);
      },
      disabled: false,
      loading: facetsQuery.loading,
      emptyMessage: "No active departments found.",
    },
    {
      num: "02",
      key: "semester",
      label: "Semester",
      value: semester ? `Semester ${semester}` : "All Semesters...",
      sub: selectedDeptObj
        ? `${selectedDeptObj.programLevel} (${selectedDeptObj.programLevel === "PG" ? "1–4" : "1–8"} Semesters)`
        : "Select semester",
      options: [
        { id: "", primary: "All Semesters", secondary: "Any semester" },
        ...availableSemesters.map((s) => ({
          id: String(s.semester),
          primary: `Semester ${s.semester}`,
          secondary: `${s.count} papers`,
        })),
      ],
      onSelect: (id: string) => {
        setSemester(id);
        setActiveStep(2);
      },
      disabled: availableSemesters.length === 0 && !facetsQuery.loading,
      loading: facetsQuery.loading,
      emptyMessage: "No semesters available.",
    },
    {
      num: "03",
      key: "year",
      label: "Exam Year",
      value: year ? `${year} Examination` : "Any Year...",
      sub:
        availableYears.length > 0
          ? `${availableYears[availableYears.length - 1].year}–${availableYears[0].year} Archive`
          : "Select exam year",
      options: [
        { id: "", primary: "All Exam Years", secondary: "Any available year" },
        ...availableYears.map((y) => ({
          id: String(y.year),
          primary: `${y.year} Examination`,
          secondary: `${y.count} papers`,
        })),
      ],
      onSelect: (id: string) => {
        setYear(id);
        setActiveStep(3);
      },
      disabled: false,
      loading: facetsQuery.loading,
      emptyMessage: "No exam years found.",
    },
    {
      num: "04",
      key: "examType",
      label: "Exam Type",
      value: examType || "All Exam Types...",
      sub: "Semester · Mid Semester · Practical",
      options: [
        { id: "", primary: "All Exam Types", secondary: "Semester, Mid Semester, Practical" },
        ...availableExamTypes.map((et) => ({
          id: et.name,
          primary: et.name,
          secondary: `${et.count} papers`,
        })),
      ],
      onSelect: (id: string) => {
        setExamType(id);
        setActiveStep(null);
      },
      disabled: false,
      loading: facetsQuery.loading,
      emptyMessage: "No exam types found.",
    },
  ];

  return (
    <div
      ref={finderRef}
      className="relative rounded-2xl sm:rounded-3xl bg-[#081C2C] p-4 sm:p-8 lg:p-10 text-white shadow-navy-card border border-[#0E2A42] overflow-visible"
    >
      <div className="pointer-events-none absolute inset-0 rounded-2xl sm:rounded-3xl bg-archive-grid-dark opacity-40" />

      <div className="relative mb-5 sm:mb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-4 border-b border-white/10 pb-4 sm:pb-6">
        <div>
          <div className="inline-flex items-center gap-1.5 sm:gap-2 font-mono text-[10px] sm:text-[11px] font-bold uppercase tracking-widest text-[#3B82F6] mb-1 sm:mb-1.5">
            <span>●</span>
            <span>Academic Selector &amp; Question Finder</span>
          </div>
          <h2 className="text-xl sm:text-3xl font-extrabold tracking-tight text-white">
            Search Question Papers
          </h2>
          <p className="mt-0.5 sm:mt-1 text-xs sm:text-sm text-[#98A2B3] max-w-lg">
            Filter by department, semester, exam year, and exam type across MPC Autonomous College.
          </p>
        </div>

        {(department || semester || year || examType) && (
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 text-xs font-mono font-semibold text-[#98A2B3] hover:text-white transition-colors cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset Selections</span>
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="relative space-y-3 sm:space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2 sm:gap-3">
          {steps.map((step, idx) => {
            const isOpen = activeStep === idx;
            const isFilled =
              (step.key === "department" && department) ||
              (step.key === "semester" && semester) ||
              (step.key === "year" && year) ||
              (step.key === "examType" && examType);

            return (
              <div key={step.key} className="relative">
                <button
                  type="button"
                  disabled={step.disabled}
                  onClick={() => setActiveStep(isOpen ? null : idx)}
                  className={cn(
                    "group relative flex w-full flex-col justify-between rounded-xl sm:rounded-2xl p-3 sm:p-4 text-left transition-all duration-150 border cursor-pointer min-h-[44px]",
                    step.disabled
                      ? "opacity-35 cursor-not-allowed border-white/5 bg-white/5"
                      : isOpen
                        ? "bg-white text-[#081C2C] border-[#3B82F6] shadow-paper-elevated ring-2 ring-[#3B82F6]/30"
                        : isFilled
                          ? "bg-white/10 hover:bg-white/15 text-white border-[#3B82F6]/50"
                          : "bg-white/5 hover:bg-white/10 text-white border-white/10"
                  )}
                >
                  <div className="flex items-center justify-between w-full mb-1 sm:mb-2">
                    <span
                      className={cn(
                        "font-mono text-[11px] sm:text-xs font-bold tracking-wider",
                        isOpen ? "text-[#2563EB]" : "text-[#3B82F6]"
                      )}
                    >
                      {step.num}
                    </span>
                    <span
                      className={cn(
                        "text-[9px] sm:text-[10px] font-mono uppercase tracking-wider",
                        isOpen ? "text-[#667085]" : "text-[#98A2B3]"
                      )}
                    >
                      {step.label}
                    </span>
                  </div>

                  <div className="flex items-end justify-between gap-1 w-full mt-0.5 sm:mt-1">
                    <div className="min-w-0 pr-1">
                      <p
                        className={cn(
                          "truncate text-xs sm:text-sm font-bold tracking-tight",
                          isOpen ? "text-[#081C2C]" : "text-white"
                        )}
                      >
                        {step.value}
                      </p>
                      <p
                        className={cn(
                          "truncate text-[10px] sm:text-[11px] mt-0.5",
                          isOpen ? "text-[#667085]" : "text-[#98A2B3]"
                        )}
                      >
                        {step.sub}
                      </p>
                    </div>

                    <ChevronDown
                      className={cn(
                        "h-3.5 w-3.5 sm:h-4 sm:w-4 shrink-0 transition-transform duration-200",
                        isOpen ? "rotate-180 text-[#2563EB]" : "text-[#98A2B3]"
                      )}
                    />
                  </div>
                </button>

                <AnimatePresence>
                  {isOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: -6, scale: 0.98 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -6, scale: 0.98 }}
                      transition={{ duration: 0.15 }}
                      className="absolute left-0 top-[calc(100%+6px)] z-[var(--z-dropdown)] w-full min-w-[260px] rounded-2xl border border-[#D9DEE5] bg-white p-2 shadow-paper-elevated text-[#111827]"
                    >
                      <div className="max-h-60 overflow-y-auto space-y-0.5">
                        {step.loading ? (
                          <div className="flex items-center justify-center py-6 text-xs text-[#667085] gap-2 font-mono">
                            <Loader2 className="h-4 w-4 animate-spin text-[#2563EB]" />
                            <span>Loading options...</span>
                          </div>
                        ) : step.options.length === 0 ? (
                          <div className="py-6 px-3 text-center text-xs text-[#667085] font-mono">
                            {step.emptyMessage || "No options available."}
                          </div>
                        ) : (
                          step.options.map((opt) => (
                            <button
                              key={opt.id || "all"}
                              type="button"
                              onClick={() => step.onSelect(opt.id)}
                              className="flex w-full items-center justify-between rounded-xl px-3 py-2 text-left text-xs transition-colors hover:bg-blue-50 text-[#111827] hover:text-[#2563EB] cursor-pointer min-h-[40px]"
                            >
                              <div className="min-w-0 pr-2">
                                <p className="font-bold truncate">{opt.primary}</p>
                                {opt.secondary && (
                                  <p className="text-[10px] text-[#667085] truncate">
                                    {opt.secondary}
                                  </p>
                                )}
                              </div>
                              <span className="text-[#3B82F6] font-mono text-xs">→</span>
                            </button>
                          ))
                        )}
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            );
          })}
        </div>

        <div className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="text-xs text-[#98A2B3] font-mono">
            {selectedDeptObj || semester || year || examType ? (
              <span className="text-white">
                Filtered:{" "}
                <strong className="text-[#3B82F6]">
                  {selectedDeptObj?.name || "MPC Archive"}
                </strong>
                {semester && ` • Sem ${semester}`}
                {year && ` • ${year}`}
                {examType && ` • ${examType}`}
              </span>
            ) : (
              <span>Select academic criteria or click FIND QUESTION PAPERS to browse all</span>
            )}
          </div>

          <button
            type="submit"
            className="group flex h-11 sm:h-12 w-full sm:w-auto items-center justify-center gap-2.5 sm:gap-3 rounded-xl bg-[#2563EB] px-5 sm:px-8 text-xs sm:text-sm font-bold tracking-tight text-white shadow-md hover:bg-[#1D4ED8] transition-all duration-150 active:scale-[0.98] cursor-pointer min-h-[44px]"
          >
            <span>FIND QUESTION PAPERS</span>
            <ArrowRight className="h-3.5 w-3.5 sm:h-4 sm:w-4 transition-transform group-hover:translate-x-1" />
          </button>
        </div>
      </form>
    </div>
  );
}
