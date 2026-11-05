import { supabase, sanitizeSlugOrCode } from "@/lib/supabase";
import { isUuid } from "@/lib/uuid";
import { slugify } from "@/data/mock";
import type { Course, CourseType, Semester, SubjectType } from "@/types";
import { store } from "./store";

const LATENCY = 150;
const delay = <T,>(value: T, ms = LATENCY): Promise<T> =>
  new Promise((resolve) => setTimeout(() => resolve(value), ms));

/**
 * Fetch Course Types (UG, PG, B.Ed / ITEP, Professional, etc.)
 */
export async function getCourseTypes(): Promise<CourseType[]> {
  try {
    const { data, error } = await supabase
      .from("course_types")
      .select("id, name, slug, description, sort_order, is_active")
      .eq("is_active", true)
      .order("sort_order");

    if (!error && data && data.length > 0) {
      return data.map((d) => ({
        id: d.id,
        name: d.name,
        slug: d.slug,
        description: d.description,
        sortOrder: d.sort_order,
        isActive: d.is_active,
      }));
    }
  } catch (err) {
    console.warn("[CourseService] Using fallback course types:", err);
  }

  return [
    { id: "ug", name: "UG", slug: "ug", sortOrder: 1, isActive: true },
    { id: "pg", name: "PG", slug: "pg", sortOrder: 2, isActive: true },
    { id: "pre-phd", name: "Pre-Ph.D.", slug: "pre-phd", sortOrder: 3, isActive: true },
  ];
}

/**
 * Fetch Subject Types / Streams (Arts, Science, Commerce, Self-Financing / PPP Mode, Regular)
 */
export async function getSubjectTypes(): Promise<SubjectType[]> {
  try {
    const { data, error } = await supabase
      .from("subject_types")
      .select("id, name, slug, description, sort_order, is_active")
      .eq("is_active", true)
      .order("sort_order");

    if (!error && data && data.length > 0) {
      return data.map((d) => ({
        id: d.id,
        name: d.name,
        slug: d.slug,
        description: d.description,
        sortOrder: d.sort_order,
        isActive: d.is_active,
      }));
    }
  } catch (err) {
    console.warn("[CourseService] Using fallback subject types:", err);
  }

  return [
    { id: "arts", name: "Arts", slug: "arts", sortOrder: 1, isActive: true },
    { id: "science", name: "Science", slug: "science", sortOrder: 2, isActive: true },
    { id: "commerce", name: "Commerce", slug: "commerce", sortOrder: 3, isActive: true },
    { id: "self-financing", name: "Self-Financing / PPP Mode", slug: "self-financing", sortOrder: 4, isActive: true },
    { id: "regular", name: "Regular", slug: "regular", sortOrder: 5, isActive: true },
  ];
}

export interface CourseQueryOptions {
  collegeId?: string;
  courseTypeId?: string;
  subjectTypeId?: string;
  search?: string;
  isActive?: boolean;
}

/**
 * Fetch Courses with optional college, degree, stream and keyword filtering.
 * Backward-compatible with previous getCourses(collegeId?: string) signature.
 */
