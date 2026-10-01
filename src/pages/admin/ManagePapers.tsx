import { ExternalLink, Eye, FileText, Pencil, Search, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/Button";
import { Modal } from "@/components/Modal";
import { ErrorState, PaperRowSkeleton } from "@/components/States";
import { useToast } from "@/components/Toast";
import { useQuery } from "@/hooks/useQuery";
import { deletePaper, getCourses, getExamTypes, getQuestions, updatePaper } from "@/services/api";
import { formatQuestionPaperTitle } from "@/lib/format";
import type { QuestionPaper } from "@/types";
import { AdminHeading } from "./AdminLayout";

const PAGE = 25;

export default function ManagePapers() {
  const toast = useToast();
  const [q, setQ] = useState("");
  const [course, setCourse] = useState("");
  const [limit, setLimit] = useState(PAGE);

  const papers = useQuery(() => getQuestions({ course: course || undefined }), [course]);
  const courses = useQuery(getCourses);
  const examTypes = useQuery(getExamTypes);

  const [editing, setEditing] = useState<QuestionPaper | null>(null);
  const [draft, setDraft] = useState({
    title: "",
    paperCode: "",
    semester: "1",
    year: "",
    examType: "",
    uploadedByName: "",
    courseId: "",
    note: "",
  });
  const [deleting, setDeleting] = useState<QuestionPaper | null>(null);
  const [busy, setBusy] = useState(false);

  const filtered = useMemo(() => {
    const t = q.toLowerCase().trim();
    return (papers.data ?? []).filter(
      (p) =>
        !t ||
        `${p.title} ${p.paperName} ${p.paperCode || ""} ${p.shortTag || ""} ${p.course} ${p.year} ${p.examType} ${p.uploadedByName || ""}`.toLowerCase().includes(t),
    );
  }, [papers.data, q]);

  const openEdit = (p: QuestionPaper) => {
    setEditing(p);
    setDraft({
      title: p.title || formatQuestionPaperTitle(p.course, p.semester || 1, p.paperName),
      paperCode: p.paperCode || "",
      semester: String(p.semester || 1),
      year: String(p.year),
      examType: p.examType,
      uploadedByName: p.uploadedByName || "Student Contributor",
      courseId: p.courseId,
      note: p.note || "",
    });
  };

  const saveEdit = async () => {
    if (!editing) return;
    setBusy(true);
    try {
      await updatePaper(editing.id, {
        title: draft.title.trim(),
        paperCode: draft.paperCode.trim() || null,
        semester: Number(draft.semester) || 1,
        year: Number(draft.year),
        examType: draft.examType,
        uploadedByName: draft.uploadedByName.trim() || "Student Contributor",
        courseId: draft.courseId || undefined,
        note: draft.note.trim() || undefined,
      });
      papers.retry();
      toast("Paper updated successfully", "success");
      setEditing(null);
    } catch {
      toast("Failed to update paper", "error");
    } finally {
      setBusy(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleting) return;
    setBusy(true);
    try {
      await deletePaper(deleting.id);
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
    <div>
      <AdminHeading
        title="Question Papers"
        description={papers.data ? `${papers.data.length} question papers archived in repository` : "Loading…"}
      />

      <div className="mb-5 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#667085]" aria-hidden />
          <input
            id="admin-search"
            value={q}
            onChange={(e) => {
              setQ(e.target.value);
              setLimit(PAGE);
            }}
            placeholder="Search papers by subject, title, code, year, or contributor..."
            className="w-full rounded-xl border border-[#D9DEE5] bg-white pl-9 pr-4 py-2 text-xs text-[#081C2C] placeholder:text-[#667085] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
          />
        </div>

        <select
          value={course}
          onChange={(e) => {
            setCourse(e.target.value);
            setLimit(PAGE);
          }}
          className="rounded-xl border border-[#D9DEE5] bg-white px-3 py-2 text-xs text-[#081C2C] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
        >
          <option value="">All Courses ({papers.data?.length ?? 0})</option>
          {(courses.data ?? []).map((c) => (
            <option key={c.id} value={c.slug || c.id}>
              {c.code || c.name} — {c.name}
            </option>
          ))}
        </select>
      </div>

      {papers.loading ? (
        <PaperRowSkeleton count={5} />
      ) : papers.error ? (
        <ErrorState error={papers.error} onRetry={papers.retry} />
      ) : filtered.length === 0 ? (
        <div className="rounded-xl border border-[#D9DEE5] bg-white p-8 text-center">
          <FileText className="mx-auto h-8 w-8 text-[#667085]" />
          <h3 className="mt-2 text-sm font-bold text-[#081C2C]">No question papers found</h3>
          <p className="mt-1 text-xs text-[#667085]">
            {q ? "No archived question papers match your search filter." : "No question papers uploaded yet."}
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
                          <span className="font-bold text-[#081C2C]">{p.paperName}</span>
                          {p.paperCode && (
                            <span className="font-mono text-[11px] font-semibold text-[#081C2C] bg-[#F1F3F5] border border-[#D9DEE5] px-1.5 py-0.5 rounded">
                              {p.paperCode}
                            </span>
                          )}
                        </div>
                        <p className="font-mono text-[10px] text-[#667085] truncate max-w-xs">{p.title}</p>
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
                      <td className="px-4 py-3 font-mono text-[#667085]">{p.pages.length}</td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="flex items-center justify-end gap-1">
                          <Link
                            to={`/questions/${p.id}`}
                            target="_blank"
                            className="grid h-7 w-7 place-items-center rounded text-[#667085] hover:bg-[#F1F3F5] hover:text-[#081C2C] transition-colors"
                            title="View live question paper"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </Link>
                          <button
                            type="button"
                            onClick={() => openEdit(p)}
                            className="grid h-7 w-7 place-items-center rounded text-[#667085] hover:bg-[#F1F3F5] hover:text-[#081C2C] transition-colors cursor-pointer"
                            title="Edit metadata"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleting(p)}
                            className="grid h-7 w-7 place-items-center rounded text-[#667085] hover:bg-red-50 hover:text-red-700 transition-colors cursor-pointer"
                            title="Delete paper"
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

      {/* Edit Modal */}
      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Edit Question Paper Details"
        description={editing ? `Paper ID: ${editing.id}` : ""}
        size="lg"
      >
        <div className="space-y-4 pt-2">
          <div>
            <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
              Canonical Question Paper Title *
            </label>
            <input
              type="text"
              value={draft.title}
              onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
              placeholder="e.g. MCA — Operating Systems — 2025 — Regular"
              className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm text-[#081C2C] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Paper Code (Optional)
              </label>
              <input
                type="text"
                value={draft.paperCode}
                onChange={(e) => setDraft((d) => ({ ...d, paperCode: e.target.value }))}
                placeholder="e.g. CA-1.5"
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm font-mono text-[#081C2C] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              />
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
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-2 text-sm font-mono text-[#081C2C] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Course Programme
              </label>
              <select
                value={draft.courseId}
                onChange={(e) => setDraft((d) => ({ ...d, courseId: e.target.value }))}
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3 py-2 text-sm text-[#081C2C] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              >
                {(courses.data ?? []).map((c) => (
                  <option key={c.id} value={c.slug || c.id}>
                    {c.code || c.name} — {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Examination Year
              </label>
              <select
                value={draft.year}
                onChange={(e) => setDraft((d) => ({ ...d, year: e.target.value }))}
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3 py-2 text-sm text-[#081C2C] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              >
                {Array.from({ length: 12 }, (_, i) => String(2026 - i)).map((y) => (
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
                className="w-full rounded-lg border border-[#D9DEE5] bg-white px-3 py-2 text-sm text-[#081C2C] focus:border-[#2563EB] focus:outline-none focus:ring-1 focus:ring-[#2563EB]"
              >
                {(examTypes.data ?? []).map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-bold text-[#081C2C] uppercase tracking-wider mb-1.5">
                Uploaded By (Contributor Name)
              </label>
              <input
                type="text"
                value={draft.uploadedByName}
                onChange={(e) => setDraft((d) => ({ ...d, uploadedByName: e.target.value }))}
                placeholder="e.g. Rahul Kumar"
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
              disabled={busy}
              className="rounded-lg bg-[#2563EB] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] transition-colors disabled:opacity-50 cursor-pointer shadow-2xs"
            >
              {busy ? "Saving..." : "Save Changes"}
            </button>
          </div>
        </div>
      </Modal>

      {/* Delete Modal */}
      <Modal
        open={Boolean(deleting)}
        onClose={() => setDeleting(null)}
        title="Delete Question Paper"
        description={deleting ? `Delete ${deleting.title || deleting.paperName}?` : ""}
        size="sm"
      >
        <p className="text-xs text-[#4B5563] leading-relaxed mb-4">
          This question paper and all its page image metadata will be permanently removed from the archive repository.
        </p>
        <div className="flex justify-end gap-2.5 pt-3 border-t border-[#D9DEE5]">
          <button
            type="button"
            onClick={() => setDeleting(null)}
            className="rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#081C2C] hover:bg-[#F1F3F5] transition-colors cursor-pointer"
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={confirmDelete}
            disabled={busy}
            className="rounded-lg bg-red-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-red-700 transition-colors disabled:opacity-50 cursor-pointer shadow-2xs"
          >
            {busy ? "Deleting..." : "Delete Paper"}
          </button>
        </div>
      </Modal>
    </div>
  );
}
