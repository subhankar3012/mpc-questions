import { supabase } from "@/lib/supabase";
import { slugify } from "@/data/mock";
import { store } from "./store";

export interface AdminCollege {
  id: string;
  name: string;
  shortName: string;
  slug: string;
  location?: string;
  isActive: boolean;
}

export interface AdminCourseCategory {
  id: string;
  name: string;
  slug: string;
  description?: string;
  sortOrder: number;
  isActive: boolean;
  coursesCount?: number;
}

export interface AdminStream {
  id: string;
  name: string;
  slug: string;
  description?: string;
  sortOrder: number;
  isActive: boolean;
}

export interface AdminCourse {
  id: string;
  collegeId: string;
  courseTypeId?: string;
  courseTypeName?: string;
  subjectTypeId?: string;
  subjectTypeName?: string;
  name: string;
  shortName: string;
  slug: string;
  description?: string;
  durationSemesters: number;
  mode?: string;
  sortOrder?: number;
  isActive: boolean;
}

export interface AdminSemester {
  id: string;
  courseId: string;
  courseName?: string;
  courseShortName?: string;
  semesterNumber: number;
  name: string;
  sortOrder: number;
  isActive: boolean;
}

export interface AdminExamType {
  id: string;
  name: string;
  slug: string;
  description?: string;
  sortOrder: number;
  isActive: boolean;
}

/* ========================================================
   1. COLLEGES CRUD
   ======================================================== */
export async function getAdminColleges(): Promise<AdminCollege[]> {
  try {
    const { data, error } = await supabase
      .from("colleges")
      .select("id, name, short_name, slug, description, is_active")
      .order("name");

    if (!error && data && data.length > 0) {
      return data.map((c) => ({
        id: c.id,
        name: c.name,
        shortName: c.short_name || "MPC",
        slug: c.slug || "mpc",
        location: c.description || "",
        isActive: c.is_active ?? true,
      }));
    }
  } catch (err) {
    console.warn("[AdminService] Fallback to local store for colleges:", err);
  }

  return store.get().colleges.map((c) => ({
    id: c.id,
    name: c.name,
    shortName: c.code,
    slug: c.id,
    location: c.location || "",
    isActive: true,
  }));
}

export async function createCollege(input: {
  name: string;
  shortName: string;
  location?: string;
  isActive?: boolean;
}): Promise<AdminCollege> {
  const cleanName = input.name.trim();
  const cleanShort = input.shortName.trim().toUpperCase();
  const slug = slugify(cleanShort || cleanName);

  const { data, error } = await supabase
    .from("colleges")
    .insert({
      name: cleanName,
      short_name: cleanShort,
      slug,
      description: input.location?.trim() || null,
      is_active: input.isActive ?? true,
    })
    .select("id, name, short_name, slug, description, is_active")
    .single();

  if (error || !data) {
    throw new Error(error?.message || "Failed to create college");
  }

  const created: AdminCollege = {
    id: data.id,
    name: data.name,
    shortName: data.short_name,
    slug: data.slug,
    location: data.description || "",
    isActive: data.is_active,
  };

  store.update((db) => {
    db.colleges = [
      ...db.colleges,
      {
        id: created.slug,
        code: created.shortName,
        name: created.name,
        location: created.location,
      },
    ];
  });

  return created;
}

export async function updateCollege(
  id: string,
  patch: {
    name?: string;
    shortName?: string;
    location?: string;
    isActive?: boolean;
  }
): Promise<void> {
  const updateObj: Record<string, any> = { updated_at: new Date().toISOString() };
  if (patch.name !== undefined) updateObj.name = patch.name.trim();
  if (patch.shortName !== undefined) updateObj.short_name = patch.shortName.trim().toUpperCase();
  if (patch.location !== undefined) updateObj.description = patch.location.trim();
  if (patch.isActive !== undefined) updateObj.is_active = patch.isActive;

  const { error } = await supabase.from("colleges").update(updateObj).eq("id", id);
  if (error) throw new Error(error.message);

  store.update((db) => {
    db.colleges = db.colleges.map((c) => {
      if (c.id === id || c.code === patch.shortName) {
        return {
          ...c,
          name: patch.name || c.name,
          code: patch.shortName || c.code,
          location: patch.location !== undefined ? patch.location : c.location,
        };
      }
      return c;
    });
  });
}

