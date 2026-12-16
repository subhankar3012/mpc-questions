import { supabase, sanitizeSlugOrCode } from "@/lib/supabase";
import { isUuid } from "@/lib/uuid";
import type { PaperTag } from "@/types";

export function normalizePaperName(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 80);
}

export function slugifyPaperName(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export function generateAcronym(name: string): string {
  const stopWords = new Set([
    "and", "or", "in", "of", "for", "with", "to", "at", "by", "from", "the", "a", "an", "using", "into",
  ]);
  const words = name
    .trim()
    .split(/[\s\-_/]+/)
    .filter((w) => w.length > 0 && !stopWords.has(w.toLowerCase()));

  if (words.length >= 2) {
    const letters = words.map((w) => w[0].toUpperCase()).join("");
    if (letters.length >= 2 && letters.length <= 6) {
      return letters;
    }
  }
  return "";
}

function normalizeExamTypeForDb(examType: string): "Semester" | "Mid Semester" | "Practical" {
  const lower = String(examType || "").trim().toLowerCase();
  if (["mid", "mid-sem", "mid sem", "mid semester", "internal", "sessional"].includes(lower)) {
    return "Mid Semester";
  }
  if (["practical", "lab"].includes(lower)) {
    return "Practical";
  }
  return "Semester";
}

/**
 * Fetch distinct subjects/paper tags from v2 `question_papers` for a department.
 */
export async function getPapersForCourse(courseIdOrSlug: string): Promise<PaperTag[]> {
  if (!courseIdOrSlug) return [];
  try {
    let deptUuid = isUuid(courseIdOrSlug) ? courseIdOrSlug : "";
    if (!deptUuid) {
      const cleanSlug = sanitizeSlugOrCode(courseIdOrSlug);
      if (!cleanSlug) return [];
      const { data: deptRow } = await supabase
        .from("departments")
        .select("id")
        .or(`slug.ilike.${cleanSlug},short_name.ilike.${cleanSlug}`)
        .maybeSingle();
      if (deptRow?.id && isUuid(deptRow.id)) deptUuid = deptRow.id;
    }

    if (!deptUuid || !isUuid(deptUuid)) return [];

    const { data, error } = await supabase
      .from("question_papers")
      .select("id, subject_name, subject_normalized, paper_code")
      .eq("department_id", deptUuid)
      .eq("status", "approved")
      .order("subject_name", { ascending: true });

    if (error || !data) return [];

    const seen = new Map<string, PaperTag>();
    for (const row of data) {
      const key = row.subject_normalized || normalizePaperName(row.subject_name || "");
      if (!key || seen.has(key)) continue;
      seen.set(key, {
        id: row.id,
        name: row.subject_name,
        code: row.paper_code || undefined,
        slug: slugifyPaperName(row.subject_name || ""),
        normalizedName: key,
        isActive: true,
      });
    }
    return Array.from(seen.values()).sort((a, b) => a.name.localeCompare(b.name));
  } catch (err) {
    console.warn("[PaperTagService] Error fetching papers for department:", err);
  }
  return [];
}

/**
 * Fetch all distinct subject tags across approved v2 `question_papers`.
 */
export async function getAllPaperTags(): Promise<PaperTag[]> {
  try {
    const { data, error } = await supabase
      .from("question_papers")
      .select("id, subject_name, subject_normalized, paper_code")
      .eq("status", "approved")
      .order("subject_name", { ascending: true })
      .limit(500);

    if (error || !data) return [];

    const seen = new Map<string, PaperTag>();
    for (const row of data) {
      const key = row.subject_normalized || normalizePaperName(row.subject_name || "");
      if (!key || seen.has(key)) continue;
      seen.set(key, {
        id: row.id,
        name: row.subject_name,
        code: row.paper_code || undefined,
        slug: slugifyPaperName(row.subject_name || ""),
        normalizedName: key,
        isActive: true,
      });
    }
    return Array.from(seen.values());
  } catch (err) {
    console.warn("[PaperTagService] Error fetching all paper tags:", err);
    return [];
  }
}

export async function searchPaperTags(query: string, courseId?: string): Promise<PaperTag[]> {
  const q = query.trim().toLowerCase();
  const base = courseId ? await getPapersForCourse(courseId) : await getAllPaperTags();
  if (!q) return base.slice(0, 20);
  return base
    .filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.code && p.code.toLowerCase().includes(q))
    )
    .slice(0, 20);
}

