import { supabase } from "@/lib/supabase";
import { slugifyText } from "@/lib/postNaming";
import { generateUuid, isUuid } from "@/lib/uuid";
import { logAdminAction } from "@/services/auditService";
import { uploadSyllabusPdf } from "@/services/storageService";

export interface SyllabusRecord {
  id: string;
  slug?: string;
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
  extractedHtml?: string;
  extractStatus?: string;
  uploadedByName?: string;
  uploadedByEmail?: string;
  status: string;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
  department?: {
    id: string;
    name: string;
    slug: string;
  };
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
  collegeId?: string;
  courseId: string;
  regulationYear: string;
  academicSession?: string;
  title: string;
  semester?: number | null;
  file: File;
  description?: string;
  extractedHtml?: string;
  extractStatus?: string;
  uploadedByName?: string;
  uploadedByEmail?: string;
  turnstileToken?: string;
  signal?: AbortSignal;
}

function normalizeInstitutionText(value?: string | null): string {
  if (!value) return "";
  return value.replace(/NC\s+Autonomous\s+College/gi, "MPC Autonomous College").trim();
}

function mapSyllabusRow(d: any): SyllabusRecord {
  const dept = Array.isArray(d.departments) ? d.departments[0] : d.departments;
  const sems = dept?.program_level === "PG" ? 4 : 8;

  return {
    id: d.id,
    slug: d.slug,
    collegeId: "mpc",
    courseId: d.department_id,
    regulationYear: String(d.regulation_year || ""),
    academicSession: d.academic_session || undefined,
    title: normalizeInstitutionText(d.title),
    semester: d.semester,
    fileUrl: d.file_url,
    storageKey: d.storage_key || undefined,
    fileSize: d.file_size || undefined,
    pageCount: d.page_count || 0,
    description: normalizeInstitutionText(d.description) || undefined,
    extractedHtml: d.extracted_html || undefined,
    extractStatus: d.extract_status || undefined,
    uploadedByName: d.uploaded_by_name || undefined,
    uploadedByEmail: d.uploaded_by_email || undefined,
    status: d.status || "approved",
    isActive: d.is_active ?? true,
    createdAt: d.created_at,
    updatedAt: d.updated_at,
    department: dept ? { id: dept.id, name: dept.name, slug: dept.slug } : undefined,
    college: {
      id: "mpc",
      name: "MPC Autonomous College, Baripada",
      shortName: "MPC",
      slug: "mpc-autonomous-college",
    },
    course: dept
      ? {
          id: dept.id,
          name: dept.name,
          shortName: dept.short_name || dept.name,
          slug: dept.slug,
          durationSemesters: sems,
          courseTypeId: dept.program_level || "UG",
          subjectTypeId: dept.id,
        }
      : undefined,
  };
}

async function fetchDepartmentsById(): Promise<Map<string, any>> {
  const { data } = await supabase
    .from("departments")
    .select("id, name, short_name, slug, program_level");
  const map = new Map<string, any>();
  for (const row of data || []) {
    map.set(row.id, row);
  }
  return map;
}

/**
 * Fetch approved public syllabi using the privacy-safe `public_syllabi` view
 * enriched with v2 `departments`.
 */
export async function getSyllabi(filters?: {
  collegeId?: string;
  collegeSlug?: string;
  departmentId?: string;
  courseId?: string;
  courseSlug?: string;
  regulationYear?: string;
  semester?: number;
}): Promise<SyllabusRecord[]> {
  try {
    let resolvedDeptId = filters?.departmentId || filters?.courseId;
    if (resolvedDeptId && !isUuid(resolvedDeptId as unknown)) {
      const { data: dRow } = await supabase
        .from("departments")
        .select("id")
        .or(`slug.ilike.${resolvedDeptId},short_name.ilike.${resolvedDeptId}`)
        .maybeSingle();
      resolvedDeptId = dRow?.id || undefined;
    }

    let query = supabase
      .from("public_syllabi")
      .select(`
        id,
        slug,
        department_id,
        semester,
        regulation_year,
        academic_session,
        title,
        file_url,
        storage_key,
        file_size,
        page_count,
        description,
    extracted_html,
    extract_status,
        uploaded_by_name,
        status,
        is_active,
        created_at,
        updated_at
      `)
      .order("regulation_year", { ascending: false });

    if (resolvedDeptId && isUuid(resolvedDeptId as unknown)) {
      query = query.eq("department_id", resolvedDeptId);
    }
    if (filters?.regulationYear) {
      query = query.eq("regulation_year", String(filters.regulationYear));
    }
    if (typeof filters?.semester === "number") {
      query = query.eq("semester", filters.semester);
    }

    const [{ data, error }, deptMap] = await Promise.all([query, fetchDepartmentsById()]);
    if (error || !data) {
      console.warn("[SyllabusService] Query error:", error?.message);
      return [];
    }

    let results = data.map((row: any) =>
      mapSyllabusRow({ ...row, departments: deptMap.get(row.department_id) })
    );

    if (filters?.departmentId) {
      const lcDept = filters.departmentId.toLowerCase();
      results = results.filter(
        (r) =>
          r.department?.id === filters.departmentId ||
          r.department?.slug.toLowerCase() === lcDept ||
          r.course?.subjectTypeId === filters.departmentId
      );
    }

    if (filters?.courseSlug && filters.courseSlug !== "all") {
      const lcSlug = filters.courseSlug.toLowerCase();
      results = results.filter((r) => r.course?.slug.toLowerCase() === lcSlug);
    }

    return results;
  } catch (err) {
    console.warn("[SyllabusService] Unexpected error in getSyllabi:", err);
    return [];
  }
}

