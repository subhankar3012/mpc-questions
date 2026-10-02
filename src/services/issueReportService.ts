import { supabase } from "@/lib/supabase";
import { isUuid } from "@/lib/uuid";

export interface IssueReportPayload {
  questionPaperId: string;
  pageNumber?: number;
  issueType: string;
  message?: string;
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
    year: number;
    exam_type: string;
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

  const insertObj: Record<string, any> = {
    question_paper_id: payload.questionPaperId,
    issue_type: cleanIssueType,
    message: cleanMessage,
    status: "pending",
  };

  if (typeof payload.pageNumber === "number" && payload.pageNumber > 0 && payload.pageNumber <= 50) {
    insertObj.page_number = Math.floor(payload.pageNumber);
  }

  const { error } = await supabase.from("question_paper_reports").insert(insertObj);

  if (error) {
    console.error("[IssueReportService] Submit error:", error);
    throw new Error(error.message || "Failed to submit issue report.");
  }

  return { success: true };
}

export async function getIssueReports(): Promise<QuestionPaperReport[]> {
  const { data, error } = await supabase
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
        year,
        exam_type,
        courses ( short_name, name )
      )
    `)
    .order("created_at", { ascending: false });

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
