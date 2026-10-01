import sharp from 'sharp';
import { supabase } from '@/lib/supabase';
import type { PaperStatus, PaperUpload } from '@/types';
import {
  STORAGE_CONFIG,
  uploadPageImage,
  deletePaperImages,
} from './r2StorageService';

export interface SubmitUploadInput {
  collegeId: string;
  courseId: string;
  semesterId: string;
  examTypeId: string;
  paperName: string;
  paperCode?: string | null;
  year: number;
  note?: string | null;
  uploadedBy?: string | null;
  files: {
    buffer: Buffer | Uint8Array;
    originalFilename: string;
    mimeType: string;
  }[];
}

/**
 * Handle user upload submission with atomic 2-system failure recovery:
 * Supabase DB <-> Cloudflare R2
 */
export async function submitPaperUpload(
  input: SubmitUploadInput
): Promise<{ paperId: string; uploadId: string }> {
  // 1. Validate inputs & limits
  if (!input.files || input.files.length === 0) {
    throw new Error('At least one question paper image is required.');
  }
  if (input.files.length > STORAGE_CONFIG.maxPagesPerPaper) {
    throw new Error(
      `Maximum allowed pages per paper is ${STORAGE_CONFIG.maxPagesPerPaper}.`
    );
  }

  let totalSize = 0;
  for (const file of input.files) {
    totalSize += file.buffer.byteLength;
    if (file.buffer.byteLength > STORAGE_CONFIG.maxImageSizeBytes) {
      throw new Error(`File ${file.originalFilename} exceeds maximum size of 10MB.`);
    }
    if (!STORAGE_CONFIG.allowedMimeTypes.includes(file.mimeType.toLowerCase())) {
      throw new Error(
        `File ${file.originalFilename} has unsupported format (${file.mimeType}). Supported: JPG, PNG, WEBP.`
      );
    }
  }

  if (totalSize > STORAGE_CONFIG.maxTotalUploadSizeBytes) {
    throw new Error('Total upload size exceeds 50MB limit.');
  }

  // 2. Create pending canonical paper record in Supabase
  const { data: paperRow, error: paperError } = await supabase
    .from('papers')
    .insert({
      college_id: input.collegeId,
      course_id: input.courseId,
      semester_id: input.semesterId,
      exam_type_id: input.examTypeId,
      paper_name: input.paperName.trim(),
      paper_code: input.paperCode?.trim() || null,
      year: input.year,
      note: input.note?.trim() || null,
      status: 'pending' as PaperStatus,
      created_by: input.uploadedBy || null,
    })
    .select('id')
    .single();

  if (paperError || !paperRow) {
    throw new Error(`Failed to create paper record: ${paperError?.message}`);
  }

  const paperId = paperRow.id;
  const uploadedKeys: string[] = [];

  try {
    // 3. Upload images sequentially to Cloudflare R2 with strict page ordering (strictly .webp)
    const imageRows = [];
    for (let index = 0; index < input.files.length; index++) {
      const pageNumber = index + 1;
      const file = input.files[index];

      // Decode & convert image to high-readability WebP
      const webpBuffer = await sharp(file.buffer)
        .webp({ quality: 85, effort: 4 })
        .toBuffer();

      const { storageKey, fileSize } = await uploadPageImage(
        paperId,
        pageNumber,
        webpBuffer,
        'image/webp'
      );
      uploadedKeys.push(storageKey);

      imageRows.push({
        paper_id: paperId,
        storage_key: storageKey,
        page_number: pageNumber,
        original_filename: file.originalFilename.replace(/\.[^/.]+$/, "") + ".webp",
        mime_type: 'image/webp',
        file_size: fileSize,
      });
    }

    // 4. Insert paper_images metadata into Supabase
    const { error: imagesError } = await supabase
      .from('paper_images')
      .insert(imageRows);

    if (imagesError) {
      throw new Error(`Failed to save image metadata: ${imagesError.message}`);
    }

    // 5. Create paper_uploads tracking record
    const { data: uploadRow, error: uploadError } = await supabase
      .from('paper_uploads')
      .insert({
        paper_id: paperId,
        uploaded_by: input.uploadedBy || null,
        note: input.note?.trim() || null,
        status: 'pending' as PaperStatus,
      })
      .select('id')
      .single();

    if (uploadError || !uploadRow) {
      throw new Error(`Failed to create upload record: ${uploadError?.message}`);
    }

    return {
      paperId,
      uploadId: uploadRow.id,
    };
  } catch (err) {
    // Rollback: Clean up any uploaded R2 files and delete failed database record
    console.error('[UploadService] Upload failed. Performing rollback...', err);
    try {
      await deletePaperImages(paperId);
      await supabase.from('papers').delete().eq('id', paperId);
    } catch (cleanupErr) {
      console.error('[UploadService] Rollback cleanup error:', cleanupErr);
    }
    throw err;
  }
}

/**
 * Fetch pending paper uploads for moderation (Admin only)
 */
export async function getPendingUploads(): Promise<PaperUpload[]> {
  const { data, error } = await supabase
    .from('paper_uploads')
    .select(`
      id,
      paper_id,
      uploaded_by,
      note,
      status,
      reviewed_by,
      reviewed_at,
      rejection_reason,
      created_at,
      updated_at,
      papers (
        id,
        paper_name,
        paper_code,
        year,
        colleges ( name ),
        courses ( name, short_name ),
        semesters ( semester_number ),
        exam_types ( name )
      )
    `)
    .eq('status', 'pending')
    .order('created_at', { ascending: false });

  if (error) throw error;
  return data || [];
}
