-- ====================================================================
-- MPC Questions: Competitive Module Migration 2/6
-- File: 20261110130000_create_competitive_exam_tables.sql
-- Description: Exam hubs (clusters), cadres (sub-categories), and cutoff trends
-- Safety: Strictly additive. Zero impact on existing college tables.
-- ====================================================================

-- 1. Exam Clusters (Main examination portals)
CREATE TABLE IF NOT EXISTS public.competitive_exam_clusters (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category_id UUID REFERENCES public.competitive_exam_categories(id) ON DELETE RESTRICT,
    category VARCHAR(100) NOT NULL,
    slug VARCHAR(100) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    short_name VARCHAR(100) NOT NULL,
    conducting_body VARCHAR(255) NOT NULL,
    conducting_body_short VARCHAR(50) NOT NULL,
    official_portal TEXT,
    level VARCHAR(20) NOT NULL DEFAULT 'state' CHECK (level IN ('state', 'national')),
    pattern_summary VARCHAR(255) NOT NULL,
    negative_marking VARCHAR(255) NOT NULL,
    duration VARCHAR(100) NOT NULL,
    duration_minutes INT DEFAULT 120,
    total_questions INT NOT NULL DEFAULT 100,
    max_marks INT NOT NULL DEFAULT 100,
    exam_mode VARCHAR(100) NOT NULL DEFAULT 'OMR / CBT',
    years_range VARCHAR(50) NOT NULL,
    phase INT NOT NULL DEFAULT 1,
    is_featured BOOLEAN NOT NULL DEFAULT false,
    key_status VARCHAR(100) NOT NULL DEFAULT 'Official Final Scoring Keys Verified',
    description TEXT,
    subjects TEXT[] NOT NULL DEFAULT '{}',
    stages TEXT[] NOT NULL DEFAULT '{}',
    audit_notes TEXT,
    sort_order INT NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_comp_clusters_category ON public.competitive_exam_clusters(category);
CREATE INDEX IF NOT EXISTS idx_comp_clusters_slug ON public.competitive_exam_clusters(slug);
CREATE INDEX IF NOT EXISTS idx_comp_clusters_featured ON public.competitive_exam_clusters(is_featured, sort_order);

DROP TRIGGER IF EXISTS trg_comp_clusters_updated_at ON public.competitive_exam_clusters;
CREATE TRIGGER trg_comp_clusters_updated_at
    BEFORE UPDATE ON public.competitive_exam_clusters
    FOR EACH ROW
    EXECUTE FUNCTION public.set_competitive_updated_at();

-- 2. Exam Sub-Categories / Cadres / Posts (e.g. RI, ARI, AMIN, Forest Guard)
CREATE TABLE IF NOT EXISTS public.competitive_sub_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    exam_id UUID NOT NULL REFERENCES public.competitive_exam_clusters(id) ON DELETE CASCADE,
    sub_slug VARCHAR(100) NOT NULL, -- e.g. 'ri', 'amin', 'forest-guard'
    name VARCHAR(255) NOT NULL,
    short_name VARCHAR(100) NOT NULL,
    description TEXT,
    filter_keyword VARCHAR(100) NOT NULL,
    pattern_summary VARCHAR(255),
    subjects_summary TEXT[] NOT NULL DEFAULT '{}',
    department VARCHAR(255),
    pay_scale VARCHAR(255),
    eligibility TEXT,
    selection_process TEXT,
    total_questions INT,
    max_marks INT,
    negative_marking VARCHAR(255),
    duration VARCHAR(100),
    duration_minutes INT,
    exam_mode VARCHAR(100),
    sort_order INT NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CONSTRAINT uq_comp_exam_sub_category UNIQUE (exam_id, sub_slug)
);

CREATE INDEX IF NOT EXISTS idx_comp_sub_exam_id ON public.competitive_sub_categories(exam_id);
CREATE INDEX IF NOT EXISTS idx_comp_sub_slug ON public.competitive_sub_categories(sub_slug);

DROP TRIGGER IF EXISTS trg_comp_sub_updated_at ON public.competitive_sub_categories;
CREATE TRIGGER trg_comp_sub_updated_at
    BEFORE UPDATE ON public.competitive_sub_categories
    FOR EACH ROW
    EXECUTE FUNCTION public.set_competitive_updated_at();

-- 3. Cut-Off Trends Table
CREATE TABLE IF NOT EXISTS public.competitive_cut_off_trends (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    exam_id UUID NOT NULL REFERENCES public.competitive_exam_clusters(id) ON DELETE CASCADE,
    year INT NOT NULL,
    category VARCHAR(50) NOT NULL, -- 'UR', 'SEBC', 'SC', 'ST'
    score VARCHAR(50) NOT NULL,
    stage VARCHAR(100) DEFAULT 'Final Written / Mains',
    source_url TEXT,
    verification_status VARCHAR(50) NOT NULL DEFAULT 'verified' CHECK (verification_status IN ('unverified', 'under_review', 'verified', 'disputed')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_comp_cutoff_exam_year ON public.competitive_cut_off_trends(exam_id, year);
