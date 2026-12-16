import { supabase, sanitizeSlugOrCode } from "@/lib/supabase";
import { isUuid } from "@/lib/uuid";
import { slugify } from "@/data/mock";
import type { Course, CourseType, Semester, SubjectType } from "@/types";
import { store } from "./store";

const LATENCY = 150;
const delay = <T,>(value: T, ms = LATENCY): Promise<T> =>
  new Promise((resolve) => setTimeout(() => resolve(value), ms));

/**
 * Fetch Degree Levels (UG, PG, Diploma, Integrated)
 */
export async function getCourseTypes(): Promise<CourseType[]> {
  return [
    { id: "UG", name: "UG", slug: "ug", sortOrder: 1, isActive: true },
    { id: "PG", name: "PG", slug: "pg", sortOrder: 2, isActive: true },
    { id: "Diploma", name: "Diploma", slug: "diploma", sortOrder: 3, isActive: true },
    { id: "Integrated", name: "Integrated", slug: "integrated", sortOrder: 4, isActive: true },
  ];
}

/**
 * Fetch MPC Autonomous College Academic Departments
 */
export async function getSubjectTypes(): Promise<SubjectType[]> {
  try {
    const { data, error } = await supabase
      .from("departments")
      .select("id, name, slug, description, display_order, is_active")
      .eq("is_active", true)
      .order("display_order");

    if (!error && data && data.length > 0) {
      return data.map((d) => ({
        id: d.id,
        name: d.name,
        slug: d.slug,
        description: d.description,
        sortOrder: d.display_order,
        isActive: d.is_active,
      }));
    }
  } catch (err) {
    console.warn("[CourseService] Error fetching departments:", err);
  }

  return [
    { id: "arts", name: "Arts", slug: "arts", sortOrder: 1, isActive: true },
    { id: "science", name: "Science", slug: "science", sortOrder: 2, isActive: true },
    { id: "commerce", name: "Commerce", slug: "commerce", sortOrder: 3, isActive: true },
    { id: "self-financing", name: "Self-Financing", slug: "self-financing", sortOrder: 4, isActive: true },
  ];
}

export interface CourseQueryOptions {
  collegeId?: string;
  departmentId?: string;
  courseTypeId?: string;
  subjectTypeId?: string;
  search?: string;
  isActive?: boolean;
}

/**
 * Fetch Courses from MPC v2 `courses` joined with `departments`.
 */
export const getCourses = async (
  optionsOrDept?: string | CourseQueryOptions
): Promise<Course[]> => {
  const options: CourseQueryOptions =
    typeof optionsOrDept === "string"
      ? { departmentId: optionsOrDept }
      : optionsOrDept || {};

  const { departmentId, subjectTypeId, courseTypeId, search, isActive = true } = options;
  const deptFilter = departmentId || subjectTypeId;

  try {
    let query = supabase
      .from("departments")
      .select(`
        id,
        name,
        short_name,
        slug,
        program_level,
        display_order,
        description,
        is_active
      `);

    if (isActive) {
      query = query.eq("is_active", true);
    }

    if (deptFilter && isUuid(deptFilter as unknown)) {
      query = query.eq("id", deptFilter);
    } else if (deptFilter) {
      const cleanDept = sanitizeSlugOrCode(deptFilter);
      if (cleanDept) {
        query = query.or(`slug.ilike.${cleanDept},name.ilike.${cleanDept}`);
      }
    }

    if (courseTypeId && ["UG", "PG"].includes(courseTypeId)) {
      query = query.eq("program_level", courseTypeId);
    }

    if (search && search.trim()) {
      const q = search.trim();
      query = query.or(`name.ilike.%${q}%,short_name.ilike.%${q}%,slug.ilike.%${q}%`);
    }

    const { data, error } = await query.order("display_order");
    if (!error && data && data.length > 0) {
      return data.map((c: any) => {
        const sems = c.program_level === "PG" ? 4 : 8;
        return {
          id: c.id,
          code: c.short_name || c.slug?.toUpperCase() || "DEPT",
          shortName: c.short_name || c.name,
          name: c.name,
          semesters: sems,
          durationSemesters: sems,
          collegeId: "mpc",
          collegeSlug: "mpc-autonomous-college",
          collegeName: "MPC Autonomous College, Baripada",
          college: "MPC",
          courseTypeId: c.program_level || "UG",
          subjectTypeId: c.id,
          mode: "Regular",
          sortOrder: c.display_order || 0,
          slug: c.slug,
          description: c.description,
          isActive: c.is_active,
          courseType: c.program_level
            ? {
                id: c.program_level,
                name: c.program_level,
                slug: String(c.program_level).toLowerCase(),
                sortOrder: 0,
                isActive: true,
              }
            : undefined,
          subjectType: {
            id: c.id,
            name: c.name,
            slug: c.slug,
            sortOrder: c.display_order || 0,
            isActive: c.is_active ?? true,
          },
        };
      });
    }
  } catch (err) {
    console.warn("[CourseService] Supabase courses query error:", err);
  }

  return delay(store.get().courses);
};

