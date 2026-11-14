/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Browser-side Supabase client initialization for customer authentication.
 * Uses ONLY the safe public variables:
 *   - SUPABASE_URL (or VITE_SUPABASE_URL)
 *   - SUPABASE_PUBLISHABLE_KEY (or VITE_SUPABASE_PUBLISHABLE_KEY)
 *
 * Security Invariant:
 * Privileged credentials (SUPABASE_SECRET_KEY / sb_secret_*) are strictly rejected
 * on the browser client and must only ever exist in server-side code.
 */

import { createClient, SupabaseClient } from '@supabase/supabase-js';

declare const __SUPABASE_URL__: string | undefined;
declare const __SUPABASE_PUBLISHABLE_KEY__: string | undefined;

let browserSupabaseClient: SupabaseClient | null = null;
let configuredUrl = '';
let configuredPublishableKey = '';

function sanitizePublishableKey(key?: string | null): string {
  const trimmed = (key || '').trim();
  if (!trimmed) return '';
  // Never allow a Supabase secret key (sb_secret_...) to initialize in the browser
  if (trimmed.startsWith('sb_secret_')) {
    console.error('Security violation prevented: SUPABASE_SECRET_KEY must not be used in browser code.');
    return '';
  }
  return trimmed;
}

function resolveInitialEnv(): { url: string; publishableKey: string } {
  const metaEnv = (import.meta as unknown as { env?: Record<string, string | undefined> }).env || {};
  const url = (
    metaEnv.VITE_SUPABASE_URL ||
    (typeof __SUPABASE_URL__ !== 'undefined' ? __SUPABASE_URL__ : '') ||
    ''
  ).trim();

  const rawKey =
    metaEnv.VITE_SUPABASE_PUBLISHABLE_KEY ||
    (typeof __SUPABASE_PUBLISHABLE_KEY__ !== 'undefined' ? __SUPABASE_PUBLISHABLE_KEY__ : '') ||
    '';

  return {
    url,
    publishableKey: sanitizePublishableKey(rawKey)
  };
}

/**
 * Initializes or returns the singleton browser Supabase client using
 * SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY for customer authentication.
 */
export function getSupabaseBrowserClient(
  runtimeUrl?: string | null,
  runtimePublishableKey?: string | null
): SupabaseClient | null {
  const initial = resolveInitialEnv();
  const effectiveUrl = (runtimeUrl || configuredUrl || initial.url).trim();
  const effectiveKey = sanitizePublishableKey(
    runtimePublishableKey || configuredPublishableKey || initial.publishableKey
  );

  if (!effectiveUrl || !effectiveKey) {
    return null;
  }

  if (
    browserSupabaseClient &&
    configuredUrl === effectiveUrl &&
    configuredPublishableKey === effectiveKey
  ) {
    return browserSupabaseClient;
  }

  configuredUrl = effectiveUrl;
  configuredPublishableKey = effectiveKey;
  browserSupabaseClient = createClient(effectiveUrl, effectiveKey, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: 'nexora_supabase_auth'
    }
  });

  return browserSupabaseClient;
}

export function isSupabaseBrowserConfigured(): boolean {
  return Boolean(getSupabaseBrowserClient());
}
