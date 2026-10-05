import { supabase, sanitizeSlugOrCode } from "@/lib/supabase";
import { isUuid } from "@/lib/uuid";
import type { Course, CourseType, Semester, SemesterTemplate, SubjectType } from "@/types";

/**
 * Ensures collegeId is explicitly provided for admin mutations.
 * Throws a safe validation error if missing; never silently falls back.
 */
export function assertCollegeId(collegeId?: string | null): string {
  if (!collegeId || typeof collegeId !== "string" || !collegeId.trim()) {
    throw new Error("College is required for this operation.");
  }
  return collegeId.trim();
}

/**
 * Fetch Degree Types (course_types) available to a college.
 * Only returns categories that:
 * 1. Explicitly belong to this college (ct.college_id = collegeId), OR
 * 2. Are global (ct.college_id IS NULL) AND actively used by courses of this college.
 */
export async function getDegreeTypes(options?: {
  collegeId?: string;
  isActive?: boolean;
}): Promise<CourseType[]> {
  try {
    const { collegeId, isActive = true } = options || {};

    if (collegeId) {
      let resolvedCollegeId = collegeId;
      if (!isUuid(collegeId)) {
        const { data: col } = await supabase.from("colleges").select("id").eq("slug", collegeId).maybeSingle();
        if (col?.id) resolvedCollegeId = col.id;
      }

      // 1. Check explicit associations in college_degree_types
      let assocQuery = supabase
        .from("college_degree_types")
        .select(`
          course_type_id,
          is_active,
          course_types ( id, name, slug, description, sort_order, is_active, college_id )
        `)
        .eq("college_id", resolvedCollegeId);

      if (isActive) {
        assocQuery = assocQuery.eq("is_active", true);
      }

      const { data: assocData, error: assocError } = await assocQuery;

      if (!assocError && assocData && assocData.length > 0) {
        const types: CourseType[] = [];
        for (const item of assocData) {
          const ct = (item as any).course_types;
          if (ct && (!isActive || ct.is_active)) {
            types.push({
              id: ct.id,
              name: ct.name,
              slug: ct.slug,
              description: ct.description,
              sortOrder: ct.sort_order,
              isActive: ct.is_active,
              collegeId: ct.college_id,
            });
          }
        }
        if (types.length > 0) {
          return types.sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0));
        }
      }

      // 2. Fallback to querying courses if no college_degree_types associations exist yet
      let query = supabase
        .from("course_types")
        .select("id, name, slug, description, sort_order, is_active, college_id")
        .order("sort_order");

      if (isActive) {
        query = query.eq("is_active", true);
      }

      const { data, error } = await query;
      if (!error && data) {
        const { data: usedTypes } = await supabase
          .from("courses")
          .select("course_type_id")
          .eq("college_id", collegeId)
          .eq("is_active", true);

        const usedTypeIds = new Set((usedTypes || []).map((c: any) => c.course_type_id));

        return data
          .filter((ct: any) => ct.college_id === collegeId || usedTypeIds.has(ct.id))
          .map((d: any) => ({
            id: d.id,
            name: d.name,
            slug: d.slug,
            description: d.description,
            sortOrder: d.sort_order,
            isActive: d.is_active,
            collegeId: d.college_id,
          }));
      }
    } else {
      // Global query (all active course types)
      let query = supabase
        .from("course_types")
        .select("id, name, slug, description, sort_order, is_active, college_id")
        .order("sort_order");

      if (isActive) {
        query = query.eq("is_active", true);
      }

      const { data, error } = await query;
      if (!error && data) {
        return data.map((d: any) => ({
          id: d.id,
          name: d.name,
          slug: d.slug,
          description: d.description,
          sortOrder: d.sort_order,
          isActive: d.is_active,
          collegeId: d.college_id,
        }));
      }
    }
  } catch (err) {
    console.warn("[AcademicService] Error loading degree types:", err);
  }

  return [
    { id: "ug", name: "UG", slug: "ug", sortOrder: 1, isActive: true },
    { id: "pg", name: "PG", slug: "pg", sortOrder: 2, isActive: true },
    { id: "pre-phd", name: "Pre-Ph.D.", slug: "pre-phd", sortOrder: 3, isActive: true },
  ];
}

/**
 * Fetch a single Degree Type by slug and optional college
 */
export async function getDegreeTypeBySlug(params: {
  slug: string;
  collegeId?: string;
}): Promise<CourseType | null> {
  const types = await getDegreeTypes({ collegeId: params.collegeId });
  const clean = params.slug.toLowerCase().trim();
  return types.find((t) => t.slug.toLowerCase() === clean) || null;
}

/**
 * Fetch Academic Categories (subject_types) dynamically scoped to a Degree Type & College.
 * Queries college_degree_subject_types association table, falling back to courses.
 * Unused pre-seeded subject types are never exposed to colleges that haven't enabled them.
 */