/**
 * Resolve an individual syllabus record by its canonical slug OR UUID.
 */
export async function getSyllabusBySlug(slugOrId: string): Promise<SyllabusRecord | null> {
  const clean = (slugOrId || "").trim();
  if (!clean) return null;

  try {
    let query = supabase.from("public_syllabi").select(`
      id,
      slug,
      department_id,
      semester,
      regulation_year,
      academic_session,
      title,
      file_url,
      storage_key,
      file_size,
      page_count,
      description,
    extracted_html,
    extract_status,
      uploaded_by_name,
      status,
      is_active,
      created_at,
      updated_at
    `);

    query = isUuid(clean as unknown) ? query.eq("id", clean) : query.eq("slug", clean);
    const [{ data, error }, deptMap] = await Promise.all([query.maybeSingle(), fetchDepartmentsById()]);

    if (!error && data) {
      return mapSyllabusRow({ ...data, departments: deptMap.get(data.department_id) });
    }

    // Fallback: match by department slug if user visited /syllabus/:deptSlug
    const byCourse = await getSyllabi({ courseSlug: clean });
    return byCourse[0] || null;
  } catch (err) {
    console.warn("[SyllabusService] getSyllabusBySlug failed:", err);
    return null;
  }
}

/**
 * Fetch syllabi for a course slug or ID (supports legacy 2-arg and clean 1-arg signature).
 */
export async function getCourseSyllabi(
  courseSlugOrCollegeSlug: string,
  maybeCourseSlug?: string
): Promise<SyllabusRecord[]> {
  const targetCourse = maybeCourseSlug || courseSlugOrCollegeSlug;
  return getSyllabi({ courseSlug: targetCourse });
}

/**
 * Upload syllabus PDF via unified Worker endpoint and insert into PostgreSQL `syllabi`.
 */
export async function uploadSyllabus(payload: SyllabusUploadPayload): Promise<SyllabusRecord> {
  const file = payload.file;
  if (!file) {
    throw new Error("Please select a syllabus PDF file to upload.");
  }

  let courseUuid = isUuid(payload.courseId as unknown) ? payload.courseId : "";
  if (!courseUuid) {
    const { data: cRow } = await supabase
      .from("departments")
      .select("id")
      .or(`slug.ilike.${payload.courseId},short_name.ilike.${payload.courseId}`)
      .maybeSingle();
    if (cRow?.id) courseUuid = cRow.id;
  }

  if (!courseUuid) {
    throw new Error("Please select a valid course before uploading syllabus.");
  }

  const syllabusId = generateUuid();
  const cleanFileName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
  const customKey = `syllabus/${courseUuid}/${syllabusId}_${cleanFileName}`;

  const uploadResult = await uploadSyllabusPdf(syllabusId, file, {
    storageKey: customKey,
    turnstileToken: payload.turnstileToken,
    signal: payload.signal,
  });

  const fileUrl = uploadResult.publicUrl;
  const fileSizeMb = (file.size / (1024 * 1024)).toFixed(1);
  const fileSizeStr =
    file.size > 1024 * 1024 ? `${fileSizeMb} MB` : `${Math.round(file.size / 1024)} KB`;

  const { data: authData } = await supabase.auth.getUser();
  let isAdminUser = false;
  if (authData?.user) {
    const { data: isAdm } = await supabase.rpc("is_admin", { lookup_uid: authData.user.id });
    isAdminUser = isAdm === true;
  }

  const slug = slugifyText(`${payload.title}-${payload.regulationYear}-${syllabusId.slice(0, 6)}`);
  const regYearStr = String(parseInt(String(payload.regulationYear), 10) || new Date().getFullYear());

  const { data, error } = await supabase
    .from("syllabi")
    .insert({
      id: syllabusId,
      department_id: courseUuid,
      regulation_year: regYearStr,
      academic_session: payload.academicSession || null,
      title: payload.title.trim(),
      slug,
      semester: payload.semester || null,
      file_url: fileUrl,
      storage_key: uploadResult.storageKey || customKey,
      file_size: fileSizeStr,
      description: payload.description || null,
      uploaded_by_name: payload.uploadedByName || "Contributor",
      uploaded_by_email: payload.uploadedByEmail || null,
      status: isAdminUser ? "approved" : "pending",
      is_active: true,
    })
    .select(`
      id,
      slug,
      department_id,
      semester,
      regulation_year,
      academic_session,
      title,
      file_url,
      storage_key,
      file_size,
      page_count,
      description,
    extracted_html,
    extract_status,
      uploaded_by_name,
      status,
      is_active,
      created_at,
      updated_at,
      departments ( id, name, short_name, slug, program_level )
    `)
    .single();

  if (error || !data) {
    throw new Error(`Failed to save syllabus in database: ${error?.message || "Unknown error"}`);
  }

  return mapSyllabusRow(data);
}

