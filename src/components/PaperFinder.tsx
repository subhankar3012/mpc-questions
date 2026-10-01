import { RotateCcw, Search, Sparkles } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useNavigate } from "react-router-dom";
import { SelectDropdown, type DropdownOption } from "@/components/SelectDropdown";
import { useQuery } from "@/hooks/useQuery";
import { getColleges, getCourses, getSubjects, getYears } from "@/services/api";

const EXAM_TYPE_OPTIONS: DropdownOption[] = [
  { value: "", label: "Any Exam Type", sublabel: "Regular, Back, Mid" },
  { value: "Regular", label: "Regular", sublabel: "Main End-Term Exam" },
  { value: "Back", label: "Back", sublabel: "Improvement / Arrear" },
  { value: "Mid", label: "Mid", sublabel: "Mid-Semester Internal" },
  { value: "Practical", label: "Practical", sublabel: "Lab Examination" },
  { value: "Internal", label: "Internal", sublabel: "Internal Assessment" },
  { value: "Other", label: "Other", sublabel: "Special Session" },
];

export function PaperFinder() {
  const navigate = useNavigate();

  // Progressive selection state (MPC Autonomous College default)
  const [college, setCollege] = useState("mpc");
  const [course, setCourse] = useState("");
  const [semester, setSemester] = useState("");
  const [subject, setSubject] = useState("");
  const [year, setYear] = useState("");
  const [examType, setExamType] = useState("");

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

  // Progressive unlocking flags
  const isCollegeSelected = Boolean(college);
  const isCourseSelected = Boolean(course);
  const isSemesterSelected = Boolean(semester);

  // Active course metadata
  const selectedCourseObj = coursesQuery.data?.find((c) => c.id === course);
  const maxSemesters = selectedCourseObj?.semesters ?? 6;

  // Change handlers with progressive downstream resetting
  const handleCollegeChange = (c: string) => {
    setCollege(c);
    setCourse("");
    setSemester("");
    setSubject("");
    setYear("");
  };

  const handleCourseChange = (c: string) => {
    setCourse(c);
    setSemester("");
    setSubject("");
    setYear("");
  };

  const handleSemesterChange = (s: string) => {
    setSemester(s);
    setSubject("");
  };

  const handleReset = () => {
    setCollege("mpc");
    setCourse("");
    setSemester("");
    setSubject("");
    setYear("");
    setExamType("");
  };

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (college) params.set("college", college);
    if (course) params.set("course", course);
    if (semester) params.set("semester", semester);
    if (subject) params.set("subject", subject);
    if (year) params.set("year", year);
    if (examType) params.set("examType", examType);
    navigate(`/questions${params.toString() ? `?${params.toString()}` : ""}`);
  };

  // Build options for SelectDropdown
  const collegeOptions: DropdownOption[] = (collegesQuery.data ?? []).map((c) => ({
    value: c.id,
    label: c.name,
    sublabel: c.location,
    badge: c.code,
  }));

  const courseOptions: DropdownOption[] = [
    { value: "", label: "Select Course..." },
    ...(coursesQuery.data ?? []).map((c) => ({
      value: c.id,
      label: `${c.code} — ${c.name}`,
      badge: `${c.semesters} Sem`,
    })),
  ];

  const semesterOptions: DropdownOption[] = [
    { value: "", label: "Any Semester" },
    ...Array.from({ length: maxSemesters }, (_, i) => ({
      value: String(i + 1),
      label: `Semester ${i + 1}`,
      badge: `Sem ${i + 1}`,
    })),
  ];

  const subjectOptions: DropdownOption[] = [
    { value: "", label: isCourseSelected ? "Any Subject" : "Select course first" },
    ...(subjectsQuery.data ?? []).map((s) => ({
      value: s.id,
      label: `${s.shortName} — ${s.name}`,
      badge: `Sem ${s.semester}`,
    })),
  ];

  const yearOptions: DropdownOption[] = [
    { value: "", label: "Any Year" },
    ...(yearsQuery.data ?? []).map((y) => ({
      value: String(y),
      label: `${y} Examination`,
      badge: String(y),
    })),
  ];

  const hasAnyFilter = course || semester || subject || year || examType;

  return (
    <div className="relative rounded-2xl border border-line bg-surface p-5 sm:p-7 shadow-finder transition-shadow">
      {/* Header of the Hero Finder */}
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <div className="flex items-center gap-2">
          <div className="grid h-6 w-6 place-items-center rounded bg-blue-50 text-academic-blue">
            <Search className="h-3.5 w-3.5" />
          </div>
          <h2 className="text-[16px] font-bold tracking-tight text-navy">
            Find a Question Paper
          </h2>
          <span className="hidden sm:inline-flex items-center gap-1 rounded bg-surface-soft px-2 py-0.5 text-[11px] font-medium text-ink-muted">
            <Sparkles className="h-3 w-3 text-academic-blue" /> Quick Filter
          </span>
        </div>

        {hasAnyFilter && (
          <button
            type="button"
            onClick={handleReset}
            className="flex items-center gap-1 text-xs font-medium text-ink-muted hover:text-navy transition-colors"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Reset filters</span>
          </button>
        )}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Row 1: College, Course, Semester, Subject */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <SelectDropdown
            label="College"
            value={college}
            options={collegeOptions}
            onChange={handleCollegeChange}
            searchable
          />

          <SelectDropdown
            label="Course"
            placeholder="Choose Course..."
            value={course}
            options={courseOptions}
            onChange={handleCourseChange}
            disabled={!isCollegeSelected}
            searchable
          />

          <SelectDropdown
            label="Semester"
            placeholder={isCourseSelected ? "Any Semester" : "Select course"}
            value={semester}
            options={semesterOptions}
            onChange={handleSemesterChange}
            disabled={!isCourseSelected}
          />

          <SelectDropdown
            label="Subject"
            placeholder={isCourseSelected ? "Any Subject" : "Select course"}
            value={subject}
            options={subjectOptions}
            onChange={setSubject}
            disabled={!isCourseSelected}
            searchable
          />
        </div>

        {/* Row 2: Year, Exam Type, and Find Papers Action */}
        <div className="grid grid-cols-1 items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <SelectDropdown
            label="Academic Year"
            placeholder="Any Year"
            value={year}
            options={yearOptions}
            onChange={setYear}
          />

          <SelectDropdown
            label="Exam Type"
            placeholder="Any Exam Type"
            value={examType}
            options={EXAM_TYPE_OPTIONS}
            onChange={setExamType}
          />

          {/* Spacer on desktop lg to align button to the far right */}
          <div className="hidden lg:block" />

          {/* Submit Action */}
          <div>
            <button
              type="submit"
              className="group flex h-[46px] w-full items-center justify-center gap-2 rounded-lg bg-academic-blue px-5 text-sm font-semibold text-white shadow-xs hover:bg-academic-blue-dark transition-all duration-150 active:scale-[0.99] focus:ring-2 focus:ring-academic-blue focus:ring-offset-2"
            >
              <Search className="h-4 w-4 transition-transform group-hover:scale-110" />
              <span>Find Papers</span>
            </button>
          </div>
        </div>
      </form>
    </div>
  );
}
