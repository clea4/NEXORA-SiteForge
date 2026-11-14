/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Server-side Supabase integration for NEXORA SiteForge™.
 * Supports the modern Supabase API key architecture:
 *   - SUPABASE_URL: Project URL
 *   - SUPABASE_PUBLISHABLE_KEY: Publishable key (sb_publishable_...) for customer authentication
 *   - SUPABASE_SECRET_KEY: Secret key (sb_secret_...) used ONLY in trusted server-side code
 *
 * Legacy SUPABASE_SERVICE_ROLE_KEY is not required.
 */

import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import type { Project, User } from '../src/types/schema.ts';

let cachedAuthClient: SupabaseClient | null = null;
let cachedAuthKey = '';
let cachedSecretClient: SupabaseClient | null = null;
let cachedSecretKey = '';

export interface SupabaseEnvConfig {
  url: string;
  publishableKey: string;
  secretKey: string;
  isAuthConfigured: boolean;
  isSecretConfigured: boolean;
}

/**
 * Reads Supabase environment variables dynamically from process.env.
 * Never requires SUPABASE_SERVICE_ROLE_KEY.
 */
export function getSupabaseEnvConfig(): SupabaseEnvConfig {
  const url = (
    process.env.SUPABASE_URL ||
    process.env.VITE_SUPABASE_URL ||
    process.env.NEXT_PUBLIC_SUPABASE_URL ||
    ''
  ).trim();
  const rawPublishable = (
    process.env.SUPABASE_PUBLISHABLE_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
    ''
  ).trim();

  // Guard: never treat a secret key as a publishable key
  const publishableKey = rawPublishable.startsWith('sb_secret_') ? '' : rawPublishable;
  const secretKey = (process.env.SUPABASE_SECRET_KEY || '').trim();

  return {
    url,
    publishableKey,
    secretKey,
    isAuthConfigured: Boolean(url && publishableKey),
    isSecretConfigured: Boolean(url && secretKey)
  };
}

/**
 * Returns a public-safe summary of the Supabase configuration suitable for
 * client runtime initialization. NEVER includes SUPABASE_SECRET_KEY.
 */
export function getPublicSupabaseConfig() {
  const cfg = getSupabaseEnvConfig();
  return {
    supabaseConfigured: cfg.isAuthConfigured,
    supabaseSecretConfiguredOnServer: cfg.isSecretConfigured,
    supabaseUrl: cfg.isAuthConfigured ? cfg.url : null,
    supabasePublishableKey: cfg.isAuthConfigured ? cfg.publishableKey : null
  };
}

/**
 * Initializes the Supabase client using SUPABASE_PUBLISHABLE_KEY for customer authentication flows
 * (signUp, signInWithPassword, getUser token verification).
 */
export function getSupabaseAuthClient(): SupabaseClient | null {
  const { url, publishableKey, isAuthConfigured } = getSupabaseEnvConfig();
  if (!isAuthConfigured) return null;

  const cacheSignature = `${url}::${publishableKey}`;
  if (cachedAuthClient && cachedAuthKey === cacheSignature) {
    return cachedAuthClient;
  }

  cachedAuthKey = cacheSignature;
  cachedAuthClient = createClient(url, publishableKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false
    }
  });
  return cachedAuthClient;
}

/**
 * Initializes the privileged Supabase client using SUPABASE_SECRET_KEY.
 * Strictly restricted to trusted server-side code.
 */
export function getSupabaseServerSecretClient(): SupabaseClient | null {
  const { url, secretKey, isSecretConfigured } = getSupabaseEnvConfig();
  if (!isSecretConfigured) return null;

  const cacheSignature = `${url}::${secretKey}`;
  if (cachedSecretClient && cachedSecretKey === cacheSignature) {
    return cachedSecretClient;
  }

  cachedSecretKey = cacheSignature;
  cachedSecretClient = createClient(url, secretKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false
    }
  });
  return cachedSecretClient;
}

/**
 * Synchronizes a customer account to Supabase Auth (and public.user_profiles when the table is provisioned).
 */
