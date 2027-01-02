import { supabase } from "@/lib/supabase";
import { R2_PUBLIC_BASE } from "@/services/storageService";
import { searchQuestionPosts } from "@/services/questionPaperService";
import type { PaperImageOcr, PaperQuestion } from "@/types";

/**
 * Fetch all structured questions belonging to a specific question paper.
 */
export async function getPaperQuestions(paperId: string): Promise<PaperQuestion[]> {
  try {
    const { data, error } = await supabase
      .from("paper_questions")
      .select("*")
      .eq("paper_id", paperId)
      .order("page_number", { ascending: true })
      .order("question_number", { ascending: true });

    if (error || !data) {
      console.warn("[QuestionService] Fetch questions error:", error);
      return [];
    }

    return data.map((row: any) => ({
      id: row.id,
      paperId: row.paper_id,
      questionNumber: row.question_number,
      subQuestion: row.sub_question,
      questionText: row.question_text,
      marks: row.marks,
      pageNumber: row.page_number,
      topic: row.topic,
      tags: row.tags || [],
      ocrVerified: row.ocr_verified,
      createdAt: row.created_at,
      updatedAt: row.updated_at,
    }));
  } catch (err) {
    console.warn("[QuestionService] Exception getting questions:", err);
    return [];
  }
}

/**
 * Fetch repeat or historically similar questions across examination years for a given subject
 * using `rpc_search_question_posts()` instead of scanning the full `paper_questions` table in client JS.
 */
export async function getQuestionHistory(
  paperSlugOrName: string,
  _currentPaperId?: string
): Promise<{ topic: string; questions: PaperQuestion[]; appearancesCount: number; years: number[] }[]> {
  const subjectTerm = (paperSlugOrName || "").trim();
  if (!subjectTerm) return [];

  try {
    // 1. Resolve matching approved posts via server-side search RPC
    let searchRes = await searchQuestionPosts({ subject: subjectTerm, pageSize: 25 });
    if (searchRes.papers.length === 0) {
      searchRes = await searchQuestionPosts({ searchQuery: subjectTerm, pageSize: 25 });
    }
    if (searchRes.papers.length === 0) return [];

    const paperById = new Map(searchRes.papers.map((p) => [p.id, p]));
    const matchingPaperIds = Array.from(paperById.keys());

    // 2. Fetch extracted questions strictly for those matched paper IDs
    const { data, error } = await supabase
      .from("paper_questions")
      .select("id, paper_id, question_number, sub_question, question_text, marks, page_number, topic, tags, ocr_verified")
      .in("paper_id", matchingPaperIds)
      .order("page_number", { ascending: true });

    if (error || !data || data.length === 0) return [];

    const grouped = new Map<string, PaperQuestion[]>();
    for (const row of data as any[]) {
      const parent = paperById.get(row.paper_id);
      if (!parent) continue;

      const topicName = row.topic || "Core Questions";
      const item: PaperQuestion = {
        id: row.id,
        paperId: row.paper_id,
        questionNumber: row.question_number,
        subQuestion: row.sub_question,
        questionText: row.question_text,
        marks: row.marks,
        pageNumber: row.page_number,
        topic: row.topic,
        tags: row.tags || [],
        ocrVerified: row.ocr_verified,
        paperTitle: parent.title,
        year: parent.year,
        examType: parent.examType,
        paperName: parent.paperName,
        paperSlug: parent.slug,
      };

      const bucket = grouped.get(topicName) || [];
      bucket.push(item);
      grouped.set(topicName, bucket);
    }

    const result: { topic: string; questions: PaperQuestion[]; appearancesCount: number; years: number[] }[] = [];
    grouped.forEach((questions, topic) => {
      const uniqueYears = Array.from(new Set(questions.map((q) => q.year).filter(Boolean))) as number[];
      uniqueYears.sort((a, b) => b - a);
      result.push({
        topic,
        questions,
        appearancesCount: questions.length,
        years: uniqueYears,
      });
    });

    return result.sort((a, b) => b.appearancesCount - a.appearancesCount);
  } catch (err) {
    console.warn("[QuestionService] Exception getting question history:", err);
    return [];
  }
}

