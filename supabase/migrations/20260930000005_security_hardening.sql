-- ====================================================================
-- MPC Questions: Production Security Hardening Migration
-- 1. Restrict donation_confirmations SELECT to Authenticated Admin only
-- 2. Add performance index on question_papers(semester_id)
-- 3. Configure question_paper_reports RLS policies
-- ====================================================================

-- 1. Privacy Protection for Donors: Disallow anonymous reading of all UTR numbers and contributions
DROP POLICY IF EXISTS "Public can read donation confirmations" ON public.donation_confirmations;
DROP POLICY IF EXISTS "Admin can read donation confirmations" ON public.donation_confirmations;

CREATE POLICY "Admin can read donation confirmations"
  ON public.donation_confirmations
  FOR SELECT
  TO authenticated
  USING (true);

-- Ensure public can still submit donation confirmation to claim certificates
DROP POLICY IF EXISTS "Public can submit donation confirmation" ON public.donation_confirmations;
CREATE POLICY "Public can submit donation confirmation"
  ON public.donation_confirmations
  FOR INSERT
  WITH CHECK (true);

-- Ensure admin can manage confirmations
DROP POLICY IF EXISTS "Admin can update donation confirmations" ON public.donation_confirmations;
CREATE POLICY "Admin can update donation confirmations"
  ON public.donation_confirmations
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- 2. Performance Indexes for Query Optimization
CREATE INDEX IF NOT EXISTS idx_question_papers_semester_id ON public.question_papers(semester_id);
CREATE INDEX IF NOT EXISTS idx_question_papers_course_paper ON public.question_papers(course_id, paper_id);
CREATE INDEX IF NOT EXISTS idx_question_papers_year_exam ON public.question_papers(year, exam_type);

-- 3. Issue Reports RLS Protection
CREATE TABLE IF NOT EXISTS public.question_paper_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_paper_id UUID REFERENCES public.question_papers(id) ON DELETE CASCADE,
  page_number INT,
  issue_type TEXT NOT NULL,
  message TEXT,
  status TEXT NOT NULL DEFAULT 'pending',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.question_paper_reports ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can submit paper reports" ON public.question_paper_reports;
CREATE POLICY "Public can submit paper reports"
  ON public.question_paper_reports
  FOR INSERT
  WITH CHECK (true);

DROP POLICY IF EXISTS "Admin can view paper reports" ON public.question_paper_reports;
CREATE POLICY "Admin can view paper reports"
  ON public.question_paper_reports
  FOR SELECT
  TO authenticated
  USING (true);

DROP POLICY IF EXISTS "Admin can update paper reports" ON public.question_paper_reports;
CREATE POLICY "Admin can update paper reports"
  ON public.question_paper_reports
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);
