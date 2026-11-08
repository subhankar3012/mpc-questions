import JSZip from "jszip";
import { supabase } from "@/lib/supabase";
import { isUuid } from "@/lib/uuid";
import { formatQuestionPaperTitle } from "@/lib/format";
import type { ExamType, PaperFilters, QuestionPaper } from "@/types";
import { createPaperTag } from "./paperTagService";
import { store } from "./store";

export class ApiError extends Error {
  constructor(public kind: "network" | "not_found" | "invalid" | "server", message = "Something went wrong.") {
    super(message);
  }
}

export const R2_PUBLIC_BASE = "https://pub-ca460f094fec4b0d9566c50cc2847595.r2.dev";

export const byNewest = (a: QuestionPaper, b: QuestionPaper) =>
  b.year - a.year || b.uploadedAt.localeCompare(a.uploadedAt);

/**
 * Fetch approved question papers (joined with courses, papers/tags, and paper_images)
 */
export async function getQuestions(f: PaperFilters = {}): Promise<QuestionPaper[]> {
  try {
    let query = supabase
      .from("question_papers")
      .select(`
        id,
        college_id,
        course_id,
        paper_id,
        paper_code,
        semester,
        semester_id,
        year,
        exam_type,
        title,
        note,
        status,
        created_at,
        uploaded_by_name,
        colleges ( id, name, short_name, slug ),
        courses ( id, name, short_name, slug, course_type_id, subject_type_id, course_types ( id, name, slug ), subject_types ( id, name, slug ) ),
        papers ( id, name, code, slug, short_tag, normalized_name ),
        paper_images ( id, storage_key, page_number, file_size )
      `)
      .eq("status", "approved")
      .order("year", { ascending: false })
      .order("created_at", { ascending: false });

    const effectiveCollegeId = f.collegeId || (f.college && isUuid(f.college) ? f.college : undefined);
    if (effectiveCollegeId) query = query.eq("college_id", effectiveCollegeId);
    if (f.year) query = query.eq("year", f.year);
    if (f.semester) query = query.eq("semester", f.semester);
    if (f.examType) query = query.ilike("exam_type", f.examType);

    const { data, error } = await query;
    if (!error && data && data.length > 0) {
      const mapped: (QuestionPaper & {
        courseTypeId?: string;
        subjectTypeId?: string;
        courseIdRaw?: string;
        courseTypeSlug?: string;
        subjectTypeSlug?: string;
      })[] = data.map((row: any) => {
        const sortedImages = (row.paper_images || []).sort(
          (a: any, b: any) => a.page_number - b.page_number
        );
        const pages = sortedImages.map(
          (img: any) => `${R2_PUBLIC_BASE}/${img.storage_key}`
        );

        const courseSlug = row.courses?.slug || "general";
        const courseShort = row.courses?.short_name || row.courses?.name || "Course";
        const paperName = row.papers?.name || "Paper";
        const paperCode = row.paper_code || row.papers?.code || undefined;
        const shortTag = row.papers?.short_tag || undefined;
        const autoTitle = row.title || formatQuestionPaperTitle(courseShort, row.semester || 1, paperName);

        const ctObj = Array.isArray(row.courses?.course_types) ? row.courses?.course_types[0] : row.courses?.course_types;
        const stObj = Array.isArray(row.courses?.subject_types) ? row.courses?.subject_types[0] : row.courses?.subject_types;

        return {
          id: row.id,
          courseId: courseSlug,
          courseIdRaw: row.course_id,
          course: courseShort,
          courseName: row.courses?.name,
          courseTypeId: row.courses?.course_type_id,
          subjectTypeId: row.courses?.subject_type_id,
          courseTypeSlug: ctObj?.slug?.toLowerCase(),
          subjectTypeSlug: stObj?.slug?.toLowerCase(),
          paperId: row.papers?.id || row.paper_id,
          paperName: paperName,
          paperCode: paperCode,
          shortTag: shortTag,
          title: autoTitle,
          semester: row.semester || 1,
          semesterId: row.semester_id,
          year: row.year,
          examType: row.exam_type || "Regular",
          note: row.note,
          status: row.status,
          uploadedByName: row.uploaded_by_name || "Student Contributor",
          pages: pages.length > 0 ? pages : [`${R2_PUBLIC_BASE}/question-papers/${row.id}/page-01.webp`],
          pageCount: pages.length,
          uploadedAt: row.created_at,
          // Backward compatibility fields
          subject: paperName,
          subjectShort: shortTag || paperName,
          subjectId: row.papers?.id || row.paper_id,
          collegeId: row.college_id,
          college: row.colleges?.short_name || row.colleges?.name || "MPC",
        };
      });

      return mapped.filter((p) => {
        if (f.college && p.collegeId !== f.college && p.college.toLowerCase() !== f.college.toLowerCase()) return false;
        if (f.courseType) {
          const matchId = p.courseTypeId === f.courseType;
          const matchSlug = p.courseTypeSlug && p.courseTypeSlug === f.courseType.toLowerCase();
          if (!matchId && !matchSlug) return false;
        }
        if (f.subjectType) {
          const matchId = p.subjectTypeId === f.subjectType;
          const matchSlug = p.subjectTypeSlug && p.subjectTypeSlug === f.subjectType.toLowerCase();
          if (!matchId && !matchSlug) return false;
        }
        if (f.course) {
          const matchSlug = p.courseId.toLowerCase() === f.course.toLowerCase();
          const matchRaw = p.courseIdRaw === f.course;
          const matchCode = p.course.toLowerCase() === f.course.toLowerCase();
          if (!matchSlug && !matchRaw && !matchCode) return false;
        }
        if (f.semester && p.semester !== f.semester) return false;
        if (f.tag && p.shortTag?.toLowerCase() !== f.tag.toLowerCase() && p.paperName.toLowerCase() !== f.tag.toLowerCase()) return false;
        if (f.subject && p.subjectId !== f.subject && !p.subject.toLowerCase().includes(f.subject.toLowerCase())) return false;
        if (f.paperName && !p.paperName.toLowerCase().includes(f.paperName.toLowerCase())) return false;
        if (f.examType && p.examType.toLowerCase() !== f.examType.toLowerCase()) return false;
        if (f.year && p.year !== f.year) return false;
        return true;
      }).sort(byNewest);
    }
  } catch (err) {
    console.warn("[QuestionPaperService] Supabase question_papers query fallback to local store:", err);
  }

  // Graceful fallback to local store
  return store
    .get()
    .papers.filter((p) => {
      if (f.college && p.collegeId !== f.college && p.college.toLowerCase() !== f.college.toLowerCase()) return false;
      if (f.course && p.courseId !== f.course && p.course.toLowerCase() !== f.course.toLowerCase()) return false;
      if (f.semester && p.semester !== f.semester) return false;
      if (f.subject && p.subjectId !== f.subject && !p.subject.toLowerCase().includes(f.subject.toLowerCase())) return false;
      if (f.examType && p.examType.toLowerCase() !== f.examType.toLowerCase()) return false;
      if (f.year && p.year !== f.year) return false;
      return true;
    })
    .sort(byNewest);
}

