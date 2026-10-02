-- Migration: 20261002040000_maintenance_timer.sql
-- Description: Add optional maintenance start and completion timer columns to site_settings

ALTER TABLE public.site_settings
ADD COLUMN IF NOT EXISTS maintenance_until TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS maintenance_start TIMESTAMPTZ;
