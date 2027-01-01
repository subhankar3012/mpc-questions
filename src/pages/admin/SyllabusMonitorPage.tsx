import {
  Activity,
  AlertTriangle,
  BookOpen,
  CheckCircle2,
  Clock,
  ExternalLink,
  RefreshCw,
  RotateCcw,
  Search,
  XCircle,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ErrorState, Skeleton } from "@/components/States";
import { useToast } from "@/components/Toast";
import { supabase } from "@/lib/supabase";
import { cn } from "@/utils/cn";
import { AdminHeading } from "./AdminLayout";

type ExtractStatus = "pending" | "ongoing" | "done" | "failed";
type FilterTab = "all" | ExtractStatus;

interface SummaryRow {
  extract_status: ExtractStatus;
  total_syllabi: number;
  total_pages: number;
  total_chars: number;
  with_errors: number;
  last_updated_at: string | null;
}

interface SyllabusLogRow {
  id: string;
  slug: string;
  title: string;
  regulation_year: string;
  extract_status: ExtractStatus;
  extract_attempts: number;
  extract_pages: number;
  extract_chars: number;
  extract_remark: string | null;
  extract_error: string | null;
  extract_updated_at: string | null;
}

const STATUS_BADGE: Record<ExtractStatus, { label: string; cls: string }> = {
  done: { label: "Done", cls: "border-emerald-200 bg-emerald-50 text-emerald-700" },
  ongoing: { label: "Ongoing", cls: "border-blue-200 bg-blue-50 text-blue-700" },
  pending: { label: "Pending", cls: "border-amber-200 bg-amber-50 text-amber-700" },
  failed: { label: "Failed", cls: "border-red-200 bg-red-50 text-red-700" },
};

