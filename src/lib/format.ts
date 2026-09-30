import type { QuestionPaper } from "@/types";

export const courseSem = (p: Pick<QuestionPaper, "course" | "semester">) => `${p.course} • Semester ${p.semester}`;
export const yearExam = (p: Pick<QuestionPaper, "year" | "examType">) => `${p.year} • ${p.examType}`;
export const paperUrl = (p: Pick<QuestionPaper, "id">) => `/questions/${p.id}`;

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
