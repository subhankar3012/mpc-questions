/**
 * MPC Questions - Question Paper Image Upload Pipeline
 *
 * Implements the required eager upload flow:
 *
 * User selects image
 *        ↓
 * Immediately inspect actual image format
 *        ↓
 * Is image already WebP?
 *        ↓
 *    YES                 NO
 *     ↓                   ↓
 * No conversion      Convert to WebP
 *     ↓                   ↓
 *     └──────────┬────────┘
 *                ↓
 *        Upload final WebP to R2
 *                ↓
 *        Store image metadata
 *                ↓
 *           Mark page READY
 *                ↓
 *        User continues filling form
 *                ↓
 *             SUBMIT
 *                ↓
 *      Check every selected page
 *                ↓
 *      All pages READY?
 *           ↓           ↓
 *         YES           NO
 *          ↓             ↓
 *    Finalize paper    Wait for
 *                      processing
 *                      to finish
 *                          ↓
 *                   If conversion/
 *                   upload fails
 *                          ↓
 *                   Show real error
 *                   and do NOT publish
 */

import {
  convertToWebp,
  isAlreadyWebp,
  uploadPaperPage,
  validateImageFile,
  type ConvertedWebp,
} from "@/services/storageService";

export type PageStatus = "inspecting" | "converting" | "uploading" | "ready" | "error";

export interface ManagedPageItem {
  id: string; // Unique client identifier for list tracking
  file: File;
  previewUrl: string; // Object URL for immediate thumbnail rendering
  originalName: string;
  originalSize: number;
  originalType: string;
  isAlreadyWebp: boolean;

  // Real-time lifecycle state
  status: PageStatus;
  statusMessage?: string;
  errorMessage?: string;

  // Processed WebP details
  webpBlob?: Blob;
  webpSize?: number;
  width?: number;
  height?: number;

  // Cloudflare R2 storage metadata
  storageKey?: string;
  publicUrl?: string;

  // Promise tracker
  promise?: Promise<ManagedPageItem>;
}

/**
 * Creates an initial ManagedPageItem from a selected File
 */
export function createManagedPageItem(file: File): ManagedPageItem {
  const isWebp = isAlreadyWebp(file);
  const id = `page-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const previewUrl = URL.createObjectURL(file);

  return {
    id,
    file,
    previewUrl,
    originalName: file.name,
    originalSize: file.size,
    originalType: file.type || "image/unknown",
    isAlreadyWebp: isWebp,
    status: "inspecting",
    statusMessage: "Inspecting format...",
  };
}

/**
 * Executes the complete eager pipeline for an individual page:
 * 1. Validate file format and size
 * 2. If already WebP, skip conversion; otherwise convert to high-clarity WebP
 * 3. Upload the final WebP blob to Cloudflare R2
 * 4. Store metadata and mark page READY
 * 5. If any failure occurs, record real error and set status to 'error'
 */
export async function processAndUploadSinglePage(
  item: ManagedPageItem,
  paperSessionId: string,
  pageSlot: number,
  onProgress?: (updated: ManagedPageItem) => void,
  turnstileToken?: string
): Promise<ManagedPageItem> {
  const update = (patch: Partial<ManagedPageItem>) => {
    Object.assign(item, patch);
    onProgress?.({ ...item });
  };

  try {
    // 1. Validate file format and size limits
    const validationError = validateImageFile(item.file);
    if (validationError) {
      update({
        status: "error",
        errorMessage: validationError,
      });
      return item;
    }

    // 2. Format inspection & WebP check
    let finalBlob: Blob;
    let finalWidth = 1200;
    let finalHeight = 1600;
    let finalSize = item.file.size;

    if (item.isAlreadyWebp) {
      // Image is already WebP - NO conversion
      update({
        status: "uploading",
        statusMessage: "WebP format verified. Uploading to R2...",
      });

      finalBlob = item.file;

      try {
        if (typeof createImageBitmap !== "undefined") {
          const bmp = await createImageBitmap(item.file);
          finalWidth = bmp.width;
          finalHeight = bmp.height;
          bmp.close();
        }
      } catch {
        // Dimensions fallback
      }
    } else {
      // Non-WebP image (JPG, PNG, JPEG) - Convert to WebP
      update({
        status: "converting",
        statusMessage: "Converting to high-clarity WebP...",
      });

      const converted: ConvertedWebp = await convertToWebp(item.file, 0.88);
      finalBlob = converted.blob;
      finalWidth = converted.width;
      finalHeight = converted.height;
      finalSize = converted.size;

      update({
        status: "uploading",
        statusMessage: "Uploading WebP to Cloudflare R2...",
        webpBlob: finalBlob,
        webpSize: finalSize,
        width: finalWidth,
        height: finalHeight,
      });
    }

    // 3. Upload final WebP directly to Cloudflare R2 via Worker
    update({
      status: "uploading",
      statusMessage: "Uploading WebP to Cloudflare R2...",
      webpBlob: finalBlob,
      webpSize: finalSize,
      width: finalWidth,
      height: finalHeight,
    });

    const paddedPage = String(pageSlot).padStart(2, "0");
    const deterministicKey = `question-papers/${paperSessionId}/page-${paddedPage}.webp`;

    const r2Result = await uploadPaperPage(paperSessionId, pageSlot, finalBlob, {
      storageKey: deterministicKey,
      turnstileToken,
    });

    // 4. Mark page READY & store verified metadata
    update({
      status: "ready",
      statusMessage: "Ready in Cloudflare R2",
      errorMessage: undefined,
      webpBlob: finalBlob,
      webpSize: r2Result.fileSize || finalSize,
      width: finalWidth,
      height: finalHeight,
      storageKey: r2Result.storageKey,
      publicUrl: r2Result.publicUrl,
    });

    return item;
  } catch (err: any) {
    console.error(`[UploadPipeline] Failed processing page ${pageSlot}:`, err);
    update({
      status: "error",
      errorMessage: err.message || "Failed to process or upload image to Cloudflare R2",
      statusMessage: "Upload failed",
    });
    return item;
  }
}