function formatIst(ts: string | null): string {
  if (!ts) return "-";
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return "-";
  return d.toLocaleString("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

export default function SyllabusMonitorPage() {
  const toast = useToast();
  const [summary, setSummary] = useState<SummaryRow[]>([]);
  const [rows, setRows] = useState<SyllabusLogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [filterTab, setFilterTab] = useState<FilterTab>("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [requeueingId, setRequeueingId] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);

  const fetchData = useCallback(async (silent = false) => {
    if (silent) setRefreshing(true);
    else setLoading(true);
    setError(null);
    try {
      const [sumRes, rowRes] = await Promise.all([
        supabase.from("v_syllabus_extract_summary").select("*"),
        supabase
          .from("syllabi")
          .select(
            "id,slug,title,regulation_year,extract_status,extract_attempts,extract_pages,extract_chars,extract_remark,extract_error,extract_updated_at"
          )
          .eq("status", "approved")
          .eq("is_active", true)
          .order("extract_updated_at", { ascending: false, nullsFirst: false })
          .limit(200),
      ]);
      if (rowRes.error) throw rowRes.error;
      setSummary((sumRes.data || []) as SummaryRow[]);
      setRows((rowRes.data || []) as SyllabusLogRow[]);
      setLastSyncedAt(new Date());
    } catch (err: any) {
      setError(err?.message || "Could not load syllabus extraction queue.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void fetchData(false);
  }, [fetchData]);

  useEffect(() => {
    if (!autoRefresh) return;
    const t = window.setInterval(() => void fetchData(true), 15000);
    return () => window.clearInterval(t);
  }, [autoRefresh, fetchData]);

  const counts = useMemo(() => {
    const map: Record<ExtractStatus, number> = { done: 0, ongoing: 0, pending: 0, failed: 0 };
    if (summary.length > 0) {
      for (const s of summary) {
        if (s.extract_status in map) map[s.extract_status] = Number(s.total_syllabi || 0);
      }
    } else {
      for (const r of rows) {
        if (r.extract_status in map) map[r.extract_status] += 1;
      }
    }
    return map;
  }, [summary, rows]);

  const totalPages = useMemo(
    () => summary.reduce((acc, s) => acc + Number(s.total_pages || 0), 0),
    [summary]
  );
  const totalSyllabi = counts.done + counts.ongoing + counts.pending + counts.failed;
  const donePct = totalSyllabi > 0 ? Math.round((counts.done / totalSyllabi) * 100) : 0;
  const ongoingRows = useMemo(() => rows.filter((r) => r.extract_status === "ongoing"), [rows]);

  const filteredRows = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return rows.filter((r) => {
      if (filterTab !== "all" && r.extract_status !== filterTab) return false;
      if (!q) return true;
      return (
        r.title.toLowerCase().includes(q) ||
        r.slug.toLowerCase().includes(q) ||
        (r.extract_remark || "").toLowerCase().includes(q) ||
        (r.extract_error || "").toLowerCase().includes(q)
      );
    });
  }, [rows, filterTab, searchTerm]);

  const handleRequeue = async (row: SyllabusLogRow) => {
    setRequeueingId(row.id);
    try {
      const { error: upErr } = await supabase
        .from("syllabi")
        .update({
          extract_status: "pending",
          extract_attempts: 0,
          extract_error: null,
          extract_remark: "Pending: manually re-queued from Admin Syllabus Monitor",
          extract_updated_at: new Date().toISOString(),
        })
        .eq("id", row.id);
      if (upErr) throw upErr;
      toast(`Re-queued "${row.slug}" for extraction`, "info");
      await fetchData(true);
    } catch (err: any) {
      toast(err?.message || "Failed to re-queue syllabus.", "error");
    } finally {
      setRequeueingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <AdminHeading
          title="Syllabus extraction queue & logs"
          description="Monitor the row-by-row Python PyMuPDF extractor (zero API cost, 1 syllabus PDF at a time, auto-sleep when idle)."
        />
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setAutoRefresh((v) => !v)}
            className={cn(
              "inline-flex h-9 items-center gap-1.5 rounded-[8px] border px-3 font-mono text-[11px] font-medium cursor-pointer",
              autoRefresh
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-[#D9DEE5] bg-white text-[#475569]"
            )}
          >
            <Activity className="h-3.5 w-3.5" strokeWidth={1.5} />
            <span>{autoRefresh ? "Auto-refresh: 15s" : "Auto-refresh: Off"}</span>
          </button>
          <button
            type="button"
            onClick={() => void fetchData(true)}
            disabled={refreshing}
            className="inline-flex h-9 items-center gap-1.5 rounded-[8px] border border-[#D9DEE5] bg-white px-3 font-mono text-[11px] font-medium text-[#0F172A] hover:border-[#94A3B8] cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={cn("h-3.5 w-3.5", refreshing && "animate-spin")} strokeWidth={1.5} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 rounded-[12px]" />
          ))}
        </div>
      ) : error ? (
        <ErrorState title="Could not load syllabus queue" message={error} onRetry={() => void fetchData(false)} />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              { key: "done" as FilterTab, label: "Done", value: counts.done, sub: `${donePct}% (${totalPages.toLocaleString("en-IN")} pages)`, icon: CheckCircle2, accent: "text-emerald-700" },
              { key: "ongoing" as FilterTab, label: "Ongoing", value: counts.ongoing, sub: ongoingRows.length > 0 ? "Extracting right now" : "Idle", icon: Activity, accent: "text-blue-700" },
              { key: "pending" as FilterTab, label: "Pending", value: counts.pending, sub: "Queued (1 PDF at a time)", icon: Clock, accent: "text-amber-700" },
              { key: "failed" as FilterTab, label: "Failed", value: counts.failed, sub: counts.failed > 0 ? "Needs review / re-queue" : "Zero failures", icon: XCircle, accent: "text-red-700" },
            ].map((c) => {
              const Icon = c.icon;
              return (
                <button
                  key={c.key}
                  type="button"
                  onClick={() => setFilterTab((prev) => (prev === c.key ? "all" : c.key))}
                  className={cn(
                    "rounded-[12px] border bg-white p-4 text-left cursor-pointer transition-colors",
                    filterTab === c.key ? "border-[#081C2C]" : "border-[#D9DEE5] hover:border-[#94A3B8]"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] uppercase tracking-wider text-[#64748B]">{c.label}</span>
                    <Icon className={cn("h-4 w-4", c.accent)} strokeWidth={1.5} />
                  </div>
                  <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#0F172A]">{c.value}</div>
                  <p className="mt-1 truncate text-xs text-[#64748B]">{c.sub}</p>
                </button>
              );
            })}
          </div>

          <section className="rounded-[12px] border border-[#D9DEE5] bg-white p-4">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <BookOpen className="h-4 w-4 text-[#0F172A]" strokeWidth={1.5} />
                <span className="text-sm font-medium text-[#0F172A]">
                  {ongoingRows.length > 0 ? `Extracting: ${ongoingRows[0].title}` : "Python worker status: idle / ready"}
                </span>
              </div>
              <span className="font-mono text-[11px] text-[#64748B]">
                Synced {lastSyncedAt ? formatIst(lastSyncedAt.toISOString()) : "-"}
              </span>
            </div>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#F1F3F5]">
              <div className="h-full bg-[#081C2C] transition-all duration-300" style={{ width: `${donePct}%` }} />
            </div>
          </section>

          <div className="flex flex-col gap-3 rounded-[12px] border border-[#D9DEE5] bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-1.5">
              {(["all", "ongoing", "pending", "done", "failed"] as FilterTab[]).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setFilterTab(tab)}
                  className={cn(
                    "h-8 rounded-[8px] border px-2.5 font-mono text-[11px] font-medium capitalize cursor-pointer",
                    filterTab === tab
                      ? "border-[#081C2C] bg-[#081C2C] text-white"
                      : "border-[#D9DEE5] bg-white text-[#475569]"
                  )}
                >
                  {tab}
                </button>
              ))}
            </div>
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search syllabus, slug, remark..."
                className="h-8 w-full rounded-[8px] border border-[#D9DEE5] bg-[#F7F7F4] pl-8 pr-3 text-xs text-[#0F172A] focus:border-[#081C2C] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="overflow-hidden rounded-[12px] border border-[#D9DEE5] bg-white">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#D9DEE5] bg-[#F7F7F4] font-mono text-[11px] uppercase tracking-wider text-[#64748B]">
                    <th className="px-4 py-2.5 font-medium">Syllabus</th>
                    <th className="px-3 py-2.5 font-medium">Status</th>
                    <th className="px-3 py-2.5 font-medium">Pages / Chars</th>
                    <th className="px-3 py-2.5 font-medium">Attempts</th>
                    <th className="px-3 py-2.5 font-medium">Updated (IST)</th>
                    <th className="px-4 py-2.5 font-medium">Remark / Error</th>
                    <th className="px-3 py-2.5 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[rgba(8,28,44,0.06)]">
                  {filteredRows.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-10 text-center text-xs text-[#64748B]">
                        No matching syllabus rows found.
                      </td>
                    </tr>
                  ) : (
                    filteredRows.map((row) => {
                      const badge = STATUS_BADGE[row.extract_status] || STATUS_BADGE.pending;
                      const canRequeue = row.extract_status === "failed" || Boolean(row.extract_error);
                      return (
                        <tr key={row.id} className="hover:bg-[#F7F7F4]/60 transition-colors">
                          <td className="max-w-[260px] px-4 py-3 align-top">
                            <Link
                              to={`/syllabus/${row.slug}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-medium text-[#0F172A] hover:underline"
                            >
                              <span className="truncate max-w-[220px]" title={row.title}>{row.title}</span>
                              <ExternalLink className="h-3 w-3 shrink-0 text-[#64748B]" />
                            </Link>
                            <div className="mt-0.5 font-mono text-[10px] text-[#64748B]">Reg {row.regulation_year}</div>
                          </td>
                          <td className="px-3 py-3 align-top">
                            <span className={cn("inline-flex rounded-[6px] border px-2 py-0.5 font-mono text-[10px] font-medium", badge.cls)}>
                              {badge.label}
                            </span>
                          </td>
                          <td className="px-3 py-3 align-top font-mono text-[11px] tabular-nums text-[#334155]">
                            <div>{row.extract_pages > 0 ? `${row.extract_pages} p` : "-"}</div>
                            <div className="text-[10px] text-[#64748B]">
                              {row.extract_chars > 0 ? `${row.extract_chars.toLocaleString("en-IN")} ch` : "-"}
                            </div>
                          </td>
                          <td className="px-3 py-3 align-top font-mono text-[11px] tabular-nums text-[#475569]">
                            {row.extract_attempts}
                          </td>
                          <td className="whitespace-nowrap px-3 py-3 align-top font-mono text-[11px] tabular-nums text-[#475569]">
                            {formatIst(row.extract_updated_at)}
                          </td>
                          <td className="max-w-[260px] px-4 py-3 align-top text-[11px] text-[#334155]">
                            <p className="line-clamp-2">{row.extract_remark || "-"}</p>
                            {row.extract_error && (
                              <p className="mt-1 inline-flex items-start gap-1 text-[10px] text-red-700">
                                <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                                <span className="line-clamp-2">{row.extract_error}</span>
                              </p>
                            )}
                          </td>
                          <td className="px-3 py-3 align-top text-right">
                            {canRequeue ? (
                              <button
                                type="button"
                                disabled={requeueingId === row.id}
                                onClick={() => void handleRequeue(row)}
                                className="inline-flex h-7 items-center gap-1 rounded-[6px] border border-[#D9DEE5] bg-white px-2 font-mono text-[10px] font-medium text-[#0F172A] hover:border-[#081C2C] cursor-pointer disabled:opacity-50"
                              >
                                <RotateCcw className="h-3 w-3" />
                                <span>Re-queue</span>
                              </button>
                            ) : (
                              <span className="font-mono text-[10px] text-[#94A3B8]">-</span>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