/**
 * Fetch OCR text and images for a paper.
 */
export async function getPaperOcrImages(paperId: string): Promise<PaperImageOcr[]> {
  try {
    const { data, error } = await supabase
      .from("paper_images")
      .select("id, page_number, storage_key, ocr_text, ocr_status, ocr_engine, ocr_confidence")
      .eq("question_paper_id", paperId)
      .order("page_number", { ascending: true });

    if (error || !data) return [];

    return data.map((img: any) => ({
      id: img.id,
      pageNumber: img.page_number,
      storageKey: img.storage_key,
      publicUrl: `${R2_PUBLIC_BASE}/${img.storage_key}`,
      ocrText: img.ocr_text,
      ocrStatus: img.ocr_status || "completed",
      ocrEngine: img.ocr_engine || "gemini",
      ocrConfidence: img.ocr_confidence || 95.0,
    }));
  } catch (err) {
    console.warn("[QuestionService] Exception getting OCR images:", err);
    return [];
  }
}

export async function updatePaperQuestion(
  questionId: string,
  patch: Partial<PaperQuestion>
): Promise<void> {
  const updateObj: Record<string, any> = {
    updated_at: new Date().toISOString(),
  };

  if (patch.questionNumber !== undefined) updateObj.question_number = String(patch.questionNumber);
  if (patch.subQuestion !== undefined) updateObj.sub_question = patch.subQuestion;
  if (patch.questionText !== undefined) updateObj.question_text = patch.questionText;
  if (patch.marks !== undefined) updateObj.marks = patch.marks !== null ? Number(patch.marks) : null;
  if (patch.pageNumber !== undefined) updateObj.page_number = patch.pageNumber !== null ? Number(patch.pageNumber) : 1;
  if (patch.topic !== undefined) updateObj.topic = patch.topic;
  if (patch.tags !== undefined) updateObj.tags = patch.tags;
  if (patch.ocrVerified !== undefined) updateObj.ocr_verified = patch.ocrVerified;

  const { error } = await supabase.from("paper_questions").update(updateObj).eq("id", questionId);
  if (error) {
    throw new Error(error.message || "Failed to update question text.");
  }
}

export async function createPaperQuestion(
  payload: Omit<PaperQuestion, "id" | "createdAt" | "updatedAt">
): Promise<PaperQuestion> {
  const insertObj: Record<string, any> = {
    paper_id: payload.paperId,
    question_number: String(payload.questionNumber || "1"),
    sub_question: payload.subQuestion || null,
    question_text: payload.questionText,
    marks: payload.marks !== undefined && payload.marks !== null ? Number(payload.marks) : null,
    page_number: payload.pageNumber !== undefined && payload.pageNumber !== null ? Number(payload.pageNumber) : 1,
    topic: payload.topic || null,
    tags: payload.tags || [],
    ocr_verified: payload.ocrVerified ?? true,
  };

  const { data, error } = await supabase.from("paper_questions").insert(insertObj).select().single();
  if (error || !data) {
    throw new Error(error?.message || "Failed to create question.");
  }

  return {
    id: data.id,
    paperId: data.paper_id,
    questionNumber: data.question_number,
    subQuestion: data.sub_question,
    questionText: data.question_text,
    marks: data.marks,
    pageNumber: data.page_number,
    topic: data.topic,
    tags: data.tags || [],
    ocrVerified: data.ocr_verified,
    createdAt: data.created_at,
    updatedAt: data.updated_at,
  };
}

export async function deletePaperQuestion(questionId: string): Promise<void> {
  const { error } = await supabase.from("paper_questions").delete().eq("id", questionId);
  if (error) {
    throw new Error(error.message || "Failed to delete question.");
  }
}

export async function updateImageOcrText(imageId: string, ocrText: string): Promise<void> {
  const { error } = await supabase
    .from("paper_images")
    .update({ ocr_text: ocrText, ocr_status: "verified" })
    .eq("id", imageId).neq("ocr_status","admin_verified").select("id").single();

  if (error) {
    throw new Error(error.message || "Failed to update OCR text.");
  }
}
