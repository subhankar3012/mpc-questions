-- ============================================================================
-- MPC Questions: Additive Syllabus PDF Text Extraction Queue Schema
-- Target: public.syllabi ONLY (Supabase PostgreSQL)
--
-- SAFETY GUARANTEES:
-- 1. ADDITIVE ONLY: Zero DROP TABLE, zero DROP CONSTRAINT, zero data deletion.
-- 2. PRIVACY SAFE: public.public_syllabi view continues to exclude uploaded_by_email.
-- 3. CLEAR STATUSES: extract_status tracks 'pending' | 'ongoing' | 'done' | 'failed'
--    with extract_remark, extract_error, extract_attempts, extract_pages,
--    extract_chars, and extract_updated_at.
-- ============================================================================

ALTER TABLE public.syllabi
  ADD COLUMN IF NOT EXISTS extracted_html TEXT,
  ADD COLUMN IF NOT EXISTS extract_status TEXT NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS extract_attempts INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS extract_pages INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS extract_chars INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS extract_remark TEXT,
  ADD COLUMN IF NOT EXISTS extract_error TEXT,
  ADD COLUMN IF NOT EXISTS extract_updated_at TIMESTAMPTZ;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'syllabi_extract_status_check'
      AND conrelid = 'public.syllabi'::regclass
  ) THEN
    ALTER TABLE public.syllabi
      ADD CONSTRAINT syllabi_extract_status_check
      CHECK (extract_status IN ('pending', 'ongoing', 'done', 'failed'));
  END IF;
END $$;

UPDATE public.syllabi
SET extract_remark = 'Pending: queued for Python text extraction'
WHERE extract_status = 'pending'
  AND (extract_remark IS NULL OR btrim(extract_remark) = '');

CREATE INDEX IF NOT EXISTS idx_syllabi_extract_queue
  ON public.syllabi (extract_status, created_at ASC)
  WHERE status = 'approved'
    AND is_active = true
    AND extract_status IN ('pending', 'ongoing');

-- Expose extracted_html & extract_status safely on public view (NEVER uploaded_by_email)
CREATE OR REPLACE VIEW public.public_syllabi AS
SELECT
  id,
  department_id,
  semester,
  regulation_year,
  academic_session,
  title,
  slug,
  file_url,
  storage_key,
  file_size,
  page_count,
  description,
  uploaded_by_name,
  status,
  is_active,
  created_at,
  updated_at,
  extracted_html,
  extract_status
FROM public.syllabi
WHERE status = 'approved'::text
  AND is_active = true;

-- Admin monitoring summary view (reusing OCR monitor architecture)
CREATE OR REPLACE VIEW public.v_syllabus_extract_summary AS
SELECT
  extract_status,
  COUNT(*)::bigint AS total_syllabi,
  COALESCE(SUM(extract_pages), 0)::bigint AS total_pages,
  COALESCE(SUM(extract_chars), 0)::bigint AS total_chars,
  COUNT(*) FILTER (WHERE extract_error IS NOT NULL AND btrim(extract_error) <> '')::bigint AS with_errors,
  MAX(extract_updated_at) AS last_updated_at
FROM public.syllabi
WHERE status = 'approved'
  AND is_active = true
GROUP BY extract_status;
