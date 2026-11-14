import { createServerClient, parseCookieHeader, serializeCookieHeader } from '@supabase/ssr';
import type { Request, Response } from 'express';
import { getSupabaseEnvConfig } from '../../server/supabase.ts';

export interface CookieStoreAdapter {
  getAll: () => { name: string; value: string }[];
  setAll?: (cookiesToSet: { name: string; value: string; options?: Record<string, unknown> }[]) => void;
}

/**
 * Creates a server-side Supabase SSR client using SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY
 * compatible with both Express (req/res) and cookie-store adapters.
 */
export function createClient(reqOrCookieStore?: Request | CookieStoreAdapter, res?: Response) {
  const { url, publishableKey } = getSupabaseEnvConfig();

  const supabaseUrl =
    url ||
    process.env.SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    '';

  const supabaseKey =
    publishableKey ||
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    '';

  return createServerClient(supabaseUrl, supabaseKey, {
    cookies: {
      getAll() {
        if (!reqOrCookieStore) return [];
        if ('getAll' in reqOrCookieStore && typeof reqOrCookieStore.getAll === 'function') {
          return reqOrCookieStore.getAll();
        }
        const expressReq = reqOrCookieStore as Request;
        const parsed = parseCookieHeader(expressReq.headers?.cookie ?? '');
        return parsed.map((c) => ({ name: c.name, value: c.value ?? '' }));
      },
      setAll(cookiesToSet) {
        try {
          if (reqOrCookieStore && 'setAll' in reqOrCookieStore && typeof reqOrCookieStore.setAll === 'function') {
            reqOrCookieStore.setAll(cookiesToSet);
            return;
          }
          if (res && !res.headersSent) {
            cookiesToSet.forEach(({ name, value, options }) => {
              res.appendHeader('Set-Cookie', serializeCookieHeader(name, value, options));
            });
          }
        } catch {
          // Ignore if called after response headers were already committed
        }
      }
    }
  });
}
