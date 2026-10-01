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

/** POST /api/contact */
export const submitContact = async (_p: ContactPayload): Promise<{ ok: true }> => {
  await new Promise((resolve) => setTimeout(resolve, 400));
  return { ok: true };
};

export const resetDemoData = () => store.reset();
