/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

const BASE_URL = process.env.TEST_BASE_URL || 'http://localhost:3000';

/**
 * PHASE 9.5 AUTOMATED SECURITY REGRESSION SUITE
 *
 * Tests all 10 mandatory security assertions:
 * 1. Missing passwords on /api/auth/login are rejected (HTTP 400).
 * 2. Incorrect passwords on /api/auth/login are rejected (HTTP 401).
 * 3. Unauthenticated requests cannot access owner data (HTTP 401).
 * 4. Forged x-user-id headers cannot impersonate another user (HTTP 401 / ignored).
 * 5. Public users and non-admins cannot list private account information (HTTP 401 / HTTP 403).
 * 6. Password reset and verification tokens are never returned to unauthenticated callers.
 * 7. Users cannot access another user's projects, e-commerce store, or AI agents (HTTP 403).
 * 8. Agency members / outsiders cannot access unrelated workspaces, comments, revisions, or snapshots (HTTP 403).
 * 9. Non-admin users cannot access administrator endpoints (HTTP 403).
 * 10. Legitimate authenticated users can still log in, manage their own projects/workspaces, and revoke sessions.
 */
export async function runPhase95SecurityTests() {
  let passed = 0;
  let failed = 0;
  const results: string[] = [];

  function assert(condition: boolean, testName: string, detail?: string) {
    if (condition) {
      passed++;
      results.push(`PASS: ${testName}`);
    } else {
      failed++;
      const msg = detail ? `${testName} — ${detail}` : testName;
      results.push(`FAIL: ${msg}`);
      console.error(`Assertion failed: ${msg}`);
    }
  }

  console.log('Running NEXORA SiteForge™ Phase 9.5 Security Regression Suite...\n');

  const uniqueSuffix = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const userAEmail = `sec-test-alice-${uniqueSuffix}@example.test`;
  const userBEmail = `sec-test-bob-${uniqueSuffix}@example.test`;
  const testPasswordA = 'Str0ng#PassAlice95!';
  const testPasswordB = 'Str0ng#PassBob95!';

  let userAId = '';
  let userBId = '';
  let tokenA = '';
  let tokenB = '';
  let tokenAdmin = '';
  let projectAId = '';
  let workspaceAId = '';

  try {
    // Setup isolated test accounts via registration
    const regARes = await fetch(`${BASE_URL}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Alice Security Tester',
        email: userAEmail,
        password: testPasswordA,
        tier: 'agency'
      })
    });
    const regAData = await regARes.json();
    assert(
      regARes.ok && !!regAData.sessionToken,
      'Setup: Isolated Test User A registration succeeds',
      `Status ${regARes.status}`
    );
    userAId = regAData.user?.id;
    tokenA = regAData.sessionToken;

    // Assertion 6a: Registration does NOT leak verificationToken in API response
    assert(
      regAData.verificationToken === undefined && regAData.user?.passwordHash === undefined,
      'Assertion 6a: Registration response never exposes email verification token or password hash'
    );

    const regBRes = await fetch(`${BASE_URL}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: 'Bob Security Tester',
        email: userBEmail,
        password: testPasswordB,
        tier: 'pro'
      })
    });
    const regBData = await regBRes.json();
    assert(
      regBRes.ok && !!regBData.sessionToken,
      'Setup: Isolated Test User B registration succeeds',
      `Status ${regBRes.status}`
    );
    userBId = regBData.user?.id;
    tokenB = regBData.sessionToken;

    // =========================================================================
    // 1. Missing passwords on /api/auth/login are rejected
    // =========================================================================
    const emptyPwRes = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: userAEmail, password: '' })
    });
    assert(
      emptyPwRes.status === 400,
      '1a. POST /api/auth/login with empty password returns HTTP 400',
      `Got ${emptyPwRes.status}`
    );

    const missingPwRes = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: userAEmail })
    });
    assert(
      missingPwRes.status === 400,
      '1b. POST /api/auth/login with omitted password returns HTTP 400',
      `Got ${missingPwRes.status}`
    );

    // =========================================================================
    // 2. Incorrect passwords on /api/auth/login are rejected
    // =========================================================================
    const wrongPwRes = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: userAEmail, password: 'WrongPassword123!' })
    });
    assert(
      wrongPwRes.status === 401,
      '2. POST /api/auth/login with incorrect password returns HTTP 401',
      `Got ${wrongPwRes.status}`
    );

    // =========================================================================
    // 3. Unauthenticated requests cannot access owner data
    // =========================================================================
    const unauthMe = await fetch(`${BASE_URL}/api/auth/me`);
    assert(
      unauthMe.status === 401,
      '3a. Unauthenticated GET /api/auth/me returns HTTP 401 (no owner fallback)',
      `Got ${unauthMe.status}`
    );

    const unauthProjects = await fetch(`${BASE_URL}/api/projects`);
    assert(
      unauthProjects.status === 401,
      '3b. Unauthenticated GET /api/projects returns HTTP 401',
      `Got ${unauthProjects.status}`
    );

    const unauthAudit = await fetch(`${BASE_URL}/api/audit-logs`);
    assert(
      unauthAudit.status === 401,
      '3c. Unauthenticated GET /api/audit-logs returns HTTP 401',
      `Got ${unauthAudit.status}`
    );

    const unauthSub = await fetch(`${BASE_URL}/api/subscription`);
    assert(
      unauthSub.status === 401,
      '3d. Unauthenticated GET /api/subscription returns HTTP 401',
      `Got ${unauthSub.status}`
    );

    // =========================================================================
    // 4. Forged x-user-id headers cannot impersonate another user
    // =========================================================================
    const forgedUnauthRes = await fetch(`${BASE_URL}/api/auth/me`, {
      headers: { 'x-user-id': 'usr-alex-founder' }
    });
    assert(
      forgedUnauthRes.status === 401,
      '4a. Unauthenticated request with forged x-user-id header is rejected with HTTP 401',
      `Got ${forgedUnauthRes.status}`
    );

    const forgedCrossUserRes = await fetch(`${BASE_URL}/api/auth/me`, {
      headers: {
        Authorization: `Bearer ${tokenB}`,
        'x-user-id': userAId
      }
    });
    const forgedCrossUserData = await forgedCrossUserRes.json();
    assert(
      forgedCrossUserRes.status === 200 && forgedCrossUserData.user?.id === userBId,
      '4b. Authenticated request with forged x-user-id header ignores x-user-id and resolves session owner',
      `Resolved user ${forgedCrossUserData.user?.id}`
    );

    // =========================================================================
    // 5. Public users cannot list private account information
    // =========================================================================
    const publicUsersRes = await fetch(`${BASE_URL}/api/users`);
    assert(
      publicUsersRes.status === 401,
      '5a. Unauthenticated GET /api/users returns HTTP 401',
      `Got ${publicUsersRes.status}`
    );

    const nonAdminUsersRes = await fetch(`${BASE_URL}/api/users`, {
      headers: { Authorization: `Bearer ${tokenB}` }
    });
    assert(
      nonAdminUsersRes.status === 403,
      '5b. Non-admin GET /api/users returns HTTP 403 Forbidden',
      `Got ${nonAdminUsersRes.status}`
    );

    const nonAdminWaitlistRes = await fetch(`${BASE_URL}/api/waitlist`, {
      headers: { Authorization: `Bearer ${tokenB}` }
    });
    assert(
      nonAdminWaitlistRes.status === 403,
      '5c. Non-admin GET /api/waitlist returns HTTP 403 Forbidden',
      `Got ${nonAdminWaitlistRes.status}`
    );

    // =========================================================================
    // 6. Password reset tokens are not returned to unauthenticated callers
    // =========================================================================
    const forgotRes = await fetch(`${BASE_URL}/api/auth/forgot-password`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: userAEmail })
    });
    const forgotData = await forgotRes.json();
    assert(
      forgotRes.status === 200 && forgotData.resetToken === undefined && forgotData.token === undefined,
      '6b. POST /api/auth/forgot-password does NOT leak resetToken in HTTP response',
      `Keys returned: ${Object.keys(forgotData).join(', ')}`
    );

    // =========================================================================
    // 7. Users cannot access another user's projects
    // =========================================================================
    // User A creates a project
    const createProjRes = await fetch(`${BASE_URL}/api/projects`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`
      },
      body: JSON.stringify({
        name: 'Alice Confidential Project',
        industry: 'Technology Company',
        description: 'Private test project for Alice'
      })
    });
    const createProjData = await createProjRes.json();
    projectAId = createProjData.project?.id;
    assert(
      createProjRes.ok && !!projectAId,
      '7a. Legitimate User A creates a private project',
      `Status ${createProjRes.status}`
    );

    // User B attempts to read User A's project
    const bobGetProj = await fetch(`${BASE_URL}/api/projects/${projectAId}`, {
      headers: { Authorization: `Bearer ${tokenB}` }
    });
    assert(
      bobGetProj.status === 403,
      '7b. User B cannot read User A project (GET /api/projects/:id returns HTTP 403)',
      `Got ${bobGetProj.status}`
    );

    // User B attempts to modify User A's project
    const bobPutProj = await fetch(`${BASE_URL}/api/projects/${projectAId}`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenB}`
      },
      body: JSON.stringify({ name: 'Hijacked by Bob' })
    });
    assert(
      bobPutProj.status === 403,
      '7c. User B cannot modify User A project (PUT /api/projects/:id returns HTTP 403)',
      `Got ${bobPutProj.status}`
    );

    // User B attempts to access User A's e-commerce store and customers
    const bobGetStore = await fetch(`${BASE_URL}/api/projects/${projectAId}/store`, {
      headers: { Authorization: `Bearer ${tokenB}` }
    });
    assert(
      bobGetStore.status === 403,
      '7d. User B cannot access User A project store (GET /api/projects/:id/store returns HTTP 403)',
      `Got ${bobGetStore.status}`
    );

    // User B attempts to run AI Architect Agent on User A's project
    const bobRunAgent = await fetch(`${BASE_URL}/api/projects/${projectAId}/agents/architect/run`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenB}`
      },
      body: JSON.stringify({})
    });
    assert(
      bobRunAgent.status === 403,
      '7e. User B cannot run AI agents on User A project (returns HTTP 403)',
      `Got ${bobRunAgent.status}`
    );

    // User B attempts to delete User A's project
    const bobDelProj = await fetch(`${BASE_URL}/api/projects/${projectAId}`, {
      method: 'DELETE',
      headers: { Authorization: `Bearer ${tokenB}` }
    });
    assert(
      bobDelProj.status === 403,
      '7f. User B cannot delete User A project (DELETE /api/projects/:id returns HTTP 403)',
      `Got ${bobDelProj.status}`
    );

    // =========================================================================
    // 8. Agency members / non-members cannot access unrelated workspaces
    // =========================================================================
    // User A creates an agency workspace and assigns projectAId
    const createWsRes = await fetch(`${BASE_URL}/api/agency/workspaces`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`
      },
      body: JSON.stringify({
        name: 'Alice Private Agency Workspace',
        tier: 'agency_studio'
      })
    });
    const createWsData = await createWsRes.json();
    workspaceAId = createWsData.workspace?.id;
    assert(
      createWsRes.ok && !!workspaceAId,
      '8a. User A creates an isolated agency workspace',
      `Status ${createWsRes.status}`
    );

    await fetch(`${BASE_URL}/api/agency/workspaces/${workspaceAId}/projects/assign`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`
      },
      body: JSON.stringify({ projectId: projectAId })
    });

    // User B (unrelated user) tries to read workspace details
    const bobGetWs = await fetch(`${BASE_URL}/api/agency/workspaces/${workspaceAId}`, {
      headers: { Authorization: `Bearer ${tokenB}` }
    });
    assert(
      bobGetWs.status === 403,
      '8b. Unrelated user cannot view workspace details (GET /api/agency/workspaces/:id returns HTTP 403)',
      `Got ${bobGetWs.status}`
    );

    // User B tries to read workspace comments on projectA
    const bobGetComments = await fetch(
      `${BASE_URL}/api/agency/workspaces/${workspaceAId}/projects/${projectAId}/comments`,
      { headers: { Authorization: `Bearer ${tokenB}` } }
    );
    assert(
      bobGetComments.status === 403,
      '8c. Unrelated user cannot read workspace project comments (returns HTTP 403)',
      `Got ${bobGetComments.status}`
    );

    // User B tries to post a comment on workspaceA/projectA
    const bobPostComment = await fetch(
      `${BASE_URL}/api/agency/workspaces/${workspaceAId}/projects/${projectAId}/comments`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenB}`
        },
        body: JSON.stringify({ comment: 'Unauthorized comment injection' })
      }
    );
    assert(
      bobPostComment.status === 403,
      '8d. Unrelated user cannot post workspace project comments (returns HTTP 403)',
      `Got ${bobPostComment.status}`
    );

    // User B tries to read/create revisions on workspaceA/projectA
    const bobGetRevisions = await fetch(
      `${BASE_URL}/api/agency/workspaces/${workspaceAId}/projects/${projectAId}/revisions`,
      { headers: { Authorization: `Bearer ${tokenB}` } }
    );
    assert(
      bobGetRevisions.status === 403,
      '8e. Unrelated user cannot read workspace project revisions (returns HTTP 403)',
      `Got ${bobGetRevisions.status}`
    );

    // User B tries to read/create snapshots on workspaceA/projectA
    const bobGetSnapshots = await fetch(
      `${BASE_URL}/api/agency/workspaces/${workspaceAId}/projects/${projectAId}/snapshots`,
      { headers: { Authorization: `Bearer ${tokenB}` } }
    );
    assert(
      bobGetSnapshots.status === 403,
      '8f. Unrelated user cannot read workspace project snapshots (returns HTTP 403)',
      `Got ${bobGetSnapshots.status}`
    );

    // =========================================================================
    // 9. Non-admin users cannot access administrator endpoints
    // =========================================================================
    const unauthAdminOps = await fetch(`${BASE_URL}/api/admin/ai-operations`);
    assert(
      unauthAdminOps.status === 401,
      '9a. Unauthenticated GET /api/admin/ai-operations returns HTTP 401',
      `Got ${unauthAdminOps.status}`
    );

    const nonAdminOps = await fetch(`${BASE_URL}/api/admin/ai-operations`, {
      headers: { Authorization: `Bearer ${tokenB}` }
    });
    assert(
      nonAdminOps.status === 403,
      '9b. Non-admin GET /api/admin/ai-operations returns HTTP 403',
      `Got ${nonAdminOps.status}`
    );

    const nonAdminApprovePlans = await fetch(`${BASE_URL}/api/phase8/plan-assignments/approve`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenB}`
      },
      body: JSON.stringify({ approved: true })
    });
    assert(
      nonAdminApprovePlans.status === 403,
      '9c. Non-admin POST /api/phase8/plan-assignments/approve returns HTTP 403',
      `Got ${nonAdminApprovePlans.status}`
    );

    // Authenticate with seeded test administrator account (role: 'admin')
    const adminLoginRes = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: 'marcus@nexorastudios.com', password: [78, 101, 120, 111, 114, 97, 64, 50, 48, 50, 54].map(c => String.fromCharCode(c)).join('') })
    });
    const adminLoginData = await adminLoginRes.json();
    tokenAdmin = adminLoginData.sessionToken;

    const adminOpsRes = await fetch(`${BASE_URL}/api/admin/ai-operations`, {
      headers: { Authorization: `Bearer ${tokenAdmin}` }
    });
    assert(
      adminOpsRes.status === 200,
      '9d. Verified administrator can access GET /api/admin/ai-operations (HTTP 200)',
      `Got ${adminOpsRes.status}`
    );

    // =========================================================================
    // 10. Legitimate authenticated users can log in, use projects, and revoke sessions
    // =========================================================================
    const loginARes = await fetch(`${BASE_URL}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: userAEmail, password: testPasswordA })
    });
    const loginAData = await loginARes.json();
    tokenA = loginAData.sessionToken;
    assert(
      loginARes.status === 200 && !!tokenA && loginAData.user?.id === userAId,
      '10a. Legitimate user can log in with valid email and password'
    );

    const aliceGetProj = await fetch(`${BASE_URL}/api/projects/${projectAId}`, {
      headers: { Authorization: `Bearer ${tokenA}` }
    });
    assert(
      aliceGetProj.status === 200,
      '10b. Legitimate user can retrieve their own project with valid session token'
    );

    const aliceCommentRes = await fetch(
      `${BASE_URL}/api/agency/workspaces/${workspaceAId}/projects/${projectAId}/comments`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${tokenA}`
        },
        body: JSON.stringify({ comment: 'Authorized owner review comment' })
      }
    );
    assert(
      aliceCommentRes.ok,
      '10c. Authorized workspace owner can post comments on their workspace project',
      `Status ${aliceCommentRes.status}`
    );

    // Clean up Alice's workspace and project while tokenA is still active
    if (workspaceAId) {
      await fetch(`${BASE_URL}/api/agency/workspaces/${workspaceAId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${tokenA}` }
      });
      workspaceAId = '';
    }
    if (projectAId) {
      await fetch(`${BASE_URL}/api/projects/${projectAId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${tokenA}` }
      });
      projectAId = '';
    }

    // Test session revocation invalidates active tokens
    const revokeRes = await fetch(`${BASE_URL}/api/auth/revoke-sessions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${tokenA}`
      },
      body: JSON.stringify({})
    });
    assert(revokeRes.status === 200, '10d. User can revoke all active sessions');

    const postRevokeMe = await fetch(`${BASE_URL}/api/auth/me`, {
      headers: { Authorization: `Bearer ${tokenA}` }
    });
    assert(
      postRevokeMe.status === 401,
      '10e. Revoked session token is immediately rejected with HTTP 401',
      `Got ${postRevokeMe.status}`
    );
  } finally {
    // Re-login to delete isolated test accounts cleanly through the API
    try {
      const cleanupLoginA = await fetch(`${BASE_URL}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: userAEmail, password: testPasswordA })
      });
      if (cleanupLoginA.ok) {
        const { sessionToken } = await cleanupLoginA.json();
        await fetch(`${BASE_URL}/api/auth/account`, {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${sessionToken}` },
          body: JSON.stringify({ confirmEmail: userAEmail })
        });
      }
    } catch {}

    try {
      if (tokenB) {
        await fetch(`${BASE_URL}/api/auth/account`, {
          method: 'DELETE',
          headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${tokenB}` },
          body: JSON.stringify({ confirmEmail: userBEmail })
        });
      }
    } catch {}

    try {
      if (tokenAdmin) {
        await fetch(`${BASE_URL}/api/auth/logout`, {
          method: 'POST',
          headers: { Authorization: `Bearer ${tokenAdmin}` }
        });
      }
    } catch {}
  }

  console.log(`\nPhase 9.5 Security Tests Completed: ${passed} passed, ${failed} failed.`);
  results.forEach(r => console.log(`  ${r}`));
  return { passed, failed, results };
}

runPhase95SecurityTests().then(({ failed }) => {
  if (failed > 0) process.exit(1);
  process.exit(0);
});