export async function syncCustomerAccountToSupabase(
  user: User,
  password?: string
): Promise<{ authSynced: boolean; profileTableSynced: boolean; supabaseAuthUserId?: string }> {
  const supabase = getSupabaseServerSecretClient();
  if (!supabase) {
    return { authSynced: false, profileTableSynced: false };
  }

  let authSynced = false;
  let profileTableSynced = false;
  let supabaseAuthUserId: string | undefined;

  try {
    const { data: listData } = await supabase.auth.admin.listUsers({ page: 1, perPage: 200 });
    const existingAuthUser = listData?.users?.find(
      u => u.email?.toLowerCase() === user.email.toLowerCase()
    );

    if (existingAuthUser) {
      supabaseAuthUserId = existingAuthUser.id;
      const updatePayload: Record<string, any> = {
        user_metadata: {
          ...existingAuthUser.user_metadata,
          siteforge_user_id: user.id,
          name: user.name,
          tier: user.tier
        }
      };
      if (password && password.length >= 6) {
        updatePayload.password = password;
      }
      const { error } = await supabase.auth.admin.updateUserById(existingAuthUser.id, updatePayload);
      authSynced = !error;
    } else if (password && password.length >= 6) {
      const { data: created, error } = await supabase.auth.admin.createUser({
        email: user.email.toLowerCase(),
        password,
        email_confirm: true,
        user_metadata: {
          siteforge_user_id: user.id,
          name: user.name,
          tier: user.tier
        }
      });
      if (!error && created?.user) {
        authSynced = true;
        supabaseAuthUserId = created.user.id;
      }
    }
  } catch {
    authSynced = false;
  }

  try {
    const { error } = await supabase.from('user_profiles').upsert(
      {
        id: user.id,
        auth_user_id: supabaseAuthUserId || null,
        email: user.email.toLowerCase(),
        name: user.name,
        role: user.role,
        tier: user.tier,
        credits: user.credits,
        monthly_ai_credits: user.monthlyAiCredits,
        ai_credits_used: user.aiCreditsUsed,
        project_limit: user.projectLimit,
        subscription_status: user.subscriptionStatus,
        stripe_customer_id: user.stripeCustomerId || null,
        stripe_subscription_id: user.stripeSubscriptionId || null,
        stripe_price_id: user.stripePriceId || null,
        billing_period_start: user.billingPeriodStart || null,
        billing_period_end: user.billingPeriodEnd || null,
        updated_at: new Date().toISOString()
      },
      { onConflict: 'id' }
    );
    profileTableSynced = !error;
  } catch {
    profileTableSynced = false;
  }

  return { authSynced, profileTableSynced, supabaseAuthUserId };
}

/**
 * Synchronizes a project record to Supabase public.projects when the table is provisioned.
 */
export async function syncProjectToSupabase(project: Project): Promise<boolean> {
  const supabase = getSupabaseServerSecretClient();
  if (!supabase) return false;

  try {
    const { error } = await supabase.from('projects').upsert(
      {
        id: project.id,
        user_id: project.userId,
        name: project.name,
        slug: project.slug,
        description: project.description,
        industry: project.industry,
        status: project.status,
        project_type: project.projectType || 'website',
        prompt: project.prompt || null,
        settings: project.settings || {},
        pages: project.pages || [],
        files: project.files || [],
        code_versions: project.codeVersions || [],
        deployment_config: project.deploymentConfig || {},
        created_at: project.createdAt,
        updated_at: project.updatedAt
      },
      { onConflict: 'id' }
    );
    return !error;
  } catch {
    return false;
  }
}

export async function deleteProjectFromSupabase(projectId: string): Promise<boolean> {
  const supabase = getSupabaseServerSecretClient();
  if (!supabase) return false;

  try {
    const { error } = await supabase.from('projects').delete().eq('id', projectId);
    return !error;
  } catch {
    return false;
  }
}

export async function fetchProjectsFromSupabase(): Promise<Project[]> {
  const supabase = getSupabaseServerSecretClient();
  if (!supabase) return [];

  try {
    const { data, error } = await supabase
      .from('projects')
      .select('*')
      .order('updated_at', { ascending: false })
      .limit(100);
    if (error || !Array.isArray(data)) return [];
    return data.map((row: any) => ({
      id: String(row.id),
      userId: String(row.user_id),
      name: String(row.name || 'Untitled Project'),
      slug: String(row.slug || 'untitled'),
      description: String(row.description || ''),
      industry: String(row.industry || 'General'),
      thumbnail:
        row.settings?.seo?.ogImage ||
        'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=800&q=80',
      status: (row.status as Project['status']) || 'draft',
      projectType: row.project_type || 'website',
      prompt: row.prompt || undefined,
      settings: row.settings || {},
      pages: Array.isArray(row.pages) ? row.pages : [],
      files: Array.isArray(row.files) ? row.files : undefined,
      codeVersions: Array.isArray(row.code_versions) ? row.code_versions : undefined,
      deploymentConfig: row.deployment_config || undefined,
      createdAt: String(row.created_at || new Date().toISOString()),
      updatedAt: String(row.updated_at || new Date().toISOString())
    }));
  } catch {
    return [];
  }
}

/**
 * Verifies a customer's Supabase access token (JWT) on the server using the
 * configured Supabase client and returns the verified customer identity.
 */
export async function verifySupabaseCustomerToken(accessToken: string): Promise<{
  id: string;
  email: string;
  name: string;
  emailVerified: boolean;
} | null> {
  if (!accessToken || accessToken.startsWith('nexora_sess_') || accessToken.startsWith('sf_')) {
    return null;
  }

  const client = getSupabaseAuthClient() || getSupabaseServerSecretClient();
  if (!client) return null;

  try {
    const { data, error } = await client.auth.getUser(accessToken);
    if (error || !data?.user || !data.user.email) {
      return null;
    }

    const meta = data.user.user_metadata || {};
    const displayName =
      meta.full_name ||
      meta.name ||
      data.user.email.split('@')[0] ||
      'SiteForge Customer';

    return {
      id: data.user.id,
      email: data.user.email.toLowerCase(),
      name: String(displayName),
      emailVerified: Boolean(data.user.email_confirmed_at)
    };
  } catch {
    return null;
  }
}