/**
 * Fetch recent papers for homepage & activity feeds ordered by upload/creation timestamp
 */
export async function getRecentQuestions(limit = 6, collegeId?: string): Promise<QuestionPaper[]> {
  try {
    let query = supabase
      .from("question_papers")
      .select(`
        id,
        college_id,
        course_id,
        paper_id,
        paper_code,
        semester,
        semester_id,
        year,
        exam_type,
        title,
        note,
        status,
        created_at,
        uploaded_by_name,
        colleges ( id, name, short_name, slug ),
        courses ( id, name, short_name, slug, course_type_id, subject_type_id ),
        papers ( id, name, code, slug, short_tag, normalized_name ),
        paper_images ( id, storage_key, page_number, file_size )
      `)
      .eq("status", "approved");

    if (collegeId) {
      query = query.eq("college_id", collegeId);
    }

    const { data, error } = await query
      .order("created_at", { ascending: false })
      .limit(limit);

    if (!error && data && data.length > 0) {
      return data.map((row: any) => {
        const sortedImages = (row.paper_images || []).sort(
          (a: any, b: any) => a.page_number - b.page_number
        );
        const pages = sortedImages.map(
          (img: any) => `${R2_PUBLIC_BASE}/${img.storage_key}`
        );

        const courseSlug = row.courses?.slug || "general";
        const courseShort = row.courses?.short_name || row.courses?.name || "Course";
        const paperName = row.papers?.name || "Paper";
        const paperCode = row.paper_code || row.papers?.code || undefined;
        const shortTag = row.papers?.short_tag || undefined;
        const autoTitle = row.title || formatQuestionPaperTitle(courseShort, row.semester || 1, paperName);

        return {
          id: row.id,
          courseId: courseSlug,
          course: courseShort,
          courseName: row.courses?.name,
          paperId: row.papers?.id || row.paper_id,
          paperName: paperName,
          paperCode: paperCode,
          shortTag: shortTag,
          title: autoTitle,
          semester: row.semester || 1,
          semesterId: row.semester_id,
          year: row.year,
          examType: row.exam_type || "Regular",
          note: row.note,
          status: row.status,
          uploadedByName: row.uploaded_by_name || "Student Contributor",
          pages: pages.length > 0 ? pages : [`${R2_PUBLIC_BASE}/question-papers/${row.id}/page-01.webp`],
          pageCount: pages.length,
          uploadedAt: row.created_at,
          subject: paperName,
          subjectShort: shortTag || paperName,
          subjectId: row.papers?.id || row.paper_id,
          collegeId: row.college_id,
          college: row.colleges?.short_name || row.colleges?.name || "MPC Autonomous College",
        };
      });
    }
  } catch (err) {
    console.warn("[QuestionPaperService] Error fetching recent questions:", err);
  }

  const all = await getQuestions(collegeId ? { collegeId } : {});
  return [...all].sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt)).slice(0, limit);
}

