import { supabase } from "@/lib/supabase";
import { isUuid } from "@/lib/uuid";
import { R2_PUBLIC_BASE } from "@/services/storageService";
import type { QuestionPaper } from "@/types";

export const ARCHIVE_PAGE_SIZE = 25;

// Keep the admin list independent of the public search cache and demo fallback.
export async function getArchivePage(page: number, search: string, departmentId: string, editId?: string, matchingCourses: string[] = []) {
  const start = (page - 1) * ARCHIVE_PAGE_SIZE;
  let query = supabase.from("question_papers").select(
    "id,slug,title,subject_name,paper_code,department_id,semester,semester_id,exam_year,exam_type,note,uploaded_by_name,approved_at,created_at,ocr_status,departments(name,short_name,slug),paper_images(storage_key,page_number)",
    { count: "exact" }
  ).eq("status", "approved");
  if (editId) {
    if (!isUuid(editId)) throw new Error("Invalid paper ID.");
    query = query.eq("id", editId);
  }
  if (departmentId) query = query.eq("department_id", departmentId);
  const term = search.trim();
  if (term) {
    // Quote the PostgREST value, including commas, parentheses and LIKE metacharacters.
    const value = JSON.stringify("%" + term.replace(/[\\%_]/g, "\\$&").replace(/\*/g, "\\%") + "%");
    const clauses = ["title", "subject_name", "paper_code", "uploaded_by_name", "exam_type", "ocr_text", "extracted_questions_html"]
      .map(field => field + ".ilike." + value);
    if (/^\d{4}$/.test(term)) clauses.push("exam_year.eq." + term);
    const ids = matchingCourses.filter(isUuid);
    if (ids.length) clauses.push("department_id.in.(" + ids.join(",") + ")");
    if (isUuid(term)) clauses.push("id.eq." + term);
    query = query.or(clauses.join(","));
  }
  const { data, count, error } = await query.order("approved_at", { ascending: false, nullsFirst: false })
    .order("id").range(start, start + ARCHIVE_PAGE_SIZE - 1);
  if (error || !data || count == null) throw new Error("Could not load the paper archive.");
  const papers: QuestionPaper[] = data.map(row => {
    const dept = Array.isArray(row.departments) ? row.departments[0] : row.departments;
    const pages = (row.paper_images ?? []).sort((a, b) => a.page_number - b.page_number)
      .map(image => R2_PUBLIC_BASE + "/" + image.storage_key);
    return {
      id: row.id, paperId: row.id, slug: row.slug, title: row.title, paperName: row.subject_name,
      courseId: dept?.slug || row.department_id, course: dept?.short_name || dept?.name || "MPC",
      courseName: dept?.name, departmentId: row.department_id, departmentName: dept?.name,
      paperCode: row.paper_code, semester: row.semester, semesterId: row.semester_id,
      year: row.exam_year, examType: row.exam_type, note: row.note, status: "approved",
      uploadedByName: row.uploaded_by_name, uploadedAt: row.approved_at || row.created_at,
      pages, pageCount: pages.length, ocrStatus: row.ocr_status,
      subject: row.subject_name, subjectShort: row.paper_code || row.subject_name,
      subjectId: row.id, collegeId: "mpc", college: "MPC",
    };
  });
  return { papers, total: count };
}
