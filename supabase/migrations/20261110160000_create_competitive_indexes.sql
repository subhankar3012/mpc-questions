-- ====================================================================
-- MPC Questions: Competitive Module Migration 5/6
-- File: 20261110160000_create_competitive_indexes.sql
-- Description: Performance tuning, composite indexes, and full-text search
-- Safety: Additive indexes only on competitive_ tables. Zero locks on college tables.
-- ====================================================================

-- 1. Competitive Papers Filter & Sorting Composite Indexes
CREATE INDEX IF NOT EXISTS idx_comp_papers_landing_feed
    ON public.competitive_papers(is_active, publication_status, exam_date DESC, year DESC);

CREATE INDEX IF NOT EXISTS idx_comp_papers_exam_year
    ON public.competitive_papers(exam_slug, year DESC, exam_date DESC);

CREATE INDEX IF NOT EXISTS idx_comp_papers_category_year
    ON public.competitive_papers(category, year DESC);

CREATE INDEX IF NOT EXISTS idx_comp_papers_subcat_filter
    ON public.competitive_papers(sub_category_id, year DESC)
    WHERE sub_category_id IS NOT NULL;

-- 2. Full-Text Search (FTS) Index on Papers
-- Enable pg_trgm safely for fast fuzzy autocomplete matching
CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA public;

-- Generated TSVECTOR column for high-speed server-side full-text search
ALTER TABLE public.competitive_papers
    ADD COLUMN IF NOT EXISTS search_vector tsvector
    GENERATED ALWAYS AS (
        to_tsvector('english',
            coalesce(title, '') || ' ' ||
            coalesce(subject, '') || ' ' ||
            coalesce(exam_slug, '') || ' ' ||
            coalesce(shift, '') || ' ' ||
            coalesce(subject_code, '') || ' ' ||
            coalesce(advertisement_no, '')
        )
    ) STORED;

CREATE INDEX IF NOT EXISTS idx_comp_papers_search_vector
    ON public.competitive_papers USING GIN(search_vector);

CREATE INDEX IF NOT EXISTS idx_comp_papers_title_trgm
    ON public.competitive_papers USING GIN(title gin_trgm_ops);

-- 3. Full-Text Search Index on Questions
ALTER TABLE public.competitive_questions
    ADD COLUMN IF NOT EXISTS search_vector tsvector
    GENERATED ALWAYS AS (
        to_tsvector('english',
            coalesce(question_text, '') || ' ' ||
            coalesce(subject, '') || ' ' ||
            coalesce(topic, '') || ' ' ||
            coalesce(official_explanation, '')
        )
    ) STORED;

CREATE INDEX IF NOT EXISTS idx_comp_questions_search_vector
    ON public.competitive_questions USING GIN(search_vector);
