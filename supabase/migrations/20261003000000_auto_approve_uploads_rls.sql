-- Migration: 20261003000000_auto_approve_uploads_rls.sql
-- Description: Allow public uploads to be auto-approved when auto_approve_uploads setting is enabled

CREATE OR REPLACE FUNCTION public.should_auto_approve_uploads()
RETURNS BOOLEAN
LANGUAGE sql
SECURITY DEFINER
STABLE
AS $$
  SELECT COALESCE(
    (SELECT auto_approve_uploads FROM public.site_settings WHERE id = 'default' LIMIT 1),
    true
  );
$$;

ALTER POLICY "Public can upload question_papers" ON public.question_papers
  WITH CHECK (
    status = 'pending'
    OR (status = 'approved' AND public.should_auto_approve_uploads())
    OR (auth.uid() IS NOT NULL AND public.is_admin(auth.uid()))
  );
