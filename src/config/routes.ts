/**
 * MPC Questions: Centralized Route Configuration & Canonical URL Helpers
 * Production Domain: https://mpcquestions.com
 */

export const SITE_URL = "https://mpcquestions.com";

// Centralized default public college slug for legacy public route compatibility
export const DEFAULT_PUBLIC_COLLEGE_SLUG = "mpc-autonomous-college";

// Canonical Admin Route Segment
export const ADMIN_PATH_SEGMENT = (
  (typeof import.meta !== "undefined" && (import.meta as any).env?.VITE_ADMIN_PATH) ||
  "secure-mpc-mgmt-9x7k2"
).replace(/^\/+|\/+$/g, "");

export const ADMIN_BASE_PATH = `/${ADMIN_PATH_SEGMENT}`;
export const ADMIN_RESET_PASSWORD_PATH = "/admin/reset-password";
export const ADMIN_RESET_PASSWORD = ADMIN_RESET_PASSWORD_PATH;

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
  // MPC-only canonical route aliases (legacy multi-college & directory helpers point here cleanly)
  colleges: () => "/questions",
  college: (_collegeSlug?: string) => "/questions",
  collegeDegree: (_collegeSlug?: string, _degreeSlug?: string) => "/questions",
  collegeStream: (_collegeSlug?: string, _degreeSlug?: string, _streamSlug?: string) => "/questions",
  collegeCourses: (_collegeSlug?: string) => "/courses",
  collegeCourse: (_collegeSlug: string, courseSlug: string) => `/courses/${courseSlug}`,
  collegeCourseSemester: (_collegeSlug: string, courseSlug: string, semester: number | string) =>
    `/questions?course=${encodeURIComponent(courseSlug)}&semester=${encodeURIComponent(String(semester))}`,
  collegeCourseSemesterPaper: (
    _collegeSlug: string,
    _courseSlug: string,
    _semester: number | string,
    paperSlug: string
  ) => `/questions/${encodeURIComponent(paperSlug)}`,
  collegeCourseSyllabus: (_collegeSlug: string, courseSlug: string) =>
    `/courses/${courseSlug}/syllabus`,
  collegeSyllabus: (_collegeSlug?: string) => "/syllabus",
  syllabus: (params?: { college?: string; degree?: string; stream?: string }) => {
    if (!params) return "/syllabus";
    const q = new URLSearchParams();
    if (params.degree) q.set("degree", params.degree);
    if (params.stream) q.set("stream", params.stream);
    const qs = q.toString();
    return qs ? `/syllabus?${qs}` : "/syllabus";
  },
  syllabusUpload: (params?: { college?: string; course?: string; year?: string }) => {
    if (!params) return "/syllabus/upload";
    const q = new URLSearchParams();
    if (params.course) q.set("course", params.course);
    if (params.year) q.set("year", params.year);
    const qs = q.toString();
    return qs ? `/syllabus/upload?${qs}` : "/syllabus/upload";
  },
  courseSyllabus: (courseSlug: string) => `/courses/${courseSlug}/syllabus`,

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
  questionPapers: (year?: number | string, _subject?: string) =>
    year ? `/questions?year=${encodeURIComponent(String(year))}` : "/questions",
  subjects: (slug?: string) => (slug ? `/questions?subject=${encodeURIComponent(slug)}` : "/questions"),
  years: (year?: number | string) => (year ? `/questions?year=${encodeURIComponent(String(year))}` : "/questions"),

  // Admin Portal Routes (5-Tab Command Center)
  admin: {
    dashboard: () => ADMIN_BASE_PATH,
    questions: () => `${ADMIN_BASE_PATH}/papers`,
    papers: () => `${ADMIN_BASE_PATH}/papers`,
    paperQuestions: (id: string) => `${ADMIN_BASE_PATH}/papers/${id}/questions`,
    departments: () => `${ADMIN_BASE_PATH}/departments`,
    content: (tab?: "syllabus" | "notices" | "docs") =>
      tab ? `${ADMIN_BASE_PATH}/${tab}` : `${ADMIN_BASE_PATH}/syllabus`,
    syllabus: () => `${ADMIN_BASE_PATH}/syllabus`,
    notices: () => `${ADMIN_BASE_PATH}/notices`,
    docs: () => `${ADMIN_BASE_PATH}/docs`,
    uploads: () => `${ADMIN_BASE_PATH}/uploads`,
    categories: () => `${ADMIN_BASE_PATH}/departments`,
    streams: () => `${ADMIN_BASE_PATH}/departments`,
    courses: () => `${ADMIN_BASE_PATH}/departments`,
    semesters: () => `${ADMIN_BASE_PATH}/departments`,
    examTypes: () => `${ADMIN_BASE_PATH}/papers`,
    donations: () => `${ADMIN_BASE_PATH}/donations`,
    contacts: () => `${ADMIN_BASE_PATH}/contacts`,
    reports: () => `${ADMIN_BASE_PATH}/reports`,
    security: () => `${ADMIN_BASE_PATH}/security`,
    settings: () => `${ADMIN_BASE_PATH}/settings`,
    resetPassword: () => ADMIN_RESET_PASSWORD_PATH,
  },
  resetPassword: () => "/reset-password",
  adminResetPassword: () => ADMIN_RESET_PASSWORD_PATH,
} as const;

export const ROUTES = routes;

/**
 * Derives the canonical clean production URL for any path.
 */
export function getCanonicalUrl(path = "/"): string {
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  const noHashPath = cleanPath.split("#")[0].split("?")[0];
  const trimmed = noHashPath.length > 1 && noHashPath.endsWith("/") ? noHashPath.slice(0, -1) : noHashPath;
  return `${SITE_URL}${trimmed.startsWith("/") ? trimmed : "/" + trimmed}`;
}
