import { supabase } from "@/lib/supabase";
import { uploadPageToR2 } from "@/lib/r2Upload";
import { generateUuid } from "@/lib/uuid";
import { logAdminAction } from "@/services/auditService";

export interface SyllabusRecord {
  id: string;
  collegeId: string;
  courseId: string;
  regulationYear: string;
  academicSession?: string;
  title: string;
  semester?: number | null;
  fileUrl: string;
  storageKey?: string;
  fileSize?: string;
  pageCount?: number;
  description?: string;
  uploadedByName?: string;
  uploadedByEmail?: string;
  status: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  college?: {
    id: string;
    name: string;
    shortName: string;
    slug: string;
  };
  course?: {
    id: string;
    name: string;
    shortName: string;
    slug: string;
    durationSemesters?: number;
    courseTypeId?: string;
    subjectTypeId?: string;
  };
}

export interface SyllabusUploadPayload {
  collegeId: string;
  courseId: string;
  regulationYear: string;
  academicSession?: string;
  title: string;
  semester?: number | null;
  file: File;
  description?: string;
  uploadedByName?: string;
  uploadedByEmail?: string;
  turnstileToken?: string;
  signal?: AbortSignal;
}

/**
 * Fetch all syllabi with optional filters
 */
export async function getSyllabi(filters?: {
  collegeId?: string;
  collegeSlug?: string;
  courseId?: string;
  courseSlug?: string;
  regulationYear?: string;
  semester?: number;
}): Promise<SyllabusRecord[]> {
  try {
    let query = supabase
      .from("syllabi")
      .select(`
        id,
        college_id,
        course_id,
        regulation_year,
        academic_session,
        title,
        semester,
        file_url,
        storage_key,
        file_size,
        page_count,
        description,
        uploaded_by_name,
        uploaded_by_email,
        status,
        is_active,
        created_at,
        updated_at,
        colleges ( id, name, short_name, slug ),
        courses ( id, name, short_name, slug, duration_semesters, course_type_id, subject_type_id )
      `)
      .eq("is_active", true)
      .eq("status", "approved")
      .order("regulation_year", { ascending: false });

    if (filters?.collegeId) {
      query = query.eq("college_id", filters.collegeId);
    }
    if (filters?.courseId) {
      query = query.eq("course_id", filters.courseId);
    }
    if (filters?.regulationYear) {
      query = query.eq("regulation_year", filters.regulationYear);
    }
    if (typeof filters?.semester === "number") {
      query = query.eq("semester", filters.semester);
    }

    const { data, error } = await query;
    if (error) {
      console.warn("[SyllabusService] Query error:", error.message);
      return [];
    }

    if (!data) return [];

    let results = data.map((d: any) => ({
      id: d.id,
      collegeId: d.college_id,
      courseId: d.course_id,
      regulationYear: d.regulation_year,
      academicSession: d.academic_session || undefined,
      title: d.title,
      semester: d.semester,
      fileUrl: d.file_url,
      storageKey: d.storage_key || undefined,
      fileSize: d.file_size || undefined,
      pageCount: d.page_count || 0,
      description: d.description || undefined,
      uploadedByName: d.uploaded_by_name || undefined,
      uploadedByEmail: d.uploaded_by_email || undefined,
      status: d.status,
      isActive: d.is_active,
      createdAt: d.created_at,
      updatedAt: d.updated_at,
      college: d.colleges
        ? {
            id: d.colleges.id,
            name: d.colleges.name,
            shortName: d.colleges.short_name,
            slug: d.colleges.slug,
          }
        : undefined,
      course: d.courses
        ? {
            id: d.courses.id,
            name: d.courses.name,
            shortName: d.courses.short_name,
            slug: d.courses.slug,
            durationSemesters: d.courses.duration_semesters,
            courseTypeId: d.courses.course_type_id,
            subjectTypeId: d.courses.subject_type_id,
          }
        : undefined,
    }));

    // In-memory filter for slug joins if provided
    if (filters?.collegeSlug && filters.collegeSlug !== "all") {
      results = results.filter(
        (r) => r.college?.slug.toLowerCase() === filters.collegeSlug?.toLowerCase()
      );
    }
    if (filters?.courseSlug && filters.courseSlug !== "all") {
      results = results.filter(
        (r) => r.course?.slug.toLowerCase() === filters.courseSlug?.toLowerCase()
      );
    }

    return results;
  } catch (err) {
    console.warn("[SyllabusService] Unexpected error in getSyllabi:", err);
    return [];
  }
}

/**
 * Fetch a syllabus specifically for a college, course, and optional regulation year
 */