export async function findSimilarPaper(name: string): Promise<PaperTag | null> {
  const norm = normalizePaperName(name);
  if (!norm) return null;
  const all = await getAllPaperTags();
  return all.find((p) => p.normalizedName === norm) || null;
}

export async function createPaperTag(input: {
  name: string;
  code?: string;
  shortTag?: string;
  description?: string;
  courseId?: string;
}): Promise<PaperTag> {
  const name = input.name.trim();
  const norm = normalizePaperName(name);
  return {
    id: norm,
    name,
    code: input.code?.trim().toUpperCase() || undefined,
    slug: slugifyPaperName(name),
    normalizedName: norm,
    shortTag: input.shortTag?.trim() || generateAcronym(name) || undefined,
    description: input.description,
    isActive: true,
  };
}

export async function linkPaperToCourse(_courseIdOrSlug: string, _paperId: string): Promise<void> {
  // No-op in v2: subjects are stored directly on `question_papers.subject_name`.
}

export async function unlinkPaperFromCourse(_courseIdOrSlug: string, _paperId: string): Promise<void> {
  // No-op in v2.
}

export async function updatePaperTag(
  _paperId: string,
  _updates: Partial<{ name: string; code: string; shortTag: string; description: string; isActive: boolean }>
): Promise<void> {
  // No-op in v2.
}

export interface AdminPaperItem {
  id: string;
  name: string;
  code?: string;
  slug: string;
  shortTag?: string;
  description?: string;
  isActive: boolean;
  linkedCourses: { id: string; name: string; shortName: string }[];
  questionPapersCount: number;
}

export async function getAdminPapersOverview(courseFilter?: string, searchQuery?: string): Promise<AdminPaperItem[]> {
  try {
    let query = supabase
      .from("question_papers")
      .select("id, subject_name, subject_normalized, paper_code, department_id, departments(id, name, short_name)")
      .order("subject_name", { ascending: true });

    if (courseFilter && courseFilter !== "all" && isUuid(courseFilter)) {
      query = query.eq("department_id", courseFilter);
    }

    const { data, error } = await query;
    if (error || !data) return [];

    const grouped = new Map<string, AdminPaperItem>();
    for (const row of data) {
      const key = row.subject_normalized || normalizePaperName(row.subject_name || "");
      const dept = Array.isArray(row.departments) ? row.departments[0] : row.departments;
      if (!grouped.has(key)) {
        grouped.set(key, {
          id: row.id,
          name: row.subject_name,
          code: row.paper_code || undefined,
          slug: slugifyPaperName(row.subject_name || ""),
          isActive: true,
          linkedCourses: dept ? [{ id: dept.id, name: dept.name, shortName: dept.short_name || dept.name }] : [],
          questionPapersCount: 1,
        });
      } else {
        const item = grouped.get(key)!;
        item.questionPapersCount += 1;
        if (dept && !item.linkedCourses.some((c) => c.id === dept.id)) {
          item.linkedCourses.push({ id: dept.id, name: dept.name, shortName: dept.short_name || dept.name });
        }
      }
    }

    let items = Array.from(grouped.values());
    if (searchQuery?.trim()) {
      const q = searchQuery.trim().toLowerCase();
      items = items.filter(
        (i) => i.name.toLowerCase().includes(q) || (i.code && i.code.toLowerCase().includes(q))
      );
    }
    return items;
  } catch (err) {
    console.warn("[PaperTagService] Error fetching admin papers overview:", err);
    return [];
  }
}

