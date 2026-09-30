import { Check } from "lucide-react";
import { useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { Button, ButtonLink } from "@/components/Button";
import { SelectField } from "@/components/Field";
import { Container, Page } from "@/components/Layout";
import { UploadDropzone } from "@/components/UploadDropzone";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useQuery } from "@/hooks/useQuery";
import { ApiError, getColleges, getCourses, getExamTypes, getSubjects, submitUpload } from "@/services/api";
import type { ExamType } from "@/types";

const YEARS = Array.from({ length: 12 }, (_, i) => 2026 - i);

type Errors = Partial<Record<"college" | "course" | "semester" | "subject" | "year" | "examType" | "file", string>>;

export default function Upload() {
  usePageMeta("Upload a Question Paper", "Can't find a paper? Upload yours and help build the collection.");
  const [params] = useSearchParams();

  const [college, setCollege] = useState(params.get("college") ?? "mpc");
  const [course, setCourse] = useState(params.get("course") ?? "");
  const [semester, setSemester] = useState(params.get("semester") ?? "");
  const [subject, setSubject] = useState(params.get("subject") ?? "");
  const [year, setYear] = useState(params.get("year") ?? "");
  const [examType, setExamType] = useState(params.get("exam") ?? "End Semester");
  const [file, setFile] = useState<File | null>(null);

  const [errors, setErrors] = useState<Errors>({});
  const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [failMsg, setFailMsg] = useState("");

  const collegesQuery = useQuery(getColleges);
  const coursesQuery = useQuery(() => getCourses(college || undefined), [college]);
  const examTypesQuery = useQuery(getExamTypes);
  const subjectsQuery = useQuery(
    () => (course && semester ? getSubjects(course, Number(semester), college || undefined) : Promise.resolve([])),
    [course, semester, college],
  );

  const selectedCourse = coursesQuery.data?.find((c) => c.id === course);
  const maxSemesters = selectedCourse?.semesters ?? 6;

  const validate = () => {
    const e: Errors = {};
    if (!college) e.college = "Please select a college.";
    if (!course) e.course = "Please select a course.";
    if (!semester) e.semester = "Please select a semester.";
    if (!subject) e.subject = "Please select a subject.";
    if (!year) e.year = "Please select an exam year.";
    if (!examType) e.examType = "Please select an exam type.";
    if (!file) e.file = "Please choose a question paper file.";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const onSubmit = async (ev: FormEvent) => {
    ev.preventDefault();
    if (!validate() || !file) return;
    setStatus("submitting");
    try {
      await submitUpload({
        collegeId: college,
        courseId: course,
        semester: Number(semester),
        subjectId: subject,
        year: Number(year),
        examType: examType as ExamType,
        file,
      });
      setStatus("success");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      const e = err as ApiError;
      setFailMsg(
        e.kind === "invalid"
          ? e.message
          : e.kind === "network"
          ? "Network error. Please check your connection."
          : "Something went wrong. Please try again.",
      );
      setStatus("error");
    }
  };

  const handleReset = () => {
    setFile(null);
    setSubject("");
    setYear("");
    setStatus("idle");
  };

  // 18. UPLOAD SUCCESS STATE matching prompt exactly:
  // ✓ Paper submitted
  // Thanks for contributing to MPC Questions.
  // Your paper will appear after review.
  // [ Back to Question Bank ]
  if (status === "success") {
    return (
      <Page>
        <Container className="max-w-lg py-16 text-center">
          <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded bg-brand text-white">
            <Check className="h-6 w-6" strokeWidth={3} aria-hidden />
          </div>
          <h1 className="text-xl font-bold tracking-tight text-ink">✓ Paper submitted</h1>
          <p className="mt-2 text-sm text-ink-soft">Thanks for contributing to MPC Questions.</p>
          <p className="mt-1 text-xs text-muted">Your paper will appear after review.</p>

          <div className="mt-8 flex flex-col sm:flex-row justify-center gap-3">
            <ButtonLink to="/questions" variant="primary" size="md">
              Back to Question Bank
            </ButtonLink>
            <Button variant="secondary" size="md" onClick={handleReset}>
              Upload another
            </Button>
          </div>
        </Container>
      </Page>
    );
  }

  return (
    <Page>
      <Container className="max-w-xl py-8 sm:py-12">
        {/* 16. Header */}
        <header className="mb-6">
          <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">Upload a Question Paper</h1>
          <p className="mt-1 text-sm text-muted">
            Can't find a paper? Upload yours and help build the collection.
          </p>
        </header>

        {/* Upload Form */}
        <form onSubmit={onSubmit} noValidate className="space-y-5 rounded-md border border-line bg-white p-5 sm:p-6 shadow-xs">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            {/* College * (Requirement: College must be part of the upload form for future multi-college support) */}
            <div className="sm:col-span-2">
              <SelectField
                label="College *"
                value={college}
                placeholder="Select College"
                error={errors.college}
                options={(collegesQuery.data ?? []).map((col) => ({
                  value: col.id,
                  label: `${col.name} (${col.code})`,
                }))}
                onChange={(e) => {
                  setCollege(e.target.value);
                  setCourse("");
                  setSubject("");
                }}
              />
            </div>

            {/* Course * */}
            <div>
              <SelectField
                label="Course *"
                value={course}
                placeholder="Select Course"
                error={errors.course}
                disabled={!college}
                options={(coursesQuery.data ?? []).map((c) => ({
                  value: c.id,
                  label: `${c.code} — ${c.name}`,
                }))}
                onChange={(e) => {
                  setCourse(e.target.value);
                  setSubject("");
                }}
              />
            </div>

            {/* Semester * */}
            <div>
              <SelectField
                label="Semester *"
                value={semester}
                placeholder="Select Semester"
                error={errors.semester}
                disabled={!course}
                options={Array.from({ length: maxSemesters }, (_, i) => ({
                  value: String(i + 1),
                  label: `Semester ${i + 1}`,
                }))}
                onChange={(e) => {
                  setSemester(e.target.value);
                  setSubject("");
                }}
              />
            </div>

            {/* Subject * */}
            <div className="sm:col-span-2">
              <SelectField
                label="Subject *"
                value={subject}
                placeholder="Select Subject"
                error={errors.subject}
                disabled={!course || !semester}
                options={(subjectsQuery.data ?? []).map((s) => ({
                  value: s.id,
                  label: `${s.name} (${s.shortName})`,
                }))}
                onChange={(e) => setSubject(e.target.value)}
              />
            </div>

            {/* Year * */}
            <div>
              <SelectField
                label="Year *"
                value={year}
                placeholder="Select Year"
                error={errors.year}
                options={YEARS.map((y) => ({
                  value: String(y),
                  label: String(y),
                }))}
                onChange={(e) => setYear(e.target.value)}
              />
            </div>

            {/* Exam Type * */}
            <div>
              <SelectField
                label="Exam Type *"
                value={examType}
                placeholder="Select Exam Type"
                error={errors.examType}
                options={(examTypesQuery.data ?? ["End Semester", "Mid Semester", "Back Examination", "Internal", "Practical"]).map((t) => ({
                  value: t,
                  label: t,
                }))}
                onChange={(e) => setExamType(e.target.value)}
              />
            </div>
          </div>

          {/* 17. Question Paper File Dropzone */}
          <div className="pt-2">
            <span className="block text-xs font-semibold uppercase tracking-wider text-ink-soft mb-1.5">
              Question Paper *
            </span>
            <UploadDropzone file={file} onChange={setFile} error={errors.file} />
          </div>

          {status === "error" && (
            <p role="alert" className="text-xs text-danger">
              {failMsg}
            </p>
          )}

          {/* Submit Paper Button */}
          <div className="pt-2">
            <Button
              type="submit"
              variant="primary"
              size="md"
              className="w-full font-semibold"
              loading={status === "submitting"}
            >
              Submit Paper
            </Button>
          </div>
        </form>
      </Container>
    </Page>
  );
}