export async function getAcademicCategoriesForDegree(params: {
  collegeId: string;
  courseTypeId: string;
  isActive?: boolean;
}): Promise<SubjectType[]> {
  try {
    const { collegeId, courseTypeId, isActive = true } = params;

    let resolvedCollegeId = collegeId;
    if (collegeId && !isUuid(collegeId)) {
      const { data: col } = await supabase.from("colleges").select("id").eq("slug", collegeId).maybeSingle();
      if (col?.id) resolvedCollegeId = col.id;
    }

    // Resolve course_type_id if passed as slug
    let resolvedTypeId = courseTypeId;
    if (!isUuid(courseTypeId)) {
      const degree = await getDegreeTypeBySlug({ slug: courseTypeId, collegeId: resolvedCollegeId });
      if (degree) resolvedTypeId = degree.id;
    }

    // 1. Check explicit associations in college_degree_subject_types
    let assocQuery = supabase
      .from("college_degree_subject_types")
      .select(`
        subject_type_id,
        is_active,
        subject_types ( id, name, slug, description, sort_order, is_active, college_id, course_type_id )
      `)
      .eq("college_id", resolvedCollegeId)
      .eq("course_type_id", resolvedTypeId);

    if (isActive) {
      assocQuery = assocQuery.eq("is_active", true);
    }

    const { data: assocData, error: assocError } = await assocQuery;

    if (!assocError && assocData && assocData.length > 0) {
      const map = new Map<string, SubjectType>();
      for (const item of assocData) {
        const st = (item as any).subject_types;
        if (st && (!isActive || st.is_active)) {
          if (!map.has(st.id)) {
            map.set(st.id, {
              id: st.id,
              name: st.name,
              slug: st.slug,
              description: st.description,
              sortOrder: st.sort_order || 0,
              isActive: st.is_active,
              collegeId: st.college_id,
              courseTypeId: st.course_type_id,
            });
          }
        }
      }
      return Array.from(map.values()).sort((a, b) => a.sortOrder - b.sortOrder);
    }

    // 2. Fallback through courses ensuring only genuinely used categories are returned
    let query = supabase
      .from("courses")
      .select(`
        subject_type_id,
        subject_types ( id, name, slug, description, sort_order, is_active, college_id, course_type_id )
      `)
      .eq("college_id", resolvedCollegeId)
      .eq("course_type_id", resolvedTypeId);

    if (isActive) {
      query = query.eq("is_active", true);
    }

    const { data, error } = await query;
    if (!error && data) {
      const map = new Map<string, SubjectType>();
      for (const row of data) {
        const st = (row as any).subject_types;
        if (st && (!isActive || st.is_active)) {
          if (!map.has(st.id)) {
            map.set(st.id, {
              id: st.id,
              name: st.name,
              slug: st.slug,
              description: st.description,
              sortOrder: st.sort_order || 0,
              isActive: st.is_active,
              collegeId: st.college_id,
              courseTypeId: st.course_type_id,
            });
          }
        }
      }

      return Array.from(map.values()).sort((a, b) => a.sortOrder - b.sortOrder);
    }
  } catch (err) {
    console.warn("[AcademicService] Error loading academic categories for degree:", err);
  }

  return [];
}

/**
 * Fetch Courses for a specific Academic Category within a Degree Type and College.
 */
export async function getCoursesForAcademicCategory(params: {
  collegeId: string;
  courseTypeId: string;
  subjectTypeId: string;
  isActive?: boolean;
}): Promise<Course[]> {
  try {
    const { collegeId, courseTypeId, subjectTypeId, isActive = true } = params;

    let resolvedCollegeId = collegeId;
    if (collegeId && !isUuid(collegeId)) {
      const { data: col } = await supabase.from("colleges").select("id").eq("slug", collegeId).maybeSingle();
      if (col?.id) resolvedCollegeId = col.id;
    }

    let resolvedCourseTypeId = courseTypeId;
    if (courseTypeId && !isUuid(courseTypeId)) {
      const { data: ct } = await supabase.from("course_types").select("id").eq("slug", courseTypeId).maybeSingle();
      if (ct?.id) resolvedCourseTypeId = ct.id;
    }

    let resolvedSubjectTypeId = subjectTypeId;
    if (subjectTypeId && !isUuid(subjectTypeId)) {
      const { data: st } = await supabase.from("subject_types").select("id").eq("slug", subjectTypeId).maybeSingle();
      if (st?.id) resolvedSubjectTypeId = st.id;
    }

    let query = supabase
      .from("courses")
      .select(`
        id,
        college_id,
        course_type_id,
        subject_type_id,
        name,
        short_name,
        slug,
        mode,
        sort_order,
        description,
        duration_semesters,
        is_active,
        colleges ( name, short_name )
      `)
      .eq("college_id", resolvedCollegeId)
      .eq("course_type_id", resolvedCourseTypeId)
      .eq("subject_type_id", resolvedSubjectTypeId);

    if (isActive) {
      query = query.eq("is_active", true);
    }

    const { data, error } = await query.order("sort_order");
    if (!error && data) {
      return data.map((c: any) => ({
        id: c.id,
        code: c.short_name || c.slug?.toUpperCase() || "COURSE",
        name: c.name,
        semesters: c.duration_semesters || 6,
        durationSemesters: c.duration_semesters || 6,
        collegeId: c.college_id,
        college: c.colleges?.short_name || "MPC",
        courseTypeId: c.course_type_id,
        subjectTypeId: c.subject_type_id,
        mode: c.mode || "Regular",
        sortOrder: c.sort_order || 0,
        slug: c.slug,
        isActive: c.is_active,
      }));
    }
  } catch (err) {
    console.warn("[AcademicService] Error loading courses for category:", err);
  }

  return [];
}