export async function getCourseSyllabi(
  collegeSlug: string,
  courseSlug: string
): Promise<SyllabusRecord[]> {
  return getSyllabi({ collegeSlug, courseSlug });
}

/**
 * Upload and insert a new syllabus document
 */
export async function uploadSyllabus(payload: SyllabusUploadPayload): Promise<SyllabusRecord> {
  const file = payload.file;
  if (!file) {
    throw new Error("Please select a syllabus document file to upload.");
  }

  const syllabusId = generateUuid();
  const fileExt = file.name.split(".").pop()?.toLowerCase() || "pdf";
  const cleanFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const customKey = `syllabus/${payload.collegeId}/${payload.courseId}/${syllabusId}_${cleanFileName}`;

  // 1. Upload to Cloudflare R2 via worker client
  const uploadResult = await uploadPageToR2(
    syllabusId,
    1,
    file,
    customKey,
    payload.turnstileToken,
    payload.signal
  );

  const fileUrl = uploadResult.publicUrl;
  const fileSizeMb = (file.size / (1024 * 1024)).toFixed(1);
  const fileSizeStr = file.size > 1024 * 1024 ? `${fileSizeMb} MB` : `${Math.round(file.size / 1024)} KB`;

  // 2. Insert into Supabase public.syllabi
  const { data, error } = await supabase
    .from("syllabi")
    .insert({
      id: syllabusId,
      college_id: payload.collegeId,
      course_id: payload.courseId,
      regulation_year: String(payload.regulationYear).trim(),
      academic_session: payload.academicSession || null,
      title: payload.title.trim(),
      semester: payload.semester || null,
      file_url: fileUrl,
      storage_key: uploadResult.storageKey || customKey,
      file_size: fileSizeStr,
      description: payload.description || null,
      uploaded_by_name: payload.uploadedByName || "Contributor",
      uploaded_by_email: payload.uploadedByEmail || null,
      status: "approved",
      is_active: true,
    })
    .select(`
      id,
      college_id,
      course_id,
      regulation_year,
      academic_session,
      title,
      semester,
      file_url,
      storage_key,
      file_size,
      page_count,
      description,
      uploaded_by_name,
      uploaded_by_email,
      status,
      is_active,
      created_at,
      updated_at,
      colleges ( id, name, short_name, slug ),
      courses ( id, name, short_name, slug, duration_semesters )
    `)
    .single();

  if (error || !data) {
    throw new Error(`Failed to save syllabus in database: ${error?.message || "Unknown error"}`);
  }

  const col = Array.isArray(data.colleges) ? data.colleges[0] : data.colleges;
  const crs = Array.isArray(data.courses) ? data.courses[0] : data.courses;

  return {
    id: data.id,
    collegeId: data.college_id,
    courseId: data.course_id,
    regulationYear: data.regulation_year,
    academicSession: data.academic_session || undefined,
    title: data.title,
    semester: data.semester,
    fileUrl: data.file_url,
    storageKey: data.storage_key || undefined,
    fileSize: data.file_size || undefined,
    pageCount: data.page_count || 0,
    description: data.description || undefined,
    uploadedByName: data.uploaded_by_name || undefined,
    uploadedByEmail: data.uploaded_by_email || undefined,
    status: data.status,
    isActive: data.is_active,
    createdAt: data.created_at,
    updatedAt: data.updated_at,
    college: col
      ? {
          id: col.id,
          name: col.name,
          shortName: col.short_name || col.name,
          slug: col.slug,
        }
      : undefined,
    course: crs
      ? {
          id: crs.id,
          name: crs.name,
          shortName: crs.short_name || crs.name,
          slug: crs.slug,
          durationSemesters: crs.duration_semesters,
        }
      : undefined,
  };
}

/**
 * Admin: Fetch all syllabi with unrestricted visibility (including pending/inactive)
 */
