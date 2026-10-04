import { supabase, sanitizePostgrestFilter, sanitizeSlugOrCode } from "@/lib/supabase";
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

/**
 * Automatically generate a clean acronym / short tag from a paper name
 * e.g. "Operating System" -> "OS", "Database Management Systems" -> "DBMS"
 */
export function generateAcronym(name: string): string {
  const stopWords = new Set([
    "and", "or", "in", "of", "for", "with", "to", "at", "by", "from", "the", "a", "an", "using", "into"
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

/**
 * Fetch paper tags associated with a specific course
 */
export async function getPapersForCourse(courseIdOrSlug: string): Promise<PaperTag[]> {
  if (!courseIdOrSlug) return [];
  try {
    // Resolve course UUID if slug or code provided
    let courseUuid = isUuid(courseIdOrSlug) ? courseIdOrSlug : "";
    if (!courseUuid) {
      const cleanSlug = sanitizeSlugOrCode(courseIdOrSlug);
      if (!cleanSlug) return [];
      const { data: courseRow } = await supabase
        .from("courses")
        .select("id")
        .or(`slug.ilike.${cleanSlug},short_name.ilike.${cleanSlug}`)
        .maybeSingle();
      if (courseRow?.id && isUuid(courseRow.id)) courseUuid = courseRow.id;
    }

    if (!courseUuid || !isUuid(courseUuid)) return [];

    const { data, error } = await supabase
      .from("course_papers")
      .select(`
        paper_id,
        papers (
          id,
          name,
          code,
          slug,
          normalized_name,
          short_tag,
          description,
          is_active
        )
      `)
      .eq("course_id", courseUuid);

    if (!error && data && data.length > 0) {
      const tags: PaperTag[] = [];
      for (const row of data) {
        const p = Array.isArray(row.papers) ? row.papers[0] : row.papers;
        if (p && (p.is_active ?? true)) {
          tags.push({
            id: p.id,
            name: p.name,
            code: p.code,
            slug: p.slug,
            normalizedName: p.normalized_name,
            shortTag: p.short_tag,
            description: p.description,
            isActive: p.is_active,
          });
        }
      }
      return tags.sort((a, b) => a.name.localeCompare(b.name));
    }
  } catch (err) {
    console.warn("[PaperTagService] Error fetching papers for course:", err);
  }
  return [];
}

/**
 * Fetch all active paper tags across the college
 */
export async function getAllPaperTags(): Promise<PaperTag[]> {
  try {
    const { data, error } = await supabase
      .from("papers")
      .select("id, name, code, slug, normalized_name, short_tag, description, is_active")
      .eq("is_active", true)
      .order("name");

    if (!error && data) {
      return data.map((p) => ({
        id: p.id,
        name: p.name,
        code: p.code,
        slug: p.slug,
        normalizedName: p.normalized_name,
        shortTag: p.short_tag,
        description: p.description,
        isActive: p.is_active,
      }));
    }
  } catch (err) {
    console.warn("[PaperTagService] Error fetching all paper tags:", err);
  }
  return [];
}

/**
 * Search paper tags by title, code, or search tag
 */
export async function searchPaperTags(query: string, courseId?: string): Promise<PaperTag[]> {
  const cleanQ = sanitizePostgrestFilter(query.trim().replace(/^#/, ""));
  if (!cleanQ) {
    return courseId ? getPapersForCourse(courseId) : getAllPaperTags();
  }

  try {
    let qb = supabase
      .from("papers")
      .select("id, name, code, slug, normalized_name, short_tag, description, is_active")
      .eq("is_active", true)
      .or(`name.ilike.%${cleanQ}%,code.ilike.%${cleanQ}%,short_tag.ilike.%${cleanQ}%,slug.ilike.%${cleanQ}%`)
      .order("name")
      .limit(20);

    const { data, error } = await qb;
    if (!error && data) {
      return data.map((p) => ({
        id: p.id,
        name: p.name,
        code: p.code,
        slug: p.slug,
        normalizedName: p.normalized_name,
        shortTag: p.short_tag,
        description: p.description,
        isActive: p.is_active,
      }));
    }
  } catch (err) {
    console.warn("[PaperTagService] Error searching paper tags:", err);
  }
  return [];
}

/**
 * Lightweight search against existing papers for convenience matching
 */
export async function findSimilarPaper(name: string): Promise<PaperTag | null> {
  const trimmed = sanitizePostgrestFilter(name.trim());
  if (!trimmed || trimmed.length < 2) return null;
  const norm = normalizePaperName(trimmed);

  try {
    const { data, error } = await supabase
      .from("papers")
      .select("id, name, code, slug, normalized_name, short_tag, description, is_active")
      .or(`name.ilike.%${trimmed}%,code.ilike.${trimmed},normalized_name.ilike.%${norm}%`)
      .limit(1)
      .maybeSingle();

    if (!error && data) {
      return {
        id: data.id,
        name: data.name,
        code: data.code,
        slug: data.slug,
        normalizedName: data.normalized_name,
        shortTag: data.short_tag,
        description: data.description,
        isActive: data.is_active,
      };
    }
  } catch (err) {
    console.warn("[PaperTagService] Error finding similar paper:", err);
  }
  return null;
}

/**
 * Create a new paper tag and optionally link it to a course
 */
export async function createPaperTag(input: {
  name: string;
  code?: string;
  shortTag?: string;
  courseId?: string;
}): Promise<PaperTag> {
  const trimmedName = input.name.trim();
  const slug = slugifyPaperName(trimmedName);
  const normalizedName = normalizePaperName(trimmedName);
  const code = input.code?.trim() || null;
  const shortTag = input.shortTag?.trim().replace(/^#/, "") || generateAcronym(trimmedName) || null;

  // Check if already exists by slug or normalized name
  const existing = await findSimilarPaper(trimmedName);
  if (existing) {
    if (code && !existing.code) {
      await supabase.from("papers").update({ code, updated_at: new Date().toISOString() }).eq("id", existing.id);
      existing.code = code;
    }
    if (input.courseId) {
      await linkPaperToCourse(input.courseId, existing.id);
    }
    return existing;
  }

  const { data, error } = await supabase
    .from("papers")
    .insert({
      name: trimmedName,
      code,
      slug,
      normalized_name: normalizedName,
      short_tag: shortTag,
      is_active: true,
    })
    .select("id, name, code, slug, normalized_name, short_tag, description, is_active")
    .single();

  if (error || !data) {
    throw new Error(`Failed to create paper: ${error?.message || "Unknown error"}`);
  }

  const createdTag: PaperTag = {
    id: data.id,
    name: data.name,
    code: data.code,
    slug: data.slug,
    normalizedName: data.normalized_name,
    shortTag: data.short_tag,
    description: data.description,
    isActive: data.is_active,
  };

  if (input.courseId) {
    await linkPaperToCourse(input.courseId, createdTag.id);
  }

  return createdTag;
}

/**
 * Link a paper tag to a course in course_papers
 */
export async function linkPaperToCourse(courseIdOrSlug: string, paperId: string): Promise<void> {
  if (!courseIdOrSlug || !paperId || !isUuid(paperId)) return;

  let courseUuid = isUuid(courseIdOrSlug) ? courseIdOrSlug : "";
  if (!courseUuid) {
    const cleanSlug = sanitizeSlugOrCode(courseIdOrSlug);
    if (!cleanSlug) return;
    const { data: courseRow } = await supabase
      .from("courses")
      .select("id")
      .or(`slug.ilike.${cleanSlug},short_name.ilike.${cleanSlug}`)
      .maybeSingle();
    if (courseRow?.id && isUuid(courseRow.id)) courseUuid = courseRow.id;
  }

  if (!courseUuid || !isUuid(courseUuid)) return;

  const { error } = await supabase
    .from("course_papers")
    .upsert({ course_id: courseUuid, paper_id: paperId }, { onConflict: "course_id,paper_id" });

  if (error) {
    console.warn("[PaperTagService] Error linking paper to course:", error);
  }
}

/**
 * Unlink a paper tag from a course
 */
export async function unlinkPaperFromCourse(courseIdOrSlug: string, paperId: string): Promise<void> {
  if (!courseIdOrSlug || !paperId || !isUuid(paperId)) return;

  let courseUuid = isUuid(courseIdOrSlug) ? courseIdOrSlug : "";
  if (!courseUuid) {
    const cleanSlug = sanitizeSlugOrCode(courseIdOrSlug);
    if (!cleanSlug) return;
    const { data: courseRow } = await supabase
      .from("courses")
      .select("id")
      .or(`slug.ilike.${cleanSlug},short_name.ilike.${cleanSlug}`)
      .maybeSingle();
    if (courseRow?.id && isUuid(courseRow.id)) courseUuid = courseRow.id;
  }

  if (!courseUuid || !isUuid(courseUuid)) return;

  const { error } = await supabase
    .from("course_papers")
    .delete()
    .eq("course_id", courseUuid)
    .eq("paper_id", paperId);

  if (error) {
    console.warn("[PaperTagService] Error unlinking paper from course:", error);
  }
}

/**
 * Update paper tag name or short tag
 */
export async function updatePaperTag(
  paperId: string,
  updates: { name?: string; shortTag?: string; isActive?: boolean }
): Promise<void> {
  const patch: Record<string, any> = {};
  if (updates.name !== undefined) {
    patch.name = updates.name.trim();
    patch.slug = slugifyPaperName(updates.name);
    patch.normalized_name = normalizePaperName(updates.name);
  }
  if (updates.shortTag !== undefined) {
    patch.short_tag = updates.shortTag.trim().replace(/^#/, "") || null;
  }
  if (updates.isActive !== undefined) {
    patch.is_active = updates.isActive;
  }
  patch.updated_at = new Date().toISOString();

  const { error } = await supabase.from("papers").update(patch).eq("id", paperId);
  if (error) {
    throw new Error(`Failed to update paper tag: ${error.message}`);
  }
}

export interface AdminPaperItem {
  id: string;
  name: string;
  code: string | null;
  slug: string;
  shortTag: string | null;
  description: string | null;
  isActive: boolean;
  questionCount: number;
  courses: string[];
  courseIds: string[];
  createdAt?: string;
  updatedAt?: string;
}

/**
 * Admin: Get overview of papers with their code, search slug, short tag, question count, and associated courses
 */
export async function getAdminPapersOverview(courseFilter?: string, searchQuery?: string): Promise<AdminPaperItem[]> {
  try {
    let q = supabase
      .from("admin_papers_overview")
      .select("*")
      .order("name");

    const { data, error } = await q;
    if (!error && data) {
      let list: AdminPaperItem[] = data.map((r: any) => ({
        id: r.id,
        name: r.name,
        code: r.code || null,
        slug: r.slug,
        shortTag: r.short_tag || null,
        description: r.description || null,
        isActive: r.is_active ?? true,
        questionCount: Number(r.question_count || 0),
        courses: r.courses || [],
        courseIds: r.course_ids || [],
        createdAt: r.created_at,
        updatedAt: r.updated_at,
      }));

      if (courseFilter) {
        list = list.filter(
          (p) =>
            p.courseIds.includes(courseFilter) ||
            p.courses.some((c) => c.toLowerCase() === courseFilter.toLowerCase())
        );
      }

      if (searchQuery && searchQuery.trim()) {
        const term = searchQuery.toLowerCase().trim().replace(/^#/, "");
        list = list.filter(
          (p) =>
            p.name.toLowerCase().includes(term) ||
            (p.code && p.code.toLowerCase().includes(term)) ||
            (p.shortTag && p.shortTag.toLowerCase().includes(term)) ||
            p.slug.toLowerCase().includes(term) ||
            p.courses.some((c) => c.toLowerCase().includes(term))
        );
      }

      return list;
    }
  } catch (err) {
    console.warn("[PaperTagService] Error fetching admin papers overview:", err);
  }
  return [];
}

/**
 * Admin: Update all metadata for a paper (name, code, slug, short_tag, course associations)
 */
export async function updatePaperMetadata(
  paperId: string,
  updates: {
    name?: string;
    code?: string | null;
    slug?: string;
    shortTag?: string | null;
    courseIds?: string[];
    isActive?: boolean;
  }
): Promise<void> {
  const patch: Record<string, any> = {};
  if (updates.name !== undefined) {
    patch.name = updates.name.trim();
    patch.normalized_name = normalizePaperName(updates.name);
    if (!updates.slug) {
      patch.slug = slugifyPaperName(updates.name);
    }
  }
  if (updates.slug !== undefined && updates.slug.trim()) {
    patch.slug = slugifyPaperName(updates.slug);
  }
  if (updates.code !== undefined) {
    patch.code = updates.code ? updates.code.trim() : null;
  }
  if (updates.shortTag !== undefined) {
    patch.short_tag = updates.shortTag ? updates.shortTag.trim().replace(/^#/, "") : null;
  }
  if (updates.isActive !== undefined) {
    patch.is_active = updates.isActive;
  }
  patch.updated_at = new Date().toISOString();

  const { error } = await supabase.from("papers").update(patch).eq("id", paperId);
  if (error) {
    throw new Error(`Failed to update paper metadata: ${error.message}`);
  }

  // Synchronize course associations if courseIds provided
  if (updates.courseIds !== undefined) {
    if (updates.courseIds.length === 0) {
      await supabase.from("course_papers").delete().eq("paper_id", paperId);
    } else {
      // Delete any links not in courseIds
      await supabase
        .from("course_papers")
        .delete()
        .eq("paper_id", paperId)
        .not("course_id", "in", `(${updates.courseIds.map((id) => `"${id}"`).join(",")})`);

      // Upsert all specified course links
      for (const cid of updates.courseIds) {
        await linkPaperToCourse(cid, paperId);
      }
    }
  }
}

/**
 * Check if a question paper with same course, paper tag, year, and exam type already exists
 */
export async function checkDuplicateQuestionPaper(
  courseIdOrSlug: string,
  paperId: string,
  year: number,
  examType: string
): Promise<{ exists: boolean; existingId?: string; title?: string }> {
  try {
    if (!courseIdOrSlug || !paperId) return { exists: false };

    let courseUuid = isUuid(courseIdOrSlug) ? courseIdOrSlug : "";
    if (!courseUuid) {
      const cleanSlug = sanitizeSlugOrCode(courseIdOrSlug);
      if (!cleanSlug) return { exists: false };
      const { data: courseRow } = await supabase
        .from("courses")
        .select("id")
        .or(`slug.ilike.${cleanSlug},short_name.ilike.${cleanSlug}`)
        .maybeSingle();
      if (courseRow?.id && isUuid(courseRow.id)) courseUuid = courseRow.id;
    }

    if (!courseUuid || !isUuid(courseUuid) || !isUuid(paperId)) {
      return { exists: false };
    }

    const { data, error } = await supabase
      .from("question_papers")
      .select("id, title")
      .eq("course_id", courseUuid)
      .eq("paper_id", paperId)
      .eq("year", year)
      .ilike("exam_type", examType)
      .maybeSingle();

    if (!error && data) {
      return { exists: true, existingId: data.id, title: data.title };
    }
  } catch (err) {
    console.warn("[PaperTagService] Error checking duplicate question paper:", err);
  }
  return { exists: false };
}

/**
 * Delete a paper tag and all its course links
 */
export async function deletePaperTag(paperId: string): Promise<void> {
  if (!isUuid(paperId)) return;
  await supabase.from("course_papers").delete().eq("paper_id", paperId);
  const { error } = await supabase.from("papers").delete().eq("id", paperId);
  if (error) {
    throw new Error(`Failed to delete paper tag: ${error.message}`);
  }
}

/**
 * Real administrative statistics from database
 */
export async function getAdminStats(collegeId?: string): Promise<{
  totalPapers: number;
  pendingUploads: number;
  colleges: number;
  courses: number;
  subjects: number;
  totalPages: number;
}> {
  try {
    let papersQuery = supabase
      .from("question_papers")
      .select("id", { count: "exact", head: true })
      .eq("status", "approved");

    let pendingQuery = supabase
      .from("question_papers")
      .select("id", { count: "exact", head: true })
      .eq("status", "pending");

    let collegesQuery = supabase
      .from("colleges")
      .select("id", { count: "exact", head: true })
      .eq("is_active", true);

    let coursesQuery = supabase
      .from("courses")
      .select("id", { count: "exact", head: true })
      .eq("is_active", true);

    let tagsQuery = supabase
      .from("papers")
      .select("id", { count: "exact", head: true })
      .eq("is_active", true);

    let imagesQuery = supabase
      .from("paper_images")
      .select("id", { count: "exact", head: true });

    if (collegeId) {
      papersQuery = papersQuery.eq("college_id", collegeId);
      pendingQuery = pendingQuery.eq("college_id", collegeId);
      coursesQuery = coursesQuery.eq("college_id", collegeId);
      collegesQuery = collegesQuery.eq("id", collegeId);
    }

    const [papersRes, pendingRes, collegesRes, coursesRes, tagsRes, imagesRes] = await Promise.all([
      papersQuery,
      pendingQuery,
      collegesQuery,
      coursesQuery,
      tagsQuery,
      imagesQuery,
    ]);

    return {
      totalPapers: papersRes.count ?? 0,
      pendingUploads: pendingRes.count ?? 0,
      colleges: collegeId ? (collegesRes.count ?? 1) : (collegesRes.count ?? 0),
      courses: coursesRes.count ?? 0,
      subjects: tagsRes.count ?? 0,
      totalPages: imagesRes.count ?? 0,
    };
  } catch (err) {
    console.warn("[AdminService] Error fetching stats from database:", err);
  }

  return {
    totalPapers: 0,
    pendingUploads: 0,
    colleges: 0,
    courses: 0,
    subjects: 0,
    totalPages: 0,
  };
}

