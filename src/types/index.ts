// Shared domain types. These mirror the shape the future REST API
// (PostgreSQL + object storage) is expected to return.

export type ExamType =
  | "End Semester"
  | "Mid Semester"
  | "Back Examination"
  | "Internal"
  | "Practical"
  | "Other";

export type College = {
  id: string; // e.g. "mpc"
  code: string; // e.g. "MPC"
  name: string; // e.g. "MPC Autonomous College"
  location?: string; // e.g. "Baripada"
};

export type Course = {
  id: string; // e.g. "bca"
  code: string; // e.g. "BCA"
  name: string; // e.g. "Bachelor of Computer Applications"
  semesters: number;
  collegeId?: string;
};

export type Subject = {
  id: string;
  name: string; // "Database Management Systems"
  shortName: string; // "DBMS"
  courseId: string;
  semester: number;
  collegeId?: string;
};

export type QuestionPaper = {
  id: string; // URL slug, e.g. "bca-dbms-2025-end-semester"
  collegeId: string;
  college: string; // "MPC"
  subjectId: string;
  subject: string;
  subjectShort: string;
  courseId: string;
  course: string; // course code "BCA"
  semester: number;
  year: number;
  examType: ExamType;
  /** Page image URLs. Mock pages use the `mock://` scheme and are rendered locally. */
  pages: string[];
  uploadedAt: string; // ISO date
  fileSize?: number;
};

export type UploadStatus = "pending" | "approved" | "rejected";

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
  examType: ExamType;
  fileName: string;
  fileSize: number;
  pages: string[];
  uploadedBy: string;
  submittedAt: string;
  status: UploadStatus;
};

export type PaperFilters = {
  college?: string;
  course?: string;
  semester?: number;
  subject?: string;
  examType?: string;
  year?: number;
};

export type UploadPayload = {
  collegeId: string;
  courseId: string;
  semester: number;
  subjectId: string;
  year: number;
  examType: ExamType;
  file: File;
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
