-- Root-Level Search Optimization: Strict 5-Tier Relevance Ranking, Intent/Stopword Parsing, Anti-Noise Filtering

-- 1. Stopword cleaner + academic acronym expander
CREATE OR REPLACE FUNCTION public.clean_search_tokens(raw_query TEXT)
RETURNS TABLE (
  cleaned_query TEXT,
  expanded_query TEXT
)
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_stopwords TEXT[] := ARRAY[
    'question', 'paper', 'papers', 'exam', 'examination', 'mpc', 'autonomous', 'college',
    'what', 'is', 'the', 'of', 'and', 'for', 'in', 'define', 'explain', 'write', 'short', 'note', 'notes'
  ];
  v_raw_tokens TEXT[];
  v_meaningful TEXT[] := ARRAY[]::TEXT[];
  v_expanded TEXT[] := ARRAY[]::TEXT[];
  v_tok TEXT;
  v_clean TEXT := lower(trim(regexp_replace(coalesce(raw_query, ''), '^#', '')));
BEGIN
  v_clean := regexp_replace(v_clean, '\s+', ' ', 'g');
  IF v_clean = '' THEN
    cleaned_query := '';
    expanded_query := '';
    RETURN NEXT;
    RETURN;
  END IF;

  v_raw_tokens := string_to_array(v_clean, ' ');
  FOREACH v_tok IN ARRAY v_raw_tokens LOOP
    IF NOT (v_tok = ANY(v_stopwords)) THEN
      v_meaningful := array_append(v_meaningful, v_tok);
    END IF;
  END LOOP;

  -- Fallback if user ONLY typed stopwords
  IF array_length(v_meaningful, 1) IS NULL THEN
    v_meaningful := v_raw_tokens;
  END IF;

  FOREACH v_tok IN ARRAY v_meaningful LOOP
    CASE v_tok
      WHEN 'dbms' THEN v_expanded := array_append(v_expanded, 'database management systems');
      WHEN 'os' THEN v_expanded := array_append(v_expanded, 'operating systems');
      WHEN 'cn' THEN v_expanded := array_append(v_expanded, 'computer networks');
      WHEN 'dsa' THEN v_expanded := array_append(v_expanded, 'data structures');
      WHEN 'oop' THEN v_expanded := array_append(v_expanded, 'object oriented programming');
      WHEN 'ai' THEN v_expanded := array_append(v_expanded, 'artificial intelligence');
      WHEN 'se' THEN v_expanded := array_append(v_expanded, 'software engineering');
      WHEN 'coa' THEN v_expanded := array_append(v_expanded, 'computer organization');
      WHEN 'dwdm' THEN v_expanded := array_append(v_expanded, 'data warehousing');
      WHEN 'evs' THEN v_expanded := array_append(v_expanded, 'environmental studies');
      WHEN 'comp' THEN v_expanded := array_append(v_expanded, 'computer');
      WHEN 'chem' THEN v_expanded := array_append(v_expanded, 'chemistry');
      WHEN 'phy' THEN v_expanded := array_append(v_expanded, 'physics');
      WHEN 'bot' THEN v_expanded := array_append(v_expanded, 'botany');
      WHEN 'zool' THEN v_expanded := array_append(v_expanded, 'zoology');
      WHEN 'geol' THEN v_expanded := array_append(v_expanded, 'geology');
      ELSE v_expanded := array_append(v_expanded, v_tok);
    END CASE;
  END LOOP;

  cleaned_query := trim(array_to_string(v_meaningful, ' '));
  expanded_query := trim(array_to_string(v_expanded, ' '));
  RETURN NEXT;
END;
$$;

-- 2. Intent parser: extracts embedded sem/year/exam_type from natural queries (e.g. "bca sem 2 2026 mid")
CREATE OR REPLACE FUNCTION public.parse_search_intent(raw_query TEXT)
RETURNS TABLE (
  cleaned_query TEXT,
  expanded_query TEXT,
  code_key TEXT,
  extracted_semester SMALLINT,
  extracted_year SMALLINT,
  extracted_exam_type TEXT
)
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  v_work TEXT := lower(trim(regexp_replace(coalesce(raw_query, ''), '^#', '')));
  v_sem_match TEXT[];
  v_yr_match TEXT[];
  v_cleaned RECORD;
