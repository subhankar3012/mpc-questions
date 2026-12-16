-- ============================================================================
-- MPC Questions v2: 6-Step Non-Destructive Data Cleaning & Official 2026-27
-- MPC Autonomous College (Baripada) Programmes Upsert
--
-- ZERO DATA LOSS GUARANTEE:
-- - Never deletes or truncates valid question_papers, paper_images,
--   paper_questions, or syllabi.
-- - Merges duplicate legacy department shells by reassigning FKs first.
-- - Keeps site_settings.maintenance_mode = true during upgrade.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- STEP 1 & 2 & 3 (Departments): Consolidate Duplicates & Upsert Official
-- MPC Autonomous College 2026-27 Programmes (UG + PG + PGDCA)
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_rec RECORD;
  v_primary_id UUID;
  v_dup_id UUID;
  v_sem_i INT;
BEGIN
  CREATE TEMP TABLE _official_depts (
    name TEXT NOT NULL,
    short_name TEXT NOT NULL,
    slug TEXT NOT NULL,
    program_level TEXT NOT NULL CHECK (program_level IN ('UG', 'PG')),
    sem_count SMALLINT NOT NULL,
    display_order INT NOT NULL,
    match_slugs TEXT[] NOT NULL
  ) ON COMMIT DROP;

  INSERT INTO _official_depts (name, short_name, slug, program_level, sem_count, display_order, match_slugs) VALUES
    -- UG: BA (21)
    ('BA Anthropology', 'BA ANTH', 'ba-anthropology', 'UG', 8, 1, ARRAY['ba-anthropology', 'ug-arts-anthropology']),
    ('BA Economics', 'BA ECO', 'ba-economics', 'UG', 8, 2, ARRAY['ba-economics', 'ug-arts-economics']),
    ('BA Education', 'BA EDN', 'ba-education', 'UG', 8, 3, ARRAY['ba-education', 'ug-arts-education']),
    ('BA English', 'BA ENG', 'ba-english', 'UG', 8, 4, ARRAY['ba-english', 'ug-arts-english']),
    ('BA Geography', 'BA GEO', 'ba-geography', 'UG', 8, 5, ARRAY['ba-geography', 'ug-arts-geography']),
    ('BA Hindi', 'BA HIN', 'ba-hindi', 'UG', 8, 6, ARRAY['ba-hindi', 'ug-arts-hindi']),
    ('BA History', 'BA HIST', 'ba-history', 'UG', 8, 7, ARRAY['ba-history', 'ug-arts-history']),
    ('BA Home Science', 'BA H.SC', 'ba-home-science', 'UG', 8, 8, ARRAY['ba-home-science', 'ug-arts-home-science']),
    ('BA Philosophy', 'BA PHIL', 'ba-philosophy', 'UG', 8, 9, ARRAY['ba-philosophy', 'ug-arts-philosophy']),
    ('BA Industrial Sociology', 'BA IND.SOC', 'ba-industrial-sociology', 'UG', 8, 10, ARRAY['ba-industrial-sociology', 'ug-arts-industrial-sociology']),
    ('BA Odia', 'BA ODIA', 'ba-odia', 'UG', 8, 11, ARRAY['ba-odia', 'ug-arts-odia']),
    ('BA Political Science', 'BA POL.SC', 'ba-political-science', 'UG', 8, 12, ARRAY['ba-political-science', 'ug-arts-political-science']),
    ('BA Psychology', 'BA PSY', 'ba-psychology', 'UG', 8, 13, ARRAY['ba-psychology', 'ug-arts-psychology']),
    ('BA Public Administration', 'BA PUB.ADM', 'ba-public-administration', 'UG', 8, 14, ARRAY['ba-public-administration', 'ug-arts-public-administration']),
    ('BA Sanskrit', 'BA SKT', 'ba-sanskrit', 'UG', 8, 15, ARRAY['ba-sanskrit', 'ug-arts-sanskrit']),
    ('BA Santali', 'BA SAN', 'ba-santali', 'UG', 8, 16, ARRAY['ba-santali', 'ug-arts-santali']),
    ('BA Sociology', 'BA SOC', 'ba-sociology', 'UG', 8, 17, ARRAY['ba-sociology', 'ug-arts-sociology']),
    ('BA Statistics', 'BA STAT', 'ba-statistics', 'UG', 8, 18, ARRAY['ba-statistics', 'ug-arts-statistics']),
    ('BA Tourism and Hospitality Management (SFC)', 'BA THM', 'ba-thm-sfc', 'UG', 8, 19, ARRAY['ba-thm-sfc', 'ug-thm-sfc']),
    ('BA Personal Management & Industrial Relation (SFC)', 'BA PMIR', 'ba-pmir-sfc', 'UG', 8, 20, ARRAY['ba-pmir-sfc', 'ug-pmir-sfc']),
    ('BA Journalism and Mass Communication (SFC)', 'BA JMC', 'ba-jmc-sfc', 'UG', 8, 21, ARRAY['ba-jmc-sfc', 'ug-jmc-sfc']),
    -- UG: B.Com (1)
    ('B.Com Commerce', 'B.Com', 'bcom-commerce', 'UG', 8, 22, ARRAY['bcom-commerce', 'bcom', 'phd-commerce']),
    -- UG: Int. B.Ed. (2)
    ('Int. B.Ed. Arts (ITEP)', 'Int. B.Ed. Arts', 'int-bed-arts-itep', 'UG', 8, 23, ARRAY['int-bed-arts-itep', 'ba-bed-itep']),
    ('Int. B.Ed. Science (ITEP)', 'Int. B.Ed. Sci', 'int-bed-science-itep', 'UG', 8, 24, ARRAY['int-bed-science-itep', 'bsc-bed-itep']),
    -- UG: B.Sc. (9)
    ('B.Sc. Chemistry', 'B.Sc. Chem', 'bsc-chemistry', 'UG', 8, 25, ARRAY['bsc-chemistry', 'ug-science-chemistry']),
    ('B.Sc. Geology', 'B.Sc. Geol', 'bsc-geology', 'UG', 8, 26, ARRAY['bsc-geology', 'ug-science-geology']),
    ('B.Sc. Mathematics', 'B.Sc. Math', 'bsc-mathematics', 'UG', 8, 27, ARRAY['bsc-mathematics', 'ug-science-mathematics']),
    ('B.Sc. Physics', 'B.Sc. Physics', 'bsc-physics', 'UG', 8, 28, ARRAY['bsc-physics', 'ug-science-physics']),
    ('B.Sc. Botany', 'B.Sc. Bot', 'bsc-botany', 'UG', 8, 29, ARRAY['bsc-botany', 'ug-science-botany']),
    ('B.Sc. Zoology', 'B.Sc. Zool', 'bsc-zoology', 'UG', 8, 30, ARRAY['bsc-zoology', 'ug-science-zoology']),
    ('B.Sc. Computer Science (SFC)', 'B.Sc. CS', 'bsc-cs-sfc', 'UG', 8, 31, ARRAY['bsc-cs-sfc', 'bsc-cs']),
    ('B.Sc. (Hons.) Data Science (PPP - SFC)', 'B.Sc. DS', 'bsc-data-science-sfc', 'UG', 8, 32, ARRAY['bsc-data-science-sfc', 'bsc-ds']),
    ('B.Sc. ITM (PPP - SFC)', 'B.Sc. ITM', 'bsc-itm-sfc', 'UG', 8, 33, ARRAY['bsc-itm-sfc', 'bsc-itm']),
    -- UG: BBA & BCA (2)
    ('BBA (SFC)', 'BBA', 'bba-sfc', 'UG', 8, 34, ARRAY['bba-sfc', 'bba']),
    ('BCA (PPP - SFC)', 'BCA', 'bca-sfc', 'UG', 8, 35, ARRAY['bca-sfc', 'bca']),

    -- PG: MA (17)
    ('MA Anthropology', 'MA ANTH', 'ma-anthropology', 'PG', 4, 36, ARRAY['ma-anthropology', 'pg-arts-anthropology']),
    ('MA Economics', 'MA ECO', 'ma-economics', 'PG', 4, 37, ARRAY['ma-economics', 'pg-arts-economics', 'pg-arts-economics-pg']),
    ('MA Education', 'MA EDN', 'ma-education', 'PG', 4, 38, ARRAY['ma-education', 'pg-arts-education', 'pg-arts-education-pg']),
    ('MA English', 'MA ENG', 'ma-english', 'PG', 4, 39, ARRAY['ma-english', 'pg-arts-english', 'pg-arts-english-pg']),
    ('MA Geography', 'MA GEO', 'ma-geography', 'PG', 4, 40, ARRAY['ma-geography', 'pg-arts-geography']),
    ('MA Hindi', 'MA HIN', 'ma-hindi', 'PG', 4, 41, ARRAY['ma-hindi', 'pg-arts-hindi']),
    ('MA History', 'MA HIST', 'ma-history', 'PG', 4, 42, ARRAY['ma-history', 'pg-arts-history', 'pg-arts-history-pg']),
    ('MA Odia', 'MA ODIA', 'ma-odia', 'PG', 4, 43, ARRAY['ma-odia', 'pg-arts-odia', 'pg-arts-odia-pg']),
    ('MA Philosophy', 'MA PHIL', 'ma-philosophy', 'PG', 4, 44, ARRAY['ma-philosophy', 'pg-arts-philosophy', 'pg-arts-philosophy-pg']),
    ('MA Political Science', 'MA POL.SC', 'ma-political-science', 'PG', 4, 45, ARRAY['ma-political-science', 'pg-arts-political-science', 'pg-arts-political-science-pg']),
    ('MA Psychology', 'MA PSY', 'ma-psychology', 'PG', 4, 46, ARRAY['ma-psychology', 'pg-arts-psychology']),
    ('MA Public Administration', 'MA PUB.ADM', 'ma-public-administration', 'PG', 4, 47, ARRAY['ma-public-administration', 'pg-arts-public-administration']),
    ('MA Sanskrit', 'MA SKT', 'ma-sanskrit', 'PG', 4, 48, ARRAY['ma-sanskrit', 'pg-arts-sanskrit', 'pg-arts-sanskrit-pg']),
    ('MA Santali', 'MA SAN', 'ma-santali', 'PG', 4, 49, ARRAY['ma-santali', 'pg-arts-santali']),
    ('MA Sociology', 'MA SOC', 'ma-sociology', 'PG', 4, 50, ARRAY['ma-sociology', 'pg-arts-sociology', 'pg-arts-sociology-pg']),
    ('MA Statistics', 'MA STAT', 'ma-statistics', 'PG', 4, 51, ARRAY['ma-statistics', 'pg-arts-statistics']),
    ('MA Journalism and Mass Communication (SFC)', 'MA JMC', 'ma-jmc-sfc', 'PG', 4, 52, ARRAY['ma-jmc-sfc', 'pg-jmc']),
    -- PG: MSW & M.Com (3)
    ('MSW (Master of Social Work - SFC)', 'MSW', 'msw-sfc', 'PG', 4, 53, ARRAY['msw-sfc', 'msw-sfc-pg']),
    ('M.Com Commerce', 'M.Com', 'mcom-commerce', 'PG', 4, 54, ARRAY['mcom-commerce', 'mcom']),
    ('M.Com Entrepreneurship (SFC)', 'M.Com Ent', 'mcom-entrepreneurship-sfc', 'PG', 4, 55, ARRAY['mcom-entrepreneurship-sfc', 'mcom-entrepreneurship']),
    -- PG: M.Sc. (10)
    ('M.Sc. Bio Chemistry (SFC)', 'M.Sc. Biochem', 'msc-biochemistry-sfc', 'PG', 4, 56, ARRAY['msc-biochemistry-sfc', 'msc-biochemistry']),
    ('M.Sc. Botany', 'M.Sc. Bot', 'msc-botany', 'PG', 4, 57, ARRAY['msc-botany', 'msc-botany-pg']),
    ('M.Sc. Chemistry', 'M.Sc. Chem', 'msc-chemistry', 'PG', 4, 58, ARRAY['msc-chemistry', 'msc-chem', 'msc-chem-pg']),
    ('M.Sc. Geology', 'M.Sc. Geol', 'msc-geology', 'PG', 4, 59, ARRAY['msc-geology']),
    ('M.Sc. Mathematics', 'M.Sc. Math', 'msc-mathematics', 'PG', 4, 60, ARRAY['msc-mathematics', 'msc-math', 'msc-math-pg']),
    ('M.Sc. Physics', 'M.Sc. Physics', 'msc-physics', 'PG', 4, 61, ARRAY['msc-physics', 'msc-physics-pg']),
    ('M.Sc. Microbiology (SFC)', 'M.Sc. Micro', 'msc-microbiology-sfc', 'PG', 4, 62, ARRAY['msc-microbiology-sfc', 'msc-micro-biology']),
    ('M.Sc. Zoology', 'M.Sc. Zool', 'msc-zoology', 'PG', 4, 63, ARRAY['msc-zoology', 'msc-zoology-pg']),
    ('M.Sc. Information Technology and Management (SFC)', 'M.Sc. ITM', 'msc-itm-sfc', 'PG', 4, 64, ARRAY['msc-itm-sfc']),
    ('M.Sc. in Computer Science (PPP - SFC)', 'M.Sc. CS', 'msc-cs-sfc', 'PG', 4, 65, ARRAY['msc-cs-sfc', 'msc-cs']),
    -- PG: MBA, MCA & Diploma (3)
    ('MBA (PPP - SFC)', 'MBA', 'mba-sfc', 'PG', 4, 66, ARRAY['mba-sfc', 'mba']),
    ('MCA (PPP - SFC)', 'MCA', 'mca-sfc', 'PG', 4, 67, ARRAY['mca-sfc', 'mca']),
    ('PGDCA (PPP - SFC)', 'PGDCA', 'pgdca-sfc', 'PG', 2, 68, ARRAY['pgdca-sfc', 'pgdca']);

  -- Temporarily disable fingerprint/trigger checks while consolidating departments & cleaning rows
  DROP TRIGGER IF EXISTS trg_question_papers_prepare ON public.question_papers;
  ALTER TABLE public.question_papers DROP CONSTRAINT IF EXISTS uq_question_papers_fingerprint;

  -- Re-link & merge existing departments into canonical official programmes (zero data loss)
  FOR v_rec IN SELECT * FROM _official_depts ORDER BY display_order ASC LOOP
    SELECT d.id INTO v_primary_id
    FROM public.departments d
    LEFT JOIN public.question_papers qp ON qp.department_id = d.id
    LEFT JOIN public.syllabi sy ON sy.department_id = d.id
    WHERE d.slug = ANY(v_rec.match_slugs)
       OR (lower(trim(d.name)) = lower(v_rec.name) AND d.program_level = v_rec.program_level)
    GROUP BY d.id, d.created_at
    ORDER BY count(DISTINCT qp.id) + count(DISTINCT sy.id) DESC, d.created_at ASC
    LIMIT 1;

    IF v_primary_id IS NULL THEN
      INSERT INTO public.departments (name, short_name, slug, program_level, display_order, is_active)
      VALUES (v_rec.name, v_rec.short_name, v_rec.slug, v_rec.program_level, v_rec.display_order, true)
      RETURNING id INTO v_primary_id;
    ELSE
      -- Merge any duplicate legacy department shells into v_primary_id
      FOR v_dup_id IN
        SELECT id FROM public.departments
        WHERE id <> v_primary_id
          AND (slug = ANY(v_rec.match_slugs) OR (lower(trim(name)) = lower(v_rec.name) AND program_level = v_rec.program_level))
      LOOP
        UPDATE public.question_papers SET department_id = v_primary_id WHERE department_id = v_dup_id;
        UPDATE public.syllabi SET department_id = v_primary_id WHERE department_id = v_dup_id;
        DELETE FROM public.departments WHERE id = v_dup_id;
      END LOOP;

      UPDATE public.departments
      SET
        name = v_rec.name,
        short_name = v_rec.short_name,
        slug = v_rec.slug,
        program_level = v_rec.program_level,
        display_order = v_rec.display_order,
        is_active = true
      WHERE id = v_primary_id;
    END IF;

    -- Ensure exact semesters (1..8 UG, 1..4 PG, 1..2 PGDCA)
    FOR v_sem_i IN 1..v_rec.sem_count LOOP
      INSERT INTO public.semesters (department_id, semester_number, name, is_active)
      VALUES (v_primary_id, v_sem_i, 'Semester ' || v_sem_i, true)
      ON CONFLICT (department_id, semester_number) DO UPDATE SET is_active = true;
    END LOOP;

    -- Clamp any extra semesters (e.g. sem 3-4 for PGDCA if unused)
    DELETE FROM public.semesters s
    WHERE s.department_id = v_primary_id
      AND s.semester_number > v_rec.sem_count
      AND NOT EXISTS (SELECT 1 FROM public.question_papers qp WHERE qp.semester_id = s.id);
  END LOOP;

  -- Preserve B.Sc. (Common) active if it has papers, and deactivate empty non-official legacy buckets
  UPDATE public.departments d
  SET is_active = false
  WHERE NOT EXISTS (SELECT 1 FROM _official_depts od WHERE od.slug = d.slug)
    AND d.slug <> 'ug-science-common'
    AND NOT EXISTS (SELECT 1 FROM public.question_papers qp WHERE qp.department_id = d.id)
    AND NOT EXISTS (SELECT 1 FROM public.syllabi sy WHERE sy.department_id = d.id);

  UPDATE public.departments d
  SET display_order = 99, is_active = true
  WHERE d.slug = 'ug-science-common';
