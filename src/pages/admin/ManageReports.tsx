import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlertCircle, Check, CheckCircle2, ExternalLink, Flag, RefreshCw, XCircle } from "lucide-react";
import {
  getIssueReports,
  updateReportStatus,
  type QuestionPaperReport,
} from "@/services/issueReportService";
import { useToast } from "@/components/Toast";
import { logAdminAction } from "@/services/auditService";

export default function ManageReports() {
  const toast = useToast();
  const [reports, setReports] = useState<QuestionPaperReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<"all" | "pending" | "resolved" | "dismissed">("pending");

  const loadData = async () => {
    setLoading(true);
    try {
      const data = await getIssueReports();
      setReports(data);
    } catch {
      toast("Failed to load issue reports", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleStatusChange = async (
    id: string,
    newStatus: "pending" | "resolved" | "dismissed"
  ) => {
    try {
      await updateReportStatus(id, newStatus);
      setReports((prev) =>
        prev.map((r) => (r.id === id ? { ...r, status: newStatus } : r))
      );
      await logAdminAction("REPORT_STATUS_CHANGE", {
        reportId: id,
        newStatus,
      });
      toast(`Report marked as ${newStatus}`);
    } catch {
      toast("Failed to update status", "error");
    }
  };

  const filteredReports = reports.filter((r) => {
    if (filter === "all") return true;
    return r.status === filter;
  });

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-[#D9DEE5] pb-5">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-2xl font-bold tracking-tight text-[#081C2C]">
              Question Paper Reports
            </h1>
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-mono font-bold text-amber-900">
              {reports.filter((r) => r.status === "pending").length} pending
            </span>
          </div>
          <p className="mt-1 text-xs text-[#667085]">
            Issues reported by students regarding missing pages, blurriness, or incorrect examination papers.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={loadData}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#D9DEE5] bg-white px-3 py-2 text-xs font-semibold text-[#081C2C] hover:bg-[#F7F7F4] transition-colors shadow-2xs"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 border-b border-[#D9DEE5] pb-2 text-xs font-mono font-bold">
        {(["pending", "all", "resolved", "dismissed"] as const).map((tab) => (
          <button
            key={tab}
            type="button"
            onClick={() => setFilter(tab)}
            className={`px-3 py-1.5 rounded-lg uppercase tracking-wider transition-colors ${
              filter === tab
                ? "bg-[#081C2C] text-white"
                : "bg-white border border-[#D9DEE5] text-[#667085] hover:text-[#081C2C]"
            }`}
          >
            {tab}
          </button>
        ))}
      </div>

      {/* Reports List */}
      {loading ? (
        <div className="py-12 text-center text-xs text-[#667085] font-mono">
          Loading reports...
        </div>
      ) : filteredReports.length === 0 ? (
        <div className="rounded-2xl border border-[#D9DEE5] bg-white p-12 text-center shadow-paper">
          <CheckCircle2 className="mx-auto h-8 w-8 text-emerald-500 mb-2" />
          <h3 className="text-sm font-bold text-[#081C2C]">No reports found</h3>
          <p className="text-xs text-[#667085] mt-1">
            {filter === "pending"
              ? "All reported issues have been addressed! Great job."
              : `No reports in "${filter}" category.`}
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {filteredReports.map((report) => (
            <div
              key={report.id}
              className="rounded-xl border border-[#D9DEE5] bg-white p-4 sm:p-5 shadow-2xs space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 border-b border-[#D9DEE5]/60 pb-3">
                <div className="flex items-center gap-2">
                  <span className="rounded-md bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-800 border border-amber-200">
                    {report.issue_type}
                  </span>
                  {report.page_number && (
                    <span className="font-mono text-xs font-semibold text-[#2563EB]">
                      Page {report.page_number}
                    </span>
                  )}
                  <span
                    className={`font-mono text-[10px] uppercase font-bold px-2 py-0.5 rounded ${
                      report.status === "pending"
                        ? "bg-amber-100 text-amber-900"
                        : report.status === "resolved"
                        ? "bg-emerald-100 text-emerald-900"
                        : "bg-gray-100 text-gray-700"
                    }`}
                  >
                    {report.status}
                  </span>
                </div>

                <span className="font-mono text-[11px] text-[#667085]">
                  {new Date(report.created_at).toLocaleDateString("en-IN", {
                    day: "2-digit",
                    month: "short",
                    year: "numeric",
                    hour: "2-digit",
                    minute: "2-digit",
                  })}
                </span>
              </div>

              {/* Question Paper Reference */}
              <div className="flex items-center justify-between text-xs">
                <div>
                  <span className="font-mono text-[11px] uppercase text-[#667085] block">
                    Affected Question Paper:
                  </span>
                  <Link
                    to={`/questions/${report.question_paper_id}`}
                    target="_blank"
                    className="inline-flex items-center gap-1 font-bold text-[#081C2C] hover:text-[#2563EB] hover:underline"
                  >
                    <span>{report.question_paper?.title || `Paper ID: ${report.question_paper_id}`}</span>
                    <ExternalLink className="h-3 w-3" />
                  </Link>
                </div>
              </div>

              {/* Message */}
              {report.message && (
                <div className="rounded-lg bg-[#F7F7F4] p-3 text-xs text-[#081C2C] leading-relaxed font-sans">
                  <span className="font-mono text-[10px] text-[#667085] uppercase block mb-0.5">
                    User Message:
                  </span>
                  {report.message}
                </div>
              )}

              {/* Actions */}
              <div className="flex items-center justify-end gap-2 pt-1">
                {report.status !== "resolved" && (
                  <button
                    type="button"
                    onClick={() => handleStatusChange(report.id, "resolved")}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 font-mono text-xs font-bold text-white hover:bg-emerald-700 transition-colors cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" />
                    <span>Mark Resolved</span>
                  </button>
                )}
                {report.status !== "dismissed" && (
                  <button
                    type="button"
                    onClick={() => handleStatusChange(report.id, "dismissed")}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#D9DEE5] px-3 py-1.5 font-mono text-xs font-semibold text-[#667085] hover:bg-[#F7F7F4] hover:text-[#081C2C] transition-colors cursor-pointer"
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    <span>Dismiss</span>
                  </button>
                )}
                {report.status !== "pending" && (
                  <button
                    type="button"
                    onClick={() => handleStatusChange(report.id, "pending")}
                    className="inline-flex items-center gap-1 rounded-lg border border-[#D9DEE5] px-3 py-1.5 font-mono text-xs font-semibold text-[#667085] hover:bg-[#F7F7F4] hover:text-[#081C2C] transition-colors cursor-pointer"
                  >
                    <span>Reopen</span>
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
