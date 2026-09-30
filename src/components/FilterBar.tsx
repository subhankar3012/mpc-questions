import { Check, Filter, RotateCcw, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useState } from "react";
import type { College, Course, Subject } from "@/types";
import { Button } from "./Button";
import { SelectField } from "./Field";
import { Modal } from "./Modal";

export type FilterValues = {
  college: string;
  course: string;
  semester: string;
  subject: string;
  year: string;
  examType: string;
};

export const EMPTY_FILTERS: FilterValues = {
  college: "",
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
  courses: Course[];
  subjects: Subject[];
  examTypes: string[];
  years: number[];
};

export function FilterBar({ values, onChange, colleges, courses, subjects, examTypes, years }: Props) {
  // Temporary local state for interactive filtering before "Apply Filters"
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

  // Render the filter dropdown controls
  const renderControls = (isMobile = false) => (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {/* College Filter */}
      <SelectField
        label="College"
        value={localValues.college}
        placeholder="All Colleges"
        options={colleges.map((c) => ({ value: c.id, label: `${c.name} (${c.code})` }))}
        onChange={(e) => handleSetLocal({ college: e.target.value, course: "", subject: "" })}
      />

      {/* Course Filter */}
      <SelectField
        label="Course"
        value={localValues.course}
        placeholder="All Courses"
        options={courses.map((c) => ({ value: c.id, label: `${c.code} — ${c.name}` }))}
        onChange={(e) => handleSetLocal({ course: e.target.value, semester: "", subject: "" })}
      />

      {/* Semester Filter */}
      <SelectField
        label="Semester"
        value={localValues.semester}
        placeholder="All Semesters"
        disabled={!selectedCourse}
        options={Array.from({ length: maxSemesters }, (_, i) => ({
          value: String(i + 1),
          label: `Semester ${i + 1}`,
        }))}
        onChange={(e) => handleSetLocal({ semester: e.target.value, subject: "" })}
      />

      {/* Subject Filter */}
      <SelectField
        label="Subject"
        value={localValues.subject}
        placeholder="All Subjects"
        options={subjects.map((s) => ({ value: s.id, label: s.name }))}
        onChange={(e) => handleSetLocal({ subject: e.target.value })}
      />

      {/* Year Filter */}
      <SelectField
        label="Year"
        value={localValues.year}
        placeholder="All Years"
        options={years.map((y) => ({ value: String(y), label: String(y) }))}
        onChange={(e) => handleSetLocal({ year: e.target.value })}
      />

      {/* Exam Type Filter */}
      <SelectField
        label="Exam Type"
        value={localValues.examType}
        placeholder="All Exams"
        options={examTypes.map((e) => ({ value: e, label: e }))}
        onChange={(e) => handleSetLocal({ examType: e.target.value })}
      />
    </div>
  );

  return (
    <div className="w-full">
      {/* Mobile Filter Trigger Button */}
      <div className="flex items-center gap-2 md:hidden">
        <Button
          variant="secondary"
          className="flex-1 justify-between font-medium text-xs h-9"
          onClick={() => {
            setLocalValues(values);
            setMobileSheet(true);
          }}
          icon={<SlidersHorizontal className="h-3.5 w-3.5" />}
        >
          <span>Filters</span>
          {activeCount > 0 && (
            <span className="rounded bg-brand px-1.5 py-0.5 text-[10px] font-semibold text-white">
              {activeCount} active
            </span>
          )}
        </Button>
        {activeCount > 0 && (
          <Button variant="ghost" size="sm" onClick={handleClear} icon={<X className="h-3.5 w-3.5" />}>
            Clear
          </Button>
        )}
      </div>

      {/* Mobile Filter Modal / Bottom Sheet */}
      <Modal
        open={mobileSheet}
        onClose={() => setMobileSheet(false)}
        title="Filter Papers"
        description="Filter by college, course, semester, subject, year and exam type."
      >
        <div className="space-y-4">
          {renderControls(true)}
          <div className="pt-3 border-t border-line flex items-center justify-end gap-2">
            <Button variant="secondary" size="md" onClick={handleClear} disabled={localActiveCount === 0}>
              Clear
            </Button>
            <Button variant="primary" size="md" onClick={handleApply}>
              Apply Filters
            </Button>
          </div>
        </div>
      </Modal>

      {/* Desktop Filter Panel matching prompt section 12:
          College       [ All Colleges ▼ ]
          Course        [ All Courses ▼ ]
          Semester      [ All Semesters ▼ ]
          Subject       [ All Subjects ▼ ]
          Year          [ All Years ▼ ]
          Exam Type     [ All Exams ▼ ]

          [ Apply Filters ]   [ Clear ]
      */}
      <div className="hidden md:block rounded-md border border-line bg-white p-4 shadow-xs">
        {renderControls(false)}
        <div className="mt-4 flex items-center justify-between border-t border-line pt-3">
          <span className="text-xs text-muted">
            {activeCount > 0 ? `${activeCount} filter${activeCount > 1 ? "s" : ""} applied` : "Showing all question papers"}
          </span>
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={handleClear}
              disabled={localActiveCount === 0 && activeCount === 0}
              icon={<RotateCcw className="h-3.5 w-3.5" />}
            >
              Clear
            </Button>
            <Button
              variant="primary"
              size="sm"
              onClick={handleApply}
              icon={<Check className="h-3.5 w-3.5" />}
            >
              Apply Filters
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
