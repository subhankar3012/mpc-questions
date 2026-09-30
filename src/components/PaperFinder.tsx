import { Check, Search } from "lucide-react";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/Button";
import { SelectField } from "@/components/Field";
import { useQuery } from "@/hooks/useQuery";
import { getColleges, getCourses, getSubjects, getYears } from "@/services/api";

export function PaperFinder() {
  const navigate = useNavigate();

  // Progressive selection state
  // Default to MPC college as it's the primary repository college, but allows changing
  const [college, setCollege] = useState("mpc");
  const [course, setCourse] = useState("");
  const [semester, setSemester] = useState("");
  const [subject, setSubject] = useState("");
  const [year, setYear] = useState("");

  const collegesQuery = useQuery(getColleges);
  const coursesQuery = useQuery(() => getCourses(college || undefined), [college]);
  const subjectsQuery = useQuery(
    () => (course ? getSubjects(course, semester ? Number(semester) : undefined, college || undefined) : Promise.resolve([])),
    [course, semester, college],
  );
  const yearsQuery = useQuery(getYears);

  // Progressive unlocking flags
  const isCollegeSelected = Boolean(college);
  const isCourseSelected = Boolean(course);
  const isSemesterSelected = Boolean(semester);
  const isSubjectSelected = Boolean(subject);

  // Reset downstream selections when an upstream selector changes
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

  const selectedCourseObj = coursesQuery.data?.find((c) => c.id === course);
  const maxSemesters = selectedCourseObj?.semesters ?? 6;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    if (college) params.set("college", college);
    if (course) params.set("course", course);
    if (semester) params.set("semester", semester);
    if (subject) params.set("subject", subject);
    if (year) params.set("year", year);
    navigate(`/questions${params.toString() ? `?${params.toString()}` : ""}`);
  };

  return (
    <div className="rounded-md border border-line bg-white shadow-xs">
      <div className="border-b border-line px-5 py-3.5 flex items-center justify-between">
        <h2 className="text-sm font-semibold tracking-tight text-ink">Find Question Papers</h2>
        {isCollegeSelected && (
          <span className="inline-flex items-center gap-1 text-xs text-muted">
            <Check className="h-3.5 w-3.5 text-brand" />
            <span className="font-medium text-ink-soft">
              {collegesQuery.data?.find((c) => c.id === college)?.code ?? "MPC"} selected
            </span>
          </span>
        )}
      </div>

      <form onSubmit={handleSubmit} className="p-4 sm:p-5">
        {/* Desktop 2-column grid layout matching prompt section 7:
            ┌────────────────┬────────────────┐
            │ College        │ Course         │
            │ Select...   ▼  │ Select...  ▼  │
            ├────────────────┼────────────────┤
            │ Semester       │ Subject        │
            │ Select...   ▼  │ Select...  ▼  │
            ├────────────────┼────────────────┤
            │ Year           │                │
            │ Any Year    ▼  │ [Find Papers]  │
            └────────────────┴────────────────┘
        */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          {/* 1. College */}
          <div>
            <SelectField
              label="College"
              value={college}
              placeholder="Select College"
              options={(collegesQuery.data ?? []).map((col) => ({
                value: col.id,
                label: `${col.name} (${col.code})`,
              }))}
              onChange={(e) => handleCollegeChange(e.target.value)}
            />
          </div>

          {/* 2. Course - enabled after College is selected */}
          <div>
            <SelectField
              label="Course"
              value={course}
              placeholder="Select Course"
              disabled={!isCollegeSelected}
              options={(coursesQuery.data ?? []).map((c) => ({
                value: c.id,
                label: `${c.code} — ${c.name}`,
              }))}
              onChange={(e) => handleCourseChange(e.target.value)}
            />
          </div>

          {/* 3. Semester - enabled after Course is selected */}
          <div>
            <SelectField
              label="Semester"
              value={semester}
              placeholder="Select Semester"
              disabled={!isCourseSelected}
              options={Array.from({ length: maxSemesters }, (_, i) => ({
                value: String(i + 1),
                label: `Semester ${i + 1}`,
              }))}
              onChange={(e) => handleSemesterChange(e.target.value)}
            />
          </div>

          {/* 4. Subject - enabled after Semester is selected */}
          <div>
            <SelectField
              label="Subject"
              value={subject}
              placeholder="Select Subject"
              disabled={!isSemesterSelected}
              options={(subjectsQuery.data ?? []).map((s) => ({
                value: s.id,
                label: `${s.name} (${s.shortName})`,
              }))}
              onChange={(e) => setSubject(e.target.value)}
            />
          </div>

          {/* 5. Year - active once course/subject selected */}
          <div>
            <SelectField
              label="Year"
              value={year}
              placeholder="Any Year"
              disabled={!isCourseSelected}
              options={(yearsQuery.data ?? [2025, 2024, 2023, 2022, 2021]).map((y) => ({
                value: String(y),
                label: String(y),
              }))}
              onChange={(e) => setYear(e.target.value)}
            />
          </div>

          {/* 6. Find Papers Action Button */}
          <div className="flex flex-col justify-end">
            <span className="text-xs font-semibold uppercase tracking-wider text-transparent select-none hidden sm:block mb-1.5">
              Action
            </span>
            <Button
              type="submit"
              size="md"
              className="w-full font-semibold"
              icon={<Search className="h-4 w-4" />}
            >
              Find Papers
            </Button>
          </div>
        </div>
      </form>
    </div>
  );
}
