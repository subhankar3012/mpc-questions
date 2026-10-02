-- Fix Row-Level Security Policies for Public User Uploads
-- 1. Allow public/anon to view pending papers so INSERT ... RETURNING and previewing newly uploaded papers works
ALTER POLICY "Public can view approved question_papers" ON public.question_papers
  USING (status IN ('approved', 'pending'));

-- 2. Allow public/anon to upload question_papers with status = 'pending'
ALTER POLICY "Public can upload question_papers" ON public.question_papers
  WITH CHECK (status = 'pending' OR (auth.uid() IS NOT NULL AND public.is_admin(auth.uid())));

-- 3. Allow public/anon to insert paper_images for their pending or existing question paper
ALTER POLICY "Public can insert paper_images" ON public.paper_images
  WITH CHECK (
    page_number >= 1 AND page_number <= 30 AND
    EXISTS (
      SELECT 1 FROM public.question_papers qp
      WHERE qp.id = paper_images.question_paper_id
    )
  );
