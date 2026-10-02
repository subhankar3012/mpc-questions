-- Fix security definer view issue by setting security_invoker = true
-- This ensures the view enforces the row-level security (RLS) policies of the querying user.
ALTER VIEW public.admin_papers_overview SET (security_invoker = true);

-- Fix function mutable search path warning
ALTER FUNCTION public.sync_featured_project_on_settings() SET search_path = public;
