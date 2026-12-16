/**
 * MPC Questions v2 - Unified Cloudflare R2 Storage & WebP Optimization Service
 *
 * Consolidates all client-side WebP conversion, file validation, and Cloudflare R2
 * upload/delete requests across public Turnstile-protected routes (`/upload/paper-page`,
 * `/upload/syllabus`) and authenticated admin routes (`/upload/admin`, `DELETE /delete`).
 */

import { supabase } from "@/lib/supabase";
import { fetchWithTimeout, OCR_PDF_TIMEOUT_MS } from "@/utils/fetchWithTimeout";

export const WORKER_URL = (
  (import.meta as any).env?.VITE_R2_WORKER_URL ||
  ((import.meta as any).env?.PROD
    ? "https://mpc-r2-upload.subhankardas1534.workers.dev"
    : "http://127.0.0.1:8787")
).replace(/\/+$/, "");

export const R2_PUBLIC_BASE = (
  (import.meta as any).env?.VITE_R2_PUBLIC_BASE ||
  "https://pub-ca460f094fec4b0d9566c50cc2847595.r2.dev"
).replace(/\/+$/, "");

export const ALLOWED_INPUT_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/jpg",
];

export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB raw input limit
export const MAX_COMPRESSED_WEBP_BYTES = 5 * 1024 * 1024; // 5MB max compressed WebP per page
export const MAX_PAGES_PER_UPLOAD = 12;
export const MAX_TOTAL_SIZE_BYTES = 50 * 1024 * 1024; // 50MB total

export interface ConvertedWebp {
  file: File;
  blob: Blob;
  dataUrl: string;
  width: number;
  height: number;
  size: number;
}

export interface R2UploadResult {
  success: boolean;
  storageKey: string;
  fileSize: number;
  format?: string;
  publicUrl: string;
}

export function isAlreadyWebp(file: File): boolean {
  return file.type.toLowerCase() === "image/webp" || /\.webp$/i.test(file.name);
}

export function validateImageFile(file: File): string | null {
  const type = file.type.toLowerCase();
  const name = file.name.toLowerCase();
  const isAllowed =
    ALLOWED_INPUT_TYPES.includes(type) ||
    /\.(jpe?g|png|webp)$/i.test(name);

  if (!isAllowed) {
    return `"${file.name}" is not supported. Please upload JPG, PNG, or WEBP images.`;
  }

  if (file.size > MAX_FILE_SIZE_BYTES) {
    return `"${file.name}" exceeds the maximum allowed size of 10MB.`;
  }

  return null;
}

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error(`Failed to decode image "${file.name}". Please ensure it is a valid JPG, PNG, or WEBP.`));
    };

    img.src = objectUrl;
  });
}

/**
 * Converts an uploaded image file to a high-readability WebP Blob/File,
 * proportionally scaling sides exceeding `maxDimension` to prevent memory exhaustion.
 */
export async function convertToWebp(
  file: File,
  quality = 0.88,
  maxDimension = 2400
): Promise<ConvertedWebp> {
  const err = validateImageFile(file);
  if (err) throw new Error(err);

  if (isAlreadyWebp(file) && maxDimension >= 2400 && file.size <= MAX_COMPRESSED_WEBP_BYTES) {
    try {
      const bitmap = await createImageBitmap(file);
      const width = bitmap.width;
      const height = bitmap.height;
      bitmap.close();
      const dataUrl = URL.createObjectURL(file);
      return {
        file,
        blob: file,
        dataUrl,
        width,
        height,
        size: file.size,
      };
    } catch {
      // Fall through to canvas conversion if bitmap probing fails
    }
  }

  const img = await loadImageFromFile(file);
  const origWidth = img.naturalWidth || img.width || 1200;
  const origHeight = img.naturalHeight || img.height || 1600;

  let targetWidth = origWidth;
  let targetHeight = origHeight;

  if (targetWidth > maxDimension || targetHeight > maxDimension) {
    if (targetWidth > targetHeight) {
      targetHeight = Math.max(1, Math.round((targetHeight * maxDimension) / targetWidth));
      targetWidth = maxDimension;
    } else {
      targetWidth = Math.max(1, Math.round((targetWidth * maxDimension) / targetHeight));
      targetHeight = maxDimension;
    }
  }

  let blob: Blob | null = null;

  if (typeof OffscreenCanvas !== "undefined") {
    try {
      const offscreen = new OffscreenCanvas(targetWidth, targetHeight);
      const ctx = offscreen.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, targetWidth, targetHeight);
        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
        blob = await offscreen.convertToBlob({ type: "image/webp", quality });
      }
    } catch {
      // Fall back to standard canvas
    }
  }

  if (!blob && typeof document !== "undefined") {
    const canvas = document.createElement("canvas");
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.fillStyle = "#FFFFFF";
      ctx.fillRect(0, 0, targetWidth, targetHeight);
      ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
      blob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob(
          (b) => {
            if (b) resolve(b);
            else canvas.toBlob((bJpg) => resolve(bJpg), "image/jpeg", quality);
          },
          "image/webp",
          quality
        );
      });
    }
  }

  if (!blob) blob = file;

  const baseName = file.name.replace(/\.[^/.]+$/, "");
  const webpFile = new File([blob], `${baseName}.webp`, { type: "image/webp" });
  const dataUrl = URL.createObjectURL(blob);

  return {
    file: webpFile,
    blob,
    dataUrl,
    width: targetWidth,
    height: targetHeight,
    size: blob.size,
  };
}

