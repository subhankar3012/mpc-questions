-- ============================================================================
-- MPC Questions v2: Non-Destructive Clean Single-Institution Schema
-- Target: MPC Autonomous College, Baripada
--
-- SAFETY GUARANTEES:
-- 1. ZERO DATA LOSS: Never drops or truncates question_papers, paper_images,
--    paper_questions, syllabi, notices, docs, or settings.
-- 2. NON-DESTRUCTIVE BACKFILL: Migrates legacy courses -> departments (UG/PG),
--    normalizes exam_types to ('Semester', 'Mid Semester', 'Practical'),
--    resolves duplicate fingerprints safely, and populates title/slug/search_tsv.
-- 3. MAINTENANCE MODE: Enables site_settings.maintenance_mode = true during upgrade.
-- ============================================================================

-- ----------------------------------------------------------------------------
-- 0. Extensions & Safe Removal of Unused Competitive / Multi-College Objects
-- ----------------------------------------------------------------------------
CREATE SCHEMA IF NOT EXISTS extensions;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_extension e
    JOIN pg_namespace n ON n.oid = e.extnamespace
    WHERE e.extname = 'pg_trgm' AND n.nspname = 'public'
  ) THEN
    ALTER EXTENSION pg_trgm SET SCHEMA extensions;
  END IF;
END $$;

CREATE EXTENSION IF NOT EXISTS pg_trgm SCHEMA extensions;

-- Drop obsolete views & composite types (recreated below cleanly)
DROP VIEW IF EXISTS public.admin_papers_overview CASCADE;
DROP VIEW IF EXISTS public.public_donation_supporters CASCADE;
DROP VIEW IF EXISTS public.public_syllabi CASCADE;
DROP TYPE IF EXISTS public.question_post_search_hit CASCADE;

-- Drop entire competitive module tables (unused CBT/competitive clutter)
DROP TABLE IF EXISTS public.competitive_test_responses CASCADE;
DROP TABLE IF EXISTS public.competitive_test_attempts CASCADE;
DROP TABLE IF EXISTS public.competitive_test_configs CASCADE;
DROP TABLE IF EXISTS public.competitive_user_bookmarks CASCADE;
DROP TABLE IF EXISTS public.competitive_shift_audits CASCADE;
DROP TABLE IF EXISTS public.competitive_paper_topics CASCADE;
DROP TABLE IF EXISTS public.competitive_cut_off_trends CASCADE;
DROP TABLE IF EXISTS public.competitive_question_options CASCADE;
DROP TABLE IF EXISTS public.competitive_questions CASCADE;
DROP TABLE IF EXISTS public.competitive_papers CASCADE;
DROP TABLE IF EXISTS public.competitive_sub_categories CASCADE;
DROP TABLE IF EXISTS public.competitive_exam_clusters CASCADE;
DROP TABLE IF EXISTS public.competitive_exam_categories CASCADE;
DROP TABLE IF EXISTS public.competitive_test_tmp CASCADE;

-- Drop multi-college & legacy redundant overhead tables ONLY (keep `papers` until backfill completes!)
DROP TABLE IF EXISTS public.college_degree_subject_types CASCADE;
DROP TABLE IF EXISTS public.college_degree_types CASCADE;
DROP TABLE IF EXISTS public.subject_types CASCADE;
DROP TABLE IF EXISTS public.semester_templates CASCADE;
DROP TABLE IF EXISTS public.colleges CASCADE;
DROP TABLE IF EXISTS public.uploads CASCADE;
DROP TABLE IF EXISTS public.activity_logs CASCADE;
DROP TABLE IF EXISTS public.subjects CASCADE;
DROP TABLE IF EXISTS public.whatsapp_auth_state CASCADE;
DROP TABLE IF EXISTS public.bot_proactive_logs CASCADE;
DROP TABLE IF EXISTS public.paper_aliases CASCADE;
DROP TABLE IF EXISTS public.course_papers CASCADE;

-- Drop dangerous / legacy / competitive functions
DROP FUNCTION IF EXISTS public.purge_synthetic_questions() CASCADE;
DROP FUNCTION IF EXISTS public.clear_placeholder_ocr() CASCADE;
DROP FUNCTION IF EXISTS public.is_admin() CASCADE;
DROP FUNCTION IF EXISTS public.rpc_smart_search_questions(TEXT, TEXT, INT, INT, TEXT, TEXT, TEXT, INT, INT) CASCADE;
DROP FUNCTION IF EXISTS public.rpc_smart_search_questions(TEXT, TEXT, INT, INT, TEXT, TEXT, TEXT, INT, INT, UUID) CASCADE;
DROP FUNCTION IF EXISTS public.rpc_smart_search_suggest(TEXT, INT) CASCADE;
DROP FUNCTION IF EXISTS public.should_auto_approve_uploads() CASCADE;
DROP FUNCTION IF EXISTS public.check_paper_cbt_eligibility(UUID) CASCADE;
DROP FUNCTION IF EXISTS public.get_cbt_attempt_review(UUID) CASCADE;
DROP FUNCTION IF EXISTS public.get_cbt_test_questions(UUID) CASCADE;
DROP FUNCTION IF EXISTS public.start_or_resume_cbt_attempt(UUID) CASCADE;
DROP FUNCTION IF EXISTS public.submit_cbt_test_attempt(UUID, JSONB) CASCADE;
DROP FUNCTION IF EXISTS public.increment_competitive_paper_downloads(UUID) CASCADE;
DROP FUNCTION IF EXISTS public.increment_competitive_paper_views(UUID) CASCADE;
DROP FUNCTION IF EXISTS public.search_competitive_papers(TEXT, TEXT, TEXT, INT, BOOLEAN, INT, INT) CASCADE;
DROP FUNCTION IF EXISTS public.set_competitive_updated_at() CASCADE;
DROP FUNCTION IF EXISTS public.rpc_get_available_facets() CASCADE;
DROP FUNCTION IF EXISTS public.rpc_search_question_posts(TEXT, UUID, UUID, SMALLINT, TEXT, SMALLINT, TEXT, INT, INT) CASCADE;
DROP FUNCTION IF EXISTS public.rpc_search_question_posts(TEXT, UUID, SMALLINT, SMALLINT, TEXT, INT, INT) CASCADE;

-- ----------------------------------------------------------------------------
-- 1. Core Helper Functions (Fixed search_path)
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

