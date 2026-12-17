import {
  formatStandardPostTitle,
  generateStandardPostSlug,
  normalizeSubjectKey,
} from "@/lib/postNaming";
import { supabase, sanitizeSlugOrCode } from "@/lib/supabase";
import { isUuid, generateUuid } from "@/lib/uuid";
import {
  convertToWebp,
  deleteR2Paper,
  triggerPaperApprovedWebhook,
  uploadPaperPage,
  type ConvertedWebp,
} from "@/services/storageService";
import { formatQuestionPaperTitle } from "@/lib/format";
import type { ActivityItem, PendingUpload, QuestionPaper, UploadPayload } from "@/types";
import { ApiError, R2_PUBLIC_BASE } from "./questionPaperService";
import { checkDuplicateQuestionPaper } from "./paperTagService";
import { getSiteSettings } from "./siteSettingsService";
import { store } from "./store";

export const ACCEPTED_TYPES = ["image/jpeg", "image/png", "image/webp", "image/jpg"];
export const MAX_FILE_MB = 10;

export function validateFile(file: File): string | null {
  const okType = ACCEPTED_TYPES.includes(file.type.toLowerCase()) || /\.(jpe?g|png|webp)$/i.test(file.name);
  if (!okType) return "That file type isn't supported. Please upload JPG, PNG, or WEBP images.";
  if (file.size > MAX_FILE_MB * 1024 * 1024) return `"${file.name}" is too large. Please keep each page under ${MAX_FILE_MB} MB.`;
  return null;
}

const activity = (type: ActivityItem["type"], text: string): ActivityItem => ({
  id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  type,
  text,
  at: new Date().toISOString(),
});

/**
 * Direct user upload flow:
 * Converts all images to optimized WebP server/client side
 * Immediately publishes to public archive with status = 'approved'
 */