export async function deleteCollege(id: string): Promise<void> {
  // Check if any courses depend on this college
  const { data: courses } = await supabase
    .from("courses")
    .select("id")
    .eq("college_id", id)
    .limit(1);

  if (courses && courses.length > 0) {
    // If courses exist, soft-disable instead of hard deletion to avoid FK violations
    await updateCollege(id, { isActive: false });
    return;
  }

  const { error } = await supabase.from("colleges").delete().eq("id", id);
  if (error) throw new Error(error.message);

  store.update((db) => {
    db.colleges = db.colleges.filter((c) => c.id !== id);
  });
}

/* ========================================================
   2. COURSE CATEGORIES (course_types) CRUD
   ======================================================== */
export async function getAdminCourseTypes(): Promise<AdminCourseCategory[]> {
  try {
    const { data, error } = await supabase
      .from("course_types")
      .select("id, name, slug, description, sort_order, is_active, courses(count)")
      .order("sort_order");

    if (!error && data) {
      return data.map((d: any) => ({
        id: d.id,
        name: d.name,
        slug: d.slug,
        description: d.description || "",
        sortOrder: d.sort_order || 0,
        isActive: d.is_active ?? true,
        coursesCount:
          Array.isArray(d.courses) && d.courses[0]?.count != null
            ? Number(d.courses[0].count)
            : 0,
      }));
    }
  } catch (err) {
    console.warn("[AdminService] Fallback for course_types:", err);
  }
  return [];
}

export async function createCourseType(input: {
  name: string;
  slug?: string;
  description?: string;
  sortOrder?: number;
  isActive?: boolean;
}): Promise<AdminCourseCategory> {
  const cleanName = input.name.trim();
  const slug = input.slug?.trim() || slugify(cleanName);

  const { data, error } = await supabase
    .from("course_types")
    .insert({
      name: cleanName,
      slug,
      description: input.description?.trim() || null,
      sort_order: input.sortOrder ?? 1,
      is_active: input.isActive ?? true,
    })
    .select("id, name, slug, description, sort_order, is_active")
    .single();

  if (error || !data) {
    throw new Error(error?.message || "Failed to create category");
  }

  return {
    id: data.id,
    name: data.name,
    slug: data.slug,
    description: data.description || "",
    sortOrder: data.sort_order,
    isActive: data.is_active,
    coursesCount: 0,
  };
}

export async function updateCourseType(
  id: string,
  patch: {
    name?: string;
    slug?: string;
    description?: string;
    sortOrder?: number;
    isActive?: boolean;
  }
): Promise<void> {
  const updateObj: Record<string, any> = { updated_at: new Date().toISOString() };
  if (patch.name !== undefined) updateObj.name = patch.name.trim();
  if (patch.slug !== undefined) updateObj.slug = patch.slug.trim();
  if (patch.description !== undefined) updateObj.description = patch.description.trim();
  if (patch.sortOrder !== undefined) updateObj.sort_order = patch.sortOrder;
  if (patch.isActive !== undefined) updateObj.is_active = patch.isActive;

  const { error } = await supabase.from("course_types").update(updateObj).eq("id", id);
  if (error) throw new Error(error.message);
}

export async function toggleCourseTypeActive(id: string, isActive: boolean): Promise<void> {
  await updateCourseType(id, { isActive });
}

