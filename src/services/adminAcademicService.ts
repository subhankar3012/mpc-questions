import { supabase } from "@/lib/supabase";
import { slugifyText } from "@/lib/postNaming";
import { isUuid } from "@/lib/uuid";

export interface AdminCollege {
  id: string;
  name: string;
  shortName: string;
  slug: string;
  description?: string;
  city?: string;
  district?: string;
  state?: string;
  website?: string;
  isActive: boolean;
  coursesCount: number;
}

export interface AdminCourseType {
  id: string;
  name: string;
  slug: string;
  description?: string;
  sortOrder: number;
  isActive: boolean;
  coursesCount: number;
}

export interface AdminSubjectType {
  id: string;
  name: string;
  slug: string;
  description?: string;
  sortOrder: number;
  isActive: boolean;
  coursesCount: number;
}

export interface AdminCourse {
  id: string;
  collegeId: string;
  collegeName?: string;
  courseTypeId?: string;
  courseTypeName?: string;
  subjectTypeId?: string;
  subjectTypeName?: string;
  name: string;
  shortName: string;
  slug: string;
  durationSemesters: number;
  description?: string;
  isActive: boolean;
  sortOrder: number;
  programLevel: "UG" | "PG";
  semestersCount: number;
  papersCount: number;
}

export interface AdminSemester {
  id: string;
  courseId: string;
  courseName?: string;
  courseShortName?: string;
  semesterNumber: number;
  name: string;
  isActive: boolean;
  papersCount: number;
}

export interface AdminExamType {
  id: string;
  name: string;
  slug: string;
  description?: string;
  sortOrder: number;
  isActive: boolean;
}

const MPC_ADMIN_COLLEGE: AdminCollege = {
  id: "mpc",
  name: "Maharaja Purna Chandra (Autonomous) College",
  shortName: "MPC",
  slug: "mpc-autonomous-college",
  description: "Baripada, Mayurbhanj, Odisha",
  city: "Baripada",
  district: "Mayurbhanj",
  state: "Odisha",
  isActive: true,
  coursesCount: 68,
};

export async function getAdminColleges(): Promise<AdminCollege[]> {
  const { count } = await supabase
    .from("departments")
    .select("id", { count: "exact", head: true })
    .eq("is_active", true);
  return [{ ...MPC_ADMIN_COLLEGE, coursesCount: count ?? 68 }];
}

export async function getAdminCourseTypes(): Promise<AdminCourseType[]> {
  const { data } = await supabase.from("departments").select("program_level");
  const ug = (data || []).filter((d) => d.program_level !== "PG").length;
  const pg = (data || []).filter((d) => d.program_level === "PG").length;
  return [
    { id: "UG", name: "UG", slug: "ug", sortOrder: 1, isActive: true, coursesCount: ug },
    { id: "PG", name: "PG", slug: "pg", sortOrder: 2, isActive: true, coursesCount: pg },
  ];
}

export async function getAdminSubjectTypes(): Promise<AdminSubjectType[]> {
  return [];
}

/**
 * Fetch all MPC programmes (`public.departments`) with semester and paper counts.
 */
export async function getAdminCourses(_collegeId?: string): Promise<AdminCourse[]> {
  const [deptsRes, semsRes, papersRes] = await Promise.all([
    supabase
      .from("departments")
      .select("id, name, short_name, slug, program_level, description, display_order, is_active")
      .order("display_order", { ascending: true })
      .order("name", { ascending: true }),
    supabase.from("semesters").select("id, department_id"),
    supabase.from("question_papers").select("id, department_id"),
  ]);

  if (deptsRes.error || !deptsRes.data) return [];

  const semCounts = new Map<string, number>();
  for (const s of semsRes.data || []) {
    semCounts.set(s.department_id, (semCounts.get(s.department_id) || 0) + 1);
  }
  const paperCounts = new Map<string, number>();
  for (const p of papersRes.data || []) {
    paperCounts.set(p.department_id, (paperCounts.get(p.department_id) || 0) + 1);
  }

  return deptsRes.data.map((d: any) => {
    const semCnt = semCounts.get(d.id) || (d.program_level === "PG" ? (d.slug === "pgdca-sfc" ? 2 : 4) : 8);
    return {
      id: d.id,
      collegeId: "mpc",
      collegeName: "MPC Autonomous College",
      courseTypeId: d.program_level || "UG",
      courseTypeName: d.program_level || "UG",
      name: d.name,
      shortName: d.short_name || d.name,
      slug: d.slug,
      durationSemesters: semCnt,
      description: d.description || undefined,
      isActive: d.is_active ?? true,
      sortOrder: d.display_order ?? 0,
      programLevel: d.program_level === "PG" ? "PG" : "UG",
      semestersCount: semCnt,
      papersCount: paperCounts.get(d.id) || 0,
    };
  });
}