/**
 * Fetch a single question paper by ID
 */
export async function getQuestion(id: string): Promise<QuestionPaper> {
  if (isUuid(id)) {
    try {
      const { data, error } = await supabase
        .from("question_papers")
        .select(`
          id,
          college_id,
          course_id,
          paper_id,
          paper_code,
          semester,
          semester_id,
          year,
          exam_type,
          title,
          note,
          status,
          created_at,
          uploaded_by_name,
          extracted_questions_html,
          extracted_questions_json,
          ocr_status,
          last_verified_at,
          colleges ( id, name, short_name, slug ),
          courses ( id, name, short_name, slug, course_type_id, subject_type_id ),
          papers ( id, name, code, slug, short_tag, normalized_name ),
          paper_images ( id, storage_key, page_number, file_size )
        `)
        .eq("id", id)
        .single();

    if (!error && data) {
      const row: any = data;
      const sortedImages = (row.paper_images || []).sort(
        (a: any, b: any) => a.page_number - b.page_number
      );
      const pages = sortedImages.map(
        (img: any) => `${R2_PUBLIC_BASE}/${img.storage_key}`
      );

      const courseSlug = row.courses?.slug || "general";
      const courseShort = row.courses?.short_name || row.courses?.name || "Course";
      const paperName = row.papers?.name || "Paper";
      const paperCode = row.paper_code || row.papers?.code || undefined;
      const shortTag = row.papers?.short_tag || undefined;
      const autoTitle = row.title || formatQuestionPaperTitle(courseShort, row.semester || 1, paperName);

      return {
        id: row.id,
        courseId: courseSlug,
        course: courseShort,
        courseName: row.courses?.name,
        paperId: row.papers?.id || row.paper_id,
        paperName: paperName,
        paperCode: paperCode,
        shortTag: shortTag,
        title: autoTitle,
        semester: row.semester || 1,
        semesterId: row.semester_id,
        year: row.year,
        examType: row.exam_type || "Regular",
        note: row.note,
        status: row.status,
        uploadedByName: row.uploaded_by_name || "Student Contributor",
        pages: pages.length > 0 ? pages : [`${R2_PUBLIC_BASE}/question-papers/${row.id}/page-01.webp`],
        pageCount: pages.length,
        uploadedAt: row.created_at,
        extractedQuestionsHtml: row.extracted_questions_html || null,
        extractedQuestionsJson: row.extracted_questions_json || null,
        ocrStatus: row.ocr_status || "pending",
        lastVerifiedAt: row.last_verified_at || null,
        subject: paperName,
        subjectShort: shortTag || paperName,
        subjectId: row.papers?.id || row.paper_id,
        collegeId: row.college_id,
        college: row.colleges?.short_name || row.colleges?.name || "MPC",
      };
    }
  } catch (err) {
    /* fallback to store */
  }
  }

  const p = store.get().papers.find((x) => x.id === id);
  if (!p) throw new ApiError("not_found", "Paper unavailable.");
  return p;
}

