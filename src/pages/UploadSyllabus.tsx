import { CheckCircle2, FileText, GraduationCap, Home as HomeIcon, Loader2, Upload } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AsyncBoundary } from "@/components/AsyncBoundary";
import { Container, Page } from "@/components/Layout";
import { SelectDropdown } from "@/components/SelectDropdown";
import { useToast } from "@/components/Toast";
import { TurnstileWidget } from "@/components/TurnstileWidget";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useQuery } from "@/hooks/useQuery";
import { supabase } from "@/lib/supabase";
import { getCourses, getSubjectTypes } from "@/services/courseService";
import { uploadSyllabus, type SyllabusRecord } from "@/services/syllabusService";

const REG_YEARS = ["2026", "2025", "2024", "2023", "2022", "2021", "2020"];

export default function UploadSyllabus() {
  usePageMeta(
    "Upload Course Syllabus | MPC Questions",
    "Upload official CBCS and NEP curriculum PDFs for courses at MPC Autonomous College, Baripada.",
    undefined,
    { isNoindex: true }
  );

  const [params] = useSearchParams();
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);

  const [departmentId, setDepartmentId] = useState("");
  const [courseId, setCourseId] = useState(params.get("course") || "");
  const [regulationYear, setRegulationYear] = useState(params.get("year") || "2025");
  const [title, setTitle] = useState("");
  const [userEditedTitle, setUserEditedTitle] = useState(false);
  const [description, setDescription] = useState("");
  const [uploadedByName, setUploadedByName] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [isAdminSession, setIsAdminSession] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [created, setCreated] = useState<SyllabusRecord | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data?.session?.user) return;
      const { data: isAdm } = await supabase.rpc("is_admin", { lookup_uid: data.session.user.id });
      setIsAdminSession(isAdm === true);
    });
  }, []);

  // Warn user if leaving with an attached unsubmitted syllabus PDF
  useEffect(() => {
    if (!file || created) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [file, created]);

  const deptsQuery = useQuery(() => getSubjectTypes(), []);
  const coursesQuery = useQuery(() => getCourses({ isActive: true }), []);

  const selectedCourse = (coursesQuery.data || []).find(
    (c) => c.id === courseId || c.slug === courseId
  );

  useEffect(() => {
    if (userEditedTitle || !selectedCourse) return;
    setTitle(`${selectedCourse.shortName || selectedCourse.name} Syllabus (${regulationYear})`);
  }, [selectedCourse?.id, regulationYear, userEditedTitle]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg("");

    if (!selectedCourse) {
      setErrorMsg("Please select a course.");
      return;
    }
    if (!file) {
      setErrorMsg("Please attach a PDF syllabus file.");
      return;
    }
    if (!isAdminSession && !turnstileToken) {
      setErrorMsg("Please complete Turnstile verification.");
      return;
    }

    setSubmitting(true);
    try {
      const record = await uploadSyllabus({
        courseId: selectedCourse.id,
        regulationYear,
        title: title.trim() || `${selectedCourse.shortName} Syllabus ${regulationYear}`,
        file,
        description: description.trim() || undefined,
        uploadedByName: uploadedByName.trim() || undefined,
        turnstileToken: turnstileToken || undefined,
      });
      setCreated(record);
      toast("Syllabus uploaded!", "success");
    } catch (err: any) {
      setErrorMsg(err?.message || "Failed to upload syllabus.");
    } finally {
      setSubmitting(false);
    }
  };

  if (created) {
    return (
      <Page className="py-12">
        <Container>
          <div className="mx-auto max-w-xl rounded-2xl border border-[#D9DEE5] bg-white p-8 text-center shadow-paper">
            <CheckCircle2 className="mx-auto mb-3 h-10 w-10 text-emerald-600" />
            <h1 className="text-xl font-extrabold text-[#081C2C]">Syllabus Submitted</h1>
            <p className="mt-2 text-sm text-[#4B5563]">{created.title}</p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                to="/syllabus"
                className="inline-flex min-h-[44px] items-center rounded-xl bg-[#081C2C] px-5 py-2.5 font-mono text-xs font-bold text-white hover:bg-[#2563EB]"
              >
                Browse Syllabi →
              </Link>
              <button
                type="button"
                onClick={() => {
                  setCreated(null);
                  setFile(null);
                  setDescription("");
                  setTurnstileToken("");
                }}
                className="inline-flex min-h-[44px] items-center rounded-xl border border-[#D9DEE5] bg-white px-5 py-2.5 font-mono text-xs font-bold text-[#081C2C] cursor-pointer"
              >
                Upload Another
              </button>
            </div>
          </div>
        </Container>
      </Page>
    );
  }

  return (
    <Page className="py-6 sm:py-10">
      <Container className="space-y-6">
        <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <nav className="mb-1.5 flex items-center gap-2 font-mono text-xs font-semibold text-[#667085]" aria-label="Breadcrumb">
            <Link to="/" className="inline-flex items-center gap-1 hover:text-[#2563EB]">
              <HomeIcon className="h-3.5 w-3.5" />
              <span>HOME</span>
            </Link>
            <span>/</span>
            <Link to="/syllabus" className="hover:text-[#2563EB]">SYLLABI</Link>
            <span>/</span>
            <span className="font-bold text-[#081C2C]">UPLOAD</span>
          </nav>
          <h1 className="flex items-center gap-2 text-2xl sm:text-3xl font-extrabold text-[#081C2C]">
            <GraduationCap className="h-7 w-7 text-[#2563EB]" />
            <span>Upload Official Syllabus PDF</span>
          </h1>
        </div>

        <AsyncBoundary
          loading={coursesQuery.loading || deptsQuery.loading}
          error={coursesQuery.error}
          onRetry={coursesQuery.retry}
          skeletonPreset="list"
        >
          <form
            onSubmit={handleSubmit}
            className="space-y-5 rounded-2xl border border-[#D9DEE5] bg-white p-5 sm:p-6 shadow-paper"
          >
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <SelectDropdown
                label="Department / Programme *"
                placeholder="Select Department / Programme..."
                value={courseId}
                options={[
                  { value: "", label: "Select Department / Programme..." },
                  ...(coursesQuery.data || []).map((c) => ({
                    value: c.id,
                    label: c.name,
                    sublabel: c.shortName || c.code || undefined,
                  })),
                ]}
                onChange={(val) => setCourseId(val)}
                searchable
                sortMode="alpha"
              />

              <SelectDropdown
                label="Regulation Year *"
                placeholder="Select Year..."
                value={regulationYear}
                options={REG_YEARS.map((y) => ({ value: y, label: y }))}
                onChange={(val) => setRegulationYear(val)}
                searchable
                sortMode="year-desc"
              />

              <div>
                <label htmlFor="sy-name" className="mb-1 block font-mono text-[11px] font-bold uppercase text-[#4B5563]">
                  Contributor Name (Optional)
                </label>
                <input
                  id="sy-name"
                  type="text"
                  value={uploadedByName}
                  onChange={(e) => setUploadedByName(e.target.value)}
                  placeholder="Student Contributor"
                  className="h-11 w-full rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] px-3 text-sm text-[#081C2C]"
                />
              </div>
            </div>

            <div>
              <label htmlFor="sy-title" className="mb-1 block font-mono text-[11px] font-bold uppercase text-[#081C2C]">
                Syllabus Title *
              </label>
              <input
                id="sy-title"
                type="text"
                required
                value={title}
                onChange={(e) => {
                  setUserEditedTitle(true);
                  setTitle(e.target.value);
                }}
                placeholder="e.g. MCA Complete CBCS Syllabus (2025)"
                className="h-11 w-full rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] px-3 text-sm text-[#081C2C]"
              />
            </div>

            <div>
              <label htmlFor="sy-desc" className="mb-1 block font-mono text-[11px] font-bold uppercase text-[#4B5563]">
                Description (Optional)
              </label>
              <textarea
                id="sy-desc"
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Curriculum details, CBCS/NEP version, semesters covered..."
                className="w-full rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] p-3 text-sm text-[#081C2C]"
              />
            </div>

            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className="flex min-h-[110px] w-full flex-col items-center justify-center rounded-2xl border-2 border-dashed border-[#2563EB]/40 bg-[#EFF6FF]/40 p-5 text-center hover:border-[#2563EB] cursor-pointer"
            >
              <input
                ref={fileRef}
                type="file"
                accept="application/pdf,.pdf"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) setFile(f);
                }}
              />
              {file ? (
                <div className="flex items-center gap-2 text-sm font-bold text-[#081C2C]">
                  <FileText className="h-5 w-5 text-[#2563EB]" />
                  <span>{file.name}</span>
                </div>
              ) : (
                <>
                  <Upload className="mb-2 h-6 w-6 text-[#2563EB]" />
                  <span className="text-sm font-bold text-[#081C2C]">
                    Select Official Syllabus PDF (max 30 MB)
                  </span>
                </>
              )}
            </button>

            {!isAdminSession && (
              <TurnstileWidget
                onSuccess={(tok) => setTurnstileToken(tok)}
                onExpire={() => setTurnstileToken("")}
              />
            )}

            {errorMsg && (
              <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-800">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#081C2C] px-6 py-3 font-mono text-xs font-bold text-white shadow-paper hover:bg-[#2563EB] disabled:opacity-50 cursor-pointer"
            >
              {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              <span>{submitting ? "Uploading Syllabus PDF..." : "Submit Syllabus"}</span>
            </button>
          </form>
        </AsyncBoundary>
        </div>
      </Container>
    </Page>
  );
}
