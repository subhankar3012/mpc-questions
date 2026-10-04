import { supabase } from "@/lib/supabase";
import { slugify } from "@/data/mock";
import { store } from "./store";
import { assertCollegeId } from "./academicStructureService";

export type { SemesterTemplate } from "@/types";

export interface AdminCollege {
  id: string;
  name: string;
  shortName: string;
  slug: string;
  location?: string;
  city?: string;
  district?: string;
  state?: string;
  website?: string;
  logoUrl?: string;
  bannerUrl?: string;
  isActive: boolean;
  degreeTypesCount?: number;
  coursesCount?: number;
  questionPapersCount?: number;
}

export interface AcademicTreePaperItem {
  id: string;
  title: string;
  paperName: string;
  paperCode?: string;
  year: number;
  examType: string;
  status: string;
}

export interface AcademicTreeSemesterNode {
  id: string;
  semesterNumber: number;
  name: string;
  sortOrder: number;
  isActive: boolean;
  isArchived: boolean;
  questionPapersCount: number;
  questionPapers: AcademicTreePaperItem[];
}

export interface AcademicTreeCourseNode {
  id: string;
  name: string;
  shortName: string;
  slug: string;
  mode?: string;
  durationSemesters: number;
  isActive: boolean;
  semesterTemplateCode?: string | null;
  semesters: AcademicTreeSemesterNode[];
  questionPapersCount: number;
}

export interface AcademicTreeStreamNode {
  id: string;
  name: string;
  slug: string;
  sortOrder: number;
  isActive: boolean;
  courses: AcademicTreeCourseNode[];
}

export interface AcademicTreeDegreeNode {
  id: string;
  name: string;
  slug: string;
  sortOrder: number;
  isActive: boolean;
  streams: AcademicTreeStreamNode[];
}

export interface CollegeAcademicTree {
  college: AdminCollege;
  degrees: AcademicTreeDegreeNode[];
  summary: {
    totalDegrees: number;
    totalStreams: number;
    totalCourses: number;
    totalSemesters: number;
    totalQuestionPapers: number;
  };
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
    const { data: collegesData, error } = await supabase
      .from("colleges")
      .select("id, name, short_name, slug, description, city, district, state, website, logo_url, banner_url, is_active")
      .order("name");

    if (!error && collegesData && collegesData.length > 0) {
      // Aggregate real academic counts
      const [{ data: coursesData }, { data: qpData }] = await Promise.all([
        supabase.from("courses").select("id, college_id, course_type_id"),
        supabase.from("question_papers").select("id, college_id"),
      ]);

      const coursesByCollege: Record<string, number> = {};
      const degreesByCollege: Record<string, Set<string>> = {};
      for (const c of coursesData || []) {
        coursesByCollege[c.college_id] = (coursesByCollege[c.college_id] || 0) + 1;
        if (c.course_type_id) {
          if (!degreesByCollege[c.college_id]) degreesByCollege[c.college_id] = new Set();
          degreesByCollege[c.college_id].add(c.course_type_id);
        }
      }

      const qpsByCollege: Record<string, number> = {};
      for (const qp of qpData || []) {
        qpsByCollege[qp.college_id] = (qpsByCollege[qp.college_id] || 0) + 1;
      }

      return collegesData.map((c) => ({
        id: c.id,
        name: c.name,
        shortName: c.short_name || "MPC",
        slug: c.slug || "mpc",
        location: c.description || [c.city, c.district, c.state].filter(Boolean).join(", ") || "",
        city: c.city || undefined,
        district: c.district || undefined,
        state: c.state || undefined,
        website: c.website || undefined,
        logoUrl: c.logo_url || undefined,
        bannerUrl: c.banner_url || undefined,
        isActive: c.is_active ?? true,
        degreeTypesCount: degreesByCollege[c.id]?.size || 0,
        coursesCount: coursesByCollege[c.id] || 0,
        questionPapersCount: qpsByCollege[c.id] || 0,
      }));
    }
  } catch (err) {
    console.warn("[AdminService] Fallback to local store for colleges:", err);
  }

  return store.get().colleges.map((c) => ({
    id: c.id,
    name: c.name,
    shortName: c.code || c.shortName || "MPC",
    slug: c.slug || c.id,
    location: c.location || "",
    isActive: c.isActive ?? true,
    degreeTypesCount: 0,
    coursesCount: 0,
    questionPapersCount: 0,
  }));
}

