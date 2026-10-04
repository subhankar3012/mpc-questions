// Service layer facade. UI components can import from here or directly
// from individual services (collegeService, courseService, subjectService, questionPaperService, uploadService).
export type { ContactPayload } from "@/types";
export * from "./collegeService";
export * from "./courseService";
export * from "./subjectService";
export * from "./paperTagService";
export * from "./questionPaperService";
export * from "./uploadService";
export * from "./imageUploadPipeline";
export * from "./adminAcademicService";
export * from "./academicStructureService";
export * from "./smartSearchService";
export * from "./archiveStatsService";
export * from "./contactService";
export * from "./publicAcademicService";
