import { createServerClient, parseCookieHeader, serializeCookieHeader } from '@supabase/ssr';
import type { Request, Response, NextFunction } from 'express';
import { getSupabaseEnvConfig } from '../../server/supabase.ts';

/**
 * Express middleware that initializes an SSR Supabase client with SUPABASE_PUBLISHABLE_KEY
 * and refreshes cookie-backed Supabase sessions when present.
 */
export function supabaseSessionMiddleware(req: Request, res: Response, next: NextFunction) {
  const { url, publishableKey, isAuthConfigured } = getSupabaseEnvConfig();
  if (!isAuthConfigured) {
    return next();
  }

  try {
    createServerClient(url, publishableKey, {
      cookies: {
        getAll() {
          const parsed = parseCookieHeader(req.headers.cookie ?? '');
          return parsed.map((c) => ({ name: c.name, value: c.value ?? '' }));
        },
        setAll(cookiesToSet) {
          if (!res.headersSent) {
            cookiesToSet.forEach(({ name, value, options }) => {
              res.appendHeader('Set-Cookie', serializeCookieHeader(name, value, options));
            });
          }
        }
      }
    });
  } catch {
    // Non-blocking middleware
  }

  next();
}
