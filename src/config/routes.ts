/**
 * MPC Questions — Centralized Route Configuration & Canonical URL Helpers
 * Production Domain: https://mpcquestions.com
 */

export const SITE_URL = "https://mpcquestions.com";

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

  // Admin Portal Routes
  admin: {
    dashboard: () => "/admin",
    questions: () => "/admin/questions",
    uploads: () => "/admin/uploads",
    colleges: () => "/admin/colleges",
    categories: () => "/admin/categories",
    streams: () => "/admin/streams",
    courses: () => "/admin/courses",
    semesters: () => "/admin/semesters",
    papers: () => "/admin/papers",
    examTypes: () => "/admin/exam-types",
    donations: () => "/admin/donations",
    reports: () => "/admin/reports",
  },
} as const;

/**
 * Derives the canonical production URL for any path.
 * Strips hash fragments and guarantees the official https://mpcquestions.com domain.
 */
export function getCanonicalUrl(path = "/"): string {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  // Strip any legacy hash fragment if present
  const noHashPath = cleanPath.split("#")[0];
  return `${SITE_URL}${noHashPath}`;
}