/**
 * Fetch question papers for a specific paper tag / subject, optionally scoped to college
 */
export async function getQuestionPapersByPaper(params: {
  paperId: string;
  collegeId?: string;
}): Promise<QuestionPaper[]> {
  const filters: PaperFilters = {};
  if (params.collegeId) filters.collegeId = params.collegeId;
  const all = await getQuestions(filters);
  return all.filter((p) => p.paperId === params.paperId || p.subjectId === params.paperId);
}

/**
 * Fetch question papers for a specific course, optionally scoped to college
 */
export async function getQuestionPapersByCourse(params: {
  courseId: string;
  collegeId?: string;
}): Promise<QuestionPaper[]> {
  const filters: PaperFilters = { course: params.courseId };
  if (params.collegeId) filters.collegeId = params.collegeId;
  return getQuestions(filters);
}

/**
 * Get distinct available examination years
 */
export async function getYears(): Promise<number[]> {
  try {
    const { data } = await supabase
      .from("question_papers")
      .select("year")
      .eq("status", "approved");
    if (data && data.length > 0) {
      const distinct = Array.from(new Set(data.map((d: any) => d.year))).sort((a: any, b: any) => b - a);
      return distinct as number[];
    }
  } catch {
    /* fallback */
  }
  const papers = await getQuestions();
  const years = Array.from(new Set(papers.map((p) => p.year))).sort((a, b) => b - a);
  return years.length > 0 ? years : [2026, 2025, 2024, 2023, 2022, 2021];
}

/**
 * Get supported examination types
 */
export async function getExamTypes(): Promise<ExamType[]> {
  try {
    const { data, error } = await supabase
      .from("exam_types")
      .select("name, sort_order")
      .eq("is_active", true)
      .order("sort_order");

    if (!error && data && data.length > 0) {
      return data.map((d) => d.name as ExamType);
    }
  } catch {
    /* fallback */
  }
  return ["Regular", "Back", "Mid", "Practical", "Internal", "Other"];
}

/**
 * Global multi-attribute search across archived question papers
 */
