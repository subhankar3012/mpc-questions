import { supabase } from "@/lib/supabase";
import { WORKER_URL } from "@/services/storageService";
import { isUuid } from "@/lib/uuid";
import { fetchWithTimeout } from "@/utils/fetchWithTimeout";

export interface IssueReportPayload {
  questionPaperId: string;
  pageNumber?: number;
  issueType: string;
  message?: string;
  turnstileToken?: string;
}

export interface QuestionPaperReport {
  id: string;
  question_paper_id: string;
  page_number: number | null;
  issue_type: string;
  message: string | null;
  status: "pending" | "resolved" | "dismissed";
  created_at: string;
  question_paper?: {
    id: string;
    title: string;
    exam_year?: number;
    year?: number;
    exam_type: string;
    departments?: { short_name: string; name: string };
    courses?: { short_name: string; name: string };
  };
}

export const ISSUE_TYPES = [
  "Page missing",
  "Blurry page",
  "Wrong question paper",
  "Wrong course/semester",
  "Wrong year/exam type",
  "Download problem",
  "Other",
] as const;

export type IssueType = (typeof ISSUE_TYPES)[number];

export async function submitIssueReport(payload: IssueReportPayload): Promise<{ success: boolean }> {
  if (!payload.questionPaperId) {
    throw new Error("Question paper ID is required.");
  }
  if (!isUuid(payload.questionPaperId)) {
    throw new Error("Invalid question paper reference.");
  }
  if (!payload.issueType) {
    throw new Error("Please select an issue type.");
  }

  // Validate and sanitize issue type
  const cleanIssueType = (payload.issueType || "").trim().slice(0, 50);
  if (!cleanIssueType) {
    throw new Error("Please select a valid issue type.");
  }

  // Sanitize and limit message to 500 characters
  const cleanMessage = payload.message ? payload.message.trim().slice(0, 500) : null;

  const res = await fetchWithTimeout(`${WORKER_URL}/api/public/report`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      questionPaperId: payload.questionPaperId,
      issueType: cleanIssueType,
      pageNumber:
        typeof payload.pageNumber === "number" && payload.pageNumber > 0 && payload.pageNumber <= 50
          ? Math.floor(payload.pageNumber)
          : undefined,
      message: cleanMessage,
      turnstileToken: payload.turnstileToken || "",
    }),
  });

  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data?.success) {
    throw new Error(data?.error || data?.message || "Failed to submit issue report.");
  }

  return { success: true };
}

export async function getIssueReports(focus?: string): Promise<QuestionPaperReport[]> {
  const query = supabase
    .from("question_paper_reports")
    .select(`
      id,
      question_paper_id,
      page_number,
      issue_type,
      message,
      status,
      created_at,
      question_papers (
        id,
        title,
        exam_year,
        exam_type,
        departments ( short_name, name )
      )
    `)
    .order("created_at", { ascending: false });
  if (focus) query.eq("id", focus);
  const { data, error } = await query;

  if (error) {
    console.error("[IssueReportService] Fetch error:", error);
    return [];
  }

  return (data || []).map((row: any) => ({
    id: row.id,
    question_paper_id: row.question_paper_id,
    page_number: row.page_number,
    issue_type: row.issue_type,
    message: row.message,
    status: row.status,
    created_at: row.created_at,
    question_paper: row.question_papers,
  }));
}

export async function updateReportStatus(
  reportId: string,
  status: "pending" | "resolved" | "dismissed"
): Promise<void> {
  const { error } = await supabase
    .from("question_paper_reports")
    .update({ status })
    .eq("id", reportId);

  if (error) {
    throw new Error(error.message || "Failed to update report status.");
  }
}
