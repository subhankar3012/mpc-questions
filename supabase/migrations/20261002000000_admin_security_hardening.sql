-- ====================================================================
-- MPC Questions: Master Admin Security & Hardening Migration
-- 1. Server-enforced Admin Authorization (admin_users + is_admin())
-- 2. Append-Only Admin Audit Logging (admin_audit_logs)
-- 3. RLS Lockdown: Migrate all loose 'TO authenticated USING (true)'
--    policies to strict server-validated 'public.is_admin(auth.uid())'
-- ====================================================================

-- Step 1: Admin Users Table
CREATE TABLE IF NOT EXISTS public.admin_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'super_admin' CHECK (role IN ('super_admin', 'moderator', 'editor')),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT unique_admin_user_id UNIQUE (user_id),
  CONSTRAINT unique_admin_email UNIQUE (email)
);

CREATE INDEX IF NOT EXISTS idx_admin_users_lookup ON public.admin_users(user_id, is_active);
CREATE INDEX IF NOT EXISTS idx_admin_users_email ON public.admin_users(email);

ALTER TABLE public.admin_users ENABLE ROW LEVEL SECURITY;

-- Step 2: Server-Enforced is_admin() Function
-- SECURITY DEFINER with fixed search_path to prevent privilege escalation
CREATE OR REPLACE FUNCTION public.is_admin(lookup_uid UUID DEFAULT auth.uid())
RETURNS BOOLEAN
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  v_is_active BOOLEAN;
  v_user_email TEXT;
BEGIN
  -- Unauthenticated callers are never admins
  IF lookup_uid IS NULL THEN
    RETURN FALSE;
  END IF;

  -- 1. Check primary active admin record by UUID
  SELECT is_active INTO v_is_active
  FROM public.admin_users
  WHERE user_id = lookup_uid;

  IF v_is_active IS TRUE THEN
    RETURN TRUE;
  END IF;

  -- 2. Fallback bootstrap check for authorized root maintainer email
  SELECT email INTO v_user_email
  FROM auth.users
  WHERE id = lookup_uid;

  IF LOWER(v_user_email) = 'subhankardas1534@gmail.com' THEN
    -- Auto-provision or update admin_users table for this user
    INSERT INTO public.admin_users (user_id, email, role, is_active)
    VALUES (lookup_uid, LOWER(v_user_email), 'super_admin', true)
    ON CONFLICT (email) DO UPDATE
      SET user_id = EXCLUDED.user_id,
          is_active = true,
          updated_at = now();
    RETURN TRUE;
  END IF;

  RETURN FALSE;
END;
$$;

-- Grant execution to authenticated users
GRANT EXECUTE ON FUNCTION public.is_admin(UUID) TO authenticated;
REVOKE EXECUTE ON FUNCTION public.is_admin(UUID) FROM anon;

-- Admin users RLS: Only admins can view admin table
DROP POLICY IF EXISTS "Admins can view admin_users" ON public.admin_users;
CREATE POLICY "Admins can view admin_users"
  ON public.admin_users
  FOR SELECT
  TO authenticated
  USING (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Super admins can manage admin_users" ON public.admin_users;
CREATE POLICY "Super admins can manage admin_users"
  ON public.admin_users
  FOR ALL
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));


-- Step 3: Append-Only Admin Audit Logging Table
CREATE TABLE IF NOT EXISTS public.admin_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  admin_email TEXT NOT NULL,
  action TEXT NOT NULL,
  target_type TEXT,
  target_id TEXT,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  ip_address TEXT,
  user_agent TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Recommended Audit Indexes for Query Performance
CREATE INDEX IF NOT EXISTS idx_audit_admin_created ON public.admin_audit_logs(admin_user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_action_created ON public.admin_audit_logs(action, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_target ON public.admin_audit_logs(target_type, target_id);
CREATE INDEX IF NOT EXISTS idx_audit_created_desc ON public.admin_audit_logs(created_at DESC);

ALTER TABLE public.admin_audit_logs ENABLE ROW LEVEL SECURITY;

-- Audit Log Policies:
-- 1. Admins can view audit logs
DROP POLICY IF EXISTS "Admins can view audit logs" ON public.admin_audit_logs;
CREATE POLICY "Admins can view audit logs"
  ON public.admin_audit_logs
  FOR SELECT
  TO authenticated
  USING (public.is_admin(auth.uid()));

-- 2. Authenticated admins can append to audit logs
DROP POLICY IF EXISTS "Admins can insert audit logs" ON public.admin_audit_logs;
CREATE POLICY "Admins can insert audit logs"
  ON public.admin_audit_logs
  FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin(auth.uid()));

-- Notice: NO UPDATE and NO DELETE policies exist on admin_audit_logs.
-- Audit trail is strictly immutable and append-only.


-- Step 4: RLS Hardening Across All Admin-Managed Entities
-- Ensure every destructive/management operation checks public.is_admin(auth.uid())

-- 4.1 Colleges
DROP POLICY IF EXISTS "Admin manage colleges" ON public.colleges;
CREATE POLICY "Admin manage colleges"
  ON public.colleges
  FOR ALL
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

-- 4.2 Courses
DROP POLICY IF EXISTS "Admin manage courses" ON public.courses;
CREATE POLICY "Admin manage courses"
  ON public.courses
  FOR ALL
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

-- 4.3 Subjects
DROP POLICY IF EXISTS "Admin manage subjects" ON public.subjects;
CREATE POLICY "Admin manage subjects"
  ON public.subjects
  FOR ALL
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

-- 4.4 Question Papers (Preserve public read for published)
DROP POLICY IF EXISTS "Admin view all papers" ON public.question_papers;
CREATE POLICY "Admin view all papers"
  ON public.question_papers
  FOR SELECT
  TO authenticated
  USING (public.is_admin(auth.uid()));

DROP POLICY IF EXISTS "Admin manage question_papers" ON public.question_papers;
CREATE POLICY "Admin manage question_papers"
  ON public.question_papers
  FOR ALL
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

-- 4.5 Student Uploads (Preserve public create)
DROP POLICY IF EXISTS "Admin manage uploads" ON public.uploads;
CREATE POLICY "Admin manage uploads"
  ON public.uploads
  FOR ALL
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

-- 4.6 Donation Settings
DROP POLICY IF EXISTS "Admin can update donation settings" ON public.donation_settings;
DROP POLICY IF EXISTS "Admin can insert donation settings" ON public.donation_settings;
CREATE POLICY "Admin manage donation settings"
  ON public.donation_settings
  FOR ALL
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

-- 4.7 Donation Confirmations (Preserve public create for donor certificate claims)
DROP POLICY IF EXISTS "Admin can read donation confirmations" ON public.donation_confirmations;
DROP POLICY IF EXISTS "Admin can update donation confirmations" ON public.donation_confirmations;
CREATE POLICY "Admin manage donation confirmations"
  ON public.donation_confirmations
  FOR ALL
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));

-- 4.8 Question Paper Reports (Preserve public create for reporting broken papers)
DROP POLICY IF EXISTS "Admin can view paper reports" ON public.question_paper_reports;
DROP POLICY IF EXISTS "Admin can update paper reports" ON public.question_paper_reports;
CREATE POLICY "Admin manage paper reports"
  ON public.question_paper_reports
  FOR ALL
  TO authenticated
  USING (public.is_admin(auth.uid()))
  WITH CHECK (public.is_admin(auth.uid()));