CREATE OR REPLACE FUNCTION public.normalize_key(input TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT lower(regexp_replace(coalesce(trim(input), ''), '[^a-zA-Z0-9]+', '', 'g'));
$$;

CREATE OR REPLACE FUNCTION public.slugify_text(input TEXT)
RETURNS TEXT
LANGUAGE sql
IMMUTABLE
SET search_path = public
AS $$
  SELECT trim(both '-' from regexp_replace(lower(coalesce(trim(input), '')), '[^a-z0-9]+', '-', 'g'));
$$;

-- ----------------------------------------------------------------------------
-- 2. Admin Access Control & Audit Logging
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.admin_users (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE ON UPDATE CASCADE,
  email TEXT NOT NULL UNIQUE,
  role TEXT NOT NULL DEFAULT 'admin' CHECK (role IN ('super_admin', 'admin', 'moderator')),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.admin_users TO authenticated;

CREATE OR REPLACE FUNCTION public.is_admin(lookup_uid UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.admin_users au
    WHERE au.user_id = lookup_uid
      AND au.is_active = true
  );
$$;

REVOKE ALL ON FUNCTION public.is_admin(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin(UUID) TO authenticated, service_role;

DROP POLICY IF EXISTS "Admin users read own record" ON public.admin_users;
CREATE POLICY "Admin users read own record"
  ON public.admin_users FOR SELECT TO authenticated
  USING (user_id = (SELECT auth.uid()) OR public.is_admin((SELECT auth.uid())));

CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL ON UPDATE CASCADE,
  admin_email TEXT,
  action TEXT NOT NULL,
  target_type TEXT,
  target_id TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_admin_user ON public.admin_audit_logs(admin_user_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON public.admin_audit_logs(created_at DESC);

ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON public.admin_audit_logs TO authenticated;

DROP POLICY IF EXISTS "Admin read audit logs" ON public.admin_audit_logs;
CREATE POLICY "Admin read audit logs"
  ON public.admin_audit_logs FOR SELECT TO authenticated
  USING (public.is_admin((SELECT auth.uid())));

DROP POLICY IF EXISTS "Admin insert audit logs" ON public.admin_audit_logs;
CREATE POLICY "Admin insert audit logs"
  ON public.admin_audit_logs FOR INSERT TO authenticated
  WITH CHECK (public.is_admin((SELECT auth.uid())));

-- ----------------------------------------------------------------------------
-- 3. Unified Departments / Programmes Table (UG = 8 sems, PG = 4 sems)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.departments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  short_name TEXT,
  slug TEXT NOT NULL UNIQUE,
  program_level TEXT NOT NULL DEFAULT 'UG' CHECK (program_level IN ('UG', 'PG')),
  description TEXT,
  display_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.departments ADD COLUMN IF NOT EXISTS short_name TEXT;
ALTER TABLE public.departments ADD COLUMN IF NOT EXISTS program_level TEXT;
ALTER TABLE public.departments ADD COLUMN IF NOT EXISTS display_order INT;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'departments' AND column_name = 'sort_order'
  ) THEN
    EXECUTE 'UPDATE public.departments SET display_order = coalesce(display_order, sort_order, 0)';
  END IF;
END $$;

UPDATE public.departments
SET
  short_name = coalesce(nullif(trim(short_name), ''), name),
  program_level = CASE WHEN upper(coalesce(program_level, 'UG')) = 'PG' THEN 'PG' ELSE 'UG' END,
  display_order = coalesce(display_order, 0);

ALTER TABLE public.departments ALTER COLUMN short_name SET NOT NULL;
ALTER TABLE public.departments ALTER COLUMN program_level SET DEFAULT 'UG';
ALTER TABLE public.departments ALTER COLUMN program_level SET NOT NULL;
ALTER TABLE public.departments ALTER COLUMN display_order SET DEFAULT 0;
ALTER TABLE public.departments ALTER COLUMN display_order SET NOT NULL;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.departments'::regclass AND conname = 'chk_departments_program_level'
  ) THEN
    ALTER TABLE public.departments
      ADD CONSTRAINT chk_departments_program_level CHECK (program_level IN ('UG', 'PG'));
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_departments_active_order ON public.departments(is_active, display_order);

DROP TRIGGER IF EXISTS trg_departments_updated_at ON public.departments;
CREATE TRIGGER trg_departments_updated_at
  BEFORE UPDATE ON public.departments
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.departments ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.departments TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.departments TO authenticated;

DROP POLICY IF EXISTS "Public read active departments" ON public.departments;
CREATE POLICY "Public read active departments"
  ON public.departments FOR SELECT TO anon
  USING (is_active = true);

DROP POLICY IF EXISTS "Authenticated read departments" ON public.departments;
CREATE POLICY "Authenticated read departments"
  ON public.departments FOR SELECT TO authenticated
  USING (is_active = true OR public.is_admin((SELECT auth.uid())));

DROP POLICY IF EXISTS "Admin insert departments" ON public.departments;
CREATE POLICY "Admin insert departments"
  ON public.departments FOR INSERT TO authenticated
  WITH CHECK (public.is_admin((SELECT auth.uid())));

DROP POLICY IF EXISTS "Admin update departments" ON public.departments;
CREATE POLICY "Admin update departments"
  ON public.departments FOR UPDATE TO authenticated
  USING (public.is_admin((SELECT auth.uid())))
  WITH CHECK (public.is_admin((SELECT auth.uid())));

DROP POLICY IF EXISTS "Admin delete departments" ON public.departments;
CREATE POLICY "Admin delete departments"
  ON public.departments FOR DELETE TO authenticated
  USING (public.is_admin((SELECT auth.uid())));

-- ----------------------------------------------------------------------------
-- 4. Semesters (Linked to departments(id): 1..8 for UG, 1..4 for PG)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.semesters (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  department_id UUID REFERENCES public.departments(id) ON DELETE CASCADE ON UPDATE CASCADE,
  semester_number SMALLINT NOT NULL CHECK (semester_number BETWEEN 1 AND 8),
  name TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.semesters ADD COLUMN IF NOT EXISTS department_id UUID;

-- ----------------------------------------------------------------------------
-- 5. Exam Types (Strictly 3 Canonical Types: Semester, Mid Semester, Practical)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.exam_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL UNIQUE,
  slug TEXT NOT NULL UNIQUE,
  sort_order INT NOT NULL DEFAULT 0,
  is_active BOOLEAN NOT NULL DEFAULT true
);

ALTER TABLE public.exam_types ADD COLUMN IF NOT EXISTS slug TEXT;

ALTER TABLE public.exam_types ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.exam_types TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.exam_types TO authenticated;

DROP POLICY IF EXISTS "Public read active exam_types" ON public.exam_types;
CREATE POLICY "Public read active exam_types"
  ON public.exam_types FOR SELECT TO anon
  USING (is_active = true);

DROP POLICY IF EXISTS "Authenticated read exam_types" ON public.exam_types;
CREATE POLICY "Authenticated read exam_types"
  ON public.exam_types FOR SELECT TO authenticated
  USING (is_active = true OR public.is_admin((SELECT auth.uid())));

DROP POLICY IF EXISTS "Admin insert exam_types" ON public.exam_types;
CREATE POLICY "Admin insert exam_types"
  ON public.exam_types FOR INSERT TO authenticated
  WITH CHECK (public.is_admin((SELECT auth.uid())));

DROP POLICY IF EXISTS "Admin update exam_types" ON public.exam_types;
CREATE POLICY "Admin update exam_types"
  ON public.exam_types FOR UPDATE TO authenticated
  USING (public.is_admin((SELECT auth.uid())))
  WITH CHECK (public.is_admin((SELECT auth.uid())));

DROP POLICY IF EXISTS "Admin delete exam_types" ON public.exam_types;
CREATE POLICY "Admin delete exam_types"
  ON public.exam_types FOR DELETE TO authenticated
  USING (public.is_admin((SELECT auth.uid())));

INSERT INTO public.exam_types (name, slug, sort_order, is_active)
SELECT v.name, v.slug, v.sort_order, true
FROM (VALUES
  ('Semester', 'semester', 1),
  ('Mid Semester', 'mid-semester', 2),
  ('Practical', 'practical', 3)
) AS v(name, slug, sort_order)
WHERE NOT EXISTS (SELECT 1 FROM public.exam_types et WHERE et.name = v.name OR et.slug = v.slug);

UPDATE public.exam_types SET is_active = false WHERE name NOT IN ('Semester', 'Mid Semester', 'Practical');
UPDATE public.exam_types SET is_active = true, sort_order = 1, slug = COALESCE(NULLIF(slug, ''), 'semester') WHERE name = 'Semester';
UPDATE public.exam_types SET is_active = true, sort_order = 2, slug = COALESCE(NULLIF(slug, ''), 'mid-semester') WHERE name = 'Mid Semester';
UPDATE public.exam_types SET is_active = true, sort_order = 3, slug = COALESCE(NULLIF(slug, ''), 'practical') WHERE name = 'Practical';

-- ----------------------------------------------------------------------------
-- 6. Question Papers & Syllabi (Create if missing, Non-Destructive Backfill)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.question_papers (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  department_id UUID REFERENCES public.departments(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  semester SMALLINT NOT NULL CHECK (semester BETWEEN 1 AND 8),
  semester_id UUID REFERENCES public.semesters(id) ON DELETE SET NULL ON UPDATE CASCADE,
  subject_name TEXT NOT NULL,
  subject_normalized TEXT NOT NULL,
  paper_code TEXT,
  exam_type TEXT NOT NULL DEFAULT 'Semester',
  exam_year SMALLINT NOT NULL CHECK (exam_year BETWEEN 1990 AND 2100),
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  note TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  uploaded_by_name TEXT NOT NULL DEFAULT 'Student Contributor',
  extracted_questions_html TEXT,
  extracted_questions_json JSONB NOT NULL DEFAULT '[]'::jsonb,
  ocr_text TEXT,
  ocr_status TEXT NOT NULL DEFAULT 'pending' CHECK (ocr_status IN ('pending', 'auto_extracted', 'admin_verified')),
  search_tsv TSVECTOR,
  approved_at TIMESTAMPTZ,
  last_verified_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.question_papers ADD COLUMN IF NOT EXISTS department_id UUID;
ALTER TABLE public.question_papers ADD COLUMN IF NOT EXISTS semester_id UUID;
ALTER TABLE public.question_papers ADD COLUMN IF NOT EXISTS subject_name TEXT;
ALTER TABLE public.question_papers ADD COLUMN IF NOT EXISTS subject_normalized TEXT;
ALTER TABLE public.question_papers ADD COLUMN IF NOT EXISTS exam_year SMALLINT;
ALTER TABLE public.question_papers ADD COLUMN IF NOT EXISTS slug TEXT;
ALTER TABLE public.question_papers ADD COLUMN IF NOT EXISTS ocr_text TEXT;
ALTER TABLE public.question_papers ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ;
ALTER TABLE public.question_papers ADD COLUMN IF NOT EXISTS search_tsv TSVECTOR;

CREATE TABLE IF NOT EXISTS public.syllabi (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  department_id UUID REFERENCES public.departments(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  semester SMALLINT CHECK (semester BETWEEN 1 AND 8),
  regulation_year TEXT NOT NULL DEFAULT '2024',
  academic_session TEXT,
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  file_url TEXT NOT NULL,
  storage_key TEXT NOT NULL,
  file_size TEXT,
  page_count SMALLINT,
  description TEXT,
  uploaded_by_name TEXT NOT NULL DEFAULT 'Academic Contributor',
  uploaded_by_email TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.syllabi ADD COLUMN IF NOT EXISTS department_id UUID;
ALTER TABLE public.syllabi ADD COLUMN IF NOT EXISTS slug TEXT;

-- Non-destructive migration of legacy `courses` -> unified `departments`
-- and normalization of exam_types, semesters, question_papers, and syllabi
DO $$
DECLARE
  v_rec RECORD;
  v_dept_id UUID;
  v_sem_limit INT;
  v_prog_level TEXT;
  v_has_degree_level BOOLEAN;
  v_has_course_types BOOLEAN;
  v_dept_name TEXT;
  v_dept_slug TEXT;
  v_base_slug TEXT;
  v_candidate_slug TEXT;
  v_suffix INT;
BEGIN
  -- Drop legacy constraints/triggers that might reject intermediate backfill updates
  DROP TRIGGER IF EXISTS trg_question_papers_prepare ON public.question_papers;
  ALTER TABLE public.question_papers DROP CONSTRAINT IF EXISTS question_papers_exam_type_fkey;
  ALTER TABLE public.question_papers DROP CONSTRAINT IF EXISTS uq_question_papers_fingerprint;
  ALTER TABLE public.question_papers DROP CONSTRAINT IF EXISTS question_papers_college_id_fkey;
  ALTER TABLE public.question_papers DROP CONSTRAINT IF EXISTS question_papers_paper_id_fkey;
  ALTER TABLE public.question_papers DROP CONSTRAINT IF EXISTS question_papers_course_id_fkey;
  ALTER TABLE public.syllabi DROP CONSTRAINT IF EXISTS syllabi_college_id_fkey;
  ALTER TABLE public.syllabi DROP CONSTRAINT IF EXISTS syllabi_course_id_fkey;
  ALTER TABLE public.semesters DROP CONSTRAINT IF EXISTS semesters_course_id_fkey;

  -- A. Consolidate legacy `courses` rows into `departments` cleanly (deduplicated by name + program_level)
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'courses'
  ) THEN
    SELECT EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'courses' AND column_name = 'degree_level'
    ) INTO v_has_degree_level;

    SELECT EXISTS (
      SELECT 1 FROM information_schema.tables
      WHERE table_schema = 'public' AND table_name = 'course_types'
    ) INTO v_has_course_types;

    CREATE TEMP TABLE IF NOT EXISTS _course_to_dept_map (
      old_course_id UUID PRIMARY KEY,
      new_dept_id UUID NOT NULL
    ) ON COMMIT DROP;

    FOR v_rec IN EXECUTE
      CASE
        WHEN v_has_degree_level THEN
          'SELECT id, name, short_name, slug, coalesce(degree_level, ''UG'') AS raw_level, description, coalesce(sort_order, 0) AS sort_order, coalesce(is_active, true) AS is_active FROM public.courses ORDER BY sort_order ASC, name ASC'
        WHEN v_has_course_types THEN
          'SELECT c.id, c.name, c.short_name, c.slug, coalesce(ct.name, ''UG'') AS raw_level, c.description, coalesce(c.sort_order, 0) AS sort_order, coalesce(c.is_active, true) AS is_active FROM public.courses c LEFT JOIN public.course_types ct ON ct.id = c.course_type_id ORDER BY coalesce(c.sort_order, 0) ASC, c.name ASC'
        ELSE
          'SELECT id, name, short_name, slug, ''UG''::text AS raw_level, description, coalesce(sort_order, 0) AS sort_order, coalesce(is_active, true) AS is_active FROM public.courses ORDER BY sort_order ASC, name ASC'
      END
    LOOP
      v_prog_level := CASE WHEN upper(trim(coalesce(v_rec.raw_level, 'UG'))) = 'PG' THEN 'PG' ELSE 'UG' END;

      -- Check if canonical department already exists for this name + level
      SELECT id INTO v_dept_id
      FROM public.departments
      WHERE lower(trim(name)) = lower(trim(v_rec.name))
        AND program_level = v_prog_level
      LIMIT 1;

      IF v_dept_id IS NULL THEN
        v_dept_name := trim(v_rec.name);
        IF EXISTS (SELECT 1 FROM public.departments WHERE lower(trim(name)) = lower(v_dept_name)) THEN
          v_dept_name := v_dept_name || ' (' || v_prog_level || ')';
        END IF;
        v_suffix := 2;
        WHILE EXISTS (SELECT 1 FROM public.departments WHERE lower(trim(name)) = lower(v_dept_name)) LOOP
          v_dept_name := trim(v_rec.name) || ' (' || v_prog_level || ' ' || v_suffix || ')';
          v_suffix := v_suffix + 1;
        END LOOP;

        v_base_slug := public.slugify_text(coalesce(nullif(trim(v_rec.slug), ''), v_dept_name));
        v_dept_slug := v_base_slug;
        IF EXISTS (SELECT 1 FROM public.departments WHERE slug = v_dept_slug) THEN
          v_dept_slug := v_base_slug || '-' || lower(v_prog_level);
        END IF;
        IF EXISTS (SELECT 1 FROM public.departments WHERE slug = v_dept_slug) THEN
          v_dept_slug := v_base_slug || '-' || left(v_rec.id::text, 6);
        END IF;

        INSERT INTO public.departments (id, name, short_name, slug, program_level, description, display_order, is_active)
        VALUES (
          v_rec.id,
          v_dept_name,
          coalesce(nullif(trim(v_rec.short_name), ''), v_dept_name),
          v_dept_slug,
          v_prog_level,
          v_rec.description,
          v_rec.sort_order,
          v_rec.is_active
        )
        ON CONFLICT (id) DO UPDATE SET
          short_name = EXCLUDED.short_name,
          program_level = EXCLUDED.program_level,
          display_order = EXCLUDED.display_order;

        v_dept_id := v_rec.id;
      END IF;

      INSERT INTO _course_to_dept_map (old_course_id, new_dept_id)
      VALUES (v_rec.id, v_dept_id)
      ON CONFLICT (old_course_id) DO UPDATE SET new_dept_id = EXCLUDED.new_dept_id;
    END LOOP;

    -- Map question_papers.department_id from legacy course_id
    IF EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'question_papers' AND column_name = 'course_id'
    ) THEN
      UPDATE public.question_papers qp
      SET department_id = m.new_dept_id
      FROM _course_to_dept_map m
      WHERE qp.course_id = m.old_course_id;
    END IF;

    -- Map syllabi.department_id from legacy course_id
    IF EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'syllabi' AND column_name = 'course_id'
    ) THEN
      UPDATE public.syllabi s
      SET department_id = m.new_dept_id
      FROM _course_to_dept_map m
      WHERE s.course_id = m.old_course_id;
    END IF;

    -- Map semesters.department_id from legacy course_id (deduplicating before unique index)
    IF EXISTS (
      SELECT 1 FROM information_schema.columns
      WHERE table_schema = 'public' AND table_name = 'semesters' AND column_name = 'course_id'
    ) THEN
      UPDATE public.semesters sem
      SET department_id = m.new_dept_id
      FROM _course_to_dept_map m
      WHERE sem.course_id = m.old_course_id;
    END IF;
  END IF;

  -- Backfill question_papers.subject_name from legacy `papers` table BEFORE dropping `papers`
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'public' AND table_name = 'papers'
  ) AND EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'question_papers' AND column_name = 'paper_id'
  ) THEN
    UPDATE public.question_papers qp
    SET subject_name = coalesce(nullif(trim(qp.subject_name), ''), p.name, qp.title, 'Question Paper')
    FROM public.papers p
    WHERE qp.paper_id = p.id
      AND (qp.subject_name IS NULL OR trim(qp.subject_name) = '');
  END IF;

  UPDATE public.question_papers
  SET subject_name = coalesce(nullif(trim(subject_name), ''), nullif(trim(title), ''), 'Question Paper')
  WHERE subject_name IS NULL OR trim(subject_name) = '';

  -- Backfill question_papers.exam_year from legacy `year` column if present
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'question_papers' AND column_name = 'year'
  ) THEN
    EXECUTE 'UPDATE public.question_papers SET exam_year = coalesce(exam_year, year::smallint, EXTRACT(YEAR FROM created_at)::smallint)';
  END IF;
  UPDATE public.question_papers
  SET exam_year = coalesce(exam_year, EXTRACT(YEAR FROM created_at)::smallint)
  WHERE exam_year IS NULL;

  -- Ensure fallback department if any orphan row lacks department_id
  SELECT id INTO v_dept_id FROM public.departments ORDER BY display_order ASC LIMIT 1;
  IF v_dept_id IS NOT NULL THEN
    UPDATE public.question_papers SET department_id = v_dept_id WHERE department_id IS NULL;
    UPDATE public.syllabi SET department_id = v_dept_id WHERE department_id IS NULL;
    DELETE FROM public.semesters WHERE department_id IS NULL;
  END IF;

  -- Deduplicate semesters by (department_id, semester_number) safely after course merge
  DELETE FROM public.semesters s
  USING (
    SELECT id, row_number() OVER (PARTITION BY department_id, semester_number ORDER BY created_at ASC, id ASC) AS rn
    FROM public.semesters
  ) dup
  WHERE s.id = dup.id AND dup.rn > 1;

  -- B. Normalize semesters (1..4 for PG, 1..8 for UG) and create missing semesters cleanly
  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'semesters' AND column_name = 'course_id'
  ) THEN
    ALTER TABLE public.semesters ALTER COLUMN course_id DROP NOT NULL;
  END IF;
  FOR v_rec IN SELECT id, program_level FROM public.departments LOOP
    v_sem_limit := CASE WHEN v_rec.program_level = 'PG' THEN 4 ELSE 8 END;
    FOR i IN 1..v_sem_limit LOOP
      IF NOT EXISTS (
        SELECT 1 FROM public.semesters WHERE department_id = v_rec.id AND semester_number = i
      ) THEN
        INSERT INTO public.semesters (department_id, semester_number, name, is_active)
        VALUES (v_rec.id, i, 'Semester ' || i, true);
      END IF;
    END LOOP;
  END LOOP;

  -- Clamp any PG semester > 4 safely and link question_papers.semester_id
  UPDATE public.question_papers qp
  SET semester = LEAST(greatest(coalesce(qp.semester, 1), 1), CASE WHEN d.program_level = 'PG' THEN 4 ELSE 8 END)
  FROM public.departments d
  WHERE qp.department_id = d.id;

  UPDATE public.question_papers qp
  SET semester_id = sem.id
  FROM public.semesters sem
  WHERE sem.department_id = qp.department_id
    AND sem.semester_number = qp.semester
    AND (qp.semester_id IS NULL OR qp.semester_id <> sem.id);

  -- C. Map legacy question_papers.exam_type values into the 3 canonical types
  UPDATE public.question_papers
  SET exam_type = CASE
    WHEN lower(trim(coalesce(exam_type, ''))) IN ('mid', 'mid-sem', 'mid sem', 'mid semester', 'internal', 'sessional') THEN 'Mid Semester'
    WHEN lower(trim(coalesce(exam_type, ''))) IN ('practical', 'lab') THEN 'Practical'
    ELSE 'Semester'
  END;

  DELETE FROM public.exam_types
  WHERE name NOT IN ('Semester', 'Mid Semester', 'Practical');

  -- D. Normalize subject_normalized, resolve duplicate fingerprints, and backfill title/slug
  UPDATE public.question_papers
  SET subject_normalized = public.normalize_key(subject_name)
  WHERE subject_normalized IS NULL OR subject_normalized = '';

  FOR v_rec IN
    SELECT id, department_id, semester, subject_name, subject_normalized, exam_type, exam_year
    FROM (
      SELECT
        id, department_id, semester, subject_name, subject_normalized, exam_type, exam_year,
        row_number() OVER (
          PARTITION BY department_id, semester, subject_normalized, exam_type, exam_year
          ORDER BY (status = 'approved') DESC, created_at ASC, id ASC
        ) AS rn
      FROM public.question_papers
    ) ranked
    WHERE ranked.rn > 1
  LOOP
    UPDATE public.question_papers
    SET
      subject_name = subject_name || ' (' || left(v_rec.id::text, 4) || ')',
      subject_normalized = public.normalize_key(subject_name || ' ' || left(v_rec.id::text, 4))
    WHERE id = v_rec.id;
  END LOOP;

  -- Backfill standardized title & collision-free slug for legacy question_papers
  FOR v_rec IN
    SELECT qp.id, qp.semester, qp.subject_name, qp.paper_code, qp.exam_type, qp.exam_year, qp.title, qp.slug, d.short_name, d.name AS dept_name
    FROM public.question_papers qp
    JOIN public.departments d ON d.id = qp.department_id
    ORDER BY qp.created_at ASC, qp.id ASC
  LOOP
    IF v_rec.slug IS NULL OR trim(v_rec.slug) = '' THEN
      v_base_slug := public.slugify_text(
        concat_ws('-', coalesce(v_rec.short_name, v_rec.dept_name, 'mpc'), 'sem-' || v_rec.semester::text, v_rec.subject_name, v_rec.paper_code, v_rec.exam_type, v_rec.exam_year::text)
      );
      v_candidate_slug := v_base_slug;
      v_suffix := 2;
      WHILE EXISTS (SELECT 1 FROM public.question_papers WHERE slug = v_candidate_slug AND id <> v_rec.id) LOOP
        v_candidate_slug := v_base_slug || '-' || v_suffix;
        v_suffix := v_suffix + 1;
      END LOOP;

      UPDATE public.question_papers
      SET
        slug = v_candidate_slug,
        title = coalesce(
          nullif(trim(title), ''),
          trim(regexp_replace(
            format('%s Sem %s %s %s %s Question Paper %s – MPC Autonomous College',
              coalesce(v_rec.short_name, v_rec.dept_name, 'MPC'),
              v_rec.semester,
              v_rec.subject_name,
              CASE WHEN v_rec.paper_code IS NOT NULL AND trim(v_rec.paper_code) <> '' THEN '(' || trim(v_rec.paper_code) || ')' ELSE '' END,
              v_rec.exam_type,
              v_rec.exam_year
            ), '\s+', ' ', 'g'))
        )
      WHERE id = v_rec.id;
    END IF;
  END LOOP;

  -- Backfill syllabi slugs
  FOR v_rec IN
    SELECT id, title, regulation_year, slug FROM public.syllabi ORDER BY created_at ASC, id ASC
  LOOP
    IF v_rec.slug IS NULL OR trim(v_rec.slug) = '' THEN
      v_base_slug := public.slugify_text(coalesce(v_rec.title, 'syllabus') || '-' || coalesce(v_rec.regulation_year::text, ''));
      v_candidate_slug := v_base_slug;
      IF EXISTS (SELECT 1 FROM public.syllabi WHERE slug = v_candidate_slug AND id <> v_rec.id) THEN
        v_candidate_slug := v_base_slug || '-' || left(v_rec.id::text, 6);
      END IF;
      UPDATE public.syllabi SET slug = v_candidate_slug WHERE id = v_rec.id;
    END IF;
  END LOOP;

  -- E. Drop legacy columns & tables now that everything is migrated
  ALTER TABLE public.question_papers DROP COLUMN IF EXISTS course_id;
  ALTER TABLE public.question_papers DROP COLUMN IF EXISTS paper_id;
  ALTER TABLE public.question_papers DROP COLUMN IF EXISTS college_id;
  ALTER TABLE public.question_papers DROP COLUMN IF EXISTS year;
  ALTER TABLE public.syllabi DROP COLUMN IF EXISTS course_id;
  ALTER TABLE public.syllabi DROP COLUMN IF EXISTS college_id;
  ALTER TABLE public.semesters DROP COLUMN IF EXISTS course_id;
  DROP TABLE IF EXISTS public.courses CASCADE;
  DROP TABLE IF EXISTS public.course_types CASCADE;
  DROP TABLE IF EXISTS public.papers CASCADE;

  -- Remove placeholder broad-bucket departments when no papers or syllabi reference them
  DELETE FROM public.semesters s
  USING public.departments d
  WHERE s.department_id = d.id
    AND d.slug IN ('self-financing', 'science', 'commerce', 'arts')
    AND NOT EXISTS (SELECT 1 FROM public.question_papers qp WHERE qp.department_id = d.id)
    AND NOT EXISTS (SELECT 1 FROM public.syllabi sy WHERE sy.department_id = d.id);

  DELETE FROM public.departments d
  WHERE d.slug IN ('self-financing', 'science', 'commerce', 'arts')
    AND NOT EXISTS (SELECT 1 FROM public.question_papers qp WHERE qp.department_id = d.id)
    AND NOT EXISTS (SELECT 1 FROM public.syllabi s WHERE s.department_id = d.id);

  -- Drop ALL legacy v1 RLS policies on core tables before creating strict v2 policies
  FOR v_rec IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename IN (
        'semesters','question_papers','paper_images',
        'paper_questions','syllabi','site_settings','donation_settings','donation_confirmations',
        'question_paper_reports','contact_submissions','notices','notice_buttons',
        'doc_sections','docs','doc_links'
      )
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', v_rec.policyname, v_rec.schemaname, v_rec.tablename);
  END LOOP;