export async function submitUpload(
  payload: UploadPayload
): Promise<{ id: string; slug: string; title: string; status: "approved" | "pending" }> {
  // Check maintenance mode for public student uploads
  try {
    const { data: authUser } = await supabase.auth.getUser();
    if (!authUser?.user) {
      const siteSettings = await getSiteSettings();
      if (siteSettings.maintenanceMode) {
        throw new ApiError(
          "invalid",
          siteSettings.maintenanceMessage ||
            "Student uploads are temporarily paused due to scheduled maintenance. Please try again later."
        );
      }
    }
  } catch (err) {
    if (err instanceof ApiError) throw err;
  }

  const hasReadyPages = Array.isArray(payload.readyPages) && payload.readyPages.length > 0;
  const files = payload.files && payload.files.length > 0 ? payload.files : [];

  if (!hasReadyPages && files.length === 0) {
    throw new ApiError("invalid", "Please upload at least one question paper image page.");
  }

  // Input validation
  if (typeof payload.year !== "number" || payload.year < 2000 || payload.year > 2030) {
    throw new ApiError("invalid", "Invalid examination year. Must be between 2000 and 2030.");
  }
  if (typeof payload.semester !== "number" || payload.semester < 1 || payload.semester > 10) {
    throw new ApiError("invalid", "Invalid semester number. Must be between 1 and 10.");
  }
  if (!payload.paperName || payload.paperName.trim().length < 2 || payload.paperName.trim().length > 150) {
    throw new ApiError("invalid", "Paper/Subject name must be between 2 and 150 characters.");
  }

  if (!hasReadyPages) {
    for (const f of files) {
      const err = validateFile(f);
      if (err) throw new ApiError("invalid", err);
    }
  }

  // 1. Resolve Course (UUID, shortName, name)
  const inputIsUuid = isUuid(payload.courseId as unknown);
  let courseUuid = inputIsUuid ? payload.courseId : "";
  let courseShort = inputIsUuid ? "MPC" : payload.courseId.toUpperCase();
  let courseName = inputIsUuid ? "MPC Autonomous College" : payload.courseId;
  let courseSlug = inputIsUuid ? "" : payload.courseId;

  try {
    let query = supabase.from("departments").select("id, name, short_name, slug");
    if (inputIsUuid) {
      query = query.eq("id", payload.courseId);
    } else {
      const cleanId = sanitizeSlugOrCode(payload.courseId);
      if (cleanId) {
        query = query.or(`slug.ilike.${cleanId},short_name.ilike.${cleanId}`);
      }
    }

    const { data: courseRow } = await query.maybeSingle();

    if (courseRow) {
      courseUuid = courseRow.id;
      courseShort = courseRow.short_name || courseRow.slug?.toUpperCase() || "COURSE";
      courseName = courseRow.name;
      courseSlug = courseRow.slug;
    }
  } catch (err) {
    console.warn("[UploadService] Course lookup failed:", err);
  }

  // Fallback to fetch all courses if not resolved yet (or if UUID lookup failed to populate metadata)
  if (!isUuid(courseUuid as unknown) || !courseSlug) {
    try {
      const { data: allCourses } = await supabase
        .from("departments")
        .select("id, name, short_name, slug");
      const match = (allCourses || []).find(
        (c) =>
          c.id === payload.courseId ||
          c.slug?.toLowerCase() === payload.courseId.toLowerCase() ||
          c.short_name?.toLowerCase() === payload.courseId.toLowerCase()
      );
      if (match) {
        courseUuid = match.id;
        courseShort = match.short_name || match.slug?.toUpperCase() || "COURSE";
        courseName = match.name;
        courseSlug = match.slug;
      }
    } catch {
      /* ignore */
    }
  }

  if (!isUuid(courseUuid)) {
    throw new ApiError("invalid", "Selected course could not be found. Please re-select the course programme.");
  }

  // 2. Normalize Subject Name & Paper Code directly for v2 `question_papers`
  const finalPaperName = payload.paperName.trim().replace(/\s+/g, " ");
  const rawCode = payload.paperCode?.trim().toUpperCase() || undefined;
  if (finalPaperName.length < 2) {
    throw new ApiError("invalid", "Please enter a valid subject or paper name.");
  }

  const rawExamLower = String(payload.examType || "").trim().toLowerCase();
  const canonicalExamType: "Semester" | "Mid Semester" | "Practical" =
    ["mid", "mid-sem", "mid sem", "mid semester", "internal", "sessional"].includes(rawExamLower)
      ? "Mid Semester"
      : ["practical", "lab"].includes(rawExamLower)
      ? "Practical"
      : "Semester";

  // 3. Duplicate Prevention Check (matching uq_question_papers_fingerprint)
  const dupCheck = await checkDuplicateQuestionPaper(
    courseUuid,
    finalPaperName,
    payload.year,
    canonicalExamType,
    payload.semester
  );
  if (dupCheck.exists) {
    throw new ApiError(
      "invalid",
      `A question paper for ${courseShort} Sem ${payload.semester} - ${finalPaperName} (${payload.year} ${canonicalExamType}) is already archived.`
    );
  }

  // 4. Standardized SEO post title & slug
  const finalTitle =
    payload.title?.trim() ||
    formatStandardPostTitle({
      courseShortName: courseShort,
      semester: payload.semester || 1,
      subjectName: finalPaperName,
      paperCode: rawCode,
      examType: canonicalExamType,
      examYear: payload.year,
    });
  const finalSlug = generateStandardPostSlug({
    courseShortName: courseShort,
    semester: payload.semester || 1,
    subjectName: finalPaperName,
    paperCode: rawCode,
    examType: canonicalExamType,
    examYear: payload.year,
  });
  const uploaderName = payload.uploadedByName?.trim() || "Student Contributor";

  // 5. Finalize Question Paper record and R2 image mappings
  const qpId =
    payload.paperSessionId && isUuid(payload.paperSessionId as unknown)
      ? payload.paperSessionId
      : generateUuid();
  let finalPagesList: {
    storageKey: string;
    fileSize: number;
    width?: number;
    height?: number;
    originalFilename: string;
  }[] = [];
  let paperStatus: "approved" | "pending" = "pending";

  try {
    const validSemesterId =
      payload.semesterId && isUuid(payload.semesterId as unknown) ? payload.semesterId : null;
    const { data: authData } = await supabase.auth.getUser();
    let isAdminUser = false;
    if (authData?.user) {
      const { data: isAdm } = await supabase.rpc("is_admin", { lookup_uid: authData.user.id });
      isAdminUser = isAdm === true;
    }

    const siteSettings = await getSiteSettings();
    const shouldAutoApprove = isAdminUser || siteSettings.autoApproveUploads;
    paperStatus = shouldAutoApprove ? "approved" : "pending";

    const qpInsertObj: Record<string, any> = {
      id: qpId,
      department_id: courseUuid,
      subject_name: finalPaperName,
      subject_normalized: normalizeSubjectKey(finalPaperName),
      paper_code: rawCode || null,
      semester: payload.semester,
      semester_id: validSemesterId,
      exam_year: payload.year,
      exam_type: canonicalExamType,
      title: finalTitle,
      slug: finalSlug,
      note: payload.note?.trim() || null,
      uploaded_by_name: uploaderName,
      status: paperStatus,
    };

    let { error: qpErr } = await supabase
      .from("question_papers")
      .insert(qpInsertObj);

    if (qpErr) {
      console.warn("[UploadService] question_papers initial insert notice:", qpErr);
      if (qpErr.code === "23505" && String(qpErr.message || "").includes("uq_question_papers_slug")) {
        qpInsertObj.slug = `${finalSlug}-${qpId.slice(0, 4)}`;
        const slugRetry = await supabase.from("question_papers").insert(qpInsertObj);
        qpErr = slugRetry.error;
      } else if (paperStatus === "approved") {
        qpInsertObj.status = "pending";
        paperStatus = "pending";
        const retryRes = await supabase.from("question_papers").insert(qpInsertObj);
        qpErr = retryRes.error;
      }
    }

    if (qpErr) {
      console.error("[UploadService] question_papers insert definitively failed:", qpErr);
      if (qpErr.code === "23505") {
        throw new ApiError(
          "invalid",
          "This question paper already exists in the archive or is awaiting admin review."
        );
      }
      throw new ApiError("server", qpErr.message || "Failed to archive question paper.");
    }

    // B. Handle pages: either already uploaded eagerly or process now
    if (hasReadyPages && payload.readyPages) {
      finalPagesList = payload.readyPages.map((rp) => ({
        storageKey: rp.storageKey,
        fileSize: rp.fileSize || 0,
        width: rp.width || 1200,
        height: rp.height || 1600,
        originalFilename: rp.originalFilename || "page.webp",
      }));
    } else {
      // Fallback: Convert to WebP and upload each page to Cloudflare R2
      const convertedPages: ConvertedWebp[] = [];
      for (const f of files) {
        const converted = await convertToWebp(f, 0.88);
        convertedPages.push(converted);
      }

      for (let idx = 0; idx < convertedPages.length; idx++) {
        const page = convertedPages[idx];
        const result = await uploadPaperPage(qpId, idx + 1, page.blob, {
          turnstileToken: payload.turnstileToken,
          signal: payload.signal,
        });
        finalPagesList.push({
          storageKey: result.storageKey,
          fileSize: result.fileSize,
          width: page.width,
          height: page.height,
          originalFilename: page.file.name,
        });
      }
    }

    // C. Insert page images metadata into paper_images (strictly .webp)
    const imageInserts = finalPagesList.map((page, idx) => ({
      question_paper_id: qpId,
      storage_key: page.storageKey,
      page_number: idx + 1,
      original_filename: page.originalFilename,
      mime_type: "image/webp",
      file_size: page.fileSize,
      width: page.width,
      height: page.height,
    }));

    const { error: imgErr } = await supabase.from("paper_images").insert(imageInserts);
    if (imgErr) {
      console.error("[UploadService] paper_images insert error:", imgErr);
      // Metadata insert failed - rollback R2 files + DB row
      try { await deleteR2Paper(qpId); } catch { /* best-effort */ }
      await supabase.from("question_papers").delete().eq("id", qpId);
      throw new ApiError("server", "Failed to save paper images.");
    }
  } catch (err: any) {
    console.error("[UploadService] Database insertion error:", err);
    if (err instanceof ApiError) throw err;
    throw new ApiError("server", "Failed to save paper to repository.");
  }

  // 9. Update client store for immediate reactivity
  const pages = finalPagesList.map(
    (p, idx) => `${R2_PUBLIC_BASE}/${p.storageKey || `question-papers/${qpId}/page-${String(idx + 1).padStart(2, "0")}.webp`}`
  );

  const newPaper: QuestionPaper = {
    id: qpId,
    slug: finalSlug,
    courseId: courseSlug,
    course: courseShort,
    courseName,
    paperId: qpId,
    paperName: finalPaperName,
    paperCode: rawCode || null,
    shortTag: rawCode || undefined,
    title: finalTitle,
    semester: payload.semester,
    semesterId: payload.semesterId,
    year: payload.year,
    examType: canonicalExamType,
    note: payload.note || null,
    uploadedByName: uploaderName,
    status: paperStatus,
    pages: pages.length > 0 ? pages : [`${R2_PUBLIC_BASE}/question-papers/${qpId}/page-01.webp`],
    pageCount: pages.length,
    uploadedAt: new Date().toISOString(),
    subject: finalPaperName,
    subjectShort: rawCode || finalPaperName,
    subjectId: qpId,
    collegeId: "mpc",
    college: "MPC",
  };

  store.update((db) => {
    db.papers = [newPaper, ...db.papers];
    db.activity = [
      activity("upload", `New paper archived: ${finalTitle}`),
      ...db.activity,
    ];
  });

  if (paperStatus === "approved") {
    void triggerPaperApprovedWebhook(finalSlug);
  }

  return { id: qpId, slug: finalSlug, title: finalTitle, status: paperStatus };
}

