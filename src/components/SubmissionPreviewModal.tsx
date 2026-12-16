import {
  AlertCircle,
  ArrowLeft,
  BookOpen,
  Calendar,
  CheckCircle2,
  Eye,
  FileCheck,
  FileUp,
  GraduationCap,
  Layers,
  Loader2,
  ShieldCheck,
  User,
  X,
} from "lucide-react";
import { useEffect } from "react";

export interface SubmissionPreviewModalProps {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  isSubmitting: boolean;
  submitProgressText?: string;
  pages: {
    id: string;
    previewUrl?: string;
    originalName: string;
    status: string;
    webpSize?: number;
    originalSize: number;
  }[];
  onInspectPage: (index: number) => void;
  data: {
    courseName: string;
    courseCode: string;
    semester: string;
    paperName: string;
    paperCode?: string;
    year: string;
    examType: string;
    title: string;
    uploadedByName: string;
    note?: string;
  };
}

export function SubmissionPreviewModal({
  open,
  onClose,
  onConfirm,
  isSubmitting,
  submitProgressText,
  pages,
  onInspectPage,
  data,
}: SubmissionPreviewModalProps) {
  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !isSubmitting) onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, isSubmitting, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-xs p-4 overflow-y-auto"
      onClick={() => {
        if (!isSubmitting) onClose();
      }}
    >
      <div
        className="relative flex flex-col w-full max-w-3xl my-8 bg-white rounded-3xl border border-[#D9DEE5] shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4.5 border-b border-[#D9DEE5] bg-[#081C2C] text-white">
          <div className="flex items-center gap-2.5">
            <div className="grid h-9 w-9 place-items-center rounded-xl bg-blue-500/20 text-[#3B82F6] border border-blue-400/30">
              <FileCheck className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-extrabold tracking-tight text-white">
                Review Question Paper Details
              </h3>
              <p className="text-xs text-[#98A2B3]">
                Verify all information and pages before publishing to the archive.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="grid h-8 w-8 place-items-center rounded-lg border border-white/10 bg-white/5 text-[#98A2B3] hover:text-white hover:bg-white/10 transition-colors disabled:opacity-40"
            title="Close / Edit Details"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
          {/* 1. Uploaded Pages Visual Gallery */}
          <div>
            <div className="flex items-center justify-between mb-2.5">
              <div className="flex items-center gap-2">
                <Layers className="h-4 w-4 text-[#2563EB]" />
                <h4 className="text-xs font-bold uppercase tracking-wider text-[#081C2C] font-mono">
                  Uploaded Pages ({pages.length})
                </h4>
              </div>
              <span className="text-[11px] text-[#667085] font-mono">
                Click any page to inspect in full view
              </span>
            </div>

            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-2.5 p-3 rounded-2xl bg-[#F7F7F4] border border-[#D9DEE5]">
              {pages.map((p, idx) => (
                <div
                  key={p.id}
                  onClick={() => onInspectPage(idx)}
                  className="group relative aspect-[3/4] rounded-xl overflow-hidden border border-[#D9DEE5] bg-white cursor-pointer hover:border-[#2563EB] hover:shadow-md transition-all"
                  title={`Inspect Page ${idx + 1}`}
                >
                  {p.previewUrl ? (
                    <img
                      src={p.previewUrl}
                      alt={`Page ${idx + 1}`}
                      width={240}
                      height={320}
                      className="h-full w-full object-cover group-hover:scale-105 transition-transform duration-200"
                    />
                  ) : (
                    <div className="grid h-full place-items-center bg-slate-100 text-xs font-mono text-[#667085]">
                      Page {idx + 1}
                    </div>
                  )}

                  <div className="absolute top-1.5 left-1.5 rounded bg-[#081C2C]/90 px-1.5 py-0.5 font-mono text-[9px] font-bold text-white shadow">
                    P{idx + 1}
                  </div>

                  {/* Hover Inspect Overlay */}
                  <div className="absolute inset-0 bg-black/45 opacity-0 group-hover:opacity-100 flex flex-col items-center justify-center gap-0.5 text-white transition-opacity duration-150">
                    <Eye className="h-4 w-4" />
                    <span className="font-mono text-[9px] font-bold uppercase">Inspect</span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* 2. Structured Metadata Grid */}
          <div>
            <div className="flex items-center gap-2 mb-2.5">
              <BookOpen className="h-4 w-4 text-[#2563EB]" />
              <h4 className="text-xs font-bold uppercase tracking-wider text-[#081C2C] font-mono">
                Academic & Paper Information
              </h4>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {/* Course Programme */}
              <div className="rounded-xl border border-[#D9DEE5] bg-white p-3.5 shadow-2xs">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#667085] font-mono">
                  <GraduationCap className="h-3.5 w-3.5 text-[#2563EB]" />
                  <span>Course Programme</span>
                </div>
                <p className="mt-1 text-sm font-bold text-[#081C2C]">
                  {data.courseCode}: {data.courseName}
                </p>
              </div>

              {/* Semester */}
              <div className="rounded-xl border border-[#D9DEE5] bg-white p-3.5 shadow-2xs">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#667085] font-mono">
                  <Layers className="h-3.5 w-3.5 text-[#2563EB]" />
                  <span>Semester Term</span>
                </div>
                <p className="mt-1 text-sm font-bold text-[#081C2C]">
                  Semester {data.semester}
                </p>
              </div>

              {/* Subject / Paper Name */}
              <div className="rounded-xl border border-[#D9DEE5] bg-white p-3.5 shadow-2xs">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#667085] font-mono">
                  <BookOpen className="h-3.5 w-3.5 text-[#2563EB]" />
                  <span>Paper / Subject</span>
                </div>
                <p className="mt-1 text-sm font-bold text-[#081C2C]">
                  {data.paperName}
                  {data.paperCode ? (
                    <span className="ml-2 font-mono text-xs font-normal text-[#2563EB] bg-blue-50 px-1.5 py-0.5 rounded">
                      {data.paperCode}
                    </span>
                  ) : null}
                </p>
              </div>

              {/* Examination Session */}
              <div className="rounded-xl border border-[#D9DEE5] bg-white p-3.5 shadow-2xs">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#667085] font-mono">
                  <Calendar className="h-3.5 w-3.5 text-[#2563EB]" />
                  <span>Exam Session</span>
                </div>
                <p className="mt-1 text-sm font-bold text-[#081C2C]">
                  {data.year} ({data.examType})
                </p>
              </div>

              {/* Uploader / Contributor */}
              <div className="rounded-xl border border-[#D9DEE5] bg-white p-3.5 shadow-2xs">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#667085] font-mono">
                  <User className="h-3.5 w-3.5 text-[#2563EB]" />
                  <span>Contributor Attribution</span>
                </div>
                <p className="mt-1 text-sm font-bold text-[#081C2C]">
                  {data.uploadedByName || "Student Contributor"}
                </p>
              </div>

              {/* Institutional Attribution */}
              <div className="rounded-xl border border-[#D9DEE5] bg-white p-3.5 shadow-2xs">
                <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#667085] font-mono">
                  <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
                  <span>Institution</span>
                </div>
                <p className="mt-1 text-xs font-semibold text-[#081C2C]">
                  MPC Autonomous College, Baripada
                </p>
              </div>
            </div>

            {data.note && (
              <div className="mt-3 rounded-xl border border-[#D9DEE5] bg-[#F7F7F4] p-3 text-xs text-[#4B5563]">
                <span className="font-bold text-[#081C2C]">Note: </span>
                {data.note}
              </div>
            )}
          </div>

          {/* 3. Assurance Notice */}
          <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-4 text-xs text-[#081C2C] flex items-start gap-3">
            <CheckCircle2 className="h-4 w-4 text-[#2563EB] shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Once submitted, this question paper will be archived into the MPC Questions repository. Students of MPC Autonomous College can search, view, and download it for exam preparation.
            </p>
          </div>
        </div>

        {/* Modal Footer Controls */}
        <div className="flex flex-col-reverse sm:flex-row items-center justify-between gap-3 px-6 py-4 border-t border-[#D9DEE5] bg-[#F7F7F4]">
          <button
            type="button"
            onClick={onClose}
            disabled={isSubmitting}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-[#D9DEE5] bg-white px-5 py-2.5 font-mono text-xs font-bold text-[#081C2C] hover:bg-[#F1F3F5] transition-colors shadow-2xs disabled:opacity-50 cursor-pointer"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Edit Details</span>
          </button>

          <button
            type="button"
            onClick={onConfirm}
            disabled={isSubmitting}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#2563EB] px-6 py-2.5 font-mono text-xs font-bold text-white hover:bg-[#1D4ED8] transition-all shadow-[0_4px_14px_rgba(37,99,235,0.25)] disabled:opacity-50 cursor-pointer"
          >
            {isSubmitting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>{submitProgressText || "Archiving Paper..."}</span>
              </>
            ) : (
              <>
                <FileUp className="h-4 w-4" />
                <span>Confirm & Upload Paper</span>
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
