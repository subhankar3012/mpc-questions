import { resolvePageSrc } from "@/lib/paperImage";
import type { QuestionPaper } from "@/types";
import { fetchWithTimeout, OCR_PDF_TIMEOUT_MS } from "@/utils/fetchWithTimeout";

function sanitizeFileSegment(input: string): string {
  return String(input || "MPC")
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Option 1: Download individual paper image file(s) directly (zero .zip archive).
 */
export async function downloadPaperImages(paper: QuestionPaper): Promise<number> {
  const pages = paper.pages || [];
  if (pages.length === 0) {
    throw new Error("No paper scan images available to download.");
  }

  const baseName = sanitizeFileSegment(paper.slug || paper.paperCode || paper.paperName || paper.id);
  let downloaded = 0;

  for (let i = 0; i < pages.length; i++) {
    const src = resolvePageSrc(pages[i], {
      subject: paper.paperName || paper.subject,
      subjectShort: paper.subjectShort || paper.course,
      course: paper.course,
      semester: paper.semester,
      year: paper.year,
      examType: String(paper.examType),
    });

    const resp = await fetchWithTimeout(src, { timeoutMs: OCR_PDF_TIMEOUT_MS });
    if (!resp.ok) continue;
    const blob = await resp.blob();
    const ext = blob.type.includes("png") ? "png" : blob.type.includes("jpeg") ? "jpg" : "webp";
    const suffix = pages.length > 1 ? `-page-${String(i + 1).padStart(2, "0")}` : "";
    triggerBlobDownload(blob, `${baseName}${suffix}.${ext}`);
    downloaded++;
  }

  if (downloaded === 0) {
    throw new Error("Unable to fetch paper image from storage.");
  }
  return downloaded;
}

async function imageUrlToJpegDataUrl(url: string): Promise<{ dataUrl: string; width: number; height: number } | null> {
  const resp = await fetchWithTimeout(url, { timeoutMs: OCR_PDF_TIMEOUT_MS });
  if (!resp.ok) return null;
  const blob = await resp.blob();
  const bitmap = await createImageBitmap(blob);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0);
  const dataUrl = canvas.toDataURL("image/jpeg", 0.88);
  bitmap.close();
  return { dataUrl, width: canvas.width, height: canvas.height };
}

/**
 * Option 2: Dynamically combine all approved papers in the cohort
 * `(department_id, semester, exam_type, exam_year)` sorted serial-wise by `paper_code`
 * into a single PDF via lazy `jsPDF`.
 */
export async function downloadCohortBundlePdf(
  cohortPapers: QuestionPaper[],
  meta: { course: string; semester: number; examType: string; year: number }
): Promise<string> {
  if (!cohortPapers || cohortPapers.length === 0) {
    throw new Error("No papers found in this cohort bundle.");
  }

  const { jsPDF } = await import("jspdf");
  let pdf: InstanceType<typeof jsPDF> | null = null;

  for (const paper of cohortPapers) {
    const pages = paper.pages || [];
    for (const rawUrl of pages) {
      const src = resolvePageSrc(rawUrl, {
        subject: paper.paperName || paper.subject,
        subjectShort: paper.subjectShort || paper.course,
        course: paper.course,
        semester: paper.semester,
        year: paper.year,
        examType: String(paper.examType),
      });

      const img = await imageUrlToJpegDataUrl(src).catch(() => null);
      if (!img) continue;

      // Fit image proportionally on A4-width (210mm) page
      const pageWidthMm = 210;
      const pageHeightMm = Math.max(120, Math.round((img.height / img.width) * pageWidthMm));
      const orientation = pageWidthMm > pageHeightMm ? "landscape" : "portrait";

      if (!pdf) {
        pdf = new jsPDF({
          orientation,
          unit: "mm",
          format: [pageWidthMm, pageHeightMm],
        });
      } else {
        pdf.addPage([pageWidthMm, pageHeightMm], orientation);
      }

      pdf.addImage(img.dataUrl, "JPEG", 0, 0, pageWidthMm, pageHeightMm, undefined, "FAST");
    }
  }

  if (!pdf) {
    throw new Error("Unable to load scan images for the bundle PDF.");
  }

  const deptSeg = sanitizeFileSegment(meta.course);
  const examSeg = sanitizeFileSegment(meta.examType);
  const filename = `MPC-${deptSeg}-Sem${meta.semester}-${examSeg}-${meta.year}-Bundle.pdf`;
  pdf.save(filename);
  return filename;
}