/**
 * Fetch pending uploads for moderation (empty if all approved directly)
 */
export async function getPendingUploads(): Promise<PendingUpload[]> {
  try {
    const { data } = await supabase
      .from("question_papers")
      .select(`
        id,
        exam_year,
        subject_name,
        semester,
        exam_type,
        title,
        status,
        note,
        created_at,
        uploaded_by_name,
        courses ( id, short_name, slug ),
        papers ( id, name, short_tag ),
        paper_images ( storage_key )
      `)
      .eq("status", "pending")
      .order("created_at", { ascending: false });

    if (data && data.length > 0) {
      return data.map((d: any) => ({
        id: d.id,
        collegeId: "mpc",
        college: "MPC",
        subjectId: d.papers?.id || "",
        subject: d.subject_name || d.papers?.name || "Paper",
        subjectShort: d.papers?.short_tag || d.subject_name || d.papers?.name || "Paper",
        courseId: d.courses?.slug || "",
        course: d.courses?.short_name || "Course",
        semester: d.semester || 1,
        year: d.exam_year,
        examType: d.exam_type,
        fileName: `${d.title}.pdf`,
        fileSize: 1024 * 1024,
        pages: (d.paper_images || []).map((img: any) => `${R2_PUBLIC_BASE}/${img.storage_key}`),
        uploadedBy: d.uploaded_by_name || "Student Contributor",
        uploadedByName: d.uploaded_by_name || "Student Contributor",
        submittedAt: d.created_at,
        status: d.status,
      }));
    }
  } catch {
    /* fallback */
  }
  return store.get().uploads.filter((u) => u.status === "pending");
}

