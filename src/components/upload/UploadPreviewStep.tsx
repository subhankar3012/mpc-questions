import { ArrowLeft, CheckCircle2, Loader2, Send } from "lucide-react";
import { QuestionPostCard } from "@/components/QuestionPostCard";
import { TurnstileWidget } from "@/components/TurnstileWidget";
import {
  formatStandardPostTitle,
  generateStandardPostSlug,
} from "@/lib/postNaming";
import type { Course, QuestionPaper } from "@/types";
import type { UploadMetadataState } from "./UploadMetadataStep";
import type { WizardScanItem } from "./UploadScansStep";

interface UploadPreviewStepProps {
  paperSessionId: string;
  metadata: UploadMetadataState;
  course?: Course;
  scans: WizardScanItem[];
  customTitle: string;
  onCustomTitleChange: (val: string) => void;
  note: string;
  onNoteChange: (val: string) => void;
  contributorName: string;
  onContributorNameChange: (val: string) => void;
  turnstileToken: string;
  onTurnstileSuccess: (token: string) => void;
  onTurnstileExpire: () => void;
  isAdminSession: boolean;
  submitting: boolean;
  submitError: string;
  onBack: () => void;
  onSubmit: () => void;
}

export function UploadPreviewStep({
  paperSessionId,
  metadata,
  course,
  scans,
  customTitle,
  onCustomTitleChange,
  note,
  onNoteChange,
  contributorName,
  onContributorNameChange,
  turnstileToken,
  onTurnstileSuccess,
  onTurnstileExpire,
  isAdminSession,
  submitting,
  submitError,
  onBack,
  onSubmit,
}: UploadPreviewStepProps) {
  const courseShort = course?.shortName || course?.code || metadata.courseSlug.toUpperCase();
  const autoTitle = formatStandardPostTitle({
    courseShortName: courseShort,
    semester: Number(metadata.semester) || 1,
    subjectName: metadata.paperName.trim(),
    paperCode: metadata.paperCode.trim() || null,
    examType: metadata.examType,
    examYear: Number(metadata.year),
  });

  const slugPreview = generateStandardPostSlug({
    courseShortName: courseShort,
    semester: Number(metadata.semester) || 1,
    subjectName: metadata.paperName.trim(),
    paperCode: metadata.paperCode.trim() || null,
    examType: metadata.examType,
    examYear: Number(metadata.year),
  });

  const effectiveTitle = customTitle.trim() || autoTitle;

  const previewPost: QuestionPaper = {
    id: paperSessionId,
    slug: slugPreview,
    courseId: course?.slug || metadata.courseSlug,
    course: courseShort,
    courseName: course?.name,
    departmentName: course?.subjectType?.name || "MPC Autonomous College",
    paperId: metadata.paperId || paperSessionId,
    paperName: metadata.paperName.trim(),
    paperCode: metadata.paperCode.trim() || undefined,
    title: effectiveTitle,
    semester: Number(metadata.semester) || 1,
    year: Number(metadata.year),
    examType: metadata.examType,
    status: "pending",
    uploadedByName: contributorName.trim() || "Student Contributor",
    pages: scans.map((s) => s.publicUrl || s.previewUrl),
    pageCount: scans.length,
    uploadedAt: new Date().toISOString(),
    subject: metadata.paperName.trim(),
    subjectShort: metadata.paperCode.trim() || metadata.paperName.trim(),
    collegeId: "mpc",
    college: "MPC",
  };

  return (
    <div className="space-y-5 rounded-2xl border border-[#D9DEE5] bg-white p-4 sm:p-6 shadow-paper">
      <div>
        <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#2563EB]">
          Step 3 of 3 · Preview &amp; Submit
        </span>
        <h2 className="mt-1 text-lg sm:text-xl font-extrabold text-[#081C2C]">
          Confirm Auto-Generated Archive Post
        </h2>
        <p className="mt-1 text-xs text-[#4B5563]">
          Canonical URL: <code className="font-mono text-[#2563EB]">/questions/{slugPreview}</code>
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Form Fine-Tuning */}
        <div className="space-y-4 lg:col-span-7">
          <div>
            <label htmlFor="up-title" className="mb-1 block font-mono text-[11px] font-bold uppercase text-[#081C2C]">
              Post Headline (Auto-Generated Standard)
            </label>
            <input
              id="up-title"
              type="text"
              value={customTitle || autoTitle}
              onChange={(e) => onCustomTitleChange(e.target.value)}
              className="h-11 w-full rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] px-3 text-sm font-semibold text-[#081C2C] focus:border-[#2563EB] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="up-contrib" className="mb-1 block font-mono text-[11px] font-bold uppercase text-[#4B5563]">
              Your Name / Credit (Optional)
            </label>
            <input
              id="up-contrib"
              type="text"
              value={contributorName}
              onChange={(e) => onContributorNameChange(e.target.value)}
              placeholder="Student Contributor"
              className="h-11 w-full rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] px-3 text-sm text-[#081C2C] focus:border-[#2563EB] focus:bg-white focus:outline-none"
            />
          </div>

          <div>
            <label htmlFor="up-note" className="mb-1 block font-mono text-[11px] font-bold uppercase text-[#4B5563]">
              Optional Notes (e.g. CBCS Set-A, Missing Page Info)
            </label>
            <textarea
              id="up-note"
              rows={3}
              value={note}
              onChange={(e) => onNoteChange(e.target.value)}
              placeholder="Optional exam instructions or syllabus notes..."
              className="w-full rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] p-3 text-sm text-[#081C2C] focus:border-[#2563EB] focus:bg-white focus:outline-none"
            />
          </div>

          <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900 flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-700" />
            <span>
              {scans.length} WebP scan(s) verified &amp; ready for submission.
            </span>
          </div>
        </div>

        {/* Live Card Preview */}
        <div className="lg:col-span-5">
          <span className="mb-2 block font-mono text-[10px] font-bold uppercase tracking-wider text-[#667085]">
            Live Feed Card Preview
          </span>
          <div className="pointer-events-none">
            <QuestionPostCard post={previewPost} compact />
          </div>
        </div>
      </div>

      {/* Cloudflare Turnstile Human Verification at the end before Submit */}
      {!isAdminSession && (
        <div className="rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] p-3.5">
          <TurnstileWidget
            onSuccess={onTurnstileSuccess}
            onExpire={onTurnstileExpire}
          />
        </div>
      )}

      {submitError && (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-medium text-red-800">
          {submitError}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#F1F3F5] pt-4">
        <button
          type="button"
          onClick={onBack}
          disabled={submitting}
          className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-[#D9DEE5] bg-white px-4 py-2 font-mono text-xs font-bold text-[#081C2C] hover:bg-[#F7F7F4] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Back to Details</span>
        </button>

        <button
          type="button"
          onClick={onSubmit}
          disabled={submitting || (!isAdminSession && !turnstileToken)}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#081C2C] px-6 py-2.5 font-mono text-xs font-bold text-white shadow-paper hover:bg-[#2563EB] disabled:opacity-40 transition-colors cursor-pointer"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Publishing Post...</span>
            </>
          ) : (
            <>
              <Send className="h-4 w-4" />
              <span>Submit Question Paper</span>
            </>
          )}
        </button>
      </div>
    </div>
  );
}