export async function searchQuestions(q: string): Promise<QuestionPaper[]> {
  const tokens = q.toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!tokens.length) return [];

  const allPapers = await getQuestions();

  const results = allPapers
    .map((p) => {
      const hay = {
        subject: `${p.paperName} ${p.shortTag || ""}`.toLowerCase(),
        course: `${p.course} ${p.courseName || ""}`.toLowerCase(),
        title: p.title.toLowerCase(),
        year: String(p.year),
        exam: p.examType.toLowerCase(),
      };
      let score = 0;
      for (const t of tokens) {
        let hit = 0;
        if (p.shortTag && p.shortTag.toLowerCase() === t.replace(/^#/, "")) hit = 6;
        else if (hay.subject.includes(t)) hit = 4;
        else if (hay.title.includes(t)) hit = 3;
        else if (hay.course.includes(t)) hit = 3;
        else if (hay.year === t) hit = 3;
        else if (hay.exam.includes(t)) hit = 2;
        if (!hit) return null;
        score += hit;
      }
      return { p, score };
    })
    .filter((x): x is { p: QuestionPaper; score: number } => !!x)
    .sort((a, b) => b.score - a.score || byNewest(a.p, b.p))
    .map((x) => x.p);

  return results;
}

/**
 * One-click ZIP download of actual question paper images from Cloudflare R2
 * Strictly preserves original WebP bytes and page ordering.
 */
export async function downloadPaper(p: QuestionPaper): Promise<void> {
  // 1. Fetch paper_images ordered strictly by page_number from Supabase
  let images: { storage_key: string; page_number: number }[] = [];

  if (isUuid(p.id)) {
    try {
      const { data, error } = await supabase
        .from("paper_images")
        .select("storage_key, page_number")
        .eq("question_paper_id", p.id)
        .order("page_number", { ascending: true });

      if (!error && data && data.length > 0) {
        images = data;
      }
    } catch (err) {
      console.warn("[Download] Failed to query paper_images from database:", err);
    }
  }

  // Fallback: If DB query returned no rows, parse storage_keys from p.pages
  if (images.length === 0 && p.pages && p.pages.length > 0) {
    images = p.pages.map((url, idx) => {
      const key = url.includes("question-papers/")
        ? url.slice(url.indexOf("question-papers/"))
        : `question-papers/${p.id}/page-${String(idx + 1).padStart(2, "0")}.webp`;
      return { storage_key: key, page_number: idx + 1 };
    });
  }

  if (images.length === 0) {
    throw new ApiError("not_found", "No question paper images found for download.");
  }

  const zip = new JSZip();
  const cleanCourse = (p.course || "MPC").replace(/[^a-zA-Z0-9]+/g, "_");
  const cleanSubject = (p.shortTag || p.paperName || "Paper").replace(/[^a-zA-Z0-9]+/g, "_");
  const zipFilename = `${cleanCourse}_${cleanSubject}_${p.year}_${p.examType}.zip`;

  // 2. Fetch actual WebP bytes for each page in order
  for (let i = 0; i < images.length; i++) {
    const pageNum = images[i].page_number || (i + 1);
    const storageKey = images[i].storage_key;
    const padded = String(pageNum).padStart(2, "0");
    const filename = `page-${padded}.webp`;

    console.log(`[Download] Fetching page ${pageNum}`);
    console.log(`[Download] R2 key: ${storageKey}`);

    let blob: Blob | null = null;
    let contentType = "";

    // Primary: Fetch from Public CDN (with cache-busting to bypass any non-CORS browser cached entry)
    try {
      const cdnUrl = `${R2_PUBLIC_BASE.replace(/\/+$/, "")}/${storageKey}?dl=${Date.now()}`;
      const resp = await fetch(cdnUrl);
      if (resp.ok) {
        contentType = resp.headers.get("content-type") || "image/webp";
        console.log(`[Download] Response: ${resp.status}`);
        console.log(`[Download] Content-Type: ${contentType}`);
        blob = await resp.blob();
      }
    } catch (cdnErr) {
      console.warn(`[Download] Direct CDN fetch failed for page ${pageNum}:`, cdnErr);
    }

    // Secondary Fallback: Fetch via Cloudflare Worker proxy with guaranteed CORS
    if (!blob || blob.size === 0) {
      try {
        const workerUrl = `https://mpc-r2-upload.subhankardas1534.workers.dev/image?key=${encodeURIComponent(storageKey)}`;
        const resp = await fetch(workerUrl);
        if (resp.ok) {
          contentType = resp.headers.get("content-type") || "image/webp";
          console.log(`[Download] Response (via worker): ${resp.status}`);
          console.log(`[Download] Content-Type: ${contentType}`);
          blob = await resp.blob();
        }
      } catch (workerErr) {
        console.warn(`[Download] Worker proxy fetch failed for page ${pageNum}:`, workerErr);
      }
    }

    // Stop and show real error if image could not be fetched (NO SVG PLACEHOLDERS)
    if (!blob || blob.size === 0) {
      console.error(`[Download] Failed to fetch page ${pageNum} from R2`);
      throw new ApiError("network", `Unable to download page ${pageNum}. Please try again.`);
    }

    // Add the actual WebP bytes to JSZip
    zip.file(filename, blob);
    console.log(`[Download] Added ${filename} to ZIP`);
  }

  // 3. Generate and trigger ZIP download
  const zipContent = await zip.generateAsync({ type: "blob" });
  const downloadUrl = URL.createObjectURL(zipContent);
  const a = document.createElement("a");
  a.href = downloadUrl;
  a.download = zipFilename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(downloadUrl), 5000);
}

