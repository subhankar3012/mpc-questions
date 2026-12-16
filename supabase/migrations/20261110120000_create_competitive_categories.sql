-- ====================================================================
-- MPC Questions: Competitive Module Migration 1/6
-- File: 20261110120000_create_competitive_categories.sql
-- Description: Core exam category hierarchy for competitive examinations
-- Safety: Strictly additive. Zero impact on existing college tables.
-- ====================================================================

-- 1. Create competitive_exam_categories table
CREATE TABLE IF NOT EXISTS public.competitive_exam_categories (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    slug VARCHAR(100) UNIQUE NOT NULL,
    name VARCHAR(255) NOT NULL,
    short_name VARCHAR(100),
    description TEXT,
    category_type VARCHAR(50) NOT NULL DEFAULT 'state' CHECK (category_type IN ('state', 'national', 'entrance', 'defence', 'banking', 'teaching')),
    sort_order INT NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT true,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Index for public lookup
CREATE INDEX IF NOT EXISTS idx_comp_categories_slug ON public.competitive_exam_categories(slug);
CREATE INDEX IF NOT EXISTS idx_comp_categories_active_sort ON public.competitive_exam_categories(is_active, sort_order);

-- Automatic updated_at trigger helper
CREATE OR REPLACE FUNCTION public.set_competitive_updated_at()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = now();
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_comp_categories_updated_at ON public.competitive_exam_categories;
CREATE TRIGGER trg_comp_categories_updated_at
    BEFORE UPDATE ON public.competitive_exam_categories
    FOR EACH ROW
    EXECUTE FUNCTION public.set_competitive_updated_at();

-- Seed initial canonical categories (Non-destructive UPSERT)
INSERT INTO public.competitive_exam_categories (slug, name, short_name, description, category_type, sort_order, is_active)
VALUES
    ('odisha-govt', 'Odisha State Govt Recruitment Exams', 'State Govt', 'Official previous year question papers and verified scoring keys for Odisha State Commissions (OSSSC, OSSC, Police, OPSC).', 'state', 1, true),
    ('entrances', 'College-to-Career & PG Entrance Exams', 'Entrances', 'State and National level entrance examination question papers with verified scoring keys (SAMS CPET, B.Ed, OJEE, NEET, JEE, CUET, GATE, CAT).', 'entrance', 2, true),
    ('national-govt', 'National Government & Central Recruitment', 'National Govt', 'Staff Selection Commission (SSC CGL/CHSL), UPSC, and central recruitment question papers.', 'national', 3, true),
    ('teaching', 'Teacher Eligibility & Teaching Recruitments', 'Teaching', 'Odisha Teacher Eligibility Test (OTET, OSSTET), CTET, and teaching cadre recruitment papers.', 'teaching', 4, true),
    ('banking', 'Banking & Insurance Recruitment Examinations', 'Banking', 'IBPS PO/Clerk, SBI PO/Clerk, and RBI grade examinations.', 'banking', 5, true),
    ('defence', 'Defence & Paramilitary Examinations', 'Defence', 'NDA, CDS, AFCAT, and CAPF recruitment papers.', 'defence', 6, true)
ON CONFLICT (slug) DO UPDATE
    SET name = EXCLUDED.name,
        short_name = EXCLUDED.short_name,
        description = EXCLUDED.description,
        category_type = EXCLUDED.category_type,
        updated_at = now();
