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
import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { routes } from "@/config/routes";
import {
  Button, Card, Dialog, EmptyState, ErrorState, Input, Select, Skeleton, Table, useToast,
} from "@/components/admin/AdminUI";
import { useQuery } from "@/hooks/useQuery";
import {
  deletePaper,
  getCourses,
  getExamTypes,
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

import { ARCHIVE_PAGE_SIZE as PAGE, getArchivePage } from "@/services/adminArchive";

export default function ManagePapers() {
  const toast = useToast();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialQuery = searchParams.get("q") ?? "";
  const [q, setQ] = useState(initialQuery);
  const [course, setCourse] = useState("");
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState(initialQuery);
  useEffect(() => {
    setQ(initialQuery);
    setSearch(initialQuery);
    setPage(1);
    if (initialQuery) setCourse("");
  }, [initialQuery]);
  useEffect(() => {
    if (q.trim() === search) return;
    const timer = window.setTimeout(() => {
      setSearch(q.trim());
      setPage(1);
    }, 350);
    return () => window.clearTimeout(timer);
  }, [q, search]);

  const courses = useQuery(() => getCourses(), []);
  const matchingCourses = search ? (courses.data ?? [])
    .filter(c => [c.shortName, c.name, c.code].some(name => name?.toLowerCase().includes(search.toLowerCase())))
    .map(c => c.id) : [];
  const courseKey = matchingCourses.join(",");
  const papers = useQuery(
    () => getArchivePage(page, search, course, undefined, matchingCourses),
    [page, search, course, courseKey]
  );
  const filtered = papers.data?.papers ?? [];
  const total = papers.data?.total;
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
    if (!editId) return;
    let active = true;
    getArchivePage(1, "", "", editId).then(({ papers: [target] }) => {
      if (!active) return;
      if (target) openEdit(target);
      else toast("Approved paper not found.", "error");
    }).catch(() => {
      if (active) toast("Could not load paper for editing.", "error");
    });
    return () => { active = false; };
  }, [searchParams]);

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
        await processAndUploadSinglePage(item, crypto.randomUUID(), pageSlot, (upd) => {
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
          })), editing.pages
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
    setUploadCollege("");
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
      if (page > 1 && filtered.length === 1) setPage(page - 1);
      else papers.retry();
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
        title="Question papers"
        description={
          total == null
            ? papers.error ? "Archive unavailable" : "Loading archive…"
            : total + (total === 1 ? " approved paper" : " approved papers") + (search || course ? " matching filters" : " archived")
        }
        action={
          <Button type="button" onClick={openUploadModal} icon={<Plus aria-hidden size={17} />}>
            Upload question paper
          </Button>
        }
      />

      {/* Filter and Search Bar */}
      <Card className="flex flex-col sm:flex-row gap-4 items-end p-4">
        <div className="relative flex-1 min-w-0 w-full">
          <label htmlFor="admin-search" className="block text-[11px] font-semibold text-[#081C2C] mb-1.5">
            Search
          </label>
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#667085]"
              aria-hidden
            />
            <Input type="search"
              id="admin-search"
              aria-label="Search approved papers"
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
              }}
              placeholder="Search papers, codes or OCR text"
            />
          </div>
        </div>

        <div className="w-full sm:w-64">
          <label className="block text-[11px] font-semibold text-[#081C2C] mb-1.5">
            Course filter
          </label>
          <Select
            label="Course filter"
            placeholder="All courses"
            value={course}
            options={[
              { value: "", label: "All courses" },
              ...(courses.data ?? []).map((c) => ({
                value: c.id,
                label: c.name,
                sublabel: c.code || c.shortName || undefined,
              })),
            ]}
            onChange={(val) => {
              setCourse(val);
              setPage(1);
            }}
            compact
            searchable
            sortMode="alpha"
          />
        </div>
      </Card>

      {/* Papers Data Table */}
      {papers.loading ? (
        <Card role="status" className="space-y-4 p-4"><span className="sr-only">Loading papers</span>
          {[1,2,3,4,5].map(i => <Skeleton key={i} className="h-11 w-full" />)}
        </Card>
      ) : papers.error ? (
        <ErrorState error={papers.error} onRetry={papers.retry} />
      ) : filtered.length === 0 ? (
        <EmptyState title="No question papers found"
          message={search || course ? "No archived papers match these filters." : "No papers have been approved yet."} />
      ) : (
        <>
          <Card className="overflow-hidden">
            <Table aria-label="Approved papers">
                <thead className="border-b border-[#D9DEE5] bg-[#F7F7F4] text-[11px] font-semibold text-[#667085]">
                  <tr>
                    <th scope="col" className="px-4 py-3">Paper / subject</th>
                    <th scope="col" className="px-4 py-3">Course & semester</th>
                    <th scope="col" className="px-4 py-3">Year</th>
                    <th scope="col" className="px-4 py-3">Exam type</th>
                    <th scope="col" className="px-4 py-3">Uploader</th>
                    <th scope="col" className="px-4 py-3">Pages</th>
                    <th scope="col" className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#D9DEE5]">
                  {filtered.map((p) => (
                    <tr key={p.id} className="hover:bg-[#F7F7F4]/60 transition-colors">
                      <td className="px-4 py-3 min-w-[200px]">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-[#081C2C]">{p.paperName || p.title}</span>
                          {p.paperCode && (
                            <span className="font-mono text-xs font-semibold text-[#081C2C] bg-[#F1F3F5] border border-[#D9DEE5] px-1.5 py-0.5 rounded">
                              {p.paperCode}
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#667085] truncate max-w-xs">
                          {p.title}
                        </p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="font-semibold text-[#081C2C]">{p.course}</span>
                        <span className="ml-1 text-[11px] text-[#667085]">(Sem {p.semester || 1})</span>
                      </td>
                      <td className="px-4 py-3 font-mono font-semibold text-[#081C2C]">{p.year}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span className="rounded bg-blue-50 border border-blue-200 px-2 py-0.5 text-[11px] font-semibold text-[#2563EB]">
                          {p.examType}
                        </span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap text-[#4B5563]">
                        {p.uploadedByName || "Student Contributor"}
                      </td>
                      <td className="px-4 py-3 text-[#667085]">
                        <button
                          type="button"
                          onClick={() => setViewing(p)}
                          className="hover:text-[#2563EB] hover:underline cursor-pointer"
                          title="Click to preview scans"
                        >
                          {p.pages.length} {p.pages.length === 1 ? "page" : "pages"}
                        </button>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          {/* In-Panel Preview Button */}
                          <button
                            type="button"
                            onClick={() => setViewing(p)}
                            className="grid h-11 w-11 place-items-center rounded text-[#667085] hover:bg-[#F1F3F5] hover:text-[#2563EB] transition-colors cursor-pointer"
                            title="Preview paper pages in admin panel"
                          >
                            <Eye className="h-3.5 w-3.5" />
                          </button>

                          {/* Public Live View */}
                          <Link
                            to={`/questions/${p.id}`}
                            target="_blank"
                            className="grid h-11 w-11 place-items-center rounded text-[#667085] hover:bg-[#F1F3F5] hover:text-[#081C2C] transition-colors"
                            title="Open live student reader in new tab"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Link>

                          {/* Manage Extracted Questions Article */}
                          <Link
                            to={routes.admin.paperQuestions(p.id)}
                            className="grid h-11 w-11 place-items-center rounded text-[#667085] hover:bg-[#F1F3F5] hover:text-[#2563EB] transition-colors"
                            title="Edit & verify extracted questions article (multimodal OCR & math)"
                          >
                            <ListOrdered className="h-3.5 w-3.5" />
                          </Link>

                          {/* Edit Details & Scans */}
                          <button
                            type="button"
                            onClick={() => openEdit(p)}
                            className="grid h-11 w-11 place-items-center rounded text-[#667085] hover:bg-[#F1F3F5] hover:text-[#081C2C] transition-colors cursor-pointer"
                            title="Edit metadata & replace scans"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>

                          {/* Delete Paper */}
                          <button
                            type="button"
                            onClick={() => setDeleting(p)}
                            className="grid h-11 w-11 place-items-center rounded text-[#667085] hover:bg-red-50 hover:text-red-700 transition-colors cursor-pointer"
                            title="Delete paper permanently"
                          >
                            <Trash2 className="h-3.5 w-3.5 text-red-600" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
            </Table>
          </Card>

          {total != null && total > PAGE && (
            <nav aria-label="Paper pages" className="mt-4 flex flex-wrap items-center justify-center gap-3 text-sm">
              <Button type="button" variant="secondary"
                disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</Button>
              <span aria-live="polite">{(page - 1) * PAGE + 1}–{(page - 1) * PAGE + filtered.length} of {total}</span>
              <Button type="button" variant="secondary"
                disabled={page * PAGE >= total} onClick={() => setPage(page + 1)}>Next</Button>
            </nav>
          )}
        </>
      )}

      {/* 1. IN-PANEL QUESTION PAPER PREVIEW MODAL */}
      <Dialog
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
              <span className="bg-blue-50 text-[#2563EB] border border-blue-200 px-2 py-0.5 rounded font-semibold">
                {viewing.course}
              </span>
              <span className="bg-[#F1F3F5] text-[#081C2C] border border-[#D9DEE5] px-2 py-0.5 rounded">
                Sem {viewing.semester || 1}
              </span>
              <span className="bg-[#F1F3F5] text-[#081C2C] border border-[#D9DEE5] px-2 py-0.5 rounded">
                Year: <span className="font-mono">{viewing.year}</span>
              </span>
              <span className="bg-[#F1F3F5] text-[#081C2C] border border-[#D9DEE5] px-2 py-0.5 rounded">
                {viewing.examType}
              </span>
              {viewing.paperCode && (
                <span className="bg-blue-50 text-blue-700 border border-blue-200 px-2 py-0.5 rounded">
                  Code: <span className="font-mono">{viewing.paperCode}</span>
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
                        <span>Open high-res</span>
                      </a>
                    </div>
                    <img
                      src={resolvePageSrc(p, viewing)}
                      alt={`${viewing.paperName || viewing.title} - Page ${idx + 1}`}
                      width={800}
                      height={1060}
                      className="w-full rounded-lg border border-[#D9DEE5] shadow-xs bg-white"
                      loading="lazy"
                    />
                  </div>
                ))
              ) : (
                <div className="py-12 text-center text-xs text-[#64748B]">
                  <FileText className="mx-auto h-8 w-8 text-[#94A3B8] mb-2" />
                  <p className="font-semibold text-[#081C2C]">No scanned pages attached</p>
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
                <span>Open in student interactive reader</span>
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
                  Edit paper details & scans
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
      </Dialog>

      {/* 2. COMPREHENSIVE EDIT MODAL (Academic Metadata + Scan Replacement) */}
      <Dialog
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Edit question paper & scans"
        description={editing ? `Paper ID: ${editing.id}` : ""}
        size="lg"
      >
        <div className="space-y-4 pt-2 max-h-[75vh] overflow-y-auto pr-1">
          {/* Paper Name / Subject */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#081C2C] mb-1.5">
                Subject / paper name *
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
              <label className="block text-xs font-semibold text-[#081C2C] mb-1.5">
                Paper code (optional)
              </label>
              <input
                type="text"
                value={draft.paperCode}
                onChange={(e) => setDraft((d) => ({ ...d, paperCode: e.target.value }))}
                placeholder="e.g. CA-2.2"
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm text-[#081C2C] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              />
            </div>
          </div>

          {/* Canonical Title with Auto-generate Button */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-[#081C2C] ">
                Canonical question paper title *
              </label>
              <button
                type="button"
                onClick={handleAutoGenerateTitle}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#2563EB] hover:underline cursor-pointer"
                title="Automatically generate title from course, semester, and paper name"
              >
                <Sparkles className="h-3 w-3" />
                <span>Auto-generate title</span>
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
            <Select
              label="Course programme"
              placeholder="Select course..."
              value={draft.courseId}
              options={(courses.data ?? []).map((c) => ({
                value: c.slug || c.id,
                label: c.name,
                sublabel: c.code || c.shortName || undefined,
              }))}
              onChange={(val) => setDraft((d) => ({ ...d, courseId: val }))}
              searchable
              sortMode="alpha"
            />

            <div>
              <label className="block text-xs font-semibold text-[#081C2C] mb-1.5">
                Semester term *
              </label>
              <input
                type="number"
                min={1}
                max={12}
                value={draft.semester}
                onChange={(e) => setDraft((d) => ({ ...d, semester: e.target.value }))}
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-2.5 py-2 text-xs text-[#081C2C] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              />
            </div>

            <Select
              label="Examination year"
              placeholder="Select year..."
              value={String(draft.year)}
              options={Array.from({ length: 14 }, (_, i) => String(2026 - i)).map((y) => ({
                value: y,
                label: y,
              }))}
              onChange={(val) => setDraft((d) => ({ ...d, year: val }))}
              searchable
              sortMode="year-desc"
            />

            <Select
              label="Exam type"
              placeholder="Select type..."
              value={draft.examType}
              options={(examTypes.data ?? []).map((t) => ({ value: t, label: t }))}
              onChange={(val) => setDraft((d) => ({ ...d, examType: val }))}
              searchable={false}
              sortMode="alpha"
            />
          </div>

          {/* Contributor and Notes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#081C2C] mb-1.5">
                Uploaded by (contributor name)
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
              <label className="block text-xs font-semibold text-[#081C2C] mb-1.5">
                Additional note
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
                <h4 className="text-xs font-semibold text-[#081C2C] ">
                  Scanned paper images ({editing?.pages.length || 0} Current pages)
                </h4>
                <p className="text-[11px] text-[#64748B] mt-0.5">
                  Stage one new scan per existing page. saving keeps the previous version.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setIsReplacingPages(!isReplacingPages)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all cursor-pointer ${
                  isReplacingPages
                    ? "bg-red-50 border border-red-200 text-red-700"
                    : "bg-white border border-[#D9DEE5] text-[#2563EB] hover:border-[#2563EB]"
                }`}
              >
                {isReplacingPages ? "Cancel replacement" : "⇄ Replace scans with new images"}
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
                      width={80}
                      height={112}
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute inset-x-0 bottom-0 bg-[#081C2C]/80 text-[11px] text-white text-center py-0.5">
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
                  <p className="text-xs font-semibold text-[#081C2C]">
                    Select new scanned pages to replace all existing pages
                  </p>
                  <p className="text-[11px] text-[#64748B] mt-0.5">
                    Select multiple JPG, PNG, or WebP files in page order. High-fidelity WebP conversion runs automatically.
                  </p>
                </div>

                {isProcessingReplacement && (
                  <div className="flex items-center justify-center gap-2 text-xs text-[#2563EB] py-2">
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
                              width={240}
                              height={320}
                              className="w-full h-full object-cover"
                            />
                            <div className="absolute top-1 left-1 bg-[#081C2C]/80 text-white rounded px-1.5 py-0.5 text-[11px] ">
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

                          <div className="truncate text-[11px] text-[#081C2C] " title={page.originalName}>
                            {page.originalName}
                          </div>

                          {/* Status Pill */}
                          <div className="text-[11px]">
                            {page.status === "ready" ? (
                              <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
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
              {busy ? "Saving changes..." : "Save changes"}
            </button>
          </div>
        </div>
      </Dialog>

      {/* 3. DIRECT ADMIN UPLOAD QUESTION PAPER MODAL */}
      <Dialog
        open={isUploading}
        onClose={() => setIsUploading(false)}
        title="Direct question paper upload & digitization"
        description="Digitize examination papers directly as an Administrator. Automatically approved and indexed into public archive."
        size="lg"
      >
        <form onSubmit={handleAdminSubmitUpload} className="space-y-4 pt-2 max-h-[75vh] overflow-y-auto pr-1">
          {/* Course Programme & Semester */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#081C2C] mb-1.5">
                Course programme *
              </label>
              <select
                required
                value={uploadCourse}
                onChange={(e) => setUploadCourse(e.target.value)}
                disabled={!uploadCollege}
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3 py-2 text-sm text-[#081C2C] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB] disabled:bg-gray-100 disabled:cursor-not-allowed"
              >
                <option value="">{uploadCollege ? "Select course..." : "Select college first..."}</option>
                {(modalCoursesQuery.data ?? []).map((c) => (
                  <option key={c.id} value={c.slug || c.id}>
                    {c.code || c.shortName || c.name}: {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#081C2C] mb-1.5">
                Semester term *
              </label>
              <input
                type="number"
                required
                min={1}
                max={12}
                value={uploadSemester}
                onChange={(e) => setUploadSemester(e.target.value)}
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm text-[#081C2C] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              />
            </div>
          </div>

          {/* Subject / Paper Name & Paper Code */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#081C2C] mb-1.5">
                Subject / paper name *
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
              <label className="block text-xs font-semibold text-[#081C2C] mb-1.5">
                Paper code (optional)
              </label>
              <input
                type="text"
                value={uploadPaperCode}
                onChange={(e) => setUploadPaperCode(e.target.value)}
                placeholder="e.g. CA-2.2"
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm text-[#081C2C] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              />
            </div>
          </div>

          {/* Year & Exam Type */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#081C2C] mb-1.5">
                Examination year *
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
              <label className="block text-xs font-semibold text-[#081C2C] mb-1.5">
                Examination type *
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
              <label className="block text-xs font-semibold text-[#081C2C] mb-1.5">
                Contributor / faculty attribution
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
              <label className="block text-xs font-semibold text-[#081C2C] mb-1.5">
                Additional note (optional)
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
              <label className="block text-xs font-semibold text-[#081C2C] mb-1">
                Scanned paper pages * ({uploadPages.length} Selected)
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
              <p className="text-xs font-semibold text-[#081C2C]">
                Click or drag & drop question paper scans here
              </p>
              <p className="text-[11px] text-[#64748B] mt-0.5">
                JPG, PNG, or WebP. select pages in numerical order.
              </p>
            </div>

            {isProcessingUploadPages && (
              <div className="flex items-center justify-center gap-2 text-xs text-[#2563EB] py-2">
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
                        width={240}
                        height={320}
                        className="w-full h-full object-cover"
                      />
                      <div className="absolute top-1 left-1 bg-[#081C2C]/80 text-white rounded px-1.5 py-0.5 text-[11px] ">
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

                    <div className="truncate text-[11px] text-[#081C2C] " title={page.originalName}>
                      {page.originalName}
                    </div>

                    {/* Status Pill */}
                    <div className="text-[11px]">
                      {page.status === "ready" ? (
                        <span className="inline-flex items-center gap-1 text-emerald-700 font-semibold">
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
              className="rounded-lg bg-[#081C2C] px-5 py-2 text-xs font-semibold text-white hover:bg-[#2563EB] transition-colors disabled:opacity-50 cursor-pointer shadow-sm"
            >
              {uploadBusy ? "Publishing to archive..." : "Publish to archive directly →"}
            </button>
          </div>
        </form>
      </Dialog>

      {/* 4. HARDENED DANGEROUS ACTION CONFIRMATION MODAL */}
      <DangerousActionModal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        onConfirm={confirmDelete}
        title="Delete question paper"
        description="This question paper and all its page image metadata will be permanently removed from the archive repository. This action cannot be undone."
        itemName={deleting ? deleting.title || deleting.paperName : ""}
        confirmationKeyword="DELETE"
        confirmButtonText="Delete paper permanently"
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
