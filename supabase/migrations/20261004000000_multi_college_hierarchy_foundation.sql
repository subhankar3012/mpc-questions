-- ====================================================================
-- Migration: Multi-College Hierarchy Foundation & College Scoping
-- Version: 20261004000000
-- Mode: Strictly Additive (Zero data loss, preserves existing MPC data)
-- ====================================================================

-- 1. Additive columns to colleges for directory and presentation
ALTER TABLE public.colleges
  ADD COLUMN IF NOT EXISTS city TEXT DEFAULT 'Baripada',
  ADD COLUMN IF NOT EXISTS district TEXT DEFAULT 'Mayurbhanj',
  ADD COLUMN IF NOT EXISTS state TEXT DEFAULT 'Odisha',
  ADD COLUMN IF NOT EXISTS logo_url TEXT,
  ADD COLUMN IF NOT EXISTS banner_url TEXT,
  ADD COLUMN IF NOT EXISTS website TEXT;

-- 2. Additive columns to course_types (Degree Types)
ALTER TABLE public.course_types
  ADD COLUMN IF NOT EXISTS college_id UUID REFERENCES public.colleges(id) ON DELETE CASCADE;

-- 3. Additive columns to subject_types (Academic Categories / Streams)
ALTER TABLE public.subject_types
  ADD COLUMN IF NOT EXISTS college_id UUID REFERENCES public.colleges(id) ON DELETE CASCADE,
  ADD COLUMN IF NOT EXISTS course_type_id UUID REFERENCES public.course_types(id) ON DELETE SET NULL;

-- 4. Additive column to courses for semester template blueprint reference
ALTER TABLE public.courses
  ADD COLUMN IF NOT EXISTS semester_template_code TEXT DEFAULT 'ug_standard';

-- 5. Additive column to semesters for soft archival
ALTER TABLE public.semesters
  ADD COLUMN IF NOT EXISTS is_archived BOOLEAN DEFAULT FALSE;

-- 6. Additive column to question_papers (initially nullable, backfilled, then set NOT NULL)
ALTER TABLE public.question_papers
  ADD COLUMN IF NOT EXISTS college_id UUID REFERENCES public.colleges(id) ON DELETE CASCADE;

-- Backfill existing question papers from courses
UPDATE public.question_papers qp
SET college_id = c.college_id
FROM public.courses c
WHERE qp.course_id = c.id AND qp.college_id IS NULL;

-- Enforce NOT NULL on question_papers.college_id
ALTER TABLE public.question_papers 
  ALTER COLUMN college_id SET NOT NULL;

-- 7. Targeted indexes for efficient query filtering
CREATE INDEX IF NOT EXISTS idx_question_papers_college_id 
  ON public.question_papers(college_id);

CREATE INDEX IF NOT EXISTS idx_question_papers_college_status 
  ON public.question_papers(college_id, status);

CREATE INDEX IF NOT EXISTS idx_courses_college_active 
  ON public.courses(college_id, is_active);

CREATE INDEX IF NOT EXISTS idx_course_types_college_id 
  ON public.course_types(college_id);

CREATE INDEX IF NOT EXISTS idx_subject_types_college_id 
  ON public.subject_types(college_id);

CREATE INDEX IF NOT EXISTS idx_subject_types_course_type_id 
  ON public.subject_types(course_type_id);

-- 8. Semester templates catalog (blueprints only, not live dependencies)
CREATE TABLE IF NOT EXISTS public.semester_templates (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  code TEXT UNIQUE NOT NULL,
  semester_count INTEGER NOT NULL CHECK (semester_count > 0 AND semester_count <= 16),
  description TEXT,
  is_system_default BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Seed standard generation blueprints
INSERT INTO public.semester_templates (name, code, semester_count, description, is_system_default)
VALUES
  ('UG Standard', 'ug_standard', 8, 'Standard 8-semester Undergraduate programme (NEP / CBCS)', TRUE),
  ('UG 3-Year', 'ug_3year', 6, 'Traditional 6-semester Bachelor degree', TRUE),
  ('PG Standard', 'pg_standard', 4, 'Standard 4-semester Postgraduate Master degree', TRUE),
  ('Integrated', 'integrated', 10, 'Standard 10-semester Integrated Dual-Degree programme', TRUE),
  ('Diploma / Certificate', 'diploma_1year', 2, 'Two-semester Certificate or Diploma programme', TRUE)
ON CONFLICT (code) DO NOTHING;

-- RLS for semester_templates
ALTER TABLE public.semester_templates ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'semester_templates' AND policyname = 'Public read semester_templates'
  ) THEN
    CREATE POLICY "Public read semester_templates" 
      ON public.semester_templates FOR SELECT 
      USING (TRUE);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'semester_templates' AND policyname = 'Admin manage semester_templates'
  ) THEN
    CREATE POLICY "Admin manage semester_templates" 
      ON public.semester_templates FOR ALL 
      USING (public.is_admin(auth.uid()))
      WITH CHECK (public.is_admin(auth.uid()));
  END IF;
END $$;

