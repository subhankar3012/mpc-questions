-- Hybrid Two-Layer Search Engine: Layer 2 PostgreSQL Fuzzy Trigram + Weighted tsvector + Academic Shortcut Expansion

CREATE EXTENSION IF NOT EXISTS pg_trgm WITH SCHEMA extensions;

-- 1. GIN Trigram indexes for fast typo-tolerant subject, paper_code & title matching
CREATE INDEX IF NOT EXISTS idx_question_papers_subject_trgm
  ON public.question_papers USING gin (subject_name extensions.gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_question_papers_code_trgm
  ON public.question_papers USING gin (paper_code extensions.gin_trgm_ops);

CREATE INDEX IF NOT EXISTS idx_question_papers_title_trgm
  ON public.question_papers USING gin (title extensions.gin_trgm_ops);

-- 2. Normalize paper codes / alphanumeric keys ("ca103" <-> "CA-103")
CREATE OR REPLACE FUNCTION public.normalize_code_key(raw_text TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT regexp_replace(lower(coalesce(raw_text, '')), '[^a-z0-9]+', '', 'g');
$$;

-- 3. Expand common Indian college / MPC subject shortcuts & acronyms
CREATE OR REPLACE FUNCTION public.expand_academic_query(raw_query TEXT)
RETURNS TEXT
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_tokens TEXT[];
  v_out TEXT[] := ARRAY[]::TEXT[];
  v_tok TEXT;
  v_clean TEXT := lower(trim(regexp_replace(coalesce(raw_query, ''), '^#', '')));
BEGIN
  IF v_clean = '' THEN
    RETURN '';
  END IF;

  v_clean := regexp_replace(v_clean, '\s+', ' ', 'g');
  v_tokens := string_to_array(v_clean, ' ');

  FOREACH v_tok IN ARRAY v_tokens LOOP
    CASE v_tok
      WHEN 'dbms' THEN v_out := array_append(v_out, 'database management systems');
      WHEN 'os' THEN v_out := array_append(v_out, 'operating systems');
      WHEN 'cn' THEN v_out := array_append(v_out, 'computer networks');
      WHEN 'dsa' THEN v_out := array_append(v_out, 'data structures algorithms');
      WHEN 'oop' THEN v_out := array_append(v_out, 'object oriented programming');
      WHEN 'ai' THEN v_out := array_append(v_out, 'artificial intelligence');
      WHEN 'se' THEN v_out := array_append(v_out, 'software engineering');
      WHEN 'coa' THEN v_out := array_append(v_out, 'computer organization architecture');
      WHEN 'dwdm' THEN v_out := array_append(v_out, 'data warehousing data mining');
      WHEN 'evs' THEN v_out := array_append(v_out, 'environmental studies');
      WHEN 'comp' THEN v_out := array_append(v_out, 'computer');
      WHEN 'chem' THEN v_out := array_append(v_out, 'chemistry');
      WHEN 'phy' THEN v_out := array_append(v_out, 'physics');
      WHEN 'bot' THEN v_out := array_append(v_out, 'botany');
      WHEN 'zool' THEN v_out := array_append(v_out, 'zoology');
      WHEN 'geol' THEN v_out := array_append(v_out, 'geology');
      ELSE v_out := array_append(v_out, v_tok);
    END CASE;
  END LOOP;

  RETURN trim(array_to_string(v_out, ' '));
END;
$$;

-- 4. Upgrade rpc_search_question_posts with code normalization, synonym expansion, weighted tsvector & trigram fuzzy matching
CREATE OR REPLACE FUNCTION public.rpc_search_question_posts(
  search_query text DEFAULT NULL::text,
  dept_id uuid DEFAULT NULL::uuid,
  semester smallint DEFAULT NULL::smallint,
  exam_year smallint DEFAULT NULL::smallint,
  exam_type text DEFAULT NULL::text,
  page integer DEFAULT 1,
  page_size integer DEFAULT 20
)
RETURNS SETOF question_post_search_hit
LANGUAGE plpgsql
STABLE
SET search_path TO 'public', 'extensions'
AS $function$
DECLARE
  v_raw_q TEXT := lower(trim(regexp_replace(coalesce(search_query, ''), '^#', '')));
  v_expanded_q TEXT := public.expand_academic_query(v_raw_q);
  v_code_q TEXT := public.normalize_code_key(v_raw_q);
  v_clean_exam TEXT := lower(trim(coalesce(exam_type, '')));
  v_limit INT := LEAST(GREATEST(coalesce(page_size, 20), 1), 100);
  v_offset INT := (GREATEST(coalesce(page, 1), 1) - 1) * v_limit;
  v_tsq tsquery := NULL;
  v_exp_tsq tsquery := NULL;
BEGIN
  IF v_raw_q <> '' THEN
    BEGIN
      v_tsq := websearch_to_tsquery('english', v_raw_q);
    EXCEPTION WHEN OTHERS THEN
      v_tsq := plainto_tsquery('english', v_raw_q);
    END;

    IF v_expanded_q <> '' AND v_expanded_q <> v_raw_q THEN
      BEGIN
        v_exp_tsq := websearch_to_tsquery('english', v_expanded_q);
        IF v_tsq IS NOT NULL AND v_exp_tsq IS NOT NULL THEN
          v_tsq := v_tsq || v_exp_tsq;
        ELSIF v_exp_tsq IS NOT NULL THEN
          v_tsq := v_exp_tsq;
        END IF;
      EXCEPTION WHEN OTHERS THEN
        NULL;
      END;
    END IF;
  END IF;

  RETURN QUERY
  SELECT
    qp.id,
    qp.slug,
    qp.title,
    qp.subject_name,
    qp.paper_code,
    qp.semester::smallint,
    qp.exam_year::smallint,
    qp.exam_type,
    d.id AS department_id,
    d.name AS department_name,
    d.short_name AS department_short_name,
    d.slug AS department_slug,
    d.program_level AS program_level,
    qp.ocr_status,
    qp.uploaded_by_name,
    qp.approved_at,
    qp.created_at,
    (
      CASE WHEN v_raw_q = '' THEN 1.0::real
      ELSE (
        -- 1. Exact / normalized paper_code boost
        CASE
          WHEN lower(coalesce(qp.paper_code, '')) = v_raw_q THEN 14.0
          WHEN v_code_q <> '' AND public.normalize_code_key(qp.paper_code) = v_code_q THEN 12.0
          WHEN v_code_q <> '' AND length(v_code_q) >= 3 AND public.normalize_code_key(qp.paper_code) LIKE '%' || v_code_q || '%' THEN 9.0
          ELSE 0.0
        END +
        -- 2. Exact / substring subject & title match
        CASE WHEN lower(qp.subject_name) = v_raw_q OR lower(qp.subject_name) = v_expanded_q THEN 10.0 ELSE 0.0 END +
        CASE WHEN lower(qp.title) LIKE '%' || v_expanded_q || '%' THEN 4.0 ELSE 0.0 END +
        -- 3. Weighted PostgreSQL full-text search (title, paper_code, subject, OCR)
        CASE WHEN v_tsq IS NOT NULL THEN coalesce(ts_rank_cd(qp.search_tsv, v_tsq), 0.0) * 5.0 ELSE 0.0 END +
        -- 4. Fuzzy trigram similarity (typo tolerance)
        GREATEST(
          extensions.word_similarity(v_raw_q, lower(qp.subject_name)),
          extensions.similarity(v_raw_q, lower(qp.subject_name)),
          extensions.word_similarity(v_expanded_q, lower(qp.subject_name))
        ) * 4.0 +
        GREATEST(
          extensions.word_similarity(v_raw_q, lower(qp.title)),
          extensions.word_similarity(v_expanded_q, lower(qp.title))
        ) * 2.0
      )::real
      END
    ) AS relevance_score,
    count(*) OVER () AS total_count
  FROM public.question_papers qp
  JOIN public.departments d ON d.id = qp.department_id
  WHERE qp.status = 'approved'
    AND (dept_id IS NULL OR d.id = dept_id)
    AND (rpc_search_question_posts.semester IS NULL OR qp.semester = rpc_search_question_posts.semester)
    AND (rpc_search_question_posts.exam_year IS NULL OR qp.exam_year = rpc_search_question_posts.exam_year)
    AND (v_clean_exam = '' OR lower(qp.exam_type) = v_clean_exam)
    AND (
      v_raw_q = ''
      OR (v_tsq IS NOT NULL AND qp.search_tsv @@ v_tsq)
      OR (v_code_q <> '' AND length(v_code_q) >= 2 AND public.normalize_code_key(qp.paper_code) LIKE '%' || v_code_q || '%')
      OR lower(qp.title) LIKE '%' || v_raw_q || '%'
      OR lower(qp.title) LIKE '%' || v_expanded_q || '%'
      OR lower(qp.subject_name) LIKE '%' || v_raw_q || '%'
      OR lower(qp.subject_name) LIKE '%' || v_expanded_q || '%'
      OR lower(coalesce(qp.paper_code, '')) LIKE '%' || v_raw_q || '%'
      OR lower(coalesce(qp.ocr_text, '')) LIKE '%' || v_raw_q || '%'
      OR lower(coalesce(qp.extracted_questions_html, '')) LIKE '%' || v_raw_q || '%'
      OR lower(d.name) LIKE '%' || v_raw_q || '%'
      OR lower(d.short_name) LIKE '%' || v_raw_q || '%'
      OR v_raw_q = qp.exam_year::text
      OR extensions.word_similarity(v_raw_q, lower(qp.subject_name)) > 0.25
      OR extensions.similarity(v_raw_q, lower(qp.subject_name)) > 0.25
      OR extensions.word_similarity(v_raw_q, lower(qp.title)) > 0.25
      OR extensions.word_similarity(v_expanded_q, lower(qp.subject_name)) > 0.25
      OR extensions.word_similarity(v_raw_q, lower(d.name)) > 0.35
    )
  ORDER BY
    relevance_score DESC,
    qp.exam_year DESC,
    qp.semester ASC,
    qp.created_at DESC
  LIMIT v_limit
  OFFSET v_offset;
END;
$function$;

-- 5. Instant Autocomplete / Smart Recommendations RPC
CREATE OR REPLACE FUNCTION public.rpc_get_search_suggestions(
  search_query TEXT,
  max_results INT DEFAULT 6
)
RETURNS TABLE (
  kind TEXT,
  label TEXT,
  sublabel TEXT,
  slug TEXT,
  department_slug TEXT,
  paper_code TEXT,
  semester SMALLINT,
  exam_year SMALLINT,
  exam_type TEXT,
  score REAL
)
LANGUAGE plpgsql
STABLE
SET search_path TO 'public', 'extensions'
AS $$
DECLARE
  v_raw_q TEXT := lower(trim(regexp_replace(coalesce(search_query, ''), '^#', '')));
  v_expanded_q TEXT := public.expand_academic_query(v_raw_q);
  v_code_q TEXT := public.normalize_code_key(v_raw_q);
  v_limit INT := LEAST(GREATEST(coalesce(max_results, 6), 1), 15);
BEGIN
  IF length(v_raw_q) < 2 THEN
    RETURN;
  END IF;

  RETURN QUERY
  (
    -- Direct matching question papers (highest utility)
    SELECT
      'paper'::text AS kind,
      qp.title AS label,
      concat_ws(' · ', d.short_name, 'Sem ' || qp.semester, qp.exam_type, qp.exam_year::text, nullif(qp.paper_code, '')) AS sublabel,
      qp.slug,
      d.slug AS department_slug,
      qp.paper_code,
      qp.semester::smallint,
      qp.exam_year::smallint,
      qp.exam_type,
      (
        CASE
          WHEN v_code_q <> '' AND public.normalize_code_key(qp.paper_code) LIKE '%' || v_code_q || '%' THEN 10.0
          WHEN lower(qp.subject_name) LIKE '%' || v_expanded_q || '%' THEN 7.0
          ELSE GREATEST(
            extensions.word_similarity(v_raw_q, lower(qp.subject_name)),
            extensions.word_similarity(v_expanded_q, lower(qp.subject_name)),
            extensions.word_similarity(v_raw_q, lower(qp.title))
          ) * 5.0
        END
      )::real AS score
    FROM public.question_papers qp
    JOIN public.departments d ON d.id = qp.department_id
    WHERE qp.status = 'approved'
      AND (
        (v_code_q <> '' AND length(v_code_q) >= 2 AND public.normalize_code_key(qp.paper_code) LIKE '%' || v_code_q || '%')
        OR lower(qp.subject_name) LIKE '%' || v_raw_q || '%'
        OR lower(qp.subject_name) LIKE '%' || v_expanded_q || '%'
        OR lower(qp.title) LIKE '%' || v_expanded_q || '%'
        OR lower(coalesce(qp.ocr_text, '')) LIKE '%' || v_raw_q || '%'
        OR extensions.word_similarity(v_raw_q, lower(qp.subject_name)) > 0.28
        OR extensions.word_similarity(v_raw_q, lower(qp.title)) > 0.28
      )
    ORDER BY score DESC, qp.exam_year DESC
    LIMIT v_limit
  )
  UNION ALL
  (
    -- Matching departments with approved papers
    SELECT
      'department'::text AS kind,
      d.name AS label,
      (d.program_level || ' · ' || d.short_name)::text AS sublabel,
      d.slug,
      d.slug AS department_slug,
      NULL::text AS paper_code,
      NULL::smallint AS semester,
      NULL::smallint AS exam_year,
      NULL::text AS exam_type,
      GREATEST(
        CASE WHEN lower(d.short_name) = v_raw_q THEN 9.0 ELSE 0.0 END,
        extensions.word_similarity(v_raw_q, lower(d.name)) * 5.0,
        extensions.word_similarity(v_expanded_q, lower(d.name)) * 5.0
      )::real AS score
    FROM public.departments d
    WHERE d.is_active = true
      AND EXISTS (
        SELECT 1 FROM public.question_papers qp
        WHERE qp.department_id = d.id AND qp.status = 'approved'
      )
      AND (
        lower(d.name) LIKE '%' || v_raw_q || '%'
        OR lower(d.name) LIKE '%' || v_expanded_q || '%'
        OR lower(d.short_name) LIKE '%' || v_raw_q || '%'
        OR extensions.word_similarity(v_raw_q, lower(d.name)) > 0.35
      )
    ORDER BY score DESC
    LIMIT 3
  )
  ORDER BY score DESC
  LIMIT v_limit;
END;
$$;

REVOKE ALL ON FUNCTION public.normalize_code_key(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.normalize_code_key(TEXT) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.expand_academic_query(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.expand_academic_query(TEXT) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.rpc_search_question_posts(TEXT, UUID, SMALLINT, SMALLINT, TEXT, INT, INT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.rpc_search_question_posts(TEXT, UUID, SMALLINT, SMALLINT, TEXT, INT, INT) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.rpc_get_search_suggestions(TEXT, INT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.rpc_get_search_suggestions(TEXT, INT) TO anon, authenticated;
