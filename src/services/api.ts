// Service layer facade. UI components can import from here or directly
// from individual services (collegeService, courseService, subjectService, questionPaperService, uploadService).
import type { ContactPayload } from "@/types";
import { store } from "./store";

export * from "./collegeService";
export * from "./courseService";
export * from "./subjectService";
export * from "./paperTagService";
export * from "./questionPaperService";
export * from "./uploadService";
export * from "./imageUploadPipeline";
export * from "./adminAcademicService";
export * from "./smartSearchService";
export * from "./archiveStatsService";
export * from "./contactService";

export const resetDemoData = () => store.reset();