/**
 * Fetch Semesters for a specific MPC course.
 */
export async function getSemesters(courseIdOrSlug: string, _unused?: string): Promise<Semester[]> {
  if (!courseIdOrSlug) return [];
  try {
    let query = supabase.from("departments").select("id, program_level");
    const cleanId = sanitizeSlugOrCode(courseIdOrSlug);
    query = isUuid(courseIdOrSlug as unknown)
      ? query.eq("id", courseIdOrSlug)
      : query.or(`slug.ilike.${cleanId},short_name.ilike.${cleanId}`);

    const { data: courseRow } = await query.maybeSingle();

    if (courseRow) {
      const { data, error } = await supabase
        .from("semesters")
        .select("id, department_id, semester_number, name, is_active")
        .eq("department_id", courseRow.id)
        .eq("is_active", true)
        .order("semester_number");

      if (!error && data && data.length > 0) {
        return data.map((s) => ({
          id: s.id,
          courseId: s.department_id,
          semesterNumber: s.semester_number,
          name: s.name || `Semester ${s.semester_number}`,
          sortOrder: s.semester_number,
          isActive: s.is_active,
          isArchived: false,
        }));
      }

      const count = courseRow.program_level === "PG" ? 4 : 8;
      return Array.from({ length: count }, (_, i) => ({
        id: `sem-${i + 1}`,
        courseId: courseRow.id,
        semesterNumber: i + 1,
        name: `Semester ${i + 1}`,
        sortOrder: i + 1,
        isActive: true,
        isArchived: false,
      }));
    }
  } catch (err) {
    console.warn("[CourseService] Error fetching semesters:", err);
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
 * Fetch a single course by ID, slug, or short_name.
 */
export const getCourse = async (id: string, _unused?: string): Promise<Course> => {
  try {
    const cleanId = sanitizeSlugOrCode(id);
    let query = supabase
      .from("departments")
      .select(`
        id,
        name,
        short_name,
        slug,
        program_level,
        description,
        display_order,
        is_active
      `);

    query = isUuid(id as unknown)
      ? query.eq("id", id)
      : query.or(`slug.ilike.${cleanId},short_name.ilike.${cleanId}`);

    const { data: row, error } = await query.maybeSingle();

    if (!error && row) {
      const r: any = row;
      const deptObj = Array.isArray(r.departments) ? r.departments[0] : r.departments;

      return {
        id: r.id,
        code: r.short_name || r.slug?.toUpperCase() || "COURSE",
        shortName: r.short_name,
        name: r.name,
        slug: r.slug,
        mode: r.mode || "Regular",
        courseTypeId: r.degree_level,
        subjectTypeId: r.department_id,
        semesters: r.duration_semesters || 6,
        durationSemesters: r.duration_semesters || 6,
        collegeId: "mpc",
        collegeSlug: "mpc-autonomous-college",
        college: "MPC",
        description: r.description,
        subjectType: deptObj
          ? {
              id: deptObj.id,
              name: deptObj.name,
              slug: deptObj.slug,
              sortOrder: deptObj.display_order || 0,
              isActive: deptObj.is_active ?? true,
            }
          : undefined,
      };
    }
  } catch (err) {
    console.warn("[CourseService] getCourse error:", err);
  }

  const c = store.get().courses.find((x) => x.id === id);
  if (!c) throw new Error("Course not found");
  return delay(c);
};

export const getCourseBySlug = async (params: {
  collegeId?: string;
  slug: string;
}): Promise<Course> => {
  return getCourse(params.slug);
};

export async function addCourse(
  code: string,
  name: string,
  semesters: number,
  _collegeId?: string
): Promise<Course> {
  await delay(null, 100);
  const course: Course = {
    id: slugify(code),
    code: code.toUpperCase().trim(),
    name: name.trim(),
    semesters,
    collegeId: "mpc",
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
