import {
  ArrowRight,
  Award,
  BookOpen,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Eye,
  FileStack,
  FileText,
  GitBranch,
  Inbox,
  Layers,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Terminal,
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
import { getAuditLogs, type AdminAuditLogItem } from "@/services/auditService";
import { getContactMetrics } from "@/services/contactService";
import { getAdminStats } from "@/services/paperTagService";
import { getAvailableFacets, searchQuestionPosts } from "@/services/questionPaperService";
import { getPendingUploads, reviewUpload } from "@/services/uploadService";
import type { PendingUpload, QuestionPaper } from "@/types";
import { AdminHeading } from "./AdminLayout";

interface AdminOverviewSnapshot {
  stats: Awaited<ReturnType<typeof getAdminStats>>;
  pending: PendingUpload[];
  recentPapers: QuestionPaper[];
  departmentCount: number;
  courseCount: number;
  examTypeCount: number;
  auditLogs: AdminAuditLogItem[];
  inquiryMetrics: { total: number; unread: number; takedowns: number; blurry: number } | null;
}

async function fetchAdminOverviewSnapshot(): Promise<AdminOverviewSnapshot> {
  const [stats, pending, recentRes, facets, auditLogs, inquiryMetrics] = await Promise.all([
    getAdminStats(),
    getPendingUploads(),
    searchQuestionPosts({ page: 1, pageSize: 12 }),
    getAvailableFacets(),
    getAuditLogs(6).catch(() => [] as AdminAuditLogItem[]),
    getContactMetrics().catch(() => null),
  ]);

  return {
    stats,
    pending,
    recentPapers: recentRes.papers,
    departmentCount: facets.departments.length,
    courseCount: facets.courses.length,
    examTypeCount: facets.examTypes.length,
    auditLogs,
    inquiryMetrics,
  };
}

export default function Dashboard() {
  const toast = useToast();
  const overviewQuery = useQuery(fetchAdminOverviewSnapshot, []);

  const [previewItem, setPreviewItem] = useState<PendingUpload | null>(null);
  const [viewingPaper, setViewingPaper] = useState<QuestionPaper | null>(null);
  const [actingId, setActingId] = useState<string | null>(null);
  const [tableSearch, setTableSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState("all");

  const data = overviewQuery.data;
  const stats = data?.stats;
  const pendingList = data?.pending ?? [];
  const papersList = data?.recentPapers ?? [];
  const auditLogs = data?.auditLogs ?? [];
  const inquiryMetrics = data?.inquiryMetrics ?? null;

  const handleReview = async (id: string, action: "approved" | "rejected") => {
    setActingId(id);
    try {
      await reviewUpload(id, action);
      toast(
        action === "approved"
          ? "Upload approved, published live, and sitemap cache purged"
          : "Upload rejected",
        action === "approved" ? "info" : "error"
      );
      overviewQuery.retry();
      if (previewItem?.id === id) setPreviewItem(null);
    } catch {
      toast("Action failed. Please try again.", "error");
    } finally {
      setActingId(null);
    }
  };

  const filteredPapers = papersList.filter((p) => {
    const term = tableSearch.toLowerCase();
    const matchesSearch =
      !tableSearch ||
      p.title.toLowerCase().includes(term) ||
      (p.paperName && p.paperName.toLowerCase().includes(term)) ||
      (p.paperCode && p.paperCode.toLowerCase().includes(term)) ||
      (p.course && p.course.toLowerCase().includes(term)) ||
      (p.uploadedByName && p.uploadedByName.toLowerCase().includes(term));

    const matchesCourse =
      courseFilter === "all" ||
      (p.course && p.course.toLowerCase() === courseFilter.toLowerCase()) ||
      (p.courseName && p.courseName.toLowerCase() === courseFilter.toLowerCase());

    return matchesSearch && matchesCourse;
  });

  if (overviewQuery.error) {
    return <ErrorState error={overviewQuery.error} onRetry={overviewQuery.retry} />;
  }

  return (
    <div className="space-y-8 w-full max-w-full">
      {/* Top Workstation Banner */}
      <div className="rounded-2xl border border-[#D9DEE5] bg-white p-6 sm:p-8 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-blue-50 border border-blue-200 px-3 py-1 font-mono text-[10px] font-bold text-[#2563EB] uppercase mb-3">
            <Terminal className="h-3.5 w-3.5" />
            <span>MPC AUTONOMOUS COLLEGE • BARIPADA • COMMAND CENTER</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#081C2C] tracking-tight">
            Overview &amp; Moderation Queue
          </h1>
          <p className="mt-1.5 text-xs sm:text-sm text-[#64748B] max-w-2xl leading-relaxed">
            Unified workstation for MPC Autonomous College question papers, pending student uploads, OCR indexing, and edge cache webhooks.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <Link
            to={routes.admin.questions()}
            className="inline-flex h-10 items-center gap-2 rounded-xl bg-[#081C2C] px-4 font-mono text-xs font-bold text-white shadow-sm hover:bg-[#2563EB] transition-colors"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Add Paper</span>
          </Link>
          <button
            type="button"
            onClick={() => overviewQuery.retry()}
            className="grid h-10 w-10 place-items-center rounded-xl border border-[#D9DEE5] bg-white text-[#64748B] hover:text-[#081C2C] hover:bg-[#F8FAFC] transition-colors cursor-pointer"
            title="Refresh overview"
            aria-label="Refresh overview"
          >
            <RefreshCw className={`h-4 w-4 ${overviewQuery.loading ? "animate-spin text-[#2563EB]" : ""}`} />
          </button>
        </div>
      </div>

      {/* KPI Metrics */}
      {overviewQuery.loading ? (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-32 w-full rounded-2xl" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-5 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                Live Papers
              </span>
              <div className="grid h-9 w-9 place-items-center rounded-xl bg-blue-50 text-[#2563EB]">
                <FileStack className="h-4.5 w-4.5" />
              </div>
            </div>
            <p className="mt-3 text-3xl font-extrabold text-[#081C2C]">
              {stats?.totalPapers ?? 0}
            </p>
            <p className="mt-1 text-xs text-[#64748B] font-mono">
              {stats?.totalPages ?? 0} R2 WebP scans indexed
            </p>
          </div>

          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-5 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                Pending Queue
              </span>
              <div className="grid h-9 w-9 place-items-center rounded-xl bg-amber-50 text-amber-600">
                <Inbox className="h-4.5 w-4.5" />
              </div>
            </div>
            <p className="mt-3 text-3xl font-extrabold text-[#081C2C]">
              {pendingList.length}
            </p>
            <Link
              to={routes.admin.uploads()}
              className="mt-1 inline-flex items-center gap-1 text-xs font-mono font-bold text-[#2563EB] hover:underline"
            >
              <span>Review student submissions</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-5 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                Active Courses
              </span>
              <div className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
                <BookOpen className="h-4.5 w-4.5" />
              </div>
            </div>
            <p className="mt-3 text-3xl font-extrabold text-[#081C2C]">
              {data?.courseCount ?? stats?.courses ?? 0}
            </p>
            <p className="mt-1 text-xs text-[#64748B] font-mono">
              {data?.departmentCount ?? 0} populated departments
            </p>
          </div>

          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-5 shadow-2xs">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
                Unread Inquiries
              </span>
              <div className="grid h-9 w-9 place-items-center rounded-xl bg-purple-50 text-purple-600">
                <MessageSquare className="h-4.5 w-4.5" />
              </div>
            </div>
            <p className="mt-3 text-3xl font-extrabold text-[#081C2C]">
              {inquiryMetrics?.unread ?? 0}
            </p>
            <Link
              to={routes.admin.contacts()}
              className="mt-1 inline-flex items-center gap-1 text-xs font-mono font-bold text-[#2563EB] hover:underline"
            >
              <span>Open inbox ({inquiryMetrics?.total ?? 0} total)</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </div>
      )}

      {/* Main Split Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-8 space-y-6">
          {/* Pending Moderation Queue */}
          <section className="rounded-2xl border border-[#D9DEE5] bg-white shadow-2xs overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E2E8F0] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <Clock className="h-4 w-4 text-amber-600" />
                <h2 className="text-sm font-bold uppercase tracking-wider font-mono text-[#081C2C]">
                  Pending Moderation Queue
                </h2>
                <span className="rounded-full bg-amber-100 px-2 py-0.5 font-mono text-[11px] font-bold text-amber-800">
                  {pendingList.length}
                </span>
              </div>
              <Link
                to={routes.admin.uploads()}
                className="font-mono text-xs font-bold text-[#2563EB] hover:underline"
              >
                Manage All →
              </Link>
            </div>

            {pendingList.length === 0 ? (
              <div className="p-8 text-center text-xs text-[#64748B] font-mono">
                All student submissions are reviewed and up to date.
              </div>
            ) : (
              <div className="divide-y divide-[#E2E8F0]">
                {pendingList.slice(0, 6).map((item) => (
                  <div
                    key={item.id}
                    className="p-4 sm:px-6 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-[#F8FAFC]"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#081C2C] truncate">{item.subject}</p>
                      <p className="text-xs font-mono text-[#64748B] mt-0.5">
                        {item.course} · Sem {item.semester} · {item.year} · {item.examType}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => setPreviewItem(item)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#D9DEE5] bg-white px-2.5 text-xs font-semibold text-[#081C2C] hover:bg-[#F1F3F5] cursor-pointer"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        <span>Inspect</span>
                      </button>
                      <button
                        type="button"
                        disabled={actingId === item.id}
                        onClick={() => handleReview(item.id, "approved")}
                        className="inline-flex h-8 items-center gap-1 rounded-lg bg-emerald-600 px-3 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
                      >
                        <Check className="h-3.5 w-3.5" />
                        <span>Approve</span>
                      </button>
                      <button
                        type="button"
                        disabled={actingId === item.id}
                        onClick={() => handleReview(item.id, "rejected")}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 text-xs font-bold text-red-700 hover:bg-red-100 disabled:opacity-50 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                        <span>Reject</span>
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Recent Approved Repository */}
          <section className="rounded-2xl border border-[#D9DEE5] bg-white shadow-2xs overflow-hidden">
            <div className="px-6 py-4 border-b border-[#E2E8F0] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold uppercase tracking-wider font-mono text-[#081C2C]">
                  Recent Approved Papers
                </h2>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Latest canonical posts live on MPC Questions.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
                  <input
                    type="text"
                    value={tableSearch}
                    onChange={(e) => setTableSearch(e.target.value)}
                    placeholder="Search title, code..."
                    className="h-8 rounded-lg border border-[#D9DEE5] bg-[#F8FAFC] pl-8 pr-2.5 text-xs text-[#081C2C] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                  />
                </div>
                <select
                  value={courseFilter}
                  onChange={(e) => setCourseFilter(e.target.value)}
                  className="h-8 rounded-lg border border-[#D9DEE5] bg-[#F8FAFC] px-2 text-xs text-[#081C2C]"
                  aria-label="Filter by course"
                >
                  <option value="all">All Courses</option>
                  {Array.from(new Set(papersList.map((p) => p.course).filter(Boolean))).map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#F8FAFC] font-mono text-[10px] uppercase tracking-wider text-[#64748B] border-b border-[#E2E8F0]">
                  <tr>
                    <th className="px-6 py-3">Paper</th>
                    <th className="px-4 py-3">Course / Sem</th>
                    <th className="px-4 py-3">Year / Exam</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E8F0]">
                  {filteredPapers.slice(0, 8).map((p) => (
                    <tr key={p.id} className="hover:bg-[#F8FAFC]">
                      <td className="px-6 py-3">
                        <p className="font-bold text-[#081C2C]">{p.paperName || p.subject}</p>
                        {p.paperCode && (
                          <p className="font-mono text-[10px] text-[#64748B]">{p.paperCode}</p>
                        )}
                      </td>
                      <td className="px-4 py-3 font-mono text-[#081C2C]">
                        {p.course} · Sem {p.semester}
                      </td>
                      <td className="px-4 py-3 font-mono text-[#64748B]">
                        {p.year} · {p.examType}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setViewingPaper(p)}
                            className="inline-flex items-center gap-1 rounded-lg border border-[#D9DEE5] bg-white px-2.5 py-1 text-[11px] font-semibold text-[#081C2C] hover:bg-[#F1F3F5] cursor-pointer"
                          >
                            <Eye className="h-3 w-3" />
                            <span>View</span>
                          </button>
                          <Link
                            to={routes.admin.paperQuestions(p.id)}
                            className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-[11px] font-bold text-[#2563EB] hover:bg-blue-100"
                          >
                            <Sparkles className="h-3 w-3" />
                            <span>OCR</span>
                          </Link>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="p-4 border-t border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between text-xs text-[#64748B]">
              <span>
                Showing {Math.min(8, filteredPapers.length)} of {papersList.length} recent entries
              </span>
              <Link to={routes.admin.questions()} className="font-mono font-bold text-[#2563EB] hover:underline">
                Open Bulk Papers &amp; OCR →
              </Link>
            </div>
          </section>

          {/* MPC Academic Structure Matrix */}
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-6 shadow-2xs space-y-4">
            <div className="border-b border-[#E2E8F0] pb-3">
              <h3 className="text-sm font-bold text-[#081C2C] uppercase tracking-wider font-mono">
                MPC Academic Structure Matrix
              </h3>
              <p className="text-xs text-[#64748B] mt-0.5">
                Direct navigation to MPC Autonomous College academic entities.
              </p>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <Link
                to={routes.admin.streams()}
                className="p-3.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#2563EB] hover:bg-white transition-all group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#64748B]">Departments</span>
                  <GitBranch className="h-4 w-4 text-[#64748B] group-hover:text-[#2563EB]" />
                </div>
                <p className="text-lg font-bold text-[#081C2C] mt-2 group-hover:text-[#2563EB]">
                  {data?.departmentCount ?? 4}
                </p>
              </Link>

              <Link
                to={routes.admin.courses()}
                className="p-3.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#2563EB] hover:bg-white transition-all group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#64748B]">Courses</span>
                  <BookOpen className="h-4 w-4 text-[#64748B] group-hover:text-[#2563EB]" />
                </div>
                <p className="text-lg font-bold text-[#081C2C] mt-2 group-hover:text-[#2563EB]">
                  {data?.courseCount ?? 6}
                </p>
              </Link>

              <Link
                to={routes.admin.categories()}
                className="p-3.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#2563EB] hover:bg-white transition-all group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#64748B]">Categories</span>
                  <Layers className="h-4 w-4 text-[#64748B] group-hover:text-[#2563EB]" />
                </div>
                <p className="text-lg font-bold text-[#081C2C] mt-2 group-hover:text-[#2563EB]">
                  UG / PG
                </p>
              </Link>

              <Link
                to={routes.admin.semesters()}
                className="p-3.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#2563EB] hover:bg-white transition-all group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#64748B]">Semesters</span>
                  <Calendar className="h-4 w-4 text-[#64748B] group-hover:text-[#2563EB]" />
                </div>
                <p className="text-lg font-bold text-[#081C2C] mt-2 group-hover:text-[#2563EB]">
                  1–8
                </p>
              </Link>

              <Link
                to={routes.admin.examTypes()}
                className="p-3.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#2563EB] hover:bg-white transition-all group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#64748B]">Exam Types</span>
                  <Award className="h-4 w-4 text-[#64748B] group-hover:text-[#2563EB]" />
                </div>
                <p className="text-lg font-bold text-[#081C2C] mt-2 group-hover:text-[#2563EB]">
                  {data?.examTypeCount ?? 3}
                </p>
              </Link>
            </div>
          </div>
        </div>

        {/* Right Column: Security & Audit Feed */}
        <div className="xl:col-span-4 space-y-6">
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-600" />
                <h3 className="font-mono text-xs font-bold uppercase tracking-wider text-[#081C2C]">
                  Security &amp; Audit Feed
                </h3>
              </div>
              <Link to={routes.admin.security()} className="font-mono text-[11px] font-bold text-[#2563EB] hover:underline">
                Security →
              </Link>
            </div>

            {auditLogs.length === 0 ? (
              <p className="text-xs text-[#64748B] font-mono">No recent audit events logged.</p>
            ) : (
              <div className="space-y-2.5">
                {auditLogs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-3 text-xs"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-[#081C2C] truncate">
                        {log.action}
                      </span>
                      <span className="font-mono text-[10px] text-[#64748B] shrink-0">
                        {new Date(log.created_at).toLocaleDateString()}
                      </span>
                    </div>
                    {log.admin_email && (
                      <p className="mt-1 font-mono text-[10px] text-[#64748B] truncate">
                        {log.admin_email}
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-[#D9DEE5] bg-[#081C2C] p-5 text-white space-y-3">
            <div className="flex items-center gap-2 text-emerald-400 font-mono text-xs font-bold">
              <Shield className="h-4 w-4" />
              <span>v2 Security Posture Active</span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              Public reads strictly enforce <code className="text-blue-300">status = 'approved'</code>. Approving any paper triggers Edge Cache purge &amp; IndexNow webhook.
            </p>
            <div className="pt-2 flex flex-wrap gap-2">
              <Link
                to={routes.admin.syllabus()}
                className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-3 py-1.5 font-mono text-[11px] font-bold text-white hover:bg-white/20"
              >
                <FileText className="h-3 w-3" />
                <span>Syllabi</span>
              </Link>
              <Link
                to={routes.admin.reports()}
                className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-3 py-1.5 font-mono text-[11px] font-bold text-white hover:bg-white/20"
              >
                <ShieldAlert className="h-3 w-3" />
                <span>Reports</span>
              </Link>
              <Link
                to={routes.admin.settings()}
                className="inline-flex items-center gap-1 rounded-lg bg-white/10 px-3 py-1.5 font-mono text-[11px] font-bold text-white hover:bg-white/20"
              >
                <CheckCircle2 className="h-3 w-3" />
                <span>Settings</span>
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Pending Submission Inspection Modal */}
      <Modal
        open={Boolean(previewItem)}
        onClose={() => setPreviewItem(null)}
        title={previewItem ? `${previewItem.subject} (${previewItem.year})` : "Inspect Submission"}
        size="lg"
      >
        {previewItem && (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2 font-mono text-xs text-[#64748B]">
              <span>{previewItem.course}</span>
              <span>•</span>
              <span>Semester {previewItem.semester}</span>
              <span>•</span>
              <span>{previewItem.examType}</span>
            </div>
            <div className="max-h-[60vh] overflow-y-auto space-y-3">
              {(previewItem.pages || []).map((p, idx) => (
                <img
                  key={idx}
                  src={resolvePageSrc(p, previewItem)}
                  alt={`Scanned Page ${idx + 1}`}
                  width={800}
                  height={1060}
                  className="w-full rounded-lg border border-[#D9DEE5] shadow-xs"
                />
              ))}
            </div>
            <div className="flex justify-end gap-2 pt-3 border-t border-[#D9DEE5]">
              <button
                type="button"
                disabled={actingId === previewItem.id}
                onClick={() => handleReview(previewItem.id, "rejected")}
                className="rounded-lg border border-red-200 bg-red-50 px-4 py-2 text-xs font-bold text-red-700 hover:bg-red-100 cursor-pointer"
              >
                Reject
              </button>
              <button
                type="button"
                disabled={actingId === previewItem.id}
                onClick={() => handleReview(previewItem.id, "approved")}
                className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-700 cursor-pointer"
              >
                Approve &amp; Publish
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Approved Paper Quick View Modal */}
      <Modal
        open={Boolean(viewingPaper)}
        onClose={() => setViewingPaper(null)}
        title={viewingPaper ? viewingPaper.title : "Paper Scans"}
        size="lg"
      >
        {viewingPaper && (
          <div className="max-h-[70vh] overflow-y-auto space-y-3">
            {(viewingPaper.pages || []).map((p, idx) => (
              <img
                key={idx}
                src={resolvePageSrc(p, viewingPaper)}
                alt={`${viewingPaper.paperName || viewingPaper.title} - Page ${idx + 1}`}
                width={800}
                height={1060}
                className="w-full rounded-lg border border-[#D9DEE5] shadow-xs bg-white"
                loading="lazy"
              />
            ))}
          </div>
        )}
      </Modal>

      <AdminHeading title="System Readiness" description="All v2 RLS, Turnstile, and R2 storage guards active." />
    </div>
  );
}