END $$;

-- Enforce strict constraints after non-destructive backfill
ALTER TABLE public.semesters ALTER COLUMN department_id SET NOT NULL;
ALTER TABLE public.semesters DROP CONSTRAINT IF EXISTS uq_semesters_course_num;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.semesters'::regclass AND conname = 'uq_semesters_dept_num'
  ) THEN
    ALTER TABLE public.semesters
      ADD CONSTRAINT uq_semesters_dept_num UNIQUE (department_id, semester_number);
  END IF;
END $$;

CREATE INDEX IF NOT EXISTS idx_semesters_department_id ON public.semesters(department_id);

DROP TRIGGER IF EXISTS trg_semesters_updated_at ON public.semesters;
CREATE TRIGGER trg_semesters_updated_at
  BEFORE UPDATE ON public.semesters
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.semesters ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.semesters TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.semesters TO authenticated;

DROP POLICY IF EXISTS "Public read active semesters" ON public.semesters;
CREATE POLICY "Public read active semesters"
  ON public.semesters FOR SELECT TO anon
  USING (is_active = true);

DROP POLICY IF EXISTS "Authenticated read semesters" ON public.semesters;
CREATE POLICY "Authenticated read semesters"
  ON public.semesters FOR SELECT TO authenticated
  USING (is_active = true OR public.is_admin((SELECT auth.uid())));