export const getCourses = async (
  optionsOrCollegeId?: string | CourseQueryOptions
): Promise<Course[]> => {
  const options: CourseQueryOptions =
    typeof optionsOrCollegeId === "string"
      ? { collegeId: optionsOrCollegeId }
      : optionsOrCollegeId || {};

  const { collegeId, courseTypeId, subjectTypeId, search, isActive = true } = options;

  try {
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
        colleges ( id, name, short_name, slug ),
        course_types ( id, name, slug ),
        subject_types ( id, name, slug )
      `);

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

    if (isActive) {
      query = query.eq("is_active", true);
    }
    if (resolvedCollegeId) {
      query = query.eq("college_id", resolvedCollegeId);
    }
    if (resolvedCourseTypeId) {
      query = query.eq("course_type_id", resolvedCourseTypeId);
    }
    if (resolvedSubjectTypeId) {
      query = query.eq("subject_type_id", resolvedSubjectTypeId);
    }
    if (search && search.trim()) {
      const q = search.trim();
      query = query.or(`name.ilike.%${q}%,short_name.ilike.%${q}%,slug.ilike.%${q}%`);
    }

    const { data, error } = await query.order("sort_order");
    if (!error && data && data.length > 0) {
      return data.map((c: any) => {
        const collegeObj = Array.isArray(c.colleges) ? c.colleges[0] : c.colleges;
        const ctObj = Array.isArray(c.course_types) ? c.course_types[0] : c.course_types;
        const stObj = Array.isArray(c.subject_types) ? c.subject_types[0] : c.subject_types;

        return {
          id: c.id,
          code: c.short_name || c.slug?.toUpperCase() || "COURSE",
          name: c.name,
          semesters: c.duration_semesters || 6,
          durationSemesters: c.duration_semesters || 6,
          collegeId: c.college_id,
          collegeSlug: collegeObj?.slug || "mpc-autonomous-college",
          collegeName: collegeObj?.name || (collegeObj?.slug === "nc-autonomous-college" ? "NC Autonomous College" : "MPC Autonomous College"),
          college: collegeObj?.short_name || collegeObj?.name || "MPC",
          courseTypeId: c.course_type_id,
          subjectTypeId: c.subject_type_id,
          mode: c.mode || "Regular",
          sortOrder: c.sort_order || 0,
          slug: c.slug,
          isActive: c.is_active,
          courseType: ctObj
            ? {
                id: ctObj.id,
                name: ctObj.name,
                slug: ctObj.slug,
                sortOrder: ctObj.sort_order || 0,
                isActive: ctObj.is_active ?? true,
              }
            : undefined,
          subjectType: stObj
            ? {
                id: stObj.id,
                name: stObj.name,
                slug: stObj.slug,
                sortOrder: stObj.sort_order || 0,
                isActive: stObj.is_active ?? true,
              }
            : undefined,
        };
      });
    }
  } catch (err) {
    console.warn("[CourseService] Supabase courses fallback to local store:", err);
  }

  return delay(
    store
      .get()
      .courses.filter((c) => !collegeId || !c.collegeId || c.collegeId === collegeId),
  );
};

/**
 * Fetch Semesters for a specific course
 */
export async function getSemesters(courseIdOrSlug: string, collegeId?: string): Promise<Semester[]> {
  if (!courseIdOrSlug) return [];
  try {
    let resolvedCollegeId = collegeId;
    if (collegeId && !isUuid(collegeId)) {
      const { data: col } = await supabase.from("colleges").select("id").eq("slug", collegeId).maybeSingle();
      if (col?.id) resolvedCollegeId = col.id;
    }

    let query = supabase
      .from("courses")
      .select("id, duration_semesters, college_id, colleges(slug)");

    const cleanId = sanitizeSlugOrCode(courseIdOrSlug);
    query = isUuid(courseIdOrSlug)
      ? query.eq("id", courseIdOrSlug)
      : query.or(`slug.ilike.${cleanId},short_name.ilike.${cleanId}`);

    if (resolvedCollegeId) {
      query = query.eq("college_id", resolvedCollegeId);
    }

    const { data: courseRows, error: courseError } = await query.limit(5);

    if (!courseError && courseRows && courseRows.length > 0) {
      const courseData =
        courseRows.find(
          (r: any) =>
            r.college_id === "a58cc112-04d2-46f3-9feb-5149acb9c735" ||
            (Array.isArray(r.colleges) ? r.colleges[0]?.slug : r.colleges?.slug) === "mpc-autonomous-college"
        ) || courseRows[0];

      const { data, error } = await supabase
        .from("semesters")
        .select("id, course_id, semester_number, name, sort_order, is_active, is_archived")
        .eq("course_id", courseData.id)
        .eq("is_active", true)
        .eq("is_archived", false)
        .order("semester_number");

      if (!error && data && data.length > 0) {
        return data.map((s) => ({
          id: s.id,
          courseId: s.course_id,
          semesterNumber: s.semester_number,
          name: s.name || `Semester ${s.semester_number}`,
          sortOrder: s.sort_order,
          isActive: s.is_active,
          isArchived: s.is_archived ?? false,
        }));
      }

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
    console.warn("[CourseService] Using fallback semesters:", err);
  }

  const lower = courseIdOrSlug.toLowerCase();
  const count = lower.includes("mca") || lower.includes("m.c.a") ? 4 : 6;
  return Array.from({ length: count }, (_, i) => ({
    id: `sem-${i + 1}`,
    courseId: courseIdOrSlug,
    semesterNumber: i + 1,
    name: `Semester ${i + 1}`,
    sortOrder: i + 1,
    isActive: true,
    isArchived: false,
  }));
}

/**
 * Fetch a single course by id or slug, with optional college scoping
 */
export const getCourse = async (id: string, collegeId?: string): Promise<Course> => {
  try {
    let resolvedCollegeId = collegeId;
    if (collegeId && !isUuid(collegeId)) {
      const { data: col } = await supabase.from("colleges").select("id").eq("slug", collegeId).maybeSingle();
      if (col?.id) resolvedCollegeId = col.id;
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
        duration_semesters,
        colleges ( id, name, short_name, slug ),
        course_types ( id, name, slug ),
        subject_types ( id, name, slug )
      `);

    const cleanId = sanitizeSlugOrCode(id);
    query = isUuid(id)
      ? query.eq("id", id)
      : query.or(`slug.ilike.${cleanId},short_name.ilike.${cleanId}`);

    if (resolvedCollegeId) {
      query = query.eq("college_id", resolvedCollegeId);
    }

    const { data, error } = await query.limit(5);

    if (!error && data && data.length > 0) {
      // Disambiguate when multiple colleges offer the same programme (e.g. 'bca' at MPCAC and NCAC).
      // If no collegeId was specified, prioritize the primary founding institution (MPC Autonomous College).
      const row: any =
        data.find(
          (r: any) =>
            r.college_id === "a58cc112-04d2-46f3-9feb-5149acb9c735" ||
            (Array.isArray(r.colleges) ? r.colleges[0]?.slug : r.colleges?.slug) === "mpc-autonomous-college"
        ) || data[0];

      const collegeObj = Array.isArray(row.colleges) ? row.colleges[0] : row.colleges;
      const ctObj = Array.isArray(row.course_types) ? row.course_types[0] : row.course_types;
      const stObj = Array.isArray(row.subject_types) ? row.subject_types[0] : row.subject_types;

      return {
        id: row.slug || row.id,
        code: row.short_name || row.slug?.toUpperCase() || "COURSE",
        name: row.name,
        slug: row.slug,
        mode: row.mode || "Regular",
        courseTypeId: row.course_type_id,
        subjectTypeId: row.subject_type_id,
        semesters: row.duration_semesters || 6,
        durationSemesters: row.duration_semesters || 6,
        collegeId: row.college_id,
        collegeSlug: collegeObj?.slug || "mpc-autonomous-college",
        college: collegeObj?.short_name || collegeObj?.name || "MPC",
        courseType: ctObj
          ? {
              id: ctObj.id,
              name: ctObj.name,
              slug: ctObj.slug,
              sortOrder: ctObj.sort_order || 0,
              isActive: ctObj.is_active ?? true,
            }
          : undefined,
        subjectType: stObj
          ? {
              id: stObj.id,
              name: stObj.name,
              slug: stObj.slug,
              sortOrder: stObj.sort_order || 0,
              isActive: stObj.is_active ?? true,
            }
          : undefined,
      };
    }
  } catch (err) {
    /* fallback to store */
  }

  const c = store.get().courses.find((x) => x.id === id);
  if (!c) throw new Error("Course not found");
  return delay(c);
};

/**
 * Scoped lookup by College ID + Course Slug
 */
export const getCourseBySlug = async (params: {
  collegeId: string;
  slug: string;
}): Promise<Course> => {
  return getCourse(params.slug, params.collegeId);
};

export async function addCourse(
  code: string,
  name: string,
  semesters: number,
  collegeId: string
): Promise<Course> {
  if (!collegeId || !collegeId.trim()) {
    throw new Error("College is required for this operation.");
  }
  await delay(null, 100);
  const course: Course = {
    id: slugify(code),
    code: code.toUpperCase().trim(),
    name: name.trim(),
    semesters,
    collegeId: collegeId.trim(),
  };
  store.update((db) => {
    db.courses = [...db.courses, course];
  });
  return course;
}

export async function updateCourseSemesters(id: string, semesters: number): Promise<void> {
  await delay(null, 100);
  store.update((db) => {
    db.courses = db.courses.map((c) => (c.id === id ? { ...c, semesters } : c));
  });
}
