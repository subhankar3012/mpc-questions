-- ====================================================================
-- MPC Questions: Competitive Module Migration 4/6
-- File: 20261110150000_create_competitive_rls_policies.sql
-- Description: Strict Row-Level Security (RLS) policies for Competitive tables
-- Architecture: Admin-Only Management + Public Read. Zero contributor upload surfaces.
-- Safety: Completely isolated to competitive_ tables. Zero touch to college policies.
-- ====================================================================

-- 1. Enable RLS on all 10 competitive tables
ALTER TABLE public.competitive_exam_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competitive_exam_clusters ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competitive_sub_categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competitive_cut_off_trends ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competitive_papers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competitive_paper_topics ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competitive_shift_audits ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competitive_questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competitive_question_options ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competitive_user_bookmarks ENABLE ROW LEVEL SECURITY;

-- ====================================================================
-- 2. PUBLIC READ POLICIES (Anonymous & Authenticated Normal Users)
-- ====================================================================

-- Categories: Public can read active categories
DROP POLICY IF EXISTS "Public can view active competitive categories" ON public.competitive_exam_categories;
CREATE POLICY "Public can view active competitive categories"
    ON public.competitive_exam_categories
    FOR SELECT
    TO anon, authenticated
    USING (is_active = true);

-- Exam Clusters: Public can read active exam clusters
DROP POLICY IF EXISTS "Public can view active competitive exam clusters" ON public.competitive_exam_clusters;
CREATE POLICY "Public can view active competitive exam clusters"
    ON public.competitive_exam_clusters
    FOR SELECT
    TO anon, authenticated
    USING (is_active = true);

-- Sub-Categories / Cadres: Public can read active sub-categories
DROP POLICY IF EXISTS "Public can view active competitive sub categories" ON public.competitive_sub_categories;
CREATE POLICY "Public can view active competitive sub categories"
    ON public.competitive_sub_categories
    FOR SELECT
    TO anon, authenticated
    USING (is_active = true);

-- Cut-Off Trends: Public can read verified cutoff trends of active exams
DROP POLICY IF EXISTS "Public can view competitive cut off trends" ON public.competitive_cut_off_trends;
CREATE POLICY "Public can view competitive cut off trends"
    ON public.competitive_cut_off_trends
    FOR SELECT
    TO anon, authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.competitive_exam_clusters c
            WHERE c.id = competitive_cut_off_trends.exam_id
              AND c.is_active = true
        )
    );

-- Papers: Public can ONLY read published & active papers (NO drafts or archived)
DROP POLICY IF EXISTS "Public can view published competitive papers" ON public.competitive_papers;
CREATE POLICY "Public can view published competitive papers"
    ON public.competitive_papers
    FOR SELECT
    TO anon, authenticated
    USING (is_active = true AND publication_status = 'published');

-- Paper Topics: Inherit visibility from published parent paper
DROP POLICY IF EXISTS "Public can view topics of published papers" ON public.competitive_paper_topics;
CREATE POLICY "Public can view topics of published papers"
    ON public.competitive_paper_topics
    FOR SELECT
    TO anon, authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.competitive_papers p
            WHERE p.id = competitive_paper_topics.paper_id
              AND p.is_active = true
              AND p.publication_status = 'published'
        )
    );

-- Shift Audits: Inherit visibility from published parent paper
DROP POLICY IF EXISTS "Public can view shift audits of published papers" ON public.competitive_shift_audits;
CREATE POLICY "Public can view shift audits of published papers"
    ON public.competitive_shift_audits
    FOR SELECT
    TO anon, authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.competitive_papers p
            WHERE p.id = competitive_shift_audits.paper_id
              AND p.is_active = true
              AND p.publication_status = 'published'
        )
    );

-- Questions: Inherit visibility from published parent paper
DROP POLICY IF EXISTS "Public can view questions of published papers" ON public.competitive_questions;
CREATE POLICY "Public can view questions of published papers"
    ON public.competitive_questions
    FOR SELECT
    TO anon, authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.competitive_papers p
            WHERE p.id = competitive_questions.paper_id
              AND p.is_active = true
              AND p.publication_status = 'published'
        )
    );

-- Question Options: Inherit visibility from question belonging to published paper
DROP POLICY IF EXISTS "Public can view options of published questions" ON public.competitive_question_options;
CREATE POLICY "Public can view options of published questions"
    ON public.competitive_question_options
    FOR SELECT
    TO anon, authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.competitive_questions q
            JOIN public.competitive_papers p ON p.id = q.paper_id
            WHERE q.id = competitive_question_options.question_id
              AND p.is_active = true
              AND p.publication_status = 'published'
        )
    );