BEGIN
  extracted_semester := NULL;
  extracted_year := NULL;
  extracted_exam_type := NULL;

  IF v_work = '' THEN
    cleaned_query := '';
    expanded_query := '';
    code_key := '';
    RETURN NEXT;
    RETURN;
  END IF;

  -- Extract semester ("sem 2", "semester 2")
  v_sem_match := regexp_match(v_work, '\m(?:sem|semester)\s*[-:]?\s*([1-8])\M');
  IF v_sem_match IS NOT NULL THEN
    extracted_semester := v_sem_match[1]::smallint;
    v_work := regexp_replace(v_work, '\m(?:sem|semester)\s*[-:]?\s*[1-8]\M', ' ', 'g');
  END IF;

  -- Extract 4-digit year (2018..2030)
  v_yr_match := regexp_match(v_work, '\m(20[1-3][0-9])\M');
  IF v_yr_match IS NOT NULL THEN
    extracted_year := v_yr_match[1]::smallint;
    v_work := regexp_replace(v_work, '\m20[1-3][0-9]\M', ' ', 'g');
  END IF;

  -- Extract exam type keywords only when combined with other query words
  IF v_work ~ '\m(?:mid\s*sem|midsem|mid|internal|sessional)\M' AND length(trim(regexp_replace(v_work, '\m(?:mid\s*sem|midsem|mid|internal|sessional)\M', '', 'g'))) >= 2 THEN
    extracted_exam_type := 'Mid Semester';
    v_work := regexp_replace(v_work, '\m(?:mid\s*sem|midsem|mid|internal|sessional)\M', ' ', 'g');
  ELSIF v_work ~ '\m(?:practical|lab)\M' AND length(trim(regexp_replace(v_work, '\m(?:practical|lab)\M', '', 'g'))) >= 2 THEN
    extracted_exam_type := 'Practical';
    v_work := regexp_replace(v_work, '\m(?:practical|lab)\M', ' ', 'g');
  END IF;

  SELECT c.cleaned_query, c.expanded_query INTO v_cleaned
  FROM public.clean_search_tokens(v_work) c;

  cleaned_query := coalesce(v_cleaned.cleaned_query, '');
  expanded_query := coalesce(v_cleaned.expanded_query, '');
  code_key := public.normalize_code_key(cleaned_query);
  RETURN NEXT;
END;
$$;

-- 3. Strict 5-Tier Ranked Search RPC (with matched_snippet for OCR matches & zero junk padding)
DO $$ BEGIN
  ALTER TYPE public.question_post_search_hit ADD ATTRIBUTE matched_snippet text;
EXCEPTION WHEN duplicate_column THEN NULL;
END $$;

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
  v_raw_input TEXT := trim(coalesce(search_query, ''));
  v_intent RECORD;
  v_clean_q TEXT;
  v_exp_q TEXT;
  v_code_q TEXT;
  v_code_digits TEXT := '';
  v_code_alpha TEXT := '';
  v_eff_sem SMALLINT := rpc_search_question_posts.semester;
  v_eff_year SMALLINT := rpc_search_question_posts.exam_year;
  v_clean_exam TEXT := lower(trim(coalesce(exam_type, '')));
  v_limit INT := LEAST(GREATEST(coalesce(page_size, 20), 1), 100);
  v_offset INT := (GREATEST(coalesce(page, 1), 1) - 1) * v_limit;
  v_tsq tsquery := NULL;
  v_exp_tsq tsquery := NULL;