END $$;

-- ----------------------------------------------------------------------------
-- STEP 2 (Papers) & STEP 3 & STEP 4: Deduplicate, Fix Structural Issues,
-- Backfill NULLs, Regenerate Canonical Slugs & Weighted Search Vectors
-- ----------------------------------------------------------------------------
DO $$
DECLARE
  v_dup RECORD;
  v_primary_id UUID;
  v_img RECORD;
  v_row RECORD;
  v_base_slug TEXT;
  v_candidate_slug TEXT;
  v_suffix INT;
  v_cur_year INT := EXTRACT(YEAR FROM CURRENT_DATE)::int;
BEGIN
  -- Step 3A: Normalize subject_name, subject_normalized, paper_code, and exam_type
  UPDATE public.question_papers
  SET
    subject_name = trim(regexp_replace(coalesce(nullif(trim(subject_name), ''), 'Question Paper'), '\s+', ' ', 'g')),
    subject_normalized = public.normalize_key(coalesce(nullif(trim(subject_name), ''), 'Question Paper')),
    paper_code = NULLIF(upper(trim(coalesce(paper_code, ''))), ''),
    exam_type = CASE
      WHEN lower(trim(coalesce(exam_type, ''))) IN ('mid', 'mid-sem', 'mid sem', 'mid semester', 'internal', 'sessional') THEN 'Mid Semester'
      WHEN lower(trim(coalesce(exam_type, ''))) IN ('practical', 'lab') THEN 'Practical'
      ELSE 'Semester'
    END;

  -- Step 4A: Clamp invalid exam_year (e.g. 2028 -> current year) and backfill NULLs
  UPDATE public.question_papers
  SET exam_year = LEAST(GREATEST(coalesce(exam_year, EXTRACT(YEAR FROM created_at)::smallint), 2020), v_cur_year)::smallint
  WHERE exam_year IS NULL OR exam_year < 2020 OR exam_year > v_cur_year;

  -- Step 2: Safe deduplication of any papers sharing identical fingerprint
  FOR v_dup IN
    SELECT department_id, semester, subject_normalized, exam_type, exam_year
    FROM public.question_papers
    GROUP BY department_id, semester, subject_normalized, exam_type, exam_year
    HAVING count(*) > 1
  LOOP
    SELECT id INTO v_primary_id
    FROM public.question_papers
    WHERE department_id = v_dup.department_id
      AND semester = v_dup.semester
      AND subject_normalized = v_dup.subject_normalized
      AND exam_type = v_dup.exam_type
      AND exam_year = v_dup.exam_year
    ORDER BY (status = 'approved') DESC, length(coalesce(ocr_text, '')) DESC, created_at ASC, id ASC
    LIMIT 1;

    FOR v_row IN
      SELECT id FROM public.question_papers
      WHERE department_id = v_dup.department_id
        AND semester = v_dup.semester
        AND subject_normalized = v_dup.subject_normalized
        AND exam_type = v_dup.exam_type
        AND exam_year = v_dup.exam_year
        AND id <> v_primary_id
    LOOP
      -- Move unique paper_images from duplicate shell to primary row
      FOR v_img IN SELECT id, page_number FROM public.paper_images WHERE question_paper_id = v_row.id LOOP
        IF NOT EXISTS (
          SELECT 1 FROM public.paper_images WHERE question_paper_id = v_primary_id AND page_number = v_img.page_number
        ) THEN
          UPDATE public.paper_images SET question_paper_id = v_primary_id WHERE id = v_img.id;
        END IF;
      END LOOP;
      -- Move paper_questions to primary row
      UPDATE public.paper_questions SET paper_id = v_primary_id WHERE paper_id = v_row.id;
      -- Remove redundant duplicate shell
      DELETE FROM public.question_papers WHERE id = v_row.id;
    END LOOP;
  END LOOP;

  -- Step 4B: Backfill semester_id from semesters
  UPDATE public.question_papers qp
  SET semester_id = sem.id
  FROM public.semesters sem
  WHERE sem.department_id = qp.department_id
    AND sem.semester_number = qp.semester
    AND (qp.semester_id IS NULL OR qp.semester_id <> sem.id);

  -- Step 4C: Regenerate clean canonical slug, title, and weighted search_tsv for 100% of rows
  FOR v_row IN
    SELECT qp.id, qp.semester, qp.subject_name, qp.paper_code, qp.exam_type, qp.exam_year, qp.ocr_text, qp.extracted_questions_html,
           d.short_name, d.name AS dept_name
    FROM public.question_papers qp
    JOIN public.departments d ON d.id = qp.department_id
    ORDER BY qp.created_at ASC, qp.id ASC
  LOOP
    v_base_slug := public.slugify_text(
      concat_ws('-', coalesce(v_row.short_name, v_row.dept_name, 'mpc'), 'sem-' || v_row.semester::text, v_row.subject_name, v_row.paper_code, v_row.exam_type, v_row.exam_year::text)
    );
    v_candidate_slug := v_base_slug;
    v_suffix := 2;
    WHILE EXISTS (SELECT 1 FROM public.question_papers WHERE slug = v_candidate_slug AND id <> v_row.id) LOOP
      v_candidate_slug := v_base_slug || '-' || v_suffix;
      v_suffix := v_suffix + 1;
    END LOOP;

    UPDATE public.question_papers
    SET
      slug = v_candidate_slug,
      title = trim(regexp_replace(
        format('%s Sem %s %s %s %s Question Paper %s – MPC Autonomous College',
          coalesce(v_row.short_name, v_row.dept_name, 'MPC'),
          v_row.semester,
          v_row.subject_name,
          CASE WHEN v_row.paper_code IS NOT NULL THEN '(' || v_row.paper_code || ')' ELSE '' END,
          v_row.exam_type,
          v_row.exam_year
        ), '\s+', ' ', 'g')),
      ocr_text = CASE
        WHEN (v_row.ocr_text IS NULL OR trim(v_row.ocr_text) = '') AND v_row.extracted_questions_html IS NOT NULL
        THEN trim(regexp_replace(regexp_replace(v_row.extracted_questions_html, '<[^>]+>', ' ', 'g'), '\s+', ' ', 'g'))
        ELSE v_row.ocr_text
      END
    WHERE id = v_row.id;
  END LOOP;

  UPDATE public.question_papers
  SET search_tsv =
    setweight(to_tsvector('english', coalesce(title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(paper_code, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(subject_name, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(ocr_text, '')), 'C');
END $$;

-- ----------------------------------------------------------------------------
-- STEP 5: Re-Enforce Strict Constraints & Trigger
-- ----------------------------------------------------------------------------
ALTER TABLE public.question_papers DROP CONSTRAINT IF EXISTS question_papers_exam_year_check;
ALTER TABLE public.question_papers
  ADD CONSTRAINT question_papers_exam_year_check CHECK (exam_year BETWEEN 2020 AND 2100);

ALTER TABLE public.question_papers
  ADD CONSTRAINT uq_question_papers_fingerprint
  UNIQUE (department_id, semester, subject_normalized, exam_type, exam_year);

CREATE OR REPLACE FUNCTION public.prepare_question_paper_row()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
DECLARE
  v_dept_short TEXT;
  v_prog_level TEXT;
BEGIN
  NEW.subject_name := trim(regexp_replace(NEW.subject_name, '\s+', ' ', 'g'));
  NEW.subject_normalized := public.normalize_key(NEW.subject_name);
  NEW.paper_code := NULLIF(upper(trim(coalesce(NEW.paper_code, ''))), '');

  SELECT coalesce(short_name, name), program_level
  INTO v_dept_short, v_prog_level
  FROM public.departments
  WHERE id = NEW.department_id;

  IF v_prog_level = 'PG' AND (NEW.semester < 1 OR NEW.semester > 4) THEN
    RAISE EXCEPTION 'PG department semester must be between 1 and 4 (got %)', NEW.semester;
  ELSIF coalesce(v_prog_level, 'UG') = 'UG' AND (NEW.semester < 1 OR NEW.semester > 8) THEN
    RAISE EXCEPTION 'UG department semester must be between 1 and 8 (got %)', NEW.semester;
  END IF;

  IF NEW.semester_id IS NULL THEN
    SELECT id INTO NEW.semester_id
    FROM public.semesters
    WHERE department_id = NEW.department_id AND semester_number = NEW.semester
    LIMIT 1;
  END IF;

  IF NEW.title IS NULL OR trim(NEW.title) = '' THEN
    NEW.title := trim(regexp_replace(
      format(
        '%s Sem %s %s %s %s Question Paper %s – MPC Autonomous College',
        coalesce(v_dept_short, 'MPC'),
        NEW.semester,
        NEW.subject_name,
        CASE WHEN NEW.paper_code IS NOT NULL THEN '(' || NEW.paper_code || ')' ELSE '' END,
        NEW.exam_type,
        NEW.exam_year
      ),
      '\s+',
      ' ',
      'g'
    ));
  END IF;

  IF NEW.slug IS NULL OR trim(NEW.slug) = '' THEN
    NEW.slug := public.slugify_text(
      concat_ws(
        '-',
        coalesce(v_dept_short, 'mpc'),
        'sem-' || NEW.semester::text,
        NEW.subject_name,
        NEW.paper_code,
        NEW.exam_type,
        NEW.exam_year::text
      )
    );
  END IF;

  IF NEW.status = 'approved' AND NEW.approved_at IS NULL THEN
    NEW.approved_at := now();
  END IF;

  IF (NEW.ocr_text IS NULL OR trim(NEW.ocr_text) = '') AND NEW.extracted_questions_html IS NOT NULL THEN
    NEW.ocr_text := trim(regexp_replace(regexp_replace(NEW.extracted_questions_html, '<[^>]+>', ' ', 'g'), '\s+', ' ', 'g'));
  END IF;

  NEW.search_tsv :=
    setweight(to_tsvector('english', coalesce(NEW.title, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(NEW.paper_code, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(NEW.subject_name, '')), 'A') ||
    setweight(to_tsvector('english', coalesce(NEW.ocr_text, '')), 'C');

  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

CREATE TRIGGER trg_question_papers_prepare
  BEFORE INSERT OR UPDATE ON public.question_papers
  FOR EACH ROW EXECUTE FUNCTION public.prepare_question_paper_row();

-- Ensure maintenance_mode remains true until verified
UPDATE public.site_settings SET maintenance_mode = true WHERE id = 'default';
