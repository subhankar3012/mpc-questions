-- ====================================================================
-- MPC Questions: Competitive Module Migration Phase 1 Corrections
-- File: 20261110140100_phase1_corrections.sql
-- Description: Idempotent patch for Phase 1 database corrections
-- Safety: Additive / non-destructive. Zero impact on college tables.
-- ====================================================================

DO $$
BEGIN
    -- 1. Remove redundant hardcoded category CHECK constraint on competitive_exam_clusters
    ALTER TABLE public.competitive_exam_clusters 
        DROP CONSTRAINT IF EXISTS competitive_exam_clusters_category_check;

    -- 2. Remove redundant hardcoded category CHECK constraint on competitive_papers
    ALTER TABLE public.competitive_papers 
        DROP CONSTRAINT IF EXISTS competitive_papers_category_check;

    -- 3. Add answer key file size columns to competitive_papers
    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
          AND table_name = 'competitive_papers' 
          AND column_name = 'answer_key_size_bytes'
    ) THEN
        ALTER TABLE public.competitive_papers ADD COLUMN answer_key_size_bytes BIGINT;
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM information_schema.columns 
        WHERE table_schema = 'public' 
          AND table_name = 'competitive_papers' 
          AND column_name = 'answer_key_size_formatted'
    ) THEN
        ALTER TABLE public.competitive_papers ADD COLUMN answer_key_size_formatted VARCHAR(50);
    END IF;

    -- 4. Extend correct_option and verification status on competitive_questions
    ALTER TABLE public.competitive_questions 
        DROP CONSTRAINT IF EXISTS competitive_questions_correct_option_check;

    ALTER TABLE public.competitive_questions 
        ALTER COLUMN correct_option TYPE VARCHAR(50);

    ALTER TABLE public.competitive_questions 
        DROP CONSTRAINT IF EXISTS competitive_questions_answer_verification_status_check;

    ALTER TABLE public.competitive_questions 
        ADD CONSTRAINT competitive_questions_answer_verification_status_check 
        CHECK (answer_verification_status IN (
            'unavailable', 
            'unverified', 
            'pending_verification', 
            'verified', 
            'disputed', 
            'not_applicable'
        ));

    -- 5. Extend option_key on competitive_question_options beyond A-D (supporting A-E, True/False, 1-5)
    ALTER TABLE public.competitive_question_options 
        DROP CONSTRAINT IF EXISTS competitive_question_options_option_key_check;

    ALTER TABLE public.competitive_question_options 
        ALTER COLUMN option_key TYPE VARCHAR(10);

END $$;
