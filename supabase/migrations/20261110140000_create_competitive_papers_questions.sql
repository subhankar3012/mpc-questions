-- ====================================================================
-- MPC Questions: Competitive Module Migration 3/6
-- File: 20261110140000_create_competitive_papers_questions.sql
-- Description: Papers, R2 storage keys, topics, questions, options & bookmarks
-- Architecture: Admin-Only Content Management. Zero contributor upload bloat.
-- Safety: Strictly additive. Zero impact on existing college tables.
-- ====================================================================

-- 1. Competitive Question Papers (Managed exclusively by Administrator)
CREATE TABLE IF NOT EXISTS public.competitive_papers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    exam_id UUID NOT NULL REFERENCES public.competitive_exam_clusters(id) ON DELETE RESTRICT,
    sub_category_id UUID REFERENCES public.competitive_sub_categories(id) ON DELETE SET NULL,
    exam_slug VARCHAR(100) NOT NULL,
    category VARCHAR(100) NOT NULL,
    slug VARCHAR(150) UNIQUE NOT NULL,
    title VARCHAR(255) NOT NULL,
    year INT NOT NULL,
    exam_date DATE,
    shift VARCHAR(100),
    subject VARCHAR(150) NOT NULL,
    subject_code VARCHAR(50),
    stage VARCHAR(100) DEFAULT 'Prelims / Written CBT',
    language VARCHAR(20) DEFAULT 'en' CHECK (language IN ('en', 'or', 'hi', 'bilingual')),
    advertisement_no VARCHAR(100),
    
    -- Cloudflare R2 Storage Keys (Only object keys, not temporary signed URLs)
    practice_pdf_r2_key TEXT, -- e.g. 'competitive/practice-papers/osssc/2021/osssc-ri-2021-practice.pdf'
    solved_pdf_r2_key TEXT,   -- e.g. 'competitive/solved-papers/osssc/2021/osssc-ri-2021-solved.pdf'
    answer_key_r2_key TEXT,   -- e.g. 'competitive/answer-keys/osssc/2021/osssc-ri-2021-key.pdf'
    
    -- File sizes in bytes and formatted strings
    practice_pdf_size_bytes BIGINT,
    solved_pdf_size_bytes BIGINT,
    answer_key_size_bytes BIGINT,
    practice_pdf_size_formatted VARCHAR(50), -- e.g. '3.4 MB'
    solved_pdf_size_formatted VARCHAR(50),   -- e.g. '3.9 MB'
    answer_key_size_formatted VARCHAR(50),   -- e.g. '850 KB'
    
    -- Verification & Publication Status
    is_key_verified BOOLEAN NOT NULL DEFAULT true,
    key_verification_note TEXT,
    verification_status VARCHAR(50) NOT NULL DEFAULT 'verified' CHECK (verification_status IN ('unverified', 'under_review', 'verified', 'disputed')),
    publication_status VARCHAR(50) NOT NULL DEFAULT 'published' CHECK (publication_status IN ('draft', 'published', 'archived')),
    
    -- Exam DNA specifications
    total_questions INT NOT NULL DEFAULT 100,
    max_marks INT NOT NULL DEFAULT 100,
    negative_marking VARCHAR(100) NOT NULL,
    cut_off_score_or_rank VARCHAR(100),
    duration VARCHAR(100) NOT NULL,
    duration_minutes INT DEFAULT 120,
    
    source_type VARCHAR(50) DEFAULT 'official' CHECK (source_type IN ('official', 'admin_verified', 'scanned_booklet')),
    source_url TEXT,
    created_by_admin UUID REFERENCES auth.users(id) ON DELETE SET NULL,
    
    view_count INT DEFAULT 0,
    download_count INT DEFAULT 0,
    sort_order INT NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_comp_papers_exam_slug ON public.competitive_papers(exam_slug);
CREATE INDEX IF NOT EXISTS idx_comp_papers_year ON public.competitive_papers(year);
CREATE INDEX IF NOT EXISTS idx_comp_papers_category ON public.competitive_papers(category);
CREATE INDEX IF NOT EXISTS idx_comp_papers_pub_status ON public.competitive_papers(publication_status, is_active);
CREATE INDEX IF NOT EXISTS idx_comp_papers_sub_category ON public.competitive_papers(sub_category_id);

DROP TRIGGER IF EXISTS trg_comp_papers_updated_at ON public.competitive_papers;
CREATE TRIGGER trg_comp_papers_updated_at
    BEFORE UPDATE ON public.competitive_papers
    FOR EACH ROW
    EXECUTE FUNCTION public.set_competitive_updated_at();