/**
 * Review upload: Approve or Reject
 */
export async function reviewUpload(id: string, status: "approved" | "rejected"): Promise<QuestionPaper | null> {
  let approvedSlug: string | undefined;
  try {
    const patch =
      status === "approved"
        ? { status, approved_at: new Date().toISOString() }
        : { status };
    const { data, error } = await supabase
      .from("question_papers")
      .update(patch)
      .eq("id", id)
      .select("slug")
      .maybeSingle();
    if (error) {
      console.error("[UploadService] reviewUpload error:", error);
    } else if (data?.slug) {
      approvedSlug = data.slug;
    }
  } catch {
    /* fallback */
  }

  let result: QuestionPaper | null = null;
  store.update((db) => {
    db.uploads = db.uploads.map((x) => (x.id === id ? { ...x, status } : x));
    const target = db.papers.find((p) => p.id === id);
    if (target) {
      target.status = status;
      if (approvedSlug && !target.slug) target.slug = approvedSlug;
      result = target;
    }
  });

  if (status === "approved") {
    const fallbackSlug = (result as QuestionPaper | null)?.slug;
    void triggerPaperApprovedWebhook(approvedSlug || fallbackSlug);
  }

  return result;
}

/**
 * Bulk approve all pending uploads
 */
export async function approveAllPendingUploads(ids: string[]): Promise<number> {
  if (!ids || ids.length === 0) return 0;
  try {
    const { error } = await supabase
      .from("question_papers")
      .update({ status: "approved", approved_at: new Date().toISOString() })
      .in("id", ids);

    if (error) {
      console.error("[UploadService] approveAllPendingUploads error:", error);
      throw error;
    }
  } catch (err) {
    console.error("[UploadService] approveAllPendingUploads failed:", err);
    throw new ApiError("server", "Failed to approve all pending uploads.");
  }

  store.update((db) => {
    const idSet = new Set(ids);
    db.uploads = db.uploads.map((x) => (idSet.has(x.id) ? { ...x, status: "approved" } : x));
    db.papers = db.papers.map((p) => (idSet.has(p.id) ? { ...p, status: "approved" } : p));
  });

  void triggerPaperApprovedWebhook();

  return ids.length;
}
