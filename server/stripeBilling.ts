/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Server-Only Stripe Subscription & Webhook Integration for NEXORA SiteForge™.
 *
 * Security Invariants:
 * 1. STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, and SUPABASE_SECRET_KEY are used
 *    exclusively on the server and never exposed to the browser.
 * 2. Incoming webhooks at POST /api/stripe/webhook must be cryptographically verified
 *    using STRIPE_WEBHOOK_SECRET and the exact raw request body Buffer.
 * 3. Duplicate Stripe events (by event.id) are strictly ignored (idempotent processing).
 * 4. Paid AI credits are NEVER granted from a client-side checkout redirect URL.
 *    Credits are granted ONLY after verified payment and active subscription status.
 * 5. Monthly AI credit allowances are enforced as:
 *    - Free: 5 credits / month
 *    - Starter ($19): 50 credits / month
 *    - Pro ($39): 150 credits / month
 *    - Business ($99): 500 credits / month
 */

import Stripe from 'stripe';
import { db, TIER_LIMITS } from './db.ts';
import { getSupabaseServerSecretClient } from './supabase.ts';
import type {
  CustomerSubscriptionRecord,
  ProcessedStripeWebhookEvent,
  SubscriptionBillingStatus,
  User,
  UserTier
} from '../src/types/schema.ts';

export const PLAN_CREDIT_ALLOWANCES: Record<
  UserTier,
  { monthlyAiCredits: number; projectLimit: number; displayName: string }
> = {
  free: {
    monthlyAiCredits: TIER_LIMITS.free.monthlyCredits, // 5
    projectLimit: TIER_LIMITS.free.projectLimit, // 3
    displayName: 'Free'
  },
  starter: {
    monthlyAiCredits: TIER_LIMITS.starter.monthlyCredits, // 50
    projectLimit: TIER_LIMITS.starter.projectLimit, // 10
    displayName: 'Starter'
  },
  creator: {
    monthlyAiCredits: TIER_LIMITS.creator.monthlyCredits, // 50
    projectLimit: TIER_LIMITS.creator.projectLimit, // 10
    displayName: 'Starter / Creator'
  },
  pro: {
    monthlyAiCredits: TIER_LIMITS.pro.monthlyCredits, // 150
    projectLimit: TIER_LIMITS.pro.projectLimit, // 25
    displayName: 'Pro'
  },
  business: {
    monthlyAiCredits: TIER_LIMITS.business.monthlyCredits, // 500
    projectLimit: TIER_LIMITS.business.projectLimit, // 999
    displayName: 'Business'
  },
  agency: {
    monthlyAiCredits: TIER_LIMITS.agency.monthlyCredits, // 1000
    projectLimit: TIER_LIMITS.agency.projectLimit, // 999
    displayName: 'Agency'
  }
};

export const SUPPORTED_STRIPE_WEBHOOK_EVENTS = [
  'checkout.session.completed',
  'customer.subscription.created',
  'customer.subscription.updated',
  'customer.subscription.deleted',
  'invoice.paid',
  'invoice.payment_failed'
] as const;

let cachedStripeClient: Stripe | null = null;
let cachedStripeSecret = '';
const resolvedProductToPriceCache: Record<string, string> = {};
const resolvedPriceToTierCache: Record<string, UserTier> = {
  // Known verified Stripe catalog mappings for SiteForge Starter ($19), Pro ($39), Business ($99)
  price_1UYSNf1r0U9nQN1f1Uf1tnE3: 'starter',
  prod_VZbaCTBJ3I4WoJ: 'starter',
  price_1UYSQJ1r0U9nQN1fEIVy8NXV: 'pro',
  prod_VZbd9LBd29EdiG: 'pro',
  price_1UYSRf1r0U9nQN1fbI20oDui: 'business',
  prod_VZbe8An1ArmX9D: 'business'
};

export function getStripeServerClient(): Stripe | null {
  const secretKey = (process.env.STRIPE_SECRET_KEY || '').trim();
  if (!secretKey) return null;

  if (cachedStripeClient && cachedStripeSecret === secretKey) {
    return cachedStripeClient;
  }

  cachedStripeSecret = secretKey;
  cachedStripeClient = new Stripe(secretKey);
  return cachedStripeClient;
}

export function getStripeConfigStatus() {
  const secretKey = (process.env.STRIPE_SECRET_KEY || '').trim();
  const webhookSecret = (process.env.STRIPE_WEBHOOK_SECRET || '').trim();
  const isTestMode =
    !secretKey || secretKey.startsWith('sk_test_') || secretKey.startsWith('rk_test_');

  return {
    stripeSecretConfigured: Boolean(secretKey),
    stripeWebhookSecretConfigured: Boolean(webhookSecret),
    mode: secretKey ? (isTestMode ? 'stripe_test_mode' : 'stripe_live_mode') : 'unconfigured',
    isTestMode,
    priceIdsConfigured: {
      starter: Boolean(process.env.STRIPE_PRICE_ID_STARTER),
      pro: Boolean(process.env.STRIPE_PRICE_ID_PRO),
      business: Boolean(process.env.STRIPE_PRICE_ID_BUSINESS)
    },
    creditAllowances: {
      free: PLAN_CREDIT_ALLOWANCES.free.monthlyAiCredits,
      starter: PLAN_CREDIT_ALLOWANCES.starter.monthlyAiCredits,
      pro: PLAN_CREDIT_ALLOWANCES.pro.monthlyAiCredits,
      business: PLAN_CREDIT_ALLOWANCES.business.monthlyAiCredits
    }
  };
}

