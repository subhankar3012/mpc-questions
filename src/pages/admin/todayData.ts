import { supabase } from "@/lib/supabase";
import { ADMIN_BASE_PATH as base } from "@/config/routes";

export const queues = [
  { key: "uploads", label: "Uploads", table: "question_papers", field: "title", path: "/uploads?", action: "Review" },
  { key: "issues", label: "Issues", table: "question_paper_reports", field: "issue_type", path: "/settings?tab=reports&", action: "Check" },
  { key: "messages", label: "Messages", table: "contact_submissions", field: "reason", path: "/settings?tab=contacts&", action: "Read" },
] as const;
export type Queue = typeof queues[number];
export const step = 5;

export async function readQueue(queue: Queue, limit: number) {
  const records: Record<string, string>[] = [];
  let count = 0;
  do {
    const result = await supabase.from(queue.table)
    .select("id,created_at," + queue.field, { count: "exact" })
    .eq("status", queue.key === "messages" ? "unread" : "pending")
    .order("created_at").order("id").range(records.length, limit - 1);
    if (result.error || result.count == null || !result.data) throw new Error(queue.key);
    count = result.count;
    if (!result.data.length && records.length < count) throw new Error(queue.key);
    records.push(...result.data as unknown as Record<string,string>[]);
  } while (records.length < Math.min(count, limit));
  return { count, rows: records.map(row => ({
    id: row.id, queue, time: row.created_at,
    title: (row[queue.field] || queue.label).replace(/_/g," ").replace(/^./, c => c.toUpperCase()),
    url: base + queue.path + "focus=" + encodeURIComponent(row.id),
  })) };
}

export const jobs = [
  { label: "Paper OCR", table: "question_papers", prefix: "ocr", status: "ocr_job_status", path: "/ocr-logs", action: "Open OCR queue" },
  { label: "Syllabus extraction", table: "syllabi", prefix: "extract", status: "extract_status", path: "/syllabus-logs", action: "Open syllabus queue" },
  { label: "Publishing", table: "paper_analysis", prefix: "", status: "status", path: "/content?tab=review", action: "Review publications" },
] as const;

export async function jobHistory(job: typeof jobs[number]) {
  async function latest(success: boolean) {
    const field = job.prefix ? job.prefix + "_updated_at" : "updated_at";
    const query = supabase.from(job.table).select(field).not(field, "is", null);
    if (job.prefix) query.eq("status","approved");
    if (success) query.eq(job.status, job.prefix ? "done" : "published");
    // A first-try success can leave the retry counter at zero.
    else query.or(job.prefix + "_attempts.gt.0," + job.status + ".in.(done,ongoing,failed)");
    const { data, error } = await query.order(field,{ ascending:false }).limit(1);
    if (error) throw error;
    return (data?.[0] as unknown as Record<string,string>)?.[field];
  }
  // A published analysis only proves a database save.
  const [success, attempt] = await Promise.all([latest(true), job.prefix ? latest(false) : undefined]);
  return { success, attempt };
}

export async function publishingTime(event: "attempted" | "deployed") {
  const field = event === "attempted" ? "recorded_at" : "completed_at";
  const query = supabase.from("publishing_events").select(field)
    .eq("event_type", event).not(field, "is", null);
  if (event === "deployed") query.not("deployment_id", "is", null);
  const {data, error} = await query.order(field, {ascending:false}).limit(1);
  if (error) throw error;
  const value = (data?.[0] as unknown as Record<string,string>)?.[field];
  if (value && !Number.isFinite(Date.parse(value))) throw new Error("Invalid event time");
  return value;
}

export async function activity() {
  const {data,error} = await supabase.from("admin_audit_logs")
    .select("id,action,admin_email,created_at").order("created_at",{ascending:false}).limit(60);
  if(error) throw error;
  const events = [];
  const groups = new Map<string,{count:number}>();
  for (const row of data ?? []) {
    const login = row.action === "AUTH_LOGIN_SUCCESS";
    const group = row.admin_email + new Date(row.created_at).toLocaleDateString("en-CA");
    const previous = login && groups.get(group);
    if (previous) { previous.count++; continue; }
    const priority = /FAIL|DENIED|BLOCK/.test(row.action) ? 0 :
      /DELETE|REVOKE|PASSWORD|MFA|SECURITY|ROLE|SETTING|PUBLISH|REJECT|APPROV|EXPORT/.test(row.action) ? 1 : login ? 3 : 2;
    const label = login ? "Login successful" : row.action === "AUTH_LOGIN_FAILED" ? "Login failed" :
      row.action === "PAPER_DELETE" ? "Paper deletion" : String(row.action).replace(/_/g," ").toLowerCase().replace(/^./, c=>c.toUpperCase());
    const event = { ...row, label, priority, count:1 };
    if(login) groups.set(group,event);
    events.push(event);
  }
  return events.sort((a,b)=>a.priority-b.priority).slice(0,6);
}
