import { ArrowRight, CheckCircle2, FileUp, Info, RotateCcw, ShieldCheck } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Container, Page } from "@/components/Layout";
import { SelectDropdown, type DropdownOption } from "@/components/SelectDropdown";
import { UploadDropzone } from "@/components/UploadDropzone";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useQuery } from "@/hooks/useQuery";
import { ApiError, getColleges, getCourses, getExamTypes, getSubjects, submitUpload } from "@/services/api";
import type { ExamType } from "@/types";

const YEARS = Array.from({ length: 8 }, (_, i) => 2026 - i);

type Errors = Partial<Record<"college" | "course" | "semester" | "subject" | "year" | "examType" | "file", string>>;

export default function Upload() {
  usePageMeta("Upload a Question Paper", "Can't find a paper? Add it to the student repository.");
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
    () =>
      course && semester
        ? getSubjects(course, Number(semester), college || undefined)
        : Promise.resolve([]),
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

  // Build SelectDropdown options
  const collegeOptions: DropdownOption[] = (collegesQuery.data ?? []).map((c) => ({
    value: c.id,
    label: c.name,
    sublabel: c.location,
    badge: c.code,
  }));

  const courseOptions: DropdownOption[] = [
    { value: "", label: "Select course..." },
    ...(coursesQuery.data ?? []).map((c) => ({
      value: c.id,
      label: `${c.code} — ${c.name}`,
      badge: `${c.semesters} Sem`,
    })),
  ];

  const semesterOptions: DropdownOption[] = [
    { value: "", label: "Select semester..." },
    ...Array.from({ length: maxSemesters }, (_, i) => ({
      value: String(i + 1),
      label: `Semester ${i + 1}`,
      badge: `Sem ${i + 1}`,
    })),
  ];

  const subjectOptions: DropdownOption[] = [
    { value: "", label: course && semester ? "Select subject..." : "Choose course & semester first" },
    ...(subjectsQuery.data ?? []).map((s) => ({
      value: s.id,
      label: `${s.shortName} — ${s.name}`,
    })),
  ];

  const yearOptions: DropdownOption[] = [
    { value: "", label: "Select year..." },
    ...YEARS.map((y) => ({
      value: String(y),
      label: `${y} Examination`,
      badge: String(y),
    })),
  ];

  const examTypeOptions: DropdownOption[] = (examTypesQuery.data ?? []).map((et) => ({
    value: et,
    label: et,
  }));

  if (status === "success") {
    return (
      <Page>
        <Container className="max-w-xl py-12 sm:py-16 text-center">
          <div className="rounded-2xl border border-line bg-surface p-8 shadow-subtle">
            <div className="mx-auto mb-4 grid h-14 w-14 place-items-center rounded-2xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-8 w-8" />
            </div>

            <h1 className="text-2xl font-bold tracking-tight text-navy">
              Question Paper Submitted
            </h1>
            <p className="mt-2 text-sm text-ink-muted leading-relaxed max-w-md mx-auto">
              Thank you for contributing! Your paper has been submitted to the queue and will be reviewed by student moderators before appearing in the public archive.
            </p>

            <div className="mt-7 flex flex-wrap justify-center gap-3">
              <Link
                to="/questions"
                className="inline-flex items-center gap-1.5 rounded-lg bg-academic-blue px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-academic-blue-dark transition-colors"
              >
                <span>Browse Question Bank</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <button
                type="button"
                onClick={() => {
                  setStatus("idle");
                  setFile(null);
                  setSubject("");
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-line bg-surface px-4 py-2.5 text-xs font-semibold text-navy hover:bg-surface-soft transition-colors"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Upload Another Paper</span>
              </button>
            </div>
          </div>
        </Container>
      </Page>
    );
  }

  return (
    <Page>
      {/* Editorial Header */}
      <section className="border-b border-[#D9DEE5] bg-[#F7F7F4] py-8 sm:py-12 bg-archive-grid">
        <Container className="max-w-3xl">
          <div className="inline-flex items-center gap-2 rounded-md border border-[#D9DEE5] bg-white px-3 py-1 font-mono text-xs font-bold text-[#081C2C] shadow-2xs mb-3">
            <span className="text-[#2563EB]">●</span>
            <span>MPC ARCHIVE / 13</span>
            <span className="text-[#CBD5E1]">|</span>
            <span className="text-[#667085]">COMMUNITY INGESTION</span>
          </div>

          <h1 className="text-3xl sm:text-4xl lg:text-5xl font-extrabold tracking-tight text-[#081C2C]">
            Upload a Question Paper
          </h1>
          <p className="mt-2 text-base text-[#4B5563] sm:text-lg leading-relaxed">
            Missing an exam paper from your department? Upload clear photos or scanned PDFs to contribute to the student archive.
          </p>

          {/* Workflow Steps Indicator: 01 UPLOAD -> 02 VERIFY -> 03 ARCHIVE */}
          <div className="mt-6 grid grid-cols-3 gap-3 border-t border-[#D9DEE5] pt-5">
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-[#2563EB]">01</span>
              <div>
                <p className="font-mono text-xs font-bold text-[#081C2C]">UPLOAD</p>
                <p className="text-[11px] text-[#667085] hidden sm:block">Submit PDF/Image</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-[#2563EB]">02</span>
              <div>
                <p className="font-mono text-xs font-bold text-[#081C2C]">VERIFY</p>
                <p className="text-[11px] text-[#667085] hidden sm:block">Curated for Quality</p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="font-mono text-xs font-bold text-[#2563EB]">03</span>
              <div>
                <p className="font-mono text-xs font-bold text-[#081C2C]">ARCHIVE</p>
                <p className="text-[11px] text-[#667085] hidden sm:block">Open for Everyone</p>
              </div>
            </div>
          </div>
        </Container>
      </section>

      <Container className="max-w-3xl py-8 sm:py-12">
        <form onSubmit={onSubmit} className="space-y-8">
          {/* Section 1: Paper Details */}
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-5 sm:p-7 shadow-paper">
            <h2 className="text-base font-bold text-[#081C2C] border-b border-[#D9DEE5] pb-3 mb-4">
              Paper Details
            </h2>

            <div className="space-y-4">
              <SelectDropdown
                label="College *"
                value={college}
                options={collegeOptions}
                onChange={(c) => {
                  setCollege(c);
                  setCourse("");
                  setSubject("");
                }}
              />
              {errors.college && <p className="text-xs text-danger font-medium">{errors.college}</p>}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <SelectDropdown
                    label="Course *"
                    value={course}
                    options={courseOptions}
                    onChange={(c) => {
                      setCourse(c);
                      setSubject("");
                    }}
                    searchable
                  />
                  {errors.course && <p className="mt-1 text-xs text-danger font-medium">{errors.course}</p>}
                </div>

                <div>
                  <SelectDropdown
                    label="Semester *"
                    value={semester}
                    options={semesterOptions}
                    onChange={(s) => {
                      setSemester(s);
                      setSubject("");
                    }}
                    disabled={!course}
                  />
                  {errors.semester && <p className="mt-1 text-xs text-danger font-medium">{errors.semester}</p>}
                </div>
              </div>

              <div>
                <SelectDropdown
                  label="Subject *"
                  value={subject}
                  options={subjectOptions}
                  onChange={setSubject}
                  disabled={!course || !semester}
                  searchable
                />
                {errors.subject && <p className="mt-1 text-xs text-danger font-medium">{errors.subject}</p>}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <SelectDropdown
                    label="Academic Year *"
                    value={year}
                    options={yearOptions}
                    onChange={setYear}
                  />
                  {errors.year && <p className="mt-1 text-xs text-danger font-medium">{errors.year}</p>}
                </div>

                <div>
                  <SelectDropdown
                    label="Exam Type *"
                    value={examType}
                    options={examTypeOptions}
                    onChange={setExamType}
                  />
                  {errors.examType && <p className="mt-1 text-xs text-danger font-medium">{errors.examType}</p>}
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: File Dropzone */}
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-5 sm:p-7 shadow-paper">
            <h2 className="text-base font-bold text-[#081C2C] border-b border-[#D9DEE5] pb-3 mb-4">
              File Upload
            </h2>

            <UploadDropzone
              file={file}
              onChange={setFile}
              error={errors.file}
            />
          </div>

          {/* Review Explanation */}
          <div className="flex items-start gap-3 rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] p-4 text-xs text-[#4B5563]">
            <ShieldCheck className="h-4 w-4 text-[#2563EB] shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              <span className="font-bold text-[#081C2C]">Quality Assurance: </span>
              Your upload will be reviewed by student moderators before being added to the public archive.
              Please ensure photos and scans are clear and readable.
            </p>
          </div>

          {status === "error" && (
            <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-xs text-red-600 font-mono">
              {failMsg}
            </div>
          )}

          {/* Submit Action */}
          <div>
            <button
              type="submit"
              disabled={status === "submitting"}
              className="flex h-12 w-full items-center justify-center gap-2 rounded-xl bg-[#081C2C] px-6 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-paper hover:bg-[#2563EB] transition-all duration-150 disabled:opacity-50"
            >
              <FileUp className="h-4 w-4" />
              <span>{status === "submitting" ? "Uploading Paper..." : "Submit Question Paper for Review"}</span>
            </button>
          </div>
        </form>
      </Container>
    </Page>
  );
}