/**
 * Resolves a configured Stripe Price ID or Product ID (`prod_...`) to an active Stripe `price_...` ID.
 * If the environment variable contains a `prod_...` Product ID, queries Stripe for its default/active Price ID.
 */
export async function resolveStripePriceIdForTier(
  tier: UserTier,
  billingCycle: 'monthly' | 'annual' = 'monthly'
): Promise<string | null> {
  const normalizedTier: UserTier = tier === 'creator' ? 'starter' : tier;
  const priceEnvMap: Record<string, string | undefined> = {
    starter:
      billingCycle === 'annual'
        ? process.env.STRIPE_PRICE_ID_STARTER_ANNUAL || process.env.STRIPE_PRICE_ID_STARTER
        : process.env.STRIPE_PRICE_ID_STARTER,
    pro:
      billingCycle === 'annual'
        ? process.env.STRIPE_PRICE_ID_PRO_ANNUAL || process.env.STRIPE_PRICE_ID_PRO
        : process.env.STRIPE_PRICE_ID_PRO,
    business:
      billingCycle === 'annual'
        ? process.env.STRIPE_PRICE_ID_BUSINESS_ANNUAL || process.env.STRIPE_PRICE_ID_BUSINESS
        : process.env.STRIPE_PRICE_ID_BUSINESS,
    agency:
      billingCycle === 'annual'
        ? process.env.STRIPE_PRICE_ID_AGENCY_ANNUAL || process.env.STRIPE_PRICE_ID_AGENCY
        : process.env.STRIPE_PRICE_ID_AGENCY
  };

  const configuredId = (priceEnvMap[normalizedTier] || '').trim();
  if (!configuredId) return null;

  if (configuredId.startsWith('price_')) {
    resolvedPriceToTierCache[configuredId] = normalizedTier;
    return configuredId;
  }

  if (configuredId.startsWith('prod_')) {
    resolvedPriceToTierCache[configuredId] = normalizedTier;
    const cacheKey = `${configuredId}:${billingCycle}`;
    if (resolvedProductToPriceCache[cacheKey]) {
      return resolvedProductToPriceCache[cacheKey];
    }

    const stripe = getStripeServerClient();
    if (stripe) {
      try {
        const product = await stripe.products.retrieve(configuredId, {
          expand: ['default_price']
        });
        const defaultPrice = product.default_price;
        if (defaultPrice && typeof defaultPrice === 'object' && 'id' in defaultPrice) {
          resolvedProductToPriceCache[cacheKey] = defaultPrice.id;
          resolvedPriceToTierCache[defaultPrice.id] = normalizedTier;
          return defaultPrice.id;
        }
        if (typeof defaultPrice === 'string' && defaultPrice.startsWith('price_')) {
          resolvedProductToPriceCache[cacheKey] = defaultPrice;
          resolvedPriceToTierCache[defaultPrice] = normalizedTier;
          return defaultPrice;
        }

        const prices = await stripe.prices.list({ product: configuredId, active: true, limit: 10 });
        const targetInterval = billingCycle === 'annual' ? 'year' : 'month';
        const matched =
          prices.data.find(p => p.recurring?.interval === targetInterval) || prices.data[0];
        if (matched?.id) {
          resolvedProductToPriceCache[cacheKey] = matched.id;
          resolvedPriceToTierCache[matched.id] = normalizedTier;
          return matched.id;
        }
      } catch {
        // Fall back to inline price_data if product lookup fails
      }
    }
  }

  return null;
}

/**
 * Resolves a Stripe Price ID, Product ID, or metadata string to a canonical SiteForge UserTier
 * (starter -> 50 credits, pro -> 150 credits, business -> 500 credits).
 */
export function resolveTierFromPriceOrMetadata(
  priceId?: string | null,
  metadata?: Record<string, any> | null,
  lookupKey?: string | null,
  productId?: string | null
): UserTier | null {
  const cleanPriceId = (priceId || '').trim();
  const cleanProductId = (productId || '').trim();

  // 1. Check cached Price/Product mappings & configured environment variables
  const envPriceMap: Record<string, UserTier> = { ...resolvedPriceToTierCache };
  if (process.env.STRIPE_PRICE_ID_STARTER) envPriceMap[process.env.STRIPE_PRICE_ID_STARTER.trim()] = 'starter';
  if (process.env.STRIPE_PRICE_ID_STARTER_ANNUAL) envPriceMap[process.env.STRIPE_PRICE_ID_STARTER_ANNUAL.trim()] = 'starter';
  if (process.env.STRIPE_PRICE_ID_PRO) envPriceMap[process.env.STRIPE_PRICE_ID_PRO.trim()] = 'pro';
  if (process.env.STRIPE_PRICE_ID_PRO_ANNUAL) envPriceMap[process.env.STRIPE_PRICE_ID_PRO_ANNUAL.trim()] = 'pro';
  if (process.env.STRIPE_PRICE_ID_BUSINESS) envPriceMap[process.env.STRIPE_PRICE_ID_BUSINESS.trim()] = 'business';
  if (process.env.STRIPE_PRICE_ID_BUSINESS_ANNUAL) envPriceMap[process.env.STRIPE_PRICE_ID_BUSINESS_ANNUAL.trim()] = 'business';
  if (process.env.STRIPE_PRICE_ID_AGENCY) envPriceMap[process.env.STRIPE_PRICE_ID_AGENCY.trim()] = 'agency';

  if (cleanPriceId && envPriceMap[cleanPriceId]) {
    return envPriceMap[cleanPriceId];
  }
  if (cleanProductId && envPriceMap[cleanProductId]) {
    return envPriceMap[cleanProductId];
  }

  // 2. Check explicit metadata.tier or metadata.plan
  const rawMetaTier = String(metadata?.tier || metadata?.plan || lookupKey || '')
    .trim()
    .toLowerCase();
  if (rawMetaTier === 'starter' || rawMetaTier === 'creator') return 'starter';
  if (rawMetaTier === 'pro') return 'pro';
  if (rawMetaTier === 'business') return 'business';
  if (rawMetaTier === 'agency') return 'agency';
  if (rawMetaTier === 'free') return 'free';

  // 3. Check Price ID naming conventions (e.g. price_starter_monthly, price_test_pro, price_business)
  const lowerPrice = cleanPriceId.toLowerCase();
  if (lowerPrice.includes('business')) return 'business';
  if (lowerPrice.includes('agency')) return 'agency';
  if (lowerPrice.includes('pro')) return 'pro';
  if (lowerPrice.includes('starter') || lowerPrice.includes('creator')) return 'starter';

  return null;
}

