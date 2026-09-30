import { mockPages, slugify } from "@/data/mock";
import type { ActivityItem, PendingUpload, QuestionPaper, UploadPayload } from "@/types";
import { ApiError } from "./questionPaperService";
import { store } from "./store";

const LATENCY = 200;
const delay = <T,>(value: T, ms = LATENCY): Promise<T> =>
  new Promise((resolve) => setTimeout(() => resolve(value), ms));

export const ACCEPTED_TYPES = ["application/pdf", "image/jpeg", "image/png"];
export const MAX_FILE_MB = 15;

export function validateFile(file: File): string | null {
  const okType = ACCEPTED_TYPES.includes(file.type) || /\.(pdf|jpe?g|png)$/i.test(file.name);
  if (!okType) return "That file type isn't supported. Please choose a PDF, JPG or PNG.";
  if (file.size > MAX_FILE_MB * 1024 * 1024) return `That file is too large. Please keep it under ${MAX_FILE_MB} MB.`;
  return null;
}

const activity = (type: ActivityItem["type"], text: string): ActivityItem => ({
  id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
  type,
  text,
  at: new Date().toISOString(),
});

/** POST /api/uploads (multipart) */
export async function submitUpload(payload: UploadPayload): Promise<{ id: string }> {
  const err = validateFile(payload.file);
  if (err) throw new ApiError("invalid", err);
  await delay(null, 500);
  const d = store.get();
  const col = d.colleges.find((x) => x.id === payload.collegeId) ?? { id: payload.collegeId, code: payload.collegeId.toUpperCase(), name: payload.collegeId };
  const s = d.subjects.find((x) => x.id === payload.subjectId);
  const c = d.courses.find((x) => x.id === payload.courseId);
  if (!s || !c) throw new ApiError("invalid", "Please check the selected course and subject.");

  const id = `up-${Date.now()}`;
  const upload: PendingUpload = {
    id,
    collegeId: col.id,
    college: col.code,
    subjectId: s.id,
    subject: s.name,
    subjectShort: s.shortName,
    courseId: c.id,
    course: c.code,
    semester: payload.semester,
    year: payload.year,
    examType: payload.examType,
    fileName: payload.file.name,
    fileSize: payload.file.size,
    pages: mockPages(`${s.id}-${payload.year}-${slugify(payload.examType)}`, 3),
    uploadedBy: "Student",
    submittedAt: new Date().toISOString(),
    status: "pending",
  };

  store.update((db) => {
    db.uploads = [upload, ...db.uploads];
    db.activity = [
      activity("upload", `New upload: ${s.name} (${col.code} · ${c.code} • Sem ${payload.semester}, ${payload.year})`),
      ...db.activity,
    ];
  });
  return { id };
}

/** GET /api/admin/uploads */
export const getPendingUploads = (): Promise<PendingUpload[]> =>
  delay(store.get().uploads.filter((u) => u.status === "pending"), 100);

/** PATCH /api/admin/uploads/:id { status } */
export async function reviewUpload(id: string, status: "approved" | "rejected"): Promise<QuestionPaper | null> {
  await delay(null, 200);
  const u = store.get().uploads.find((x) => x.id === id);
  if (!u) throw new ApiError("not_found");
  let created: QuestionPaper | null = null;
  store.update((db) => {
    db.uploads = db.uploads.map((x) => (x.id === id ? { ...x, status } : x));
    const label = `${u.subjectShort} (${u.college} · ${u.course} • Sem ${u.semester}, ${u.year})`;
    if (status === "approved") {
      let pid = `${u.courseId}-${slugify(u.subjectShort)}-${u.year}-${slugify(u.examType)}`;
      if (db.papers.some((p) => p.id === pid)) pid += `-${Date.now().toString(36).slice(-4)}`;
      created = {
        id: pid,
        collegeId: u.collegeId || "mpc",
        college: u.college || "MPC",
        subjectId: u.subjectId,
        subject: u.subject,
        subjectShort: u.subjectShort,
        courseId: u.courseId,
        course: u.course,
        semester: u.semester,
        year: u.year,
        examType: u.examType,
        pages: u.pages,
        uploadedAt: new Date().toISOString(),
        fileSize: u.fileSize,
      };
      db.papers = [created, ...db.papers];
      db.activity = [activity("approved", `Approved: ${label}`), ...db.activity];
    } else {
      db.activity = [activity("rejected", `Rejected: ${label}`), ...db.activity];
    }
  });
  return created;
}

/** GET /api/admin/stats */
export const getAdminStats = () => {
  const d = store.get();
  return delay(
    {
      totalPapers: d.papers.length,
      pendingUploads: d.uploads.filter((u) => u.status === "pending").length,
      colleges: d.colleges.length,
      courses: d.courses.length,
      subjects: d.subjects.length,
      activity: d.activity.slice(0, 8),
    },
    100,
  );
};