BEGIN
  SELECT * INTO v_intent FROM public.parse_search_intent(v_raw_input);
  v_clean_q := coalesce(v_intent.cleaned_query, '');
  v_exp_q := coalesce(v_intent.expanded_query, '');
  v_code_q := coalesce(v_intent.code_key, '');

  IF v_eff_sem IS NULL AND v_intent.extracted_semester IS NOT NULL THEN
    v_eff_sem := v_intent.extracted_semester;
  END IF;
  IF v_eff_year IS NULL AND v_intent.extracted_year IS NOT NULL THEN
    v_eff_year := v_intent.extracted_year;
  END IF;
  IF v_clean_exam = '' AND v_intent.extracted_exam_type IS NOT NULL THEN
    v_clean_exam := lower(v_intent.extracted_exam_type);
  END IF;

  IF v_code_q ~ '^[a-z]{1,4}[0-9]{2,4}$' THEN
    v_code_alpha := substring(v_code_q FROM '^([a-z]+)');
    v_code_digits := substring(v_code_q FROM '([0-9]+)$');
  END IF;

  IF v_clean_q <> '' THEN
    BEGIN
      v_tsq := plainto_tsquery('english', v_clean_q);
    EXCEPTION WHEN OTHERS THEN
      v_tsq := NULL;
    END;
    IF v_exp_q <> '' AND v_exp_q <> v_clean_q THEN
      BEGIN
        v_exp_tsq := plainto_tsquery('english', v_exp_q);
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
  WITH scored AS (
    SELECT
      qp.id,
      qp.slug,
      qp.title,
      qp.subject_name,
      qp.paper_code,
      qp.semester::smallint AS sem_val,
      qp.exam_year::smallint AS yr_val,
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
        CASE WHEN v_clean_q = '' THEN 1.0::real
        ELSE GREATEST(
          -- Tier 1 (100): Exact / normalized paper_code match (e.g. "ca103" -> CA-103 or US-II-BCA-CC-103)
          CASE
            WHEN lower(coalesce(qp.paper_code, '')) = v_clean_q THEN 100.0
            WHEN v_code_q <> '' AND public.normalize_code_key(qp.paper_code) = v_code_q THEN 100.0
            WHEN v_code_digits <> '' AND public.normalize_code_key(qp.paper_code) LIKE '%' || v_code_digits
                 AND (public.normalize_code_key(qp.paper_code) LIKE '%' || v_code_alpha || '%'
                      OR public.normalize_code_key(d.short_name) LIKE '%' || v_code_alpha || '%') THEN 100.0
            WHEN v_code_q <> '' AND length(v_code_q) >= 3 AND public.normalize_code_key(qp.paper_code) LIKE '%' || v_code_q || '%' THEN 95.0
            ELSE 0.0
          END,
          -- Tier 2 (85): Exact / prefix subject or department match
          CASE
            WHEN lower(qp.subject_name) = v_clean_q OR lower(qp.subject_name) = v_exp_q THEN 88.0
            WHEN lower(qp.subject_name) LIKE v_exp_q || '%' OR lower(qp.subject_name) LIKE '%' || v_exp_q || '%' THEN 85.0
            WHEN lower(d.short_name) = v_clean_q OR lower(d.name) = v_clean_q THEN 84.0
            WHEN lower(d.name) LIKE '%' || v_clean_q || '%' OR lower(d.short_name) LIKE '%' || v_clean_q || '%' THEN 82.0
            ELSE 0.0
          END,
          -- Tier 3 (65): All-tokens (AND) full-text match across title/subject/code/OCR
          CASE
            WHEN v_tsq IS NOT NULL AND qp.search_tsv @@ v_tsq THEN 65.0 + LEAST(coalesce(ts_rank_cd(qp.search_tsv, v_tsq), 0.0) * 10.0, 15.0)
            ELSE 0.0
          END,
          -- Tier 4 (45): High-confidence fuzzy typo match (>= 0.42 ONLY on subject_name & paper_code)
          CASE
            WHEN GREATEST(
              extensions.word_similarity(v_clean_q, lower(qp.subject_name)),
              extensions.similarity(v_clean_q, lower(qp.subject_name)),
              extensions.word_similarity(v_clean_q, lower(coalesce(qp.paper_code, '')))
            ) >= 0.42
            THEN 45.0 + GREATEST(
              extensions.word_similarity(v_clean_q, lower(qp.subject_name)),
              extensions.similarity(v_clean_q, lower(qp.subject_name)),
              extensions.word_similarity(v_clean_q, lower(coalesce(qp.paper_code, '')))
            ) * 15.0
            ELSE 0.0
          END,
          -- Tier 5 (25): OCR question topic match
          CASE
            WHEN length(v_clean_q) >= 3 AND (
              lower(coalesce(qp.ocr_text, '')) LIKE '%' || v_clean_q || '%'
              OR lower(coalesce(qp.extracted_questions_html, '')) LIKE '%' || v_clean_q || '%'
            ) THEN 25.0
            ELSE 0.0
          END
        )::real
        END
      ) AS rel_score,
      -- Clean OCR snippet only when OCR text matched
      CASE
        WHEN v_clean_q <> '' AND length(v_clean_q) >= 3 AND (
          lower(coalesce(qp.ocr_text, '')) LIKE '%' || v_clean_q || '%'
          OR lower(coalesce(qp.extracted_questions_html, '')) LIKE '%' || v_clean_q || '%'
          OR (v_tsq IS NOT NULL AND to_tsvector('english', coalesce(qp.ocr_text, '')) @@ v_tsq)
        )
        THEN NULLIF(trim(regexp_replace(ts_headline(
          'english',
          regexp_replace(coalesce(qp.ocr_text, regexp_replace(coalesce(qp.extracted_questions_html, ''), '<[^>]+>', ' ', 'g')), '\s+', ' ', 'g'),
          coalesce(v_tsq, plainto_tsquery('english', v_clean_q)),
          'MaxWords=16, MinWords=6'
        ), '</?b>', '', 'g')), '')
        ELSE NULL
      END AS ocr_snippet
    FROM public.question_papers qp
    JOIN public.departments d ON d.id = qp.department_id
    WHERE qp.status = 'approved'
      AND (dept_id IS NULL OR d.id = dept_id)
      AND (v_eff_sem IS NULL OR qp.semester = v_eff_sem)
      AND (v_eff_year IS NULL OR qp.exam_year = v_eff_year)
      AND (v_clean_exam = '' OR lower(qp.exam_type) = v_clean_exam)
  )
  SELECT
    s.id,
    s.slug,
    s.title,
    s.subject_name,
    s.paper_code,
    s.sem_val AS semester,
    s.yr_val AS exam_year,
    s.exam_type,
    s.department_id,
    s.department_name,
    s.department_short_name,
    s.department_slug,
    s.program_level,
    s.ocr_status,
    s.uploaded_by_name,
    s.approved_at,
    s.created_at,
    s.rel_score AS relevance_score,
    count(*) OVER () AS total_count,
    s.ocr_snippet AS matched_snippet
  FROM scored s
  WHERE v_clean_q = '' OR s.rel_score >= 20.0
  ORDER BY
    s.rel_score DESC,
    s.yr_val DESC,
    s.sem_val ASC,
    s.created_at DESC
  LIMIT v_limit
  OFFSET v_offset;
