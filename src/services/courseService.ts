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

/**
 * Fetch Courses with optional filtering
 */
export const getCourses = async (collegeId?: string): Promise<Course[]> => {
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
        colleges ( name, short_name )
      `)
      .eq("is_active", true)
      .order("sort_order");

    const { data, error } = await query;
    if (!error && data && data.length > 0) {
      return data.map((c: any) => ({
        id: c.slug || c.id,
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
export async function getSemesters(courseIdOrSlug: string): Promise<Semester[]> {
  if (!courseIdOrSlug) return [];
  try {
    let query = supabase
      .from("courses")
      .select("id, duration_semesters");

    const cleanId = sanitizeSlugOrCode(courseIdOrSlug);
    query = isUuid(courseIdOrSlug)
      ? query.eq("id", courseIdOrSlug)
      : query.or(`slug.ilike.${cleanId},short_name.ilike.${cleanId}`);

    const { data: courseData } = await query.maybeSingle();

    if (courseData) {
      const { data, error } = await supabase
        .from("semesters")
        .select("id, course_id, semester_number, name, sort_order, is_active")
        .eq("course_id", courseData.id)
        .eq("is_active", true)
        .order("semester_number");

      if (!error && data && data.length > 0) {
        return data.map((s) => ({
          id: s.id,
          courseId: s.course_id,
          semesterNumber: s.semester_number,
          name: s.name || `Semester ${s.semester_number}`,
          sortOrder: s.sort_order,
          isActive: s.is_active,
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
  }));
}

export const getCourse = async (id: string): Promise<Course> => {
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
        duration_semesters,
        colleges ( short_name )
      `);

    const cleanId = sanitizeSlugOrCode(id);
    query = isUuid(id)
      ? query.eq("id", id)
      : query.or(`slug.ilike.${cleanId},short_name.ilike.${cleanId}`);
    const { data, error } = await query.maybeSingle();

    if (!error && data) {
      return {
        id: data.slug || data.id,
        code: data.short_name || data.slug?.toUpperCase() || "COURSE",
        name: data.name,
        slug: data.slug,
        mode: data.mode || "Regular",
        courseTypeId: data.course_type_id,
        subjectTypeId: data.subject_type_id,
        semesters: data.duration_semesters || 6,
        collegeId: data.college_id,
        college: data.colleges?.short_name || "MPC",
      };
    }
  } catch (err) {
    /* fallback to store */
  }

  const c = store.get().courses.find((x) => x.id === id);
  if (!c) throw new Error("Course not found");
  return delay(c);
};

export async function addCourse(code: string, name: string, semesters: number, collegeId = "mpc"): Promise<Course> {
  await delay(null, 100);
  const course: Course = {
    id: slugify(code),
    code: code.toUpperCase().trim(),
    name: name.trim(),
    semesters,
    collegeId,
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
