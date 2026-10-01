import type { QuestionPaper } from "@/types";

export const courseSem = (p: Pick<QuestionPaper, "course" | "semester">) => `${p.course} • Semester ${p.semester}`;
export const yearExam = (p: Pick<QuestionPaper, "year" | "examType">) => `${p.year} • ${p.examType}`;
export const paperUrl = (p: Pick<QuestionPaper, "id">) => `/questions/${p.id}`;

/**
 * Convert semester number to natural ordinal string:
 * 1 -> 1st, 2 -> 2nd, 3 -> 3rd, 4 -> 4th, etc.
 */
export function getOrdinalSemester(semester: number | string | null | undefined): string {
  if (semester === null || semester === undefined || semester === "") return "";
  const num = typeof semester === "string" ? parseInt(semester, 10) : semester;
  if (isNaN(num)) return `${semester}`;
  const rem100 = num % 100;
  if (rem100 >= 11 && rem100 <= 13) return `${num}th`;
  switch (num % 10) {
    case 1:
      return `${num}st`;
    case 2:
      return `${num}nd`;
    case 3:
      return `${num}rd`;
    default:
      return `${num}th`;
  }
}

/**
 * Format default Question Paper Title:
 * "{Course} {ordinal} Semester {Paper Name}"
 * e.g. "MCA 2nd Semester Database Management Systems"
 */
export function formatQuestionPaperTitle(
  course: string,
  semester: number | string | null | undefined,
  paperName: string
): string {
  const c = (course || "").trim();
  const p = (paperName || "").trim();
  const ord = getOrdinalSemester(semester);

  if (c && ord && p) {
    return `${c} ${ord} Semester ${p}`;
  }
  if (c && p) {
    return `${c} ${p}`;
  }
  if (p && ord) {
    return `${ord} Semester ${p}`;
  }
  return p || c || "";
}


export function timeAgo(iso: string) {
  const s = Math.max(1, Math.floor((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 60) return "just now";
  const m = Math.floor(s / 60);
  if (m < 60) return `${m}m ago`;
  const h = Math.floor(m / 60);
  if (h < 24) return `${h}h ago`;
  const d = Math.floor(h / 24);
  if (d < 30) return `${d}d ago`;
  return new Date(iso).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export function fileSize(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}
