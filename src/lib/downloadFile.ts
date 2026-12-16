/**
 * downloadFile.ts
 * Reliable direct file downloader for browser environments.
 * 
 * Standard HTML5 `<a href="..." download>` fails on cross-origin URLs (e.g. Cloudflare R2 CDN,
 * AWS S3, or Supabase Storage), causing browsers to ignore the download attribute and open the
 * PDF / image in a new tab instead of saving it to disk.
 * 
 * This utility fetches the file as a Blob (leveraging CORS), creates a same-origin Blob URL,
 * and programmatically triggers an immediate download into the user's Downloads directory.
 */

import { fetchWithTimeout, OCR_PDF_TIMEOUT_MS } from "@/utils/fetchWithTimeout";

export interface DownloadOptions {
  /** Optional custom content type override */
  contentType?: string;
  /** Fallback to window navigation if fetch fails */
  fallbackToBlankTab?: boolean;
}

/**
 * Clean and sanitize a filename for disk storage.
 */
export function sanitizeFilename(filename: string, defaultExt: string = ".pdf"): string {
  // Replace illegal filename characters with underscores
  let cleaned = filename.replace(/[\\/:*?"<>|]/g, "_").trim();
  
  // Ensure appropriate extension
  if (!cleaned.toLowerCase().endsWith(defaultExt.toLowerCase())) {
    cleaned = `${cleaned}${defaultExt}`;
  }
  
  return cleaned;
}

/**
 * Downloads a file directly to the user's computer/phone from a URL.
 * 
 * @param url The public or CDN URL of the file (e.g. Cloudflare R2)
 * @param suggestedFilename The desired filename (e.g. "MCA_Syllabus_2025_MPC_Autonomous_College.pdf")
 * @param options Additional download options
 */
export async function downloadFileFromUrl(
  url: string,
  suggestedFilename: string,
  options: DownloadOptions = {}
): Promise<void> {
  const filename = sanitizeFilename(suggestedFilename, ".pdf");

  try {
    const response = await fetchWithTimeout(url, {
      method: "GET",
      mode: "cors",
      credentials: "omit",
      timeoutMs: OCR_PDF_TIMEOUT_MS,
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch file: ${response.status} ${response.statusText}`);
    }

    const blob = await response.blob();
    const finalBlob = options.contentType
      ? new Blob([blob], { type: options.contentType })
      : blob;

    const blobUrl = window.URL.createObjectURL(finalBlob);
    const link = document.createElement("a");
    link.style.display = "none";
    link.href = blobUrl;
    link.download = filename;

    document.body.appendChild(link);
    link.click();

    // Clean up memory after download trigger
    setTimeout(() => {
      if (document.body.contains(link)) {
        document.body.removeChild(link);
      }
      window.URL.revokeObjectURL(blobUrl);
    }, 5000);
  } catch (error) {
    console.warn("[downloadFile] Direct Blob download failed, attempting fallback:", error);

    if (options.fallbackToBlankTab !== false) {
      const fallbackLink = document.createElement("a");
      fallbackLink.style.display = "none";
      fallbackLink.href = url;
      fallbackLink.download = filename;
      fallbackLink.target = "_blank";
      fallbackLink.rel = "noopener noreferrer";

      document.body.appendChild(fallbackLink);
      fallbackLink.click();

      setTimeout(() => {
        if (document.body.contains(fallbackLink)) {
          document.body.removeChild(fallbackLink);
        }
      }, 5000);
    } else {
      throw error;
    }
  }
}