-- ====================================================================
-- 3. USER BOOKMARKS POLICIES (Strict User Isolation)
-- ====================================================================

DROP POLICY IF EXISTS "Users can view their own bookmarks" ON public.competitive_user_bookmarks;
CREATE POLICY "Users can view their own bookmarks"
    ON public.competitive_user_bookmarks
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can create their own bookmarks" ON public.competitive_user_bookmarks;
CREATE POLICY "Users can create their own bookmarks"
    ON public.competitive_user_bookmarks
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete their own bookmarks" ON public.competitive_user_bookmarks;
CREATE POLICY "Users can delete their own bookmarks"
    ON public.competitive_user_bookmarks
    FOR DELETE
    TO authenticated
    USING (auth.uid() = user_id);

-- ====================================================================
-- 4. ADMINISTRATIVE ACCESS POLICIES (Server-Enforced public.is_admin())
-- Strictly restricts ALL mutation operations (INSERT, UPDATE, DELETE)
-- across all content tables to verified administrators.
-- ====================================================================

-- Admins full access to Categories
DROP POLICY IF EXISTS "Admins full management of competitive categories" ON public.competitive_exam_categories;
CREATE POLICY "Admins full management of competitive categories"
    ON public.competitive_exam_categories
    FOR ALL
    TO authenticated
    USING (public.is_admin(auth.uid()))
    WITH CHECK (public.is_admin(auth.uid()));

-- Admins full access to Exam Clusters
DROP POLICY IF EXISTS "Admins full management of competitive exam clusters" ON public.competitive_exam_clusters;
CREATE POLICY "Admins full management of competitive exam clusters"
    ON public.competitive_exam_clusters
    FOR ALL
    TO authenticated
    USING (public.is_admin(auth.uid()))
    WITH CHECK (public.is_admin(auth.uid()));

-- Admins full access to Sub Categories
DROP POLICY IF EXISTS "Admins full management of competitive sub categories" ON public.competitive_sub_categories;
CREATE POLICY "Admins full management of competitive sub categories"
    ON public.competitive_sub_categories
    FOR ALL
    TO authenticated
    USING (public.is_admin(auth.uid()))
    WITH CHECK (public.is_admin(auth.uid()));

-- Admins full access to Cut Off Trends
DROP POLICY IF EXISTS "Admins full management of competitive cutoff trends" ON public.competitive_cut_off_trends;
CREATE POLICY "Admins full management of competitive cutoff trends"
    ON public.competitive_cut_off_trends
    FOR ALL
    TO authenticated
    USING (public.is_admin(auth.uid()))
    WITH CHECK (public.is_admin(auth.uid()));

-- Admins full access to Papers (including drafts, archived, and publishing)
DROP POLICY IF EXISTS "Admins full management of competitive papers" ON public.competitive_papers;
CREATE POLICY "Admins full management of competitive papers"
    ON public.competitive_papers
    FOR ALL
    TO authenticated
    USING (public.is_admin(auth.uid()))
    WITH CHECK (public.is_admin(auth.uid()));

-- Admins full access to Paper Topics
DROP POLICY IF EXISTS "Admins full management of competitive paper topics" ON public.competitive_paper_topics;
CREATE POLICY "Admins full management of competitive paper topics"
    ON public.competitive_paper_topics
    FOR ALL
    TO authenticated
    USING (public.is_admin(auth.uid()))
    WITH CHECK (public.is_admin(auth.uid()));

-- Admins full access to Shift Audits
DROP POLICY IF EXISTS "Admins full management of competitive shift audits" ON public.competitive_shift_audits;
CREATE POLICY "Admins full management of competitive shift audits"
    ON public.competitive_shift_audits
    FOR ALL
    TO authenticated
    USING (public.is_admin(auth.uid()))
    WITH CHECK (public.is_admin(auth.uid()));

-- Admins full access to Questions
DROP POLICY IF EXISTS "Admins full management of competitive questions" ON public.competitive_questions;
CREATE POLICY "Admins full management of competitive questions"
    ON public.competitive_questions
    FOR ALL
    TO authenticated
    USING (public.is_admin(auth.uid()))
    WITH CHECK (public.is_admin(auth.uid()));

-- Admins full access to Question Options
DROP POLICY IF EXISTS "Admins full management of competitive question options" ON public.competitive_question_options;
CREATE POLICY "Admins full management of competitive question options"
    ON public.competitive_question_options
    FOR ALL
    TO authenticated
    USING (public.is_admin(auth.uid()))
    WITH CHECK (public.is_admin(auth.uid()));
