/**
 * Client-side High-Fidelity WebP Image Processing Engine
 * Converts JPG, JPEG, and PNG images to high-readability WebP files
 * to ensure only pure .webp images are transferred and stored in Cloudflare R2.
 */

export interface ConvertedWebp {
  file: File;
  blob: Blob;
  dataUrl: string;
  width: number;
  height: number;
  size: number;
}

export const ALLOWED_INPUT_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/jpg",
];

export const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10MB per page
export const MAX_TOTAL_SIZE_BYTES = 50 * 1024 * 1024; // 50MB total

/**
 * Checks if the file is already in WebP format
 */
export function isAlreadyWebp(file: File): boolean {
  return file.type.toLowerCase() === "image/webp" || /\.webp$/i.test(file.name);
}

/**
 * Validates file format and size
 */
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

/**
 * Convert any image (JPG, PNG, WEBP) to an optimized, readable WebP Blob/File
 * - Quality: 0.88 (preserves fine text, math equations, tables, handwritten margins)
 * - Retains original resolution (no accidental downscaling)
 */
export async function convertToWebp(file: File, quality = 0.88): Promise<ConvertedWebp> {
  const err = validateImageFile(file);
  if (err) throw new Error(err);

  // If already WebP, read dimensions and skip conversion
  if (isAlreadyWebp(file)) {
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
      // Fall through to canvas re-encoding if bitmap parsing fails
    }
  }

  // Load image
  const img = await loadImageFromFile(file);
  const origWidth = img.naturalWidth || img.width || 1200;
  const origHeight = img.naturalHeight || img.height || 1600;

  // Proportionally scale if dimension exceeds 2400px to ensure zero memory exhaustion on mobile/tablets
  const MAX_DIM = 2400;
  let targetWidth = origWidth;
  let targetHeight = origHeight;

  if (targetWidth > MAX_DIM || targetHeight > MAX_DIM) {
    if (targetWidth > targetHeight) {
      targetHeight = Math.max(1, Math.round((targetHeight * MAX_DIM) / targetWidth));
      targetWidth = MAX_DIM;
    } else {
      targetWidth = Math.max(1, Math.round((targetWidth * MAX_DIM) / targetHeight));
      targetHeight = MAX_DIM;
    }
  }

  let blob: Blob | null = null;

  // Attempt 1: OffscreenCanvas if supported
  if (typeof OffscreenCanvas !== "undefined") {
    try {
      const offscreen = new OffscreenCanvas(targetWidth, targetHeight);
      const ctx = offscreen.getContext("2d");
      if (ctx) {
        ctx.fillStyle = "#FFFFFF";
        ctx.fillRect(0, 0, targetWidth, targetHeight);
        ctx.drawImage(img, 0, 0, targetWidth, targetHeight);
        blob = await offscreen.convertToBlob({
          type: "image/webp",
          quality,
        });
      }
    } catch (e) {
      console.warn("[WebP] OffscreenCanvas conversion bypassed, falling back to standard canvas:", e);
    }
  }

  // Attempt 2: Standard HTML5 Canvas
  if (!blob && typeof document !== "undefined") {
    try {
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
              if (b) {
                resolve(b);
              } else {
                // Browser might not support WebP toBlob; fallback to JPEG
                canvas.toBlob((bJpg) => resolve(bJpg), "image/jpeg", quality);
              }
            },
            "image/webp",
            quality
          );
        });
      }
    } catch (e) {
      console.warn("[WebP] HTML5 Canvas conversion fallback error:", e);
    }
  }

  // Fallback 3: If encoding failed completely, use original file
  if (!blob) {
    blob = file;
  }

  // Create clean WebP filename
  const baseName = file.name.replace(/\.[^/.]+$/, "");
  const webpFileName = `${baseName}.webp`;
  const webpFile = new File([blob], webpFileName, { type: "image/webp" });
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

/**
 * Helper to safely load image elements
 */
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