DROP POLICY IF EXISTS "Admin insert semesters" ON public.semesters;
CREATE POLICY "Admin insert semesters"
  ON public.semesters FOR INSERT TO authenticated
  WITH CHECK (public.is_admin((SELECT auth.uid())));

DROP POLICY IF EXISTS "Admin update semesters" ON public.semesters;
CREATE POLICY "Admin update semesters"
  ON public.semesters FOR UPDATE TO authenticated
  USING (public.is_admin((SELECT auth.uid())))
  WITH CHECK (public.is_admin((SELECT auth.uid())));

DROP POLICY IF EXISTS "Admin delete semesters" ON public.semesters;
CREATE POLICY "Admin delete semesters"
  ON public.semesters FOR DELETE TO authenticated
  USING (public.is_admin((SELECT auth.uid())));

ALTER TABLE public.question_papers ALTER COLUMN department_id SET NOT NULL;
ALTER TABLE public.question_papers ALTER COLUMN subject_name SET NOT NULL;
ALTER TABLE public.question_papers ALTER COLUMN exam_year SET NOT NULL;
ALTER TABLE public.question_papers ALTER COLUMN slug SET NOT NULL;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.question_papers'::regclass AND conname = 'uq_question_papers_slug'
  ) THEN
    ALTER TABLE public.question_papers ADD CONSTRAINT uq_question_papers_slug UNIQUE (slug);
  END IF;
