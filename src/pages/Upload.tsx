import { CheckCircle2, FileUp, Home as HomeIcon, Plus } from "lucide-react";
import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AsyncBoundary } from "@/components/AsyncBoundary";
import { Container, Page } from "@/components/Layout";
import { useToast } from "@/components/Toast";
import {
  UploadMetadataStep,
  type DuplicateMatch,
  type UploadMetadataState,
} from "@/components/upload/UploadMetadataStep";
import { UploadPreviewStep } from "@/components/upload/UploadPreviewStep";
import { UploadScansStep, type WizardScanItem } from "@/components/upload/UploadScansStep";
import { usePageMeta } from "@/hooks/usePageMeta";
import { useQuery } from "@/hooks/useQuery";
import { supabase } from "@/lib/supabase";
import { generateUuid } from "@/lib/uuid";
import { getCourses, getSemesters, getSubjectTypes } from "@/services/courseService";
import { getPapersForCourse } from "@/services/paperTagService";
import { getExamTypes } from "@/services/questionPaperService";
import { uploadPaperPage } from "@/services/storageService";
import { submitUpload } from "@/services/uploadService";

export default function Upload() {
  usePageMeta(
    "Upload Question Paper | MPC Questions",
    "Contribute previous-year examination scans to the MPC Autonomous College archive.",
    undefined,
    { isNoindex: true }
  );

  const [params] = useSearchParams();
  const toast = useToast();

  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [paperSessionId, setPaperSessionId] = useState(() => generateUuid());
  const [isAdminSession, setIsAdminSession] = useState(false);

  const [metadata, setMetadata] = useState<UploadMetadataState>({
    departmentId: "",
    courseSlug: params.get("course") || "",
    semester: params.get("semester") || "",
    semesterId: "",
    paperName: "",
    paperCode: "",
    examType: "Semester",
    year: String(new Date().getFullYear()),
  });

  const [duplicate, setDuplicate] = useState<DuplicateMatch>({ exists: false });
  const [scans, setScans] = useState<WizardScanItem[]>([]);
  const [turnstileToken, setTurnstileToken] = useState("");
  const [customTitle, setCustomTitle] = useState("");
  const [contributorName, setContributorName] = useState("");
  const [note, setNote] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submittedPost, setSubmittedPost] = useState<{
    id: string;
    slug: string;
    title: string;
    status: "approved" | "pending";
  } | null>(null);

  useEffect(() => {
    supabase.auth.getSession().then(async ({ data }) => {
      if (!data?.session?.user) return;
      const { data: isAdm } = await supabase.rpc("is_admin", { lookup_uid: data.session.user.id });
      setIsAdminSession(isAdm === true);
    });
  }, []);

  // Warn user if leaving with staged/unsubmitted paper scans
  useEffect(() => {
    if (scans.length === 0 || submittedPost) return;
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [scans.length, submittedPost]);

  const deptsQuery = useQuery(() => getSubjectTypes(), []);
  const coursesQuery = useQuery(() => getCourses({ isActive: true }), []);
  const examTypesQuery = useQuery(() => getExamTypes(), []);
  const semestersQuery = useQuery(
    () => (metadata.courseSlug ? getSemesters(metadata.courseSlug) : Promise.resolve([])),
    [metadata.courseSlug]
  );
  const suggestedPapersQuery = useQuery(
    () => (metadata.courseSlug ? getPapersForCourse(metadata.courseSlug) : Promise.resolve([])),
    [metadata.courseSlug]
  );

  const selectedCourseObj = (coursesQuery.data || []).find(
    (c) => c.slug === metadata.courseSlug || c.id === metadata.courseSlug
  );

  const handleSubmitFinal = async () => {
    setSubmitError("");
    if (!isAdminSession && !turnstileToken) {
      setSubmitError("Please complete the Cloudflare Turnstile security check before publishing.");
      return;
    }

    setSubmitting(true);
    const uploadedPages = [...scans];
    const newlyUploadedIndices: number[] = [];

    try {
      // Upload WebP scans to R2 with bounded concurrency (3 at a time) + 1 automatic retry
      const pendingIndices = uploadedPages
        .map((s, idx) => (s.status !== "ready" ? idx : -1))
        .filter((idx) => idx >= 0);

      let pointer = 0;
      async function uploadWithRetry(scanIdx: number) {
        const item = uploadedPages[scanIdx];
        const slot = scanIdx + 1;
        const blobToSend = item.webpBlob || item.file;
        const padded = String(slot).padStart(2, "0");
        const key = `question-papers/${paperSessionId}/page-${padded}.webp`;

        let lastErr: unknown = null;
        for (let attempt = 0; attempt < 2; attempt++) {
          try {
            const uploaded = await uploadPaperPage(paperSessionId, slot, blobToSend, {
              storageKey: key,
              turnstileToken: turnstileToken || undefined,
            });
            uploadedPages[scanIdx] = {
              ...item,
              status: "ready",
              storageKey: uploaded.storageKey || key,
              publicUrl: uploaded.publicUrl,
              fileSize: uploaded.fileSize || blobToSend.size,
            };
            newlyUploadedIndices.push(scanIdx);
            return;
          } catch (err) {
            lastErr = err;
          }
        }
        throw lastErr;
      }

      async function worker() {
        while (pointer < pendingIndices.length) {
          const scanIdx = pendingIndices[pointer++];
          await uploadWithRetry(scanIdx);
        }
      }

      if (pendingIndices.length > 0) {
        await Promise.all(
          Array.from({ length: Math.min(3, pendingIndices.length) }, () => worker())
        );
        setScans([...uploadedPages]);
      }

      const readyPages = uploadedPages.map((s, idx) => ({
        storageKey: s.storageKey!,
        publicUrl: s.publicUrl,
        fileSize: s.fileSize,
        width: s.width,
        height: s.height,
        originalFilename: s.file.name,
        pageNumber: idx + 1,
      }));

      const res = await submitUpload({
        courseId: selectedCourseObj?.id || metadata.courseSlug,
        semester: Number(metadata.semester),
        semesterId: metadata.semesterId || undefined,
        paperId: metadata.paperId,
        paperName: metadata.paperName.trim(),
        paperCode: metadata.paperCode.trim() || undefined,
        title: customTitle.trim() || undefined,
        year: Number(metadata.year),
        examType: metadata.examType,
        note: note.trim() || undefined,
        uploadedByName: contributorName.trim() || "Student Contributor",
        paperSessionId,
        turnstileToken: turnstileToken || undefined,
        readyPages,
      });

      setSubmittedPost(res);
      toast("Question paper submitted successfully!", "success");
    } catch (err: any) {
      // Atomic rollback on partial upload failure: reset newly uploaded pages to converted state
      for (const idx of newlyUploadedIndices) {
        if (uploadedPages[idx]) {
          uploadedPages[idx] = { ...uploadedPages[idx], status: "converted" };
        }
      }
      setScans([...uploadedPages]);
      setSubmitError(err?.message || "Failed to submit question paper. Please retry.");
    } finally {
      setSubmitting(false);
    }
  };

  const resetWizard = () => {
    scans.forEach((s) => {
      if (s.previewUrl) URL.revokeObjectURL(s.previewUrl);
    });
    setStep(1);
    setPaperSessionId(generateUuid());
    setScans([]);
    setCustomTitle("");
    setNote("");
    setSubmitError("");
    setSubmittedPost(null);
    setDuplicate({ exists: false });
    setTurnstileToken("");
    setMetadata((prev) => ({
      ...prev,
      paperName: "",
      paperCode: "",
      paperId: undefined,
    }));
  };

  if (submittedPost) {
    return (
      <Page className="py-10 sm:py-16">
        <Container>
          <div className="mx-auto max-w-xl rounded-2xl border border-[#D9DEE5] bg-white p-6 sm:p-8 text-center shadow-paper">
            <div className="mx-auto mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-emerald-50 text-emerald-600">
              <CheckCircle2 className="h-6 w-6" />
            </div>
            <h1 className="text-xl sm:text-2xl font-extrabold text-[#081C2C]">
              {submittedPost.status === "approved"
                ? "Published to Question Bank"
                : "Submitted for Admin Review"}
            </h1>
            <p className="mt-2 text-sm text-[#4B5563]">{submittedPost.title}</p>
            <p className="mt-2 text-xs text-[#667085]">
              {submittedPost.status === "approved"
                ? "Your paper post is live in the archive."
                : "Pending uploads are checked briefly by an MPC admin before appearing publicly."}
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <Link
                to={
                  submittedPost.status === "approved"
                    ? `/questions/${encodeURIComponent(submittedPost.slug || submittedPost.id)}`
                    : "/questions"
                }
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl bg-[#081C2C] px-5 py-2.5 font-mono text-xs font-bold text-white hover:bg-[#2563EB] transition-colors"
              >
                <span>{submittedPost.status === "approved" ? "See Question →" : "See Questions →"}</span>
              </Link>
              <button
                type="button"
                onClick={resetWizard}
                className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#D9DEE5] bg-white px-5 py-2.5 font-mono text-xs font-bold text-[#081C2C] hover:bg-[#F7F7F4] transition-colors cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>Upload Another</span>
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
        <div className="mx-auto max-w-4xl space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <nav className="mb-1.5 flex items-center gap-2 font-mono text-xs font-semibold text-[#667085]" aria-label="Breadcrumb">
              <Link to="/" className="inline-flex items-center gap-1 hover:text-[#2563EB]">
                <HomeIcon className="h-3.5 w-3.5" />
                <span>HOME</span>
              </Link>
              <span>/</span>
              <span className="font-bold text-[#081C2C]">UPLOAD PAPER</span>
            </nav>
            <h1 className="flex items-center gap-2 text-2xl sm:text-3xl font-extrabold text-[#081C2C]">
              <FileUp className="h-6 w-6 text-[#2563EB]" />
              <span>Contribute MPC Question Paper</span>
            </h1>
          </div>

          <div className="flex items-center gap-1.5 font-mono text-xs font-bold">
            {[
              { num: 1, label: "Scans" },
              { num: 2, label: "Details" },
              { num: 3, label: "Submit" },
            ].map((item) => (
              <span
                key={item.num}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg border px-2.5 ${
                  step === item.num
                    ? "border-[#081C2C] bg-[#081C2C] text-white"
                    : step > item.num
                    ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                    : "border-[#D9DEE5] bg-white text-[#667085]"
                }`}
              >
                <span>{item.num}</span>
                <span className="hidden sm:inline">{item.label}</span>
              </span>
            ))}
          </div>
        </div>

        <AsyncBoundary
          loading={coursesQuery.loading || deptsQuery.loading}
          error={coursesQuery.error}
          onRetry={coursesQuery.retry}
          skeletonPreset="list"
        >
          {step === 1 && (
            <UploadScansStep
              scans={scans}
              onScansChange={setScans}
              onNext={() => setStep(2)}
            />
          )}

          {step === 2 && (
            <UploadMetadataStep
              values={metadata}
              onChange={setMetadata}
              departments={deptsQuery.data || []}
              courses={coursesQuery.data || []}
              semesters={semestersQuery.data || []}
              suggestedPapers={suggestedPapersQuery.data || []}
              examTypes={examTypesQuery.data || ["Semester", "Mid Semester", "Practical"]}
              duplicate={duplicate}
              onDuplicateChange={setDuplicate}
              onBack={() => setStep(1)}
              onNext={() => setStep(3)}
            />
          )}

          {step === 3 && (
            <UploadPreviewStep
              paperSessionId={paperSessionId}
              metadata={metadata}
              course={selectedCourseObj}
              scans={scans}
              customTitle={customTitle}
              onCustomTitleChange={setCustomTitle}
              note={note}
              onNoteChange={setNote}
              contributorName={contributorName}
              onContributorNameChange={setContributorName}
              turnstileToken={turnstileToken}
              onTurnstileSuccess={(tok) => setTurnstileToken(tok)}
              onTurnstileExpire={() => setTurnstileToken("")}
              isAdminSession={isAdminSession}
              submitting={submitting}
              submitError={submitError}
              onBack={() => setStep(2)}
              onSubmit={handleSubmitFinal}
            />
          )}
        </AsyncBoundary>
        </div>
      </Container>
    </Page>
  );
}
