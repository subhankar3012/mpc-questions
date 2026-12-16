-- ====================================================================
-- MPC Questions: Competitive Module Migration 6/6
-- File: 20261110170000_create_competitive_functions.sql
-- Description: Server-side search, atomic counters, and moderation workflows
-- Safety: Fixed search_path to prevent escalation.
-- ====================================================================

-- 1. Atomic paper view counter increment
CREATE OR REPLACE FUNCTION public.increment_competitive_paper_views(target_paper_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    UPDATE public.competitive_papers
    SET view_count = view_count + 1
    WHERE id = target_paper_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.increment_competitive_paper_views(UUID) TO anon, authenticated;

-- 2. Atomic paper download counter increment
CREATE OR REPLACE FUNCTION public.increment_competitive_paper_downloads(target_paper_id UUID)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
    UPDATE public.competitive_papers
    SET download_count = download_count + 1
    WHERE id = target_paper_id;
END;
$$;

GRANT EXECUTE ON FUNCTION public.increment_competitive_paper_downloads(UUID) TO anon, authenticated;

-- 3. High-performance Search Function
CREATE OR REPLACE FUNCTION public.search_competitive_papers(
    search_query TEXT,
    filter_category TEXT DEFAULT 'all',
    filter_exam_slug TEXT DEFAULT 'all',
    filter_year INT DEFAULT NULL,
    filter_key_only BOOLEAN DEFAULT false,
    page_limit INT DEFAULT 20,
    page_offset INT DEFAULT 0
)
RETURNS TABLE (
    id UUID,
    exam_id UUID,
    exam_slug VARCHAR,
    category VARCHAR,
    slug VARCHAR,
    title VARCHAR,
    year INT,
    exam_date DATE,
    shift VARCHAR,
    subject VARCHAR,
    stage VARCHAR,
    practice_pdf_r2_key TEXT,
    solved_pdf_r2_key TEXT,
    answer_key_r2_key TEXT,
    practice_pdf_size_formatted VARCHAR,
    solved_pdf_size_formatted VARCHAR,
    answer_key_size_formatted VARCHAR,
    is_key_verified BOOLEAN,
    total_questions INT,
    max_marks INT,
    rank REAL
)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
    clean_q TEXT := trim(search_query);
    parsed_tsquery tsquery;
BEGIN
    IF clean_q <> '' THEN
        parsed_tsquery := plainto_tsquery('english', clean_q);
    END IF;

    RETURN QUERY
    SELECT
        p.id,
        p.exam_id,
        p.exam_slug,
        p.category,
        p.slug,
        p.title,
        p.year,
        p.exam_date,
        p.shift,
        p.subject,
        p.stage,
        p.practice_pdf_r2_key,
        p.solved_pdf_r2_key,
        p.answer_key_r2_key,
        p.practice_pdf_size_formatted,
        p.solved_pdf_size_formatted,
        p.answer_key_size_formatted,
        p.is_key_verified,
        p.total_questions,
        p.max_marks,
        CASE
            WHEN parsed_tsquery IS NOT NULL THEN ts_rank(p.search_vector, parsed_tsquery)
            ELSE 0.0::REAL
        END AS rank
    FROM public.competitive_papers p
    WHERE p.is_active = true
      AND p.publication_status = 'published'
      AND (filter_category = 'all' OR p.category = filter_category)
      AND (filter_exam_slug = 'all' OR p.exam_slug = filter_exam_slug)
      AND (filter_year IS NULL OR p.year = filter_year)
      AND (filter_key_only IS FALSE OR p.is_key_verified = true)
      AND (
          parsed_tsquery IS NULL
          OR p.search_vector @@ parsed_tsquery
          OR p.title ILIKE '%' || clean_q || '%'
          OR p.subject ILIKE '%' || clean_q || '%'
      )
    ORDER BY
        CASE WHEN parsed_tsquery IS NOT NULL THEN ts_rank(p.search_vector, parsed_tsquery) END DESC NULLS LAST,
        p.year DESC,
        p.exam_date DESC NULLS LAST
    LIMIT page_limit
    OFFSET page_offset;
END;
$$;

GRANT EXECUTE ON FUNCTION public.search_competitive_papers(TEXT, TEXT, TEXT, INT, BOOLEAN, INT, INT) TO anon, authenticated;