/**
 * Admin updates for paper metadata
 */
export async function updatePaper(
  id: string,
  patch: {
    title?: string;
    paperCode?: string | null;
    semester?: number;
    semesterId?: string;
    year?: number;
    examType?: string;
    note?: string;
    uploadedByName?: string;
    courseId?: string;
    paperId?: string;
    paperName?: string;
  }
): Promise<void> {
  if (isUuid(id)) {
    try {
      const updateObj: Record<string, any> = { updated_at: new Date().toISOString() };
      if (patch.title !== undefined) updateObj.title = patch.title;
      if (patch.paperCode !== undefined) updateObj.paper_code = patch.paperCode;
      if (patch.courseId !== undefined) {
        if (isUuid(patch.courseId)) {
          updateObj.course_id = patch.courseId;
        } else {
          const { data: cRow } = await supabase
            .from("courses")
            .select("id")
            .or(`slug.eq.${patch.courseId},short_name.ilike.${patch.courseId}`)
            .maybeSingle();
          if (cRow?.id) updateObj.course_id = cRow.id;
        }
      }

      if (patch.semester !== undefined) {
        updateObj.semester = patch.semester;
        if (patch.semesterId !== undefined) {
          updateObj.semester_id = isUuid(patch.semesterId) ? patch.semesterId : null;
        } else {
          // Auto-sync semester_id from semesters table for this course & semester
          try {
            let targetCourseId = updateObj.course_id;
            if (!targetCourseId) {
              const { data: curr } = await supabase
                .from("question_papers")
                .select("course_id")
                .eq("id", id)
                .maybeSingle();
              targetCourseId = curr?.course_id;
            }
            if (targetCourseId) {
              const { data: semRow } = await supabase
                .from("semesters")
                .select("id")
                .eq("course_id", targetCourseId)
                .eq("semester_number", patch.semester)
                .maybeSingle();
              if (semRow?.id) {
                updateObj.semester_id = semRow.id;
              }
            }
          } catch (e) {
            console.warn("[QuestionPaperService] Error resolving semester_id:", e);
          }
        }
      }

      if (patch.year !== undefined) updateObj.year = patch.year;
      if (patch.examType !== undefined) updateObj.exam_type = patch.examType;
      if (patch.note !== undefined) updateObj.note = patch.note;
      if (patch.uploadedByName !== undefined) updateObj.uploaded_by_name = patch.uploadedByName;

      if (patch.paperName && patch.paperName.trim()) {
        try {
          const pt = await createPaperTag({
            name: patch.paperName.trim(),
            code: patch.paperCode || undefined,
            courseId: updateObj.course_id,
          });
          if (pt?.id && isUuid(pt.id)) {
            updateObj.paper_id = pt.id;
          }
        } catch (e) {
          console.warn("[QuestionPaperService] Error resolving paper tag for update:", e);
        }
      } else if (patch.paperId !== undefined && isUuid(patch.paperId)) {
        updateObj.paper_id = patch.paperId;
      }

      await supabase
        .from("question_papers")
        .update(updateObj)
        .eq("id", id);
    } catch (err) {
      console.warn("[QuestionPaperService] Error updating paper:", err);
    }
  }

  store.update((db) => {
    db.papers = db.papers.map((p) => {
      if (p.id !== id) return p;
      return {
        ...p,
        title: patch.title || p.title,
        paperName: patch.paperName || p.paperName,
        subject: patch.paperName || p.subject,
        paperCode: patch.paperCode !== undefined ? patch.paperCode : p.paperCode,
        semester: patch.semester !== undefined ? patch.semester : p.semester,
        year: patch.year ?? p.year,
        examType: patch.examType || p.examType,
        uploadedByName: patch.uploadedByName !== undefined ? patch.uploadedByName : p.uploadedByName,
        note: patch.note !== undefined ? patch.note : p.note,
      };
    });
  });
}