/**
 * Fetch Semesters for a specific Course.
 * Normal public queries exclude archived semesters.
 */
export async function getSemestersForCourse(
  courseId: string,
  includeArchived = false
): Promise<Semester[]> {
  if (!courseId) return [];

  try {
    let courseQuery = supabase.from("courses").select("id, duration_semesters");
    const cleanId = sanitizeSlugOrCode(courseId);
    courseQuery = isUuid(courseId)
      ? courseQuery.eq("id", courseId)
      : courseQuery.or(`slug.ilike.${cleanId},short_name.ilike.${cleanId}`);

    const { data: courseData } = await courseQuery.maybeSingle();

    if (courseData) {
      let semQuery = supabase
        .from("semesters")
        .select("id, course_id, semester_number, name, sort_order, is_active, is_archived")
        .eq("course_id", courseData.id)
        .eq("is_active", true)
        .order("semester_number");

      if (!includeArchived) {
        semQuery = semQuery.eq("is_archived", false);
      }

      const { data, error } = await semQuery;
      if (!error && data && data.length > 0) {
        return data.map((s: any) => ({
          id: s.id,
          courseId: s.course_id,
          semesterNumber: s.semester_number,
          name: s.name || `Semester ${s.semester_number}`,
          sortOrder: s.sort_order,
          isActive: s.is_active,
          isArchived: s.is_archived ?? false,
        }));
      }

      // Safe fallback from course's duration
      const count = courseData.duration_semesters || 6;
      return Array.from({ length: count }, (_, i) => ({
        id: `sem-${i + 1}`,
        courseId: courseData.id,
        semesterNumber: i + 1,
        name: `Semester ${i + 1}`,
        sortOrder: i + 1,
        isActive: true,
        isArchived: false,
      }));
    }
  } catch (err) {
    console.warn("[AcademicService] Error loading course semesters:", err);
  }

  return [];
}

/**
 * Fetch pre-defined Semester Templates (blueprints only, not live dependencies).
 */
export async function getSemesterTemplates(): Promise<SemesterTemplate[]> {
  try {
    const { data, error } = await supabase
      .from("semester_templates")
      .select("id, name, code, semester_count, description, is_system_default, created_at, updated_at")
      .order("semester_count");

    if (!error && data && data.length > 0) {
      return data.map((t: any) => ({
        id: t.id,
        name: t.name,
        code: t.code,
        semesterCount: t.semester_count,
        description: t.description,
        isSystemDefault: t.is_system_default ?? true,
        createdAt: t.created_at,
        updatedAt: t.updated_at,
      }));
    }
  } catch (err) {
    console.warn("[AcademicService] Error loading semester templates:", err);
  }

  return [
    { id: "1", name: "UG Standard", code: "ug_standard", semesterCount: 8, isSystemDefault: true },
    { id: "2", name: "UG 3-Year", code: "ug_3year", semesterCount: 6, isSystemDefault: true },
    { id: "3", name: "PG Standard", code: "pg_standard", semesterCount: 4, isSystemDefault: true },
    { id: "4", name: "Integrated", code: "integrated", semesterCount: 10, isSystemDefault: true },
  ];
}

/**
 * Service validation: Verifies that a course belongs to a specific college.
 */
export async function validateCourseCollege(courseId: string, collegeId: string): Promise<boolean> {
  if (!courseId || !collegeId) return false;
  try {
    const cleanId = sanitizeSlugOrCode(courseId);
    let query = supabase.from("courses").select("college_id");
    query = isUuid(courseId)
      ? query.eq("id", courseId)
      : query.or(`slug.ilike.${cleanId},short_name.ilike.${cleanId}`);

    const { data } = await query.maybeSingle();
    return Boolean(data && data.college_id === collegeId);
  } catch {
    return false;
  }
}

/**
 * Service validation: Verifies that a question paper belongs to a specific college.
 */
export async function validateQuestionPaperCollege(paperId: string, collegeId: string): Promise<boolean> {
  if (!paperId || !collegeId) return false;
  try {
    const { data } = await supabase
      .from("question_papers")
      .select("college_id")
      .eq("id", paperId)
      .maybeSingle();
    return Boolean(data && data.college_id === collegeId);
  } catch {
    return false;
  }
}