export async function createCourse(input: {
  name: string;
  shortName: string;
  slug?: string;
  programLevel?: "UG" | "PG";
  durationSemesters?: number;
  description?: string;
  displayOrder?: number;
  isActive?: boolean;
}): Promise<AdminCourse> {
  const programLevel = input.programLevel === "PG" ? "PG" : "UG";
  const slug = input.slug?.trim() || slugifyText(input.name);
  const { data, error } = await supabase
    .from("departments")
    .insert({
      name: input.name.trim(),
      short_name: input.shortName.trim(),
      slug,
      program_level: programLevel,
      description: input.description?.trim() || null,
      display_order: input.displayOrder ?? 0,
      is_active: input.isActive ?? true,
    })
    .select("*")
    .single();

  if (error || !data) {
    throw new Error(error?.message || "Failed to create department");
  }

  const semTotal = Math.min(Math.max(input.durationSemesters || (programLevel === "PG" ? 4 : 8), 1), 8);
  const semInserts = Array.from({ length: semTotal }, (_, i) => ({
    department_id: data.id,
    semester_number: i + 1,
    name: `Semester ${i + 1}`,
    is_active: true,
  }));
  await supabase.from("semesters").insert(semInserts);

  return {
    id: data.id,
    collegeId: "mpc",
    name: data.name,
    shortName: data.short_name,
    slug: data.slug,
    durationSemesters: semTotal,
    description: data.description || undefined,
    isActive: data.is_active ?? true,
    sortOrder: data.display_order ?? 0,
    programLevel,
    semestersCount: semTotal,
    papersCount: 0,
  };
}

export async function updateCourse(
  id: string,
  updates: Partial<{
    name: string;
    shortName: string;
    slug: string;
    programLevel: "UG" | "PG";
    description: string;
    displayOrder: number;
    sortOrder: number;
    isActive: boolean;
  }>
): Promise<void> {
  if (!isUuid(id)) throw new Error("Invalid department ID");
  const patch: Record<string, any> = {};
  if (updates.name !== undefined) patch.name = updates.name.trim();
  if (updates.shortName !== undefined) patch.short_name = updates.shortName.trim();
  if (updates.slug !== undefined) patch.slug = updates.slug.trim();
  if (updates.programLevel !== undefined) patch.program_level = updates.programLevel;
  if (updates.description !== undefined) patch.description = updates.description.trim() || null;
  if (updates.displayOrder !== undefined || updates.sortOrder !== undefined) {
    patch.display_order = updates.displayOrder ?? updates.sortOrder ?? 0;
  }
  if (updates.isActive !== undefined) patch.is_active = updates.isActive;

  const { error } = await supabase.from("departments").update(patch).eq("id", id);
  if (error) throw new Error(error.message);
}

