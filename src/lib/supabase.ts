import { createClient, SupabaseClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn(
    '[Supabase] Warning: Missing VITE_SUPABASE_URL or VITE_SUPABASE_ANON_KEY. ' +
    'Please ensure environment variables are configured in .env or .env.local.'
  );
}

/**
 * Centralized Supabase Client for MPC Questions.
 * Repurposed from the existing 'Little Websites' backend infrastructure.
 * Credentials strictly sourced from environment variables.
 */
export const supabase: SupabaseClient = createClient(
  supabaseUrl,
  supabaseAnonKey,
  {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  }
);

/**
 * Connection metadata inspector.
 * Provides safe verification of connection readiness without creating dummy data or tables.
 */
export interface ConnectionStatus {
  isConfigured: boolean;
  supabaseUrl: string;
  projectRef: string | null;
  hasAnonKey: boolean;
  clientInitialized: boolean;
}

export function getSupabaseConnectionStatus(): ConnectionStatus {
  const refMatch = supabaseUrl.match(/https:\/\/([a-z0-9-]+)\.supabase\.co/i);
  const projectRef = refMatch ? refMatch[1] : null;

  return {
    isConfigured: Boolean(supabaseUrl && supabaseAnonKey),
    supabaseUrl,
    projectRef,
    hasAnonKey: Boolean(supabaseAnonKey && supabaseAnonKey.length > 20),
    clientInitialized: Boolean(supabase),
  };
}

/**
 * Sanitizes input before interpolating into PostgREST filter expressions
 * (such as .or() or full-text / like strings), removing characters that
 * can manipulate filter syntax: commas, parentheses, quotes, backslashes, percent signs.
 */
export function sanitizePostgrestFilter(value: string): string {
  if (!value) return "";
  return value.replace(/[,()\\"'%]/g, "").trim();
}

/**
 * Sanitizes an academic slug, course code, or identifier to prevent query injection
 * and malformed PostgREST filter syntax.
 */
export function sanitizeSlugOrCode(value: string): string {
  if (!value) return "";
  return value.replace(/[^a-zA-Z0-9_\-]/g, "").trim();
}

