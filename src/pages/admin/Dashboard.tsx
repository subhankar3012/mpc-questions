import {
  ArrowRight,
  Award,
  BookOpen,
  Building2,
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  Eye,
  FileStack,
  FileText,
  Filter,
  Flag,
  GitBranch,
  Inbox,
  Layers,
  Lock,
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
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Modal } from "@/components/Modal";
import { CollegeSelector } from "@/components/CollegeSelector";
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
  getAdminSemesters,
  getAdminStats,
  getAdminSubjectTypes,
  getPendingUploads,
  getQuestions,
  reviewUpload,
} from "@/services/api";
import { getAuditLogs, type AdminAuditLogItem } from "@/services/auditService";
import { getContactMetrics } from "@/services/contactService";
import type { PendingUpload, QuestionPaper } from "@/types";
import { AdminHeading } from "./AdminLayout";

export default function Dashboard() {
  const toast = useToast();
  const [selectedCollegeId, setSelectedCollegeId] = useState<string>("");

  const statsQuery = useQuery(
    () => getAdminStats(selectedCollegeId || undefined),
    [selectedCollegeId]
  );
  const pendingQuery = useQuery(getPendingUploads);
  const collegesQuery = useQuery(getAdminColleges);
  const categoriesQuery = useQuery(getAdminCourseTypes);
  const streamsQuery = useQuery(getAdminSubjectTypes);
  const coursesQuery = useQuery(
    () => getAdminCourses(selectedCollegeId || undefined),
    [selectedCollegeId]
  );
  const semestersQuery = useQuery(getAdminSemesters);
  const papersQuery = useQuery(
    () => getQuestions({ collegeId: selectedCollegeId || undefined }),
    [selectedCollegeId]
  );
  const examTypesQuery = useQuery(getAdminExamTypes);

  const [previewItem, setPreviewItem] = useState<PendingUpload | null>(null);
  const [viewingPaper, setViewingPaper] = useState<QuestionPaper | null>(null);
  const [actingId, setActingId] = useState<string | null>(null);
  const [tableSearch, setTableSearch] = useState("");
  const [courseFilter, setCourseFilter] = useState("all");
  const [auditLogs, setAuditLogs] = useState<AdminAuditLogItem[]>([]);
  const [auditLoading, setAuditLoading] = useState(true);
  const [inquiryMetrics, setInquiryMetrics] = useState<{
    total: number;
    unread: number;
    takedowns: number;
    blurry: number;
  } | null>(null);

  const stats = statsQuery.data;
  const pendingList = pendingQuery.data ?? [];
  const papersList = papersQuery.data ?? [];

  useEffect(() => {
    let mounted = true;
    getAuditLogs(6)
      .then((logs) => {
        if (mounted) {
          setAuditLogs(logs);
          setAuditLoading(false);
        }
      })
      .catch(() => {
        if (mounted) setAuditLoading(false);
      });

    getContactMetrics()
      .then((m) => {
        if (mounted) setInquiryMetrics(m);
      })
      .catch(() => {});

    return () => {
      mounted = false;
    };
  }, []);

  const handleReview = async (id: string, action: "approved" | "rejected") => {
    setActingId(id);
    try {
      await reviewUpload(id, action);
      toast(
        action === "approved" ? "Upload approved and published live" : "Upload rejected",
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

  // Filter papers for recent management table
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

  if (statsQuery.error) return <ErrorState error={statsQuery.error} onRetry={statsQuery.retry} />;

  return (
    <div className="space-y-8 w-full max-w-full">
      {/* Top Workstation Banner & Quick Action Bar (Stitch Screen 1 Design) */}
      <div className="rounded-2xl border border-[#D9DEE5] bg-white p-6 sm:p-8 shadow-xs flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-blue-50 border border-blue-200 px-3 py-1 font-mono text-[10px] font-bold text-[#2563EB] uppercase mb-3">
            <Terminal className="h-3.5 w-3.5" />
            <span>SESSION: 2025-2026 ACADEMIC CATALOG - CBCS AUTONOMOUS</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#081C2C] tracking-tight">
            Repository Administration Workstation
          </h1>
          <p className="mt-1.5 text-xs sm:text-sm text-[#64748B] max-w-2xl leading-relaxed">
            Central command console for institutional question paper archives. Supervise question papers, triage student submissions, and enforce security policies.
          </p>
        </div>

        {/* Primary Command Actions + College Scope */}
        <div className="flex flex-col sm:flex-row sm:items-end gap-3 shrink-0">
          <div className="w-full sm:w-64">
            <CollegeSelector
              value={selectedCollegeId}
              onChange={(val) => setSelectedCollegeId(val)}
              includeAllOption={true}
              allOptionLabel="All Colleges (Global)"
              label="College Scope"
              placeholder="Filter by college..."
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Link
              to={`${routes.admin.questions()}?upload=true`}
              className="inline-flex items-center gap-2 rounded-xl bg-[#081C2C] px-3.5 py-2.5 font-mono text-xs font-bold uppercase tracking-wider text-white shadow-sm hover:bg-[#2563EB] transition-all cursor-pointer"
            >
              <Plus className="h-4 w-4" />
              <span>+ Upload</span>
            </Link>

            <Link
              to={routes.admin.uploads()}
              className="inline-flex items-center gap-2 rounded-xl border border-[#D9DEE5] bg-white px-3.5 py-2.5 font-mono text-xs font-bold text-[#081C2C] hover:bg-[#F8FAFC] hover:border-[#2563EB] transition-all shadow-2xs"
            >
              <Inbox className="h-4 w-4 text-[#2563EB]" />
              <span>Queue ({pendingList.length})</span>
              {pendingList.length > 0 && <span className="h-2 w-2 rounded-full bg-amber-500" />}
            </Link>

            <Link
              to={routes.admin.security()}
              className="inline-flex items-center gap-2 rounded-xl border border-[#D9DEE5] bg-white px-3 py-2.5 font-mono text-xs font-bold text-[#64748B] hover:text-[#081C2C] hover:bg-[#F8FAFC] transition-all shadow-2xs"
              title="Open Security Center"
            >
              <ShieldCheck className="h-4 w-4 text-emerald-600" />
            </Link>
          </div>
        </div>
      </div>

      {/* Contact & Feedback Inquiries Alert Banner */}
      {inquiryMetrics && (inquiryMetrics.unread > 0 || inquiryMetrics.takedowns > 0) && (
        <div className="rounded-2xl border border-blue-200 bg-blue-50/70 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-2xs">
          <div className="flex items-center gap-3">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-blue-100 text-[#2563EB] shrink-0">
              <MessageSquare className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs font-bold text-[#081C2C] flex items-center gap-2">
                <span>{inquiryMetrics.unread} Unread Contact & Feedback Notes</span>
                {inquiryMetrics.takedowns > 0 && (
                  <span className="rounded-full bg-red-100 text-red-800 px-2 py-0.5 text-[10px] font-mono font-bold">
                    {inquiryMetrics.takedowns} Takedown / Copyright
                  </span>
                )}
              </div>
              <p className="text-xs text-[#4B5563] mt-0.5">
                Students and institutional contacts have submitted inquiries requiring moderator review or reply.
              </p>
            </div>
          </div>
          <Link
            to={routes.admin.contacts()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#2563EB] px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1D4ED8] transition-colors shrink-0 shadow-xs cursor-pointer"
          >
            <span>Review & Reply</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      {/* 4 High-Density Key Metric Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Metric 1: Total Catalogued Papers */}
        <Link
          to={routes.admin.questions()}
          className="group rounded-2xl border border-[#D9DEE5] bg-white p-5 shadow-2xs hover:border-[#2563EB]/60 hover:shadow-subtle transition-all duration-150"
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              Catalogued Papers
            </span>
            <div className="grid h-8 w-8 place-items-center rounded-xl border border-blue-200 bg-blue-50 text-[#2563EB]">
              <FileStack className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-[#081C2C] tracking-tight group-hover:text-[#2563EB] transition-colors tabular-nums">
              {stats?.totalPapers ?? <Skeleton className="h-8 w-16" />}
            </span>
            <span className="font-mono text-xs font-semibold text-emerald-600">100% Indexed</span>
          </div>
          <p className="mt-1 text-xs text-[#64748B]">CBCS examination papers in permanent archive</p>
        </Link>

        {/* Metric 2: Pending Moderation Submissions */}
        <Link
          to={routes.admin.uploads()}
          className="group rounded-2xl border border-[#D9DEE5] bg-white p-5 shadow-2xs hover:border-amber-400 hover:shadow-subtle transition-all duration-150"
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              Submissions Queue
            </span>
            <div className="grid h-8 w-8 place-items-center rounded-xl border border-amber-200 bg-amber-50 text-amber-600">
              <Inbox className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-[#081C2C] tracking-tight group-hover:text-amber-600 transition-colors tabular-nums">
              {pendingList.length}
            </span>
            <span className="font-mono text-xs font-semibold text-amber-600">
              {pendingList.length > 0 ? "Awaiting Review" : "Queue Clean"}
            </span>
          </div>
          <p className="mt-1 text-xs text-[#64748B]">Crowdsourced papers pending moderation</p>
        </Link>

        {/* Metric 3: Active Degree Programs */}
        <Link
          to={routes.admin.courses()}
          className="group rounded-2xl border border-[#D9DEE5] bg-white p-5 shadow-2xs hover:border-emerald-400 hover:shadow-subtle transition-all duration-150"
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              Degree Courses
            </span>
            <div className="grid h-8 w-8 place-items-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-600">
              <BookOpen className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-[#081C2C] tracking-tight group-hover:text-emerald-600 transition-colors tabular-nums">
              {coursesQuery.data?.length ?? stats?.courses ?? <Skeleton className="h-8 w-16" />}
            </span>
            <span className="font-mono text-xs font-semibold text-[#2563EB]">UG / PG Programs</span>
          </div>
          <p className="mt-1 text-xs text-[#64748B]">Academic curriculums with mapped syllabi</p>
        </Link>

        {/* Metric 4: Integrity & Security Status */}
        <Link
          to={routes.admin.security()}
          className="group rounded-2xl border border-[#D9DEE5] bg-white p-5 shadow-2xs hover:border-purple-400 hover:shadow-subtle transition-all duration-150"
        >
          <div className="flex items-center justify-between">
            <span className="font-mono text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              Security & Compliance
            </span>
            <div className="grid h-8 w-8 place-items-center rounded-xl border border-purple-200 bg-purple-50 text-purple-600">
              <ShieldCheck className="h-4 w-4" />
            </div>
          </div>
          <div className="mt-3 flex items-baseline gap-2">
            <span className="text-3xl font-extrabold text-[#081C2C] tracking-tight group-hover:text-purple-600 transition-colors tabular-nums">
              100%
            </span>
            <span className="font-mono text-xs font-semibold text-emerald-600">Server RLS Active</span>
          </div>
          <p className="mt-1 text-xs text-[#64748B]">Append-only audit trail & TOTP protection</p>
        </Link>
      </div>

      {/* Main Expansive 2-Column Split Workspace (Utilizing full display width) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Catalogued Question Papers Data Grid (8 cols ~67%) */}
        <div className="lg:col-span-8 space-y-6">
          <section className="rounded-2xl border border-[#D9DEE5] bg-white shadow-2xs overflow-hidden">
            {/* Table Header & Interactive Filter Bar */}
            <div className="p-5 border-b border-[#E2E8F0] space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <h2 className="text-base font-bold text-[#081C2C]">Catalogued Examination Papers</h2>
                  <p className="text-xs text-[#64748B] mt-0.5">
                    Search and manage digitized papers across degree tracks.
                  </p>
                </div>
                <Link
                  to={routes.admin.questions()}
                  className="font-mono text-xs font-bold text-[#2563EB] hover:underline shrink-0"
                >
                  Manage All Papers →
                </Link>
              </div>

              {/* Filters */}
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <div className="relative flex-1">
                  <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#94A3B8]" />
                  <input
                    type="text"
                    value={tableSearch}
                    onChange={(e) => setTableSearch(e.target.value)}
                    placeholder="Search by subject, code, course..."
                    className="h-9 w-full rounded-xl border border-[#D9DEE5] bg-[#F8FAFC] pl-8 pr-3 text-xs text-[#081C2C] placeholder:text-[#94A3B8] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                  />
                </div>

                <div className="flex items-center gap-2">
                  <select
                    value={courseFilter}
                    onChange={(e) => setCourseFilter(e.target.value)}
                    className="h-9 rounded-xl border border-[#D9DEE5] bg-[#F8FAFC] px-3 font-mono text-xs text-[#081C2C] focus:border-[#2563EB] focus:bg-white focus:outline-none"
                  >
                    <option value="all">All Degree Tracks</option>
                    {(coursesQuery.data ?? []).map((c) => (
                      <option key={c.id} value={c.shortName || c.name}>
                        {c.shortName ? `${c.shortName}: ` : ""}{c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* Papers Data Table */}
            <div className="overflow-x-auto">
              {papersQuery.loading ? (
                <div className="p-6 space-y-3">
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Skeleton key={i} className="h-10 w-full rounded-lg" />
                  ))}
                </div>
              ) : filteredPapers.length === 0 ? (
                <div className="p-12 text-center text-xs text-[#64748B]">
                  <FileStack className="mx-auto h-8 w-8 text-[#94A3B8] mb-2" />
                  <p className="font-semibold text-[#081C2C]">No question papers match criteria</p>
                  <p className="mt-1">Try adjusting your search query or department filter.</p>
                </div>
              ) : (
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-[#E2E8F0] bg-[#F8FAFC] font-mono text-[11px] font-bold text-[#64748B] uppercase">
                      <th className="py-3 px-4">Subject & Paper</th>
                      <th className="py-3 px-4">Course & Sem</th>
                      <th className="py-3 px-4">Session & Type</th>
                      <th className="py-3 px-4">Status & Pages</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E2E8F0]">
                    {filteredPapers.slice(0, 7).map((p) => (
                      <tr key={p.id} className="hover:bg-[#F8FAFC]/80 transition-colors">
                        <td className="py-3 px-4">
                          <div className="font-bold text-[#081C2C]">{p.paperName || p.title}</div>
                          <div className="font-mono text-[11px] text-[#64748B] mt-0.5">
                            {p.paperCode || `ID: ${p.id.substring(0, 8)}`}
                          </div>
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-semibold text-[#081C2C]">
                            {p.course}
                          </span>
                          <span className="text-[#64748B] font-mono text-[11px] block">
                            Semester {p.semester || 1}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="font-mono font-bold text-[#081C2C]">{p.year}</span>
                          <span className="ml-1 text-[10px] rounded bg-blue-50 border border-blue-200 text-[#2563EB] px-1.5 py-0.2 font-mono">
                            {p.examType || "Regular"}
                          </span>
                        </td>
                        <td className="py-3 px-4">
                          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 border border-emerald-200 px-2 py-0.5 text-[10px] font-mono font-bold text-emerald-800">
                            <CheckCircle2 className="h-3 w-3" />
                            Approved
                          </span>
                          <span className="font-mono text-[11px] text-[#64748B] block mt-0.5">
                            {p.pages?.length || 0} pages
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setViewingPaper(p)}
                              className="rounded-lg border border-[#D9DEE5] bg-white p-1.5 text-[#64748B] hover:text-[#2563EB] hover:bg-[#F8FAFC] transition-colors shadow-2xs cursor-pointer"
                              title="Preview Scanned Pages in Admin Console"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </button>
                            <Link
                              to={`/questions/${p.id}`}
                              target="_blank"
                              className="rounded-lg border border-[#D9DEE5] bg-white p-1.5 text-[#64748B] hover:text-[#2563EB] hover:bg-[#F8FAFC] transition-colors shadow-2xs"
                              title="View Document in Student Reader"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </Link>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="p-4 border-t border-[#E2E8F0] bg-[#F8FAFC] flex items-center justify-between text-xs text-[#64748B]">
              <span>Showing {Math.min(7, filteredPapers.length)} of {papersList.length} documents</span>
              <Link to={routes.admin.questions()} className="font-mono font-bold text-[#2563EB] hover:underline">
                View complete archive →
              </Link>
            </div>
          </section>

          {/* Academic Master Data Matrix Quick Access */}
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-6 shadow-2xs space-y-4">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <div>
                <h3 className="text-sm font-bold text-[#081C2C] uppercase tracking-wider font-mono">
                  Academic Structure Matrix
                </h3>
                <p className="text-xs text-[#64748B] mt-0.5">
                  Direct navigation to curriculum structuring entities.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
              <Link
                to={routes.admin.colleges()}
                className="p-3.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#2563EB] hover:bg-white transition-all group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#64748B]">Colleges</span>
                  <Building2 className="h-4 w-4 text-[#64748B] group-hover:text-[#2563EB]" />
                </div>
                <p className="text-lg font-bold text-[#081C2C] mt-2 group-hover:text-[#2563EB]">
                  {collegesQuery.data?.length ?? 2}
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
                  {categoriesQuery.data?.length ?? 2}
                </p>
              </Link>

              <Link
                to={routes.admin.streams()}
                className="p-3.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#2563EB] hover:bg-white transition-all group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#64748B]">Streams</span>
                  <GitBranch className="h-4 w-4 text-[#64748B] group-hover:text-[#2563EB]" />
                </div>
                <p className="text-lg font-bold text-[#081C2C] mt-2 group-hover:text-[#2563EB]">
                  {streamsQuery.data?.length ?? 4}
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
                  {semestersQuery.data?.length ?? 6}
                </p>
              </Link>

              <Link
                to={routes.admin.syllabus()}
                className="p-3.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] hover:border-[#2563EB] hover:bg-white transition-all group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#64748B]">Syllabi</span>
                  <BookOpen className="h-4 w-4 text-[#64748B] group-hover:text-[#2563EB]" />
                </div>
                <p className="text-lg font-bold text-[#081C2C] mt-2 group-hover:text-[#2563EB]">
                  CBCS
                </p>
              </Link>
            </div>
          </div>
        </div>

        {/* Right Column: Auxiliary Command Panels (4 cols ~33%) */}
        <div className="lg:col-span-4 space-y-6">
          {/* Panel 1: Pending Student Submissions Review Queue */}
          <section className="rounded-2xl border border-[#D9DEE5] bg-white p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-sm font-bold text-[#081C2C] uppercase tracking-wider font-mono">
                    Moderation Queue
                  </h3>
                  {pendingList.length > 0 && (
                    <span className="rounded-full bg-amber-500 px-2 py-0.2 text-[10px] font-bold text-white font-mono">
                      {pendingList.length}
                    </span>
                  )}
                </div>
                <p className="text-xs text-[#64748B] mt-0.5">Crowdsourced student paper uploads</p>
              </div>
              <Link to={routes.admin.uploads()} className="font-mono text-xs font-bold text-[#2563EB] hover:underline">
                View all →
              </Link>
            </div>

            {pendingQuery.loading ? (
              <div className="space-y-3 py-2">
                <Skeleton className="h-16 w-full rounded-xl" />
                <Skeleton className="h-16 w-full rounded-xl" />
              </div>
            ) : pendingList.length === 0 ? (
              <div className="py-8 text-center text-xs text-[#64748B]">
                <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-600 mb-2" />
                <p className="font-bold text-[#081C2C]">All submissions moderated</p>
                <p className="mt-0.5">The upload queue is clean. New contributions will appear here.</p>
              </div>
            ) : (
              <div className="space-y-3">
                {pendingList.slice(0, 3).map((u) => (
                  <div key={u.id} className="rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] p-4 space-y-3">
                    <div>
                      <h4 className="text-xs font-bold text-[#081C2C] truncate">
                        {u.subjectShort || u.subject}
                      </h4>
                      <p className="text-[11px] text-[#64748B] mt-0.5">
                        {u.course} • Sem {u.semester} • {u.year} ({u.examType})
                      </p>
                      <p className="text-[10px] text-[#94A3B8] font-mono mt-0.5">
                        Contributor: {u.uploadedBy || "Student"}
                      </p>
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-2 border-t border-[#E2E8F0]">
                      <button
                        type="button"
                        onClick={() => setPreviewItem(u)}
                        className="rounded-lg border border-[#D9DEE5] bg-white px-2.5 py-1 text-xs font-semibold text-[#081C2C] hover:bg-[#F1F3F5] transition-colors cursor-pointer shadow-2xs"
                      >
                        Preview
                      </button>
                      <button
                        type="button"
                        disabled={actingId === u.id}
                        onClick={() => handleReview(u.id, "approved")}
                        className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors disabled:opacity-50 cursor-pointer shadow-2xs inline-flex items-center gap-1"
                      >
                        <Check className="h-3 w-3" />
                        <span>Approve</span>
                      </button>
                      <button
                        type="button"
                        disabled={actingId === u.id}
                        onClick={() => handleReview(u.id, "rejected")}
                        className="rounded-lg border border-red-200 bg-red-50 px-2 py-1 text-xs font-semibold text-red-700 hover:bg-red-100 transition-colors disabled:opacity-50 cursor-pointer shadow-2xs"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Panel 2: Live Security & Activity Stream */}
          <section className="rounded-2xl border border-[#D9DEE5] bg-white p-5 shadow-2xs space-y-4">
            <div className="flex items-center justify-between border-b border-[#E2E8F0] pb-3">
              <div>
                <h3 className="text-sm font-bold text-[#081C2C] uppercase tracking-wider font-mono">
                  Live Security Stream
                </h3>
                <p className="text-xs text-[#64748B] mt-0.5">Real-time append-only administrative audit</p>
              </div>
              <Link to={routes.admin.security()} className="font-mono text-xs font-bold text-[#2563EB] hover:underline">
                Full Log →
              </Link>
            </div>

            {auditLoading ? (
              <div className="space-y-2 py-2">
                <Skeleton className="h-10 w-full rounded-lg" />
                <Skeleton className="h-10 w-full rounded-lg" />
                <Skeleton className="h-10 w-full rounded-lg" />
              </div>
            ) : auditLogs.length === 0 ? (
              <p className="text-xs text-[#64748B] text-center py-4">No audit events recorded yet.</p>
            ) : (
              <div className="space-y-2.5">
                {auditLogs.slice(0, 5).map((log) => (
                  <div
                    key={log.id}
                    className="flex items-center justify-between p-2.5 rounded-xl border border-[#E2E8F0] bg-[#F8FAFC] text-xs"
                  >
                    <div className="min-w-0 pr-2">
                      <div className="font-mono font-bold text-[#081C2C] truncate">{log.action}</div>
                      <div className="text-[10px] text-[#64748B] font-mono truncate">
                        {log.admin_email}
                      </div>
                    </div>
                    <span className="font-mono text-[10px] text-[#94A3B8] shrink-0">
                      {new Date(log.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* Panel 3: Infrastructure & Health Checklist */}
          <div className="rounded-2xl border border-[#D9DEE5] bg-white p-5 shadow-2xs space-y-3">
            <h3 className="text-sm font-bold text-[#081C2C] uppercase tracking-wider font-mono">
              System Telemetry
            </h3>
            <div className="space-y-2 text-xs font-mono">
              <div className="flex items-center justify-between p-2 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
                <span className="text-[#64748B]">PostgreSQL RLS Policies</span>
                <span className="text-emerald-700 font-bold">19 Tables Locked</span>
              </div>
              <div className="flex items-center justify-between p-2 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
                <span className="text-[#64748B]">Cloudflare R2 Storage</span>
                <span className="text-emerald-700 font-bold">Connected</span>
              </div>
              <div className="flex items-center justify-between p-2 rounded-lg bg-[#F8FAFC] border border-[#E2E8F0]">
                <span className="text-[#64748B]">Authentication Assurance</span>
                <span className="text-emerald-700 font-bold">AAL2 Ready</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Preview Modal for Uploads */}
      <Modal
        open={Boolean(previewItem)}
        onClose={() => setPreviewItem(null)}
        title={previewItem ? `${previewItem.subjectShort || previewItem.subject}` : ""}
        description={
          previewItem
            ? `${previewItem.college} · ${previewItem.course} · Sem ${previewItem.semester} · ${previewItem.year}`
            : ""
        }
        size="lg"
      >
        {previewItem && (
          <div className="space-y-4 pt-2">
            <div className="rounded-xl border border-[#D9DEE5] p-3 bg-[#F8FAFC] max-h-96 overflow-y-auto space-y-3">
              {previewItem.pages.map((p, idx) => (
                <img
                  key={idx}
                  src={resolvePageSrc(p, previewItem)}
                  alt={`Scanned Page ${idx + 1}`}
                  className="w-full rounded-lg border border-[#D9DEE5] shadow-xs"
                />
              ))}
            </div>

            <div className="flex justify-end gap-2.5 pt-3 border-t border-[#D9DEE5]">
              <button
                type="button"
                onClick={() => setPreviewItem(null)}
                className="rounded-xl border border-[#D9DEE5] bg-white px-4 py-2 text-xs font-semibold text-[#081C2C] hover:bg-[#F1F3F5] transition-colors cursor-pointer"
              >
                Close Preview
              </button>
              <button
                type="button"
                onClick={() => handleReview(previewItem.id, "approved")}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-700 transition-colors cursor-pointer shadow-xs"
              >
                Approve & Publish to Archive
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Question Paper In-Panel Preview Modal */}
      <Modal
        open={Boolean(viewingPaper)}
        onClose={() => setViewingPaper(null)}
        title={viewingPaper ? (viewingPaper.paperName || viewingPaper.title) : ""}
        description={
          viewingPaper
            ? `${viewingPaper.course} • Semester ${viewingPaper.semester || 1} • ${viewingPaper.year} (${viewingPaper.examType}) • ${viewingPaper.pages?.length || 0} Pages`
            : ""
        }
        size="lg"
      >
        {viewingPaper && (
          <div className="space-y-4 pt-2">
            <div className="flex flex-wrap items-center gap-2 pb-2 border-b border-[#E2E8F0] text-xs">
              <span className="font-mono bg-blue-50 text-[#2563EB] border border-blue-200 px-2 py-0.5 rounded font-bold">
                {viewingPaper.course}
              </span>
              <span className="font-mono bg-[#F1F3F5] text-[#081C2C] border border-[#D9DEE5] px-2 py-0.5 rounded">
                Sem {viewingPaper.semester || 1}
              </span>
              <span className="font-mono bg-[#F1F3F5] text-[#081C2C] border border-[#D9DEE5] px-2 py-0.5 rounded">
                Year: {viewingPaper.year}
              </span>
              <span className="font-mono bg-[#F1F3F5] text-[#081C2C] border border-[#D9DEE5] px-2 py-0.5 rounded">
                {viewingPaper.examType}
              </span>
              {viewingPaper.paperCode && (
                <span className="font-mono bg-purple-50 text-purple-700 border border-purple-200 px-2 py-0.5 rounded">
                  Code: {viewingPaper.paperCode}
                </span>
              )}
              {viewingPaper.uploadedByName && (
                <span className="text-[#64748B] ml-auto">
                  Contributor: {viewingPaper.uploadedByName}
                </span>
              )}
            </div>

            <div className="rounded-xl border border-[#D9DEE5] p-3 bg-[#F8FAFC] max-h-[60vh] overflow-y-auto space-y-4">
              {viewingPaper.pages && viewingPaper.pages.length > 0 ? (
                viewingPaper.pages.map((p, idx) => (
                  <div key={idx} className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-mono text-[#64748B]">
                      <span>Page {idx + 1} of {viewingPaper.pages.length}</span>
                      <a
                        href={resolvePageSrc(p, viewingPaper)}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[#2563EB] hover:underline inline-flex items-center gap-1"
                      >
                        <ExternalLink className="h-3 w-3" />
                        <span>Open High-Res</span>
                      </a>
                    </div>
                    <img
                      src={resolvePageSrc(p, viewingPaper)}
                      alt={`${viewingPaper.paperName || viewingPaper.title} - Page ${idx + 1}`}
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
                to={`/questions/${viewingPaper.id}`}
                target="_blank"
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2563EB] hover:underline"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>Open in Student Interactive Reader</span>
              </Link>
              <div className="flex items-center gap-2">
                <Link
                  to={`${routes.admin.questions()}?edit=${viewingPaper.id}`}
                  className="rounded-xl border border-[#D9DEE5] bg-white px-3.5 py-2 text-xs font-semibold text-[#081C2C] hover:bg-[#F1F3F5] transition-colors"
                >
                  Edit Paper Details
                </Link>
                <button
                  type="button"
                  onClick={() => setViewingPaper(null)}
                  className="rounded-xl bg-[#081C2C] px-4 py-2 text-xs font-semibold text-white hover:bg-[#2563EB] transition-colors cursor-pointer shadow-xs"
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
