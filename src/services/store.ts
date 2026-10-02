// In-memory mock database with localStorage persistence.
// This stands in for PostgreSQL. Only the service layer touches it.
import { ACTIVITY, COLLEGES, COURSES, EXAM_TYPES, PAPERS, PENDING_UPLOADS, SUBJECTS } from "@/data/mock";
import type { ActivityItem, College, Course, ExamType, PendingUpload, QuestionPaper, Subject } from "@/types";

export type DB = {
  colleges: College[];
  courses: Course[];
  subjects: Subject[];
  examTypes: ExamType[];
  papers: QuestionPaper[];
  uploads: PendingUpload[];
  activity: ActivityItem[];
};

const KEY = "mpcq-authentic-v4";

function seed(): DB {
  return {
    colleges: structuredClone(COLLEGES),
    courses: structuredClone(COURSES),
    subjects: structuredClone(SUBJECTS),
    examTypes: [...EXAM_TYPES],
    papers: structuredClone(PAPERS),
    uploads: structuredClone(PENDING_UPLOADS),
    activity: structuredClone(ACTIVITY),
  };
}

function load(): DB {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<DB>;
      if (parsed.colleges && parsed.courses && parsed.papers) {
        return parsed as DB;
      }
    }
  } catch {
    /* ignore */
  }
  return seed();
}

let db: DB = load();
let version = 0;
const listeners = new Set<() => void>();

export const store = {
  get: () => db,
  version: () => version,
  update(fn: (d: DB) => void) {
    fn(db);
    db = { ...db };
    version++;
    try {
      localStorage.setItem(KEY, JSON.stringify(db));
    } catch {
      /* storage full or unavailable - keep in memory */
    }
    listeners.forEach((l) => l());
  },
  reset() {
    localStorage.removeItem(KEY);
    db = seed();
    version++;
    listeners.forEach((l) => l());
  },
  subscribe(l: () => void) {
    listeners.add(l);
    return () => listeners.delete(l);
  },
};