async function getAccessToken(): Promise<string | null> {
  try {
    const { data } = await supabase.auth.getSession();
    return data?.session?.access_token || null;
  } catch {
    return null;
  }
}

async function sendUploadRequest(
  endpoint: "/upload/paper-page" | "/upload/syllabus" | "/upload/admin",
  params: {
    paperId: string;
    pageNumber?: number;
    blob: Blob;
    contentType?: string;
    storageKey?: string;
    turnstileToken?: string;
    authToken?: string | null;
    signal?: AbortSignal;
  }
): Promise<R2UploadResult> {
  const headers: Record<string, string> = {
    "Content-Type": params.contentType || (params.blob as File)?.type || "application/octet-stream",
    "X-Paper-Id": params.paperId,
  };

  if (params.pageNumber !== undefined) {
    headers["X-Page-Number"] = String(params.pageNumber);
  }
  if (params.storageKey) {
    headers["X-Storage-Key"] = params.storageKey;
  }

  if (endpoint === "/upload/admin") {
    if (!params.authToken) {
      throw new Error("Admin session required for uploading administrative assets.");
    }
    headers["Authorization"] = `Bearer ${params.authToken}`;
  } else if (params.turnstileToken) {
    headers["X-Turnstile-Token"] = params.turnstileToken;
  } else {
    throw new Error("Please complete Turnstile verification before uploading files.");
  }

  try {
    const res = await fetchWithTimeout(`${WORKER_URL}${endpoint}`, {
      method: "POST",
      headers,
      body: params.blob,
      signal: params.signal,
      timeoutMs: OCR_PDF_TIMEOUT_MS,
    });

    if (res.status === 401 && endpoint === "/upload/admin" && typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("mpc:admin-session-expired"));
    }

    if (!res.ok) {
      const errBody = await res.json().catch(() => ({ error: res.statusText }));
      throw new Error((errBody as any)?.error || `Cloudflare R2 upload failed (HTTP ${res.status})`);
    }

    return (await res.json()) as R2UploadResult;
  } catch (err: any) {
    if (err?.name === "FetchTimeoutError") {
      throw err;
    }
    if (err?.name === "AbortError" || params.signal?.aborted) {
      throw new Error("Upload was cancelled.");
    }
    throw err;
  }
}

/**
 * Uploads a WebP question paper scan page.
 * Routes through `/upload/admin` when an authenticated admin session is active without Turnstile,
 * or `/upload/paper-page` with Turnstile verification for public student submissions.
 */
export async function uploadPaperPage(
  paperId: string,
  pageNumber: number,
  blob: Blob,
  options?: {
    storageKey?: string;
    turnstileToken?: string;
    signal?: AbortSignal;
  }
): Promise<R2UploadResult> {
  const adminToken = options?.turnstileToken ? null : await getAccessToken();
  const endpoint = adminToken ? "/upload/admin" : "/upload/paper-page";
  return sendUploadRequest(endpoint, {
    paperId,
    pageNumber,
    blob,
    contentType: "image/webp",
    storageKey: options?.storageKey,
    turnstileToken: options?.turnstileToken,
    authToken: adminToken,
    signal: options?.signal,
  });
}

/**
 * Uploads a syllabus PDF document via `/upload/syllabus` (Turnstile) or `/upload/admin` (JWT).
 */
export async function uploadSyllabusPdf(
  syllabusId: string,
  file: File | Blob,
  options?: {
    storageKey?: string;
    turnstileToken?: string;
    signal?: AbortSignal;
  }
): Promise<R2UploadResult> {
  const adminToken = options?.turnstileToken ? null : await getAccessToken();
  const endpoint = adminToken ? "/upload/admin" : "/upload/syllabus";
  return sendUploadRequest(endpoint, {
    paperId: syllabusId,
    pageNumber: 1,
    blob: file,
    contentType: (file as File)?.type || "application/pdf",
    storageKey: options?.storageKey,
    turnstileToken: options?.turnstileToken,
    authToken: adminToken,
    signal: options?.signal,
  });
}