export async function updatePaperMetadata(
  paperId: string,
  updates: { name?: string; code?: string; shortTag?: string; description?: string }
): Promise<void> {
  if (!isUuid(paperId)) return;
  const patch: Record<string, any> = {};
  if (updates.name !== undefined) patch.subject_name = updates.name.trim();
  if (updates.code !== undefined) patch.paper_code = updates.code.trim().toUpperCase() || null;
  if (Object.keys(patch).length > 0) {
    const { error } = await supabase.from("question_papers").update(patch).eq("id", paperId);
    if (error) throw new Error(`Failed to update paper metadata: ${error.message}`);
  }
}

/**
 * Check if a question paper already exists in v2 `question_papers`
 * matching `uq_question_papers_fingerprint(department_id, semester, subject_normalized, exam_type, exam_year)`.
 */
export async function checkDuplicateQuestionPaper(
  courseIdOrSlug: string,
  paperIdOrSubject: string,
  year: number,
  examType: string,
  semester?: number
): Promise<{ exists: boolean; existingId?: string; slug?: string; title?: string }> {
  try {
    if (!courseIdOrSlug || !paperIdOrSubject || !year || !examType) return { exists: false };

    let deptUuid = isUuid(courseIdOrSlug as unknown) ? courseIdOrSlug : "";
    if (!deptUuid) {
      const cleanSlug = sanitizeSlugOrCode(courseIdOrSlug);
      if (!cleanSlug) return { exists: false };
      const { data: deptRow } = await supabase
        .from("departments")
        .select("id")
        .or(`slug.ilike.${cleanSlug},short_name.ilike.${cleanSlug}`)
        .maybeSingle();
      if (deptRow?.id && isUuid(deptRow.id as unknown)) deptUuid = deptRow.id;
    }

    if (!deptUuid || !isUuid(deptUuid as unknown)) {
      return { exists: false };
    }

    const canonicalExam = normalizeExamTypeForDb(examType);
    const normKey = normalizePaperName(paperIdOrSubject);
    if (!normKey) return { exists: false };

    let query = supabase
      .from("question_papers")
      .select("id, slug, title")
      .eq("department_id", deptUuid)
      .eq("exam_year", year)
      .eq("exam_type", canonicalExam)
      .eq("subject_normalized", normKey);

    if (semester && semester >= 1) {
      query = query.eq("semester", semester);
    }

    const { data, error } = await query.maybeSingle();
    if (!error && data) {
      return { exists: true, existingId: data.id, slug: data.slug, title: data.title };
    }
  } catch (err) {
    console.warn("[PaperTagService] Error checking duplicate question paper:", err);
  }
  return { exists: false };
}

export async function deletePaperTag(_paperId: string): Promise<void> {
  // No-op in v2.
}

/**
 * Administrative statistics from v2 tables only (`question_papers`, `departments`, `syllabi`, `paper_images`).
 */
export async function getAdminStats(_collegeId?: string): Promise<{
  totalPapers: number;
  pendingUploads: number;
  colleges: number;
  courses: number;
  subjects: number;
  totalPages: number;
}> {
  try {
    const [papersRes, pendingRes, deptsRes, syllabiRes, imagesRes] = await Promise.all([
      supabase.from("question_papers").select("id", { count: "exact", head: true }).eq("status", "approved"),
      supabase.from("question_papers").select("id", { count: "exact", head: true }).eq("status", "pending"),
      supabase.from("departments").select("id", { count: "exact", head: true }).eq("is_active", true),
      supabase.from("syllabi").select("id", { count: "exact", head: true }).eq("status", "approved"),
      supabase.from("paper_images").select("id", { count: "exact", head: true }),
    ]);

    return {
      totalPapers: papersRes.count ?? 0,
      pendingUploads: pendingRes.count ?? 0,
      colleges: 1,
      courses: deptsRes.count ?? 0,
      subjects: syllabiRes.count ?? 0,
      totalPages: imagesRes.count ?? 0,
    };
  } catch (err) {
    console.warn("[AdminService] Error fetching stats from database:", err);
  }

  return {
    totalPapers: 0,
    pendingUploads: 0,
    colleges: 1,
    courses: 0,
    subjects: 0,
    totalPages: 0,
  };
}
