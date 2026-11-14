import { createBrowserClient } from '@supabase/ssr';

declare const __SUPABASE_URL__: string | undefined;
declare const __SUPABASE_PUBLISHABLE_KEY__: string | undefined;

export function createClient(runtimeUrl?: string, runtimeKey?: string) {
  const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env || {};

  const supabaseUrl = (
    runtimeUrl ||
    metaEnv.VITE_SUPABASE_URL ||
    metaEnv.NEXT_PUBLIC_SUPABASE_URL ||
    (typeof __SUPABASE_URL__ !== 'undefined' ? __SUPABASE_URL__ : '') ||
    ''
  ).trim();

  const rawKey = (
    runtimeKey ||
    metaEnv.VITE_SUPABASE_PUBLISHABLE_KEY ||
    metaEnv.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    (typeof __SUPABASE_PUBLISHABLE_KEY__ !== 'undefined' ? __SUPABASE_PUBLISHABLE_KEY__ : '') ||
    ''
  ).trim();

  if (rawKey.startsWith('sb_secret_')) {
    throw new Error('Security Error: SUPABASE_SECRET_KEY must never be used in browser client code.');
  }

  return createBrowserClient(supabaseUrl, rawKey);
}
