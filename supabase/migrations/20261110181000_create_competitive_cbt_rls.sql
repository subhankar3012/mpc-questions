-- ====================================================================
-- MPC Questions: Competitive Module Migration 8/9 (CBT RLS Policies)
-- File: 20261110181000_create_competitive_cbt_rls.sql
-- Description: Strict Row-Level Security (RLS) for CBT test engine
-- Architecture: Candidate isolation + Zero answer leakage + Admin control
-- Safety: Additive RLS policies only on competitive_ test tables.
-- ====================================================================

-- 1. Enable RLS on all 3 CBT tables
ALTER TABLE public.competitive_test_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competitive_test_attempts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.competitive_test_responses ENABLE ROW LEVEL SECURITY;

-- ====================================================================
-- 2. TEST CONFIGURATIONS POLICIES
-- ====================================================================

-- Public read access to active configs of published papers
DROP POLICY IF EXISTS "Public can view active test configs of published papers" ON public.competitive_test_configs;
CREATE POLICY "Public can view active test configs of published papers"
    ON public.competitive_test_configs
    FOR SELECT
    TO anon, authenticated
    USING (
        is_active = true 
        AND is_enabled = true
        AND EXISTS (
            SELECT 1 FROM public.competitive_papers p
            WHERE p.id = competitive_test_configs.paper_id
              AND p.is_active = true
              AND p.publication_status = 'published'
        )
    );

-- Admin full management of test configs
DROP POLICY IF EXISTS "Admins full management of competitive test configs" ON public.competitive_test_configs;
CREATE POLICY "Admins full management of competitive test configs"
    ON public.competitive_test_configs
    FOR ALL
    TO authenticated
    USING (public.is_admin(auth.uid()))
    WITH CHECK (public.is_admin(auth.uid()));

-- ====================================================================
-- 3. TEST ATTEMPTS POLICIES (Strict User Isolation)
-- ====================================================================

-- Candidates can view only their own attempts
DROP POLICY IF EXISTS "Candidates can view their own test attempts" ON public.competitive_test_attempts;
CREATE POLICY "Candidates can view their own test attempts"
    ON public.competitive_test_attempts
    FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

-- Candidates can create their own test attempts
DROP POLICY IF EXISTS "Candidates can create their own test attempts" ON public.competitive_test_attempts;
CREATE POLICY "Candidates can create their own test attempts"
    ON public.competitive_test_attempts
    FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

-- Candidates can update their own in-progress test attempts (e.g. heartbeat)
DROP POLICY IF EXISTS "Candidates can update active attempts" ON public.competitive_test_attempts;
CREATE POLICY "Candidates can update active attempts"
    ON public.competitive_test_attempts
    FOR UPDATE
    TO authenticated
    USING (auth.uid() = user_id AND status = 'in_progress')
    WITH CHECK (auth.uid() = user_id);

-- Admins full access to all attempts
DROP POLICY IF EXISTS "Admins full access to competitive test attempts" ON public.competitive_test_attempts;
CREATE POLICY "Admins full access to competitive test attempts"
    ON public.competitive_test_attempts
    FOR ALL
    TO authenticated
    USING (public.is_admin(auth.uid()))
    WITH CHECK (public.is_admin(auth.uid()));

-- ====================================================================
-- 4. TEST RESPONSES POLICIES (Protected Submissions)
-- ====================================================================

-- Candidates can view responses of their own attempts
DROP POLICY IF EXISTS "Candidates can view responses of their own attempts" ON public.competitive_test_responses;
CREATE POLICY "Candidates can view responses of their own attempts"
    ON public.competitive_test_responses
    FOR SELECT
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.competitive_test_attempts a
            WHERE a.id = competitive_test_responses.attempt_id
              AND a.user_id = auth.uid()
        )
    );

-- Candidates can insert responses into their active attempts
DROP POLICY IF EXISTS "Candidates can insert responses into active attempts" ON public.competitive_test_responses;
CREATE POLICY "Candidates can insert responses into active attempts"
    ON public.competitive_test_responses
    FOR INSERT
    TO authenticated
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.competitive_test_attempts a
            WHERE a.id = competitive_test_responses.attempt_id
              AND a.user_id = auth.uid()
              AND a.status = 'in_progress'
              AND now() <= a.expires_at
        )
    );

-- Candidates can update their draft responses before submission
DROP POLICY IF EXISTS "Candidates can update responses of active attempts" ON public.competitive_test_responses;
CREATE POLICY "Candidates can update responses of active attempts"
    ON public.competitive_test_responses
    FOR UPDATE
    TO authenticated
    USING (
        EXISTS (
            SELECT 1 FROM public.competitive_test_attempts a
            WHERE a.id = competitive_test_responses.attempt_id
              AND a.user_id = auth.uid()
              AND a.status = 'in_progress'
              AND now() <= a.expires_at
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.competitive_test_attempts a
            WHERE a.id = competitive_test_responses.attempt_id
              AND a.user_id = auth.uid()
              AND a.status = 'in_progress'
              AND now() <= a.expires_at
        )
    );

-- Admins full access to all responses
DROP POLICY IF EXISTS "Admins full access to competitive test responses" ON public.competitive_test_responses;
CREATE POLICY "Admins full access to competitive test responses"
    ON public.competitive_test_responses
    FOR ALL
    TO authenticated
    USING (public.is_admin(auth.uid()))
    WITH CHECK (public.is_admin(auth.uid()));
