import { supabase } from '@/lib/supabase';
import type { Paper, PaperFilters, PaperImage, PaperStatus } from '@/types';
import { deletePaperImages, getImageUrl } from './r2StorageService';

export interface CreatePaperInput {
  collegeId: string;
  courseId: string;
  semesterId: string;
  examTypeId: string;
  paperName: string;
  paperCode?: string | null;
  year: number;
  note?: string | null;
  status?: PaperStatus;
  createdBy?: string | null;
}

/**
 * Fetch approved question papers for public exploration
 */
export async function getApprovedPapers(filters?: PaperFilters): Promise<Paper[]> {
  let query = supabase
    .from('papers')
    .select(`
      id,
      college_id,
      course_id,
      semester_id,
      exam_type_id,
      paper_name,
      paper_code,
      year,
      note,
      status,
      created_at,
      updated_at,
      colleges ( id, name, short_name, slug ),
      courses ( id, name, short_name, slug ),
      semesters ( id, semester_number, name ),
      exam_types ( id, name, slug ),
      paper_images ( id, storage_key, page_number, file_size )
    `)
    .eq('status', 'approved')
    .order('year', { ascending: false });

  if (filters?.college) {
    query = query.eq('college_id', filters.college);
  }
  if (filters?.course) {
    query = query.eq('course_id', filters.course);
  }
  if (filters?.semester) {
    query = query.eq('semesters.semester_number', filters.semester);
  }
  if (filters?.year) {
    query = query.eq('year', filters.year);
  }
  if (filters?.examType) {
    query = query.eq('exam_types.slug', filters.examType.toLowerCase());
  }

  const { data, error } = await query;
  if (error) throw error;
  if (!data) return [];

  // Format and map joined results
  return data.map((row: any) => ({
    id: row.id,
    collegeId: row.college_id,
    courseId: row.course_id,
    semesterId: row.semester_id,
    examTypeId: row.exam_type_id,
    paperName: row.paper_name,
    paperCode: row.paper_code,
    year: row.year,
    note: row.note,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    college: row.colleges,
    course: row.courses,
    semester: row.semesters,
    images: (row.paper_images || []).sort((a: any, b: any) => a.page_number - b.page_number),
  }));
}

/**
 * Fetch a single canonical paper with all its ordered R2 page image URLs
 */
export async function getPaperById(paperId: string): Promise<Paper | null> {
  const { data, error } = await supabase
    .from('papers')
    .select(`
      id,
      college_id,
      course_id,
      semester_id,
      exam_type_id,
      paper_name,
      paper_code,
      year,
      note,
      status,
      created_at,
      updated_at,
      colleges ( id, name, short_name, slug ),
      courses ( id, name, short_name, slug ),
      semesters ( id, semester_number, name ),
      exam_types ( id, name, slug ),
      paper_images ( id, paper_id, storage_key, page_number, mime_type, file_size, width, height, created_at )
    `)
    .eq('id', paperId)
    .single();

  if (error) {
    if (error.code === 'PGRST116') return null; // Not found
    throw error;
  }
  if (!data) return null;

  // Resolve storage image URLs
  const rawImages: any[] = data.paper_images || [];
  const sortedImages = rawImages.sort((a, b) => a.page_number - b.page_number);

  const imagesWithUrls: PaperImage[] = await Promise.all(
    sortedImages.map(async (img) => ({
      id: img.id,
      paperId: img.paper_id,
      storageKey: img.storage_key,
      pageNumber: img.page_number,
      originalFilename: img.original_filename,
      mimeType: img.mime_type,
      fileSize: img.file_size,
      width: img.width,
      height: img.height,
      createdAt: img.created_at,
      url: await getImageUrl(img.storage_key),
    }))
  );

  return {
    id: data.id,
    collegeId: data.college_id,
    courseId: data.course_id,
    semesterId: data.semester_id,
    examTypeId: data.exam_type_id,
    paperName: data.paper_name,
    paperCode: data.paper_code,
    year: data.year,
    note: data.note,
    status: data.status,
    createdAt: data.created_at,
    updatedAt: data.updated_at,
    college: data.colleges,
    course: data.courses,
    semester: data.semesters,
    images: imagesWithUrls,
  };
}

/**
 * Approve a pending paper (Admin only)
 */
export async function approvePaper(paperId: string, adminId?: string): Promise<void> {
  const { error } = await supabase
    .from('papers')
    .update({
      status: 'approved',
      updated_at: new Date().toISOString(),
    })
    .eq('id', paperId);

  if (error) throw error;

  // Update associated upload review status if present
  await supabase
    .from('paper_uploads')
    .update({
      status: 'approved',
      reviewed_by: adminId || null,
      reviewed_at: new Date().toISOString(),
    })
    .eq('paper_id', paperId);
}

/**
 * Reject a pending paper with reason (Admin only)
 */
export async function rejectPaper(paperId: string, adminId?: string, reason?: string): Promise<void> {
  const { error } = await supabase
    .from('papers')
    .update({
      status: 'rejected',
      updated_at: new Date().toISOString(),
    })
    .eq('id', paperId);

  if (error) throw error;

  await supabase
    .from('paper_uploads')
    .update({
      status: 'rejected',
      reviewed_by: adminId || null,
      reviewed_at: new Date().toISOString(),
      rejection_reason: reason || null,
    })
    .eq('paper_id', paperId);
}

/**
 * Delete a paper completely (Deletes R2 images + paper_images + paper record)
 */
export async function deletePaperWithImages(paperId: string): Promise<void> {
  // 1. Delete all R2 storage objects for this paper
  await deletePaperImages(paperId);

  // 2. Delete Supabase paper row (cascades to paper_images)
  const { error } = await supabase.from('papers').delete().eq('id', paperId);
  if (error) throw error;
}