/**
 * Replace all page scans for an existing question paper.
 * Removes old paper_images rows and inserts new verified WebP storage keys.
 */
export async function replacePaperPages(
  paperId: string,
  pages: Array<{
    storageKey: string;
    fileSize?: number;
    width?: number;
    height?: number;
    originalFilename?: string;
  }>
): Promise<void> {
  if (!isUuid(paperId) || pages.length === 0) {
    throw new ApiError("invalid", "Invalid paper ID or empty pages list.");
  }

  // 1. Delete previous page records in paper_images
  const { error: delErr } = await supabase
    .from("paper_images")
    .delete()
    .eq("question_paper_id", paperId);

  if (delErr) {
    console.warn("[QuestionPaperService] Warning deleting old pages:", delErr);
  }

  // 2. Insert new page records
  const imageRows = pages.map((page, idx) => ({
    question_paper_id: paperId,
    storage_key: page.storageKey,
    page_number: idx + 1,
    mime_type: "image/webp",
    file_size: page.fileSize || 0,
    width: page.width || 1200,
    height: page.height || 1600,
    original_filename: page.originalFilename || `page-${idx + 1}.webp`,
  }));

  const { error: insErr } = await supabase.from("paper_images").insert(imageRows);
  if (insErr) {
    console.error("[QuestionPaperService] paper_images insert error:", insErr);
    throw new ApiError("server", "Failed to save question paper images.");
  }

  // 3. Update store.ts
  const newPageUrls = pages.map((p) => `${R2_PUBLIC_BASE}/${p.storageKey}`);
  store.update((db) => {
    db.papers = db.papers.map((p) => {
      if (p.id !== paperId) return p;
      return {
        ...p,
        pages: newPageUrls,
        pageCount: newPageUrls.length,
      };
    });
  });
}

/**
 * Admin deletion of a paper
 */
export async function deletePaper(id: string): Promise<void> {
  if (isUuid(id)) {
    try {
      await supabase.from("paper_images").delete().eq("question_paper_id", id);
      await supabase.from("question_papers").delete().eq("id", id);
    } catch (err) {
      console.warn("[QuestionPaperService] Error deleting paper from database:", err);
    }
  }

  store.update((db) => {
    db.papers = db.papers.filter((x) => x.id !== id);
  });
}

/**
 * Updates the extracted question text article and structured JSON for a question paper (Module 2).
 */
export async function saveExtractedQuestionsArticle(
  paperId: string,
  data: {
    html: string;
    json?: any[];
    ocrStatus?: "pending" | "auto_extracted" | "admin_verified";
  }
): Promise<{ success: boolean; message?: string }> {
  try {
    const ocrStatus = data.ocrStatus || "admin_verified";
    const lastVerifiedAt = new Date().toISOString();

    const { error } = await supabase
      .from("question_papers")
      .update({
        extracted_questions_html: data.html,
        extracted_questions_json: data.json || [],
        ocr_status: ocrStatus,
        last_verified_at: lastVerifiedAt,
      })
      .eq("id", paperId);

    if (error) {
      console.error("[QuestionPaperService] Error saving extracted questions:", error);
      return { success: false, message: error.message };
    }

    // Update store cache
    store.update((db) => {
      db.papers = db.papers.map((p) => {
        if (p.id !== paperId) return p;
        return {
          ...p,
          extractedQuestionsHtml: data.html,
          extractedQuestionsJson: data.json || [],
          ocrStatus,
          lastVerifiedAt,
        };
      });
    });

    return { success: true };
  } catch (err: any) {
    return { success: false, message: err.message || "Failed to save questions" };
  }
}

