import { Check, Eye, FileText, X } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/Button";
import { Modal } from "@/components/Modal";
import { ErrorState, Skeleton } from "@/components/States";
import { useToast } from "@/components/Toast";
import { useQuery } from "@/hooks/useQuery";
import { resolvePageSrc } from "@/lib/paperImage";
import { getAdminStats, getPendingUploads, reviewUpload } from "@/services/api";
import type { PendingUpload } from "@/types";
import { AdminHeading } from "./AdminLayout";

export default function Dashboard() {
  const toast = useToast();
  const statsQuery = useQuery(getAdminStats);
  const pendingQuery = useQuery(getPendingUploads);
  const [previewItem, setPreviewItem] = useState<PendingUpload | null>(null);
  const [actingId, setActingId] = useState<string | null>(null);

  const stats = statsQuery.data;
  const pendingList = pendingQuery.data ?? [];

  const handleReview = async (id: string, action: "approved" | "rejected") => {
    setActingId(id);
    try {
      await reviewUpload(id, action);
      toast(action === "approved" ? "Upload approved and published" : "Upload rejected", action === "approved" ? "info" : "error");
      pendingQuery.retry();
      statsQuery.retry();
      if (previewItem?.id === id) setPreviewItem(null);
    } catch {
      toast("Action failed. Please try again.", "error");
    } finally {
      setActingId(null);
    }
  };

  /* Exact Dashboard stats specified in Section 22:
     Question Papers       342
     Pending Uploads         8
     Colleges                3
     Subjects               46
  */
  const statCards = [
    { label: "Question Papers", value: stats?.totalPapers, to: "/admin/questions" },
    { label: "Pending Uploads", value: stats?.pendingUploads, to: "/admin/uploads", highlight: true },
    { label: "Colleges", value: stats?.colleges, to: "/admin/categories?tab=Colleges" },
    { label: "Subjects", value: stats?.subjects, to: "/admin/categories?tab=Subjects" },
  ];

  if (statsQuery.error) return <ErrorState error={statsQuery.error} onRetry={statsQuery.retry} />;

  return (
    <div>
      <AdminHeading
        title="Admin Dashboard"
        description="Overview of repository status and moderation queue."
      />

      {/* 4 Dashboard Stat Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 mb-8">
        {statCards.map((card) => (
          <Link
            key={card.label}
            to={card.to}
            className="rounded-md border border-line bg-white p-4 shadow-2xs hover:border-line-strong transition-colors"
          >
            <p className="text-xs font-medium text-muted">{card.label}</p>
            {card.value === undefined ? (
              <Skeleton className="mt-2 h-7 w-14" />
            ) : (
              <p className="mt-1 text-2xl font-bold tracking-tight text-ink tabular-nums">
                {card.value}
              </p>
            )}
          </Link>
        ))}
      </div>

      {/* Pending Uploads Section matching prompt 22:
          Pending uploads
          DBMS
          MPC · BCA · Semester 4
          2024 · End Semester
          [Preview] [Approve] [Reject]
      */}
      <section className="rounded-md border border-line bg-white shadow-xs">
        <div className="border-b border-line px-5 py-3.5 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold tracking-tight text-ink">Pending uploads</h2>
            <p className="text-xs text-muted">Uploaded by students, awaiting review.</p>
          </div>
          <Link to="/admin/uploads" className="text-xs font-semibold text-brand hover:underline">
            View all ({pendingList.length})
          </Link>
        </div>

        {pendingQuery.loading ? (
          <div className="divide-y divide-line p-4 space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="py-2">
                <Skeleton className="h-4 w-1/3 mb-1" />
                <Skeleton className="h-3 w-1/4" />
              </div>
            ))}
          </div>
        ) : pendingList.length === 0 ? (
          <div className="p-8 text-center text-xs text-muted">
            No pending uploads. Moderation queue is clear.
          </div>
        ) : (
          <ul className="divide-y divide-line">
            {pendingList.slice(0, 5).map((u) => (
              <li key={u.id} className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-ink truncate">
                    {u.subjectShort || u.subject}
                  </h3>
                  <p className="mt-0.5 text-xs text-ink-soft">
                    {u.college || "MPC"} · {u.course} · Semester {u.semester}
                  </p>
                  <p className="text-xs text-muted">
                    {u.year} · {u.examType}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => setPreviewItem(u)}
                    icon={<Eye className="h-3 w-3" />}
                  >
                    Preview
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="text-success border-success/30 hover:bg-success-soft"
                    onClick={() => handleReview(u.id, "approved")}
                    loading={actingId === u.id}
                    icon={<Check className="h-3 w-3" />}
                  >
                    Approve
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    className="text-danger border-danger/30 hover:bg-danger-soft"
                    onClick={() => handleReview(u.id, "rejected")}
                    loading={actingId === u.id}
                    icon={<X className="h-3 w-3" />}
                  >
                    Reject
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Paper Preview Modal */}
      {previewItem && (
        <Modal
          open={Boolean(previewItem)}
          onClose={() => setPreviewItem(null)}
          title={`${previewItem.subjectShort || previewItem.subject} (${previewItem.year})`}
          description={`${previewItem.college} · ${previewItem.course} · Sem ${previewItem.semester} · ${previewItem.examType}`}
        >
          <div className="space-y-4">
            <div className="rounded border border-line bg-[#f8f7f4] p-3 text-xs flex justify-between items-center">
              <div>
                <span className="font-semibold text-ink">{previewItem.fileName}</span>
                <span className="text-muted ml-2">({Math.round(previewItem.fileSize / 1024)} KB)</span>
              </div>
              <span className="text-muted">By {previewItem.uploadedBy}</span>
            </div>

            <div className="max-h-80 overflow-y-auto rounded border border-line p-2 bg-[#f4f2ec] flex justify-center">
              <img
                src={resolvePageSrc(previewItem.pages[0], {
                  college: previewItem.college,
                  subject: previewItem.subject,
                  subjectShort: previewItem.subjectShort,
                  course: previewItem.course,
                  semester: previewItem.semester,
                  year: previewItem.year,
                  examType: previewItem.examType,
                })}
                alt={previewItem.subject}
                className="max-w-full rounded shadow-xs bg-white"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2 border-t border-line">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => handleReview(previewItem.id, "rejected")}
                loading={actingId === previewItem.id}
              >
                Reject
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={() => handleReview(previewItem.id, "approved")}
                loading={actingId === previewItem.id}
              >
                Approve Paper
              </Button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}
