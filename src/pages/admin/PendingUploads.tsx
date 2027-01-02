import { useSearchParams } from "react-router-dom";
import { isUuid } from "@/lib/uuid";
import { AnimatePresence, motion } from "framer-motion";
import { Check, CheckCheck, CheckCircle2, Eye, Inbox, Pencil, RotateCw, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/Button";
import { Modal } from "@/components/Modal";
import { PaperViewer } from "@/components/PaperViewer";
import { ErrorState, PaperRowSkeleton } from "@/components/States";
import { useToast } from "@/components/Toast";
import { useQuery } from "@/hooks/useQuery";
import { fileSize, paperUrl, timeAgo } from "@/lib/format";
import { resolvePageSrc } from "@/lib/paperImage";
import {
  approveAllPendingUploads,
  getCourses,
  getExamTypes,
  getPendingUploads,
  reviewUpload,
  updatePaper,
} from "@/services/api";
import { logAdminAction } from "@/services/auditService";
import type { PendingUpload, QuestionPaper } from "@/types";
import { cn } from "@/utils/cn";
import { AdminHeading } from "./AdminLayout";

export default function PendingUploads() {
  const [params, setParams] = useSearchParams();
  const requested = params.get("focus");
  const focus = isUuid(requested) ? requested : undefined;
  const uploads = useQuery(() => getPendingUploads(focus), [focus]);
  const coursesQuery = useQuery(getCourses);
  const examTypesQuery = useQuery(getExamTypes);
  const toast = useToast();

  const [selectedCollege, setSelectedCollege] = useState("");
  const [preview, setPreview] = useState<PendingUpload | null>(null);
  const [editing, setEditing] = useState<PendingUpload | null>(null);
  const [editForm, setEditForm] = useState({
    title: "",
    subject: "",
    courseId: "",
    semester: 1,
    year: 2024,
    examType: "Regular",
    paperCode: "",
    note: "",
  });

  const [busy, setBusy] = useState<string | null>(null);
  const [approved, setApproved] = useState<QuestionPaper | null>(null);
  const [approveAllBusy, setApproveAllBusy] = useState(false);
  const [showConfirmApproveAll, setShowConfirmApproveAll] = useState(false);
  const [editBusy, setEditBusy] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);

  // Re-fetch on global admin refresh event
  useEffect(() => {
    const handleGlobalRefresh = () => {
      uploads.retry();
    };
    window.addEventListener("mpc:admin-refresh", handleGlobalRefresh);
    return () => window.removeEventListener("mpc:admin-refresh", handleGlobalRefresh);
  }, [uploads]);

  const list = uploads.data ?? [];
  const filteredList = useMemo(() => {
    if (!selectedCollege) return list;
    return list.filter((u) => u.collegeId === selectedCollege);
  }, [list, selectedCollege]);
  const courses = coursesQuery.data ?? [];
  const examTypes = examTypesQuery.data ?? ["Regular", "Back", "Mid Semester", "Improvement"];

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await uploads.retry();
      toast("Pending uploads refreshed", "info");
    } finally {
      setTimeout(() => setIsRefreshing(false), 500);
    }
  };

  const review = async (u: PendingUpload, status: "approved" | "rejected") => {
    setBusy(u.id + status);
    try {
      const paper = await reviewUpload(u.id, status);
      setPreview(null);
      if (status === "approved" && paper) {
        setApproved(paper);
        toast(`Approved ${u.subjectShort || u.subject} ${u.year}`);
        await logAdminAction("UPLOAD_APPROVE", {
          uploadId: u.id,
          paperId: paper.id,
          subject: u.subject,
          college: u.college,
          year: u.year,
        });
      } else {
        toast(`Rejected ${u.subjectShort || u.subject} ${u.year}`, "info");
        await logAdminAction("UPLOAD_REJECT", {
          uploadId: u.id,
          subject: u.subject,
          college: u.college,
          year: u.year,
        });
      }
      uploads.retry();
    } catch {
      toast("Action failed. Please try again.", "error");
    } finally {
      setBusy(null);
    }
  };

  const handleApproveAll = async () => {
    if (list.length === 0) return;
    setApproveAllBusy(true);
    try {
      const ids = list.map((u) => u.id);
      const count = await approveAllPendingUploads(ids);
      setShowConfirmApproveAll(false);
      toast(`Approved all ${count} pending question papers`, "success");
      await logAdminAction("UPLOAD_APPROVE_ALL", { count, ids });
      uploads.retry();
    } catch {
      toast("Failed to approve all uploads. Please try again.", "error");
    } finally {
      setApproveAllBusy(false);
    }
  };

  const openEdit = (u: PendingUpload) => {
    setEditing(u);
    setEditForm({
      title: u.fileName.replace(/\.pdf$/i, "") || `${u.subjectShort || u.subject} ${u.year}`,
      subject: u.subject || "",
      courseId: u.courseId || "",
      semester: u.semester || 1,
      year: u.year || 2024,
      examType: u.examType || "Regular",
      paperCode: "",
      note: "",
    });
  };

  const handleSaveEdit = async (autoApproveAfterSave: boolean) => {
    if (!editing) return;
    setEditBusy(true);
    try {
      await updatePaper(editing.id, {
        title: editForm.title.trim(),
        paperName: editForm.subject.trim(),
        courseId: editForm.courseId,
        semester: Number(editForm.semester),
        year: Number(editForm.year),
        examType: editForm.examType,
        paperCode: editForm.paperCode.trim() || null,
        note: editForm.note.trim() || undefined,
      });

      if (autoApproveAfterSave) {
        const approvedPaper = await reviewUpload(editing.id, "approved");
        if (approvedPaper) {
          setApproved(approvedPaper);
        }
        toast(`Updated and approved ${editForm.subject}`);
        await logAdminAction("UPLOAD_EDIT_AND_APPROVE", {
          uploadId: editing.id,
          subject: editForm.subject,
          year: editForm.year,
        });
      } else {
        toast(`Updated ${editForm.subject} details`);
        await logAdminAction("UPLOAD_EDIT", {
          uploadId: editing.id,
          subject: editForm.subject,
          year: editForm.year,
        });
      }

      setEditing(null);
      uploads.retry();
    } catch {
      toast("Failed to update paper details. Please try again.", "error");
    } finally {
      setEditBusy(false);
    }
  };

  const previewPages = useMemo(
    () => (preview ? preview.pages.map((p) => resolvePageSrc(p, preview)) : []),
    [preview],
  );

  const Actions = ({ u }: { u: PendingUpload }) => (
    <div className="flex items-center gap-1.5">
      <Button
        size="sm"
        variant="secondary"
        onClick={() => setPreview(u)}
        icon={<Eye className="h-3 w-3" />}
      >
        Preview
      </Button>
      <Button
        size="sm"
        variant="secondary"
        onClick={() => openEdit(u)}
        icon={<Pencil className="h-3 w-3 text-brand" />}
      >
        Edit
      </Button>
      <Button
        size="sm"
        variant="secondary"
        className="text-success border-success/30 hover:bg-success-soft"
        loading={busy === u.id + "approved"}
        onClick={() => review(u, "approved")}
        icon={<Check className="h-3 w-3" />}
      >
        Approve
      </Button>
      <Button
        size="sm"
        variant="secondary"
        className="text-danger border-danger/30 hover:bg-danger-soft"
        loading={busy === u.id + "rejected"}
        onClick={() => review(u, "rejected")}
        icon={<X className="h-3 w-3" />}
      >
        Reject
      </Button>
    </div>
  );

  return (
    <div>
      {focus && <button className="min-h-11 text-sm font-semibold text-blue-700" onClick={() => {
        const next = new URLSearchParams(params);
        next.delete("focus");
        setParams(next);
      }}>Show all uploads</button>}
      <AdminHeading
        title="Pending uploads"
        description="Review, edit, and approve student submissions before they appear in the question bank."
        action={
          <div className="flex items-center gap-2">
            <Button
              variant="secondary"
              size="sm"
              onClick={handleRefresh}
              loading={isRefreshing}
              icon={<RotateCw className={cn("h-3.5 w-3.5", isRefreshing && "animate-spin text-[#2563EB]")} />}
            >
              Refresh
            </Button>
            {!focus && list.length > 0 && (
              <Button
                variant="primary"
                size="sm"
                onClick={() => setShowConfirmApproveAll(true)}
                loading={approveAllBusy}
                icon={<CheckCheck className="h-3.5 w-3.5" />}
              >
                Approve all ({list.length})
              </Button>
            )}
          </div>
        }
      />

      <AnimatePresence>
        {approved && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="mb-4 flex flex-col gap-2 rounded-md border border-success/30 bg-success-soft p-3.5 sm:flex-row sm:items-center text-xs"
          >
            <CheckCircle2 className="h-4 w-4 shrink-0 text-success" aria-hidden />
            <p className="flex-1 text-ink">
              <strong>{approved.subject}</strong> ({approved.college} · {approved.course} • Sem {approved.semester}, {approved.year}) is now live.
            </p>
            <div className="flex gap-2.5 font-semibold">
              <Link to={paperUrl(approved)} className="text-brand hover:underline">
                View paper
              </Link>
              <button onClick={() => setApproved(null)} className="text-muted hover:text-ink cursor-pointer" aria-label="Dismiss">
                <X className="h-4 w-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Submission Count */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="text-xs font-medium text-[#667085]">
          MPC Autonomous College, Baripada — pending queue
        </div>
        <div className="text-xs text-[#667085]">
          Showing {filteredList.length} of {list.length} pending submissions
        </div>
      </div>

      {uploads.error ? (
        <ErrorState error={uploads.error} onRetry={uploads.retry} />
      ) : uploads.loading ? (
        <PaperRowSkeleton count={5} />
      ) : filteredList.length === 0 ? (
        <div className="rounded-md border border-line bg-white py-12 text-center text-xs text-muted">
          <Inbox className="mx-auto h-6 w-6 text-muted mb-2" aria-hidden />
          <p className="font-semibold text-ink">All caught up</p>
          <p className="text-muted mt-0.5">
            {selectedCollege
              ? "No pending submissions for the selected college."
              : "No uploads waiting for review."}
          </p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-md border border-line bg-white shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-line bg-[#fcfbf9] text-[11px] font-semibold text-muted">
                <tr>
                  <th scope="col" className="px-4 py-2.5">College</th>
                  <th scope="col" className="px-4 py-2.5">Paper</th>
                  <th scope="col" className="px-4 py-2.5">Exam</th>
                  <th scope="col" className="px-4 py-2.5">File</th>
                  <th scope="col" className="px-4 py-2.5">Uploaded by</th>
                  <th scope="col" className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {filteredList.map((u) => (
                  <tr key={u.id} className="hover:bg-[#faf9f6]">
                    <td className="px-4 py-3 font-semibold text-ink">{u.college || "MPC"}</td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-ink">{u.subjectShort || u.subject}</p>
                      <p className="text-xs text-muted">
                        {u.course} · Sem {u.semester} · {u.year}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-ink-soft">{u.examType}</td>
                    <td className="max-w-[160px] px-4 py-3">
                      <p className="truncate font-medium text-ink">{u.fileName}</p>
                      <p className="text-[11px] text-muted">{fileSize(u.fileSize)}</p>
                    </td>
                    <td className="px-4 py-3 text-ink-soft">
                      <p>{u.uploadedBy}</p>
                      <p className="text-[11px] text-muted">{timeAgo(u.submittedAt)}</p>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex justify-end">
                        <Actions u={u} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Preview */}
      <Modal
        open={Boolean(preview)}
        onClose={() => setPreview(null)}
        title={preview ? `${preview.subjectShort || preview.subject}` : ""}
        description={preview ? `${preview.college} · ${preview.course} · Sem ${preview.semester} · ${preview.year} · ${preview.examType}` : ""}
      >
        {preview && (
          <div className="space-y-4">
            <PaperViewer pages={previewPages} title={preview.subject} compact />
            <div className="flex items-center justify-between gap-2 pt-2 border-t border-line">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  const target = preview;
                  setPreview(null);
                  openEdit(target);
                }}
                icon={<Pencil className="h-3.5 w-3.5" />}
              >
                Edit details
              </Button>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  className="text-danger"
                  loading={busy === preview.id + "rejected"}
                  onClick={() => review(preview, "rejected")}
                  icon={<X className="h-3.5 w-3.5" />}
                >
                  Reject
                </Button>
                <Button
                  variant="primary"
                  size="sm"
                  loading={busy === preview.id + "approved"}
                  onClick={() => review(preview, "approved")}
                  icon={<Check className="h-3.5 w-3.5" />}
                >
                  Approve paper
                </Button>
              </div>
            </div>
          </div>
        )}
      </Modal>

      {/* Edit Pending Upload Modal */}
      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        title="Edit upload details"
        description="Correct any inaccuracies in course, semester, or paper title before approving."
      >
        {editing && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSaveEdit(false);
            }}
            className="space-y-4 text-xs"
          >
            <div>
              <label className="block font-semibold text-ink mb-1">
                Question paper title
              </label>
              <input
                type="text"
                value={editForm.title}
                onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                className="w-full rounded-md border border-line bg-white px-3 py-2 text-ink shadow-2xs focus:border-brand focus:outline-none"
                placeholder="e.g. CORE-1: Non-Chordates I"
                required
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-ink mb-1">
                  Subject / paper name
                </label>
                <input
                  type="text"
                  value={editForm.subject}
                  onChange={(e) => setEditForm({ ...editForm, subject: e.target.value })}
                  className="w-full rounded-md border border-line bg-white px-3 py-2 text-ink shadow-2xs focus:border-brand focus:outline-none"
                  placeholder="e.g. Zoology"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold text-ink mb-1">
                  Paper code (optional)
                </label>
                <input
                  type="text"
                  value={editForm.paperCode}
                  onChange={(e) => setEditForm({ ...editForm, paperCode: e.target.value })}
                  className="w-full rounded-md border border-line bg-white px-3 py-2 text-ink shadow-2xs focus:border-brand focus:outline-none"
                  placeholder="e.g. ZOOL-C101"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-ink mb-1">
                  Course programme
                </label>
                <select
                  value={editForm.courseId}
                  onChange={(e) => setEditForm({ ...editForm, courseId: e.target.value })}
                  className="w-full rounded-md border border-line bg-white px-3 py-2 text-ink shadow-2xs focus:border-brand focus:outline-none"
                  required
                >
                  <option value="">Select course...</option>
                  {courses.map((c) => (
                    <option key={c.id} value={c.slug || c.id}>
                      {c.name} ({c.code || c.shortName || c.slug})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-semibold text-ink mb-1">
                  Semester
                </label>
                <select
                  value={editForm.semester}
                  onChange={(e) => setEditForm({ ...editForm, semester: Number(e.target.value) })}
                  className="w-full rounded-md border border-line bg-white px-3 py-2 text-ink shadow-2xs focus:border-brand focus:outline-none"
                  required
                >
                  {[1, 2, 3, 4, 5, 6, 7, 8].map((s) => (
                    <option key={s} value={s}>
                      Semester {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-ink mb-1">
                  Examination year
                </label>
                <input
                  type="number"
                  min={2000}
                  max={2030}
                  value={editForm.year}
                  onChange={(e) => setEditForm({ ...editForm, year: Number(e.target.value) })}
                  className="w-full rounded-md border border-line bg-white px-3 py-2 text-ink shadow-2xs focus:border-brand focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block font-semibold text-ink mb-1">
                  Exam type
                </label>
                <select
                  value={editForm.examType}
                  onChange={(e) => setEditForm({ ...editForm, examType: e.target.value })}
                  className="w-full rounded-md border border-line bg-white px-3 py-2 text-ink shadow-2xs focus:border-brand focus:outline-none"
                  required
                >
                  {examTypes.map((et) => (
                    <option key={et} value={et}>
                      {et}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-ink mb-1">
                Moderator note (optional)
              </label>
              <textarea
                value={editForm.note}
                onChange={(e) => setEditForm({ ...editForm, note: e.target.value })}
                rows={2}
                className="w-full rounded-md border border-line bg-white px-3 py-2 text-ink shadow-2xs focus:border-brand focus:outline-none resize-none"
                placeholder="Optional internal note or correction remarks..."
              />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2 pt-3 border-t border-line">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setEditing(null)}
                disabled={editBusy}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                loading={editBusy}
                onClick={() => handleSaveEdit(false)}
              >
                Save changes
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                loading={editBusy}
                onClick={() => handleSaveEdit(true)}
                icon={<Check className="h-3.5 w-3.5" />}
              >
                Save and approve
              </Button>
            </div>
          </form>
        )}
      </Modal>

      {/* Confirmation Modal for Approve All */}
      <Modal
        open={showConfirmApproveAll}
        onClose={() => setShowConfirmApproveAll(false)}
        title="Approve all pending uploads"
        description="Are you sure you want to approve and publish all pending student question papers?"
      >
        <div className="space-y-4 text-xs">
          <p className="text-ink leading-relaxed">
            This will immediately approve and publish <strong>{list.length} question paper{list.length > 1 ? "s" : ""}</strong> into the live public question bank.
          </p>
          <div className="rounded-md border border-amber-200 bg-amber-50 p-3 text-amber-900 leading-relaxed">
            Please make sure you have reviewed these papers for basic clarity and subject alignment before approving in bulk.
          </div>
          <div className="flex justify-end gap-2 pt-2 border-t border-line">
            <Button
              variant="secondary"
              size="sm"
              onClick={() => setShowConfirmApproveAll(false)}
              disabled={approveAllBusy}
            >
              Cancel
            </Button>
            <Button
              variant="primary"
              size="sm"
              loading={approveAllBusy}
              onClick={handleApproveAll}
              icon={<CheckCheck className="h-3.5 w-3.5" />}
            >
              Confirm and approve all ({list.length})
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
