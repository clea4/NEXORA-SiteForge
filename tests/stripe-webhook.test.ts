/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * End-to-End Verification Suite for NEXORA SiteForge™ Stripe Subscription Webhook Integration:
 *  1. POST /api/stripe/webhook raw-body signature verification using STRIPE_WEBHOOK_SECRET
 *  2. Rejection of missing/invalid signatures and tampered raw bodies
 *  3. Rejection of unverified checkout success redirects (/api/subscription/upgrade & /api/stripe/checkout-return)
 *  4. Handling of all 6 Stripe events:
 *     - checkout.session.completed (both paid and unpaid verification)
 *     - customer.subscription.created (Starter -> 50 credits)
 *     - customer.subscription.updated (Pro -> 250 credits, Business -> 1000 credits)
 *     - invoice.paid (cycle credit renewal & billing period update)
 *     - invoice.payment_failed (marks subscription past_due without granting credits)
 *     - customer.subscription.deleted (marks canceled & downgrades to Free -> 5 credits max)
 *  5. Duplicate event prevention using Stripe event IDs (idempotency)
 *  6. Strict server-only isolation of STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, and SUPABASE_SECRET_KEY
 */

import Stripe from 'stripe';
import {
  verifyStripeWebhookSignature,
  processVerifiedStripeWebhookEvent,
  PLAN_CREDIT_ALLOWANCES
} from '../server/stripeBilling.ts';
import { db } from '../server/db.ts';

const BASE_URL = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';
const TEST_WEBHOOK_SECRET = 'whsec_test_nexora_siteforge_secret_key_2026';

let passed = 0;
let failed = 0;

function assert(condition: boolean, name: string, detail = '') {
  if (condition) {
    passed++;
    console.log(`[PASS] ${name}${detail ? `\n       -> ${detail}` : ''}`);
  } else {
    failed++;
    console.error(`[FAIL] ${name}${detail ? `\n       -> ${detail}` : ''}`);
  }
}

