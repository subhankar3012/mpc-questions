import { AnimatePresence, motion } from "framer-motion";
import { Check, CheckCircle2, Eye, Inbox, X } from "lucide-react";
import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/Button";
import { Modal } from "@/components/Modal";
import { PaperViewer } from "@/components/PaperViewer";
import { ErrorState, PaperRowSkeleton } from "@/components/States";
import { useToast } from "@/components/Toast";
import { useQuery } from "@/hooks/useQuery";
import { fileSize, paperUrl, timeAgo } from "@/lib/format";
import { resolvePageSrc } from "@/lib/paperImage";
import { getPendingUploads, reviewUpload } from "@/services/api";
import { logAdminAction } from "@/services/auditService";
import type { PendingUpload, QuestionPaper } from "@/types";
import { AdminHeading } from "./AdminLayout";

export default function PendingUploads() {
  const uploads = useQuery(getPendingUploads);
  const toast = useToast();
  const [preview, setPreview] = useState<PendingUpload | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [approved, setApproved] = useState<QuestionPaper | null>(null);

  const review = async (u: PendingUpload, status: "approved" | "rejected") => {
    setBusy(u.id + status);
    try {
      const paper = await reviewUpload(u.id, status);
      setPreview(null);
      if (status === "approved" && paper) {
        setApproved(paper);
        toast(`Approved ${u.subjectShort} ${u.year}`);
        await logAdminAction("UPLOAD_APPROVE", {
          uploadId: u.id,
          paperId: paper.id,
          subject: u.subject,
          college: u.college,
          year: u.year,
        });
      } else {
        toast(`Rejected ${u.subjectShort} ${u.year}`, "info");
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

  const previewPages = useMemo(
    () => (preview ? preview.pages.map((p) => resolvePageSrc(p, preview)) : []),
    [preview],
  );
  const list = uploads.data ?? [];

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
      <AdminHeading
        title="Pending Uploads"
        description="Review student submissions before they appear in the question bank."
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
              <button onClick={() => setApproved(null)} className="text-muted hover:text-ink" aria-label="Dismiss">
                <X className="h-4 w-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {uploads.error ? (
        <ErrorState error={uploads.error} onRetry={uploads.retry} />
      ) : uploads.loading ? (
        <PaperRowSkeleton count={5} />
      ) : list.length === 0 ? (
        <div className="rounded-md border border-line bg-white py-12 text-center text-xs text-muted">
          <Inbox className="mx-auto h-6 w-6 text-muted mb-2" aria-hidden />
          <p className="font-semibold text-ink">All caught up</p>
          <p className="text-muted mt-0.5">No uploads waiting for review.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-md border border-line bg-white shadow-2xs">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-line bg-[#fcfbf9] text-[11px] font-semibold uppercase tracking-wider text-muted">
                <tr>
                  <th scope="col" className="px-4 py-2.5">College</th>
                  <th scope="col" className="px-4 py-2.5">Paper</th>
                  <th scope="col" className="px-4 py-2.5">Exam</th>
                  <th scope="col" className="px-4 py-2.5">File</th>
                  <th scope="col" className="px-4 py-2.5">Uploaded By</th>
                  <th scope="col" className="px-4 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {list.map((u) => (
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
            <div className="flex justify-end gap-2 pt-2 border-t border-line">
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
                Approve Paper
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