export async function deleteCourseType(id: string, reassignToCategoryId?: string): Promise<void> {
  if (reassignToCategoryId) {
    const { error: updateErr } = await supabase
      .from("courses")
      .update({ course_type_id: reassignToCategoryId, updated_at: new Date().toISOString() })
      .eq("course_type_id", id);
    if (updateErr) throw new Error(`Failed to reassign courses: ${updateErr.message}`);
  } else {
    // Check if any courses depend on this category
    const { data: courses, error: countError } = await supabase
      .from("courses")
      .select("id, name")
      .eq("course_type_id", id);

    if (countError) throw new Error(countError.message);

    if (courses && courses.length > 0) {
      throw new Error(
        `Cannot delete category directly: ${courses.length} course(s) are assigned to it. Please select a target category to reassign these courses to.`
      );
    }
  }

  const { error } = await supabase.from("course_types").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

/* ========================================================
   3. STREAMS / SUBJECT TYPES (subject_types) CRUD
   ======================================================== */
export async function getAdminSubjectTypes(): Promise<AdminStream[]> {
  try {
    const { data, error } = await supabase
      .from("subject_types")
      .select("id, name, slug, description, sort_order, is_active")
      .order("sort_order");

    if (!error && data) {
      return data.map((d) => ({
        id: d.id,
        name: d.name,
        slug: d.slug,
        description: d.description || "",
        sortOrder: d.sort_order || 0,
        isActive: d.is_active ?? true,
      }));
    }
  } catch (err) {
    console.warn("[AdminService] Fallback for subject_types:", err);
  }
  return [];
}

export async function createSubjectType(input: {
  name: string;
  slug?: string;
  description?: string;
  sortOrder?: number;
  isActive?: boolean;
}): Promise<AdminStream> {
  const cleanName = input.name.trim();
  const slug = input.slug?.trim() || slugify(cleanName);

  const { data, error } = await supabase
    .from("subject_types")
    .insert({
      name: cleanName,
      slug,
      description: input.description?.trim() || null,
      sort_order: input.sortOrder ?? 1,
      is_active: input.isActive ?? true,
    })
    .select("id, name, slug, description, sort_order, is_active")
    .single();

  if (error || !data) {
    throw new Error(error?.message || "Failed to create stream");
  }

  return {
    id: data.id,
    name: data.name,
    slug: data.slug,
    description: data.description || "",
    sortOrder: data.sort_order,
    isActive: data.is_active,
  };
}

export async function updateSubjectType(
  id: string,
  patch: {
    name?: string;
    slug?: string;
    description?: string;
    sortOrder?: number;
    isActive?: boolean;
  }
): Promise<void> {
  const updateObj: Record<string, any> = { updated_at: new Date().toISOString() };
  if (patch.name !== undefined) updateObj.name = patch.name.trim();
  if (patch.slug !== undefined) updateObj.slug = patch.slug.trim();
  if (patch.description !== undefined) updateObj.description = patch.description.trim();
  if (patch.sortOrder !== undefined) updateObj.sort_order = patch.sortOrder;
  if (patch.isActive !== undefined) updateObj.is_active = patch.isActive;

  const { error } = await supabase.from("subject_types").update(updateObj).eq("id", id);
  if (error) throw new Error(error.message);
}

export async function deleteSubjectType(id: string): Promise<void> {
  const { data: courses } = await supabase
    .from("courses")
    .select("id")
    .eq("subject_type_id", id)
    .limit(1);

  if (courses && courses.length > 0) {
    await updateSubjectType(id, { isActive: false });
    return;
  }

  const { error } = await supabase.from("subject_types").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

/* ========================================================
   4. COURSES CRUD
   ======================================================== */
export async function getAdminCourses(): Promise<AdminCourse[]> {
  try {
    const { data, error } = await supabase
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
        course_types ( name ),
        subject_types ( name )
      `)
      .order("sort_order");

    if (!error && data) {
      return data.map((c: any) => ({
        id: c.id,
        collegeId: c.college_id,
        courseTypeId: c.course_type_id,
        courseTypeName: c.course_types?.name,
        subjectTypeId: c.subject_type_id,
        subjectTypeName: c.subject_types?.name,
        name: c.name,
        shortName: c.short_name || c.slug?.toUpperCase() || "",
        slug: c.slug,
        mode: c.mode || "Regular",
        sortOrder: c.sort_order || 0,
        description: c.description || "",
        durationSemesters: c.duration_semesters || 6,
        isActive: c.is_active ?? true,
      }));
    }
  } catch (err) {
    console.warn("[AdminService] Fallback for courses:", err);
  }

  return store.get().courses.map((c) => ({
    id: c.id,
    collegeId: c.collegeId || "mpc",
    name: c.name,
    shortName: c.code,
    slug: c.id,
    description: "",
    durationSemesters: c.semesters || 6,
    isActive: true,
  }));
}

export async function createCourse(input: {
  name: string;
  shortName: string;
  slug?: string;
  collegeId?: string;
  courseTypeId?: string;
  subjectTypeId?: string;
  description?: string;
  durationSemesters?: number;
  isActive?: boolean;
}): Promise<AdminCourse> {
  const cleanName = input.name.trim();
  const cleanShort = input.shortName.trim().toUpperCase();
  const slug = input.slug?.trim() || slugify(cleanShort || cleanName);

  // Ensure collegeId is resolved
  let collegeId = input.collegeId;
  if (!collegeId) {
    const { data: mpcCollege } = await supabase
      .from("colleges")
      .select("id")
      .limit(1)
      .maybeSingle();
    collegeId = mpcCollege?.id;
  }

  const { data, error } = await supabase
    .from("courses")
    .insert({
      college_id: collegeId,
      course_type_id: input.courseTypeId || null,
      subject_type_id: input.subjectTypeId || null,
      name: cleanName,
      short_name: cleanShort,
      slug,
      description: input.description?.trim() || null,
      duration_semesters: input.durationSemesters ?? 6,
      is_active: input.isActive ?? true,
    })
    .select(`
      id,
      college_id,
      course_type_id,
      subject_type_id,
      name,
      short_name,
      slug,
      description,
      duration_semesters,
      is_active,
      course_types ( name ),
      subject_types ( name )
    `)
    .single();

  if (error || !data) {
    throw new Error(error?.message || "Failed to create course");
  }

  // Automatically create default semesters for this course
  const count = input.durationSemesters ?? 6;
  const semesterInserts = Array.from({ length: count }, (_, i) => ({
    course_id: data.id,
    semester_number: i + 1,
    name: `Semester ${i + 1}`,
    sort_order: i + 1,
    is_active: true,
  }));

  try {
    await supabase.from("semesters").insert(semesterInserts);
  } catch (semErr) {
    console.warn("[AdminService] Could not auto-seed semesters for course:", semErr);
  }

  const created: AdminCourse = {
    id: data.id,
    collegeId: data.college_id,
    courseTypeId: data.course_type_id,
    courseTypeName: (data as any).course_types?.name,
    subjectTypeId: data.subject_type_id,
    subjectTypeName: (data as any).subject_types?.name,
    name: data.name,
    shortName: data.short_name,
    slug: data.slug,
    description: data.description || "",
    durationSemesters: data.duration_semesters,
    isActive: data.is_active,
  };

  store.update((db) => {
    db.courses = [
      ...db.courses,
      {
        id: created.slug,
        code: created.shortName,
        name: created.name,
        semesters: created.durationSemesters,
      },
    ];
  });

  return created;
}

export async function updateCourse(
  id: string,
  patch: {
    name?: string;
    shortName?: string;
    slug?: string;
    courseTypeId?: string | null;
    subjectTypeId?: string | null;
    description?: string;
    durationSemesters?: number;
    isActive?: boolean;
  }
): Promise<void> {
  const updateObj: Record<string, any> = { updated_at: new Date().toISOString() };
  if (patch.name !== undefined) updateObj.name = patch.name.trim();
  if (patch.shortName !== undefined) updateObj.short_name = patch.shortName.trim().toUpperCase();
  if (patch.slug !== undefined) updateObj.slug = patch.slug.trim();
  if (patch.courseTypeId !== undefined) updateObj.course_type_id = patch.courseTypeId || null;
  if (patch.subjectTypeId !== undefined) updateObj.subject_type_id = patch.subjectTypeId || null;
  if (patch.description !== undefined) updateObj.description = patch.description.trim();
  if (patch.durationSemesters !== undefined) updateObj.duration_semesters = patch.durationSemesters;
  if (patch.isActive !== undefined) updateObj.is_active = patch.isActive;

  const { error } = await supabase.from("courses").update(updateObj).eq("id", id);
  if (error) throw new Error(error.message);

  store.update((db) => {
    db.courses = db.courses.map((c) => {
      if (c.id === id || c.code === patch.shortName) {
        return {
          ...c,
          name: patch.name || c.name,
          code: patch.shortName || c.code,
          semesters: patch.durationSemesters !== undefined ? patch.durationSemesters : c.semesters,
        };
      }
      return c;
    });
  });
}

export async function deleteCourse(id: string): Promise<void> {
  // Check if question papers exist for this course
  const { data: qps } = await supabase
    .from("question_papers")
    .select("id")
    .eq("course_id", id)
    .limit(1);

  if (qps && qps.length > 0) {
    // Disable to preserve question papers archive
    await updateCourse(id, { isActive: false });
    return;
  }

  // Delete associated semesters first
  await supabase.from("semesters").delete().eq("course_id", id);
  await supabase.from("course_papers").delete().eq("course_id", id);
  const { error } = await supabase.from("courses").delete().eq("id", id);
  if (error) throw new Error(error.message);

  store.update((db) => {
    db.courses = db.courses.filter((c) => c.id !== id);
  });
}

/* ========================================================
   5. SEMESTERS CRUD
   ======================================================== */
export async function getAdminSemesters(courseId?: string): Promise<AdminSemester[]> {
  try {
    let query = supabase
      .from("semesters")
      .select(`
        id,
        course_id,
        semester_number,
        name,
        sort_order,
        is_active,
        courses ( id, name, short_name, slug )
      `)
      .order("semester_number");

    if (courseId) {
      query = query.eq("course_id", courseId);
    }

    const { data, error } = await query;
    if (!error && data) {
      return data.map((s: any) => ({
        id: s.id,
        courseId: s.course_id,
        courseName: s.courses?.name,
        courseShortName: s.courses?.short_name || s.courses?.slug?.toUpperCase(),
        semesterNumber: s.semester_number,
        name: s.name || `Semester ${s.semester_number}`,
        sortOrder: s.sort_order || s.semester_number,
        isActive: s.is_active ?? true,
      }));
    }
  } catch (err) {
    console.warn("[AdminService] Fallback for semesters:", err);
  }
  return [];
}

export async function createSemester(input: {
  courseId: string;
  semesterNumber: number;
  name?: string;
  sortOrder?: number;
  isActive?: boolean;
}): Promise<AdminSemester> {
  const name = input.name?.trim() || `Semester ${input.semesterNumber}`;
  const sortOrder = input.sortOrder ?? input.semesterNumber;

  const { data, error } = await supabase
    .from("semesters")
    .insert({
      course_id: input.courseId,
      semester_number: input.semesterNumber,
      name,
      sort_order: sortOrder,
      is_active: input.isActive ?? true,
    })
    .select(`
      id,
      course_id,
      semester_number,
      name,
      sort_order,
      is_active,
      courses ( name, short_name )
    `)
    .single();

  if (error || !data) {
    throw new Error(error?.message || "Failed to create semester");
  }

  return {
    id: data.id,
    courseId: data.course_id,
    courseName: (data as any).courses?.name,
    courseShortName: (data as any).courses?.short_name,
    semesterNumber: data.semester_number,
    name: data.name,
    sortOrder: data.sort_order,
    isActive: data.is_active,
  };
}

export async function updateSemester(
  id: string,
  patch: {
    courseId?: string;
    semesterNumber?: number;
    name?: string;
    sortOrder?: number;
    isActive?: boolean;
  }
): Promise<void> {
  const updateObj: Record<string, any> = { updated_at: new Date().toISOString() };
  if (patch.courseId !== undefined) updateObj.course_id = patch.courseId;
  if (patch.semesterNumber !== undefined) updateObj.semester_number = patch.semesterNumber;
  if (patch.name !== undefined) updateObj.name = patch.name.trim();
  if (patch.sortOrder !== undefined) updateObj.sort_order = patch.sortOrder;
  if (patch.isActive !== undefined) updateObj.is_active = patch.isActive;

  const { error } = await supabase.from("semesters").update(updateObj).eq("id", id);
  if (error) throw new Error(error.message);
}

export async function deleteSemester(id: string): Promise<void> {
  const { error } = await supabase.from("semesters").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

/* ========================================================
   6. EXAM TYPES CRUD
   ======================================================== */
export async function getAdminExamTypes(): Promise<AdminExamType[]> {
  try {
    const { data, error } = await supabase
      .from("exam_types")
      .select("id, name, slug, description, sort_order, is_active")
      .order("sort_order");

    if (!error && data) {
      return data.map((d) => ({
        id: d.id,
        name: d.name,
        slug: d.slug,
        description: d.description || "",
        sortOrder: d.sort_order || 0,
        isActive: d.is_active ?? true,
      }));
    }
  } catch (err) {
    console.warn("[AdminService] Fallback for exam_types:", err);
  }

  return store.get().examTypes.map((name, i) => ({
    id: `et-${i}`,
    name,
    slug: slugify(name),
    description: "",
    sortOrder: i + 1,
    isActive: true,
  }));
}

export async function createExamType(input: {
  name: string;
  slug?: string;
  description?: string;
  sortOrder?: number;
  isActive?: boolean;
}): Promise<AdminExamType> {
  const cleanName = input.name.trim();
  const slug = input.slug?.trim() || slugify(cleanName);

  const { data, error } = await supabase
    .from("exam_types")
    .insert({
      name: cleanName,
      slug,
      description: input.description?.trim() || null,
      sort_order: input.sortOrder ?? 1,
      is_active: input.isActive ?? true,
    })
    .select("id, name, slug, description, sort_order, is_active")
    .single();

  if (error || !data) {
    throw new Error(error?.message || "Failed to create exam type");
  }

  const created: AdminExamType = {
    id: data.id,
    name: data.name,
    slug: data.slug,
    description: data.description || "",
    sortOrder: data.sort_order,
    isActive: data.is_active,
  };

  store.update((db) => {
    if (!db.examTypes.includes(created.name as any)) {
      db.examTypes = [...db.examTypes, created.name as any];
    }
  });

  return created;
}

export async function updateExamType(
  id: string,
  patch: {
    name?: string;
    slug?: string;
    description?: string;
    sortOrder?: number;
    isActive?: boolean;
  }
): Promise<void> {
  const updateObj: Record<string, any> = { updated_at: new Date().toISOString() };
  if (patch.name !== undefined) updateObj.name = patch.name.trim();
  if (patch.slug !== undefined) updateObj.slug = patch.slug.trim();
  if (patch.description !== undefined) updateObj.description = patch.description.trim();
  if (patch.sortOrder !== undefined) updateObj.sort_order = patch.sortOrder;
  if (patch.isActive !== undefined) updateObj.is_active = patch.isActive;

  const { error } = await supabase.from("exam_types").update(updateObj).eq("id", id);
  if (error) throw new Error(error.message);

  if (patch.name) {
    const newName = patch.name;
    store.update((db) => {
      db.examTypes = db.examTypes.map((e) => (e === id ? (newName as any) : e));
    });
  }
}

export async function deleteExamType(id: string): Promise<void> {
  const { error } = await supabase.from("exam_types").delete().eq("id", id);
  if (error) throw new Error(error.message);

  store.update((db) => {
    db.examTypes = db.examTypes.filter((e) => e !== id);
  });
}