-- 2. Paper Syllabus Topics & Weightage Matrix
CREATE TABLE IF NOT EXISTS public.competitive_paper_topics (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    paper_id UUID NOT NULL REFERENCES public.competitive_papers(id) ON DELETE CASCADE,
    subject VARCHAR(150) NOT NULL,
    question_count INT NOT NULL DEFAULT 0,
    marks INT NOT NULL DEFAULT 0,
    weightage_percentage VARCHAR(20) NOT NULL,
    topics_covered TEXT[] NOT NULL DEFAULT '{}',
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_comp_topics_paper_id ON public.competitive_paper_topics(paper_id);

-- 3. Shift Audit & Objection Logs
CREATE TABLE IF NOT EXISTS public.competitive_shift_audits (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    paper_id UUID UNIQUE NOT NULL REFERENCES public.competitive_papers(id) ON DELETE CASCADE,
    difficulty_level VARCHAR(50) NOT NULL DEFAULT 'Moderate' CHECK (difficulty_level IN ('Easy', 'Easy-Moderate', 'Moderate', 'Moderate-Hard', 'Hard')),
    total_objections_received INT DEFAULT 0,
    dropped_questions_count INT DEFAULT 0,
    dropped_questions_details JSONB DEFAULT '[]'::jsonb,
    audit_summary TEXT,
    source_url TEXT,
    verification_status VARCHAR(50) NOT NULL DEFAULT 'verified',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Extracted Questions (Bilingual Odia/English Unicode)
CREATE TABLE IF NOT EXISTS public.competitive_questions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    paper_id UUID NOT NULL REFERENCES public.competitive_papers(id) ON DELETE CASCADE,
    question_number INT NOT NULL,
    subject VARCHAR(150) NOT NULL,
    topic VARCHAR(150),
    language VARCHAR(10) NOT NULL DEFAULT 'en' CHECK (language IN ('en', 'or', 'hi')),
    question_text TEXT NOT NULL,
    diagram_r2_key TEXT, -- e.g. 'competitive/question-diagrams/{paper_id}/{question_id}.svg'
    correct_option VARCHAR(50), -- Flexible key (A-E, True/False, or NULL if answer key unreleased/unavailable)
    official_explanation TEXT,
    is_grace_or_revised BOOLEAN NOT NULL DEFAULT false,
    grace_note TEXT,
    source_page_number INT,
    answer_verification_status VARCHAR(50) NOT NULL DEFAULT 'verified' CHECK (answer_verification_status IN ('unavailable', 'unverified', 'pending_verification', 'verified', 'disputed', 'not_applicable')),
    sort_order INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_comp_paper_question_no UNIQUE (paper_id, question_number)
);

CREATE INDEX IF NOT EXISTS idx_comp_questions_paper_id ON public.competitive_questions(paper_id);
CREATE INDEX IF NOT EXISTS idx_comp_questions_subject ON public.competitive_questions(subject);

DROP TRIGGER IF EXISTS trg_comp_questions_updated_at ON public.competitive_questions;
CREATE TRIGGER trg_comp_questions_updated_at
    BEFORE UPDATE ON public.competitive_questions
    FOR EACH ROW
    EXECUTE FUNCTION public.set_competitive_updated_at();

-- 5. Question Options (A-D, A-E, True/False, Numerical)
CREATE TABLE IF NOT EXISTS public.competitive_question_options (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    question_id UUID NOT NULL REFERENCES public.competitive_questions(id) ON DELETE CASCADE,
    option_key VARCHAR(10) NOT NULL, -- Supports A-E, True/False, 1-5
    option_text TEXT NOT NULL,
    language VARCHAR(10) DEFAULT 'en',
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_comp_question_option UNIQUE (question_id, option_key)
);

CREATE INDEX IF NOT EXISTS idx_comp_options_question_id ON public.competitive_question_options(question_id);

-- 6. User Saved Papers / Bookmarks
CREATE TABLE IF NOT EXISTS public.competitive_user_bookmarks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
    paper_id UUID NOT NULL REFERENCES public.competitive_papers(id) ON DELETE CASCADE,
    saved_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_comp_user_bookmark UNIQUE (user_id, paper_id)
);

CREATE INDEX IF NOT EXISTS idx_comp_bookmarks_user ON public.competitive_user_bookmarks(user_id);