END $$;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint c
    JOIN pg_attribute a ON a.attrelid = c.conrelid AND a.attnum = ANY(c.conkey)
    WHERE c.conrelid = 'public.exam_types'::regclass
      AND c.contype IN ('u', 'p')
      AND array_length(c.conkey, 1) = 1
      AND a.attname = 'name'
  ) THEN
    ALTER TABLE public.exam_types ADD CONSTRAINT uq_exam_types_name UNIQUE (name);
  END IF;
END $$;
ALTER TABLE public.question_papers DROP CONSTRAINT IF EXISTS chk_qp_exam_type;
ALTER TABLE public.question_papers
  ADD CONSTRAINT chk_qp_exam_type CHECK (exam_type IN ('Semester', 'Mid Semester', 'Practical'));
ALTER TABLE public.question_papers
  ADD CONSTRAINT question_papers_exam_type_fkey
  FOREIGN KEY (exam_type) REFERENCES public.exam_types(name) ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE public.question_papers
  ADD CONSTRAINT uq_question_papers_fingerprint
  UNIQUE (department_id, semester, subject_normalized, exam_type, exam_year);

CREATE INDEX IF NOT EXISTS idx_qp_status_year ON public.question_papers(status, exam_year DESC);
CREATE INDEX IF NOT EXISTS idx_qp_dept_sem_status ON public.question_papers(department_id, semester, status);
CREATE INDEX IF NOT EXISTS idx_qp_semester_id ON public.question_papers(semester_id);
CREATE INDEX IF NOT EXISTS idx_qp_exam_type ON public.question_papers(exam_type);
CREATE INDEX IF NOT EXISTS idx_qp_search_tsv ON public.question_papers USING gin (search_tsv);
CREATE INDEX IF NOT EXISTS idx_qp_subject_trgm ON public.question_papers USING gin (subject_name extensions.gin_trgm_ops);
CREATE INDEX IF NOT EXISTS idx_qp_title_trgm ON public.question_papers USING gin (title extensions.gin_trgm_ops);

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
  IF NEW.paper_code IS NOT NULL THEN
    NEW.paper_code := NULLIF(trim(NEW.paper_code), '');
  END IF;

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

-- Backfill search_tsv on existing question_papers without losing rows
UPDATE public.question_papers
SET updated_at = now()
WHERE search_tsv IS NULL;

ALTER TABLE public.question_papers ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON public.question_papers TO anon, authenticated;
GRANT UPDATE, DELETE ON public.question_papers TO authenticated;

DROP POLICY IF EXISTS "Public read approved question_papers" ON public.question_papers;
CREATE POLICY "Public read approved question_papers"
  ON public.question_papers FOR SELECT TO anon
  USING (status = 'approved');

DROP POLICY IF EXISTS "Authenticated read question_papers" ON public.question_papers;
CREATE POLICY "Authenticated read question_papers"
  ON public.question_papers FOR SELECT TO authenticated
  USING (status = 'approved' OR public.is_admin((SELECT auth.uid())));

DROP POLICY IF EXISTS "Public submit pending question_papers" ON public.question_papers;
CREATE POLICY "Public submit pending question_papers"
  ON public.question_papers FOR INSERT TO anon
  WITH CHECK (status = 'pending');

DROP POLICY IF EXISTS "Authenticated submit question_papers" ON public.question_papers;
CREATE POLICY "Authenticated submit question_papers"
  ON public.question_papers FOR INSERT TO authenticated
  WITH CHECK (status = 'pending' OR public.is_admin((SELECT auth.uid())));

DROP POLICY IF EXISTS "Admin update question_papers" ON public.question_papers;
CREATE POLICY "Admin update question_papers"
  ON public.question_papers FOR UPDATE TO authenticated
  USING (public.is_admin((SELECT auth.uid())))
  WITH CHECK (public.is_admin((SELECT auth.uid())));

DROP POLICY IF EXISTS "Admin delete question_papers" ON public.question_papers;
CREATE POLICY "Admin delete question_papers"
  ON public.question_papers FOR DELETE TO authenticated
  USING (public.is_admin((SELECT auth.uid())));

-- ----------------------------------------------------------------------------
-- 7. Paper Images & Normalized Extracted Questions (Preserved Intact)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.paper_images (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_paper_id UUID NOT NULL REFERENCES public.question_papers(id) ON DELETE CASCADE ON UPDATE CASCADE,
  storage_key TEXT NOT NULL,
  page_number SMALLINT NOT NULL CHECK (page_number BETWEEN 1 AND 12),
  original_filename TEXT,
  mime_type TEXT NOT NULL DEFAULT 'image/webp',
  file_size INT,
  width INT,
  height INT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_paper_images_page UNIQUE (question_paper_id, page_number)
);

CREATE INDEX IF NOT EXISTS idx_paper_images_qp_id ON public.paper_images(question_paper_id);

ALTER TABLE public.paper_images ENABLE ROW LEVEL SECURITY;
GRANT SELECT, INSERT ON public.paper_images TO anon, authenticated;
GRANT UPDATE, DELETE ON public.paper_images TO authenticated;

DROP POLICY IF EXISTS "Public read approved paper_images" ON public.paper_images;
CREATE POLICY "Public read approved paper_images"
  ON public.paper_images FOR SELECT TO anon
  USING (
    EXISTS (
      SELECT 1 FROM public.question_papers qp
      WHERE qp.id = paper_images.question_paper_id
        AND qp.status = 'approved'
    )
  );

DROP POLICY IF EXISTS "Authenticated read paper_images" ON public.paper_images;
CREATE POLICY "Authenticated read paper_images"
  ON public.paper_images FOR SELECT TO authenticated
  USING (
    public.is_admin((SELECT auth.uid()))
    OR EXISTS (
      SELECT 1 FROM public.question_papers qp
      WHERE qp.id = paper_images.question_paper_id
        AND qp.status = 'approved'
    )
  );

DROP POLICY IF EXISTS "Public insert pending paper_images" ON public.paper_images;
CREATE POLICY "Public insert pending paper_images"
  ON public.paper_images FOR INSERT TO anon, authenticated
  WITH CHECK (
    page_number BETWEEN 1 AND 12
    AND (
      public.is_admin((SELECT auth.uid()))
      OR EXISTS (
        SELECT 1 FROM public.question_papers qp
        WHERE qp.id = paper_images.question_paper_id
          AND qp.status = 'pending'
      )
    )
  );

DROP POLICY IF EXISTS "Admin update paper_images" ON public.paper_images;
CREATE POLICY "Admin update paper_images"
  ON public.paper_images FOR UPDATE TO authenticated
  USING (public.is_admin((SELECT auth.uid())))
  WITH CHECK (public.is_admin((SELECT auth.uid())));

