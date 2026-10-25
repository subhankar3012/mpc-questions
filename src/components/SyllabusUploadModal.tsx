import { useState, useEffect, useRef } from "react";
import {
  AlertCircle,
  Building2,
  Calendar,
  CheckCircle2,
  FileCheck,
  FileText,
  FileUp,
  GraduationCap,
  Loader2,
  Sparkles,
  Upload,
  X,
  Trash2,
} from "lucide-react";
import { useQuery } from "@/hooks/useQuery";
import { getColleges, getCourses } from "@/services/api";
import { uploadSyllabus, SyllabusRecord } from "@/services/syllabusService";
import { TurnstileWidget } from "./TurnstileWidget";
import { cn } from "@/utils/cn";

interface SyllabusUploadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (newSyllabus: SyllabusRecord) => void;
  initialCollegeSlug?: string;
  initialCourseSlug?: string;
  initialYear?: string;
}

const COMMON_YEARS = ["2026", "2025", "2024", "2023", "2022", "2021", "2020"];

export function SyllabusUploadModal({
  isOpen,
  onClose,
  onSuccess,
  initialCollegeSlug,
  initialCourseSlug,
  initialYear,
}: SyllabusUploadModalProps) {
  const collegesQuery = useQuery(getColleges);
  const coursesQuery = useQuery(getCourses);

  const colleges = collegesQuery.data || [];
  const allCourses = coursesQuery.data || [];

  const [selectedCollegeId, setSelectedCollegeId] = useState("");
  const [selectedCourseId, setSelectedCourseId] = useState("");
  const [regulationYear, setRegulationYear] = useState(initialYear || "2024");
  const [customYear, setCustomYear] = useState("");
  const [academicSession, setAcademicSession] = useState("");
  const [title, setTitle] = useState("");
  const [semesterScope, setSemesterScope] = useState<string>("all");
  const [uploaderName, setUploaderName] = useState("");
  const [description, setDescription] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [turnstileToken, setTurnstileToken] = useState("");

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync initial college
  useEffect(() => {
    if (initialCollegeSlug && colleges.length > 0) {
      const match = colleges.find(
        (c) => c.slug.toLowerCase() === initialCollegeSlug.toLowerCase()
      );
      if (match) setSelectedCollegeId(match.id);
    } else if (colleges.length > 0 && !selectedCollegeId) {
      setSelectedCollegeId(colleges[0].id);
    }
  }, [initialCollegeSlug, colleges, selectedCollegeId]);

  // Filter courses for the selected college
  const availableCourses = allCourses.filter(
    (c) => !selectedCollegeId || c.collegeId === selectedCollegeId
  );

  useEffect(() => {
    if (initialCourseSlug && availableCourses.length > 0) {
      const match = availableCourses.find(
        (c) => c.slug?.toLowerCase() === initialCourseSlug.toLowerCase()
      );
      if (match) setSelectedCourseId(match.id);
    } else if (
      availableCourses.length > 0 &&
      !availableCourses.some((c) => c.id === selectedCourseId)
    ) {
      setSelectedCourseId(availableCourses[0].id);
    }
  }, [initialCourseSlug, availableCourses, selectedCourseId]);

  // Auto-generate title when course/year changes (e.g. "MCA Syllabus 2025 MPC Autonomous College")
  useEffect(() => {
    const selCourse = availableCourses.find((c) => c.id === selectedCourseId);
    const selCollege = colleges.find((c) => c.id === selectedCollegeId);
    const activeYear = regulationYear === "custom" ? customYear : regulationYear;
    if (selCourse && activeYear) {
      const courseShortOrName = selCourse.shortName || selCourse.code || selCourse.name;
      const collegeName = selCollege ? selCollege.name : "MPC Autonomous College";
      setTitle(`${courseShortOrName} Syllabus ${activeYear} ${collegeName}`);
    }
  }, [selectedCourseId, selectedCollegeId, regulationYear, customYear, availableCourses, colleges]);

  if (!isOpen) return null;

  const validateAndSetFile = (selected: File) => {
    const isPdf =
      selected.type === "application/pdf" ||
      selected.name.toLowerCase().endsWith(".pdf");

    if (!isPdf) {
      setError("Please upload an authentic syllabus document in PDF format (.pdf only).");
      return;
    }

    if (selected.size > 30 * 1024 * 1024) {
      setError("File exceeds 30 MB limit. Please compress or optimize the syllabus PDF.");
      return;
    }

    setError(null);
    setFile(selected);
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      validateAndSetFile(e.target.files[0]);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      validateAndSetFile(e.dataTransfer.files[0]);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!selectedCollegeId) {
      setError("Please select the institution / college.");
      return;
    }
    if (!selectedCourseId) {
      setError("Please select the academic course.");
      return;
    }
    const finalYear =
      regulationYear === "custom" ? customYear.trim() : regulationYear.trim();
    if (!finalYear) {
      setError("Please specify the regulation year (e.g. 2024).");
      return;
    }
    if (!title.trim()) {
      setError("Please provide a title for the syllabus document.");
      return;
    }
    if (!file) {
      setError("Please attach the syllabus PDF file.");
      return;
    }

    setLoading(true);

    try {
      const result = await uploadSyllabus({
        collegeId: selectedCollegeId,
        courseId: selectedCourseId,
        regulationYear: finalYear,
        academicSession: academicSession.trim() || undefined,
        title: title.trim(),
        semester: semesterScope === "all" ? null : Number(semesterScope),
        file,
        description: description.trim() || undefined,
        uploadedByName: uploaderName.trim() || undefined,
        turnstileToken: turnstileToken || undefined,
      });

      setSuccess(true);
      setTimeout(() => {
        onSuccess?.(result);
        onClose();
        setSuccess(false);
        setFile(null);
      }, 1500);
    } catch (err: any) {
      console.error("[SyllabusUploadModal] Upload error:", err);
      setError(
        err.message ||
          "Failed to upload syllabus. Please check your network and try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 bg-[#081C2C]/60 backdrop-blur-xs overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget && !loading) onClose();
      }}
    >
      <div className="relative w-full max-w-2xl rounded-2xl border border-[#D9DEE5] bg-white shadow-paper-lg my-8 overflow-hidden">
        {/* Header Bar */}
        <div className="border-b border-[#D9DEE5] bg-[#F7F7F4] px-6 py-5 flex items-center justify-between">
          <div>
            <div className="inline-flex items-center gap-2 rounded-md border border-[#D9DEE5] bg-white px-2.5 py-0.5 font-mono text-[11px] font-bold text-[#081C2C] shadow-2xs mb-1.5">
              <span className="text-[#2563EB]">●</span>
              <span>CURRICULUM ARCHIVE</span>
              <span className="text-[#CBD5E1]">|</span>
              <span className="text-[#667085]">OFFICIAL UPLOAD</span>
            </div>
            <h2 className="text-xl font-extrabold tracking-tight text-[#081C2C]">
              Upload Course Syllabus
            </h2>
          </div>

          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="rounded-xl border border-[#D9DEE5] bg-white p-2 text-[#667085] hover:text-[#081C2C] hover:bg-[#F1F3F5] transition-colors cursor-pointer"
            title="Close dialog"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Success State */}
        {success ? (
          <div className="p-10 text-center space-y-4">
            <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600">
              <CheckCircle2 className="h-8 w-8" />
            </div>
            <h3 className="text-xl font-bold text-[#081C2C]">
              Syllabus Published Successfully!
            </h3>
            <p className="text-xs sm:text-sm text-[#4B5563] max-w-md mx-auto">
              The syllabus has been verified and stored in the Cloudflare R2 repository. It is now live on the course portal and directory.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-6 sm:p-8 space-y-5">
            {error && (
              <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-800">
                <AlertCircle className="h-4 w-4 shrink-0 text-red-600 mt-0.5" />
                <span className="leading-relaxed">{error}</span>
              </div>
            )}

            {/* 1. College Selection */}
            <div>
              <label className="block font-mono text-xs font-bold text-[#081C2C] mb-1.5">
                1. SELECT INSTITUTION / COLLEGE *
              </label>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {colleges.map((col) => (
                  <button
                    key={col.id}
                    type="button"
                    onClick={() => setSelectedCollegeId(col.id)}
                    className={cn(
                      "flex items-center gap-2 rounded-xl p-3 text-left font-mono text-xs font-bold border transition-all cursor-pointer",
                      selectedCollegeId === col.id
                        ? "border-[#2563EB] bg-blue-50/60 text-[#2563EB] shadow-2xs"
                        : "border-[#D9DEE5] bg-white text-[#4B5563] hover:border-[#081C2C]"
                    )}
                  >
                    <Building2 className="h-4 w-4 shrink-0" />
                    <span className="truncate">{col.name} ({col.shortName})</span>
                  </button>
                ))}
              </div>
            </div>

            {/* 2. Course Selection */}
            <div>
              <label className="block font-mono text-xs font-bold text-[#081C2C] mb-1.5">
                2. SELECT ACADEMIC COURSE *
              </label>
              <select
                value={selectedCourseId}
                onChange={(e) => setSelectedCourseId(e.target.value)}
                disabled={loading}
                className="w-full rounded-xl border border-[#D9DEE5] bg-white px-3.5 py-2.5 text-xs font-mono font-semibold text-[#081C2C] focus:border-[#2563EB] focus:outline-none shadow-2xs"
              >
                {availableCourses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.code || c.shortName || "Course"})
                  </option>
                ))}
              </select>
            </div>

            {/* 3. Regulation Year - PURE CLEAN YEARS ONLY */}
            <div>
              <label className="block font-mono text-xs font-bold text-[#081C2C] mb-1.5">
                3. REGULATION YEAR *
              </label>
              <div className="flex flex-wrap items-center gap-1.5">
                {COMMON_YEARS.map((yr) => (
                  <button
                    key={yr}
                    type="button"
                    onClick={() => {
                      setRegulationYear(yr);
                      setCustomYear("");
                    }}
                    className={cn(
                      "rounded-lg px-3 py-1.5 font-mono text-xs font-bold transition-all cursor-pointer",
                      regulationYear === yr
                        ? "bg-[#081C2C] text-white shadow-2xs"
                        : "border border-[#D9DEE5] bg-white text-[#4B5563] hover:border-[#081C2C] hover:text-[#081C2C]"
                    )}
                  >
                    {yr}
                  </button>
                ))}

                <button
                  type="button"
                  onClick={() => setRegulationYear("custom")}
                  className={cn(
                    "rounded-lg px-3 py-1.5 font-mono text-xs font-bold transition-all cursor-pointer",
                    regulationYear === "custom"
                      ? "bg-[#081C2C] text-white shadow-2xs"
                      : "border border-[#D9DEE5] bg-white text-[#4B5563] hover:border-[#081C2C] hover:text-[#081C2C]"
                  )}
                >
                  Custom
                </button>

                {regulationYear === "custom" && (
                  <input
                    type="text"
                    placeholder="e.g. 2018"
                    value={customYear}
                    onChange={(e) => setCustomYear(e.target.value)}
                    className="w-24 rounded-lg border border-[#2563EB] bg-white px-2.5 py-1 text-xs font-mono font-bold text-[#081C2C] focus:outline-none"
                    autoFocus
                  />
                )}
              </div>
            </div>

            {/* 4. Semester Scope & Title */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-mono text-xs font-bold text-[#081C2C] mb-1.5">
                  4. SEMESTER
                </label>
                <select
                  value={semesterScope}
                  onChange={(e) => setSemesterScope(e.target.value)}
                  disabled={loading}
                  className="w-full rounded-xl border border-[#D9DEE5] bg-white px-3 py-2 text-xs font-mono font-semibold text-[#081C2C] focus:border-[#2563EB] focus:outline-none shadow-2xs"
                >
                  <option value="all">All Semesters</option>
                  <option value="1">Sem 1</option>
                  <option value="2">Sem 2</option>
                  <option value="3">Sem 3</option>
                  <option value="4">Sem 4</option>
                  <option value="5">Sem 5</option>
                  <option value="6">Sem 6</option>
                  <option value="7">Sem 7</option>
                  <option value="8">Sem 8</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block font-mono text-xs font-bold text-[#081C2C] mb-1.5">
                  5. DOCUMENT TITLE *
                </label>
                <input
                  type="text"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  disabled={loading}
                  placeholder="e.g. BCA CBCS Syllabus (2024)"
                  className="w-full rounded-xl border border-[#D9DEE5] bg-white px-3.5 py-2 text-xs font-sans text-[#081C2C] focus:border-[#2563EB] focus:outline-none shadow-2xs"
                />
              </div>
            </div>

            {/* 5. Document Dropzone (Stitch Enhanced Bento Style) */}
            <div>
              <label className="block font-mono text-xs font-bold text-[#081C2C] mb-1.5">
                6. ATTACH SYLLABUS PDF *
              </label>

              {file ? (
                <div className="rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 flex items-center justify-between gap-3 shadow-2xs">
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white border border-emerald-200 text-emerald-600 shadow-2xs">
                      <FileCheck className="h-5 w-5" />
                    </div>
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-[#081C2C] truncate">
                        {file.name}
                      </p>
                      <p className="font-mono text-[11px] text-[#667085]">
                        {(file.size / (1024 * 1024)).toFixed(2)} MB · Ready for Upload
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setFile(null)}
                    disabled={loading}
                    className="p-1.5 rounded-lg border border-[#D9DEE5] bg-white text-red-600 hover:bg-red-50 transition-colors cursor-pointer"
                    title="Remove file"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <div
                  onDragOver={handleDragOver}
                  onDragLeave={handleDragLeave}
                  onDrop={handleDrop}
                  onClick={() => fileInputRef.current?.click()}
                  className={cn(
                    "relative rounded-2xl border-2 border-dashed p-6 text-center transition-all cursor-pointer",
                    isDragging
                      ? "border-[#2563EB] bg-blue-50/60 scale-[1.01]"
                      : "border-[#D9DEE5] bg-[#F7F7F4] hover:border-[#2563EB] hover:bg-blue-50/20"
                  )}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,application/pdf"
                    onChange={handleFileChange}
                    disabled={loading}
                    className="hidden"
                  />
                  <div className="flex flex-col items-center">
                    <div className="grid h-12 w-12 place-items-center rounded-2xl bg-white border border-[#D9DEE5] text-[#2563EB] mb-2 shadow-2xs">
                      <Upload className="h-6 w-6" />
                    </div>
                    <p className="text-xs font-bold text-[#081C2C]">
                      Click or drag syllabus PDF document here
                    </p>
                    <p className="font-mono text-[11px] text-[#667085] mt-1">
                      Official PDF document up to 30 MB
                    </p>
                    <div className="mt-3 flex items-center gap-1.5 font-mono text-[10px] text-[#667085]">
                      <span className="rounded bg-white border border-[#D9DEE5] px-1.5 py-0.5">PDF ONLY</span>
                      <span className="rounded bg-white border border-[#D9DEE5] px-1.5 py-0.5">CBCS</span>
                      <span className="rounded bg-white border border-[#D9DEE5] px-1.5 py-0.5">NEP</span>
                      <span className="rounded bg-white border border-[#D9DEE5] px-1.5 py-0.5">MAX 30MB</span>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* 6. Contributor Name */}
            <div>
              <label className="block font-mono text-xs font-bold text-[#081C2C] mb-1.5">
                7. CONTRIBUTOR NAME (OPTIONAL)
              </label>
              <input
                type="text"
                value={uploaderName}
                onChange={(e) => setUploaderName(e.target.value)}
                placeholder="e.g. Student Council / Academic Representative"
                disabled={loading}
                className="w-full rounded-xl border border-[#D9DEE5] bg-white px-3.5 py-2 text-xs text-[#081C2C] focus:border-[#2563EB] focus:outline-none shadow-2xs"
              />
            </div>

            {/* Cloudflare Turnstile */}
            <div>
              <TurnstileWidget
                onSuccess={(token: string) => setTurnstileToken(token)}
              />
            </div>

            {/* Actions */}
            <div className="pt-4 border-t border-[#F1F3F5] flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={onClose}
                disabled={loading}
                className="rounded-xl border border-[#D9DEE5] bg-white px-4 py-2 font-mono text-xs font-bold text-[#667085] hover:text-[#081C2C] hover:bg-[#F1F3F5] transition-colors cursor-pointer"
              >
                Cancel
              </button>

              <button
                type="submit"
                disabled={loading || !file}
                className="inline-flex items-center gap-2 rounded-xl bg-[#081C2C] px-5 py-2.5 font-mono text-xs font-bold text-white shadow-paper hover:bg-[#2563EB] disabled:opacity-50 transition-all cursor-pointer"
              >
                {loading ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin text-blue-400" />
                    <span>Publishing Syllabus...</span>
                  </>
                ) : (
                  <>
                    <FileUp className="h-4 w-4 text-emerald-400" />
                    <span>Publish Syllabus Document</span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