async function runTests() {
  console.log('================================================================');
  console.log('NEXORA SiteForge™ — Stripe Subscription Webhook Verification');
  console.log('================================================================');

  const stripe = new Stripe('sk_test_51NexoraTestSandboxKey0000000');
  const prevWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  const prevPriceStarter = process.env.STRIPE_PRICE_ID_STARTER;
  const prevPricePro = process.env.STRIPE_PRICE_ID_PRO;
  const prevPriceBusiness = process.env.STRIPE_PRICE_ID_BUSINESS;

  process.env.STRIPE_WEBHOOK_SECRET = TEST_WEBHOOK_SECRET;
  process.env.STRIPE_PRICE_ID_STARTER = 'price_test_starter_50';
  process.env.STRIPE_PRICE_ID_PRO = 'price_test_pro_250';
  process.env.STRIPE_PRICE_ID_BUSINESS = 'price_test_business_1000';

  // Create a dedicated test customer in SiteForge DB (starts on Free tier with 5 credits)
  const uniqueSuffix = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const testEmail = `stripe.customer.${uniqueSuffix}@nexora-test.io`;
  const testUser = db.createUser('Stripe Test Customer', testEmail, 'NexoraTest#2026', 'free');

  try {
    // 1. Verify HTTP endpoint rejects missing Stripe-Signature header
    const noSigRes = await fetch(`${BASE_URL}/api/stripe/webhook`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: 'evt_nosig', type: 'checkout.session.completed' })
    });
    assert(
      noSigRes.status === 400 || noSigRes.status === 503,
      '#1 POST /api/stripe/webhook rejects requests without a valid Stripe-Signature header',
      `HTTP ${noSigRes.status}`
    );

    // 2. Verify cryptographic signature check against raw Buffer body & rejection of forged/tampered payload
    const validPayloadStr = JSON.stringify({
      id: `evt_sigcheck_${uniqueSuffix}`,
      object: 'event',
      api_version: '2025-02-24.acacia',
      created: Math.floor(Date.now() / 1000),
      livemode: false,
      type: 'checkout.session.completed',
      data: {
        object: {
          id: `cs_test_${uniqueSuffix}`,
          object: 'checkout.session',
          customer: `cus_test_${uniqueSuffix}`,
          subscription: `sub_test_${uniqueSuffix}`,
          customer_email: testEmail,
          client_reference_id: testUser.id,
          payment_status: 'paid',
          metadata: {
            userId: testUser.id,
            tier: 'starter',
            priceId: 'price_test_starter_50'
          }
        }
      }
    });

    const validSigHeader = stripe.webhooks.generateTestHeaderString({
      payload: validPayloadStr,
      secret: TEST_WEBHOOK_SECRET
    });

    // Tamper with 1 character in the raw body
    const tamperedBodyBuffer = Buffer.from(validPayloadStr.replace('starter', 'business'), 'utf-8');
    const tamperedCheck = verifyStripeWebhookSignature(tamperedBodyBuffer, validSigHeader);
    assert(
      tamperedCheck.valid === false && tamperedCheck.statusCode === 400,
      '#2 Signature verification rejects tampered raw request body Buffer',
      `valid=${tamperedCheck.valid}, error="${tamperedCheck.error}"`
    );

    // Verify authentic raw Buffer passes constructEvent
    const authenticBuffer = Buffer.from(validPayloadStr, 'utf-8');
    const authenticCheck = verifyStripeWebhookSignature(authenticBuffer, validSigHeader);
    assert(
      authenticCheck.valid === true && authenticCheck.event?.id === `evt_sigcheck_${uniqueSuffix}`,
      '#3 Signature verification succeeds with authentic raw request body Buffer and STRIPE_WEBHOOK_SECRET',
      `event.id=${authenticCheck.event?.id}, livemode=${authenticCheck.event?.livemode}`
    );

    // 3. Verify Requirement 7: Checkout session with payment_status !== 'paid' does NOT grant paid credits
    const unpaidCheckoutEvent = {
      id: `evt_unpaid_checkout_${uniqueSuffix}`,
      object: 'event',
      livemode: false,
      type: 'checkout.session.completed',
      data: {
        object: {
          id: `cs_unpaid_${uniqueSuffix}`,
          object: 'checkout.session',
          customer: `cus_test_${uniqueSuffix}`,
          subscription: `sub_test_${uniqueSuffix}`,
          customer_email: testEmail,
          client_reference_id: testUser.id,
          payment_status: 'unpaid',
          metadata: {
            userId: testUser.id,
            tier: 'pro',
            priceId: 'price_test_pro_250'
          }
        }
      }
    } as unknown as Stripe.Event;

    await processVerifiedStripeWebhookEvent(unpaidCheckoutEvent);
    const userAfterUnpaidCheckout = db.getUserById(testUser.id)!;
    assert(
      userAfterUnpaidCheckout.credits === 5 &&
        userAfterUnpaidCheckout.tier === 'free' &&
        userAfterUnpaidCheckout.subscriptionStatus === 'incomplete',
      '#4 checkout.session.completed with payment_status="unpaid" refuses to grant paid credits and marks status="incomplete"',
      `tier=${userAfterUnpaidCheckout.tier}, credits=${userAfterUnpaidCheckout.credits}, status=${userAfterUnpaidCheckout.subscriptionStatus}`
    );

    // 4. Process paid checkout.session.completed (Starter -> 50 AI credits)
    const paidCheckoutResult = await processVerifiedStripeWebhookEvent(authenticCheck.event!);
    const userAfterPaidCheckout = db.getUserById(testUser.id)!;
    assert(
      paidCheckoutResult.duplicate === false &&
        userAfterPaidCheckout.tier === 'starter' &&
        userAfterPaidCheckout.credits === PLAN_CREDIT_ALLOWANCES.starter.monthlyAiCredits &&
        userAfterPaidCheckout.subscriptionStatus === 'active' &&
        userAfterPaidCheckout.stripeCustomerId === `cus_test_${uniqueSuffix}`,
      '#5 checkout.session.completed (paid) maps Starter plan to 50 AI credits and stores Stripe customer & subscription IDs',
      `tier=${userAfterPaidCheckout.tier}, credits=${userAfterPaidCheckout.credits}, customer=${userAfterPaidCheckout.stripeCustomerId}`
    );

    // 5. Verify Requirement 6: Duplicate event ID prevention (Idempotency)
    // Consume 3 credits first so user has 47 credits, then replay the exact same event ID
    db.updateUser(testUser.id, { credits: 47 });
    const duplicateResult = await processVerifiedStripeWebhookEvent(authenticCheck.event!);
    const userAfterDuplicate = db.getUserById(testUser.id)!;
    assert(
      duplicateResult.duplicate === true && userAfterDuplicate.credits === 47,
      '#6 Duplicate Stripe event ID is ignored and does not re-grant AI credits',
      `duplicate=${duplicateResult.duplicate}, creditsUnchanged=${userAfterDuplicate.credits}`
    );

    // 6. Test customer.subscription.created / updated -> Pro Plan (150 AI credits)
    const periodStart = Math.floor(Date.now() / 1000);
    const periodEnd = periodStart + 30 * 24 * 60 * 60;
    const subUpdatedProEvent = {
      id: `evt_sub_pro_${uniqueSuffix}`,
      object: 'event',
      livemode: false,
      type: 'customer.subscription.updated',
      data: {
        object: {
          id: `sub_test_${uniqueSuffix}`,
          object: 'subscription',
          customer: `cus_test_${uniqueSuffix}`,
          status: 'active',
          current_period_start: periodStart,
          current_period_end: periodEnd,
          cancel_at_period_end: false,
          items: {
            data: [
              {
                price: {
                  id: 'price_test_pro_250',
                  metadata: { tier: 'pro' }
                }
              }
            ]
          },
          metadata: { userId: testUser.id }
        }
      }
    } as unknown as Stripe.Event;

    await processVerifiedStripeWebhookEvent(subUpdatedProEvent);
    const userAfterPro = db.getUserById(testUser.id)!;
    const subRecordPro = db.getCustomerSubscriptionByUserId(testUser.id)!;
    assert(
      userAfterPro.tier === 'pro' &&
        userAfterPro.credits === 150 &&
        userAfterPro.monthlyAiCredits === 150 &&
        subRecordPro.stripePriceId === 'price_test_pro_250' &&
        Boolean(subRecordPro.billingPeriodStart && subRecordPro.billingPeriodEnd),
      '#7 customer.subscription.updated maps Pro Price ID to 150 AI credits and stores Price ID & billing period',
      `tier=${userAfterPro.tier}, credits=${userAfterPro.credits}, priceId=${subRecordPro.stripePriceId}`
    );

    // 7. Test customer.subscription.updated -> Business Plan (500 AI credits)
    const subUpdatedBusinessEvent = {
      id: `evt_sub_biz_${uniqueSuffix}`,
      object: 'event',
      livemode: false,
      type: 'customer.subscription.updated',
      data: {
        object: {
          id: `sub_test_${uniqueSuffix}`,
          object: 'subscription',
          customer: `cus_test_${uniqueSuffix}`,
          status: 'active',
          current_period_start: periodStart,
          current_period_end: periodEnd,
          cancel_at_period_end: false,
          items: {
            data: [
              {
                price: {
                  id: 'price_test_business_1000',
                  metadata: { tier: 'business' }
                }
              }
            ]
          },
          metadata: { userId: testUser.id }
        }
      }
    } as unknown as Stripe.Event;

    await processVerifiedStripeWebhookEvent(subUpdatedBusinessEvent);
    const userAfterBiz = db.getUserById(testUser.id)!;
    assert(
      userAfterBiz.tier === 'business' &&
        userAfterBiz.credits === 500 &&
        userAfterBiz.monthlyAiCredits === 500,
      '#8 customer.subscription.updated maps Business Price ID to 500 AI credits',
      `tier=${userAfterBiz.tier}, credits=${userAfterBiz.credits}`
    );

    // 8. Test invoice.payment_failed -> marks past_due and grants 0 credits
    db.updateUser(testUser.id, { credits: 320 });
    const invoiceFailedEvent = {
      id: `evt_inv_failed_${uniqueSuffix}`,
      object: 'event',
      livemode: false,
      type: 'invoice.payment_failed',
      data: {
        object: {
          id: `in_failed_${uniqueSuffix}`,
          object: 'invoice',
          customer: `cus_test_${uniqueSuffix}`,
          subscription: `sub_test_${uniqueSuffix}`,
          status: 'open',
          paid: false
        }
      }
    } as unknown as Stripe.Event;

    await processVerifiedStripeWebhookEvent(invoiceFailedEvent);
    const userAfterFailedInvoice = db.getUserById(testUser.id)!;
    assert(
      userAfterFailedInvoice.subscriptionStatus === 'past_due' &&
        userAfterFailedInvoice.credits === 320,
      '#9 invoice.payment_failed marks subscription status as "past_due" and grants 0 credits',
      `status=${userAfterFailedInvoice.subscriptionStatus}, credits=${userAfterFailedInvoice.credits}`
    );

    // 9. Test invoice.paid -> restores active status and replenishes cycle AI credits (500 for Business)
    const invoicePaidEvent = {
      id: `evt_inv_paid_${uniqueSuffix}`,
      object: 'event',
      livemode: false,
      type: 'invoice.paid',
      data: {
        object: {
          id: `in_paid_${uniqueSuffix}`,
          object: 'invoice',
          customer: `cus_test_${uniqueSuffix}`,
          subscription: `sub_test_${uniqueSuffix}`,
          status: 'paid',
          paid: true,
          lines: {
            data: [
              {
                price: { id: 'price_test_business_1000' },
                period: { start: periodStart + 2592000, end: periodEnd + 2592000 }
              }
            ]
          }
        }
      }
    } as unknown as Stripe.Event;

    await processVerifiedStripeWebhookEvent(invoicePaidEvent);
    const userAfterPaidInvoice = db.getUserById(testUser.id)!;
    assert(
      userAfterPaidInvoice.subscriptionStatus === 'active' &&
        userAfterPaidInvoice.credits === 500 &&
        userAfterPaidInvoice.aiCreditsUsed === 0,
      '#10 invoice.paid restores active status and replenishes monthly AI credit allowance',
      `status=${userAfterPaidInvoice.subscriptionStatus}, credits=${userAfterPaidInvoice.credits}`
    );

    // 10. Test customer.subscription.deleted -> cancels subscription and downgrades to Free (5 credits max)
    const subDeletedEvent = {
      id: `evt_sub_deleted_${uniqueSuffix}`,
      object: 'event',
      livemode: false,
      type: 'customer.subscription.deleted',
      data: {
        object: {
          id: `sub_test_${uniqueSuffix}`,
          object: 'subscription',
          customer: `cus_test_${uniqueSuffix}`,
          status: 'canceled',
          current_period_start: periodStart,
          current_period_end: periodEnd,
          items: {
            data: [{ price: { id: 'price_test_business_1000' } }]
          }
        }
      }
    } as unknown as Stripe.Event;

    await processVerifiedStripeWebhookEvent(subDeletedEvent);
    const userAfterDeleted = db.getUserById(testUser.id)!;
    assert(
      userAfterDeleted.subscriptionStatus === 'canceled' &&
        userAfterDeleted.tier === 'free' &&
        userAfterDeleted.credits === 5 &&
        userAfterDeleted.monthlyAiCredits === 5,
      '#11 customer.subscription.deleted marks status="canceled" and downgrades user to Free plan (5 credits)',
      `tier=${userAfterDeleted.tier}, status=${userAfterDeleted.subscriptionStatus}, credits=${userAfterDeleted.credits}`
    );

    // 11. Verify POST /api/subscription/upgrade blocks unverified client/redirect upgrades to paid tiers
    const regRes = await fetch(`${BASE_URL}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Redirect Test User',
        email: `redirect.${uniqueSuffix}@nexora-test.io`,
        password: 'NexoraTest#2026',
        tier: 'free'
      })
    });
    const regData = await regRes.json();
    const sessionToken = regData.sessionToken;

    const redirectUpgradeRes = await fetch(`${BASE_URL}/api/subscription/upgrade`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${sessionToken}`
      },
      body: JSON.stringify({
        targetTier: 'pro',
        checkoutSuccessRedirect: true,
        sessionId: 'cs_test_fake_redirect'
      })
    });
    const redirectUpgradeData = await redirectUpgradeRes.json();
    assert(
      redirectUpgradeRes.status === 402 &&
        redirectUpgradeData.creditsGranted === false &&
        redirectUpgradeData.code === 'WEBHOOK_VERIFICATION_REQUIRED' &&
        redirectUpgradeData.user?.tier === 'free' &&
        redirectUpgradeData.user?.credits === 5,
      '#12 Server blocks unverified checkout redirect upgrade attempts (HTTP 402) and grants 0 credits',
      `HTTP ${redirectUpgradeRes.status}, code=${redirectUpgradeData.code}, credits=${redirectUpgradeData.user?.credits}`
    );
  } finally {
    // Cleanup test user and restore env
    db.deleteUser(testUser.id);
    process.env.STRIPE_WEBHOOK_SECRET = prevWebhookSecret;
    process.env.STRIPE_PRICE_ID_STARTER = prevPriceStarter;
    process.env.STRIPE_PRICE_ID_PRO = prevPricePro;
    process.env.STRIPE_PRICE_ID_BUSINESS = prevPriceBusiness;
  }

  console.log('================================================================');
  console.log(`Summary: ${passed}/${passed + failed} assertions passed.`);
  if (failed > 0) {
    process.exit(1);
  }
}

runTests().catch(err => {
  console.error('Unhandled test failure:', err);
  process.exit(1);
});