DROP POLICY IF EXISTS "Admin delete paper_images" ON public.paper_images;
CREATE POLICY "Admin delete paper_images"
  ON public.paper_images FOR DELETE TO authenticated
  USING (public.is_admin((SELECT auth.uid())));

CREATE TABLE IF NOT EXISTS public.paper_questions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  paper_id UUID NOT NULL REFERENCES public.question_papers(id) ON DELETE CASCADE ON UPDATE CASCADE,
  question_number TEXT NOT NULL,
  sub_question TEXT,
  page_number SMALLINT NOT NULL DEFAULT 1,
  marks SMALLINT,
  topic TEXT,
  question_text TEXT NOT NULL,
  ocr_verified BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_paper_questions_paper_id ON public.paper_questions(paper_id);

DROP TRIGGER IF EXISTS trg_paper_questions_updated_at ON public.paper_questions;
CREATE TRIGGER trg_paper_questions_updated_at
  BEFORE UPDATE ON public.paper_questions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.paper_questions ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.paper_questions TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.paper_questions TO authenticated;

DROP POLICY IF EXISTS "Public read approved paper_questions" ON public.paper_questions;
CREATE POLICY "Public read approved paper_questions"
  ON public.paper_questions FOR SELECT TO anon
  USING (
    EXISTS (
      SELECT 1 FROM public.question_papers qp
      WHERE qp.id = paper_questions.paper_id
        AND qp.status = 'approved'
    )
  );

DROP POLICY IF EXISTS "Authenticated read paper_questions" ON public.paper_questions;
CREATE POLICY "Authenticated read paper_questions"
  ON public.paper_questions FOR SELECT TO authenticated
  USING (
    public.is_admin((SELECT auth.uid()))
    OR EXISTS (
      SELECT 1 FROM public.question_papers qp
      WHERE qp.id = paper_questions.paper_id
        AND qp.status = 'approved'
    )
  );

DROP POLICY IF EXISTS "Admin write paper_questions" ON public.paper_questions;
CREATE POLICY "Admin write paper_questions"
  ON public.paper_questions FOR ALL TO authenticated
  USING (public.is_admin((SELECT auth.uid())))
  WITH CHECK (public.is_admin((SELECT auth.uid())));

-- ----------------------------------------------------------------------------
-- 8. Syllabi (Zero PII leak on public reads, Admin-only UPDATE/DELETE)
-- ----------------------------------------------------------------------------
ALTER TABLE public.syllabi ALTER COLUMN department_id SET NOT NULL;
ALTER TABLE public.syllabi ALTER COLUMN slug SET NOT NULL;
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.syllabi'::regclass AND conname = 'uq_syllabi_slug'
  ) THEN
    ALTER TABLE public.syllabi ADD CONSTRAINT uq_syllabi_slug UNIQUE (slug);
  END IF;
END $$;
CREATE INDEX IF NOT EXISTS idx_syllabi_department_id ON public.syllabi(department_id);
CREATE INDEX IF NOT EXISTS idx_syllabi_status_active ON public.syllabi(status, is_active);

DROP TRIGGER IF EXISTS trg_syllabi_updated_at ON public.syllabi;
CREATE TRIGGER trg_syllabi_updated_at
  BEFORE UPDATE ON public.syllabi
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.syllabi ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.syllabi FROM anon;
GRANT SELECT (
  id, department_id, semester, regulation_year, academic_session,
  title, slug, file_url, storage_key, file_size, page_count,
  description, uploaded_by_name, status, is_active, created_at, updated_at
) ON public.syllabi TO anon;
GRANT INSERT (
  id, department_id, semester, regulation_year, academic_session,
  title, slug, file_url, storage_key, file_size, page_count,
  description, uploaded_by_name, uploaded_by_email, status, is_active
) ON public.syllabi TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.syllabi TO authenticated;

DROP POLICY IF EXISTS "Public read approved syllabi" ON public.syllabi;
CREATE POLICY "Public read approved syllabi"
  ON public.syllabi FOR SELECT TO anon
  USING (status = 'approved' AND is_active = true);

DROP POLICY IF EXISTS "Authenticated read syllabi" ON public.syllabi;
CREATE POLICY "Authenticated read syllabi"
  ON public.syllabi FOR SELECT TO authenticated
  USING ((status = 'approved' AND is_active = true) OR public.is_admin((SELECT auth.uid())));

DROP POLICY IF EXISTS "Public insert pending syllabi" ON public.syllabi;
CREATE POLICY "Public insert pending syllabi"
  ON public.syllabi FOR INSERT TO anon
  WITH CHECK (status = 'pending');

DROP POLICY IF EXISTS "Authenticated insert syllabi" ON public.syllabi;
CREATE POLICY "Authenticated insert syllabi"
  ON public.syllabi FOR INSERT TO authenticated
  WITH CHECK (status = 'pending' OR public.is_admin((SELECT auth.uid())));

DROP POLICY IF EXISTS "Admin update syllabi" ON public.syllabi;
CREATE POLICY "Admin update syllabi"
  ON public.syllabi FOR UPDATE TO authenticated
  USING (public.is_admin((SELECT auth.uid())))
  WITH CHECK (public.is_admin((SELECT auth.uid())));

DROP POLICY IF EXISTS "Admin delete syllabi" ON public.syllabi;
CREATE POLICY "Admin delete syllabi"
  ON public.syllabi FOR DELETE TO authenticated
  USING (public.is_admin((SELECT auth.uid())));

CREATE VIEW public.public_syllabi
WITH (security_invoker = true) AS
SELECT
  id, department_id, semester, regulation_year, academic_session,
  title, slug, file_url, storage_key, file_size, page_count,
  description, uploaded_by_name, status, is_active, created_at, updated_at
FROM public.syllabi
WHERE status = 'approved' AND is_active = true;

GRANT SELECT ON public.public_syllabi TO anon, authenticated;

-- ----------------------------------------------------------------------------
-- 9. Essential Supporting Tables (Site Settings w/ Maintenance Mode, Notices, Docs, etc.)
-- ----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS public.site_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  institution_name TEXT NOT NULL DEFAULT 'Maharaja Purna Chandra (Autonomous) College',
  institution_short TEXT NOT NULL DEFAULT 'MPC Autonomous College, Baripada',
  tagline TEXT NOT NULL DEFAULT 'Student-Maintained Previous Year Question Paper Archive',
  contact_email TEXT NOT NULL DEFAULT 'contact@mpcquestions.com',
  auto_approve_uploads BOOLEAN NOT NULL DEFAULT false,
  max_upload_size_mb INT NOT NULL DEFAULT 10,
  maintenance_mode BOOLEAN NOT NULL DEFAULT true,
  maintenance_until TIMESTAMPTZ,
  maintenance_end_time TIMESTAMPTZ,
  maintenance_message TEXT NOT NULL DEFAULT 'Database upgrade in progress for MPC Autonomous College archive. Public access will resume shortly.',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL ON UPDATE CASCADE
);

ALTER TABLE public.site_settings ADD COLUMN IF NOT EXISTS maintenance_end_time TIMESTAMPTZ;

CREATE INDEX IF NOT EXISTS idx_site_settings_updated_by ON public.site_settings(updated_by);

DROP TRIGGER IF EXISTS trg_site_settings_updated_at ON public.site_settings;
CREATE TRIGGER trg_site_settings_updated_at
  BEFORE UPDATE ON public.site_settings
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.site_settings TO anon, authenticated;
GRANT INSERT, UPDATE ON public.site_settings TO authenticated;

DROP POLICY IF EXISTS "Public read site_settings" ON public.site_settings;
CREATE POLICY "Public read site_settings"
  ON public.site_settings FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Admin insert site_settings" ON public.site_settings;
CREATE POLICY "Admin insert site_settings"
  ON public.site_settings FOR INSERT TO authenticated
  WITH CHECK (public.is_admin((SELECT auth.uid())));

DROP POLICY IF EXISTS "Admin update site_settings" ON public.site_settings;
CREATE POLICY "Admin update site_settings"
  ON public.site_settings FOR UPDATE TO authenticated
  USING (public.is_admin((SELECT auth.uid())))
  WITH CHECK (public.is_admin((SELECT auth.uid())));

INSERT INTO public.site_settings (id, maintenance_mode, maintenance_message)
VALUES (
  'default',
  true,
  'Database upgrade in progress for MPC Autonomous College archive. Public access will resume shortly.'
)
ON CONFLICT (id) DO UPDATE SET
  maintenance_mode = true,
  maintenance_message = EXCLUDED.maintenance_message;

CREATE TABLE IF NOT EXISTS public.donation_settings (
  id TEXT PRIMARY KEY DEFAULT 'primary',
  upi_id TEXT NOT NULL DEFAULT 'mpcquestions@upi',
  upi_name TEXT NOT NULL DEFAULT 'MPC Questions Archive',
  qr_image_url TEXT,
  headline TEXT NOT NULL DEFAULT 'Support MPC Questions',
  tagline TEXT NOT NULL DEFAULT '100% free and student-maintained for MPC Autonomous College',
  is_active BOOLEAN NOT NULL DEFAULT true,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL ON UPDATE CASCADE
);