-- 9. Update rpc_smart_search_questions to support college filtering via qp.college_id
CREATE OR REPLACE FUNCTION public.rpc_smart_search_questions(
  search_query text,
  filter_course text DEFAULT NULL,
  filter_semester integer DEFAULT NULL,
  filter_year integer DEFAULT NULL,
  filter_exam_type text DEFAULT NULL,
  filter_subject_type text DEFAULT NULL,
  filter_course_type text DEFAULT NULL,
  page_limit integer DEFAULT 20,
  page_offset integer DEFAULT 0,
  filter_college uuid DEFAULT NULL
)
RETURNS TABLE(
  id uuid,
  title text,
  year integer,
  exam_type text,
  semester integer,
  semester_id uuid,
  paper_code text,
  note text,
  status text,
  created_at timestamp with time zone,
  uploaded_by_name text,
  course_id text,
  course text,
  course_name text,
  course_slug text,
  course_uuid uuid,
  paper_id uuid,
  paper_name text,
  short_tag text,
  college_id uuid,
  college_name text,
  score real
)
LANGUAGE plpgsql
STABLE
AS $$
DECLARE
  clean_q text := lower(trim(regexp_replace(coalesce(search_query, ''), '^#', '')));
  clean_course text := lower(trim(coalesce(filter_course, '')));
  clean_exam text := lower(trim(coalesce(filter_exam_type, '')));
BEGIN
  RETURN QUERY
  SELECT 
    qp.id,
    qp.title,
    qp.year,
    qp.exam_type,
    qp.semester,
    qp.semester_id,
    qp.paper_code,
    qp.note,
    qp.status,
    qp.created_at,
    qp.uploaded_by_name,
    c.slug AS course_id,
    coalesce(c.short_name, c.name) AS course,
    c.name AS course_name,
    c.slug AS course_slug,
    c.id AS course_uuid,
    p.id AS paper_id,
    p.name AS paper_name,
    p.short_tag,
    qp.college_id AS college_id,
    col.name AS college_name,
    (
      CASE 
        WHEN clean_q = '' THEN 1.0::real
        WHEN lower(coalesce(p.short_tag, '')) = clean_q THEN 100.0::real
        WHEN lower(p.name) = clean_q THEN 95.0::real
        WHEN EXISTS (SELECT 1 FROM paper_aliases pa WHERE pa.paper_id = p.id AND lower(pa.alias) = clean_q) THEN 90.0::real
        WHEN lower(c.short_name) = clean_q OR lower(c.slug) = clean_q THEN 85.0::real
        WHEN lower(p.name) LIKE clean_q || '%' THEN 75.0::real
        WHEN lower(coalesce(p.short_tag, '')) LIKE clean_q || '%' THEN 70.0::real
        WHEN lower(p.name) LIKE '%' || clean_q || '%' THEN 60.0::real
        WHEN lower(qp.title) LIKE '%' || clean_q || '%' THEN 55.0::real
        WHEN lower(c.name) LIKE '%' || clean_q || '%' THEN 50.0::real
        WHEN lower(coalesce(qp.paper_code, '')) LIKE '%' || clean_q || '%' THEN 45.0::real
        WHEN clean_q = qp.year::text THEN 40.0::real
        WHEN lower(qp.exam_type) = clean_q THEN 35.0::real
        ELSE (
          GREATEST(
            word_similarity(clean_q, lower(p.name)) * 50.0,
            similarity(clean_q, lower(p.name)) * 40.0,
            similarity(clean_q, lower(coalesce(p.short_tag, ''))) * 45.0,
            word_similarity(clean_q, lower(c.name)) * 30.0
          )
        )::real
      END
    ) AS score
  FROM question_papers qp
  JOIN courses c ON c.id = qp.course_id
  JOIN colleges col ON col.id = qp.college_id
  JOIN papers p ON p.id = qp.paper_id
  LEFT JOIN course_types ct ON ct.id = c.course_type_id
  LEFT JOIN subject_types st ON st.id = c.subject_type_id
  WHERE 
    qp.status = 'approved'
    AND (filter_college IS NULL OR qp.college_id = filter_college)
    AND (clean_course = '' OR lower(c.slug) = clean_course OR lower(c.short_name) = clean_course OR lower(c.name) = clean_course)
    AND (filter_semester IS NULL OR qp.semester = filter_semester)
    AND (filter_year IS NULL OR qp.year = filter_year)
    AND (clean_exam = '' OR lower(qp.exam_type) = clean_exam)
    AND (filter_subject_type IS NULL OR lower(st.slug) = lower(filter_subject_type))
    AND (filter_course_type IS NULL OR lower(ct.slug) = lower(filter_course_type))
    AND (
      clean_q = '' 
      OR lower(p.name) LIKE '%' || clean_q || '%'
      OR lower(coalesce(p.short_tag, '')) LIKE '%' || clean_q || '%'
      OR lower(c.name) LIKE '%' || clean_q || '%'
      OR lower(c.slug) LIKE '%' || clean_q || '%'
      OR lower(qp.title) LIKE '%' || clean_q || '%'
      OR lower(coalesce(qp.paper_code, '')) LIKE '%' || clean_q || '%'
      OR clean_q = qp.year::text
      OR EXISTS (SELECT 1 FROM paper_aliases pa WHERE pa.paper_id = p.id AND lower(pa.alias) LIKE '%' || clean_q || '%')
      OR word_similarity(clean_q, lower(p.name)) > 0.3
    )
  ORDER BY score DESC, qp.year DESC, qp.created_at DESC
  LIMIT page_limit
  OFFSET page_offset;
END;
$$;
