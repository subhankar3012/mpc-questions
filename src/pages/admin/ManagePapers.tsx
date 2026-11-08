import {
  AlertCircle,
  Check,
  CheckCircle2,
  ExternalLink,
  Eye,
  FileStack,
  FileText,
  Image as ImageIcon,
  Loader2,
  ListOrdered,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { routes } from "@/config/routes";
import { Button } from "@/components/Button";
import { Modal } from "@/components/Modal";
import { CollegeSelector } from "@/components/CollegeSelector";
import { ErrorState, PaperRowSkeleton } from "@/components/States";
import { useToast } from "@/components/Toast";
import { useQuery } from "@/hooks/useQuery";
import {
  deletePaper,
  getCourses,
  getExamTypes,
  getQuestions,
  updatePaper,
} from "@/services/api";
import { replacePaperPages } from "@/services/questionPaperService";
import { submitUpload } from "@/services/uploadService";
import {
  createManagedPageItem,
  processAndUploadSinglePage,
  type ManagedPageItem,
} from "@/services/imageUploadPipeline";
import { resolvePageSrc } from "@/lib/paperImage";
import { formatQuestionPaperTitle } from "@/lib/format";
import { generateUuid } from "@/lib/uuid";
import type { QuestionPaper } from "@/types";
import { DangerousActionModal } from "@/components/admin/DangerousActionModal";
import { ExtractedQuestionsModal } from "@/components/admin/ExtractedQuestionsModal";
import { logAdminAction } from "@/services/auditService";
import { AdminHeading } from "./AdminLayout";

const PAGE = 25;

export default function ManagePapers() {
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const [collegeFilter, setCollegeFilter] = useState("");
  const [q, setQ] = useState("");
  const [course, setCourse] = useState("");
  const [limit, setLimit] = useState(PAGE);

  const papers = useQuery(
    () =>
      getQuestions({
        collegeId: collegeFilter || undefined,
        course: course || undefined,
      }),
    [collegeFilter, course]
  );
  const courses = useQuery(
    () => getCourses(collegeFilter || undefined),
    [collegeFilter]
  );
  const examTypes = useQuery(getExamTypes);

  // In-panel Preview state
  const [viewing, setViewing] = useState<QuestionPaper | null>(null);

  // Extracted Questions Management state
  const [managingQuestionsPaper, setManagingQuestionsPaper] = useState<QuestionPaper | null>(null);

  // Edit Modal State
  const [editing, setEditing] = useState<QuestionPaper | null>(null);
  const [draft, setDraft] = useState({
    title: "",
    paperName: "",
    paperCode: "",
    semester: "1",
    year: "",
    examType: "",
    uploadedByName: "",
    courseId: "",
    note: "",
  });
  const [isReplacingPages, setIsReplacingPages] = useState(false);
  const [replacementPages, setReplacementPages] = useState<ManagedPageItem[]>([]);
  const [isProcessingReplacement, setIsProcessingReplacement] = useState(false);
  const replaceFileInputRef = useRef<HTMLInputElement>(null);

  // Direct Admin Upload Modal State
  const [isUploading, setIsUploading] = useState(false);
  const [uploadSessionId, setUploadSessionId] = useState("");
  const [uploadCollege, setUploadCollege] = useState("");
  const [uploadCourse, setUploadCourse] = useState("");
  const [uploadSemester, setUploadSemester] = useState("1");
  const [uploadPaperName, setUploadPaperName] = useState("");
  const [uploadPaperCode, setUploadPaperCode] = useState("");
  const [uploadYear, setUploadYear] = useState(String(new Date().getFullYear()));
  const [uploadExamType, setUploadExamType] = useState("Regular");
  const [uploadContributor, setUploadContributor] = useState("Exam Cell / Faculty");
  const [uploadNote, setUploadNote] = useState("");
  const [uploadPages, setUploadPages] = useState<ManagedPageItem[]>([]);
  const [isProcessingUploadPages, setIsProcessingUploadPages] = useState(false);
  const [uploadBusy, setUploadBusy] = useState(false);
  const uploadFileInputRef = useRef<HTMLInputElement>(null);

  const modalCoursesQuery = useQuery(
    () => (uploadCollege ? getCourses(uploadCollege) : Promise.resolve([])),
    [uploadCollege]
  );

  // Deletion state
  const [deleting, setDeleting] = useState<QuestionPaper | null>(null);
  const [busy, setBusy] = useState(false);

  // Handle URL query parameters (?upload=true or ?edit=<id>)
  useEffect(() => {
    if (searchParams.get("upload") === "true") {
      openUploadModal();
    }
    const editId = searchParams.get("edit");
    if (editId && papers.data) {
      const target = papers.data.find((p) => p.id === editId);
      if (target) {
        openEdit(target);
      }
    }
  }, [searchParams, papers.data]);

  const filtered = useMemo(() => {
    const t = q.toLowerCase().trim();
    return (papers.data ?? []).filter(
      (p) =>
        !t ||
        `${p.title} ${p.paperName} ${p.paperCode || ""} ${p.shortTag || ""} ${p.course} ${p.year} ${p.examType} ${p.uploadedByName || ""}`.toLowerCase().includes(t),
    );
  }, [papers.data, q]);

  // Open Edit Modal
  const openEdit = (p: QuestionPaper) => {
    setEditing(p);
    setDraft({
      title: p.title || formatQuestionPaperTitle(p.course, p.semester || 1, p.paperName),
      paperName: p.paperName || p.subject || "",
      paperCode: p.paperCode || "",
      semester: String(p.semester || 1),
      year: String(p.year),
      examType: p.examType,
      uploadedByName: p.uploadedByName || "Student Contributor",
      courseId: p.courseId,
      note: p.note || "",
    });
    setIsReplacingPages(false);
    setReplacementPages([]);
  };

  // Auto-generate title helper
  const handleAutoGenerateTitle = () => {
    const selectedCourse = (courses.data ?? []).find(
      (c) => c.id === draft.courseId || c.slug === draft.courseId
    );
    const courseCode = selectedCourse?.code || selectedCourse?.shortName || editing?.course || "Course";
    const sem = draft.semester;
    const paper = draft.paperName.trim() || "Paper";
    const generated = formatQuestionPaperTitle(courseCode, sem, paper);
    setDraft((d) => ({ ...d, title: generated }));
    toast("Canonical title generated", "info");
  };

  // Replacement files selection & eager WebP upload
  const handleReplacementFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0 || !editing) return;
    setIsProcessingReplacement(true);

    const newItems: ManagedPageItem[] = [];
    const startIndex = replacementPages.length;

    for (let i = 0; i < files.length; i++) {
      newItems.push(createManagedPageItem(files[i]));
    }

    const updatedList = [...replacementPages, ...newItems];
    setReplacementPages(updatedList);

    try {
      for (let i = 0; i < newItems.length; i++) {
        const item = newItems[i];
        const pageSlot = startIndex + i + 1;
        await processAndUploadSinglePage(item, editing.id, pageSlot, (upd) => {
          setReplacementPages((prev) =>
            prev.map((p) => (p.id === upd.id ? { ...upd } : p))
          );
        });
      }
    } finally {
      setIsProcessingReplacement(false);
    }
  };

  const removeReplacementPage = (id: string) => {
    setReplacementPages((prev) => prev.filter((p) => p.id !== id));
  };

  // Save changes from Edit Modal
  const saveEdit = async () => {
    if (!editing) return;
    setBusy(true);

    try {
      // 1. If replacement pages were uploaded, replace page images in R2 & DB
      if (isReplacingPages && replacementPages.length > 0) {
        const notReady = replacementPages.find((p) => p.status !== "ready");
        if (notReady) {
          toast("Please wait until all replacement pages are processed and uploaded.", "error");
          setBusy(false);
          return;
        }

        await replacePaperPages(
          editing.id,
          replacementPages.map((p) => ({
            storageKey: p.storageKey!,
            fileSize: p.webpSize,
            width: p.width,
            height: p.height,
            originalFilename: p.originalName,
          }))
        );
      }

      // 2. Update paper metadata
      await updatePaper(editing.id, {
        title: draft.title.trim(),
        paperName: draft.paperName.trim(),
        paperCode: draft.paperCode.trim() || null,
        semester: Number(draft.semester) || 1,
        year: Number(draft.year),
        examType: draft.examType,
        uploadedByName: draft.uploadedByName.trim() || "Student Contributor",
        courseId: draft.courseId || undefined,
        note: draft.note.trim() || undefined,
      });

      await logAdminAction({
        action: "PAPER_UPDATE",
        targetType: "question_papers",
        targetId: editing.id,
        metadata: {
          title: draft.title.trim(),
          paperName: draft.paperName.trim(),
          pagesReplaced: isReplacingPages && replacementPages.length > 0,
        },
      });

      papers.retry();
      toast("Paper details updated successfully", "success");
      setEditing(null);
      // Clean query params if any
      if (searchParams.get("edit")) {
        setSearchParams({});
      }
    } catch (err: any) {
      toast(err.message || "Failed to update paper", "error");
    } finally {
      setBusy(false);
    }
  };

  // Open Direct Admin Upload Modal
  const openUploadModal = () => {
    const newSessionId = generateUuid();
    setUploadSessionId(newSessionId);
    setUploadCollege(collegeFilter || "");
    setUploadCourse("");
    setUploadPages([]);
    setIsUploading(true);
  };

  // Handle files selected in direct upload modal
  const handleUploadFilesSelected = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setIsProcessingUploadPages(true);

    const newItems: ManagedPageItem[] = [];
    const startIndex = uploadPages.length;

    for (let i = 0; i < files.length; i++) {
      newItems.push(createManagedPageItem(files[i]));
    }

    const updatedList = [...uploadPages, ...newItems];
    setUploadPages(updatedList);

    try {
      for (let i = 0; i < newItems.length; i++) {
        const item = newItems[i];
        const pageSlot = startIndex + i + 1;
        await processAndUploadSinglePage(item, uploadSessionId, pageSlot, (upd) => {
          setUploadPages((prev) =>
            prev.map((p) => (p.id === upd.id ? { ...upd } : p))
          );
        });
      }
    } finally {
      setIsProcessingUploadPages(false);
    }
  };

  const removeUploadPage = (id: string) => {
    setUploadPages((prev) => prev.filter((p) => p.id !== id));
  };

  // Submit Direct Admin Upload
  const handleAdminSubmitUpload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadCollege) {
      toast("Please select an institution / college.", "error");
      return;
    }
    if (!uploadCourse) {
      toast("Please select a course programme.", "error");
      return;
    }
    if (!uploadPaperName.trim()) {
      toast("Please enter the paper or subject name.", "error");
      return;
    }
    if (uploadPages.length === 0) {
      toast("Please upload at least one scanned question paper image page.", "error");
      return;
    }

    const notReady = uploadPages.find((p) => p.status !== "ready");
    if (notReady) {
      toast("Please wait until all page images are processed and uploaded to R2.", "error");
      return;
    }

    setUploadBusy(true);

    try {
      const res = await submitUpload({
        collegeId: uploadCollege,
        courseId: uploadCourse,
        semester: Number(uploadSemester) || 1,
        year: Number(uploadYear) || 2026,
        paperName: uploadPaperName.trim(),
        paperCode: uploadPaperCode.trim() || undefined,
        examType: uploadExamType,
        uploadedBy: uploadContributor.trim() || "Exam Cell / Faculty",
        note: uploadNote.trim() || undefined,
        readyPages: uploadPages.map((p, idx) => ({
          storageKey: p.storageKey!,
          publicUrl: p.publicUrl,
          fileSize: p.webpSize || p.originalSize || 0,
          originalFilename: p.originalName || `page-${idx + 1}.webp`,
          pageNumber: idx + 1,
        })),
      });

      await logAdminAction({
        action: "PAPER_CREATE",
        targetType: "question_papers",
        targetId: res.id,
        metadata: {
          title: res.title,
          directAdminUpload: true,
          pageCount: uploadPages.length,
        },
      });

      toast(`Question paper published directly: "${res.title}"`, "success");
      papers.retry();
      setIsUploading(false);
      setUploadPages([]);
      setUploadPaperName("");
      setUploadPaperCode("");
      setUploadNote("");
      if (searchParams.get("upload")) {
        setSearchParams({});
      }
    } catch (err: any) {
      toast(err.message || "Failed to publish question paper.", "error");
    } finally {
      setUploadBusy(false);
    }
  };

  // Delete Paper Confirmation
  const confirmDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await deletePaper(deleting.id);
      await logAdminAction({
        action: "PAPER_DELETE",
        targetType: "question_papers",
        targetId: deleting.id,
        metadata: { title: deleting.title || deleting.paperName },
      });
      papers.retry();
      toast(`Deleted ${deleting.title || deleting.paperName}`, "info");
      setDeleting(null);
    } catch {
      toast("Failed to delete paper", "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <AdminHeading
        title="Question Papers"
        description={
          papers.data
            ? `${papers.data.length} question papers archived in academic repository`
            : "Loading archive…"
        }
        action={
          <button
            type="button"
            onClick={openUploadModal}
            className="inline-flex items-center gap-2 rounded-xl bg-[#081C2C] px-4 py-2 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-sm hover:bg-[#2563EB] transition-all cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>+ Upload Question Paper</span>
          </button>
        }
      />

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-3 items-end">
        <div className="w-full sm:w-60">
          <CollegeSelector
            value={collegeFilter}
            onChange={(val) => {
              setCollegeFilter(val);
              setCourse("");
              setLimit(PAGE);
            }}
            includeAllOption={true}
            allOptionLabel="All Colleges"
            label="College Filter"
            placeholder="All Colleges"
          />
        </div>

        <div className="relative flex-1 max-w-md w-full">
          <label className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[#081C2C] mb-1.5">
            Search
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#667085]"
              aria-hidden
            />
            <input
              id="admin-search"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setLimit(PAGE);
              }}
              placeholder="Search papers by subject, title, code, year, or contributor..."
              className="h-10.5 w-full rounded-xl border border-[#D9DEE5] bg-white pl-9 pr-4 py-2 text-xs text-[#081C2C] placeholder:text-[#667085] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
            />
          </div>
        </div>

        <div className="w-full sm:w-56">
          <label className="block font-mono text-[11px] font-bold uppercase tracking-wider text-[#081C2C] mb-1.5">
            Course Filter
          </label>
          <select
            value={course}
            onChange={(e) => {
              setCourse(e.target.value);
              setLimit(PAGE);
            }}
            className="h-10.5 w-full rounded-xl border border-[#D9DEE5] bg-white px-3 py-2 text-xs text-[#081C2C] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
          >
            <option value="">All Courses ({papers.data?.length ?? 0})</option>
            {(courses.data ?? []).map((c) => (
              <option key={c.id} value={c.slug || c.id}>
                {c.code || c.shortName || c.name}: {c.name}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Papers Data Table */}
      {papers.loading ? (
        <PaperRowSkeleton count={5} />
      ) : papers.error ? (
        <ErrorState error={papers.error} onRetry={papers.retry} />
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-[#D9DEE5] bg-white p-8 text-center">
          <FileText className="mx-auto h-8 w-8 text-[#667085]" />
          <h3 className="mt-2 text-sm font-bold text-[#081C2C]">No question papers found</h3>
          <p className="mt-1 text-xs text-[#667085]">
            {q
              ? "No archived question papers match your search filter."
              : "No question papers uploaded yet."}
          </p>
        </div>
      ) : (
        <>
          <div className="overflow-hidden rounded-xl border border-[#D9DEE5] bg-white shadow-xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-[#D9DEE5] bg-[#F7F7F4] text-[11px] font-bold uppercase tracking-wider text-[#667085]">
                  <tr>
                    <th scope="col" className="px-4 py-3">Paper / Subject</th>
                    <th scope="col" className="px-4 py-3">Course & Semester</th>
                    <th scope="col" className="px-4 py-3">Year</th>
                    <th scope="col" className="px-4 py-3">Exam Type</th>
                    <th scope="col" className="px-4 py-3">Uploader</th>
                    <th scope="col" className="px-4 py-3">Pages</th>
                    <th scope="col" className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D9DEE5]">
                  {filtered.slice(0, limit).map((p) => (
                    <tr key={p.id} className="hover:bg-[#F7F7F4]/60 transition-colors">
                      <td className="px-4 py-3 min-w-[200px]">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-[#081C2C]">{p.paperName || p.title}</span>
                          {p.paperCode && (
                            <span className="font-mono text-[11px] font-semibold text-[#081C2C] bg-[#F1F3F5] border border-[#D9DEE5] px-1.5 py-0.5 rounded">
                              {p.paperCode}
                            </span>
                          )}
                        </div>
                        <p className="font-mono text-[10px] text-[#667085] truncate max-w-xs">
                          {p.title}
                        </p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="font-bold text-[#081C2C]">{p.course}</span>
                        <span className="ml-1 text-[11px] text-[#667085]">(Sem {p.semester || 1})</span>
                      </td>
                      <td className="px-4 py-3 font-mono font-bold text-[#081C2C]">{p.year}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="rounded bg-blue-50 border border-blue-200 px-2 py-0.5 text-[11px] font-semibold text-[#2563EB]">
                          {p.examType}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-[#4B5563]">
                        {p.uploadedByName || "Student Contributor"}
                      </td>
                      <td className="px-4 py-3 font-mono text-[#667085]">
                        <button
                          type="button"
                          onClick={() => setViewing(p)}
                          className="hover:text-[#2563EB] hover:underline cursor-pointer"
                          title="Click to preview scans"
                        >
                          {p.pages.length} pages
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          {/* In-Panel Preview Button */}
                          <button
                            type="button"
                            onClick={() => setViewing(p)}
                            className="grid h-7 w-7 place-items-center rounded text-[#667085] hover:bg-[#F1F3F5] hover:text-[#2563EB] transition-colors cursor-pointer"
                            title="Preview paper pages in admin panel"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>

                          {/* Public Live View */}
                          <Link
                            to={`/questions/${p.id}`}
                            target="_blank"
                            className="grid h-7 w-7 place-items-center rounded text-[#667085] hover:bg-[#F1F3F5] hover:text-[#081C2C] transition-colors"
                            title="Open live student reader in new tab"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Link>

                          {/* Manage Extracted Questions Article */}
                          <Link
                            to={routes.admin.paperQuestions(p.id)}
                            className="grid h-7 w-7 place-items-center rounded text-[#667085] hover:bg-[#F1F3F5] hover:text-[#2563EB] transition-colors"
                            title="Edit & Verify Extracted Questions Article (Multimodal OCR & Math)"
                          >
                            <ListOrdered className="h-3.5 w-3.5" />
                          </Link>

                          {/* Edit Details & Scans */}
                          <button
                            type="button"
                            onClick={() => openEdit(p)}
                            className="grid h-7 w-7 place-items-center rounded text-[#667085] hover:bg-[#F1F3F5] hover:text-[#081C2C] transition-colors cursor-pointer"
                            title="Edit metadata & replace scans"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>

                          {/* Delete Paper */}
                          <button
                            type="button"
                            onClick={() => setDeleting(p)}
                            className="grid h-7 w-7 place-items-center rounded text-[#667085] hover:bg-red-50 hover:text-red-700 transition-colors cursor-pointer"
                            title="Delete paper permanently"
                          >
                            <Trash2 className="h-3.5 w-3.5 text-red-600" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {filtered.length > limit && (
            <div className="mt-4 text-center">
              <button
                type="button"
                onClick={() => setLimit((l) => l + PAGE)}
                className="rounded-lg border border-[#D9DEE5] bg-white px-4 py-2 text-xs font-semibold text-[#081C2C] hover:bg-[#F1F3F5] transition-colors shadow-2xs cursor-pointer"
              >
                Load more ({filtered.length - limit} remaining)
              </button>
            </div>
          )}
        </>
      )}

      {/* 1. IN-PANEL QUESTION PAPER PREVIEW MODAL */}
      <Modal
        open={Boolean(viewing)}
        onClose={() => setViewing(null)}
        title={viewing ? viewing.paperName || viewing.title : ""}
        description={
          viewing
            ? `${viewing.course} • Semester ${viewing.semester || 1} • ${viewing.year} (${viewing.examType}) • ${viewing.pages.length} Pages`
            : ""
        }
        size="lg"
      >
        {viewing && (
          <div className="space-y-4 pt-2">
            <div className="flex flex-wrap items-center gap-2 pb-2 border-b border-[#E2E8F0] text-xs">
              <span className="font-mono bg-blue-50 text-[#2563EB] border border-blue-200 px-2 py-0.5 rounded font-bold">
                {viewing.course}
              </span>
              <span className="font-mono bg-[#F1F3F5] text-[#081C2C] border border-[#D9DEE5] px-2 py-0.5 rounded">
                Sem {viewing.semester || 1}
              </span>
              <span className="font-mono bg-[#F1F3F5] text-[#081C2C] border border-[#D9DEE5] px-2 py-0.5 rounded">
                Year: {viewing.year}
              </span>
              <span className="font-mono bg-[#F1F3F5] text-[#081C2C] border border-[#D9DEE5] px-2 py-0.5 rounded">
                {viewing.examType}
              </span>
              {viewing.paperCode && (
                <span className="font-mono bg-purple-50 text-purple-700 border border-purple-200 px-2 py-0.5 rounded">
                  Code: {viewing.paperCode}
                </span>
              )}
              {viewing.uploadedByName && (
                <span className="text-[#64748B] ml-auto">
                  By: {viewing.uploadedByName}
                </span>
              )}
            </div>

            <div className="rounded-xl border border-[#D9DEE5] p-3 bg-[#F8FAFC] max-h-[60vh] overflow-y-auto space-y-4">
              {viewing.pages && viewing.pages.length > 0 ? (
                viewing.pages.map((p, idx) => (
                  <div key={idx} className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-mono text-[#64748B]">
                      <span>Page {idx + 1} of {viewing.pages.length}</span>
                      <a
                        href={resolvePageSrc(p, viewing)}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[#2563EB] hover:underline inline-flex items-center gap-1"
                      >
                        <ExternalLink className="h-3 w-3" />
                        <span>Open High-Res</span>
                      </a>
                    </div>
                    <img
                      src={resolvePageSrc(p, viewing)}
                      alt={`${viewing.paperName || viewing.title} - Page ${idx + 1}`}
                      className="w-full rounded-lg border border-[#D9DEE5] shadow-xs bg-white"
                      loading="lazy"
                    />
                  </div>
                ))
              ) : (
                <div className="py-12 text-center text-xs text-[#64748B]">
                  <FileText className="mx-auto h-8 w-8 text-[#94A3B8] mb-2" />
                  <p className="font-bold text-[#081C2C]">No scanned pages attached</p>
                  <p className="mt-1">This question paper record has no page images stored.</p>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-3 border-t border-[#D9DEE5]">
              <Link
                to={`/questions/${viewing.id}`}
                target="_blank"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] hover:underline"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Open in Student Interactive Reader</span>
              </Link>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    const target = viewing;
                    setViewing(null);
                    openEdit(target);
                  }}
                  className="rounded-xl border border-[#D9DEE5] bg-white px-3.5 py-2 text-xs font-semibold text-[#081C2C] hover:bg-[#F1F3F5] transition-colors cursor-pointer"
                >
                  Edit Paper Details & Scans
                </button>
                <button
                  type="button"
                  onClick={() => setViewing(null)}
                  className="rounded-xl bg-[#081C2C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2563EB] transition-colors cursor-pointer shadow-xs"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* 2. COMPREHENSIVE EDIT MODAL (Academic Metadata + Scan Replacement) */}
      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Edit Question Paper & Scans"
        description={editing ? `Paper ID: ${editing.id}` : ""}
        size="lg"
      >
        <div className="space-y-4 pt-2 max-h-[75vh] overflow-y-auto pr-1">
          {/* Paper Name / Subject */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Subject / Paper Name *
              </label>
              <input
                type="text"
                required
                value={draft.paperName}
                onChange={(e) => setDraft((d) => ({ ...d, paperName: e.target.value }))}
                placeholder="e.g. Database Management Systems"
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm text-[#081C2C] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Paper Code (Optional)
              </label>
              <input
                type="text"
                value={draft.paperCode}
                onChange={(e) => setDraft((d) => ({ ...d, paperCode: e.target.value }))}
                placeholder="e.g. CA-2.2"
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm font-mono text-[#081C2C] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              />
            </div>
          </div>

          {/* Canonical Title with Auto-generate Button */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-bold text-[#081C2C] uppercase tracking-wider">
                Canonical Question Paper Title *
              </label>
              <button
                type="button"
                onClick={handleAutoGenerateTitle}
                className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-[#2563EB] hover:underline cursor-pointer"
                title="Automatically generate title from course, semester, and paper name"
              >
                <Sparkles className="h-3 w-3" />
                <span>Auto-generate Title</span>
              </button>
            </div>
            <input
              type="text"
              value={draft.title}
              onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
              placeholder="e.g. MCA 2nd Semester Database Management Systems"
              className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm text-[#081C2C] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
            />
          </div>

          {/* Academic Hierarchy: Course, Semester, Year, Exam Type */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Course Programme
              </label>
              <select
                value={draft.courseId}
                onChange={(e) => setDraft((d) => ({ ...d, courseId: e.target.value }))}
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-2.5 py-2 text-xs text-[#081C2C] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              >
                {(courses.data ?? []).map((c) => (
                  <option key={c.id} value={c.slug || c.id}>
                    {c.code || c.shortName || c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Semester Term *
              </label>
              <input
                type="number"
                min={1}
                max={12}
                value={draft.semester}
                onChange={(e) => setDraft((d) => ({ ...d, semester: e.target.value }))}
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-2.5 py-2 text-xs font-mono text-[#081C2C] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Examination Year
              </label>
              <select
                value={draft.year}
                onChange={(e) => setDraft((d) => ({ ...d, year: e.target.value }))}
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-2.5 py-2 text-xs text-[#081C2C] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              >
                {Array.from({ length: 14 }, (_, i) => String(2026 - i)).map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Exam Type
              </label>
              <select
                value={draft.examType}
                onChange={(e) => setDraft((d) => ({ ...d, examType: e.target.value }))}
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-2.5 py-2 text-xs text-[#081C2C] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              >
                {(examTypes.data ?? []).map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Contributor and Notes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Uploaded By (Contributor Name)
              </label>
              <input
                type="text"
                value={draft.uploadedByName}
                onChange={(e) => setDraft((d) => ({ ...d, uploadedByName: e.target.value }))}
                placeholder="e.g. Subhankar Das"
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm text-[#081C2C] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Additional Note
              </label>
              <input
                type="text"
                value={draft.note}
                onChange={(e) => setDraft((d) => ({ ...d, note: e.target.value }))}
                placeholder="e.g. Morning Session, Special Back"
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm text-[#081C2C] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              />
            </div>
          </div>

          {/* SCANNED PAGES & REPLACEMENT SECTION */}
          <div className="rounded-xl border border-[#D9DEE5] bg-[#F8FAFC] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h4 className="text-xs font-bold text-[#081C2C] uppercase tracking-wider font-mono">
                  Scanned Paper Images ({editing?.pages.length || 0} Current Pages)
                </h4>
                <p className="text-[11px] text-[#64748B] mt-0.5">
                  Inspect current page scans or replace all pages with new scans.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsReplacingPages(!isReplacingPages)}
                className={`rounded-lg px-3 py-1.5 font-mono text-xs font-bold transition-all cursor-pointer ${
                  isReplacingPages
                    ? "bg-red-50 border border-red-200 text-red-700"
                    : "bg-white border border-[#D9DEE5] text-[#2563EB] hover:border-[#2563EB]"
                }`}
              >
                {isReplacingPages ? "Cancel Replacement" : "⇄ Replace Scans with New Images"}
              </button>
            </div>

            {/* Current thumbnail row when not replacing */}
            {!isReplacingPages && editing && (
              <div className="flex items-center gap-2 overflow-x-auto py-2">
                {editing.pages.map((p, idx) => (
                  <div key={idx} className="relative shrink-0 w-20 h-28 rounded-lg border border-[#D9DEE5] bg-white overflow-hidden shadow-2xs group">
                    <img
                      src={resolvePageSrc(p, editing)}
                      alt={`Page ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-[#081C2C]/80 text-[10px] text-white text-center font-mono py-0.5">
                      P{idx + 1}
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Replacement Dropzone and List */}
            {isReplacingPages && (
              <div className="space-y-3 pt-2 border-t border-[#E2E8F0]">
                <div
                  onClick={() => replaceFileInputRef.current?.click()}
                  className="rounded-xl border-2 border-dashed border-[#2563EB]/40 bg-blue-50/40 p-6 text-center hover:border-[#2563EB] hover:bg-blue-50/70 transition-all cursor-pointer"
                >
                  <input
                    ref={replaceFileInputRef}
                    type="file"
                    multiple
                    accept="image/jpeg,image/png,image/webp,image/jpg"
                    className="hidden"
                    onChange={(e) => handleReplacementFilesSelected(e.target.files)}
                  />
                  <Upload className="mx-auto h-7 w-7 text-[#2563EB] mb-2" />
                  <p className="text-xs font-bold text-[#081C2C]">
                    Select new scanned pages to replace all existing pages
                  </p>
                  <p className="text-[11px] text-[#64748B] mt-0.5">
                    Select multiple JPG, PNG, or WebP files in page order. High-fidelity WebP conversion runs automatically.
                  </p>
                </div>

                {isProcessingReplacement && (
                  <div className="flex items-center justify-center gap-2 text-xs font-mono text-[#2563EB] py-2">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Converting & uploading replacement scans to Cloudflare R2...</span>
                  </div>
                )}

                {/* Replacement Pages Preview List */}
                {replacementPages.length > 0 && (
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-xs font-mono text-[#64748B]">
                      <span>{replacementPages.length} new pages staged for replacement:</span>
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                      {replacementPages.map((page, idx) => (
                        <div
                          key={page.id}
                          className="relative rounded-lg border border-[#D9DEE5] bg-white p-2 text-xs shadow-2xs space-y-1"
                        >
                          <div className="relative aspect-[3/4] rounded bg-[#F8FAFC] overflow-hidden border border-[#E2E8F0]">
                            <img
                              src={page.previewUrl}
                              alt={`Replacement Page ${idx + 1}`}
                              className="w-full h-full object-cover"
                            />
                            <div className="absolute top-1 left-1 bg-[#081C2C]/80 text-white rounded px-1.5 py-0.5 text-[9px] font-mono">
                              P{idx + 1}
                            </div>
                            <button
                              type="button"
                              onClick={() => removeReplacementPage(page.id)}
                              className="absolute top-1 right-1 grid h-5 w-5 place-items-center rounded bg-red-600 text-white hover:bg-red-700 transition-colors cursor-pointer"
                              title="Remove page"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          </div>

                          <div className="truncate text-[10px] text-[#081C2C] font-mono" title={page.originalName}>
                            {page.originalName}
                          </div>

                          {/* Status Pill */}
                          <div className="text-[10px]">
                            {page.status === "ready" ? (
                              <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                                <CheckCircle2 className="h-3 w-3" />
                                Ready ({Math.round((page.webpSize || page.originalSize) / 1024)} KB)
                              </span>
                            ) : page.status === "error" ? (
                              <span className="inline-flex items-center gap-1 text-red-600 font-semibold" title={page.errorMessage}>
                                <AlertCircle className="h-3 w-3" />
                                Failed
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-[#2563EB]">
                                <Loader2 className="h-3 w-3 animate-spin" />
                                {page.statusMessage || "Processing..."}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2.5 pt-4 border-t border-[#D9DEE5]">
            <button
              type="button"
              onClick={() => setEditing(null)}
              className="rounded-lg border border-[#D9DEE5] bg-white px-4 py-2 text-xs font-semibold text-[#081C2C] hover:bg-[#F1F3F5] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={saveEdit}
              disabled={busy || (isReplacingPages && isProcessingReplacement)}
              className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] transition-colors disabled:opacity-50 cursor-pointer shadow-2xs"
            >
              {busy ? "Saving Changes..." : "Save Changes"}
            </button>
          </div>
        </div>
      </Modal>

      {/* 3. DIRECT ADMIN UPLOAD QUESTION PAPER MODAL */}
      <Modal
        open={isUploading}
        onClose={() => setIsUploading(false)}
        title="Direct Question Paper Upload & Digitization"
        description="Digitize examination papers directly as an Administrator. Automatically approved and indexed into public archive."
        size="lg"
      >
        <form onSubmit={handleAdminSubmitUpload} className="space-y-4 pt-2 max-h-[75vh] overflow-y-auto pr-1">
          {/* Institution / College */}
          <div>
            <CollegeSelector
              value={uploadCollege}
              onChange={(val) => {
                setUploadCollege(val);
                setUploadCourse("");
              }}
              required={true}
              label="Select Institution / College *"
              placeholder="Select college for paper..."
            />
          </div>

          {/* Course Programme & Semester */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Course Programme *
              </label>
              <select
                required
                value={uploadCourse}
                onChange={(e) => setUploadCourse(e.target.value)}
                disabled={!uploadCollege}
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3 py-2 text-sm text-[#081C2C] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB] disabled:bg-gray-100 disabled:cursor-not-allowed"
              >
                <option value="">{uploadCollege ? "Select Course..." : "Select College first..."}</option>
                {(modalCoursesQuery.data ?? []).map((c) => (
                  <option key={c.id} value={c.slug || c.id}>
                    {c.code || c.shortName || c.name}: {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Semester Term *
              </label>
              <input
                type="number"
                required
                min={1}
                max={12}
                value={uploadSemester}
                onChange={(e) => setUploadSemester(e.target.value)}
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm font-mono text-[#081C2C] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              />
            </div>
          </div>

          {/* Subject / Paper Name & Paper Code */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Subject / Paper Name *
              </label>
              <input
                type="text"
                required
                value={uploadPaperName}
                onChange={(e) => setUploadPaperName(e.target.value)}
                placeholder="e.g. Database Management Systems"
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm text-[#081C2C] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Paper Code (Optional)
              </label>
              <input
                type="text"
                value={uploadPaperCode}
                onChange={(e) => setUploadPaperCode(e.target.value)}
                placeholder="e.g. CA-2.2"
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm font-mono text-[#081C2C] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              />
            </div>
          </div>

          {/* Year & Exam Type */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Examination Year *
              </label>
              <select
                required
                value={uploadYear}
                onChange={(e) => setUploadYear(e.target.value)}
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3 py-2 text-sm text-[#081C2C] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              >
                {Array.from({ length: 14 }, (_, i) => String(2026 - i)).map((y) => (
                  <option key={y} value={y}>{y}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Examination Type *
              </label>
              <select
                required
                value={uploadExamType}
                onChange={(e) => setUploadExamType(e.target.value)}
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3 py-2 text-sm text-[#081C2C] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              >
                {(examTypes.data ?? []).map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Contributor and Notes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Contributor / Faculty Attribution
              </label>
              <input
                type="text"
                value={uploadContributor}
                onChange={(e) => setUploadContributor(e.target.value)}
                placeholder="e.g. Exam Cell / Prof. Dash"
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm text-[#081C2C] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Additional Note (Optional)
              </label>
              <input
                type="text"
                value={uploadNote}
                onChange={(e) => setUploadNote(e.target.value)}
                placeholder="e.g. Morning Shift, Special Exam"
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm text-[#081C2C] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              />
            </div>
          </div>

          {/* Scanned Pages Multi-Image Upload Dropzone */}
          <div className="rounded-xl border border-[#D9DEE5] bg-[#F8FAFC] p-4 space-y-3">
            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1 font-mono">
                Scanned Paper Pages * ({uploadPages.length} Selected)
              </label>
              <p className="text-[11px] text-[#64748B]">
                Upload high-resolution scans of the question paper. Converted to WebP and securely mirrored to Cloudflare R2.
              </p>
            </div>

            <div
              onClick={() => uploadFileInputRef.current?.click()}
              className="rounded-xl border-2 border-dashed border-[#2563EB]/40 bg-white p-6 text-center hover:border-[#2563EB] hover:bg-blue-50/40 transition-all cursor-pointer shadow-2xs"
            >
              <input
                ref={uploadFileInputRef}
                type="file"
                multiple
                accept="image/jpeg,image/png,image/webp,image/jpg"
                className="hidden"
                onChange={(e) => handleUploadFilesSelected(e.target.files)}
              />
              <Upload className="mx-auto h-8 w-8 text-[#2563EB] mb-2" />
              <p className="text-xs font-bold text-[#081C2C]">
                Click or drag & drop question paper scans here
              </p>
              <p className="text-[11px] text-[#64748B] mt-0.5">
                JPG, PNG, or WebP. Select pages in numerical order.
              </p>
            </div>

            {isProcessingUploadPages && (
              <div className="flex items-center justify-center gap-2 text-xs font-mono text-[#2563EB] py-2">
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Converting and uploading scans to Cloudflare R2...</span>
              </div>
            )}

            {/* Uploaded Pages Grid */}
            {uploadPages.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-2">
                {uploadPages.map((page, idx) => (
                  <div
                    key={page.id}
                    className="relative rounded-lg border border-[#D9DEE5] bg-white p-2 text-xs shadow-2xs space-y-1"
                  >
                    <div className="relative aspect-[3/4] rounded bg-[#F8FAFC] overflow-hidden border border-[#E2E8F0]">
                      <img
                        src={page.previewUrl}
                        alt={`Scan Page ${idx + 1}`}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute top-1 left-1 bg-[#081C2C]/80 text-white rounded px-1.5 py-0.5 text-[9px] font-mono">
                        Page {idx + 1}
                      </div>
                      <button
                        type="button"
                        onClick={() => removeUploadPage(page.id)}
                        className="absolute top-1 right-1 grid h-5 w-5 place-items-center rounded bg-red-600 text-white hover:bg-red-700 transition-colors cursor-pointer"
                        title="Remove page"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>

                    <div className="truncate text-[10px] text-[#081C2C] font-mono" title={page.originalName}>
                      {page.originalName}
                    </div>

                    {/* Status Pill */}
                    <div className="text-[10px]">
                      {page.status === "ready" ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-bold">
                          <CheckCircle2 className="h-3 w-3" />
                          Ready ({Math.round((page.webpSize || page.originalSize) / 1024)} KB)
                        </span>
                      ) : page.status === "error" ? (
                        <span className="inline-flex items-center gap-1 text-red-600 font-semibold" title={page.errorMessage}>
                          <AlertCircle className="h-3 w-3" />
                          Failed
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-[#2563EB]">
                          <Loader2 className="h-3 w-3 animate-spin" />
                          {page.statusMessage || "Processing..."}
                        </span>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2.5 pt-4 border-t border-[#D9DEE5]">
            <button
              type="button"
              onClick={() => setIsUploading(false)}
              className="rounded-lg border border-[#D9DEE5] bg-white px-4 py-2 text-xs font-semibold text-[#081C2C] hover:bg-[#F1F3F5] transition-colors cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={uploadBusy || isProcessingUploadPages || uploadPages.length === 0}
              className="rounded-lg bg-[#081C2C] px-5 py-2 text-xs font-bold uppercase tracking-wider text-white hover:bg-[#2563EB] transition-colors disabled:opacity-50 cursor-pointer shadow-sm"
            >
              {uploadBusy ? "Publishing to Archive..." : "Publish to Archive Directly →"}
            </button>
          </div>
        </form>
      </Modal>

      {/* 4. HARDENED DANGEROUS ACTION CONFIRMATION MODAL */}
      <DangerousActionModal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={confirmDelete}
        title="Delete Question Paper"
        description="This question paper and all its page image metadata will be permanently removed from the archive repository. This action cannot be undone."
        itemName={deleting ? deleting.title || deleting.paperName : ""}
        confirmationKeyword="DELETE"
        confirmButtonText="Delete Paper Permanently"
        busy={busy}
      />

      {/* 5. EXTRACTED EXAM QUESTIONS MODAL */}
      <ExtractedQuestionsModal
        paper={managingQuestionsPaper}
        onClose={() => setManagingQuestionsPaper(null)}
      />
    </div>
  );
}
