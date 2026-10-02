/**
 * MPC Questions: Centralized Route Configuration & Canonical URL Helpers
 * Production Domain: https://mpcquestions.com
 */

export const SITE_URL =
  typeof window !== "undefined" && window.location.origin
    ? window.location.origin
    : "https://mpcquestions.com";

// Obfuscated non-guessable Admin Route Segment
export const ADMIN_PATH_SEGMENT = (
  (typeof import.meta !== "undefined" && (import.meta as any).env?.VITE_ADMIN_PATH) ||
  "secure-mpc-mgmt-9x7k2"
).replace(/^\/+|\/+$/g, "");

export const ADMIN_BASE_PATH = `/${ADMIN_PATH_SEGMENT}`;

export const routes = {
  // Public Routes
  home: () => "/",
  questions: (params?: { course?: string; semester?: number | string; subject?: string }) => {
    if (!params) return "/questions";
    const q = new URLSearchParams();
    if (params.course) q.set("course", params.course);
    if (params.semester) q.set("semester", String(params.semester));
    if (params.subject) q.set("subject", params.subject);
    const qs = q.toString();
    return qs ? `/questions?${qs}` : "/questions";
  },
  question: (idOrSlug: string) => `/questions/${idOrSlug}`,
  courses: (category?: string) => (category && category !== "all" ? `/courses?category=${category}` : "/courses"),
  course: (courseSlug: string, semester?: number | string) => {
    return semester ? `/courses/${courseSlug}?semester=${semester}` : `/courses/${courseSlug}`;
  },
  upload: () => "/upload",
  donate: () => "/donate",
  about: () => "/about",
  contact: () => "/contact",
  search: () => "/search",
  docs: () => "/docs",
  questionPapers: (year?: number | string, subject?: string) => {
    if (year && subject) return `/question-papers/${year}/${subject}`;
    if (year) return `/question-papers/${year}`;
    return "/question-papers";
  },
  subjects: (slug?: string) => (slug ? `/subjects/${slug}` : "/subjects"),
  years: (year?: number | string) => (year ? `/years/${year}` : "/years"),

  // Admin Portal Routes
  admin: {
    dashboard: () => ADMIN_BASE_PATH,
    questions: () => `${ADMIN_BASE_PATH}/questions`,
    uploads: () => `${ADMIN_BASE_PATH}/uploads`,
    notices: () => `${ADMIN_BASE_PATH}/notices`,
    docs: () => `${ADMIN_BASE_PATH}/docs`,
    colleges: () => `${ADMIN_BASE_PATH}/colleges`,
    categories: () => `${ADMIN_BASE_PATH}/categories`,
    streams: () => `${ADMIN_BASE_PATH}/streams`,
    courses: () => `${ADMIN_BASE_PATH}/courses`,
    semesters: () => `${ADMIN_BASE_PATH}/semesters`,
    papers: () => `${ADMIN_BASE_PATH}/papers`,
    examTypes: () => `${ADMIN_BASE_PATH}/exam-types`,
    donations: () => `${ADMIN_BASE_PATH}/donations`,
    contacts: () => `${ADMIN_BASE_PATH}/contacts`,
    reports: () => `${ADMIN_BASE_PATH}/reports`,
    security: () => `${ADMIN_BASE_PATH}/security`,
    settings: () => `${ADMIN_BASE_PATH}/settings`,
  },
} as const;

/**
 * Derives the canonical clean production URL for any path.
 */
export function getCanonicalUrl(path = "/"): string {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  const noHashPath = cleanPath.split("#")[0].split("?")[0];
  const trimmed = noHashPath.length > 1 && noHashPath.endsWith("/") ? noHashPath.slice(0, -1) : noHashPath;
  return `${SITE_URL}${trimmed.startsWith("/") ? trimmed : "/" + trimmed}`;
}
