-- ====================================================================
-- MPC Questions: Structured Questions, OCR Text & Architecture Sync
-- Enables crawlability, structured search, OCR verification, and repeat question linking
-- ====================================================================

-- 1. Structured Questions Table
CREATE TABLE IF NOT EXISTS public.paper_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  paper_id UUID NOT NULL REFERENCES public.question_papers(id) ON DELETE CASCADE,
  question_number TEXT NOT NULL,
  sub_question TEXT,
  question_text TEXT NOT NULL,
  marks INT,
  page_number INT DEFAULT 1,
  topic TEXT,
  tags TEXT[] DEFAULT '{}',
  ocr_verified BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_paper_questions_paper_id ON public.paper_questions(paper_id);
CREATE INDEX IF NOT EXISTS idx_paper_questions_topic ON public.paper_questions(topic);
CREATE INDEX IF NOT EXISTS idx_paper_questions_qnum ON public.paper_questions(question_number);

ALTER TABLE public.paper_questions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view approved paper questions" ON public.paper_questions;
CREATE POLICY "Public can view approved paper questions"
  ON public.paper_questions FOR SELECT TO public
  USING (
    EXISTS (
      SELECT 1 FROM public.question_papers qp
      WHERE qp.id = paper_questions.paper_id AND qp.status = 'approved'
    )
  );

DROP POLICY IF EXISTS "Admin manage paper questions" ON public.paper_questions;
CREATE POLICY "Admin manage paper questions"
  ON public.paper_questions FOR ALL TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

-- 2. OCR Text Metadata Columns on paper_images
ALTER TABLE public.paper_images
  ADD COLUMN IF NOT EXISTS ocr_text TEXT,
  ADD COLUMN IF NOT EXISTS ocr_status TEXT DEFAULT 'completed',
  ADD COLUMN IF NOT EXISTS ocr_engine TEXT DEFAULT 'tesseract',
  ADD COLUMN IF NOT EXISTS ocr_confidence NUMERIC DEFAULT 95.0;
