-- Security Hardening: Fix mutable search_path on search helper functions
-- and enforce 120-char query length cap + LIKE wildcard sanitization against ReDoS / pg_trgm DoS.

ALTER FUNCTION public.normalize_code_key(text) SET search_path = public, extensions;
ALTER FUNCTION public.expand_academic_query(text) SET search_path = public, extensions;
ALTER FUNCTION public.clean_search_tokens(text) SET search_path = public, extensions;
ALTER FUNCTION public.parse_search_intent(text) SET search_path = public, extensions;

CREATE OR REPLACE FUNCTION public.clean_search_tokens(raw_query TEXT)
RETURNS TABLE (
  cleaned_query TEXT,
  expanded_query TEXT
)
LANGUAGE plpgsql
IMMUTABLE
SET search_path = public, extensions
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
  v_capped TEXT := left(coalesce(raw_query, ''), 120);
  v_clean TEXT := lower(trim(regexp_replace(regexp_replace(v_capped, '^#', ''), '[%_\\]+', ' ', 'g')));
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
      WHEN 'math' THEN v_expanded := array_append(v_expanded, 'mathematics');
      WHEN 'eng' THEN v_expanded := array_append(v_expanded, 'english');
      WHEN 'pol' THEN v_expanded := array_append(v_expanded, 'political');
      WHEN 'eco' THEN v_expanded := array_append(v_expanded, 'economics');
      WHEN 'hist' THEN v_expanded := array_append(v_expanded, 'history');
      WHEN 'soc' THEN v_expanded := array_append(v_expanded, 'sociology');
      WHEN 'psy' THEN v_expanded := array_append(v_expanded, 'psychology');
      WHEN 'stat' THEN v_expanded := array_append(v_expanded, 'statistics');
      WHEN 'acc' THEN v_expanded := array_append(v_expanded, 'accounting');
      WHEN 'gst' THEN v_expanded := array_append(v_expanded, 'goods and services tax');
      ELSE v_expanded := array_append(v_expanded, v_tok);
    END CASE;
  END LOOP;

  cleaned_query := array_to_string(v_meaningful, ' ');
  expanded_query := array_to_string(v_expanded, ' ');
  RETURN NEXT;
END;
$$;
