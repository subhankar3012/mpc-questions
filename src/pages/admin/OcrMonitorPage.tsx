import { JobBadge } from "@/components/admin/AdminUI";
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  ExternalLink,
  RefreshCw,
  RotateCcw,
  Search,
  Sparkles,
  XCircle,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ErrorState, Skeleton } from "@/components/States";
import { useToast } from "@/components/Toast";
import { supabase } from "@/lib/supabase";
import { cn } from "@/utils/cn";
import { AdminHeading } from "./AdminLayout";

type JobStatus = "pending" | "ongoing" | "done" | "failed";
type FilterTab = "all" | JobStatus;

const PAGE_SIZE = 25;

interface QueueSummaryRow {
  ocr_job_status: JobStatus;
  total_papers: number;
}

interface OcrPaperLogRow {
  id: string;
  slug: string;
  title: string;
  paper_code: string | null;
  ocr_status: string | null;
  ocr_job_status: JobStatus;
  ocr_attempts: number;
  ocr_model_used: string | null;
  ocr_tokens_total: number;
  ocr_remark: string | null;
  ocr_error: string | null;
  next_retry_at: string | null;
  ocr_updated_at: string | null;
}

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

function getActorLabel(ocrStatus: string | null, modelUsed: string | null): string {
  if (ocrStatus === "admin_verified") return "Admin verified";
  if (modelUsed) return "OCR Cron Worker";
  if (ocrStatus === "auto_extracted") return "Auto extracted";
  return "Queued";
}

