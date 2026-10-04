import { AnimatePresence, motion } from "framer-motion";
import { Filter, RotateCcw, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useState } from "react";
import { SelectDropdown, type DropdownOption } from "@/components/SelectDropdown";
import type { College, Course, CourseType, Subject, SubjectType } from "@/types";
import { cn } from "@/utils/cn";

export type FilterValues = {
  college: string;
  courseType: string;
  subjectType: string;
  course: string;
  semester: string;
  subject: string;
  year: string;
  examType: string;
};

export const EMPTY_FILTERS: FilterValues = {
  college: "",
  courseType: "",
  subjectType: "",
  course: "",
  semester: "",
  subject: "",
  year: "",
  examType: "",
};

type Props = {
  values: FilterValues;
  onChange: (next: FilterValues) => void;
  colleges: College[];
  degreeTypes?: CourseType[];
  streams?: SubjectType[];
  courses: Course[];
  subjects: Subject[];
  examTypes: string[];
  years: number[];
};

export function FilterBar({
  values,
  onChange,
  colleges,
  degreeTypes = [],
  streams = [],
  courses,
  subjects,
  examTypes,
  years,
}: Props) {
  const [localValues, setLocalValues] = useState<FilterValues>(values);
  const [mobileSheet, setMobileSheet] = useState(false);

  useEffect(() => {
    setLocalValues(values);
  }, [values]);

  const activeCount = Object.values(values).filter(Boolean).length;
  const localActiveCount = Object.values(localValues).filter(Boolean).length;

  const selectedCourse = courses.find((c) => c.id === localValues.course);
  const maxSemesters = selectedCourse?.semesters ?? 6;

  const handleSetLocal = (patch: Partial<FilterValues>) => {
    setLocalValues((prev) => ({ ...prev, ...patch }));
  };

  const handleApply = () => {
    onChange(localValues);
    setMobileSheet(false);
  };

  const handleClear = () => {
    setLocalValues(EMPTY_FILTERS);
    onChange(EMPTY_FILTERS);
    setMobileSheet(false);
  };

  // Convert data to DropdownOption arrays
  const collegeOptions: DropdownOption[] = [
    { value: "", label: "All Colleges" },
    ...colleges.map((c) => ({
      value: c.id,
      label: c.name,
      sublabel: c.location || undefined,
      badge: c.code || c.shortName || undefined,
    })),
  ];

  const degreeTypeOptions: DropdownOption[] = [
    { value: "", label: "All Degrees" },
    ...degreeTypes.map((dt) => ({
      value: dt.id,
      label: dt.name,
      badge: dt.slug?.toUpperCase(),
    })),
  ];

  const streamOptions: DropdownOption[] = [
    { value: "", label: "All Streams" },
    ...streams.map((st) => ({
      value: st.id,
      label: st.name,
      badge: st.slug,
    })),
  ];

  const courseOptions: DropdownOption[] = [
    { value: "", label: "All Courses" },
    ...courses.map((c) => ({
      value: c.id,
      label: `${c.code || c.shortName || ""}: ${c.name}`,
      badge: `${c.semesters || 6} Sem`,
    })),
  ];

  const semesterOptions: DropdownOption[] = [
    { value: "", label: "All Semesters" },
    ...Array.from({ length: maxSemesters }, (_, i) => ({
      value: String(i + 1),
      label: `Semester ${i + 1}`,
      badge: `Sem ${i + 1}`,
    })),
  ];

  const subjectOptions: DropdownOption[] = [
    { value: "", label: "All Subjects / Tags" },
    ...subjects.map((s) => ({
      value: s.id,
      label: s.shortName && s.shortName !== s.name ? `${s.name} (#${s.shortName})` : s.name,
      badge: s.shortName ? `#${s.shortName}` : undefined,
    })),
  ];

  const yearOptions: DropdownOption[] = [
    { value: "", label: "All Years" },
    ...years.map((y) => ({
      value: String(y),
      label: `${y} Examination`,
      badge: String(y),
    })),
  ];

  const examTypeOptions: DropdownOption[] = [
    { value: "", label: "All Exam Types" },
    ...examTypes.map((e) => ({
      value: e,
      label: e,
    })),
  ];

  const renderDropdowns = () => (
    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-4 xl:grid-cols-8">
      {/* 1. College */}
      <SelectDropdown
        label="College"
        value={localValues.college}
        options={collegeOptions}
        onChange={(v) =>
          handleSetLocal({
            college: v,
            courseType: "",
            subjectType: "",
            course: "",
            semester: "",
            subject: "",
          })
        }
        clearable
      />

      {/* 2. Degree Type */}
      <SelectDropdown
        label="Degree Type"
        value={localValues.courseType}
        options={degreeTypeOptions}
        onChange={(v) =>
          handleSetLocal({
            courseType: v,
            subjectType: "",
            course: "",
            semester: "",
            subject: "",
          })
        }
        clearable
      />

      {/* 3. Stream */}
      <SelectDropdown
        label="Stream / Category"
        value={localValues.subjectType}
        options={streamOptions}
        onChange={(v) =>
          handleSetLocal({
            subjectType: v,
            course: "",
            semester: "",
            subject: "",
          })
        }
        clearable
      />

      {/* 4. Course */}
      <SelectDropdown
        label="Course"
        value={localValues.course}
        options={courseOptions}
        onChange={(v) =>
          handleSetLocal({
            course: v,
            semester: "",
            subject: "",
          })
        }
        clearable
        searchable
      />

      {/* 5. Semester */}
      <SelectDropdown
        label="Semester"
        value={localValues.semester}
        options={semesterOptions}
        onChange={(v) => handleSetLocal({ semester: v, subject: "" })}
        disabled={!localValues.course}
        clearable
      />

      {/* 6. Subject */}
      <SelectDropdown
        label="Subject / Paper"
        value={localValues.subject}
        options={subjectOptions}
        onChange={(v) => handleSetLocal({ subject: v })}
        disabled={!localValues.course}
        clearable
        searchable
      />

      {/* 7. Year */}
      <SelectDropdown
        label="Year"
        value={localValues.year}
        options={yearOptions}
        onChange={(v) => handleSetLocal({ year: v })}
        clearable
      />

      {/* 8. Exam Type */}
      <SelectDropdown
        label="Exam Type"
        value={localValues.examType}
        options={examTypeOptions}
        onChange={(v) => handleSetLocal({ examType: v })}
        clearable
      />
    </div>
  );

  return (
    <div className="rounded-xl border border-line bg-surface p-4 shadow-xs">
      {/* Mobile trigger */}
      <div className="flex items-center justify-between lg:hidden">
        <button
          type="button"
          onClick={() => setMobileSheet(true)}
          className="flex items-center gap-2 rounded-lg border border-line bg-surface-soft px-3.5 py-2 text-xs font-semibold text-navy hover:bg-line transition-colors shadow-2xs"
        >
          <SlidersHorizontal className="h-3.5 w-3.5 text-academic-blue" />
          <span>Filters</span>
          {activeCount > 0 && (
            <span className="grid h-4.5 min-w-4.5 place-items-center rounded-full bg-academic-blue px-1 text-[10px] font-bold text-white">
              {activeCount}
            </span>
          )}
        </button>

        {activeCount > 0 && (
          <button
            type="button"
            onClick={handleClear}
            className="flex items-center gap-1 text-xs text-ink-muted hover:text-navy"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Clear filters</span>
          </button>
        )}
      </div>

      {/* Desktop view */}
      <div className="hidden lg:block space-y-3">
        {renderDropdowns()}

        <div className="flex items-center justify-between border-t border-line/60 pt-3 text-xs">
          <div className="text-ink-muted">
            {activeCount > 0 ? (
              <span className="font-medium text-navy">{activeCount} filter(s) active</span>
            ) : (
              <span>All question papers shown</span>
            )}
          </div>

          <div className="flex items-center gap-2">
            {localActiveCount > 0 && (
              <button
                type="button"
                onClick={handleClear}
                className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 font-medium text-ink-muted hover:text-navy hover:bg-surface-soft transition-colors"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Reset</span>
              </button>
            )}

            <button
              type="button"
              onClick={handleApply}
              className="inline-flex items-center gap-1.5 rounded-lg bg-academic-blue px-4 py-1.5 font-semibold text-white hover:bg-academic-blue-dark transition-colors shadow-2xs"
            >
              <span>Apply Filters</span>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Bottom Sheet */}
      <AnimatePresence>
        {mobileSheet && (
          <div className="fixed inset-0 z-50 flex items-end justify-center lg:hidden">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setMobileSheet(false)}
              className="absolute inset-0 bg-navy/40 backdrop-blur-xs"
            />

            {/* Sheet Content */}
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 280 }}
              className="relative max-h-[85vh] w-full overflow-y-auto rounded-t-2xl border-t border-line bg-surface p-5 shadow-popover"
            >
              <div className="mb-4 flex items-center justify-between border-b border-line pb-3">
                <div className="flex items-center gap-2">
                  <SlidersHorizontal className="h-4 w-4 text-academic-blue" />
                  <h3 className="text-sm font-bold text-navy">Filter Question Papers</h3>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileSheet(false)}
                  className="rounded p-1 text-ink-muted hover:text-ink"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="space-y-3 pb-6">
                {renderDropdowns()}
              </div>

              {/* Sticky bottom actions */}
              <div className="sticky bottom-0 -mx-5 -mb-5 flex items-center justify-between gap-3 border-t border-line bg-surface p-4">
                <button
                  type="button"
                  onClick={handleClear}
                  className="flex-1 rounded-lg border border-line py-2.5 text-xs font-semibold text-ink-secondary hover:bg-surface-soft"
                >
                  Clear All
                </button>
                <button
                  type="button"
                  onClick={handleApply}
                  className="flex-1 rounded-lg bg-academic-blue py-2.5 text-xs font-semibold text-white hover:bg-academic-blue-dark shadow-xs"
                >
                  Apply Filters
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
