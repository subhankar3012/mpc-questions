/**
 * Cloudflare R2 Upload Client
 *
 * Uploads WebP image blobs and syllabus PDF files to the mpc-r2-upload Cloudflare Worker,
 * which writes them into the mpc-questions-papers R2 bucket.
 */

const WORKER_URL =
  import.meta.env.VITE_R2_WORKER_URL ||
  "https://mpc-r2-upload.subhankardas1534.workers.dev";

const UPLOAD_TOKEN =
  import.meta.env.VITE_R2_UPLOAD_TOKEN || "mpc-upload-2025-secure-token";

export interface R2UploadResult {
  success: boolean;
  storageKey: string;
  fileSize: number;
  publicUrl: string;
}

/**
 * Upload a single page image (WebP blob) or PDF document to Cloudflare R2
 * via the mpc-r2-upload Worker.
 *
 * @param paperId  The question_paper or syllabus UUID
 * @param pageNumber  1-based page number
 * @param blob  The Blob/File to upload
 * @param customKey Optional custom R2 storage key
 * @param turnstileToken Optional Turnstile verification token
 */
export async function uploadPageToR2(
  paperId: string,
  pageNumber: number,
  blob: Blob,
  customKey?: string,
  turnstileToken?: string
): Promise<R2UploadResult> {
  const inferredContentType =
    (blob as any)?.type ||
    (customKey?.toLowerCase().endsWith(".pdf")
      ? "application/pdf"
      : customKey?.toLowerCase().endsWith(".webp")
      ? "image/webp"
      : "application/octet-stream");

  const headers: Record<string, string> = {
    "Content-Type": inferredContentType,
    "X-Paper-Id": paperId,
    "X-Page-Number": String(pageNumber),
    "X-Upload-Token": UPLOAD_TOKEN,
  };

  if (customKey) {
    headers["X-Storage-Key"] = customKey;
  }

  if (turnstileToken) {
    headers["X-Turnstile-Token"] = turnstileToken;
  }

  const res = await fetch(`${WORKER_URL}/upload`, {
    method: "POST",
    headers,
    body: blob,
  });

  if (!res.ok) {
    const errBody = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error(
      (errBody as any)?.error || `Cloudflare R2 upload failed (HTTP ${res.status})`
    );
  }

  return res.json() as Promise<R2UploadResult>;
}

/**
 * Delete all page images for a question paper from R2.
 * Used for rollback when the Supabase insert fails after R2 upload.
 */
export async function deleteR2Paper(paperId: string): Promise<void> {
  const res = await fetch(`${WORKER_URL}/delete`, {
    method: "DELETE",
    headers: {
      "X-Paper-Id": paperId,
      "X-Upload-Token": UPLOAD_TOKEN,
    },
  });

  if (!res.ok) {
    console.warn(`[R2] Failed to clean up R2 images for paper ${paperId}`);
  }
}