END;
$function$;

-- 4. Focused Smart Recommendations RPC (Max 5 high-signal results, zero noise)
CREATE OR REPLACE FUNCTION public.rpc_get_search_suggestions(
  search_query TEXT,
  max_results INT DEFAULT 5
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
  v_intent RECORD;
  v_clean_q TEXT;
  v_exp_q TEXT;
  v_code_q TEXT;
  v_code_digits TEXT := '';
  v_code_alpha TEXT := '';
  v_limit INT := LEAST(GREATEST(coalesce(max_results, 5), 1), 8);
BEGIN
  SELECT * INTO v_intent FROM public.parse_search_intent(search_query);
  v_clean_q := coalesce(v_intent.cleaned_query, '');
  v_exp_q := coalesce(v_intent.expanded_query, '');
  v_code_q := coalesce(v_intent.code_key, '');

  IF length(v_clean_q) < 2 THEN
    RETURN;
  END IF;

  IF v_code_q ~ '^[a-z]{1,4}[0-9]{2,4}$' THEN
    v_code_alpha := substring(v_code_q FROM '^([a-z]+)');
    v_code_digits := substring(v_code_q FROM '([0-9]+)$');
  END IF;

  RETURN QUERY
  (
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
      GREATEST(
        CASE
          WHEN v_code_digits <> '' AND public.normalize_code_key(qp.paper_code) LIKE '%' || v_code_digits
               AND (public.normalize_code_key(qp.paper_code) LIKE '%' || v_code_alpha || '%'
                    OR public.normalize_code_key(d.short_name) LIKE '%' || v_code_alpha || '%') THEN 100.0
          WHEN v_code_q <> '' AND length(v_code_q) >= 3 AND public.normalize_code_key(qp.paper_code) LIKE '%' || v_code_q || '%' THEN 95.0
          ELSE 0.0
        END,
        CASE
          WHEN lower(qp.subject_name) LIKE '%' || v_exp_q || '%' THEN 85.0
          WHEN lower(qp.subject_name) LIKE '%' || v_clean_q || '%' THEN 80.0
          ELSE 0.0
        END,
        CASE
          WHEN extensions.word_similarity(v_clean_q, lower(qp.subject_name)) >= 0.42
          THEN 45.0 + extensions.word_similarity(v_clean_q, lower(qp.subject_name)) * 15.0
          ELSE 0.0
        END
      )::real AS score
    FROM public.question_papers qp
    JOIN public.departments d ON d.id = qp.department_id
    WHERE qp.status = 'approved'
      AND (v_intent.extracted_semester IS NULL OR qp.semester = v_intent.extracted_semester)
      AND (v_intent.extracted_year IS NULL OR qp.exam_year = v_intent.extracted_year)
      AND (
        (v_code_digits <> '' AND public.normalize_code_key(qp.paper_code) LIKE '%' || v_code_digits
         AND (public.normalize_code_key(qp.paper_code) LIKE '%' || v_code_alpha || '%'
              OR public.normalize_code_key(d.short_name) LIKE '%' || v_code_alpha || '%'))
        OR (v_code_q <> '' AND length(v_code_q) >= 3 AND public.normalize_code_key(qp.paper_code) LIKE '%' || v_code_q || '%')
        OR lower(qp.subject_name) LIKE '%' || v_clean_q || '%'
        OR lower(qp.subject_name) LIKE '%' || v_exp_q || '%'
        OR extensions.word_similarity(v_clean_q, lower(qp.subject_name)) >= 0.42
      )
    ORDER BY score DESC, qp.exam_year DESC
    LIMIT 3
  )
  UNION ALL
  (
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
        CASE WHEN lower(d.short_name) = v_clean_q THEN 90.0 ELSE 0.0 END,
        CASE WHEN lower(d.name) LIKE '%' || v_clean_q || '%' THEN 82.0 ELSE 0.0 END,
        CASE WHEN extensions.word_similarity(v_clean_q, lower(d.name)) >= 0.45 THEN 50.0 ELSE 0.0 END
      )::real AS score
    FROM public.departments d
    WHERE d.is_active = true
      AND EXISTS (
        SELECT 1 FROM public.question_papers qp
        WHERE qp.department_id = d.id AND qp.status = 'approved'
      )
      AND (
        lower(d.name) LIKE '%' || v_clean_q || '%'
        OR lower(d.name) LIKE '%' || v_exp_q || '%'
        OR lower(d.short_name) = v_clean_q
        OR extensions.word_similarity(v_clean_q, lower(d.name)) >= 0.45
      )
    ORDER BY score DESC
    LIMIT 2
  )
  ORDER BY score DESC
  LIMIT v_limit;
END;
$$;

REVOKE ALL ON FUNCTION public.clean_search_tokens(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.clean_search_tokens(TEXT) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.parse_search_intent(TEXT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.parse_search_intent(TEXT) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.rpc_search_question_posts(TEXT, UUID, SMALLINT, SMALLINT, TEXT, INT, INT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.rpc_search_question_posts(TEXT, UUID, SMALLINT, SMALLINT, TEXT, INT, INT) TO anon, authenticated;

REVOKE ALL ON FUNCTION public.rpc_get_search_suggestions(TEXT, INT) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.rpc_get_search_suggestions(TEXT, INT) TO anon, authenticated;
