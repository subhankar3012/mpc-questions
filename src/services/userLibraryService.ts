import type { QuestionPaper } from "@/types";

export interface LibraryPaperMeta {
  id: string;
  title: string;
  paperName?: string;
  subject: string;
  subjectShort: string;
  course: string;
  courseId?: string;
  semester: number;
  year: number;
  examType: string;
  paperCode?: string;
  pageCount?: number;
  timestamp: number;
}

const STORAGE_KEYS = {
  RECENT: "mpc_recently_viewed_v1",
  SAVED: "mpc_saved_papers_v1",
};

const MAX_RECENT_PAPERS = 15;
const LIBRARY_EVENT_NAME = "mpc_library_updated";

function safeGetItem<T>(key: string, fallback: T): T {
  if (typeof window === "undefined") return fallback;
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeSetItem<T>(key: string, value: T): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
    window.dispatchEvent(new CustomEvent(LIBRARY_EVENT_NAME, { detail: { key } }));
  } catch {
    // Quota exceeded or private mode
  }
}

function extractMeta(p: QuestionPaper): Omit<LibraryPaperMeta, "timestamp"> {
  return {
    id: p.id,
    title: p.title || p.paperName || p.subject,
    paperName: p.paperName || p.subject,
    subject: p.subject,
    subjectShort: p.subjectShort || p.subject,
    course: p.course,
    courseId: p.courseId,
    semester: p.semester || 1,
    year: p.year,
    examType: p.examType,
    paperCode: p.paperCode || undefined,
    pageCount: p.pageCount || (p.pages ? p.pages.length : undefined),
  };
}

// ==========================================
// RECENTLY VIEWED PAPERS (Phase 11)
// ==========================================

export function getRecentlyViewed(): LibraryPaperMeta[] {
  const items = safeGetItem<LibraryPaperMeta[]>(STORAGE_KEYS.RECENT, []);
  return Array.isArray(items) ? items : [];
}

export function recordRecentlyViewed(paper: QuestionPaper): void {
  if (!paper || !paper.id) return;
  const current = getRecentlyViewed();
  const filtered = current.filter((x) => x.id !== paper.id);
  const updated: LibraryPaperMeta = {
    ...extractMeta(paper),
    timestamp: Date.now(),
  };
  const next = [updated, ...filtered].slice(0, MAX_RECENT_PAPERS);
  safeSetItem(STORAGE_KEYS.RECENT, next);
}

export function clearRecentlyViewed(): void {
  safeSetItem(STORAGE_KEYS.RECENT, []);
}

// ==========================================
// SAVED PAPERS / BOOKMARKS (Phase 12)
// ==========================================

export function getSavedPapers(): LibraryPaperMeta[] {
  const items = safeGetItem<LibraryPaperMeta[]>(STORAGE_KEYS.SAVED, []);
  return Array.isArray(items) ? items : [];
}

export function isPaperSaved(paperId: string): boolean {
  if (!paperId) return false;
  const items = getSavedPapers();
  return items.some((x) => x.id === paperId);
}

export function savePaper(paper: QuestionPaper): void {
  if (!paper || !paper.id) return;
  const current = getSavedPapers();
  if (current.some((x) => x.id === paper.id)) return;
  const item: LibraryPaperMeta = {
    ...extractMeta(paper),
    timestamp: Date.now(),
  };
  safeSetItem(STORAGE_KEYS.SAVED, [item, ...current]);
}

export function removeSavedPaper(paperId: string): void {
  if (!paperId) return;
  const current = getSavedPapers();
  const next = current.filter((x) => x.id !== paperId);
  safeSetItem(STORAGE_KEYS.SAVED, next);
}

export function toggleSavePaper(paper: QuestionPaper): boolean {
  if (!paper || !paper.id) return false;
  if (isPaperSaved(paper.id)) {
    removeSavedPaper(paper.id);
    return false;
  } else {
    savePaper(paper);
    return true;
  }
}

export function clearSavedPapers(): void {
  safeSetItem(STORAGE_KEYS.SAVED, []);
}

export { LIBRARY_EVENT_NAME };
