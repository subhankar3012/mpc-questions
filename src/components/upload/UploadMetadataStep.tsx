import { AlertTriangle, ArrowLeft, ArrowRight, ExternalLink, FileCode2, FileText } from "lucide-react";
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { SelectDropdown } from "@/components/SelectDropdown";
import type { Course, ExamType, PaperTag, Semester, SubjectType } from "@/types";
import { checkDuplicateQuestionPaper } from "@/services/paperTagService";

export interface DuplicateMatch {
  exists: boolean;
  existingId?: string;
  slug?: string;
  title?: string;
}

export interface UploadMetadataState {
  departmentId: string;
  courseSlug: string;
  semester: string;
  semesterId: string;
  paperName: string;
  paperId?: string;
  paperCode: string;
  examType: ExamType;
  year: string;
}

interface UploadMetadataStepProps {
  values: UploadMetadataState;
  onChange: (next: UploadMetadataState) => void;
  departments: SubjectType[];
  courses: Course[];
  semesters: Semester[];
  suggestedPapers: PaperTag[];
  examTypes: ExamType[];
  onBack?: () => void;
  onNext: () => void;
  duplicate: DuplicateMatch;
  onDuplicateChange: (dup: DuplicateMatch) => void;
}

const YEAR_OPTIONS = Array.from({ length: 12 }, (_, i) => String(new Date().getFullYear() + 1 - i));