export async function getAdminCollegeById(collegeId: string): Promise<AdminCollege | null> {
  if (!collegeId) return null;
  try {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(collegeId);
    let query = supabase
      .from("colleges")
      .select("id, name, short_name, slug, description, city, district, state, website, logo_url, banner_url, is_active");

    if (isUuid) {
      query = query.eq("id", collegeId);
    } else {
      query = query.or(`slug.ilike.${collegeId},short_name.ilike.${collegeId}`);
    }

    const { data: college, error } = await query.maybeSingle();
    if (error || !college) return null;

    // Count dependent entities for this college
    const [{ data: coursesData }, { count: qpCount }] = await Promise.all([
      supabase.from("courses").select("id, course_type_id").eq("college_id", college.id),
      supabase.from("question_papers").select("id", { count: "exact", head: true }).eq("college_id", college.id),
    ]);

    const distinctDegrees = new Set((coursesData || []).map((c) => c.course_type_id).filter(Boolean));

    return {
      id: college.id,
      name: college.name,
      shortName: college.short_name || "MPC",
      slug: college.slug || "mpc",
      location: college.description || [college.city, college.district, college.state].filter(Boolean).join(", ") || "",
      city: college.city || undefined,
      district: college.district || undefined,
      state: college.state || undefined,
      website: college.website || undefined,
      logoUrl: college.logo_url || undefined,
      bannerUrl: college.banner_url || undefined,
      isActive: college.is_active ?? true,
      degreeTypesCount: distinctDegrees.size,
      coursesCount: coursesData?.length || 0,
      questionPapersCount: qpCount ?? 0,
    };
  } catch (err) {
    console.error("[AdminService] Error fetching college by id:", err);
    return null;
  }
}

