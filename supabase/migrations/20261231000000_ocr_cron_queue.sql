-- ============================================================================
-- MPC Questions: Non-Destructive Row-by-Row Background OCR Queue Schema
-- Target: public.question_papers (Supabase PostgreSQL)
--
-- Implements OCR_PRODUCTION_SPEC.md adapted cleanly for Supabase PostgreSQL +
-- Cloudflare R2 (NOT Cloudflare D1).
--
-- SAFETY GUARANTEES:
-- 1. ZERO DATA LOSS: Never drops, deletes, or overwrites question metadata,
--    file URLs, slugs, or existing OCR text/HTML.
-- 2. BACKWARD COMPATIBLE: Leaves existing `ocr_status` CHECK constraint
--    ('pending', 'auto_extracted', 'admin_verified') 100% untouched.
-- 3. CLEAR ADMIN/DB STATUSES: `ocr_job_status` tracks:
--      'pending' | 'ongoing' | 'done' | 'failed'
--    with human-readable `ocr_remark`, exact `ocr_error`, `ocr_attempts`,
--    `next_retry_at`, `ocr_model_used`, `ocr_tokens_total`, `ocr_updated_at`.
-- 4. NON-DESTRUCTIVE BACKFILL: Papers that already have OCR (>40 chars text,
--    extracted HTML, or admin_verified) are marked 'done' so the Cron Worker
--    ONLY processes missing-OCR rows.
-- ============================================================================

BEGIN;

-- 1. Add durable OCR queue, retry, telemetry & admin-remark columns (idempotent)
ALTER TABLE public.question_papers
  ADD COLUMN IF NOT EXISTS ocr_html TEXT,
  ADD COLUMN IF NOT EXISTS ocr_job_status TEXT NOT NULL DEFAULT 'pending',
  ADD COLUMN IF NOT EXISTS ocr_attempts INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS ocr_error TEXT,
  ADD COLUMN IF NOT EXISTS ocr_remark TEXT,
  ADD COLUMN IF NOT EXISTS ocr_model_used TEXT,
  ADD COLUMN IF NOT EXISTS ocr_tokens_total INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS next_retry_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS ocr_updated_at TIMESTAMPTZ;

-- 2. Ensure CHECK constraint allows exact 4 statuses: pending, ongoing, done, failed
DO $$
BEGIN
  IF EXISTS (
    SELECT 1
    FROM pg_constraint
    WHERE conname = 'question_papers_ocr_job_status_check'
      AND conrelid = 'public.question_papers'::regclass
  ) THEN
    ALTER TABLE public.question_papers
      DROP CONSTRAINT question_papers_ocr_job_status_check;
  END IF;

  ALTER TABLE public.question_papers
    ADD CONSTRAINT question_papers_ocr_job_status_check
    CHECK (ocr_job_status IN ('pending', 'ongoing', 'done', 'failed'));
END $$;

-- 3. Non-destructive backfill: copy existing extracted_questions_html into ocr_html if empty
UPDATE public.question_papers
SET ocr_html = extracted_questions_html
WHERE (ocr_html IS NULL OR btrim(ocr_html) = '')
  AND extracted_questions_html IS NOT NULL
  AND btrim(extracted_questions_html) <> '';

-- 4. Mark papers that already have complete OCR as 'done' with clear admin remark
UPDATE public.question_papers
SET ocr_job_status = 'done',
    ocr_remark = COALESCE(
      NULLIF(btrim(ocr_remark), ''),
      CASE
        WHEN ocr_status = 'admin_verified' THEN 'Done: already admin-verified OCR'
        ELSE 'Done: existing OCR text/HTML preserved'
      END
    ),
    next_retry_at = NULL,
    ocr_updated_at = COALESCE(ocr_updated_at, now())
WHERE ocr_job_status = 'pending'
  AND (
    (ocr_html IS NOT NULL AND btrim(ocr_html) <> '')
    OR (ocr_text IS NOT NULL AND length(btrim(ocr_text)) > 40)
    OR ocr_status = 'admin_verified'
  );

-- 5. Give genuinely pending rows an initial clear remark if empty
UPDATE public.question_papers
SET ocr_remark = 'Pending: queued for background OCR'
WHERE ocr_job_status = 'pending'
  AND (ocr_remark IS NULL OR btrim(ocr_remark) = '');

-- 6. Fast partial index for Cron polling (pending due rows + stale ongoing recovery)
DROP INDEX IF EXISTS public.idx_question_papers_ocr_queue;
CREATE INDEX idx_question_papers_ocr_queue
  ON public.question_papers (ocr_job_status, next_retry_at, created_at ASC)
  WHERE status = 'approved'
    AND ocr_job_status IN ('pending', 'ongoing');

-- 7. Handy admin overview view (counts by status + recent errors/remarks)
CREATE OR REPLACE VIEW public.v_ocr_queue_summary AS
SELECT
  ocr_job_status,
  COUNT(*)::bigint AS total_papers,
  COUNT(*) FILTER (WHERE ocr_error IS NOT NULL AND btrim(ocr_error) <> '')::bigint AS with_errors,
  MAX(ocr_updated_at) AS last_updated_at
FROM public.question_papers
WHERE status = 'approved'
GROUP BY ocr_job_status;

COMMIT;