/**
 * Authenticated Admin upload helper targeting `/upload/admin`.
 */
export async function uploadAdminAsset(
  targetId: string,
  blob: Blob,
  storageKey: string,
  signal?: AbortSignal
): Promise<R2UploadResult> {
  const authToken = await getAccessToken();
  return sendUploadRequest("/upload/admin", {
    paperId: targetId,
    blob,
    contentType: (blob as File)?.type || "application/octet-stream",
    storageKey,
    authToken,
    signal,
  });
}

/**
 * Converts and uploads a notice banner image under `notices/{noticeId}/`.
 */
export async function uploadNoticeImageToR2(
  noticeId: string,
  file: File
): Promise<{ publicUrl: string; storageKey: string }> {
  const safeId = noticeId.replace(/[^a-zA-Z0-9_-]/g, "") || "notice";
  const converted = await convertToWebp(file, 0.85, 1200);
  const storageKey = `notices/${safeId}/image-${Date.now()}.webp`;
  const result = await uploadAdminAsset(safeId, converted.blob, storageKey);
  return {
    publicUrl: result.publicUrl,
    storageKey: result.storageKey || storageKey,
  };
}

/**
 * Converts and uploads a documentation illustration under `docs/{docId}/`.
 */
export async function uploadDocImageToR2(
  docId: string,
  file: File
): Promise<{ publicUrl: string; storageKey: string }> {
  const safeId = docId.replace(/[^a-zA-Z0-9_-]/g, "") || "doc";
  const converted = await convertToWebp(file, 0.85, 1400);
  const storageKey = `docs/${safeId}/image-${Date.now()}.webp`;
  const result = await uploadAdminAsset(safeId, converted.blob, storageKey);
  return {
    publicUrl: result.publicUrl,
    storageKey: result.storageKey || storageKey,
  };
}

/**
 * Converts and uploads a replacement static UPI QR image under `question-papers/settings/`.
 */
export async function uploadStaticQrToR2(file: File): Promise<string> {
  const converted = await convertToWebp(file, 0.92, 1000);
  const storageKey = `question-papers/settings/upi-qr-${Date.now()}.webp`;
  const result = await uploadAdminAsset("settings", converted.blob, storageKey);
  return result.publicUrl;
}

/**
 * Authenticated Admin deletion of R2 objects by exact storage key or paper prefix (`DELETE /delete`).
 */
export async function deleteR2Objects(options: {
  paperId?: string;
  storageKey?: string;
}): Promise<{ success: boolean; deletedCount: number }> {
  const authToken = await getAccessToken();
  if (!authToken) {
    console.warn("[StorageService] Skipping R2 delete: missing authenticated admin session.");
    return { success: false, deletedCount: 0 };
  }

  const headers: Record<string, string> = {
    Authorization: `Bearer ${authToken}`,
  };
  if (options.storageKey) {
    headers["X-Storage-Key"] = options.storageKey;
  } else if (options.paperId) {
    headers["X-Paper-Id"] = options.paperId;
  } else {
    throw new Error("Either storageKey or paperId is required for deleteR2Objects.");
  }

  const res = await fetchWithTimeout(`${WORKER_URL}/delete`, {
    method: "DELETE",
    headers,
    timeoutMs: OCR_PDF_TIMEOUT_MS,
  });

  if (res.status === 401 && typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("mpc:admin-session-expired"));
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }));
    throw new Error((err as any)?.error || `R2 delete failed (HTTP ${res.status})`);
  }

  return (await res.json()) as { success: boolean; deletedCount: number };
}

/**
 * Legacy-compatible alias delegating page/asset cleanup to `deleteR2Objects`.
 */
export async function deleteR2Paper(paperId: string): Promise<void> {
  try {
    await deleteR2Objects({ paperId });
  } catch (err) {
    console.warn(`[StorageService] Failed to clean up R2 images for paper ${paperId}:`, err);
  }
}

/**
 * Notify Cloudflare Worker that a question paper was approved so `/sitemap.xml`
 * and `/llms.txt` edge caches are purged immediately and IndexNow pings fire.
 */
export async function triggerPaperApprovedWebhook(slug?: string): Promise<void> {
  try {
    const { data: sessionData } = await supabase.auth.getSession();
    const token = sessionData?.session?.access_token;
    if (!token) return;

    const res = await fetch(`${WORKER_URL}/api/webhooks/paper-approved`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ slug: slug || "" }),
    });

    if (!res.ok) {
      console.warn(`[StorageService] paper-approved webhook returned HTTP ${res.status}`);
    }
  } catch (err) {
    console.warn("[StorageService] Failed to trigger paper-approved webhook:", err);
  }
}
