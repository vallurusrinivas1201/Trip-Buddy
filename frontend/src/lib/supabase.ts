import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL || '';
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY || '';

export const isSupabaseConfigured = Boolean(
  supabaseUrl && 
  supabaseAnonKey && 
  !supabaseUrl.includes('your-project-id') &&
  !supabaseAnonKey.includes('your_supabase_anon_key')
);

// Fallback dummy URL to prevent createClient from crashing if unconfigured during initial dev
const safeUrl = isSupabaseConfigured ? supabaseUrl : 'https://placeholder.supabase.co';
const safeKey = isSupabaseConfigured ? supabaseAnonKey : 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.e30.placeholder';

export const supabase = createClient(safeUrl, safeKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
    storage: window.localStorage,
  },
});

export function formatAuthErrorMessage(
  error: { message?: string; name?: string } | null | undefined,
  fallback = 'An unexpected authentication error occurred.'
): string {
  const message = error?.message || '';
  const lower = message.toLowerCase();

  if (message.includes('Invalid login credentials')) {
    return 'Invalid email or password. Please verify and try again.';
  }
  if (message.includes('Email not confirmed')) {
    return 'Your email has not been confirmed yet. Please check your inbox.';
  }
  if (message.includes('User already registered')) {
    return 'An account with this email address already exists. Please log in.';
  }
  if (
    lower.includes('failed to fetch') ||
    lower.includes('networkerror') ||
    lower.includes('network request failed') ||
    error?.name === 'AuthRetryableFetchError'
  ) {
    return 'Unable to reach the Supabase authentication server. Your Supabase project may be paused or unreachable—please check/resume it in your Supabase Dashboard or verify VITE_SUPABASE_URL and your network DNS.';
  }

  return message || fallback;
}