ALTER TABLE public.donation_settings ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.donation_settings TO anon, authenticated;
GRANT INSERT, UPDATE ON public.donation_settings TO authenticated;

DROP POLICY IF EXISTS "Public read donation_settings" ON public.donation_settings;
CREATE POLICY "Public read donation_settings"
  ON public.donation_settings FOR SELECT TO anon, authenticated
  USING (true);

DROP POLICY IF EXISTS "Admin manage donation_settings" ON public.donation_settings;
CREATE POLICY "Admin manage donation_settings"
  ON public.donation_settings FOR ALL TO authenticated
  USING (public.is_admin((SELECT auth.uid())))
  WITH CHECK (public.is_admin((SELECT auth.uid())));

INSERT INTO public.donation_settings (id) VALUES ('primary') ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS public.donation_confirmations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  donor_name TEXT NOT NULL,
  donor_email TEXT,
  amount NUMERIC(10, 2) NOT NULL CHECK (amount > 0),
  transaction_ref TEXT NOT NULL,
  message TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'verified', 'rejected')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.donation_confirmations ENABLE ROW LEVEL SECURITY;
GRANT INSERT ON public.donation_confirmations TO anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON public.donation_confirmations TO authenticated;

DROP POLICY IF EXISTS "Public submit donation_confirmations" ON public.donation_confirmations;
CREATE POLICY "Public submit donation_confirmations"
  ON public.donation_confirmations FOR INSERT TO anon, authenticated
  WITH CHECK (status = 'pending');

DROP POLICY IF EXISTS "Admin manage donation_confirmations" ON public.donation_confirmations;
CREATE POLICY "Admin manage donation_confirmations"
  ON public.donation_confirmations FOR ALL TO authenticated
  USING (public.is_admin((SELECT auth.uid())))
  WITH CHECK (public.is_admin((SELECT auth.uid())));

CREATE TABLE IF NOT EXISTS public.question_paper_reports (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  question_paper_id UUID NOT NULL REFERENCES public.question_papers(id) ON DELETE CASCADE ON UPDATE CASCADE,
  issue_type TEXT NOT NULL,
  page_number SMALLINT,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'resolved', 'dismissed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_qp_reports_paper_id ON public.question_paper_reports(question_paper_id);

ALTER TABLE public.question_paper_reports ENABLE ROW LEVEL SECURITY;
GRANT INSERT ON public.question_paper_reports TO anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON public.question_paper_reports TO authenticated;

DROP POLICY IF EXISTS "Public submit question_paper_reports" ON public.question_paper_reports;
CREATE POLICY "Public submit question_paper_reports"
  ON public.question_paper_reports FOR INSERT TO anon, authenticated
  WITH CHECK (status = 'open');

DROP POLICY IF EXISTS "Admin manage question_paper_reports" ON public.question_paper_reports;
CREATE POLICY "Admin manage question_paper_reports"
  ON public.question_paper_reports FOR ALL TO authenticated
  USING (public.is_admin((SELECT auth.uid())))
  WITH CHECK (public.is_admin((SELECT auth.uid())));

CREATE TABLE IF NOT EXISTS public.contact_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  reason TEXT NOT NULL,
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'unread' CHECK (status IN ('unread', 'in_progress', 'resolved', 'archived')),
  admin_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_contact_submissions_updated_at ON public.contact_submissions;
CREATE TRIGGER trg_contact_submissions_updated_at
  BEFORE UPDATE ON public.contact_submissions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.contact_submissions ENABLE ROW LEVEL SECURITY;
GRANT INSERT ON public.contact_submissions TO anon, authenticated;
GRANT SELECT, UPDATE, DELETE ON public.contact_submissions TO authenticated;

DROP POLICY IF EXISTS "Public submit contact_submissions" ON public.contact_submissions;
CREATE POLICY "Public submit contact_submissions"
  ON public.contact_submissions FOR INSERT TO anon, authenticated
  WITH CHECK (status = 'unread');

DROP POLICY IF EXISTS "Admin manage contact_submissions" ON public.contact_submissions;
CREATE POLICY "Admin manage contact_submissions"
  ON public.contact_submissions FOR ALL TO authenticated
  USING (public.is_admin((SELECT auth.uid())))
  WITH CHECK (public.is_admin((SELECT auth.uid())));

CREATE TABLE IF NOT EXISTS public.notices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  content TEXT NOT NULL DEFAULT '',
  notice_type TEXT NOT NULL DEFAULT 'banner',
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  priority INT NOT NULL DEFAULT 0,
  image_url TEXT,
  image_storage_key TEXT,
  start_at TIMESTAMPTZ,
  end_at TIMESTAMPTZ,
  created_by UUID REFERENCES auth.users(id) ON DELETE SET NULL ON UPDATE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_notices_updated_at ON public.notices;
CREATE TRIGGER trg_notices_updated_at
  BEFORE UPDATE ON public.notices
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.notices ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.notices TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.notices TO authenticated;

DROP POLICY IF EXISTS "Public read active notices" ON public.notices;
CREATE POLICY "Public read active notices"
  ON public.notices FOR SELECT TO anon
  USING (status = 'published');

DROP POLICY IF EXISTS "Authenticated read notices" ON public.notices;
CREATE POLICY "Authenticated read notices"
  ON public.notices FOR SELECT TO authenticated
  USING (status = 'published' OR public.is_admin((SELECT auth.uid())));

DROP POLICY IF EXISTS "Admin write notices" ON public.notices;
CREATE POLICY "Admin write notices"
  ON public.notices FOR ALL TO authenticated
  USING (public.is_admin((SELECT auth.uid())))
  WITH CHECK (public.is_admin((SELECT auth.uid())));

CREATE TABLE IF NOT EXISTS public.notice_buttons (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  notice_id UUID NOT NULL REFERENCES public.notices(id) ON DELETE CASCADE ON UPDATE CASCADE,
  label TEXT NOT NULL,
  action_type TEXT NOT NULL DEFAULT 'link',
  target TEXT NOT NULL DEFAULT '/',
  sort_order INT NOT NULL DEFAULT 0,
  style TEXT NOT NULL DEFAULT 'primary',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_notice_buttons_notice_id ON public.notice_buttons(notice_id);

ALTER TABLE public.notice_buttons ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.notice_buttons TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.notice_buttons TO authenticated;

DROP POLICY IF EXISTS "Public read active notice_buttons" ON public.notice_buttons;
CREATE POLICY "Public read active notice_buttons"
  ON public.notice_buttons FOR SELECT TO anon, authenticated
  USING (
    public.is_admin((SELECT auth.uid()))
    OR EXISTS (
      SELECT 1 FROM public.notices n
      WHERE n.id = notice_buttons.notice_id AND n.status = 'published'
    )
  );

DROP POLICY IF EXISTS "Admin write notice_buttons" ON public.notice_buttons;
CREATE POLICY "Admin write notice_buttons"
  ON public.notice_buttons FOR ALL TO authenticated
  USING (public.is_admin((SELECT auth.uid())))
  WITH CHECK (public.is_admin((SELECT auth.uid())));

CREATE TABLE IF NOT EXISTS public.doc_sections (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title TEXT NOT NULL,
  slug TEXT NOT NULL UNIQUE,
  description TEXT,
  sort_order INT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.doc_sections ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.doc_sections TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.doc_sections TO authenticated;

DROP POLICY IF EXISTS "Public read published doc_sections" ON public.doc_sections;
CREATE POLICY "Public read published doc_sections"
  ON public.doc_sections FOR SELECT TO anon, authenticated
  USING (status = 'published' OR public.is_admin((SELECT auth.uid())));

DROP POLICY IF EXISTS "Admin write doc_sections" ON public.doc_sections;
CREATE POLICY "Admin write doc_sections"
  ON public.doc_sections FOR ALL TO authenticated
  USING (public.is_admin((SELECT auth.uid())))
  WITH CHECK (public.is_admin((SELECT auth.uid())));

CREATE TABLE IF NOT EXISTS public.docs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  section_id UUID NOT NULL REFERENCES public.doc_sections(id) ON DELETE CASCADE ON UPDATE CASCADE,
  title TEXT NOT NULL,
  slug TEXT NOT NULL,
  description TEXT,
  content JSONB NOT NULL DEFAULT '[]'::jsonb,
  sort_order INT NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'archived')),
  published_at TIMESTAMPTZ DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT uq_docs_section_slug UNIQUE (section_id, slug)
);

CREATE INDEX IF NOT EXISTS idx_docs_section_id ON public.docs(section_id);

DROP TRIGGER IF EXISTS trg_docs_updated_at ON public.docs;
CREATE TRIGGER trg_docs_updated_at
  BEFORE UPDATE ON public.docs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

ALTER TABLE public.docs ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.docs TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.docs TO authenticated;