/**
 * Maps Stripe subscription status strings to SiteForge SubscriptionBillingStatus.
 */
export function mapStripeSubscriptionStatus(stripeStatus?: string | null): SubscriptionBillingStatus {
  switch ((stripeStatus || '').toLowerCase()) {
    case 'active':
      return 'active';
    case 'trialing':
      return 'trial';
    case 'past_due':
      return 'past_due';
    case 'canceled':
    case 'incomplete_expired':
      return 'canceled';
    case 'incomplete':
      return 'incomplete';
    case 'unpaid':
      return 'unpaid';
    default:
      return 'incomplete';
  }
}

function unixSecondsToIso(timestampSeconds?: number | null, fallbackIso?: string): string {
  if (typeof timestampSeconds === 'number' && timestampSeconds > 0) {
    return new Date(timestampSeconds * 1000).toISOString();
  }
  return fallbackIso || new Date().toISOString();
}

/**
 * Verifies the incoming Stripe webhook signature using STRIPE_WEBHOOK_SECRET and the raw Buffer body.
 */
export function verifyStripeWebhookSignature(
  rawBody: Buffer | undefined,
  signatureHeader: string | string[] | undefined
): { valid: boolean; event?: Stripe.Event; error?: string; statusCode?: number } {
  const webhookSecret = (process.env.STRIPE_WEBHOOK_SECRET || '').trim();
  if (!webhookSecret) {
    return {
      valid: false,
      statusCode: 503,
      error: 'STRIPE_WEBHOOK_SECRET is not configured on the server.'
    };
  }

  if (!signatureHeader || typeof signatureHeader !== 'string' || !signatureHeader.trim()) {
    return {
      valid: false,
      statusCode: 400,
      error: 'Missing Stripe-Signature header.'
    };
  }

  if (!rawBody || !Buffer.isBuffer(rawBody) || rawBody.length === 0) {
    return {
      valid: false,
      statusCode: 400,
      error: 'Webhook verification requires the exact raw request body Buffer.'
    };
  }

  try {
    const stripe = getStripeServerClient() || new Stripe('sk_test_webhook_verifier_only');
    const event = stripe.webhooks.constructEvent(rawBody, signatureHeader, webhookSecret);
    return { valid: true, event };
  } catch (err: any) {
    return {
      valid: false,
      statusCode: 400,
      error: `Webhook signature verification failed: ${err?.message || 'Invalid signature'}`
    };
  }
}

/**
 * Checks if a Stripe event ID has already been processed (checks both local DB and Supabase).
 */
async function isDuplicateStripeEvent(eventId: string): Promise<boolean> {
  if (db.hasProcessedStripeWebhookEvent(eventId)) {
    return true;
  }

  const supabase = getSupabaseServerSecretClient();
  if (supabase) {
    try {
      const { data } = await supabase
        .from('stripe_webhook_events')
        .select('event_id')
        .eq('event_id', eventId)
        .maybeSingle();
      if (data?.event_id) {
        return true;
      }
    } catch {
      // Table may not exist yet; local db idempotency still protects against duplicates
    }
  }

  return false;
}

/**
 * Persists the processed webhook event and subscription record to both local DB and Supabase
 * (public.customer_subscriptions, public.stripe_webhook_events, and Supabase Auth app_metadata).
 */
