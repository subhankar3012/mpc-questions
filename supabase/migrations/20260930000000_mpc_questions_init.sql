-- ====================================================================
-- MPC Questions: Master Database Schema & Security Foundation
-- Project Reference: wkrdiyrtylwyhuhumcik (MPC Questions)
-- ====================================================================

-- Step 1: Wipe legacy Little Websites application objects safely
DROP TABLE IF EXISTS public.github_connections CASCADE;
DROP TABLE IF EXISTS public.project_features CASCADE;
DROP TABLE IF EXISTS public.project_images CASCADE;
DROP TABLE IF EXISTS public.projects CASCADE;
DROP TABLE IF EXISTS public.user_websites CASCADE;
DROP TABLE IF EXISTS public.add_ons CASCADE;
DROP TABLE IF EXISTS public.pricing_faqs CASCADE;
DROP TABLE IF EXISTS public.pricing_tiers CASCADE;
DROP TABLE IF EXISTS public.homepage_content CASCADE;
DROP TABLE IF EXISTS public.site_settings CASCADE;
DROP TABLE IF EXISTS public.categories CASCADE;
DROP TABLE IF EXISTS public.profiles CASCADE;
DROP FUNCTION IF EXISTS public.is_admin CASCADE;
DROP FUNCTION IF EXISTS public.handle_new_user CASCADE;

-- Step 2: Create Core Academic Hierarchy Tables

-- 1. Colleges
CREATE TABLE IF NOT EXISTS public.colleges (
  id TEXT PRIMARY KEY,
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  location TEXT,
  affiliation TEXT DEFAULT 'Autonomous',
  website TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Courses
CREATE TABLE IF NOT EXISTS public.courses (
  id TEXT PRIMARY KEY,
  college_id TEXT NOT NULL REFERENCES public.colleges(id) ON DELETE CASCADE,
  code TEXT NOT NULL,
  name TEXT NOT NULL,
  degree_type TEXT NOT NULL CHECK (degree_type IN ('UG', 'PG', 'SFC', 'ITEP', 'Diploma')),
  department TEXT,
  semesters INT NOT NULL DEFAULT 6,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT unique_college_course UNIQUE (college_id, code)
);

-- 3. Subjects
CREATE TABLE IF NOT EXISTS public.subjects (
  id TEXT PRIMARY KEY,
  course_id TEXT NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  semester INT NOT NULL CHECK (semester BETWEEN 1 AND 10),
  code TEXT,
  name TEXT NOT NULL,
  short_name TEXT NOT NULL,
  paper_type TEXT DEFAULT 'Core' CHECK (paper_type IN ('Core', 'AECC', 'GE', 'SEC', 'DSE', 'EV', 'Generic', 'Other')),
  credits INT DEFAULT 6,
  max_marks TEXT DEFAULT '100 (80+20)',
  has_practical BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Question Papers
CREATE TABLE IF NOT EXISTS public.question_papers (
  id TEXT PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  college_id TEXT NOT NULL REFERENCES public.colleges(id) ON DELETE CASCADE,
  course_id TEXT NOT NULL REFERENCES public.courses(id) ON DELETE CASCADE,
  subject_id TEXT NOT NULL REFERENCES public.subjects(id) ON DELETE CASCADE,
  semester INT NOT NULL CHECK (semester BETWEEN 1 AND 10),
  year INT NOT NULL,
  exam_type TEXT NOT NULL CHECK (exam_type IN ('Mid Semester', 'End Semester', 'Back Examination', 'Internal', 'Practical', 'Other')),
  paper_code TEXT,
  file_url TEXT,
  pages JSONB DEFAULT '[]'::jsonb,
  status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('published', 'archived', 'draft')),
  view_count INT DEFAULT 0,
  download_count INT DEFAULT 0,
  uploaded_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 5. Student Upload Submissions
CREATE TABLE IF NOT EXISTS public.uploads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  college_id TEXT REFERENCES public.colleges(id) ON DELETE SET NULL,
  course_id TEXT REFERENCES public.courses(id) ON DELETE SET NULL,
  subject_id TEXT REFERENCES public.subjects(id) ON DELETE SET NULL,
  semester INT NOT NULL,
  year INT NOT NULL,
  exam_type TEXT NOT NULL,
  file_name TEXT NOT NULL,
  file_url TEXT,
  file_size BIGINT,
  student_name TEXT,
  student_email TEXT,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected')),
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  reviewed_at TIMESTAMPTZ
);

-- 6. Activity / Audit Log
CREATE TABLE IF NOT EXISTS public.activity_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  details JSONB DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Step 3: Enable Row Level Security (RLS)
ALTER TABLE public.colleges ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.courses ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subjects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.question_papers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.uploads ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_logs ENABLE ROW LEVEL SECURITY;

-- Step 4: Define RLS Policies
-- Public Read for Academic Repository
CREATE POLICY "Public read colleges" ON public.colleges FOR SELECT USING (true);
CREATE POLICY "Public read courses" ON public.courses FOR SELECT USING (true);
CREATE POLICY "Public read subjects" ON public.subjects FOR SELECT USING (true);
CREATE POLICY "Public read published papers" ON public.question_papers FOR SELECT USING (status = 'published');

-- Public Submissions for Student Uploads
CREATE POLICY "Public create uploads" ON public.uploads FOR INSERT WITH CHECK (true);

-- Step 5: Seed Primary College Record
INSERT INTO public.colleges (id, code, name, location, affiliation, website)
VALUES (
  'mpc-autonomous-college',
  'MPCAUTO',
  'Maharaja Purna Chandra (Autonomous) College',
  'Baripada, Mayurbhanj, Odisha - 757003',
  'Autonomous College affiliated with North Orissa University (NOU)',
  'https://mpcautocollege.org.in'
)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  location = EXCLUDED.location;