export async function getAdminSyllabi(filters?: {
  collegeId?: string;
  courseId?: string;
  status?: string;
  search?: string;
}): Promise<SyllabusRecord[]> {
  try {
    let query = supabase
      .from("syllabi")
      .select(`
        id,
        college_id,
        course_id,
        regulation_year,
        academic_session,
        title,
        semester,
        file_url,
        storage_key,
        file_size,
        page_count,
        description,
        uploaded_by_name,
        uploaded_by_email,
        status,
        is_active,
        created_at,
        updated_at,
        colleges ( id, name, short_name, slug ),
        courses ( id, name, short_name, slug, duration_semesters, course_type_id, subject_type_id )
      `)
      .order("created_at", { ascending: false });

    if (filters?.collegeId && filters.collegeId !== "all") {
      query = query.eq("college_id", filters.collegeId);
    }
    if (filters?.courseId && filters.courseId !== "all") {
      query = query.eq("course_id", filters.courseId);
    }
    if (filters?.status && filters.status !== "all") {
      query = query.eq("status", filters.status);
    }

    const { data, error } = await query;
    if (error) {
      console.warn("[SyllabusService] Admin query error:", error.message);
      return [];
    }

    if (!data) return [];

    let results: SyllabusRecord[] = data.map((d: any) => {
      const col = Array.isArray(d.colleges) ? d.colleges[0] : d.colleges;
      const crs = Array.isArray(d.courses) ? d.courses[0] : d.courses;

      return {
        id: d.id,
        collegeId: d.college_id,
        courseId: d.course_id,
        regulationYear: d.regulation_year,
        academicSession: d.academic_session || undefined,
        title: d.title,
        semester: d.semester,
        fileUrl: d.file_url,
        storageKey: d.storage_key || undefined,
        fileSize: d.file_size || undefined,
        pageCount: d.page_count || 0,
        description: d.description || undefined,
        uploadedByName: d.uploaded_by_name || undefined,
        uploadedByEmail: d.uploaded_by_email || undefined,
        status: d.status,
        isActive: d.is_active,
        createdAt: d.created_at,
        updatedAt: d.updated_at,
        college: col
          ? {
              id: col.id,
              name: col.name,
              shortName: col.short_name || col.name,
              slug: col.slug,
            }
          : undefined,
        course: crs
          ? {
              id: crs.id,
              name: crs.name,
              shortName: crs.short_name || crs.name,
              slug: crs.slug,
              durationSemesters: crs.duration_semesters,
              courseTypeId: crs.course_type_id,
              subjectTypeId: crs.subject_type_id,
            }
          : undefined,
      };
    });

    if (filters?.search && filters.search.trim()) {
      const q = filters.search.trim().toLowerCase();
      results = results.filter(
        (r) =>
          r.title.toLowerCase().includes(q) ||
          r.regulationYear.toLowerCase().includes(q) ||
          r.course?.name.toLowerCase().includes(q) ||
          r.college?.name.toLowerCase().includes(q) ||
          r.college?.shortName.toLowerCase().includes(q)
      );
    }

    return results;
  } catch (err) {
    console.warn("[SyllabusService] Error fetching admin syllabi:", err);
    return [];
  }
}

/**
 * Admin: Update syllabus metadata or publication status
 */
export async function updateSyllabusAdmin(
  id: string,
  updates: {
    title?: string;
    regulationYear?: string;
    academicSession?: string | null;
    semester?: number | null;
    description?: string | null;
    status?: string;
    isActive?: boolean;
    collegeId?: string;
    courseId?: string;
  }
): Promise<void> {
  const payload: Record<string, any> = {
    updated_at: new Date().toISOString(),
  };

  if (updates.title !== undefined) payload.title = updates.title.trim();
  if (updates.regulationYear !== undefined) payload.regulation_year = String(updates.regulationYear).trim();
  if (updates.academicSession !== undefined) payload.academic_session = updates.academicSession;
  if (updates.semester !== undefined) payload.semester = updates.semester;
  if (updates.description !== undefined) payload.description = updates.description;
  if (updates.status !== undefined) payload.status = updates.status;
  if (updates.isActive !== undefined) payload.is_active = updates.isActive;
  if (updates.collegeId !== undefined) payload.college_id = updates.collegeId;
  if (updates.courseId !== undefined) payload.course_id = updates.courseId;

  const { error } = await supabase.from("syllabi").update(payload).eq("id", id);
  if (error) {
    throw new Error(`Failed to update syllabus: ${error.message}`);
  }

  await logAdminAction({
    action: "SYLLABUS_UPDATE",
    targetId: id,
    targetType: "syllabi",
    metadata: updates,
  }).catch(() => {});
}

/**
 * Admin: Delete a syllabus record
 */
export async function deleteSyllabusAdmin(id: string, title?: string): Promise<void> {
  const { error } = await supabase.from("syllabi").delete().eq("id", id);
  if (error) {
    throw new Error(`Failed to delete syllabus: ${error.message}`);
  }

  await logAdminAction({
    action: "SYLLABUS_DELETE",
    targetId: id,
    targetType: "syllabi",
    metadata: { title },
  }).catch(() => {});
}

/**
 * Admin: Toggle syllabus active status
 */
export async function toggleSyllabusActiveAdmin(id: string, isActive: boolean, title?: string): Promise<void> {
  await updateSyllabusAdmin(id, { isActive });
  await logAdminAction({
    action: isActive ? "SYLLABUS_ACTIVATE" : "SYLLABUS_DEACTIVATE",
    targetId: id,
    targetType: "syllabi",
    metadata: { title, isActive },
  }).catch(() => {});
}