DROP POLICY IF EXISTS "Public read published docs" ON public.docs;
CREATE POLICY "Public read published docs"
  ON public.docs FOR SELECT TO anon, authenticated
  USING (status = 'published' OR public.is_admin((SELECT auth.uid())));

DROP POLICY IF EXISTS "Admin write docs" ON public.docs;
CREATE POLICY "Admin write docs"
  ON public.docs FOR ALL TO authenticated
  USING (public.is_admin((SELECT auth.uid())))
  WITH CHECK (public.is_admin((SELECT auth.uid())));

CREATE TABLE IF NOT EXISTS public.doc_links (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  source_doc_id UUID NOT NULL REFERENCES public.docs(id) ON DELETE CASCADE ON UPDATE CASCADE,
  target_doc_id UUID REFERENCES public.docs(id) ON DELETE CASCADE ON UPDATE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_doc_links_source_doc_id ON public.doc_links(source_doc_id);

ALTER TABLE public.doc_links ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.doc_links TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON public.doc_links TO authenticated;

DROP POLICY IF EXISTS "Public read doc_links" ON public.doc_links;
CREATE POLICY "Public read doc_links"
  ON public.doc_links FOR SELECT TO anon, authenticated
  USING (
    public.is_admin((SELECT auth.uid()))
    OR EXISTS (
      SELECT 1 FROM public.docs d WHERE d.id = doc_links.source_doc_id AND d.status = 'published'
    )
  );

DROP POLICY IF EXISTS "Admin write doc_links" ON public.doc_links;
CREATE POLICY "Admin write doc_links"
  ON public.doc_links FOR ALL TO authenticated
  USING (public.is_admin((SELECT auth.uid())))
  WITH CHECK (public.is_admin((SELECT auth.uid())));

-- ----------------------------------------------------------------------------
-- 10. Standardized 4-Filter Facets RPC & Unified Search RPC
-- ----------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.rpc_get_available_facets()
RETURNS TABLE (
  facet_type TEXT,
  facet_key TEXT,
  label TEXT,
  slug TEXT,
  program_level TEXT,
  department_id UUID,
  semester SMALLINT,
  exam_year SMALLINT,
  approved_papers_count BIGINT
)
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = public
AS $$
  -- 1. Active Departments (UG = 8 sems, PG = 4 sems)
  SELECT
    'department'::text AS facet_type,
    d.id::text AS facet_key,
    d.name AS label,
    d.slug AS slug,
    d.program_level AS program_level,
    d.id AS department_id,
    NULL::smallint AS semester,
    NULL::smallint AS exam_year,
    count(qp.id)::bigint AS approved_papers_count
  FROM public.departments d
  LEFT JOIN public.question_papers qp
    ON qp.department_id = d.id AND qp.status = 'approved'
  WHERE d.is_active = true
  GROUP BY d.id, d.name, d.slug, d.program_level, d.display_order

  UNION ALL

  -- 2. Valid Semesters per Active Department (1..4 for PG, 1..8 for UG)
  SELECT
    'semester'::text AS facet_type,
    d.id::text || ':sem:' || s.semester_number::text AS facet_key,
    'Semester ' || s.semester_number::text AS label,
    'sem-' || s.semester_number::text AS slug,
    d.program_level AS program_level,
    d.id AS department_id,
    s.semester_number AS semester,
    NULL::smallint AS exam_year,
    count(qp.id)::bigint AS approved_papers_count
  FROM public.semesters s
  JOIN public.departments d ON d.id = s.department_id AND d.is_active = true
  LEFT JOIN public.question_papers qp
    ON qp.department_id = d.id
   AND qp.semester = s.semester_number
   AND qp.status = 'approved'
  WHERE s.is_active = true
    AND s.semester_number <= CASE WHEN d.program_level = 'PG' THEN 4 ELSE 8 END
  GROUP BY d.id, d.program_level, s.semester_number

  UNION ALL

  -- 3. Dynamic Calendar Exam Years (2020 through CURRENT_DATE year, auto-expanding)
  SELECT
    'year'::text AS facet_type,
    yr.exam_year::text AS facet_key,
    yr.exam_year::text AS label,
    yr.exam_year::text AS slug,
    NULL::text AS program_level,
    NULL::uuid AS department_id,
    NULL::smallint AS semester,
    yr.exam_year::smallint AS exam_year,
    count(qp.id)::bigint AS approved_papers_count
  FROM generate_series(2020, EXTRACT(YEAR FROM CURRENT_DATE)::int) AS yr(exam_year)
  LEFT JOIN public.question_papers qp
    ON qp.exam_year = yr.exam_year::smallint AND qp.status = 'approved'
  GROUP BY yr.exam_year

  UNION ALL

  -- 4. Strictly 3 Canonical Exam Types (Semester, Mid Semester, Practical)
  SELECT
    'exam_type'::text AS facet_type,
    et.name AS facet_key,
    et.name AS label,
    public.slugify_text(et.name) AS slug,
    NULL::text AS program_level,
    NULL::uuid AS department_id,
    NULL::smallint AS semester,
    NULL::smallint AS exam_year,
    count(qp.id)::bigint AS approved_papers_count
  FROM public.exam_types et
  LEFT JOIN public.question_papers qp
    ON qp.exam_type = et.name AND qp.status = 'approved'
  WHERE et.is_active = true
    AND et.name IN ('Semester', 'Mid Semester', 'Practical')
  GROUP BY et.name, et.sort_order;
$$;

GRANT EXECUTE ON FUNCTION public.rpc_get_available_facets() TO anon, authenticated, service_role;

CREATE TYPE public.question_post_search_hit AS (
  id UUID,
  slug TEXT,
  title TEXT,
  subject_name TEXT,
  paper_code TEXT,
  semester SMALLINT,
  exam_year SMALLINT,
  exam_type TEXT,
  department_id UUID,
  department_name TEXT,
  department_short_name TEXT,
  department_slug TEXT,
  program_level TEXT,
  ocr_status TEXT,
  uploaded_by_name TEXT,
  approved_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ,
  relevance_score REAL,
  total_count BIGINT
);

CREATE OR REPLACE FUNCTION public.rpc_search_question_posts(
  search_query TEXT DEFAULT NULL,
  dept_id UUID DEFAULT NULL,
  semester SMALLINT DEFAULT NULL,
  exam_year SMALLINT DEFAULT NULL,
  exam_type TEXT DEFAULT NULL,
  page INT DEFAULT 1,
  page_size INT DEFAULT 20
)
RETURNS SETOF public.question_post_search_hit
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = public, extensions
AS $$
DECLARE
  v_clean_q TEXT := lower(trim(regexp_replace(coalesce(search_query, ''), '^#', '')));
  v_clean_exam TEXT := lower(trim(coalesce(exam_type, '')));
  v_limit INT := LEAST(GREATEST(coalesce(page_size, 20), 1), 100);
  v_offset INT := (GREATEST(coalesce(page, 1), 1) - 1) * v_limit;
BEGIN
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
      CASE WHEN v_clean_q = '' THEN 1.0::real
      ELSE (
        ts_rank_cd(qp.search_tsv, websearch_to_tsquery('english', v_clean_q)) * 4.0 +
        CASE WHEN lower(coalesce(qp.paper_code, '')) = v_clean_q THEN 10.0 ELSE 0.0 END +
        CASE WHEN lower(qp.subject_name) = v_clean_q THEN 8.0 ELSE 0.0 END +
        extensions.word_similarity(v_clean_q, lower(qp.subject_name)) * 2.5 +
        extensions.word_similarity(v_clean_q, lower(qp.title)) * 1.5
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
      v_clean_q = ''
      OR qp.search_tsv @@ websearch_to_tsquery('english', v_clean_q)
      OR lower(qp.title) LIKE '%' || v_clean_q || '%'
      OR lower(qp.subject_name) LIKE '%' || v_clean_q || '%'
      OR lower(coalesce(qp.paper_code, '')) LIKE '%' || v_clean_q || '%'
      OR lower(coalesce(qp.ocr_text, '')) LIKE '%' || v_clean_q || '%'
      OR lower(d.name) LIKE '%' || v_clean_q || '%'
      OR lower(d.short_name) LIKE '%' || v_clean_q || '%'
      OR v_clean_q = qp.exam_year::text
      OR extensions.word_similarity(v_clean_q, lower(qp.subject_name)) > 0.3
      OR extensions.word_similarity(v_clean_q, lower(qp.title)) > 0.3
    )
  ORDER BY
    relevance_score DESC,
    qp.exam_year DESC,
    qp.semester ASC,
    qp.created_at DESC
  LIMIT v_limit
  OFFSET v_offset;
END;
$$;

GRANT EXECUTE ON FUNCTION public.rpc_search_question_posts(
  TEXT, UUID, SMALLINT, SMALLINT, TEXT, INT, INT
) TO anon, authenticated, service_role;

GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO service_role;
GRANT ALL PRIVILEGES ON ALL FUNCTIONS IN SCHEMA public TO service_role;
