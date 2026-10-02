import { supabase } from "@/lib/supabase";
import type { PaperQuestion, PaperImageOcr } from "@/types";
import { R2_PUBLIC_BASE } from "./questionPaperService";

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
 * Fetch repeat or historically similar questions across examination years for a given paper/topic.
 * Returns factual data (e.g. "Asked in 2025 Regular, 2026 Regular").
 */
export async function getQuestionHistory(
  paperSlugOrName: string,
  currentPaperId?: string
): Promise<{ topic: string; questions: PaperQuestion[]; appearancesCount: number; years: number[] }[]> {
  try {
    const { data, error } = await supabase
      .from("paper_questions")
      .select(`
        id,
        paper_id,
        question_number,
        sub_question,
        question_text,
        marks,
        page_number,
        topic,
        tags,
        question_papers!inner (
          id,
          title,
          year,
          exam_type,
          papers!inner ( name, slug )
        )
      `)
      .order("created_at", { ascending: false });

    if (error || !data) return [];

    // Group questions by normalized topic or keywords
    const grouped = new Map<string, PaperQuestion[]>();

    data.forEach((row: any) => {
      const topicName = row.topic || "Core Questions";
      const qp = row.question_papers;
      const paperName = qp?.papers?.name || "";
      const paperSlug = qp?.papers?.slug || "";

      // Only match related subjects
      if (
        paperSlugOrName &&
        !paperSlug.includes(paperSlugOrName.toLowerCase()) &&
        !paperName.toLowerCase().includes(paperSlugOrName.toLowerCase())
      ) {
        return;
      }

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
        paperTitle: qp?.title,
        year: qp?.year,
        examType: qp?.exam_type,
        paperName,
        paperSlug,
      };

      const existing = grouped.get(topicName) || [];
      existing.push(item);
      grouped.set(topicName, existing);
    });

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
      ocrEngine: img.ocr_engine || "tesseract",
      ocrConfidence: img.ocr_confidence || 95.0,
    }));
  } catch (err) {
    console.warn("[QuestionService] Exception getting OCR images:", err);
    return [];
  }
}

/**
 * Admin action: Update OCR extracted question text
 */
export async function updatePaperQuestion(
  questionId: string,
  patch: Partial<PaperQuestion>
): Promise<void> {
  const updateObj: Record<string, any> = {
    updated_at: new Date().toISOString(),
  };

  if (patch.questionNumber !== undefined) updateObj.question_number = patch.questionNumber;
  if (patch.subQuestion !== undefined) updateObj.sub_question = patch.subQuestion;
  if (patch.questionText !== undefined) updateObj.question_text = patch.questionText;
  if (patch.marks !== undefined) updateObj.marks = patch.marks;
  if (patch.topic !== undefined) updateObj.topic = patch.topic;
  if (patch.tags !== undefined) updateObj.tags = patch.tags;
  if (patch.ocrVerified !== undefined) updateObj.ocr_verified = patch.ocrVerified;

  const { error } = await supabase
    .from("paper_questions")
    .update(updateObj)
    .eq("id", questionId);

  if (error) {
    throw new Error(error.message || "Failed to update question text.");
  }
}

/**
 * Admin action: Update image raw OCR text
 */
export async function updateImageOcrText(
  imageId: string,
  ocrText: string
): Promise<void> {
  const { error } = await supabase
    .from("paper_images")
    .update({
      ocr_text: ocrText,
      ocr_status: "verified",
    })
    .eq("id", imageId);

  if (error) {
    throw new Error(error.message || "Failed to update OCR text.");
  }
}