export function UploadMetadataStep({
  values,
  onChange,
  departments,
  courses,
  semesters,
  suggestedPapers,
  examTypes,
  onBack,
  onNext,
  duplicate,
  onDuplicateChange,
}: UploadMetadataStepProps) {
  const [checkingDup, setCheckingDup] = useState(false);

  const filteredCourses = values.departmentId
    ? courses.filter((c) => c.subjectTypeId === values.departmentId)
    : courses;

  const selectedCourse = courses.find(
    (c) => c.slug === values.courseSlug || c.id === values.courseSlug
  );

  // Real-time debounced duplicate check against PostgreSQL unique paper fingerprint
  useEffect(() => {
    const cleanSubject = values.paperName.trim();
    if (!selectedCourse?.id || !values.semester || cleanSubject.length < 2 || !values.year) {
      onDuplicateChange({ exists: false });
      return;
    }

    let cancelled = false;
    setCheckingDup(true);
    const timer = setTimeout(async () => {
      try {
        const res = await checkDuplicateQuestionPaper(
          selectedCourse.id,
          cleanSubject,
          Number(values.year),
          values.examType,
          Number(values.semester)
        );
        if (!cancelled) onDuplicateChange(res);
      } catch {
        if (!cancelled) onDuplicateChange({ exists: false });
      } finally {
        if (!cancelled) setCheckingDup(false);
      }
    }, 300);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    selectedCourse?.id,
    values.semester,
    values.paperName,
    values.year,
    values.examType,
  ]);

  const canProceed =
    Boolean(selectedCourse) &&
    Boolean(values.semester) &&
    values.paperName.trim().length >= 2 &&
    Boolean(values.year) &&
    Boolean(values.examType) &&
    !duplicate.exists &&
    !checkingDup;

  return (
    <div className="space-y-5 rounded-2xl border border-[#D9DEE5] bg-white p-4 sm:p-6 shadow-paper">
      <div>
        <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
          Step 2 of 3 · Academic Metadata
        </span>
        <h2 className="mt-1 text-lg sm:text-xl font-semibold text-[#0F172A]">
          Specify header code, subject name &amp; exam details
        </h2>
        <p className="mt-1 text-xs text-[#475569]">
          Select the department, semester, examination year, subject name, and exam type.
        </p>
      </div>

      {/* Live Duplicate Paper Warning */}
      {duplicate.exists && (
        <div
          role="alert"
          className="rounded-xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950"
        >
          <div className="flex items-start gap-2.5">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
            <div className="space-y-1.5">
              <p className="font-bold">This paper is already published in the archive</p>
              <p className="text-amber-900">
                {duplicate.title || "An identical paper already exists for this course, semester, subject, year, and exam type."}
              </p>
              <Link
                to={`/questions/${encodeURIComponent(duplicate.slug || duplicate.existingId || "")}`}
                className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#081C2C] px-3 py-1.5 font-mono text-[11px] font-bold text-white hover:bg-[#2563EB]"
              >
                <span>View Existing Post</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {/* Department / Programme (Single Unified Selector) */}
        <SelectDropdown
          label="Department / Programme *"
          placeholder="Select Department / Programme..."
          value={values.courseSlug}
          options={[
            { value: "", label: "Select Department / Programme..." },
            ...courses.map((c) => ({
              value: c.slug || c.id,
              label: c.name,
              sublabel: c.shortName || c.code || undefined,
            })),
          ]}
          onChange={(val) =>
            onChange({
              ...values,
              courseSlug: val,
              semester: "",
              semesterId: "",
            })
          }
          searchable
          sortMode="alpha"
        />

        {/* Semester */}
        <SelectDropdown
          label="Semester *"
          placeholder="Select Semester..."
          value={values.semester}
          disabled={!values.courseSlug}
          options={[
            { value: "", label: "Select Semester..." },
            ...semesters.map((s) => ({
              value: String(s.semesterNumber),
              label: s.name || `Semester ${s.semesterNumber}`,
            })),
          ]}
          onChange={(semNum) => {
            const matchedSem = semesters.find((s) => String(s.semesterNumber) === semNum);
            onChange({
              ...values,
              semester: semNum,
              semesterId: matchedSem?.id && !matchedSem.id.startsWith("sem-") ? matchedSem.id : "",
            });
          }}
          searchable={false}
          sortMode="semester-asc"
        />

        {/* Exam Year */}
        <SelectDropdown
          label="Examination Year *"
          placeholder="Select Year..."
          value={values.year}
          options={YEAR_OPTIONS.map((yr) => ({ value: yr, label: yr }))}
          onChange={(yr) => onChange({ ...values, year: yr })}
          searchable
          sortMode="year-desc"
        />

        {/* Subject Name with Datalist Suggestions */}
        <div>
          <label htmlFor="up-subject" className="mb-1 flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase text-[#081C2C]">
            <FileText className="h-3.5 w-3.5 text-[#2563EB]" />
            <span>Subject / Paper Name *</span>
          </label>
          <input
            id="up-subject"
            type="text"
            list="mpc-subject-suggestions"
            required
            value={values.paperName}
            onChange={(e) => {
              const nextName = e.target.value;
              const matched = suggestedPapers.find(
                (p) => p.name.toLowerCase() === nextName.trim().toLowerCase()
              );
              onChange({
                ...values,
                paperName: nextName,
                paperId: matched?.id,
                paperCode: matched?.code || values.paperCode,
              });
            }}
            placeholder="e.g. Database Management Systems"
            className="h-11 w-full rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] px-3 text-sm text-[#081C2C] focus:border-[#2563EB] focus:bg-white focus:outline-none"
          />
          <datalist id="mpc-subject-suggestions">
            {suggestedPapers.map((p) => (
              <option key={p.id} value={p.name} />
            ))}
          </datalist>
        </div>

        {/* Paper Code */}
        <div>
          <label htmlFor="up-code" className="mb-1 flex items-center gap-1.5 font-mono text-[11px] font-bold uppercase text-[#4B5563]">
            <FileCode2 className="h-3.5 w-3.5 text-[#667085]" />
            <span>Paper Code (Optional)</span>
          </label>
          <input
            id="up-code"
            type="text"
            value={values.paperCode}
            onChange={(e) => onChange({ ...values, paperCode: e.target.value.toUpperCase() })}
            placeholder="e.g. MCA-102 or CORE-11"
            className="h-11 w-full rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] px-3 font-mono text-sm text-[#081C2C] focus:border-[#2563EB] focus:bg-white focus:outline-none"
          />
        </div>
      </div>

      {/* Exam Type Selector */}
      <div>
        <span className="mb-2 block font-mono text-[11px] font-bold uppercase text-[#081C2C]">
          Exam Type *
        </span>
        <div className="flex flex-wrap gap-2">
          {examTypes.map((et) => {
            const active = values.examType === et;
            return (
              <button
                key={et}
                type="button"
                onClick={() => onChange({ ...values, examType: et })}
                className={`min-h-[44px] sm:min-h-[38px] rounded-xl border px-4 py-1.5 font-mono text-xs font-bold transition-colors cursor-pointer ${
                  active
                    ? "border-[#081C2C] bg-[#081C2C] text-white"
                    : "border-[#D9DEE5] bg-[#F7F7F4] text-[#4B5563] hover:border-[#2563EB] hover:text-[#081C2C]"
                }`}
              >
                {et}
              </button>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F1F3F5] pt-4">
        {onBack ? (
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#D9DEE5] bg-white px-4 py-2 font-mono text-xs font-bold text-[#081C2C] hover:bg-[#F7F7F4] cursor-pointer"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back</span>
          </button>
        ) : (
          <div />
        )}

        <button
          type="button"
          disabled={!canProceed}
          onClick={onNext}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#081C2C] px-5 py-2.5 font-mono text-xs font-bold text-white shadow-paper hover:bg-[#2563EB] disabled:opacity-40 transition-colors cursor-pointer"
        >
          <span>{checkingDup ? "Checking Archive..." : "Next: Review & Submit"}</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}