async function persistSubscriptionAndEventToSupabase(
  subscriptionRecord: CustomerSubscriptionRecord | null,
  eventRecord: ProcessedStripeWebhookEvent
): Promise<{ supabaseTableSynced: boolean; supabaseAuthSynced: boolean }> {
  let supabaseTableSynced = false;
  let supabaseAuthSynced = false;
  const supabase = getSupabaseServerSecretClient();

  if (supabase) {
    try {
      const { error: eventErr } = await supabase.from('stripe_webhook_events').upsert(
        {
          event_id: eventRecord.eventId,
          event_type: eventRecord.eventType,
          livemode: eventRecord.livemode,
          stripe_customer_id: eventRecord.stripeCustomerId || null,
          stripe_subscription_id: eventRecord.stripeSubscriptionId || null,
          user_id: eventRecord.userId || null,
          status: eventRecord.status,
          summary: eventRecord.summary,
          processed_at: eventRecord.processedAt
        },
        { onConflict: 'event_id' }
      );

      if (subscriptionRecord) {
        const { error: subErr } = await supabase.from('customer_subscriptions').upsert(
          {
            id: subscriptionRecord.id,
            user_id: subscriptionRecord.userId,
            user_email: subscriptionRecord.userEmail,
            stripe_customer_id: subscriptionRecord.stripeCustomerId,
            stripe_subscription_id: subscriptionRecord.stripeSubscriptionId,
            stripe_price_id: subscriptionRecord.stripePriceId,
            tier: subscriptionRecord.tier,
            subscription_status: subscriptionRecord.subscriptionStatus,
            monthly_ai_credits: subscriptionRecord.monthlyAiCredits,
            credits_remaining: subscriptionRecord.creditsRemaining,
            billing_period_start: subscriptionRecord.billingPeriodStart,
            billing_period_end: subscriptionRecord.billingPeriodEnd,
            cancel_at_period_end: subscriptionRecord.cancelAtPeriodEnd,
            livemode: subscriptionRecord.livemode,
            last_stripe_event_id: subscriptionRecord.lastStripeEventId,
            updated_at: subscriptionRecord.updatedAt
          },
          { onConflict: 'stripe_subscription_id' }
        );
        supabaseTableSynced = !eventErr && !subErr;
      } else {
        supabaseTableSynced = !eventErr;
      }
    } catch {
      supabaseTableSynced = false;
    }

    // Also sync the customer's subscription state into Supabase Auth app_metadata for the matching email
    if (subscriptionRecord?.userEmail) {
      try {
        const { data: listData } = await supabase.auth.admin.listUsers({ page: 1, perPage: 200 });
        const matchedAuthUser = listData?.users?.find(
          u => u.email?.toLowerCase() === subscriptionRecord.userEmail.toLowerCase()
        );
        if (matchedAuthUser) {
          const { error: updateAuthErr } = await supabase.auth.admin.updateUserById(
            matchedAuthUser.id,
            {
              app_metadata: {
                ...matchedAuthUser.app_metadata,
                siteforge_subscription: {
                  tier: subscriptionRecord.tier,
                  subscriptionStatus: subscriptionRecord.subscriptionStatus,
                  stripeCustomerId: subscriptionRecord.stripeCustomerId,
                  stripeSubscriptionId: subscriptionRecord.stripeSubscriptionId,
                  stripePriceId: subscriptionRecord.stripePriceId,
                  monthlyAiCredits: subscriptionRecord.monthlyAiCredits,
                  creditsRemaining: subscriptionRecord.creditsRemaining,
                  billingPeriodStart: subscriptionRecord.billingPeriodStart,
                  billingPeriodEnd: subscriptionRecord.billingPeriodEnd,
                  lastStripeEventId: subscriptionRecord.lastStripeEventId,
                  updatedAt: subscriptionRecord.updatedAt
                }
              }
            }
          );
          supabaseAuthSynced = !updateAuthErr;
        }
      } catch {
        supabaseAuthSynced = false;
      }
    }
  }

  return { supabaseTableSynced, supabaseAuthSynced };
}

/**
 * Resolves the NEXORA SiteForge customer account associated with a Stripe webhook payload.
 */
function findCustomerForStripeEvent(params: {
  userId?: string | null;
  email?: string | null;
  stripeCustomerId?: string | null;
  stripeSubscriptionId?: string | null;
}): User | undefined {
  if (params.userId) {
    const byId = db.getUserById(params.userId);
    if (byId) return byId;
  }
  if (params.stripeSubscriptionId) {
    const bySub = db.getUserByStripeSubscriptionId(params.stripeSubscriptionId);
    if (bySub) return bySub;
    const subRecord = db.getCustomerSubscriptionByStripeSubscriptionId(params.stripeSubscriptionId);
    if (subRecord) {
      const bySubUser = db.getUserById(subRecord.userId);
      if (bySubUser) return bySubUser;
    }
  }
  if (params.stripeCustomerId) {
    const byCust = db.getUserByStripeCustomerId(params.stripeCustomerId);
    if (byCust) return byCust;
    const custRecord = db.getCustomerSubscriptionByStripeCustomerId(params.stripeCustomerId);
    if (custRecord) {
      const byCustUser = db.getUserById(custRecord.userId);
      if (byCustUser) return byCustUser;
    }
  }
  if (params.email) {
    const byEmail = db.getUserByEmail(params.email);
    if (byEmail) return byEmail;
  }
  return undefined;
}

/**
 * Processes a verified Stripe webhook event idempotently.
 */