export default function OcrMonitorPage() {
  const toast = useToast();

  const [summary, setSummary] = useState<QueueSummaryRow[]>([]);
  const [rows, setRows] = useState<OcrPaperLogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [autoRefresh, setAutoRefresh] = useState(true);

  const [filterTab, setFilterTab] = useState<FilterTab>("all");
  const [searchTerm, setSearchTerm] = useState("");
  const [requeueingId, setRequeueingId] = useState<string | null>(null);

  const [page, setPage] = useState(1);
  const [matches, setMatches] = useState(0);
  const [query, setQuery] = useState("");
  const [oldest, setOldest] = useState(false);
  const [recent, setRecent] = useState<Pick<OcrPaperLogRow, "ocr_job_status" | "ocr_model_used" | "ocr_status" | "ocr_tokens_total">[]>([]);
  const [ongoingRows, setOngoing] = useState<Pick<OcrPaperLogRow, "id" | "title" | "ocr_remark" | "ocr_updated_at">[]>([]);
  const [latestCompleted, setLatest] = useState<Pick<OcrPaperLogRow, "title" | "slug" | "ocr_model_used" | "ocr_updated_at"> | null>(null);
  const request = useRef(0);

  useEffect(() => {
    if (query === searchTerm.trim()) return;
    const timer = window.setTimeout(() => {
      setQuery(searchTerm.trim());
      setPage(1);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [searchTerm, query]);

  const fetchQueueData = useCallback(async () => {
    const version = ++request.current;
    setRefreshing(true);
    try {
      const start = (page - 1) * PAGE_SIZE;
      const logs = supabase.from("question_papers")
        .select("id,slug,title,paper_code,ocr_status,ocr_job_status,ocr_attempts,ocr_model_used,ocr_tokens_total,ocr_remark,ocr_error,next_retry_at,ocr_updated_at", {count:"exact"})
        .eq("status", "approved");
      if (filterTab !== "all") logs.eq("ocr_job_status", filterTab);
      if (query) {
        const pattern = JSON.stringify("%" + query.replace(/[\\%_*]/g, "\\$&") + "%");
        logs.or(["title","slug","paper_code","ocr_model_used","ocr_remark","ocr_error"]
          .map(field => field + ".ilike." + pattern).join(","));
      }
      const [totals, result, models, running, completed] = await Promise.all([
        supabase.from("v_ocr_queue_summary").select("ocr_job_status,total_papers"),
        logs.order(oldest ? "created_at" : "ocr_updated_at", {ascending:oldest, nullsFirst:false})
          .order("id").range(start, start + PAGE_SIZE - 1),
        supabase.from("question_papers").select("ocr_job_status,ocr_status,ocr_model_used,ocr_tokens_total")
          .eq("status","approved").order("ocr_updated_at",{ascending:false,nullsFirst:false}).order("id").limit(200),
        supabase.from("question_papers").select("id,title,ocr_remark,ocr_updated_at")
          .eq("status","approved").eq("ocr_job_status","ongoing").order("ocr_updated_at").limit(5),
        supabase.from("question_papers").select("title,slug,ocr_model_used,ocr_updated_at")
          .eq("status","approved").eq("ocr_job_status","done").not("ocr_updated_at","is",null)
          .order("ocr_updated_at",{ascending:false}).order("id").limit(1),
      ]);
      if (request.current !== version) return;
      for (const res of [totals,result,models,running,completed]) if (res.error) throw res.error;
      if (result.count == null || (!totals.data?.length && result.count > 0))
        throw new Error("Queue totals unavailable. Retry to refresh.");
      const pages = Math.max(1, Math.ceil(result.count / PAGE_SIZE));
      if (page > pages) { setPage(pages); return; }
      setSummary(totals.data ?? []);
      setRows(result.data ?? []);
      setRecent(models.data ?? []);
      setOngoing(running.data ?? []);
      setLatest(completed.data?.[0] ?? null);
      setMatches(result.count);
      setLastSyncedAt(new Date());
      setError(null);
    } catch (err: any) {
      if (request.current === version) setError(err?.message || "Could not load OCR queue logs.");
    } finally {
      if (request.current === version) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [filterTab, query, page, oldest]);

  useEffect(() => {
    void fetchQueueData();
    return () => { request.current++; };
  }, [fetchQueueData]);

  useEffect(() => {
    if (!autoRefresh) return;
    const timer = window.setInterval(() => {
      void fetchQueueData();
    }, 15000);
    return () => window.clearInterval(timer);
  }, [autoRefresh, fetchQueueData]);

  const counts = useMemo(() => {
    const map: Record<JobStatus, number> = {
      done: 0,
      ongoing: 0,
      pending: 0,
      failed: 0,
    };
    for (const s of summary) {
      if (s.ocr_job_status in map) map[s.ocr_job_status] = Number(s.total_papers);
    }
    return map;
  }, [summary]);

  const totalApproved = counts.done + counts.ongoing + counts.pending + counts.failed;
  const donePct = totalApproved > 0 ? Math.round((counts.done / totalApproved) * 100) : 0;

  const modelBreakdown = useMemo(() => {
    const agg = new Map<string, { model: string; count: number; tokens: number }>();
    for (const r of recent) {
      if (r.ocr_job_status !== "done" && !r.ocr_model_used) continue;
      const key =
        r.ocr_model_used ||
        (r.ocr_status === "admin_verified" ? "Admin verified (existing)" : "Existing OCR");
      const prev = agg.get(key) || { model: key, count: 0, tokens: 0 };
      prev.count += 1;
      prev.tokens += Number(r.ocr_tokens_total || 0);
      agg.set(key, prev);
    }
    return Array.from(agg.values()).sort((a, b) => b.count - a.count);
  }, [recent]);

  const handleRequeue = async (row: OcrPaperLogRow) => {
    setRequeueingId(row.id);
    try {
      const { data: changed, error: updateErr } = await supabase
        .from("question_papers")
        .update({
          ocr_job_status: "pending",
          ocr_attempts: 0,
          ocr_error: null,
          next_retry_at: null,
          ocr_remark: "Pending: manually re-queued from Admin OCR Monitor",
          ocr_updated_at: new Date().toISOString(),
        })
        .eq("id", row.id)
        .eq("status", "approved")
        .eq("ocr_job_status", "failed")
        .or("ocr_status.is.null,ocr_status.neq.admin_verified")
        .or("extracted_questions_html.is.null,extracted_questions_html.eq.")
        .or("ocr_text.is.null,ocr_text.eq.")
        .select("id").maybeSingle();

      if (updateErr) throw updateErr;
      if (!changed) throw new Error("Paper already changed or has protected text. Refresh the queue.");
      toast(`Re-queued "${row.title}" for OCR`, "info");
      await fetchQueueData();
    } catch (err: any) {
      toast(err?.message || "Failed to re-queue paper.", "error");
    } finally {
      setRequeueingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <AdminHeading
          title="OCR queue & live logs"
          description="Check approved papers, job updates and retry states."
        />

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setAutoRefresh((v) => !v)}
            className={cn(
              "inline-flex h-11 items-center gap-1.5 rounded-[8px] border px-3 text-[11px] font-medium transition-colors cursor-pointer",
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
            onClick={() => void fetchQueueData()}
            disabled={refreshing}
            className="inline-flex h-11 items-center gap-1.5 rounded-[8px] border border-[#D9DEE5] bg-white px-3 text-[11px] font-medium text-[#0F172A] hover:border-[#94A3B8] transition-colors cursor-pointer disabled:opacity-60"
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
        <ErrorState
          title="Could not load OCR queue"
          message={error}
          onRetry={() => void fetchQueueData()}
        />
      ) : (
        <>
          {/* Summary KPI Cards */}
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {[
              {
                key: "done" as FilterTab,
                label: "Done",
                value: counts.done,
                sub: `${donePct}% of ${totalApproved} approved`,
                icon: CheckCircle2,
                accent: "text-emerald-700",
              },
              {
                key: "ongoing" as FilterTab,
                label: "Running",
                value: counts.ongoing,
                sub: ongoingRows.length > 0 ? "Processing right now" : "No running jobs recorded",
                icon: Activity,
                accent: "text-blue-700",
              },
              {
                key: "pending" as FilterTab,
                label: "Pending",
                value: counts.pending,
                sub: "Awaiting processing",
                icon: Clock,
                accent: "text-amber-700",
              },
              {
                key: "failed" as FilterTab,
                label: "Failed",
                value: counts.failed,
                sub: counts.failed > 0 ? "Needs review / re-queue" : "No failed jobs recorded",
                icon: XCircle,
                accent: "text-red-700",
              },
            ].map((card) => {
              const Icon = card.icon;
              const active = filterTab === card.key;
              return (
                <button
                  key={card.key}
                  type="button"
                  onClick={() => { setFilterTab((prev) => (prev === card.key ? "all" : card.key)); setPage(1); }}
                  className={cn(
                    "rounded-[12px] border bg-white p-4 text-left transition-colors cursor-pointer",
                    active ? "border-[#081C2C]" : "border-[#D9DEE5] hover:border-[#94A3B8]"
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] text-[#64748B]">
                      {card.label}
                    </span>
                    <Icon className={cn("h-4 w-4", card.accent)} strokeWidth={1.5} />
                  </div>
                  <div className="mt-2 font-mono text-2xl font-semibold tabular-nums text-[#0F172A]">
                    {card.value}
                  </div>
                  <p className="mt-1 text-xs text-[#64748B] truncate">{card.sub}</p>
                </button>
              );
            })}
          </div>

          {/* Current Worker Activity Panel */}
          <section className="rounded-[12px] border border-[#D9DEE5] bg-white p-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2">
                <Sparkles className="h-4 w-4 text-[#0F172A]" strokeWidth={1.5} />
                <h2 className="text-sm font-medium text-[#0F172A]">
                  {ongoingRows.length > 0 ? "Currently processing (up to 5 shown)" : "Worker status"}
                </h2>
              </div>
              <span className="text-[11px] text-[#64748B]">
                Last synced: {lastSyncedAt ? formatIst(lastSyncedAt.toISOString()) : "-"}
              </span>
            </div>

            {ongoingRows.length > 0 ? (
              <div className="mt-3 space-y-2">
                {ongoingRows.map((row) => (
                  <div
                    key={row.id}
                    className="flex flex-col gap-1 rounded-[8px] border border-blue-200 bg-blue-50/70 px-3 py-2 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-[#0F172A]">{row.title}</p>
                      <p className="truncate text-[11px] text-blue-700">
                        {row.ocr_remark || "Ongoing: extracting scan pages..."}
                      </p>
                    </div>
                    <span className="shrink-0 text-[11px] text-[#475569]">
                      Updated {formatIst(row.ocr_updated_at)}
                    </span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-xs leading-relaxed text-[#475569]">
                No running jobs recorded.{" "}
                {latestCompleted ? (
                  <>
                    Latest completed:{" "}
                    <Link
                      to={`/questions/${latestCompleted.slug}`}
                      className="font-medium text-[#0F172A] underline"
                    >
                      {latestCompleted.title}
                    </Link>{" "}
                    <span className="text-[#64748B]">
                      ({formatIst(latestCompleted.ocr_updated_at)}
                      {latestCompleted.ocr_model_used ? ` · ${latestCompleted.ocr_model_used}` : ""})
                    </span>
                  </>
                ) : (
                  "No dated completions recorded."
                )}
              </p>
            )}

            {/* Progress Bar */}
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#F1F3F5]">
              <div
                className="h-full bg-[#081C2C] transition-all duration-300"
                style={{ width: `${donePct}%` }}
              />
            </div>
          </section>

          {/* Model Breakdown */}
          {modelBreakdown.length > 0 && (
            <section className="rounded-[12px] border border-[#D9DEE5] bg-white p-4">
              <h2 className="text-sm font-medium text-[#0F172A]">Model &amp; source breakdown · Recent 200 only</h2>
              <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {modelBreakdown.map((m) => (
                  <div
                    key={m.model}
                    className="rounded-[8px] border border-[rgba(8,28,44,0.08)] bg-[#F7F7F4] px-3 py-2"
                  >
                    <p className="truncate text-[11px] font-medium text-[#0F172A]" title={m.model}>
                      {m.model}
                    </p>
                    <p className="mt-0.5 font-mono text-xs tabular-nums text-[#475569]">
                      {m.count} paper{m.count === 1 ? "" : "s"}
                      {m.tokens > 0 ? ` · ${m.tokens.toLocaleString("en-IN")} tok` : ""}
                    </p>
                  </div>
                ))}
              </div>
            </section>
          )}

          {/* Filter & Search Bar */}
          <div className="flex flex-col gap-3 rounded-[12px] border border-[#D9DEE5] bg-white p-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap gap-1.5">
              {(["all", "ongoing", "pending", "done", "failed"] as FilterTab[]).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => { setFilterTab(tab); setPage(1); }}
                  aria-pressed={filterTab === tab}
              className="workspace-filter"
                >
                  {tab === "ongoing" ? "Running" : tab.charAt(0).toUpperCase() + tab.slice(1)}
                </button>
              ))}
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#64748B]" />
              <input
                type="text"
                aria-label="Search OCR logs" maxLength={100}
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search title, code, model or error"
                className="h-11 w-full rounded-[8px] border border-[#D9DEE5] bg-[#F7F7F4] pl-8 pr-3 text-xs text-[#0F172A] placeholder:text-[#64748B] focus:border-[#081C2C] focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <nav aria-label="OCR pages" className="flex flex-wrap items-center gap-2 text-xs">
            <span aria-live="polite">{matches} {matches === 1 ? "match" : "matches"} · Page {page} of {Math.max(1, Math.ceil(matches / PAGE_SIZE))}</span>
            <button className="workspace-filter" aria-pressed={oldest} onClick={() => { setOldest(!oldest); setPage(1); }}>
              {oldest ? "Oldest uploads first" : "Latest updates first"}
            </button>
            <button className="workspace-filter disabled:opacity-50" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</button>
            <button className="workspace-filter disabled:opacity-50" disabled={page * PAGE_SIZE >= matches} onClick={() => setPage(page + 1)}>Next</button>
          </nav>
          {/* Audit Table */}
          <div className="overflow-hidden rounded-[12px] border border-[#D9DEE5] bg-white">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-[#D9DEE5] bg-[#F7F7F4] text-[11px] text-[#64748B]">
                    <th className="px-4 py-2.5 font-medium">Paper</th>
                    <th className="px-3 py-2.5 font-medium">Status</th>
                    <th className="px-3 py-2.5 font-medium">Actor / source</th>
                    <th className="px-3 py-2.5 font-medium">Model</th>
                    <th className="px-3 py-2.5 font-medium">Tokens / try</th>
                    <th className="px-3 py-2.5 font-medium">Updated (IST)</th>
                    <th className="px-4 py-2.5 font-medium">Remark / error</th>
                    <th className="px-3 py-2.5 font-medium text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[rgba(8,28,44,0.06)]">
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="px-4 py-10 text-center text-xs text-[#64748B]">
                        No matching OCR rows found.
                      </td>
                    </tr>
                  ) : (
                    rows.map((row) => {
                      const actor = getActorLabel(row.ocr_status, row.ocr_model_used);
                      const canRequeue =
                        row.ocr_job_status === "failed" && row.ocr_status !== "admin_verified";
                      return (
                        <tr key={row.id} className="hover:bg-[#F7F7F4]/60 transition-colors">
                          <td className="max-w-[240px] px-4 py-3 align-top">
                            <Link
                              to={`/questions/${row.slug}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 font-medium text-[#0F172A] hover:underline"
                            >
                              <span className="truncate max-w-[210px]" title={row.title}>
                                {row.title}
                              </span>
                              <ExternalLink className="h-3 w-3 shrink-0 text-[#64748B]" />
                            </Link>
                            <div className="mt-0.5 truncate font-mono text-[11px] text-[#64748B]">
                              {row.paper_code}
                            </div>
                          </td>
                          <td className="px-3 py-3 align-top">
                            <JobBadge status={row.ocr_job_status} />
                          </td>
                          <td className="px-3 py-3 align-top text-[#334155]">
                            <div>{actor}</div>
                            <div className="text-[11px] text-[#64748B]">
                              {row.ocr_status || "pending"}
                            </div>
                          </td>
                          <td className="max-w-[160px] px-3 py-3 align-top text-[11px] text-[#0F172A]">
                            <span className="block truncate" title={row.ocr_model_used || "-"}>
                              {row.ocr_model_used || "-"}
                            </span>
                          </td>
                          <td className="px-3 py-3 align-top font-mono text-[11px] tabular-nums text-[#334155]">
                            <div>
                              {row.ocr_tokens_total > 0
                                ? `${row.ocr_tokens_total.toLocaleString("en-IN")} tok`
                                : "-"}
                            </div>
                            <div className="text-[11px] text-[#64748B]">
                              try: {row.ocr_attempts}
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-3 py-3 align-top font-mono text-[11px] tabular-nums text-[#475569]">
                            <div>{formatIst(row.ocr_updated_at)}</div>
                            {row.next_retry_at && (
                              <div className="text-[11px] text-amber-700">
                                retry: {formatIst(row.next_retry_at)}
                              </div>
                            )}
                          </td>
                          <td className="max-w-[260px] px-4 py-3 align-top text-[11px] text-[#334155]">
                            <p className="line-clamp-2" title={row.ocr_remark || ""}>
                              {row.ocr_remark || "-"}
                            </p>
                            {row.ocr_error && (
                              <p
                                className="mt-1 inline-flex items-start gap-1 text-[11px] text-red-700"
                                title={row.ocr_error}
                              >
                                <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" />
                                <span className="line-clamp-2">{row.ocr_error}</span>
                              </p>
                            )}
                          </td>
                          <td className="px-3 py-3 align-top text-right">
                            {canRequeue ? (
                              <button
                                type="button"
                                disabled={requeueingId !== null || refreshing}
                                onClick={() => void handleRequeue(row)}
                                className="inline-flex h-11 items-center gap-1 rounded-[6px] border border-[#D9DEE5] bg-white px-2 text-[11px] font-medium text-[#0F172A] hover:border-[#081C2C] transition-colors cursor-pointer disabled:opacity-50"
                              >
                                <RotateCcw className="h-3 w-3" />
                                <span>Re-queue</span>
                              </button>
                            ) : (
                              <span className="text-[11px] text-[#94A3B8]">-</span>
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
