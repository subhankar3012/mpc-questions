-- Migration: Create donation_confirmations table with RLS
CREATE TABLE IF NOT EXISTS public.donation_confirmations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  certificate_id TEXT UNIQUE NOT NULL,
  donor_name TEXT NOT NULL,
  donor_course TEXT DEFAULT '',
  amount NUMERIC(10, 2) NOT NULL,
  utr_number TEXT DEFAULT '',
  upi_id_paid_to TEXT NOT NULL DEFAULT 'mpcquestions@upi',
  status TEXT NOT NULL DEFAULT 'submitted',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  verified_at TIMESTAMPTZ
);

ALTER TABLE public.donation_confirmations ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can submit donation confirmation" ON public.donation_confirmations;
CREATE POLICY "Public can submit donation confirmation"
  ON public.donation_confirmations
  FOR INSERT
  WITH CHECK (true);

DROP POLICY IF EXISTS "Public can read donation confirmations" ON public.donation_confirmations;
CREATE POLICY "Public can read donation confirmations"
  ON public.donation_confirmations
  FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Admin can update donation confirmations" ON public.donation_confirmations;
CREATE POLICY "Admin can update donation confirmations"
  ON public.donation_confirmations
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);
