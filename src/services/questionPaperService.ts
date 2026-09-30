import { mockPages, slugify } from "@/data/mock";
import { resolvePageSrc } from "@/lib/paperImage";
import type { ExamType, PaperFilters, QuestionPaper } from "@/types";
import { store } from "./store";

export class ApiError extends Error {
  constructor(public kind: "network" | "not_found" | "invalid" | "server", message = "Something went wrong.") {
    super(message);
  }
}

const LATENCY = 200;
const delay = <T,>(value: T, ms = LATENCY): Promise<T> =>
  new Promise((resolve, reject) =>
    setTimeout(() => {
      if (typeof navigator !== "undefined" && navigator.onLine === false) reject(new ApiError("network"));
      else resolve(value);
    }, ms),
  );

const byNewest = (a: QuestionPaper, b: QuestionPaper) => b.year - a.year || b.uploadedAt.localeCompare(a.uploadedAt);

/** GET /api/questions?college=&course=&semester=&subject=&examType=&year= */
export const getQuestions = (f: PaperFilters = {}): Promise<QuestionPaper[]> =>
  delay(
    store
      .get()
      .papers.filter(
        (p) =>
          (!f.college || p.collegeId === f.college || p.college.toLowerCase() === f.college.toLowerCase()) &&
          (!f.course || p.courseId === f.course || p.course.toLowerCase() === f.course.toLowerCase()) &&
          (!f.semester || p.semester === f.semester) &&
          (!f.subject || p.subjectId === f.subject) &&
          (!f.examType || p.examType === f.examType) &&
          (!f.year || p.year === f.year),
      )
      .sort(byNewest),
  );

/** GET /api/questions?sort=recent&limit= */
export const getRecentQuestions = (limit = 6): Promise<QuestionPaper[]> =>
  delay([...store.get().papers].sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt)).slice(0, limit));

/** GET /api/questions/:id */
export const getQuestion = async (id: string): Promise<QuestionPaper> => {
  const p = store.get().papers.find((x) => x.id === id);
  await delay(null, 100);
  if (!p) throw new ApiError("not_found", "Paper unavailable.");
  return p;
};

/** GET /api/questions/years */
export const getYears = (): Promise<number[]> =>
  delay([...new Set(store.get().papers.map((p) => p.year))].sort((a, b) => b - a), 50);

/** GET /api/exam-types */
export const getExamTypes = (): Promise<ExamType[]> => delay([...store.get().examTypes], 50);

/** GET /api/search?q= — Search over subject, course, college, year, and exam type */
export const searchQuestions = (q: string): Promise<QuestionPaper[]> => {
  const tokens = q.toLowerCase().trim().split(/\s+/).filter(Boolean);
  if (!tokens.length) return delay([]);
  const courseNames = Object.fromEntries(store.get().courses.map((c) => [c.id, c.name.toLowerCase()]));
  const collegeNames = Object.fromEntries(store.get().colleges.map((col) => [col.id, col.name.toLowerCase()]));
  const results = store
    .get()
    .papers.map((p) => {
      const hay = {
        subject: `${p.subject} ${p.subjectShort}`.toLowerCase(),
        course: `${p.course} ${courseNames[p.courseId] ?? ""}`.toLowerCase(),
        college: `${p.college} ${collegeNames[p.collegeId] ?? ""}`.toLowerCase(),
        year: String(p.year),
        exam: p.examType.toLowerCase(),
        sem: `sem ${p.semester} semester ${p.semester} sem${p.semester}`,
      };
      let score = 0;
      for (const t of tokens) {
        let hit = 0;
        if (hay.subject.split(/\W+/).includes(t) || p.subjectShort.toLowerCase() === t) hit = 5;
        else if (hay.subject.includes(t)) hit = 3;
        else if (hay.college.includes(t) || p.college.toLowerCase() === t) hit = 3;
        else if (hay.year === t) hit = 3;
        else if (hay.course.includes(t)) hit = 2;
        else if (hay.exam.includes(t)) hit = 2;
        else if (hay.sem.includes(t)) hit = 1;
        if (!hit) return null; // all tokens must match
        score += hit;
      }
      return { p, score };
    })
    .filter((x): x is { p: QuestionPaper; score: number } => !!x)
    .sort((a, b) => b.score - a.score || byNewest(a.p, b.p))
    .map((x) => x.p);
  return delay(results, 150);
};

/** Mock download — real backend would return a signed object-storage URL. */
export async function downloadPaper(p: QuestionPaper): Promise<void> {
  await delay(null, 150);
  const W = 820,
    H = 1160,
    GAP = 24;
  const imgs = p.pages
    .map((url, i) => `<image href="${resolvePageSrc(url, p).replace(/"/g, "&quot;")}" x="0" y="${i * (H + GAP)}" width="${W}" height="${H}"/>`)
    .join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 ${W} ${p.pages.length * (H + GAP)}">${imgs}</svg>`;
  const blob = new Blob([svg], { type: "image/svg+xml" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = `${p.id}.svg`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

/** PATCH /api/admin/questions/:id */
export async function updatePaper(
  id: string,
  patch: Partial<Pick<QuestionPaper, "subjectId" | "year" | "examType" | "collegeId">>,
): Promise<void> {
  await delay(null, 150);
  store.update((db) => {
    db.papers = db.papers.map((p) => {
      if (p.id !== id) return p;
      const next = { ...p, ...patch };
      if (patch.collegeId) {
        const col = db.colleges.find((c) => c.id === patch.collegeId);
        if (col) next.college = col.code;
      }
      if (patch.subjectId) {
        const s = db.subjects.find((x) => x.id === patch.subjectId);
        if (s) {
          const c = db.courses.find((x) => x.id === s.courseId);
          Object.assign(next, {
            subject: s.name,
            subjectShort: s.shortName,
            courseId: c?.id ?? next.courseId,
            course: c?.code ?? next.course,
            semester: s.semester,
          });
        }
      }
      db.activity = [
        {
          id: `a-${Date.now()}`,
          type: "edited",
          text: `Edited metadata: ${next.subjectShort} (${next.college} · ${next.course} • Sem ${next.semester}, ${next.year})`,
          at: new Date().toISOString(),
        },
        ...db.activity,
      ];
      return next;
    });
  });
}

/** DELETE /api/admin/questions/:id */
export async function deletePaper(id: string): Promise<void> {
  await delay(null, 150);
  store.update((db) => {
    const p = db.papers.find((x) => x.id === id);
    db.papers = db.papers.filter((x) => x.id !== id);
    if (p) {
      db.activity = [
        {
          id: `a-${Date.now()}`,
          type: "deleted",
          text: `Deleted: ${p.subjectShort} (${p.college} · ${p.course} • Sem ${p.semester}, ${p.year})`,
          at: new Date().toISOString(),
        },
        ...db.activity,
      ];
    }
  });
}

export async function addExamType(name: string): Promise<void> {
  await delay(null, 100);
  store.update((db) => {
    if (!db.examTypes.includes(name as ExamType)) db.examTypes = [...db.examTypes, name as ExamType];
  });
}

export async function deleteExamType(name: string): Promise<void> {
  await delay(null, 100);
  store.update((db) => {
    db.examTypes = db.examTypes.filter((e) => e !== name);
  });
}
