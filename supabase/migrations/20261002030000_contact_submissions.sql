-- Migration: 20261002030000_contact_submissions.sql
-- Description: Stores public student contact inquiries, copyright takedown requests, blurry paper reports, and archive feedback with admin management RLS

CREATE TABLE IF NOT EXISTS public.contact_submissions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  email TEXT NOT NULL,
  reason TEXT NOT NULL DEFAULT 'feedback',
  message TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'unread' CHECK (status IN ('unread', 'in_progress', 'resolved', 'archived')),
  admin_notes TEXT,
  replied_at TIMESTAMPTZ,
  reply_content TEXT,
  replied_by UUID REFERENCES auth.users(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now())
);

ALTER TABLE public.contact_submissions ENABLE ROW LEVEL SECURITY;

-- 1. Public Insertion: Anyone can submit a contact note without authentication
DROP POLICY IF EXISTS "Public can submit contact inquiries" ON public.contact_submissions;
CREATE POLICY "Public can submit contact inquiries"
  ON public.contact_submissions FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    char_length(name) >= 2 AND
    char_length(email) >= 5 AND
    char_length(message) >= 5
  );

-- 2. Admin Viewing: Only verified administrators can read submissions
DROP POLICY IF EXISTS "Admins can view contact inquiries" ON public.contact_submissions;
CREATE POLICY "Admins can view contact inquiries"
  ON public.contact_submissions FOR SELECT
  TO authenticated
  USING (public.is_admin(auth.uid()));

-- 3. Admin Updating: Only administrators can update submission status or reply notes
DROP POLICY IF EXISTS "Admins can update contact inquiries" ON public.contact_submissions;
CREATE POLICY "Admins can update contact inquiries"
  ON public.contact_submissions FOR UPDATE
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

-- 4. Admin Deletion: Only administrators can purge archived submissions
DROP POLICY IF EXISTS "Admins can delete contact inquiries" ON public.contact_submissions;
CREATE POLICY "Admins can delete contact inquiries"
  ON public.contact_submissions FOR DELETE
  TO authenticated
  USING (public.is_admin(auth.uid()));

-- Performance Indexes
CREATE INDEX IF NOT EXISTS idx_contact_submissions_created_at ON public.contact_submissions (created_at DESC);
CREATE INDEX IF NOT EXISTS idx_contact_submissions_status ON public.contact_submissions (status);
CREATE INDEX IF NOT EXISTS idx_contact_submissions_reason ON public.contact_submissions (reason);
