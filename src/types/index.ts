// ====================================================================
// MPC Questions - Core Domain Types (PostgreSQL + Cloudflare R2)
// ====================================================================

export type ExamType =
  | "Semester"
  | "Mid Semester"
  | "Practical"
  | "Regular"
  | "Back"
  | "Mid"
  | "Internal"
  | "Other";

export interface College {
  id: string; // UUID
  name: string;
  shortName?: string | null;
  code?: string; // backward compat alias for shortName
  slug: string;
  description?: string | null;
  location?: string | null; // backward compat alias for description / city
  city?: string | null;
  district?: string | null;
  state?: string | null;
  logoUrl?: string | null;
  bannerUrl?: string | null;
  website?: string | null;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface CourseType {
  id: string; // UUID
  name: string; // e.g. "UG", "PG", "Pre-Ph.D."
  slug: string;
  description?: string | null;
  sortOrder: number;
  isActive: boolean;
  collegeId?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface SubjectType {
  id: string; // UUID
  name: string; // e.g. "Arts", "Science", "Commerce", "Self-Financing / PPP Mode", "Regular"
  slug: string;
  description?: string | null;
  sortOrder: number;
  isActive: boolean;
  collegeId?: string | null;
  courseTypeId?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface Course {
  id: string; // UUID or slug
  collegeId: string;
  collegeSlug?: string;
  collegeName?: string;
  courseTypeId?: string;
  subjectTypeId?: string | null;
  name: string;
  shortName?: string | null;
  code?: string;
  slug?: string;
  description?: string | null;
  durationSemesters?: number | null;
  semesters?: number;
  mode?: string;
  sortOrder?: number;
  isActive?: boolean;
  semesterTemplateCode?: string | null;
  createdAt?: string;
  updatedAt?: string;
  // Joined relation metadata
  college?: College | string;
  courseType?: CourseType;
  subjectType?: SubjectType;
}

export interface Semester {
  id: string; // UUID
  courseId: string;
  semesterNumber: number;
  name: string;
  sortOrder: number;
  isActive: boolean;
  isArchived?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export type PaperStatus = "pending" | "approved" | "rejected";

export interface PaperTag {
  id: string; // UUID
  name: string; // e.g. "Database Management Systems"
  code?: string | null; // e.g. "CA-1.5"
  slug: string; // "database-management-systems"
  normalizedName?: string; // "databasemanagementsystems"
  shortTag?: string | null; // e.g. "DBMS"
  description?: string | null;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
  courseCount?: number;
  questionCount?: number;
  courses?: string[];
  courseIds?: string[];
}

export interface CoursePaper {
  id: string; // UUID
  courseId: string;
  paperId: string;
  createdAt?: string;
  paper?: PaperTag;
  course?: Course;
}

// Retain Subject type alias for backward compatibility
export type Subject = {
  id: string;
  courseId: string;
  semester: number;
  shortName: string;
  name: string;
  collegeId?: string;
};

export interface Paper {
  id: string; // UUID
  collegeId: string;
  courseId: string;
  semesterId?: string;
  examTypeId?: string;
  paperName: string;
  paperCode?: string | null;
  year: number;
  note?: string | null;
  status: PaperStatus;
  createdBy?: string | null;
  uploadedByName?: string | null;
  createdAt: string;
  updatedAt: string;
  // Joined relations & images
  images?: PaperImage[];
  college?: College;
  course?: Course;
  semester?: Semester;
}

export interface PaperImage {
  id: string; // UUID
  questionPaperId?: string;
  paperId?: string;
  storageKey: string; // "question-papers/{paperId}/page-01.webp"
  pageNumber: number;
  originalFilename?: string | null;
  mimeType: string; // "image/webp"
  fileSize?: number | null;
  width?: number | null;
  height?: number | null;
  createdAt: string;
  url?: string; // Resolved public or signed CDN URL
}

export interface PaperUpload {
  id: string; // UUID
  paperId?: string | null;
  uploadedBy?: string | null;
  uploadedByName?: string | null;
  note?: string | null;
  status: PaperStatus;
  reviewedBy?: string | null;
  reviewedAt?: string | null;
  rejectionReason?: string | null;
  createdAt: string;
  updatedAt: string;
}

// --------------------------------------------------------------------
// UI Compatibility Layer (Frontend-facing structures)
// --------------------------------------------------------------------

// Structured Question item for OCR and GEO/SEO indexing (Module 2)
export interface StructuredQuestion {
  q_no: string;
  section?: string;
  marks?: number | string | null;
  question_html: string;
  has_diagram?: boolean;
  diagram_alt?: string;
  topic_tags?: string[];
  sub_questions?: { label: string; text: string }[];
  is_or_choice?: boolean;
}

export type QuestionPaper = {
  id: string; // UUID or slug
  slug?: string;
  courseId: string;
  course: string; // Course short name / code (e.g. "MCA")
  courseName?: string;
  departmentId?: string;
  departmentName?: string;
  paperId: string;
  paperName: string; // Subject / Paper Name
  paperCode?: string | null; // e.g. "CA-1.5"
  shortTag?: string; // e.g. "DBMS"
  title: string; // "MCA - Database Management Systems - 2025 - Regular"
  matchedSnippet?: string; // Highlighted OCR question snippet when matched inside OCR text
  year: number;
  examType: ExamType | string;
  note?: string | null;
  status: "approved" | "pending" | "rejected";
  pages: string[]; // Resolved R2 page image URLs
  pageCount?: number;
  uploadedAt: string;
  uploadedByName?: string; // e.g. "Rahul Kumar"
  fileSize?: number;
  // Extracted Question Article (Modules 1-5)
  extractedQuestionsHtml?: string | null;
  ocrText?: string | null;
  extractedQuestionsJson?: StructuredQuestion[] | null;
  ocrStatus?: "pending" | "auto_extracted" | "admin_verified";
  lastVerifiedAt?: string | null;
  // Backward compatibility aliases:
  subject: string; // = paperName
  subjectShort: string; // = shortTag || paperName
  subjectId?: string; // = paperId
  collegeId: string; // "mpc"
  college: string; // "MPC"
  semester: number; // default 1 if not specified
  semesterId?: string | null;
};

export type UploadStatus = "approved" | "pending" | "rejected";

export type PendingUpload = {
  id: string;
  collegeId: string;
  college: string;
  subjectId: string;
  subject: string;
  subjectShort: string;
  courseId: string;
  course: string;
  semester: number;
  year: number;
  examType: ExamType | string;
  fileName: string;
  fileSize: number;
  pages: string[];
  uploadedBy: string;
  uploadedByName?: string;
  submittedAt: string;
  status: UploadStatus;
};

export type PaperFilters = {
  college?: string;
  collegeId?: string;
  courseType?: string;
  subjectType?: string;
  course?: string;
  semester?: number;
  paperName?: string;
  subject?: string;
  tag?: string;
  examType?: string;
  year?: number;
};

export interface SemesterTemplate {
  id: string; // UUID
  name: string;
  code: string;
  semesterCount: number;
  description?: string | null;
  isSystemDefault: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export type UploadPayload = {
  collegeId?: string;
  courseId: string;
  semester: number;
  semesterId?: string;
  paperId?: string;
  paperName: string;
  paperCode?: string;
  title?: string;
  year: number;
  examType: ExamType | string;
  note?: string;
  uploadedByName?: string;
  uploadedBy?: string;
  files?: File[];
  paperSessionId?: string;
  turnstileToken?: string;
  readyPages?: {
    storageKey: string;
    publicUrl?: string;
    fileSize?: number;
    width?: number;
    height?: number;
    originalFilename?: string;
    pageNumber?: number;
  }[];
  newPaperName?: string;
  newPaperShortTag?: string;
  subjectId?: string;
  signal?: AbortSignal;
};

export type ContactPayload = {
  name: string;
  email: string;
  reason: string;
  message: string;
};

export type ActivityItem = {
  id: string;
  type: "upload" | "approved" | "rejected" | "deleted" | "edited";
  text: string;
  at: string;
};

export interface PaperQuestion {
  id: string;
  paperId: string;
  questionNumber: string;
  subQuestion?: string | null;
  questionText: string;
  marks?: number | null;
  pageNumber?: number;
  topic?: string | null;
  tags?: string[];
  ocrVerified?: boolean;
  createdAt?: string;
  updatedAt?: string;
  // Contextual joined metadata
  paperTitle?: string;
  year?: number;
  examType?: string;
  courseName?: string;
  paperName?: string;
  paperSlug?: string;
}

export interface PaperImageOcr {
  id: string;
  pageNumber: number;
  storageKey: string;
  publicUrl: string;
  ocrText?: string | null;
  ocrStatus?: string;
  ocrEngine?: string;
  ocrConfidence?: number;
}

