/**
 * Canonical Post Naming, Normalization & Slug Utilities
 * Mirrors PostgreSQL triggers in `supabase/migrations/20261215000000_mpc_v2_clean_schema.sql`.
 */

export function normalizeSubjectKey(input: string): string {
  return String(input || "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "")
    .slice(0, 80);
}

export function slugifyText(input: string): string {
  return String(input || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export interface StandardPostMeta {
  courseShortName?: string;
  semester: number;
  subjectName: string;
  paperCode?: string | null;
  examType?: string;
  examYear: number;
}

/**
 * Generates standardized SEO article headline:
 * `{Course} Sem {Semester} {Subject} ({PaperCode}) {ExamType} Question Paper {Year} – MPC Autonomous College`
 */
export function formatStandardPostTitle(meta: StandardPostMeta): string {
  const course = (meta.courseShortName || "MPC").trim();
  const sem = Number(meta.semester) || 1;
  const subject = (meta.subjectName || "Subject").trim();
  const code = meta.paperCode?.trim() ? ` (${meta.paperCode.trim()})` : "";
  const examType = (meta.examType || "Regular").trim();
  const year = Number(meta.examYear) || new Date().getFullYear();

  return `${course} Sem ${sem} ${subject}${code} ${examType} Question Paper ${year} – MPC Autonomous College`
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Generates deterministic URL-safe canonical slug for `/questions/:slug`.
 */
export function generateStandardPostSlug(meta: StandardPostMeta): string {
  const parts = [
    meta.courseShortName || "mpc",
    `sem-${Number(meta.semester) || 1}`,
    meta.subjectName || "paper",
    meta.paperCode?.trim() || "",
    meta.examType || "regular",
    String(Number(meta.examYear) || new Date().getFullYear()),
  ].filter(Boolean);

  return slugifyText(parts.join(" "));
}