export async function deleteCourse(id: string): Promise<void> {
  if (!isUuid(id)) throw new Error("Invalid department ID");
  const { count } = await supabase
    .from("question_papers")
    .select("id", { count: "exact", head: true })
    .eq("department_id", id);
  if ((count ?? 0) > 0) {
    throw new Error("Cannot delete a department that has archived question papers. Deactivate it instead.");
  }
  const { error } = await supabase.from("departments").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export async function syncDepartmentSemesters(departmentId: string, count: number): Promise<void> {
  if (!isUuid(departmentId)) throw new Error("Invalid department ID");
  const clamped = Math.min(Math.max(count, 1), 8);
  for (let i = 1; i <= clamped; i++) {
    await supabase
      .from("semesters")
      .upsert(
        { department_id: departmentId, semester_number: i, name: `Semester ${i}`, is_active: true },
        { onConflict: "department_id,semester_number" }
      );
  }
}

export async function getAdminSemesters(departmentId?: string): Promise<AdminSemester[]> {
  let query = supabase
    .from("semesters")
    .select("id, department_id, semester_number, name, is_active, departments(id, name, short_name)")
    .order("semester_number", { ascending: true });

  if (departmentId && isUuid(departmentId)) {
    query = query.eq("department_id", departmentId);
  }

  const [{ data, error }, { data: paperRows }] = await Promise.all([
    query,
    supabase.from("question_papers").select("semester_id"),
  ]);

  if (error || !data) return [];

  const counts = new Map<string, number>();
  for (const p of paperRows || []) {
    if (p.semester_id) counts.set(p.semester_id, (counts.get(p.semester_id) || 0) + 1);
  }

  return data.map((s: any) => {
    const dept = Array.isArray(s.departments) ? s.departments[0] : s.departments;
    return {
      id: s.id,
      courseId: s.department_id,
      courseName: dept?.name,
      courseShortName: dept?.short_name,
      semesterNumber: s.semester_number,
      name: s.name,
      isActive: s.is_active ?? true,
      papersCount: counts.get(s.id) || 0,
    };
  });
}

export async function createSemester(input: {
  courseId: string;
  semesterNumber: number;
  name?: string;
  isActive?: boolean;
}): Promise<void> {
  const { error } = await supabase.from("semesters").insert({
    department_id: input.courseId,
    semester_number: input.semesterNumber,
    name: input.name?.trim() || `Semester ${input.semesterNumber}`,
    is_active: input.isActive ?? true,
  });
  if (error) throw new Error(error.message);
}

export async function updateSemester(
  id: string,
  updates: Partial<{ name: string; semesterNumber: number; isActive: boolean }>
): Promise<void> {
  const patch: Record<string, any> = {};
  if (updates.name !== undefined) patch.name = updates.name.trim();
  if (updates.semesterNumber !== undefined) patch.semester_number = updates.semesterNumber;
  if (updates.isActive !== undefined) patch.is_active = updates.isActive;
  const { error } = await supabase.from("semesters").update(patch).eq("id", id);
  if (error) throw new Error(error.message);
}

export async function deleteSemester(id: string): Promise<void> {
  const { error } = await supabase.from("semesters").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

export async function getAdminExamTypes(): Promise<AdminExamType[]> {
  const { data, error } = await supabase
    .from("exam_types")
    .select("id, name, slug, sort_order, is_active")
    .order("sort_order", { ascending: true });
  if (error || !data) return [];
  return data.map((et: any) => ({
    id: et.id,
    name: et.name,
    slug: et.slug,
    sortOrder: et.sort_order ?? 0,
    isActive: et.is_active ?? true,
  }));
}

export async function createExamType(input: { name: string; slug?: string; sortOrder?: number; isActive?: boolean }) {
  const { error } = await supabase.from("exam_types").insert({
    name: input.name.trim(),
    slug: input.slug?.trim() || slugifyText(input.name),
    sort_order: input.sortOrder ?? 0,
    is_active: input.isActive ?? true,
  });
  if (error) throw new Error(error.message);
}

export async function updateExamType(id: string, updates: Partial<{ name: string; slug: string; sortOrder: number; isActive: boolean }>) {
  const patch: Record<string, any> = {};
  if (updates.name !== undefined) patch.name = updates.name.trim();
  if (updates.slug !== undefined) patch.slug = updates.slug.trim();
  if (updates.sortOrder !== undefined) patch.sort_order = updates.sortOrder;
  if (updates.isActive !== undefined) patch.is_active = updates.isActive;
  const { error } = await supabase.from("exam_types").update(patch).eq("id", id);
  if (error) throw new Error(error.message);
}

export async function deleteExamType(id: string) {
  const { error } = await supabase.from("exam_types").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

// Stubs for any legacy imports during transition
export const createCollege = async () => MPC_ADMIN_COLLEGE;
export const updateCollege = async () => {};
export const deleteCollege = async () => {};
export const createCourseType = async () => {};
export const updateCourseType = async () => {};
export const deleteCourseType = async () => {};
export const createSubjectType = async () => {};
export const updateSubjectType = async () => {};
export const deleteSubjectType = async () => {};
export const getSemesterTemplates = async () => [];