/**
 * Admin: Fetch all syllabi including pending/inactive records.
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
        slug,
        department_id,
        regulation_year,
        academic_session,
        title,
        semester,
        file_url,
        storage_key,
        file_size,
        page_count,
        description,
    extracted_html,
    extract_status,
        uploaded_by_name,
        uploaded_by_email,
        status,
        is_active,
        created_at,
        updated_at,
        departments ( id, name, short_name, slug, program_level )
      `)
      .order("created_at", { ascending: false });

    if (filters?.courseId && filters.courseId !== "all") {
      query = query.eq("department_id", filters.courseId);
    }
    if (filters?.status && filters.status !== "all") {
      query = query.eq("status", filters.status);
    }

    const { data, error } = await query;
    if (error || !data) {
      console.warn("[SyllabusService] Admin query error:", error?.message);
      return [];
    }

    let results = data.map(mapSyllabusRow);
    if (filters?.search?.trim()) {
      const q = filters.search.trim().toLowerCase();
      results = results.filter(
        (r) =>
          r.title.toLowerCase().includes(q) ||
          r.regulationYear.toLowerCase().includes(q) ||
          r.course?.name.toLowerCase().includes(q)
      );
    }
    return results;
  } catch (err) {
    console.warn("[SyllabusService] Error fetching admin syllabi:", err);
    return [];
  }
}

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
  if (updates.regulationYear !== undefined) {
    payload.regulation_year = parseInt(String(updates.regulationYear), 10) || undefined;
  }
  if (updates.academicSession !== undefined) payload.academic_session = updates.academicSession;
  if (updates.semester !== undefined) payload.semester = updates.semester;
  if (updates.description !== undefined) payload.description = updates.description;
  if (updates.status !== undefined) payload.status = updates.status;
  if (updates.isActive !== undefined) payload.is_active = updates.isActive;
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

export async function deleteSyllabusAdmin(id: string, title?: string): Promise<void> {
  const { data: sessionData } = await supabase.auth.getSession();
  const token = sessionData?.session?.access_token;
  if (!token) {
    throw new Error("Administrator session required to delete syllabi.");
  }

  const workerBase = (
    (import.meta as any).env?.VITE_R2_WORKER_URL ||
    ((import.meta as any).env?.PROD
      ? "https://mpc-r2-upload.subhankardas1534.workers.dev"
      : "http://127.0.0.1:8787")
  ).replace(/\/+$/, "");

  const res = await fetch(`${workerBase}/api/admin/syllabus/${encodeURIComponent(id)}`, {
    method: "DELETE",
    headers: { Authorization: `Bearer ${token}` },
  });
  const body = await res.json().catch(() => ({}));
  if (!res.ok || !body?.success) {
    throw new Error(`Failed to delete syllabus: ${body?.error || body?.message || res.statusText}`);
  }

  await logAdminAction({
    action: "SYLLABUS_DELETE",
    targetId: id,
    targetType: "syllabi",
    metadata: { title },
  }).catch(() => {});
}

export async function toggleSyllabusActiveAdmin(
  id: string,
  isActive: boolean,
  title?: string
): Promise<void> {
  await updateSyllabusAdmin(id, { isActive });
  await logAdminAction({
    action: isActive ? "SYLLABUS_ACTIVATE" : "SYLLABUS_DEACTIVATE",
    targetId: id,
    targetType: "syllabi",
    metadata: { title, isActive },
  }).catch(() => {});
}
