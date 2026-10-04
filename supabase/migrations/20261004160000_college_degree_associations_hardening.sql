-- ====================================================================
-- Migration: Multi-College Architecture Hardening (Association Layer)
-- Version: 20261004160000
-- Mode: Strictly Additive (Zero data loss, preserves existing MPC data)
-- ====================================================================

-- 1. Create college_degree_types association table
CREATE TABLE IF NOT EXISTS public.college_degree_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id UUID NOT NULL REFERENCES public.colleges(id) ON DELETE CASCADE,
  course_type_id UUID NOT NULL REFERENCES public.course_types(id) ON DELETE CASCADE,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  CONSTRAINT unique_college_degree_type UNIQUE (college_id, course_type_id)
);

-- 2. Create college_degree_subject_types association table
CREATE TABLE IF NOT EXISTS public.college_degree_subject_types (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id UUID NOT NULL REFERENCES public.colleges(id) ON DELETE CASCADE,
  course_type_id UUID NOT NULL REFERENCES public.course_types(id) ON DELETE CASCADE,
  subject_type_id UUID NOT NULL REFERENCES public.subject_types(id) ON DELETE CASCADE,
  is_active BOOLEAN DEFAULT TRUE,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now(),
  CONSTRAINT unique_college_degree_subject_type UNIQUE (college_id, course_type_id, subject_type_id)
);

-- 3. Targeted indexes for high-speed indexed lookups
CREATE INDEX IF NOT EXISTS idx_cdt_college_id 
  ON public.college_degree_types(college_id);

CREATE INDEX IF NOT EXISTS idx_cdt_course_type_id 
  ON public.college_degree_types(course_type_id);

CREATE INDEX IF NOT EXISTS idx_cdst_college_degree 
  ON public.college_degree_subject_types(college_id, course_type_id);

CREATE INDEX IF NOT EXISTS idx_cdst_subject_type 
  ON public.college_degree_subject_types(subject_type_id);

-- 4. Enable Row Level Security
ALTER TABLE public.college_degree_types ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.college_degree_subject_types ENABLE ROW LEVEL SECURITY;

-- 5. RLS Policies
DROP POLICY IF EXISTS "Public read college_degree_types" ON public.college_degree_types;
CREATE POLICY "Public read college_degree_types"
  ON public.college_degree_types FOR SELECT TO public
  USING (is_active = TRUE);

DROP POLICY IF EXISTS "Admin manage college_degree_types" ON public.college_degree_types;
CREATE POLICY "Admin manage college_degree_types"
  ON public.college_degree_types FOR ALL TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Public read college_degree_subject_types" ON public.college_degree_subject_types;
CREATE POLICY "Public read college_degree_subject_types"
  ON public.college_degree_subject_types FOR SELECT TO public
  USING (is_active = TRUE);

DROP POLICY IF EXISTS "Admin manage college_degree_subject_types" ON public.college_degree_subject_types;
CREATE POLICY "Admin manage college_degree_subject_types"
  ON public.college_degree_subject_types FOR ALL TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

-- 6. Seed Existing MPC Hierarchy into Association Tables
-- Step A: Map MPC Degree Types (UG, PG, Pre-Ph.D.)
INSERT INTO public.college_degree_types (college_id, course_type_id, is_active)
SELECT DISTINCT college_id, course_type_id, TRUE
FROM public.courses
WHERE college_id IS NOT NULL AND course_type_id IS NOT NULL
ON CONFLICT (college_id, course_type_id) DO NOTHING;

-- Step B: Map MPC Degree + Stream Associations (UG/PG -> Arts, Science, Commerce, Self-Financing; Pre-Ph.D. -> Regular)
INSERT INTO public.college_degree_subject_types (college_id, course_type_id, subject_type_id, is_active)
SELECT DISTINCT college_id, course_type_id, subject_type_id, TRUE
FROM public.courses
WHERE college_id IS NOT NULL AND course_type_id IS NOT NULL AND subject_type_id IS NOT NULL
ON CONFLICT (college_id, course_type_id, subject_type_id) DO NOTHING;
