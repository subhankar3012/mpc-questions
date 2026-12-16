-- ====================================================================
-- MPC Questions: Competitive Module Migration 7/9 (CBT Engine)
-- File: 20261110180000_create_competitive_cbt_tables.sql
-- Description: Core tables for Computer Based Testing (CBT) engine
-- Architecture: Strictly Admin-managed configs + Candidate attempts & responses
-- Safety: Additive tables only (prefixed competitive_). Zero touch on college tables.
-- ====================================================================

-- 1. Test Configurations Table (Controls whether a paper can be attempted as a CBT)
CREATE TABLE IF NOT EXISTS public.competitive_test_configs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    paper_id UUID NOT NULL UNIQUE REFERENCES public.competitive_papers(id) ON DELETE CASCADE,
    is_enabled BOOLEAN NOT NULL DEFAULT true,
    test_mode VARCHAR(50) NOT NULL DEFAULT 'timed_cbt' CHECK (test_mode IN ('timed_cbt', 'untimed_practice', 'sectional')),
    duration_minutes INT NOT NULL DEFAULT 120 CHECK (duration_minutes > 0),
    total_questions INT NOT NULL CHECK (total_questions > 0),
    total_marks NUMERIC(6, 2) NOT NULL CHECK (total_marks > 0),
    marks_per_question NUMERIC(5, 2) NOT NULL DEFAULT 1.00 CHECK (marks_per_question > 0),
    negative_marks_per_question NUMERIC(5, 2) NOT NULL DEFAULT 0.25 CHECK (negative_marks_per_question >= 0),
    allow_question_navigation BOOLEAN NOT NULL DEFAULT true,
    allow_mark_for_review BOOLEAN NOT NULL DEFAULT true,
    shuffle_questions BOOLEAN NOT NULL DEFAULT false,
    shuffle_options BOOLEAN NOT NULL DEFAULT false,
    max_attempts_per_user INT DEFAULT NULL, -- NULL = unlimited attempts
    instructions TEXT[] NOT NULL DEFAULT '{
        "Each question carries positive marks as indicated.",
        "Negative marking applies for each incorrect attempt.",
        "Unanswered questions do not attract any negative marking penalty.",
        "You can mark questions for review and revisit them before final submission.",
        "The test will automatically submit when the allotted duration timer expires."
    }',
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_comp_test_configs_paper_id ON public.competitive_test_configs(paper_id);
CREATE INDEX IF NOT EXISTS idx_comp_test_configs_active ON public.competitive_test_configs(is_enabled, is_active);

-- Auto-update trigger for test configs
DROP TRIGGER IF EXISTS trg_comp_test_configs_updated_at ON public.competitive_test_configs;
CREATE TRIGGER trg_comp_test_configs_updated_at
    BEFORE UPDATE ON public.competitive_test_configs
    FOR EACH ROW
    EXECUTE FUNCTION public.set_competitive_updated_at();

-- 2. Test Attempts Table (Stores candidate test sessions)
CREATE TABLE IF NOT EXISTS public.competitive_test_attempts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    test_config_id UUID NOT NULL REFERENCES public.competitive_test_configs(id) ON DELETE CASCADE,
    paper_id UUID NOT NULL REFERENCES public.competitive_papers(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    attempt_number INT NOT NULL DEFAULT 1 CHECK (attempt_number > 0),
    status VARCHAR(50) NOT NULL DEFAULT 'in_progress' CHECK (status IN ('in_progress', 'submitted', 'expired', 'abandoned')),
    started_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    expires_at TIMESTAMPTZ NOT NULL,
    submitted_at TIMESTAMPTZ,
    total_questions INT NOT NULL DEFAULT 0,
    attempted_questions INT NOT NULL DEFAULT 0,
    correct_answers INT NOT NULL DEFAULT 0,
    incorrect_answers INT NOT NULL DEFAULT 0,
    unanswered_questions INT NOT NULL DEFAULT 0,
    score NUMERIC(6, 2) DEFAULT NULL,
    maximum_score NUMERIC(6, 2) NOT NULL DEFAULT 0,
    time_taken_seconds INT DEFAULT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_comp_attempts_user_paper ON public.competitive_test_attempts(user_id, paper_id, status);
CREATE INDEX IF NOT EXISTS idx_comp_attempts_status_expires ON public.competitive_test_attempts(status, expires_at);
CREATE INDEX IF NOT EXISTS idx_comp_attempts_config_id ON public.competitive_test_attempts(test_config_id);

-- Auto-update trigger for test attempts
DROP TRIGGER IF EXISTS trg_comp_attempts_updated_at ON public.competitive_test_attempts;
CREATE TRIGGER trg_comp_attempts_updated_at
    BEFORE UPDATE ON public.competitive_test_attempts
    FOR EACH ROW
    EXECUTE FUNCTION public.set_competitive_updated_at();

-- 3. Test Responses Table (Stores candidate answers with server-side scoring)
CREATE TABLE IF NOT EXISTS public.competitive_test_responses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    attempt_id UUID NOT NULL REFERENCES public.competitive_test_attempts(id) ON DELETE CASCADE,
    question_id UUID NOT NULL REFERENCES public.competitive_questions(id) ON DELETE CASCADE,
    selected_option_key VARCHAR(10), -- NULL if unattempted/skipped
    is_marked_for_review BOOLEAN NOT NULL DEFAULT false,
    answered_at TIMESTAMPTZ DEFAULT now(),
    is_correct BOOLEAN DEFAULT NULL, -- Computed strictly server-side upon submission
    marks_awarded NUMERIC(5, 2) DEFAULT 0, -- Computed strictly server-side
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_comp_attempt_question UNIQUE (attempt_id, question_id)
);

CREATE INDEX IF NOT EXISTS idx_comp_responses_attempt_id ON public.competitive_test_responses(attempt_id);
CREATE INDEX IF NOT EXISTS idx_comp_responses_question_id ON public.competitive_test_responses(question_id);
