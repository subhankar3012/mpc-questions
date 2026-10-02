-- Migration: 20261002000001_site_settings.sql
-- Description: Institutional repository settings table with RLS hardening

CREATE TABLE IF NOT EXISTS public.site_settings (
  id TEXT PRIMARY KEY DEFAULT 'default',
  institution_name TEXT NOT NULL DEFAULT 'Maharaja Purna Chandra Autonomous College',
  institution_short TEXT NOT NULL DEFAULT 'MPC Autonomous College',
  tagline TEXT NOT NULL DEFAULT 'Official Digital Question Paper Repository',
  contact_email TEXT NOT NULL DEFAULT 'contact@mpcquestions.com',
  r2_public_url TEXT NOT NULL DEFAULT 'https://pub-ca460f094fec4b0d9566c50cc2847595.r2.dev',
  auto_approve_uploads BOOLEAN NOT NULL DEFAULT true,
  max_upload_size_mb INTEGER NOT NULL DEFAULT 10,
  maintenance_mode BOOLEAN NOT NULL DEFAULT false,
  maintenance_message TEXT NOT NULL DEFAULT 'The repository is currently undergoing scheduled maintenance. Please check back shortly.',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc', now()),
  updated_by UUID REFERENCES auth.users(id)
);

ALTER TABLE public.site_settings ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public can view site settings" ON public.site_settings;
CREATE POLICY "Public can view site settings"
  ON public.site_settings FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Admin can update site settings" ON public.site_settings;
CREATE POLICY "Admin can update site settings"
  ON public.site_settings FOR UPDATE
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Admin can insert site settings" ON public.site_settings;
CREATE POLICY "Admin can insert site settings"
  ON public.site_settings FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin(auth.uid()));

INSERT INTO public.site_settings (id)
VALUES ('default')
ON CONFLICT (id) DO NOTHING;
