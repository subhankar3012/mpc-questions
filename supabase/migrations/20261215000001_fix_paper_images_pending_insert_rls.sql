-- Fix anonymous/public insert into paper_images for pending papers.
-- 1. Use a read-only SECURITY DEFINER helper (is_pending_paper) so anon can attach
--    images to a pending paper without exposing pending question_papers to anon SELECT.
-- 2. Split anon vs authenticated INSERT policies so anon never calls is_admin(uuid)
--    (which is only granted to authenticated and threw "permission denied for function is_admin").

CREATE OR REPLACE FUNCTION public.is_pending_paper(paper_id uuid)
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
      AND qp.status = 'pending'
  );
$$;

REVOKE ALL ON FUNCTION public.is_pending_paper(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.is_pending_paper(uuid) TO anon, authenticated;

DROP POLICY IF EXISTS "Public insert pending paper_images" ON public.paper_images;
DROP POLICY IF EXISTS "Anon insert pending paper_images" ON public.paper_images;
DROP POLICY IF EXISTS "Authenticated insert paper_images" ON public.paper_images;

CREATE POLICY "Anon insert pending paper_images"
  ON public.paper_images FOR INSERT TO anon
  WITH CHECK (
    page_number BETWEEN 1 AND 12
    AND public.is_pending_paper(question_paper_id)
  );

CREATE POLICY "Authenticated insert paper_images"
  ON public.paper_images FOR INSERT TO authenticated
  WITH CHECK (
    page_number BETWEEN 1 AND 12
    AND (
      public.is_admin((SELECT auth.uid()))
      OR public.is_pending_paper(question_paper_id)
    )
  );