export async function processVerifiedStripeWebhookEvent(event: Stripe.Event): Promise<{
  received: boolean;
  duplicate: boolean;
  eventId: string;
  eventType: string;
  status: 'processed' | 'ignored';
  summary: string;
  subscription?: CustomerSubscriptionRecord | null;
  supabaseSynced?: boolean;
  supabaseAuthSynced?: boolean;
}> {
  // 1. Check duplicate event ID (Idempotency)
  if (await isDuplicateStripeEvent(event.id)) {
    const existing = db.getProcessedStripeWebhookEvent(event.id);
    return {
      received: true,
      duplicate: true,
      eventId: event.id,
      eventType: event.type,
      status: existing?.status || 'processed',
      summary: existing?.summary || `Duplicate event ${event.id} skipped.`
    };
  }

  const nowIso = new Date().toISOString();
  const defaultPeriodEndIso = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
  let subscriptionRecord: CustomerSubscriptionRecord | null = null;
  let summary = `Unhandled event type ${event.type}`;
  let status: 'processed' | 'ignored' = 'processed';
  let resolvedUserId: string | undefined;
  let resolvedCustomerId: string | undefined;
  let resolvedSubscriptionId: string | undefined;

  switch (event.type) {
    case 'checkout.session.completed': {
      const session = event.data.object as Stripe.Checkout.Session;
      resolvedCustomerId =
        typeof session.customer === 'string' ? session.customer : session.customer?.id || undefined;
      resolvedSubscriptionId =
        typeof session.subscription === 'string'
          ? session.subscription
          : session.subscription?.id || `sub_checkout_${session.id}`;

      const customerEmail =
        session.customer_details?.email || session.customer_email || session.metadata?.email || undefined;
      const clientRefUserId = session.client_reference_id || session.metadata?.userId || undefined;
      const priceId =
        session.metadata?.priceId ||
        session.metadata?.stripePriceId ||
        `price_${session.metadata?.tier || 'starter'}`;

      const user = findCustomerForStripeEvent({
        userId: clientRefUserId,
        email: customerEmail,
        stripeCustomerId: resolvedCustomerId,
        stripeSubscriptionId: resolvedSubscriptionId
      });

      const resolvedTier =
        resolveTierFromPriceOrMetadata(priceId, session.metadata) || 'starter';
      const allowance = PLAN_CREDIT_ALLOWANCES[resolvedTier];

      // Requirement 7: Verify payment_status === 'paid' before granting paid credits
      const isPaidVerified = session.payment_status === 'paid';
      const effectiveStatus: SubscriptionBillingStatus = isPaidVerified ? 'active' : 'incomplete';

      if (user) {
        resolvedUserId = user.id;
        const nextTier: UserTier = isPaidVerified ? resolvedTier : user.tier;
        const nextCredits = isPaidVerified ? allowance.monthlyAiCredits : user.credits;
        const nextMonthlyCredits = isPaidVerified
          ? allowance.monthlyAiCredits
          : user.monthlyAiCredits;
        const nextProjectLimit = isPaidVerified ? allowance.projectLimit : user.projectLimit;

        const updatedUser = db.updateUser(user.id, {
          tier: nextTier,
          credits: nextCredits,
          monthlyAiCredits: nextMonthlyCredits,
          aiCreditsUsed: isPaidVerified ? 0 : user.aiCreditsUsed,
          projectLimit: nextProjectLimit,
          subscriptionStatus: effectiveStatus,
          stripeCustomerId: resolvedCustomerId || user.stripeCustomerId,
          stripeSubscriptionId: resolvedSubscriptionId || user.stripeSubscriptionId,
          stripePriceId: priceId,
          billingPeriodStart: nowIso,
          billingPeriodEnd: defaultPeriodEndIso
        });

        subscriptionRecord = db.upsertCustomerSubscription({
          id: `subrec_${user.id}`,
          userId: user.id,
          userEmail: user.email,
          stripeCustomerId: resolvedCustomerId || user.stripeCustomerId || 'cus_unknown',
          stripeSubscriptionId: resolvedSubscriptionId,
          stripePriceId: priceId,
          tier: nextTier,
          subscriptionStatus: effectiveStatus,
          monthlyAiCredits: nextMonthlyCredits,
          creditsRemaining: updatedUser?.credits ?? nextCredits,
          billingPeriodStart: nowIso,
          billingPeriodEnd: defaultPeriodEndIso,
          cancelAtPeriodEnd: false,
          livemode: Boolean(event.livemode),
          lastStripeEventId: event.id,
          updatedAt: nowIso
        });

        if (isPaidVerified) {
          db.recordAnalyticsEvent('paid_subscription_confirmed', user.id, '/api/stripe/webhook', {
            eventId: event.id,
            tier: resolvedTier,
            creditsGranted: allowance.monthlyAiCredits,
            livemode: Boolean(event.livemode)
          });
        }

        summary = isPaidVerified
          ? `Checkout completed and payment verified for ${user.email}: upgraded to ${resolvedTier.toUpperCase()} (${allowance.monthlyAiCredits} AI credits).`
          : `Checkout completed with payment_status=${session.payment_status} for ${user.email}: recorded as incomplete, 0 paid credits granted until payment settles.`;
      } else {
        summary = `Checkout session ${session.id} received, but no matching customer account was found.`;
      }
      break;
    }

    case 'customer.subscription.created':
    case 'customer.subscription.updated': {
      const sub = event.data.object as Stripe.Subscription & {
        current_period_start?: number;
        current_period_end?: number;
      };
      resolvedCustomerId = typeof sub.customer === 'string' ? sub.customer : sub.customer?.id;
      resolvedSubscriptionId = sub.id;

      const firstItem = sub.items?.data?.[0];
      const priceObj = firstItem?.price;
      const priceId = priceObj?.id || sub.metadata?.priceId || 'price_unknown';
      const productId =
        typeof priceObj?.product === 'string' ? priceObj.product : (priceObj?.product as any)?.id || null;
      const lookupKey = priceObj?.lookup_key || null;

      // In Stripe API, billing period can be on subscription or subscription_item
      const periodStartSec =
        sub.current_period_start || (firstItem as any)?.current_period_start || undefined;
      const periodEndSec =
        sub.current_period_end || (firstItem as any)?.current_period_end || undefined;

      const billingPeriodStart = unixSecondsToIso(periodStartSec, nowIso);
      const billingPeriodEnd = unixSecondsToIso(periodEndSec, defaultPeriodEndIso);

      const user = findCustomerForStripeEvent({
        userId: sub.metadata?.userId,
        email: sub.metadata?.email,
        stripeCustomerId: resolvedCustomerId,
        stripeSubscriptionId: resolvedSubscriptionId
      });

      const mappedStatus = mapStripeSubscriptionStatus(sub.status);
      const resolvedTier =
        resolveTierFromPriceOrMetadata(
          priceId,
          { ...priceObj?.metadata, ...sub.metadata },
          lookupKey,
          productId
        ) ||
        user?.tier ||
        'starter';

      if (user) {
        resolvedUserId = user.id;
        const previousSub = db.getCustomerSubscriptionByUserId(user.id);

        if (mappedStatus === 'active') {
          const allowance = PLAN_CREDIT_ALLOWANCES[resolvedTier];
          // Grant full monthly credit allowance when subscription becomes active, changes plan tier/price, or enters a new billing period
          const shouldGrantAllowance =
            event.type === 'customer.subscription.created' ||
            user.subscriptionStatus !== 'active' ||
            user.tier !== resolvedTier ||
            user.stripePriceId !== priceId ||
            (previousSub && previousSub.billingPeriodStart !== billingPeriodStart);

          const nextCredits = shouldGrantAllowance ? allowance.monthlyAiCredits : user.credits;
          const nextUsed = shouldGrantAllowance ? 0 : user.aiCreditsUsed;

          const updatedUser = db.updateUser(user.id, {
            tier: resolvedTier,
            credits: nextCredits,
            monthlyAiCredits: allowance.monthlyAiCredits,
            aiCreditsUsed: nextUsed,
            projectLimit: allowance.projectLimit,
            subscriptionStatus: 'active',
            stripeCustomerId: resolvedCustomerId || user.stripeCustomerId,
            stripeSubscriptionId: resolvedSubscriptionId,
            stripePriceId: priceId,
            billingPeriodStart,
            billingPeriodEnd
          });

          subscriptionRecord = db.upsertCustomerSubscription({
            id: `subrec_${user.id}`,
            userId: user.id,
            userEmail: user.email,
            stripeCustomerId: resolvedCustomerId || user.stripeCustomerId || 'cus_unknown',
            stripeSubscriptionId: resolvedSubscriptionId,
            stripePriceId: priceId,
            tier: resolvedTier,
            subscriptionStatus: 'active',
            monthlyAiCredits: allowance.monthlyAiCredits,
            creditsRemaining: updatedUser?.credits ?? nextCredits,
            billingPeriodStart,
            billingPeriodEnd,
            cancelAtPeriodEnd: Boolean(sub.cancel_at_period_end),
            livemode: Boolean(event.livemode),
            lastStripeEventId: event.id,
            updatedAt: nowIso
          });

          summary = `Subscription ${sub.id} active for ${user.email}: tier=${resolvedTier.toUpperCase()}, allowance=${allowance.monthlyAiCredits} credits.`;
        } else if (mappedStatus === 'canceled') {
          const freeAllowance = PLAN_CREDIT_ALLOWANCES.free;
          const cappedCredits = Math.min(user.credits, freeAllowance.monthlyAiCredits);

          const updatedUser = db.updateUser(user.id, {
            tier: 'free',
            credits: cappedCredits,
            monthlyAiCredits: freeAllowance.monthlyAiCredits,
            projectLimit: freeAllowance.projectLimit,
            subscriptionStatus: 'canceled',
            stripeCustomerId: resolvedCustomerId || user.stripeCustomerId,
            stripeSubscriptionId: resolvedSubscriptionId,
            stripePriceId: priceId,
            billingPeriodStart,
            billingPeriodEnd
          });

          subscriptionRecord = db.upsertCustomerSubscription({
            id: `subrec_${user.id}`,
            userId: user.id,
            userEmail: user.email,
            stripeCustomerId: resolvedCustomerId || user.stripeCustomerId || 'cus_unknown',
            stripeSubscriptionId: resolvedSubscriptionId,
            stripePriceId: priceId,
            tier: 'free',
            subscriptionStatus: 'canceled',
            monthlyAiCredits: freeAllowance.monthlyAiCredits,
            creditsRemaining: updatedUser?.credits ?? cappedCredits,
            billingPeriodStart,
            billingPeriodEnd,
            cancelAtPeriodEnd: Boolean(sub.cancel_at_period_end),
            livemode: Boolean(event.livemode),
            lastStripeEventId: event.id,
            updatedAt: nowIso
          });

          summary = `Subscription ${sub.id} canceled for ${user.email}: downgraded to FREE tier.`;
        } else {
          // trial, past_due, incomplete, unpaid — record status without granting unverified paid credits
          const updatedUser = db.updateUser(user.id, {
            subscriptionStatus: mappedStatus,
            stripeCustomerId: resolvedCustomerId || user.stripeCustomerId,
            stripeSubscriptionId: resolvedSubscriptionId,
            stripePriceId: priceId,
            billingPeriodStart,
            billingPeriodEnd
          });

          subscriptionRecord = db.upsertCustomerSubscription({
            id: `subrec_${user.id}`,
            userId: user.id,
            userEmail: user.email,
            stripeCustomerId: resolvedCustomerId || user.stripeCustomerId || 'cus_unknown',
            stripeSubscriptionId: resolvedSubscriptionId,
            stripePriceId: priceId,
            tier: user.tier,
            subscriptionStatus: mappedStatus,
            monthlyAiCredits: user.monthlyAiCredits,
            creditsRemaining: updatedUser?.credits ?? user.credits,
            billingPeriodStart,
            billingPeriodEnd,
            cancelAtPeriodEnd: Boolean(sub.cancel_at_period_end),
            livemode: Boolean(event.livemode),
            lastStripeEventId: event.id,
            updatedAt: nowIso
          });

          summary = `Subscription ${sub.id} updated to status=${mappedStatus} for ${user.email} (no paid credits granted while status is ${mappedStatus}).`;
        }
      } else {
        summary = `Subscription ${sub.id} (${event.type}) received, but no matching customer account was found.`;
      }
      break;
    }

    case 'customer.subscription.deleted': {
      const sub = event.data.object as Stripe.Subscription & {
        current_period_start?: number;
        current_period_end?: number;
      };
      resolvedCustomerId = typeof sub.customer === 'string' ? sub.customer : sub.customer?.id;
      resolvedSubscriptionId = sub.id;
      const firstItem = sub.items?.data?.[0];
      const priceId = firstItem?.price?.id || 'price_canceled';
      const billingPeriodStart = unixSecondsToIso(
        sub.current_period_start || (firstItem as any)?.current_period_start,
        nowIso
      );
      const billingPeriodEnd = unixSecondsToIso(
        sub.current_period_end || (firstItem as any)?.current_period_end,
        nowIso
      );

      const user = findCustomerForStripeEvent({
        userId: sub.metadata?.userId,
        email: sub.metadata?.email,
        stripeCustomerId: resolvedCustomerId,
        stripeSubscriptionId: resolvedSubscriptionId
      });

      if (user) {
        resolvedUserId = user.id;
        const freeAllowance = PLAN_CREDIT_ALLOWANCES.free;
        const cappedCredits = Math.min(user.credits, freeAllowance.monthlyAiCredits);

        const updatedUser = db.updateUser(user.id, {
          tier: 'free',
          credits: cappedCredits,
          monthlyAiCredits: freeAllowance.monthlyAiCredits,
          projectLimit: freeAllowance.projectLimit,
          subscriptionStatus: 'canceled',
          stripeCustomerId: resolvedCustomerId || user.stripeCustomerId,
          stripeSubscriptionId: resolvedSubscriptionId,
          stripePriceId: priceId,
          billingPeriodStart,
          billingPeriodEnd
        });

        subscriptionRecord = db.upsertCustomerSubscription({
          id: `subrec_${user.id}`,
          userId: user.id,
          userEmail: user.email,
          stripeCustomerId: resolvedCustomerId || user.stripeCustomerId || 'cus_unknown',
          stripeSubscriptionId: resolvedSubscriptionId,
          stripePriceId: priceId,
          tier: 'free',
          subscriptionStatus: 'canceled',
          monthlyAiCredits: freeAllowance.monthlyAiCredits,
          creditsRemaining: updatedUser?.credits ?? cappedCredits,
          billingPeriodStart,
          billingPeriodEnd,
          cancelAtPeriodEnd: true,
          livemode: Boolean(event.livemode),
          lastStripeEventId: event.id,
          updatedAt: nowIso
        });

        summary = `Subscription ${sub.id} deleted for ${user.email}: status=canceled, downgraded to FREE tier (${freeAllowance.monthlyAiCredits} AI credits max).`;
      } else {
        summary = `Deleted subscription ${sub.id} received, but no matching user was found.`;
      }
      break;
    }

    case 'invoice.paid': {
      const invoice = event.data.object as Stripe.Invoice & {
        subscription?: string | { id: string } | null;
        paid?: boolean;
      };
      resolvedCustomerId =
        typeof invoice.customer === 'string' ? invoice.customer : invoice.customer?.id || undefined;
      resolvedSubscriptionId =
        typeof invoice.subscription === 'string'
          ? invoice.subscription
          : (invoice.subscription as any)?.id ||
            (invoice as any).parent?.subscription_details?.subscription ||
            undefined;

      const firstLine: any = invoice.lines?.data?.[0];
      const priceId =
        firstLine?.price?.id ||
        firstLine?.pricing?.price_details?.price ||
        invoice.metadata?.priceId ||
        undefined;
      const productId =
        typeof firstLine?.price?.product === 'string'
          ? firstLine.price.product
          : firstLine?.pricing?.price_details?.product || null;
      const linePeriodStart = firstLine?.period?.start || invoice.period_start;
      const linePeriodEnd = firstLine?.period?.end || invoice.period_end;

      const billingPeriodStart = unixSecondsToIso(linePeriodStart, nowIso);
      const billingPeriodEnd = unixSecondsToIso(linePeriodEnd, defaultPeriodEndIso);

      const user = findCustomerForStripeEvent({
        userId: invoice.metadata?.userId,
        email: invoice.customer_email || undefined,
        stripeCustomerId: resolvedCustomerId,
        stripeSubscriptionId: resolvedSubscriptionId
      });

      const isInvoicePaid = invoice.status === 'paid' || invoice.paid === true;

      if (user && isInvoicePaid) {
        resolvedUserId = user.id;
        const resolvedTier =
          resolveTierFromPriceOrMetadata(
            priceId,
            {
              ...firstLine?.metadata,
              ...invoice.metadata
            },
            null,
            productId
          ) ||
          (user.tier !== 'free' ? user.tier : 'starter');
        const allowance = PLAN_CREDIT_ALLOWANCES[resolvedTier];

        const updatedUser = db.updateUser(user.id, {
          tier: resolvedTier,
          credits: allowance.monthlyAiCredits,
          monthlyAiCredits: allowance.monthlyAiCredits,
          aiCreditsUsed: 0,
          projectLimit: allowance.projectLimit,
          subscriptionStatus: 'active',
          stripeCustomerId: resolvedCustomerId || user.stripeCustomerId,
          stripeSubscriptionId: resolvedSubscriptionId || user.stripeSubscriptionId,
          stripePriceId: priceId || user.stripePriceId,
          billingPeriodStart,
          billingPeriodEnd
        });

        subscriptionRecord = db.upsertCustomerSubscription({
          id: `subrec_${user.id}`,
          userId: user.id,
          userEmail: user.email,
          stripeCustomerId: resolvedCustomerId || user.stripeCustomerId || 'cus_unknown',
          stripeSubscriptionId:
            resolvedSubscriptionId || user.stripeSubscriptionId || `sub_inv_${invoice.id}`,
          stripePriceId: priceId || user.stripePriceId || `price_${resolvedTier}`,
          tier: resolvedTier,
          subscriptionStatus: 'active',
          monthlyAiCredits: allowance.monthlyAiCredits,
          creditsRemaining: updatedUser?.credits ?? allowance.monthlyAiCredits,
          billingPeriodStart,
          billingPeriodEnd,
          cancelAtPeriodEnd: false,
          livemode: Boolean(event.livemode),
          lastStripeEventId: event.id,
          updatedAt: nowIso
        });

        summary = `Invoice ${invoice.id} paid for ${user.email}: renewed ${resolvedTier.toUpperCase()} subscription and granted ${allowance.monthlyAiCredits} AI credits.`;
      } else {
        summary = `Invoice ${invoice.id} received (status=${invoice.status}), no customer credit update applied.`;
      }
      break;
    }

    case 'invoice.payment_failed': {
      const invoice = event.data.object as Stripe.Invoice & {
        subscription?: string | { id: string } | null;
      };
      resolvedCustomerId =
        typeof invoice.customer === 'string' ? invoice.customer : invoice.customer?.id || undefined;
      resolvedSubscriptionId =
        typeof invoice.subscription === 'string'
          ? invoice.subscription
          : (invoice.subscription as any)?.id ||
            (invoice as any).parent?.subscription_details?.subscription ||
            undefined;

      const user = findCustomerForStripeEvent({
        userId: invoice.metadata?.userId,
        email: invoice.customer_email || undefined,
        stripeCustomerId: resolvedCustomerId,
        stripeSubscriptionId: resolvedSubscriptionId
      });

      if (user) {
        resolvedUserId = user.id;
        const updatedUser = db.updateUser(user.id, {
          subscriptionStatus: 'past_due',
          stripeCustomerId: resolvedCustomerId || user.stripeCustomerId,
          stripeSubscriptionId: resolvedSubscriptionId || user.stripeSubscriptionId
        });

        const existingSub = db.getCustomerSubscriptionByUserId(user.id);
        subscriptionRecord = db.upsertCustomerSubscription({
          id: existingSub?.id || `subrec_${user.id}`,
          userId: user.id,
          userEmail: user.email,
          stripeCustomerId:
            resolvedCustomerId || existingSub?.stripeCustomerId || user.stripeCustomerId || 'cus_unknown',
          stripeSubscriptionId:
            resolvedSubscriptionId ||
            existingSub?.stripeSubscriptionId ||
            user.stripeSubscriptionId ||
            `sub_failed_${invoice.id}`,
          stripePriceId: existingSub?.stripePriceId || user.stripePriceId || 'price_unknown',
          tier: user.tier,
          subscriptionStatus: 'past_due',
          monthlyAiCredits: user.monthlyAiCredits,
          creditsRemaining: updatedUser?.credits ?? user.credits,
          billingPeriodStart: existingSub?.billingPeriodStart || user.billingPeriodStart || nowIso,
          billingPeriodEnd: existingSub?.billingPeriodEnd || user.billingPeriodEnd || defaultPeriodEndIso,
          cancelAtPeriodEnd: existingSub?.cancelAtPeriodEnd || false,
          livemode: Boolean(event.livemode),
          lastStripeEventId: event.id,
          updatedAt: nowIso
        });

        summary = `Invoice ${invoice.id} payment failed for ${user.email}: subscription marked past_due, 0 credits granted.`;
      } else {
        summary = `Failed invoice ${invoice.id} received, but no matching customer was found.`;
      }
      break;
    }

    default: {
      status = 'ignored';
      summary = `Unhandled Stripe event type: ${event.type}`;
      break;
    }
  }

  // Record processed event idempotently in local DB and Supabase
  const eventRecord: ProcessedStripeWebhookEvent = {
    eventId: event.id,
    eventType: event.type,
    livemode: Boolean(event.livemode),
    processedAt: nowIso,
    stripeCustomerId: resolvedCustomerId,
    stripeSubscriptionId: resolvedSubscriptionId,
    userId: resolvedUserId,
    status,
    summary
  };

  db.recordProcessedStripeWebhookEvent(eventRecord);
  const { supabaseTableSynced, supabaseAuthSynced } = await persistSubscriptionAndEventToSupabase(
    subscriptionRecord,
    eventRecord
  );

  db.addAuditLog(
    resolvedUserId || 'system',
    `STRIPE_WEBHOOK_${event.type.toUpperCase().replace(/\./g, '_')}`,
    'subscription',
    `${summary} [Event: ${event.id}, Mode: ${event.livemode ? 'LIVE' : 'TEST'}]`,
    resolvedSubscriptionId,
    resolvedCustomerId
  );

  return {
    received: true,
    duplicate: false,
    eventId: event.id,
    eventType: event.type,
    status,
    summary,
    subscription: subscriptionRecord,
    supabaseSynced: supabaseTableSynced || supabaseAuthSynced,
    supabaseAuthSynced
  };
}
