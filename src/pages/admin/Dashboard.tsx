import {
  Award,
  BookOpen,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  FileStack,
  FileText,
  GitBranch,
  Inbox,
  Layers,
  X,
} from "lucide-react";
import { useState } from "react";
import { Link } from "react-router-dom";
import { Modal } from "@/components/Modal";
import { ErrorState, Skeleton } from "@/components/States";
import { useToast } from "@/components/Toast";
import { routes } from "@/config/routes";
import { useQuery } from "@/hooks/useQuery";
import { resolvePageSrc } from "@/lib/paperImage";
import {
  getAdminColleges,
  getAdminCourses,
  getAdminCourseTypes,
  getAdminExamTypes,
  getAdminPapersOverview,
  getAdminSemesters,
  getAdminStats,
  getAdminSubjectTypes,
  getPendingUploads,
  reviewUpload,
} from "@/services/api";
import type { PendingUpload } from "@/types";
import { AdminHeading } from "./AdminLayout";

export default function Dashboard() {
  const toast = useToast();
  const statsQuery = useQuery(getAdminStats);
  const pendingQuery = useQuery(getPendingUploads);
  const collegesQuery = useQuery(getAdminColleges);
  const categoriesQuery = useQuery(getAdminCourseTypes);
  const streamsQuery = useQuery(getAdminSubjectTypes);
  const coursesQuery = useQuery(getAdminCourses);
  const semestersQuery = useQuery(getAdminSemesters);
  const papersQuery = useQuery(getAdminPapersOverview);
  const examTypesQuery = useQuery(getAdminExamTypes);

  const [previewItem, setPreviewItem] = useState<PendingUpload | null>(null);
  const [actingId, setActingId] = useState<string | null>(null);

  const stats = statsQuery.data;
  const pendingList = pendingQuery.data ?? [];

  const handleReview = async (id: string, action: "approved" | "rejected") => {
    setActingId(id);
    try {
      await reviewUpload(id, action);
      toast(
        action === "approved" ? "Upload approved and published" : "Upload rejected",
        action === "approved" ? "info" : "error"
      );
      pendingQuery.retry();
      statsQuery.retry();
      if (previewItem?.id === id) setPreviewItem(null);
    } catch {
      toast("Action failed. Please try again.", "error");
    } finally {
      setActingId(null);
    }
  };

  const statCards = [
    {
      label: "Question Papers",
      value: stats?.totalPapers,
      icon: FileStack,
      to: routes.admin.questions(),
      color: "text-blue-600 bg-blue-50 border-blue-200",
    },
    {
      label: "Pending Uploads",
      value: pendingList.length,
      icon: Inbox,
      to: routes.admin.uploads(),
      color: "text-amber-600 bg-amber-50 border-amber-200",
    },
    {
      label: "Courses",
      value: coursesQuery.data?.length ?? stats?.courses,
      icon: BookOpen,
      to: routes.admin.courses(),
      color: "text-emerald-600 bg-emerald-50 border-emerald-200",
    },
    {
      label: "Papers / Subjects",
      value: papersQuery.data?.length ?? stats?.subjects,
      icon: FileText,
      to: routes.admin.papers(),
      color: "text-purple-600 bg-purple-50 border-purple-200",
    },
    {
      label: "Semesters",
      value: semestersQuery.data?.length,
      icon: Calendar,
      to: routes.admin.semesters(),
      color: "text-indigo-600 bg-indigo-50 border-indigo-200",
    },
    {
      label: "Categories",
      value: categoriesQuery.data?.length,
      icon: Layers,
      to: routes.admin.categories(),
      color: "text-cyan-600 bg-cyan-50 border-cyan-200",
    },
    {
      label: "Streams",
      value: streamsQuery.data?.length,
      icon: GitBranch,
      to: routes.admin.streams(),
      color: "text-teal-600 bg-teal-50 border-teal-200",
    },
    {
      label: "Colleges",
      value: collegesQuery.data?.length,
      icon: Building2,
      to: routes.admin.colleges(),
      color: "text-rose-600 bg-rose-50 border-rose-200",
    },
  ];

  if (statsQuery.error) return <ErrorState error={statsQuery.error} onRetry={statsQuery.retry} />;

  return (
    <div>
      <AdminHeading
        title="Admin Dashboard"
        description="Overview of repository status, academic catalogue, and moderation queue."
      />

      {/* Primary Repository Stats */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3.5 mb-8">
        {statCards.map((card) => (
          <Link
            key={card.label}
            to={card.to}
            className="rounded-xl border border-[#D9DEE5] bg-white p-4 shadow-xs hover:border-[#2563EB]/60 hover:shadow-subtle transition-all duration-150 group"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-[#667085]">{card.label}</span>
              <div className={`grid h-7 w-7 place-items-center rounded-lg border ${card.color}`}>
                <card.icon className="h-4 w-4" />
              </div>
            </div>
            {card.value === undefined ? (
              <Skeleton className="mt-3 h-8 w-16" />
            ) : (
              <p className="mt-2 text-2xl font-extrabold tracking-tight text-[#081C2C] tabular-nums group-hover:text-[#2563EB] transition-colors">
                {card.value}
              </p>
            )}
          </Link>
        ))}
      </div>

      {/* Moderation Queue Section */}
      <section className="rounded-xl border border-[#D9DEE5] bg-white shadow-xs mb-8">
        <div className="border-b border-[#D9DEE5] px-5 py-4 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-bold text-[#081C2C]">Pending Moderation Queue</h2>
            <p className="text-xs text-[#667085]">Submissions awaiting review before public publication.</p>
          </div>
          <Link to={routes.admin.uploads()} className="text-xs font-semibold text-[#2563EB] hover:underline">
            View all ({pendingList.length})
          </Link>
        </div>

        {pendingQuery.loading ? (
          <div className="divide-y divide-[#D9DEE5] p-4 space-y-3">
            {Array.from({ length: 3 }).map((_, i) => (
              <div key={i} className="py-2">
                <Skeleton className="h-4 w-1/3 mb-1" />
                <Skeleton className="h-3 w-1/4" />
              </div>
            ))}
          </div>
        ) : pendingList.length === 0 ? (
          <div className="p-8 text-center text-xs text-[#667085]">
            <CheckCircle2 className="mx-auto h-7 w-7 text-emerald-600 mb-1.5" />
            <p className="font-semibold text-[#081C2C]">Moderation queue is clear</p>
            <p className="mt-0.5">All uploaded question papers are published live.</p>
          </div>
        ) : (
          <ul className="divide-y divide-[#D9DEE5]">
            {pendingList.slice(0, 5).map((u) => (
              <li key={u.id} className="p-4 sm:px-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="text-sm font-bold text-[#081C2C] truncate">
                    {u.subjectShort || u.subject}
                  </h3>
                  <p className="mt-0.5 text-xs text-[#4B5563]">
                    {u.college || "MPC"} · {u.course} · Sem {u.semester} · {u.year} ({u.examType})
                  </p>
                  <p className="text-[11px] text-[#667085]">
                    Uploaded by: {u.uploadedBy || "Student Contributor"}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setPreviewItem(u)}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#D9DEE5] bg-white px-2.5 py-1.5 text-xs font-semibold text-[#081C2C] hover:bg-[#F1F3F5] transition-colors cursor-pointer shadow-2xs"
                  >
                    <span>Preview</span>
                  </button>
                  <button
                    type="button"
                    disabled={actingId === u.id}
                    onClick={() => handleReview(u.id, "approved")}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors disabled:opacity-50 cursor-pointer shadow-2xs"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Approve</span>
                  </button>
                  <button
                    type="button"
                    disabled={actingId === u.id}
                    onClick={() => handleReview(u.id, "rejected")}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 transition-colors disabled:opacity-50 cursor-pointer shadow-2xs"
                  >
                    <X className="h-3.5 w-3.5 text-red-600" />
                    <span>Reject</span>
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Preview Modal */}
      <Modal
        open={Boolean(previewItem)}
        onClose={() => setPreviewItem(null)}
        title={previewItem ? `${previewItem.subjectShort || previewItem.subject}` : ""}
        description={previewItem ? `${previewItem.college} · ${previewItem.course} · Sem ${previewItem.semester} · ${previewItem.year}` : ""}
        size="lg"
      >
        {previewItem && (
          <div className="space-y-4 pt-2">
            <div className="rounded-lg border border-[#D9DEE5] p-2 bg-[#F7F7F4] max-h-96 overflow-y-auto">
              {previewItem.pages.map((p, idx) => (
                <img
                  key={idx}
                  src={resolvePageSrc(p, previewItem)}
                  alt={`Page ${idx + 1}`}
                  className="w-full mb-3 rounded border border-[#D9DEE5]"
                />
              ))}
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#D9DEE5]">
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="rounded-lg border border-[#D9DEE5] bg-white px-3.5 py-1.5 text-xs font-semibold text-[#081C2C] hover:bg-[#F1F3F5] transition-colors cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => handleReview(previewItem.id, "approved")}
                className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors cursor-pointer shadow-2xs"
              >
                Approve & Publish
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
