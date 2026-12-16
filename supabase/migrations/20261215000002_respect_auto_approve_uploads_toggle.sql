-- Respect site_settings.auto_approve_uploads in question_papers and paper_images RLS.
-- When auto_approve_uploads = true in Admin Settings, new uploads can insert directly
-- with status = 'approved' and attach page images within 15 minutes of creation.

CREATE OR REPLACE FUNCTION public.is_auto_approve_enabled()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT COALESCE(
    (SELECT s.auto_approve_uploads FROM public.site_settings s LIMIT 1),
    false
  );
$$;

REVOKE ALL ON FUNCTION public.is_auto_approve_enabled() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_auto_approve_enabled() TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.can_attach_paper_image(paper_id uuid)
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT EXISTS (
    SELECT 1
    FROM public.question_papers qp
    WHERE qp.id = paper_id
      AND (
        qp.status = 'pending'
        OR (
          qp.status = 'approved'
          AND public.is_auto_approve_enabled()
          AND qp.created_at > (now() - interval '15 minutes')
        )
      )
  );
$$;

REVOKE ALL ON FUNCTION public.can_attach_paper_image(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.can_attach_paper_image(uuid) TO anon, authenticated;

DROP POLICY IF EXISTS "Public submit pending question_papers" ON public.question_papers;
CREATE POLICY "Public submit pending question_papers"
  ON public.question_papers FOR INSERT TO anon
  WITH CHECK (
    status = 'pending'
    OR (status = 'approved' AND public.is_auto_approve_enabled())
  );

DROP POLICY IF EXISTS "Authenticated submit question_papers" ON public.question_papers;
CREATE POLICY "Authenticated submit question_papers"
  ON public.question_papers FOR INSERT TO authenticated
  WITH CHECK (
    status = 'pending'
    OR public.is_admin((SELECT auth.uid()))
    OR (status = 'approved' AND public.is_auto_approve_enabled())
  );

DROP POLICY IF EXISTS "Anon insert pending paper_images" ON public.paper_images;
CREATE POLICY "Anon insert pending paper_images"
  ON public.paper_images FOR INSERT TO anon
  WITH CHECK (
    page_number BETWEEN 1 AND 12
    AND public.can_attach_paper_image(question_paper_id)
  );

DROP POLICY IF EXISTS "Authenticated insert paper_images" ON public.paper_images;
CREATE POLICY "Authenticated insert paper_images"
  ON public.paper_images FOR INSERT TO authenticated
  WITH CHECK (
    page_number BETWEEN 1 AND 12
    AND (
      public.is_admin((SELECT auth.uid()))
      OR public.can_attach_paper_image(question_paper_id)
    )
  );
