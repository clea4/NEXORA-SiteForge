/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * End-to-End Verification Suite for Authentication, Session Restoration,
 * Free-Plan Usage Limit Enforcement, Website Generation, and Sandbox Preview.
 */

import { db } from '../server/db.ts';

const BASE_URL = process.env.TEST_BASE_URL || 'http://127.0.0.1:3000';

interface TestResult {
  id: number;
  name: string;
  passed: boolean;
  details: string;
}

const results: TestResult[] = [];

function record(id: number, name: string, passed: boolean, details: string) {
  results.push({ id, name, passed, details });
  const badge = passed ? 'PASS' : 'FAIL';
  console.log(`[${badge}] #${id} ${name}\n       -> ${details}`);
}

async function runAuthGenerateWorkflowTests() {
  console.log('================================================================');
  console.log('NEXORA SiteForge™ — Auth → Generate Website → Preview Workflow Test');
  console.log(`Target Server: ${BASE_URL}`);
  console.log('================================================================\n');

  const uniqueSuffix = `${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  const freeUserEmail = `free_builder_${uniqueSuffix}@nexorasiteforge.com`;
  const freeUserPassword = 'FreeUser@2026!';
  let registeredUserId = '';
  let initialSessionToken = '';
  let sessionCookieHeader = '';
  let reloginSessionToken = '';
  const createdProjectIds: string[] = [];

  try {
    // 1. Unauthenticated generation request is rejected with 401 and AUTH_REQUIRED code
    const unauthGenRes = await fetch(`${BASE_URL}/api/forge/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: 'Create a boutique floral studio website with gallery and contact page',
        projectType: 'website',
        mode: 'demo'
      })
    });
    const unauthGenData = await unauthGenRes.json().catch(() => ({}));
    record(
      1,
      'Unauthenticated POST /api/forge/generate returns HTTP 401 with clear login message',
      unauthGenRes.status === 401 &&
        unauthGenData.error === 'Authentication required. Please log in with a valid session.' &&
        unauthGenData.code === 'AUTH_REQUIRED',
      `HTTP ${unauthGenRes.status}, error="${unauthGenData.error}", code="${unauthGenData.code}"`
    );

    // 2. Expired or forged session token is rejected with HTTP 401
    const expiredGenRes = await fetch(`${BASE_URL}/api/forge/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: 'Bearer nexora_sess_expired_or_invalid_token_000000'
      },
      body: JSON.stringify({
        prompt: 'Create a boutique floral studio website',
        projectType: 'website',
        mode: 'demo'
      })
    });
    record(
      2,
      'Expired/invalid session token is rejected by requireAuth middleware with HTTP 401',
      expiredGenRes.status === 401,
      `HTTP ${expiredGenRes.status}`
    );

    // 3. Sign-Up Flow: Register a new Free-plan account
    const regRes = await fetch(`${BASE_URL}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Claire Laurent',
        email: freeUserEmail,
        password: freeUserPassword,
        tier: 'free'
      })
    });
    const regData = await regRes.json();
    const rawSetCookie = regRes.headers.get('set-cookie') || '';
    sessionCookieHeader = rawSetCookie.split(';')[0] || '';
    registeredUserId = regData.user?.id || '';
    initialSessionToken = regData.sessionToken || '';

    record(
      3,
      'Sign-up flow (POST /api/auth/register) creates Free-plan user (3 websites limit, 5 AI credits) and issues session token + HttpOnly cookie',
      regRes.status === 201 &&
        Boolean(initialSessionToken) &&
        regData.user?.tier === 'free' &&
        regData.user?.projectLimit === 3 &&
        regData.user?.credits === 5 &&
        sessionCookieHeader.startsWith('nexora_session='),
      `HTTP ${regRes.status}, tier=${regData.user?.tier}, projectLimit=${regData.user?.projectLimit}, credits=${regData.user?.credits}, cookieSet=${sessionCookieHeader.startsWith('nexora_session=')}`
    );

    // 4. Session Restoration via Bearer token AND via HttpOnly Cookie
    const meBearerRes = await fetch(`${BASE_URL}/api/auth/me`, {
      headers: { Authorization: `Bearer ${initialSessionToken}` }
    });
    const meBearerData = await meBearerRes.json();

    const meCookieRes = await fetch(`${BASE_URL}/api/auth/me`, {
      headers: { Cookie: sessionCookieHeader }
    });
    const meCookieData = await meCookieRes.json();

    record(
      4,
      'Session restoration (GET /api/auth/me) succeeds via both Authorization Bearer header and HttpOnly nexora_session cookie',
      meBearerRes.status === 200 &&
        meBearerData.user?.id === registeredUserId &&
        meCookieRes.status === 200 &&
        meCookieData.user?.id === registeredUserId &&
        meCookieData.usage?.allowed === true,
      `Bearer HTTP ${meBearerRes.status}, Cookie HTTP ${meCookieRes.status}, usage.creditsRemaining=${meCookieData.usage?.creditsRemaining}`
    );

    // 5. Logout Flow invalidates session token on server
    const logoutRes = await fetch(`${BASE_URL}/api/auth/logout`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${initialSessionToken}` }
    });
    const afterLogoutMeRes = await fetch(`${BASE_URL}/api/auth/me`, {
      headers: { Authorization: `Bearer ${initialSessionToken}` }
    });
    record(
      5,
      'Logout flow (POST /api/auth/logout) revokes session on server and rejects subsequent requests with HTTP 401',
      logoutRes.status === 200 && afterLogoutMeRes.status === 401,
      `Logout HTTP ${logoutRes.status}, Post-logout /api/auth/me HTTP ${afterLogoutMeRes.status}`
    );

    // 6. Login Flow issues a fresh valid session token
    const loginRes = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: freeUserEmail,
        password: freeUserPassword
      })
    });
    const loginData = await loginRes.json();
    reloginSessionToken = loginData.sessionToken || '';
    record(
      6,
      'Login flow (POST /api/auth/login) verifies password and issues a fresh active session token',
      loginRes.status === 200 &&
        Boolean(reloginSessionToken) &&
        reloginSessionToken !== initialSessionToken &&
        loginData.user?.email === freeUserEmail,
      `HTTP ${loginRes.status}, newTokenIssued=${Boolean(reloginSessionToken)}`
    );

    // 7. Authenticated Free-plan user generates Website #1 -> compiles live sandbox preview -> decrements AI credit
    const gen1Res = await fetch(`${BASE_URL}/api/forge/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${reloginSessionToken}`,
        'x-session-token': reloginSessionToken
      },
      body: JSON.stringify({
        prompt:
          'Create a luxury flower shop website with a homepage, product gallery, shopping cart interface, contact page, and elegant lavender-and-gold styling.',
        projectType: 'website',
        mode: 'demo'
      })
    });
    const gen1Data = await gen1Res.json();
    if (gen1Data.project?.id) {
      createdProjectIds.push(gen1Data.project.id);
    }

    const hasSourceFiles = Array.isArray(gen1Data.project?.files) && gen1Data.project.files.length >= 10;
    const previewCompiled =
      gen1Data.compileResult?.success === true &&
      typeof gen1Data.compileResult?.srcDoc === 'string' &&
      gen1Data.compileResult.srcDoc.includes('<div id="root"></div>');

    record(
      7,
      'Authenticated Free-plan user generates website, receives compiled sandbox preview, and decrements 1 AI credit',
      gen1Res.status === 200 &&
        hasSourceFiles &&
        previewCompiled &&
        gen1Data.user?.credits === 4 &&
        gen1Data.user?.aiCreditsUsed === 1 &&
        gen1Data.usage?.currentProjects === 1,
      `HTTP ${gen1Res.status}, files=${gen1Data.project?.files?.length}, previewCompiled=${previewCompiled}, creditsRemaining=${gen1Data.user?.credits}/5, projects=${gen1Data.usage?.currentProjects}/3`
    );

    // 8. Generate Websites #2 and #3 (reaching the 3-website Free plan project limit), then verify Website #4 is blocked with HTTP 403
    for (let i = 2; i <= 3; i++) {
      const gRes = await fetch(`${BASE_URL}/api/code-projects/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${reloginSessionToken}`
        },
        body: JSON.stringify({
          prompt: `Create a minimalist botanical studio website #${i} with gallery and contact form`,
          projectType: 'website',
          mode: 'demo'
        })
      });
      const gData = await gRes.json();
      if (gData.project?.id) createdProjectIds.push(gData.project.id);
    }

    const overProjectLimitRes = await fetch(`${BASE_URL}/api/forge/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${reloginSessionToken}`
      },
      body: JSON.stringify({
        prompt: 'Create a 4th website exceeding Free plan project limit',
        projectType: 'website',
        mode: 'demo'
      })
    });
    const overProjectLimitData = await overProjectLimitRes.json();

    record(
      8,
      'Server enforces Free-plan project quota (blocks 4th website when limit is 3 with HTTP 403 PROJECT_LIMIT_REACHED)',
      overProjectLimitRes.status === 403 &&
        overProjectLimitData.quotaExceeded === true &&
        overProjectLimitData.code === 'PROJECT_LIMIT_REACHED',
      `HTTP ${overProjectLimitRes.status}, code=${overProjectLimitData.code}, error="${overProjectLimitData.error}"`
    );

    // 9. Verify AI credit exhaustion enforcement via real HTTP requests (Free plan has 5 monthly AI credits; 3 used so far, 2 remaining)
    // Delete 2 projects so project count is 1/3, then use the remaining 2 credits (#4 and #5), delete 1 project, and verify #6 is blocked with CREDITS_EXHAUSTED
    for (let d = 0; d < 2; d++) {
      const delId = createdProjectIds.pop();
      if (delId) {
        await fetch(`${BASE_URL}/api/projects/${delId}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${reloginSessionToken}` }
        });
      }
    }

    // Consume credits #4 and #5
    for (let c = 4; c <= 5; c++) {
      const gRes = await fetch(`${BASE_URL}/api/code-projects/generate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${reloginSessionToken}`
        },
        body: JSON.stringify({
          prompt: `Create a boutique floral arrangement landing page #${c}`,
          projectType: 'website',
          mode: 'demo'
        })
      });
      const gData = await gRes.json();
      if (gData.project?.id) createdProjectIds.push(gData.project.id);
    }

    // Delete 1 project so project count is 2/3 (< projectLimit 3), while creditsRemaining is now 0/5
    const delLast = createdProjectIds.pop();
    if (delLast) {
      await fetch(`${BASE_URL}/api/projects/${delLast}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${reloginSessionToken}` }
      });
    }

    const zeroCreditRes = await fetch(`${BASE_URL}/api/forge/generate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${reloginSessionToken}`
      },
      body: JSON.stringify({
        prompt: 'Attempt 6th website generation with 0 AI credits remaining on Free plan',
        projectType: 'website',
        mode: 'demo'
      })
    });
    const zeroCreditData = await zeroCreditRes.json();

    record(
      9,
      'Server enforces monthly AI credit limit (blocks 6th generation when 5/5 Free-plan credits are used with HTTP 403 CREDITS_EXHAUSTED)',
      zeroCreditRes.status === 403 &&
        zeroCreditData.quotaExceeded === true &&
        zeroCreditData.code === 'CREDITS_EXHAUSTED',
      `HTTP ${zeroCreditRes.status}, code=${zeroCreditData.code}, error="${zeroCreditData.error}"`
    );

    // 10. Verify GEMINI_API_KEY is never exposed in public status/health endpoints
    const statusRes = await fetch(`${BASE_URL}/api/forge/status`);
    const statusRaw = await statusRes.text();
    const rawKey = process.env.GEMINI_API_KEY || '';
    const keyLeaked = rawKey.length > 5 && statusRaw.includes(rawKey);

    record(
      10,
      'Server keeps GEMINI_API_KEY strictly confidential and never exposes raw key to browser responses',
      statusRes.status === 200 && !keyLeaked,
      `status HTTP ${statusRes.status}, keyLeaked=${keyLeaked}`
    );
  } finally {
    // Cleanup temporary Free-plan test user and their projects via authenticated API
    if (reloginSessionToken) {
      await fetch(`${BASE_URL}/api/auth/account`, {
        method: 'DELETE',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${reloginSessionToken}`
        },
        body: JSON.stringify({ confirmEmail: freeUserEmail })
      }).catch(() => {});
    }
  }

  const passedCount = results.filter(r => r.passed).length;
  const failedCount = results.filter(r => !r.passed).length;
  console.log(`\nSummary: ${passedCount}/${results.length} assertions passed.`);
  if (failedCount > 0) {
    process.exit(1);
  }
}

runAuthGenerateWorkflowTests().catch(err => {
  console.error('Fatal test runner error:', err);
  process.exit(1);
});