export async function createCollege(input: {
  name: string;
  shortName: string;
  slug?: string;
  city?: string;
  district?: string;
  state?: string;
  location?: string;
  website?: string;
  logoUrl?: string;
  bannerUrl?: string;
  isActive?: boolean;
}): Promise<AdminCollege> {
  const cleanName = input.name.trim();
  const cleanShort = input.shortName.trim().toUpperCase();
  const slug = (input.slug?.trim() || slugify(cleanShort || cleanName)).toLowerCase();

  // Validate slug uniqueness
  const { data: existing } = await supabase
    .from("colleges")
    .select("id")
    .eq("slug", slug)
    .maybeSingle();

  if (existing) {
    throw new Error(`A college with slug '${slug}' already exists. Please choose a unique slug or short code.`);
  }

  const { data, error } = await supabase
    .from("colleges")
    .insert({
      name: cleanName,
      short_name: cleanShort,
      slug,
      description: input.location?.trim() || null,
      city: input.city?.trim() || null,
      district: input.district?.trim() || null,
      state: input.state?.trim() || null,
      website: input.website?.trim() || null,
      logo_url: input.logoUrl?.trim() || null,
      banner_url: input.bannerUrl?.trim() || null,
      is_active: input.isActive ?? true,
    })
    .select("id, name, short_name, slug, description, city, district, state, website, logo_url, banner_url, is_active")
    .single();

  if (error || !data) {
    throw new Error(error?.message || "Failed to create college");
  }

  const created: AdminCollege = {
    id: data.id,
    name: data.name,
    shortName: data.short_name,
    slug: data.slug,
    location: data.description || [data.city, data.district, data.state].filter(Boolean).join(", ") || "",
    city: data.city || undefined,
    district: data.district || undefined,
    state: data.state || undefined,
    website: data.website || undefined,
    logoUrl: data.logo_url || undefined,
    bannerUrl: data.banner_url || undefined,
    isActive: data.is_active ?? true,
    degreeTypesCount: 0,
    coursesCount: 0,
    questionPapersCount: 0,
  };

  store.update((db) => {
    db.colleges = [
      ...db.colleges,
      {
        id: created.slug,
        code: created.shortName,
        shortName: created.shortName,
        name: created.name,
        location: created.location,
        slug: created.slug,
        isActive: created.isActive,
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
    slug?: string;
    city?: string;
    district?: string;
    state?: string;
    location?: string;
    website?: string;
    logoUrl?: string;
    bannerUrl?: string;
    isActive?: boolean;
  }
): Promise<void> {
  const updateObj: Record<string, any> = { updated_at: new Date().toISOString() };
  if (patch.name !== undefined) updateObj.name = patch.name.trim();
  if (patch.shortName !== undefined) updateObj.short_name = patch.shortName.trim().toUpperCase();
  if (patch.slug !== undefined) {
    const cleanSlug = patch.slug.trim().toLowerCase();
    // Verify uniqueness
    const { data: existing } = await supabase
      .from("colleges")
      .select("id")
      .eq("slug", cleanSlug)
      .neq("id", id)
      .maybeSingle();

    if (existing) {
      throw new Error(`A college with slug '${cleanSlug}' already exists.`);
    }
    updateObj.slug = cleanSlug;
  }
  if (patch.location !== undefined) updateObj.description = patch.location.trim();
  if (patch.city !== undefined) updateObj.city = patch.city.trim() || null;
  if (patch.district !== undefined) updateObj.district = patch.district.trim() || null;
  if (patch.state !== undefined) updateObj.state = patch.state.trim() || null;
  if (patch.website !== undefined) updateObj.website = patch.website.trim() || null;
  if (patch.logoUrl !== undefined) updateObj.logo_url = patch.logoUrl.trim() || null;
  if (patch.bannerUrl !== undefined) updateObj.banner_url = patch.bannerUrl.trim() || null;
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
  // Check if any courses or question papers exist
  const [{ count: courseCount }, { count: qpCount }] = await Promise.all([
    supabase.from("courses").select("id", { count: "exact", head: true }).eq("college_id", id),
    supabase.from("question_papers").select("id", { count: "exact", head: true }).eq("college_id", id),
  ]);

  if ((courseCount ?? 0) > 0 || (qpCount ?? 0) > 0) {
    throw new Error("This item contains existing academic data and cannot be deleted. Archive it instead.");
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
  collegeId?: string;
  name: string;
  slug?: string;
  description?: string;
  sortOrder?: number;
  isActive?: boolean;
}): Promise<AdminCourseCategory> {
  const cleanName = input.name.trim();
  const slug = input.slug?.trim() || slugify(cleanName);

  let dupQuery = supabase.from("course_types").select("id").eq("name", cleanName);
  if (input.collegeId) {
    dupQuery = dupQuery.or(`college_id.is.null,college_id.eq.${input.collegeId}`);
  }
  const { data: dup } = await dupQuery.maybeSingle();
  if (dup) {
    throw new Error(`A degree category with name '${cleanName}' already exists.`);
  }

  const { data, error } = await supabase
    .from("course_types")
    .insert({
      name: cleanName,
      slug,
      description: input.description?.trim() || null,
      sort_order: input.sortOrder ?? 1,
      is_active: input.isActive ?? true,
      college_id: input.collegeId || null,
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

export async function associateDegreeToCollege(collegeId: string, courseTypeId: string): Promise<void> {
  const validCollegeId = assertCollegeId(collegeId);
  if (!courseTypeId) throw new Error("Degree Type ID is required.");

  const { error } = await supabase
    .from("college_degree_types")
    .upsert(
      {
        college_id: validCollegeId,
        course_type_id: courseTypeId,
        is_active: true,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "college_id,course_type_id" }
    );
  if (error) throw new Error(error.message);
}

export async function removeDegreeFromCollege(collegeId: string, courseTypeId: string): Promise<void> {
  const validCollegeId = assertCollegeId(collegeId);
  if (!courseTypeId) throw new Error("Degree Type ID is required.");

  // Safety check: Check if any courses exist under this degree in this college
  const { count, error: countErr } = await supabase
    .from("courses")
    .select("id", { count: "exact", head: true })
    .eq("college_id", validCollegeId)
    .eq("course_type_id", courseTypeId);

  if (countErr) throw new Error(countErr.message);
  if ((count ?? 0) > 0) {
    throw new Error(
      `Cannot remove degree category: ${count} course(s) are currently associated with it in this college. Archive or reassign them first.`
    );
  }

  // Remove stream associations under this degree for this college
  await supabase
    .from("college_degree_subject_types")
    .delete()
    .eq("college_id", validCollegeId)
    .eq("course_type_id", courseTypeId);

  const { error } = await supabase
    .from("college_degree_types")
    .delete()
    .eq("college_id", validCollegeId)
    .eq("course_type_id", courseTypeId);

  if (error) throw new Error(error.message);
}

export async function associateStreamToCollegeDegree(
  collegeId: string,
  courseTypeId: string,
  subjectTypeId: string
): Promise<void> {
  const validCollegeId = assertCollegeId(collegeId);
  if (!courseTypeId) throw new Error("Degree Type ID is required.");
  if (!subjectTypeId) throw new Error("Stream ID is required.");

  // Ensure parent degree association exists
  await supabase
    .from("college_degree_types")
    .upsert(
      {
        college_id: validCollegeId,
        course_type_id: courseTypeId,
        is_active: true,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "college_id,course_type_id" }
    );

  const { error } = await supabase
    .from("college_degree_subject_types")
    .upsert(
      {
        college_id: validCollegeId,
        course_type_id: courseTypeId,
        subject_type_id: subjectTypeId,
        is_active: true,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "college_id,course_type_id,subject_type_id" }
    );

  if (error) throw new Error(error.message);
}

export async function removeStreamFromCollegeDegree(
  collegeId: string,
  courseTypeId: string,
  subjectTypeId: string
): Promise<void> {
  const validCollegeId = assertCollegeId(collegeId);
  if (!courseTypeId) throw new Error("Degree Type ID is required.");
  if (!subjectTypeId) throw new Error("Stream ID is required.");

  // Safety check: Check if any courses exist under this stream in this college and degree
  const { count, error: countErr } = await supabase
    .from("courses")
    .select("id", { count: "exact", head: true })
    .eq("college_id", validCollegeId)
    .eq("course_type_id", courseTypeId)
    .eq("subject_type_id", subjectTypeId);

  if (countErr) throw new Error(countErr.message);
  if ((count ?? 0) > 0) {
    throw new Error(
      `Cannot remove stream: ${count} course(s) are currently associated with it in this college. Archive or reassign them first.`
    );
  }

  const { error } = await supabase
    .from("college_degree_subject_types")
    .delete()
    .eq("college_id", validCollegeId)
    .eq("course_type_id", courseTypeId)
    .eq("subject_type_id", subjectTypeId);

  if (error) throw new Error(error.message);
}

export async function createDegreeType(input: {
  collegeId: string;
  name: string;
  slug?: string;
  description?: string;
  sortOrder?: number;
  isActive?: boolean;
}): Promise<AdminCourseCategory> {
  const collegeId = assertCollegeId(input.collegeId);
  const created = await createCourseType({ ...input, collegeId });
  try {
    await associateDegreeToCollege(collegeId, created.id);
  } catch (assocErr) {
    console.warn("[AdminService] Could not auto-associate new degree to college:", assocErr);
  }
  return created;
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
    const { count: courseCount, error: countError } = await supabase
      .from("courses")
      .select("id", { count: "exact", head: true })
      .eq("course_type_id", id);

    if (countError) throw new Error(countError.message);

    if ((courseCount ?? 0) > 0) {
      throw new Error("This item contains existing academic data and cannot be deleted. Archive it instead.");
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
  collegeId?: string;
  courseTypeId?: string;
  name: string;
  slug?: string;
  description?: string;
  sortOrder?: number;
  isActive?: boolean;
}): Promise<AdminStream> {
  const cleanName = input.name.trim();
  const slug = input.slug?.trim() || slugify(cleanName);

  let dupQuery = supabase.from("subject_types").select("id").eq("name", cleanName);
  if (input.collegeId) {
    dupQuery = dupQuery.or(`college_id.is.null,college_id.eq.${input.collegeId}`);
  }
  const { data: dup } = await dupQuery.maybeSingle();
  if (dup) {
    throw new Error(`A stream/category with name '${cleanName}' already exists.`);
  }

  const { data, error } = await supabase
    .from("subject_types")
    .insert({
      name: cleanName,
      slug,
      description: input.description?.trim() || null,
      sort_order: input.sortOrder ?? 1,
      is_active: input.isActive ?? true,
      college_id: input.collegeId || null,
      course_type_id: input.courseTypeId || null,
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

export async function createStream(input: {
  collegeId: string;
  courseTypeId?: string;
  name: string;
  slug?: string;
  description?: string;
  sortOrder?: number;
  isActive?: boolean;
}): Promise<AdminStream> {
  const collegeId = assertCollegeId(input.collegeId);
  const created = await createSubjectType({ ...input, collegeId });
  if (input.courseTypeId) {
    try {
      await associateStreamToCollegeDegree(collegeId, input.courseTypeId, created.id);
    } catch (assocErr) {
      console.warn("[AdminService] Could not auto-associate new stream to college degree:", assocErr);
    }
  }
  return created;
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
  const { count: courseCount } = await supabase
    .from("courses")
    .select("id", { count: "exact", head: true })
    .eq("subject_type_id", id);

  if ((courseCount ?? 0) > 0) {
    throw new Error("This item contains existing academic data and cannot be deleted. Archive it instead.");
  }

  const { error } = await supabase.from("subject_types").delete().eq("id", id);
  if (error) throw new Error(error.message);
}

/* ========================================================
   4. COURSES CRUD
   ======================================================== */
export async function getAdminCourses(collegeId?: string): Promise<AdminCourse[]> {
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
        course_types ( name ),
        subject_types ( name )
      `)
      .order("sort_order");

    if (collegeId) {
      query = query.eq("college_id", collegeId);
    }

    const { data, error } = await query;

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
    shortName: c.code || c.shortName || "",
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
  semesterTemplateCode?: string;
  mode?: string;
  isActive?: boolean;
}): Promise<AdminCourse> {
  const cleanName = input.name.trim();
  const cleanShort = input.shortName.trim().toUpperCase();
  const slug = (input.slug?.trim() || slugify(cleanShort || cleanName)).toLowerCase();

  // Require explicit collegeId - no silent fallback!
  const collegeId = assertCollegeId(input.collegeId);

  // Validate slug uniqueness within this college
  const { data: existingCourse } = await supabase
    .from("courses")
    .select("id")
    .eq("college_id", collegeId)
    .eq("slug", slug)
    .maybeSingle();

  if (existingCourse) {
    throw new Error(`A course with code/slug '${slug}' already exists in this college.`);
  }

  // Derive duration from template blueprint if specified
  let count = input.durationSemesters ?? 6;
  if (input.semesterTemplateCode) {
    const { data: tmpl } = await supabase
      .from("semester_templates")
      .select("semester_count")
      .eq("code", input.semesterTemplateCode)
      .maybeSingle();

    if (tmpl?.semester_count) {
      count = tmpl.semester_count;
    }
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
      duration_semesters: count,
      semester_template_code: input.semesterTemplateCode || null,
      mode: input.mode || "Regular",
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
      mode,
      description,
      duration_semesters,
      semester_template_code,
      is_active,
      course_types ( name ),
      subject_types ( name )
    `)
    .single();

  if (error || !data) {
    throw new Error(error?.message || "Failed to create course");
  }

  // Automatically create independent default semester rows for this course based on the blueprint
  const semesterInserts = Array.from({ length: count }, (_, i) => ({
    course_id: data.id,
    semester_number: i + 1,
    name: `Semester ${i + 1}`,
    sort_order: i + 1,
    is_active: true,
    is_archived: false,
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
    mode: data.mode || "Regular",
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
        shortName: created.shortName,
        slug: created.slug,
        name: created.name,
        semesters: created.durationSemesters,
        collegeId: created.collegeId,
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
    mode?: string;
    isActive?: boolean;
  }
): Promise<void> {
  const updateObj: Record<string, any> = { updated_at: new Date().toISOString() };
  if (patch.name !== undefined) updateObj.name = patch.name.trim();
  if (patch.shortName !== undefined) updateObj.short_name = patch.shortName.trim().toUpperCase();
  if (patch.slug !== undefined) updateObj.slug = patch.slug.trim().toLowerCase();
  if (patch.courseTypeId !== undefined) updateObj.course_type_id = patch.courseTypeId || null;
  if (patch.subjectTypeId !== undefined) updateObj.subject_type_id = patch.subjectTypeId || null;
  if (patch.description !== undefined) updateObj.description = patch.description.trim();
  if (patch.durationSemesters !== undefined) updateObj.duration_semesters = patch.durationSemesters;
  if (patch.mode !== undefined) updateObj.mode = patch.mode;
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

export async function archiveCourse(courseId: string, isArchived: boolean): Promise<void> {
  const { error } = await supabase
    .from("courses")
    .update({ is_active: !isArchived, updated_at: new Date().toISOString() })
    .eq("id", courseId);
  if (error) throw new Error(error.message);
}

export async function deleteCourse(id: string): Promise<void> {
  // Safeguard: Check if any semesters exist for this course
  const { count: semCount } = await supabase
    .from("semesters")
    .select("id", { count: "exact", head: true })
    .eq("course_id", id);

  if ((semCount ?? 0) > 0) {
    throw new Error("This course contains existing semester records and cannot be deleted. Archive it instead.");
  }

  // Safeguard: Check if question papers exist for this course
  const { count: qpCount } = await supabase
    .from("question_papers")
    .select("id", { count: "exact", head: true })
    .eq("course_id", id);

  if ((qpCount ?? 0) > 0) {
    throw new Error("This item contains existing academic data and cannot be deleted. Archive it instead.");
  }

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
      is_archived: false,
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
    isArchived?: boolean;
  }
): Promise<void> {
  const updateObj: Record<string, any> = { updated_at: new Date().toISOString() };
  if (patch.courseId !== undefined) updateObj.course_id = patch.courseId;
  if (patch.semesterNumber !== undefined) updateObj.semester_number = patch.semesterNumber;
  if (patch.name !== undefined) updateObj.name = patch.name.trim();
  if (patch.sortOrder !== undefined) updateObj.sort_order = patch.sortOrder;
  if (patch.isActive !== undefined) updateObj.is_active = patch.isActive;
  if (patch.isArchived !== undefined) updateObj.is_archived = patch.isArchived;

  const { error } = await supabase.from("semesters").update(updateObj).eq("id", id);
  if (error) throw new Error(error.message);
}

export async function archiveSemester(semesterId: string, isArchived: boolean): Promise<void> {
  await updateSemester(semesterId, { isArchived });
}

export async function deleteSemester(id: string): Promise<void> {
  const { count: qpCount } = await supabase
    .from("question_papers")
    .select("id", { count: "exact", head: true })
    .eq("semester_id", id);

  if ((qpCount ?? 0) > 0) {
    throw new Error("This semester contains existing question paper records and cannot be deleted. Archive it instead.");
  }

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

/* ========================================================
   7. SEMESTER TEMPLATES (Blueprints only)
   ======================================================== */
export { getSemesterTemplates } from "./academicStructureService";

/* ========================================================
   8. COLLEGE ACADEMIC TREE HIERARCHY
   ======================================================== */
export async function getCollegeAcademicHierarchy(collegeId: string): Promise<CollegeAcademicTree> {
  const validCollegeId = assertCollegeId(collegeId);
  const college = await getAdminCollegeById(validCollegeId);
  if (!college) {
    throw new Error(`College not found for id ${validCollegeId}`);
  }

  // Canonical UUID for this college in all database queries
  const canonicalCollegeId = college.id;

  // Fetch degree types, streams, courses, question papers, and associations for this college in parallel
  const [
    { data: degreeTypesData },
    { data: streamsData },
    { data: coursesData },
    { data: qpsData },
    { data: collegeDegreeTypesData },
    { data: collegeDegreeStreamsData },
  ] = await Promise.all([
    supabase
      .from("course_types")
      .select("id, name, slug, sort_order, is_active, college_id")
      .or(`college_id.is.null,college_id.eq.${canonicalCollegeId}`)
      .order("sort_order"),
    supabase
      .from("subject_types")
      .select("id, name, slug, sort_order, is_active, college_id, course_type_id")
      .or(`college_id.is.null,college_id.eq.${canonicalCollegeId}`)
      .order("sort_order"),
    supabase
      .from("courses")
      .select("id, name, short_name, slug, mode, duration_semesters, is_active, sort_order, course_type_id, subject_type_id, semester_template_code")
      .eq("college_id", canonicalCollegeId)
      .order("sort_order"),
    supabase
      .from("question_papers")
      .select("id, title, paper_code, year, exam_type, status, course_id, semester_id")
      .eq("college_id", canonicalCollegeId),
    supabase
      .from("college_degree_types")
      .select("course_type_id, is_active")
      .eq("college_id", canonicalCollegeId),
    supabase
      .from("college_degree_subject_types")
      .select("course_type_id, subject_type_id, is_active")
      .eq("college_id", canonicalCollegeId),
  ]);

  const courses = coursesData || [];
  const courseIds = courses.map((c) => c.id);

  // Build sets of explicit associations for this college
  const associatedDegreeIds = new Set(
    (collegeDegreeTypesData || []).filter((cdt: any) => cdt.is_active).map((cdt: any) => cdt.course_type_id)
  );

  const associatedStreamsByDegree = new Map<string, Set<string>>();
  for (const cdst of (collegeDegreeStreamsData || [])) {
    if (cdst.is_active) {
      if (!associatedStreamsByDegree.has(cdst.course_type_id)) {
        associatedStreamsByDegree.set(cdst.course_type_id, new Set());
      }
      associatedStreamsByDegree.get(cdst.course_type_id)!.add(cdst.subject_type_id);
    }
  }

  // Fetch semesters for all courses belonging to this college
  let semestersData: any[] = [];
  if (courseIds.length > 0) {
    const { data: sems } = await supabase
      .from("semesters")
      .select("id, course_id, semester_number, name, sort_order, is_active, is_archived")
      .in("course_id", courseIds)
      .order("semester_number");
    semestersData = sems || [];
  }

  // Group question papers by semester_id
  const qpsBySemester: Record<string, AcademicTreePaperItem[]> = {};
  const qpsByCourse: Record<string, number> = {};
  for (const qp of qpsData || []) {
    if (qp.semester_id) {
      if (!qpsBySemester[qp.semester_id]) qpsBySemester[qp.semester_id] = [];
      qpsBySemester[qp.semester_id].push({
        id: qp.id,
        title: qp.title || "Untitled Question Paper",
        paperName: qp.title || "Subject",
        paperCode: qp.paper_code || undefined,
        year: qp.year || new Date().getFullYear(),
        examType: qp.exam_type || "Regular",
        status: qp.status || "approved",
      });
    }
    if (qp.course_id) {
      qpsByCourse[qp.course_id] = (qpsByCourse[qp.course_id] || 0) + 1;
    }
  }

  // Group semesters by course_id
  const semestersByCourse: Record<string, AcademicTreeSemesterNode[]> = {};
  for (const s of semestersData) {
    if (!semestersByCourse[s.course_id]) semestersByCourse[s.course_id] = [];
    const paperItems = qpsBySemester[s.id] || [];
    semestersByCourse[s.course_id].push({
      id: s.id,
      semesterNumber: s.semester_number,
      name: s.name || `Semester ${s.semester_number}`,
      sortOrder: s.sort_order || s.semester_number,
      isActive: s.is_active ?? true,
      isArchived: s.is_archived ?? false,
      questionPapersCount: paperItems.length,
      questionPapers: paperItems,
    });
  }

  // Lookup for streams / subject_types
  const allStreams = streamsData || [];
  const streamMap = new Map<string, any>(allStreams.map((st) => [st.id, st]));

  // Build degrees array
  const degrees: AcademicTreeDegreeNode[] = [];
  const distinctStreamsSet = new Set<string>();

  for (const dt of degreeTypesData || []) {
    const coursesInDegree = courses.filter((c) => c.course_type_id === dt.id);
    const isExplicitlyAssociated = associatedDegreeIds.has(dt.id);

    // CRITICAL CATEGORY RULE:
    // Only display degree types that:
    // 1. Are explicitly associated in college_degree_types, OR
    // 2. Have courses in this college, OR
    // 3. Belong specifically to this college (dt.college_id = validCollegeId)
    if (!isExplicitlyAssociated && coursesInDegree.length === 0 && dt.college_id !== validCollegeId) {
      continue;
    }

    // Determine which streams belong to this degree in this college:
    // 1. Explicitly associated streams in college_degree_subject_types
    // 2. Streams actually used by courses under this degree
    const activeStreamIds = new Set<string>();
    const associatedForThisDegree = associatedStreamsByDegree.get(dt.id);
    if (associatedForThisDegree) {
      for (const stId of associatedForThisDegree) {
        activeStreamIds.add(stId);
      }
    }
    for (const c of coursesInDegree) {
      if (c.subject_type_id) {
        activeStreamIds.add(c.subject_type_id);
      } else {
        activeStreamIds.add("general");
      }
    }

    const streamNodes: AcademicTreeStreamNode[] = [];

    // Under degrees, display active associated streams (with courses if any)
    for (const streamId of activeStreamIds) {
      distinctStreamsSet.add(streamId);
      const stDef = streamMap.get(streamId);
      const streamName = stDef ? stDef.name : streamId === "general" ? "General / Common" : "Stream";
      const streamSlug = stDef ? stDef.slug : slugify(streamName);

      const streamCourses = coursesInDegree.filter((c) =>
        streamId === "general" ? !c.subject_type_id : c.subject_type_id === streamId
      );

      const courseNodes: AcademicTreeCourseNode[] = streamCourses.map((c) => {
        const sems = semestersByCourse[c.id] || [];
        return {
          id: c.id,
          name: c.name,
          shortName: c.short_name || c.slug?.toUpperCase() || "",
          slug: c.slug,
          mode: c.mode || "Regular",
          durationSemesters: c.duration_semesters || sems.length || 6,
          isActive: c.is_active ?? true,
          semesterTemplateCode: c.semester_template_code || null,
          semesters: sems,
          questionPapersCount: qpsByCourse[c.id] || 0,
        };
      });

      // Sort courses by shortName or name
      courseNodes.sort((a, b) => a.shortName.localeCompare(b.shortName) || a.name.localeCompare(b.name));

      streamNodes.push({
        id: stDef?.id || streamId,
        name: streamName,
        slug: streamSlug,
        sortOrder: stDef?.sort_order || 0,
        isActive: stDef?.is_active ?? true,
        courses: courseNodes,
      });
    }

    // Sort streams by sortOrder then name
    streamNodes.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));

    degrees.push({
      id: dt.id,
      name: dt.name,
      slug: dt.slug,
      sortOrder: dt.sort_order || 0,
      isActive: dt.is_active ?? true,
      streams: streamNodes,
    });
  }

  // Sort degrees by sortOrder then name
  degrees.sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name));

  return {
    college,
    degrees,
    summary: {
      totalDegrees: degrees.length,
      totalStreams: distinctStreamsSet.size,
      totalCourses: courses.length,
      totalSemesters: semestersData.length,
      totalQuestionPapers: (qpsData || []).length,
    },
  };
}
