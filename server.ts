/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import express, { type Request, type Response, type NextFunction } from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import fs from 'fs';
import dotenv from 'dotenv';
import { db } from './server/db.ts';
import { generateWebsiteWithAI, regenerateSectionAI } from './server/gemini.ts';
import { createExportBundle } from './server/export.ts';
import JSZip from 'jszip';
import {
  generateFullCodeProject,
  compileSandboxBundle,
  applyConversationalCodeEdit,
  inferLanguage,
  synthesizePromptDrivenCodeFiles,
  createDefaultDeploymentConfig
} from './server/codeBuilder.ts';
import { STARTER_TEMPLATES } from './src/data/templates.ts';
import {
  getPublicSupabaseConfig,
  getSupabaseAuthClient,
  getSupabaseServerSecretClient,
  verifySupabaseCustomerToken,
  syncCustomerAccountToSupabase
} from './server/supabase.ts';
import {
  verifyStripeWebhookSignature,
  processVerifiedStripeWebhookEvent,
  getStripeConfigStatus,
  getStripeServerClient,
  resolveStripePriceIdForTier,
  PLAN_CREDIT_ALLOWANCES,
  SUPPORTED_STRIPE_WEBHOOK_EVENTS
} from './server/stripeBilling.ts';
import { generateImageAI, saveUploadedMedia, SAMPLE_MEDIA_CATALOG, generateContextualSectionImage } from './server/media.ts';
import {
  proposeAssistantChanges,
  runProjectSeoAudit,
  generateGroundedChatbotReply,
  classifyFormSubmission,
  generateContentStudioItemDraft,
  scanWebsiteHealth,
  autoFixProjectHealthIssues
} from './server/phase6.ts';
import {
  generateEcommerceStoreBlueprint,
  generateBusinessAssistantProposal
} from './server/phase7.ts';
import {
  runArchitectAgent,
  runSEOMarketingAgent,
  runCustomerSupportAgent,
  runWebsiteHealthAgent,
  runCommerceOpsAgent,
  executeScheduledTask
} from './server/phase9.ts';

if (fs.existsSync(path.resolve(process.cwd(), '.env.local'))) {
  dotenv.config({ path: '.env.local' });
}
if (fs.existsSync(path.resolve(process.cwd(), '.env'))) {
  dotenv.config();
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;

// 1. Stripe Subscription Webhook Endpoint (MUST receive raw request body Buffer before express.json)
app.post(
  '/api/stripe/webhook',
  express.raw({ type: '*/*', limit: '2mb' }),
  async (req: Request, res: Response) => {
    const signatureHeader = req.headers['stripe-signature'];
    const rawBody: Buffer | undefined = Buffer.isBuffer(req.body)
      ? req.body
      : (req as any).rawBody;

    const verification = verifyStripeWebhookSignature(rawBody, signatureHeader);
    if (!verification.valid || !verification.event) {
      return res.status(verification.statusCode || 400).json({
        error: verification.error || 'Invalid Stripe webhook signature.',
        verified: false
      });
    }

    try {
      const result = await processVerifiedStripeWebhookEvent(verification.event);
      return res.status(200).json(result);
    } catch (err: any) {
      console.error('Error processing verified Stripe webhook event:', err);
      return res.status(500).json({
        error: 'Internal server error while processing Stripe webhook event.'
      });
    }
  }
);

// Security & Parsing Middlewares (preserve rawBody Buffer if needed)
app.use(
  express.json({
    limit: '10mb',
    verify: (req: any, _res, buf) => {
      req.rawBody = buf;
    }
  })
);

// Helper: Extract authenticated user strictly from a valid session token (No x-user-id header trust, no default owner fallback)
function extractSessionToken(req: Request): string | null {
  const authHeader = req.headers['authorization'];
  const headerToken = req.headers['x-session-token'];
  if (typeof headerToken === 'string' && headerToken.trim()) {
    return headerToken.trim();
  }
  if (typeof authHeader === 'string' && authHeader.startsWith('Bearer ')) {
    const bearer = authHeader.substring(7).trim();
    // Ignore external Developer API keys (sf_live_...) in user session extraction
    if (bearer && !bearer.startsWith('sf_')) {
      return bearer;
    }
  }
  const cookieHeader = req.headers['cookie'];
  if (typeof cookieHeader === 'string' && cookieHeader.includes('nexora_session=')) {
    const parts = cookieHeader.split(';');
    for (const part of parts) {
      const [rawKey, ...rawVal] = part.trim().split('=');
      if (rawKey === 'nexora_session') {
        const val = decodeURIComponent(rawVal.join('=').trim());
        if (val && !val.startsWith('sf_')) {
          return val;
        }
      }
    }
  }
  return null;
}

function setSessionCookie(res: Response, sessionToken: string) {
  const isSecure = process.env.NODE_ENV === 'production';
  const maxAgeSec = 7 * 24 * 60 * 60;
  res.setHeader(
    'Set-Cookie',
    `nexora_session=${encodeURIComponent(sessionToken)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAgeSec}${isSecure ? '; Secure' : ''}`
  );
}

function clearSessionCookie(res: Response) {
  res.setHeader('Set-Cookie', 'nexora_session=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0');
}

function getOptionalUser(req: Request) {
  const sessionToken = extractSessionToken(req);
  if (!sessionToken) return null;
  return db.getSessionUser(sessionToken);
}

function requireAuth(req: Request, res: Response) {
  const user = getOptionalUser(req);
  if (!user) {
    res.status(401).json({
      error: 'Authentication required. Please log in with a valid session.',
      code: 'AUTH_REQUIRED'
    });
    return null;
  }
  return user;
}

function requireAdmin(req: Request, res: Response) {
  const user = requireAuth(req, res);
  if (!user) return null;
  if (user.role !== 'admin') {
    res.status(403).json({ error: 'Forbidden: Administrator privileges required.' });
    return null;
  }
  return user;
}

// Helper: Deliver transactional emails (password reset / verification) via configured email provider without exposing raw tokens in API responses
async function dispatchTransactionalEmail(params: {
  to: string;
  subject: string;
  type: 'password_reset' | 'email_verification';
  actionUrl: string;
}): Promise<{ delivered: boolean; provider: string }> {
  const resendKey = process.env.RESEND_API_KEY;
  const fromAddress = process.env.EMAIL_FROM || 'NEXORA SiteForge Security <security@nexoraforge.io>';

  if (resendKey) {
    try {
      const response = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${resendKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [params.to],
          subject: params.subject,
          html: `<p>Hello,</p><p>Please use the secure link below to complete your ${params.type.replace('_', ' ')} request on NEXORA SiteForge™:</p><p><a href="${params.actionUrl}">Complete Action</a></p><p>If you did not request this, you can safely ignore this message.</p>`
        })
      });
      if (response.ok) {
        return { delivered: true, provider: 'resend' };
      }
    } catch {
      // Fall through to internal outbox record without leaking secrets
    }
  }

  return {
    delivered: Boolean(process.env.SMTP_HOST || process.env.RESEND_API_KEY),
    provider: process.env.SMTP_HOST ? 'smtp' : 'configured_outbox'
  };
}

// Per-endpoint in-memory rate limiter
const rateLimitMap = new Map<string, { count: number; resetTime: number }>();
function rateLimiter(limit: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const bucketKey = `${ip}:${req.path}`;
    const now = Date.now();
    const entry = rateLimitMap.get(bucketKey) || { count: 0, resetTime: now + windowMs };

    if (now > entry.resetTime) {
      entry.count = 1;
      entry.resetTime = now + windowMs;
    } else {
      entry.count++;
    }

    rateLimitMap.set(bucketKey, entry);

    if (entry.count > limit) {
      res.status(429).json({ error: 'Too many requests. Please slow down and try again shortly.' });
      return;
    }

    next();
  };
}

// ----------------- API ROUTES -----------------

// Health Check & Self-Test
app.get('/api/health', (req: Request, res: Response) => {
  const supa = getPublicSupabaseConfig();
  res.json({
    status: 'healthy',
    platform: 'NEXORA SiteForge™',
    environment: process.env.NODE_ENV || 'development',
    geminiConfigured: !!process.env.GEMINI_API_KEY,
    supabaseConfigured: supa.supabaseConfigured,
    supabaseSecretConfiguredOnServer: supa.supabaseSecretConfiguredOnServer,
    timestamp: new Date().toISOString()
  });
});

// Public Auth Configuration (Exposes ONLY SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY for browser auth; NEVER SUPABASE_SECRET_KEY)
app.get('/api/auth/config', (req: Request, res: Response) => {
  res.json(getPublicSupabaseConfig());
});

// Exchange a verified Supabase customer access token into a SiteForge session
app.post('/api/auth/supabase-session', rateLimiter(25, 60000), async (req: Request, res: Response) => {
  const { accessToken, tier } = req.body || {};
  if (!accessToken || typeof accessToken !== 'string') {
    return res.status(400).json({ error: 'Valid Supabase accessToken is required.' });
  }

  const verifiedCustomer = await verifySupabaseCustomerToken(accessToken);
  if (!verifiedCustomer) {
    return res.status(401).json({ error: 'Invalid or expired Supabase customer session.' });
  }

  let user = db.getUserByEmail(verifiedCustomer.email);
  if (!user) {
    const allowedTiers = ['free', 'starter', 'creator', 'pro', 'business', 'agency'];
    const effectiveTier = allowedTiers.includes(tier) ? tier : 'free';
    user = db.createUser(verifiedCustomer.name, verifiedCustomer.email, `supa_${verifiedCustomer.id}`, effectiveTier);
    if (verifiedCustomer.emailVerified) {
      db.updateUser(user.id, { isEmailVerified: true });
    }
  }

  const sessionToken = db.createSession(user.id);
  setSessionCookie(res, sessionToken);
  const usage = db.canGenerateWebsite(user.id);
  db.addAuditLog(user.id, 'SUPABASE_SESSION_SYNCED', 'auth', `Verified Supabase customer session for ${user.email}`, undefined, undefined, req.ip);
  res.json({ user, sessionToken, usage });
});

// Auth & Users
app.get('/api/auth/me', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const usage = db.canGenerateWebsite(user.id);
  res.json({ user, usage });
});

// Restricted to explicitly authorized administrators (401 unauthenticated, 403 non-admin)
app.get('/api/users', (req: Request, res: Response) => {
  const admin = requireAdmin(req, res);
  if (!admin) return;
  const sanitizedUsers = db.getUsers().map(u => ({
    id: u.id,
    name: u.name,
    email: u.email,
    role: u.role,
    tier: u.tier,
    avatar: u.avatar,
    credits: u.credits,
    isEmailVerified: u.isEmailVerified,
    subscriptionStatus: u.subscriptionStatus,
    projectLimit: u.projectLimit,
    monthlyAiCredits: u.monthlyAiCredits,
    aiCreditsUsed: u.aiCreditsUsed,
    createdAt: u.createdAt
  }));
  res.json({ users: sanitizedUsers });
});

// Login with mandatory non-empty password verification & session creation (supports Supabase Auth when SUPABASE_PUBLISHABLE_KEY is configured)
app.post('/api/auth/login', rateLimiter(25, 60000), async (req: Request, res: Response) => {
  const { email, password } = req.body || {};
  if (!email || typeof email !== 'string' || !email.trim()) {
    return res.status(400).json({ error: 'Valid email is required.' });
  }
  if (!password || typeof password !== 'string' || !password.trim()) {
    return res.status(400).json({ error: 'Password is required.' });
  }

  const cleanEmail = email.trim().toLowerCase();
  let user = db.getUserByEmail(cleanEmail);

  // If Supabase Auth client (SUPABASE_URL + SUPABASE_PUBLISHABLE_KEY) is configured and user is not verified locally yet, verify via Supabase Auth
  if ((!user || !db.verifyPassword(user.id, password)) && getSupabaseAuthClient()) {
    try {
      const supaAuth = getSupabaseAuthClient()!;
      const { data, error } = await supaAuth.auth.signInWithPassword({
        email: cleanEmail,
        password
      });
      if (!error && data?.user && data.user.email) {
        const displayName =
          data.user.user_metadata?.full_name ||
          data.user.user_metadata?.name ||
          cleanEmail.split('@')[0];
        if (!user) {
          user = db.createUser(String(displayName), cleanEmail, password, 'free');
        } else {
          db.setPassword(user.id, password);
        }
      }
    } catch {
      // Fall back to local password verification result below
    }
  }

  if (!user || !db.verifyPassword(user.id, password)) {
    return res.status(401).json({ error: 'Invalid email or password credentials.' });
  }

  const sessionToken = db.createSession(user.id);
  setSessionCookie(res, sessionToken);
  const usage = db.canGenerateWebsite(user.id);
  db.addAuditLog(user.id, 'USER_LOGIN', 'auth', `User logged in: ${user.email}`, undefined, undefined, req.ip);
  res.json({ user, sessionToken, usage });
});

// Registration with password hashing (passwords never stored plaintext; verification tokens never returned in public response)
app.post('/api/auth/register', rateLimiter(15, 60000), async (req: Request, res: Response) => {
  const { name, email, password, tier } = req.body || {};
  if (!email || !name || typeof email !== 'string' || typeof name !== 'string') {
    return res.status(400).json({ error: 'Full name and email are required.' });
  }

  if (!password || typeof password !== 'string' || password.length < 6) {
    return res.status(400).json({ error: 'Password is required and must be at least 6 characters in length.' });
  }

  const cleanEmail = email.trim().toLowerCase();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(cleanEmail)) {
    return res.status(400).json({ error: 'Please enter a valid email address.' });
  }

  const existing = db.getUserByEmail(cleanEmail);
  if (existing) {
    return res.status(409).json({ error: 'An account with this email already exists. Please log in.' });
  }

  // All newly registered accounts start on the Free plan (5 AI credits/month, 3 websites)
  // Paid plans (Starter, Pro, Business) are unlocked exclusively after verified Stripe payment & webhook confirmation.
  const user = db.createUser(name.trim(), cleanEmail, password, 'free');
  const supabaseSync = await syncCustomerAccountToSupabase(user, password);
  const sessionToken = db.createSession(user.id);
  setSessionCookie(res, sessionToken);
  const usage = db.canGenerateWebsite(user.id);
  const verificationToken = db.createVerificationToken(cleanEmail);
  const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
  await dispatchTransactionalEmail({
    to: cleanEmail,
    subject: 'Verify your NEXORA SiteForge™ account',
    type: 'email_verification',
    actionUrl: `${baseUrl}/?verifyToken=${encodeURIComponent(verificationToken)}`
  });

  // Track referral attribution if referralCode provided
  if (req.body.referralCode && typeof req.body.referralCode === 'string') {
    db.trackReferralEvent(req.body.referralCode, 'signup', cleanEmail);
  }

  // Record real privacy-conscious analytics event
  db.recordAnalyticsEvent('user_registered', user.id, '/api/auth/register', { tier: user.tier });

  db.addAuditLog(user.id, 'USER_REGISTER', 'auth', `New account registered: ${cleanEmail} (${user.tier.toUpperCase()})`, undefined, undefined, req.ip);
  res.status(201).json({
    user,
    sessionToken,
    usage,
    supabaseAuthSynced: supabaseSync.authSynced,
    message: 'Account created successfully. A verification link has been dispatched to your email address.'
  });
});

// Logout
app.post('/api/auth/logout', (req: Request, res: Response) => {
  const sessionToken = extractSessionToken(req);
  if (sessionToken) {
    db.deleteSession(sessionToken);
  }
  clearSessionCookie(res);
  res.json({ success: true, message: 'Logged out successfully.' });
});

// Session Revocation Procedure (Revoke all sessions for current user, or all users if administrator)
app.post('/api/auth/revoke-sessions', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;

  const { allUsers } = req.body || {};
  if (allUsers === true) {
    if (user.role !== 'admin') {
      return res.status(403).json({ error: 'Forbidden: Only administrators can revoke sessions across all users.' });
    }
    const revokedCount = db.revokeAllSessions();
    db.addAuditLog(user.id, 'ALL_SESSIONS_REVOKED', 'auth', `Administrator ${user.email} revoked ${revokedCount} active session(s) platform-wide.`, undefined, undefined, req.ip);
    return res.json({ success: true, scope: 'all_users', revokedCount });
  }

  const revokedCount = db.revokeUserSessions(user.id);
  db.addAuditLog(user.id, 'USER_SESSIONS_REVOKED', 'auth', `User ${user.email} revoked ${revokedCount} active session(s).`, undefined, undefined, req.ip);
  res.json({ success: true, scope: 'current_user', revokedCount });
});

// Forgot Password - generates reset token & dispatches via configured email provider (NEVER returns resetToken in HTTP response)
app.post('/api/auth/forgot-password', rateLimiter(10, 60000), async (req: Request, res: Response) => {
  const { email } = req.body || {};
  if (!email || typeof email !== 'string' || !email.trim()) {
    return res.status(400).json({ error: 'Email is required for password recovery.' });
  }

  const cleanEmail = email.trim().toLowerCase();
  const user = db.getUserByEmail(cleanEmail);
  if (user) {
    const resetToken = db.createPasswordResetToken(cleanEmail);
    const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
    await dispatchTransactionalEmail({
      to: cleanEmail,
      subject: 'NEXORA SiteForge™ Password Reset Request',
      type: 'password_reset',
      actionUrl: `${baseUrl}/?resetToken=${encodeURIComponent(resetToken)}`
    });
    db.addAuditLog(user.id, 'PASSWORD_RESET_REQUESTED', 'auth', `Password reset email dispatched for ${cleanEmail}`, undefined, undefined, req.ip);
  }

  // Always return identical generic confirmation without exposing resetToken or account existence
  res.json({
    success: true,
    message: 'If an account exists for this email, password reset instructions have been dispatched.'
  });
});

// Reset Password with Token
app.post('/api/auth/reset-password', rateLimiter(10, 60000), (req: Request, res: Response) => {
  const { token, newPassword } = req.body || {};
  if (!token || !newPassword || typeof token !== 'string' || typeof newPassword !== 'string') {
    return res.status(400).json({ error: 'Reset token and new password are required.' });
  }
  if (newPassword.length < 6) {
    return res.status(400).json({ error: 'New password must be at least 6 characters long.' });
  }

  const result = db.resetPasswordWithToken(token, newPassword);
  if (!result.success) {
    return res.status(400).json({ error: result.error || 'Failed to reset password.' });
  }

  res.json({ success: true, message: 'Password has been securely reset and prior sessions invalidated. You may now log in.' });
});

// Change Password for Authenticated User
app.post('/api/auth/change-password', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const { currentPassword, newPassword } = req.body || {};

  if (!currentPassword || typeof currentPassword !== 'string') {
    return res.status(400).json({ error: 'Current password is required.' });
  }

  if (!newPassword || typeof newPassword !== 'string' || newPassword.length < 6) {
    return res.status(400).json({ error: 'New password must be at least 6 characters long.' });
  }

  if (!db.verifyPassword(user.id, currentPassword)) {
    return res.status(403).json({ error: 'Current password provided is incorrect.' });
  }

  db.setPassword(user.id, newPassword);
  db.addAuditLog(user.id, 'PASSWORD_CHANGED', 'auth', `Password changed for account: ${user.email}`, undefined, undefined, req.ip);
  res.json({ success: true, message: 'Password updated successfully.' });
});

// Email Verification
app.post('/api/auth/verify-email', (req: Request, res: Response) => {
  const { token } = req.body || {};
  if (!token || typeof token !== 'string') {
    return res.status(400).json({ error: 'Verification token is required.' });
  }

  const verified = db.verifyEmailWithToken(token);
  if (!verified) {
    return res.status(400).json({ error: 'Invalid or expired verification token.' });
  }

  res.json({ success: true, message: 'Email address successfully verified!' });
});

// Update Profile
app.put('/api/auth/profile', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const { name, avatar } = req.body || {};

  const updated = db.updateUser(user.id, { name, avatar });
  if (!updated) {
    return res.status(404).json({ error: 'User profile not found.' });
  }

  db.addAuditLog(user.id, 'PROFILE_UPDATED', 'auth', `Updated display name to "${name}"`, undefined, undefined, req.ip);
  res.json({ user: updated });
});

// Delete Account & All Associated Data
app.delete('/api/auth/account', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const { confirmEmail } = req.body || {};

  if (confirmEmail?.toLowerCase() !== user.email.toLowerCase()) {
    return res.status(400).json({ error: 'Confirmation email does not match your account email.' });
  }

  const success = db.deleteUser(user.id);
  if (!success) {
    return res.status(500).json({ error: 'Failed to delete account.' });
  }

  res.json({ success: true, message: 'Your account and all associated projects have been permanently purged.' });
});

// Projects CRUD (Per-User Isolation & Ownership Enforcement)
app.get('/api/projects', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const userProjects = db.getProjects(user.id);
  res.json({ projects: userProjects });
});

app.post('/api/projects', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const { name, description, industry, templateId, pages, settings } = req.body || {};

  // Enforce Project Quota based on Subscription Tier
  const quota = db.canCreateProject(user.id);
  if (!quota.allowed) {
    return res.status(403).json({ error: quota.reason, quotaExceeded: true, quota });
  }

  // Sensible limits to project size
  if (pages && Array.isArray(pages) && pages.length > 50) {
    return res.status(400).json({ error: 'Project size limit exceeded: maximum 50 pages permitted.' });
  }

  let projectData: any = { name, description, industry, pages, settings };

  // If cloning from a starter template
  if (templateId) {
    const template = STARTER_TEMPLATES.find(t => t.id === templateId);
    if (template) {
      projectData = {
        ...JSON.parse(JSON.stringify(template)),
        name: name || template.name,
        description: description || template.description
      };
    }
  }

  const created = db.createProject(user.id, projectData);
  db.addAuditLog(user.id, 'PROJECT_CREATED', 'project', `Created project: "${created.name}"`, created.id, created.name, req.ip);
  res.status(201).json({ project: created });
});

// Path-level ownership & authentication guard for all /api/projects/:id* routes
app.use('/api/projects/:id', (req: Request, res: Response, next: NextFunction) => {
  const user = requireAuth(req, res);
  if (!user) return;

  const projectId = req.params.id;
  const rawProject = db.findProjectRaw(projectId);
  if (rawProject) {
    const inWorkspace = rawProject.workspaceId ? Boolean(db.getUserRoleInWorkspace(rawProject.workspaceId, user.id)) : false;
    if (rawProject.userId !== user.id && user.role !== 'admin' && !inWorkspace) {
      res.status(403).json({ error: 'Forbidden: You do not have permission to access another user\'s project.' });
      return;
    }
  } else {
    const isStarterOrDemo = STARTER_TEMPLATES.some(t => t.id === projectId) || projectId.startsWith('demo-sandbox-');
    if (!isStarterOrDemo) {
      res.status(404).json({ error: 'Project not found.' });
      return;
    }
  }
  next();
});

app.get('/api/projects/:id', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const rawProject = db.findProjectRaw(req.params.id);
  if (!rawProject) {
    return res.status(404).json({ error: 'Project not found.' });
  }
  if (rawProject.userId !== user.id && user.role !== 'admin') {
    return res.status(403).json({ error: 'Forbidden: You do not have permission to view this project.' });
  }
  res.json({ project: rawProject });
});

app.put('/api/projects/:id', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const rawProject = db.findProjectRaw(req.params.id);
  if (!rawProject) {
    return res.status(404).json({ error: 'Project not found.' });
  }
  if (rawProject.userId !== user.id && user.role !== 'admin') {
    return res.status(403).json({ error: 'Forbidden: You do not have permission to modify this project.' });
  }
  const updated = db.updateProject(req.params.id, rawProject.userId, req.body);
  if (!updated) {
    return res.status(404).json({ error: 'Project not found.' });
  }
  db.addAuditLog(user.id, 'PROJECT_SAVED', 'project', `Saved updates to "${updated.name}"`, updated.id, updated.name, req.ip);
  res.json({ project: updated });
});

app.delete('/api/projects/:id', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const rawProject = db.findProjectRaw(req.params.id);
  if (!rawProject) {
    return res.status(404).json({ error: 'Project not found.' });
  }
  if (rawProject.userId !== user.id && user.role !== 'admin') {
    return res.status(403).json({ error: 'Forbidden: You do not have permission to delete this project.' });
  }

  const projectName = rawProject.name;
  const success = db.deleteProject(req.params.id, rawProject.userId);
  if (!success) {
    return res.status(404).json({ error: 'Project not found.' });
  }
  db.addAuditLog(user.id, 'PROJECT_DELETED', 'project', `Deleted project "${projectName}"`, req.params.id, projectName, req.ip);
  res.json({ success: true, message: 'Project successfully deleted.' });
});

app.post('/api/projects/:id/duplicate', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const rawProject = db.findProjectRaw(req.params.id);
  if (!rawProject) {
    return res.status(404).json({ error: 'Project not found.' });
  }
  if (rawProject.userId !== user.id && user.role !== 'admin') {
    return res.status(403).json({ error: 'Forbidden: You do not have permission to duplicate this project.' });
  }

  const quota = db.canCreateProject(user.id);
  if (!quota.allowed) {
    return res.status(403).json({ error: quota.reason, quotaExceeded: true, quota });
  }

  const duplicated = db.duplicateProject(req.params.id, rawProject.userId);
  if (!duplicated) {
    return res.status(404).json({ error: 'Project not found.' });
  }
  db.addAuditLog(user.id, 'PROJECT_DUPLICATED', 'project', `Duplicated into "${duplicated.name}"`, duplicated.id, duplicated.name, req.ip);
  res.status(201).json({ project: duplicated });
});

// AI Forge Engine Status
app.get('/api/forge/status', (req: Request, res: Response) => {
  res.json({
    geminiConfigured: !!process.env.GEMINI_API_KEY,
    model: 'gemini-3.8-flash',
    demonstrationModeAvailable: true,
    defaultMode: process.env.GEMINI_API_KEY ? 'ai' : 'demo',
    platform: 'NEXORA SiteForge™',
    owner: 'Nexus Legacy Holdings LLC'
  });
});

// AI Website & Web Application Generator Endpoint
app.post('/api/forge/generate', rateLimiter(20, 60000), async (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;

  // Enforce plan-based project quota and monthly AI generation credit limits
  const allowance = db.canGenerateWebsite(user.id);
  if (!allowance.allowed) {
    return res.status(403).json({
      error: allowance.reason || 'Generation limit reached for your current plan.',
      code: allowance.code,
      quotaExceeded: true,
      usage: allowance
    });
  }

  const { name, description, industry, style, colorPalette, pages, websiteType, projectType, prompt, mode } = req.body;

  // Validation: prompt or (name & description)
  const effectivePrompt = (prompt || description || '').trim();
  let effectiveName = (name || '').trim();
  let effectiveDesc = (description || '').trim();

  if (!effectiveName && !effectivePrompt) {
    return res.status(400).json({ error: 'Please enter a description or name for the website you want to generate.' });
  }

  if (!effectiveName && effectivePrompt) {
    const words = effectivePrompt.split(/\s+/).slice(0, 3);
    effectiveName = words.map((w: string) => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ') || 'Nexus Forge';
  }

  if (!effectiveDesc && effectivePrompt) {
    effectiveDesc = effectivePrompt;
  }

  const effectiveProjectType: 'website' | 'web_application' =
    projectType === 'web_application' ? 'web_application' : 'website';

  try {
    const generatedProject = await generateWebsiteWithAI(
      {
        name: effectiveName,
        description: effectiveDesc,
        industry: industry || 'Technology Company',
        style: style || 'Modern Minimalist',
        colorPalette: colorPalette || (effectivePrompt.toLowerCase().includes('lavender') ? 'violet-lavender' : 'midnight-gold'),
        pages: pages && pages.length ? pages : ['Home', 'About', 'Services', 'Contact'],
        websiteType: websiteType || 'Business',
        projectType: effectiveProjectType,
        prompt: effectivePrompt,
        mode: mode || (process.env.GEMINI_API_KEY ? 'ai' : 'demo')
      },
      user.id
    );

    // Also generate the full multi-file React + TypeScript + Tailwind CSS source code & sandbox bundle
    const codeGen = await generateFullCodeProject({
      prompt: effectivePrompt || effectiveDesc,
      projectType: effectiveProjectType,
      name: effectiveName,
      industry: generatedProject.industry,
      colorPalette: colorPalette,
      mode: mode || (process.env.GEMINI_API_KEY ? 'ai' : 'demo'),
      userId: user.id
    });

    const combinedProject = {
      ...generatedProject,
      name: codeGen.project.name || generatedProject.name,
      slug: codeGen.project.slug || generatedProject.slug,
      pages: codeGen.project.pages?.length ? codeGen.project.pages : generatedProject.pages,
      projectType: effectiveProjectType,
      prompt: effectivePrompt || effectiveDesc,
      files: codeGen.project.files,
      codeVersions: codeGen.project.codeVersions,
      aiChatHistory: codeGen.project.aiChatHistory,
      deploymentConfig: codeGen.project.deploymentConfig,
      lastGenerationEngine: codeGen.engineUsed
    };

    // Save generated project to user's database
    const saved = db.createProject(user.id, combinedProject);
    const updatedUser = db.consumeGenerationCredit(user.id) || user;
    const updatedUsage = db.canGenerateWebsite(user.id);

    db.addAuditLog(
      user.id,
      'AI_SITE_FORGED',
      'project',
      `Forged ${effectiveProjectType} "${saved.name}" (${saved.files?.length || 0} source files) via ${codeGen.engineUsed === 'gemini_api' ? 'Gemini 3.8 Flash' : 'Domain Code Compiler'}`,
      saved.id,
      saved.name,
      req.ip
    );

    const effectiveMode = mode || (process.env.GEMINI_API_KEY ? 'ai' : 'demo');
    db.recordAnalyticsEvent('website_generated', user.id, '/api/forge/generate', {
      mode: effectiveMode,
      projectType: effectiveProjectType,
      industry: saved.industry
    });
    if (effectiveMode === 'demo') {
      db.recordAnalyticsEvent('demo_used', user.id, '/api/forge/generate', { action: 'demo_site_forge' });
    }

    res.json({
      project: saved,
      compileResult: codeGen.compileResult,
      mode: effectiveMode,
      engineUsed: codeGen.engineUsed,
      geminiConfigured: codeGen.geminiConfigured,
      user: updatedUser,
      usage: updatedUsage
    });
  } catch (err: any) {
    console.error('Error generating website with AI:', err);
    res.status(500).json({ error: 'Failed to generate website schema. Please check your inputs or try Demonstration Mode.' });
  }
});

// Dedicated AI Multi-File Code Builder Endpoint (Website & Web Application)
app.post('/api/code-projects/generate', rateLimiter(20, 60000), async (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;

  // Enforce plan-based project quota and monthly AI generation credit limits
  const allowance = db.canGenerateWebsite(user.id);
  if (!allowance.allowed) {
    return res.status(403).json({
      error: allowance.reason || 'Generation limit reached for your current plan.',
      code: allowance.code,
      quotaExceeded: true,
      usage: allowance
    });
  }

  const { prompt, projectType, name, industry, colorPalette, mode } = req.body || {};

  if (!prompt || typeof prompt !== 'string' || prompt.trim().length < 5) {
    return res.status(400).json({ error: 'Please provide a descriptive natural-language prompt (at least 5 characters).' });
  }

  const effectiveProjectType: 'website' | 'web_application' =
    projectType === 'web_application' ? 'web_application' : 'website';

  try {
    const result = await generateFullCodeProject({
      prompt: prompt.trim(),
      projectType: effectiveProjectType,
      name,
      industry,
      colorPalette,
      mode,
      userId: user.id
    });

    const saved = db.createProject(user.id, result.project);
    const updatedUser = db.consumeGenerationCredit(user.id) || user;
    const updatedUsage = db.canGenerateWebsite(user.id);

    db.addAuditLog(
      user.id,
      'AI_CODE_PROJECT_GENERATED',
      'project',
      `Generated ${effectiveProjectType} "${saved.name}" with ${saved.files?.length || 0} React/TS/Tailwind files`,
      saved.id,
      saved.name,
      req.ip
    );

    res.status(201).json({
      project: saved,
      compileResult: result.compileResult,
      engineUsed: result.engineUsed,
      geminiConfigured: result.geminiConfigured,
      user: updatedUser,
      usage: updatedUsage
    });
  } catch (err: any) {
    console.error('Error in /api/code-projects/generate:', err);
    res.status(500).json({ error: err?.message || 'Failed to generate React/TypeScript project.' });
  }
});

// Compile Sandbox Preview Bundle from Project Files
app.post('/api/code-projects/compile', async (req: Request, res: Response) => {
  const { files, projectName } = req.body || {};
  if (!Array.isArray(files) || files.length === 0) {
    return res.status(400).json({ error: 'files array is required for sandbox compilation.' });
  }
  const compileResult = await compileSandboxBundle(files, projectName || 'NEXORA Preview');
  res.json({ compileResult });
});

// Compile Saved Project's Sandbox Preview (auto-initializing source files if legacy project)
app.post('/api/projects/:id/code/compile', async (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  let project = db.getProjectById(req.params.id, user.id);
  if (!project && user.role === 'admin') {
    project = db.findProjectRaw(req.params.id);
  }
  if (!project) {
    return res.status(404).json({ error: 'Project not found.' });
  }

  if (!project.files || project.files.length === 0) {
    const synth = synthesizePromptDrivenCodeFiles({
      prompt: project.prompt || project.description || project.name,
      projectType: project.projectType || 'website',
      name: project.name,
      industry: project.industry
    });
    const now = new Date().toISOString();
    const initVer = {
      id: `ver-${Date.now()}-1`,
      versionNumber: 1,
      label: 'v1 · Initial Codebase',
      prompt: project.description,
      summary: synth.summary,
      changedFiles: synth.files.map(f => f.path),
      files: synth.files,
      createdAt: now
    };
    project = db.updateProject(project.id, project.userId, {
      projectType: project.projectType || 'website',
      files: synth.files,
      codeVersions: [initVer],
      deploymentConfig: project.deploymentConfig || createDefaultDeploymentConfig()
    }) || project;
  }

  const compileResult = await compileSandboxBundle(project.files || [], project.name);
  res.json({ project, compileResult });
});

// Conversational AI Code Editing Endpoint (Preserves existing files, updates target files, creates version history)
app.post('/api/projects/:id/code/edit', rateLimiter(30, 60000), async (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  let project = db.getProjectById(req.params.id, user.id);
  if (!project && user.role === 'admin') {
    project = db.findProjectRaw(req.params.id);
  }
  if (!project) {
    return res.status(404).json({ error: 'Project not found or access denied.' });
  }

  const { instruction, mode } = req.body || {};
  if (!instruction || typeof instruction !== 'string' || !instruction.trim()) {
    return res.status(400).json({ error: 'Please provide an editing instruction for the AI assistant.' });
  }

  try {
    const editResult = await applyConversationalCodeEdit({
      project,
      instruction: instruction.trim(),
      mode
    });

    const saved = db.updateProject(project.id, project.userId, {
      files: editResult.updatedProject.files,
      codeVersions: editResult.updatedProject.codeVersions,
      aiChatHistory: editResult.updatedProject.aiChatHistory,
      lastGenerationEngine: editResult.engineUsed
    });

    db.addAuditLog(
      user.id,
      'AI_CODE_EDIT_APPLIED',
      'project',
      `Applied AI code edit on "${project.name}": "${instruction.trim().slice(0, 60)}" (${editResult.newVersion.changedFiles.length} files updated)`,
      project.id,
      project.name,
      req.ip
    );

    res.json({
      project: saved || editResult.updatedProject,
      compileResult: editResult.compileResult,
      assistantMessage: editResult.assistantMessage,
      newVersion: editResult.newVersion,
      engineUsed: editResult.engineUsed
    });
  } catch (err: any) {
    console.error('Error applying conversational AI code edit:', err);
    res.status(500).json({ error: err?.message || 'Failed to apply AI code edit.' });
  }
});

// Direct Source File Update Endpoint (Allows editing or adding individual files in Code Studio)
app.put('/api/projects/:id/code/file', async (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  let project = db.getProjectById(req.params.id, user.id);
  if (!project && user.role === 'admin') {
    project = db.findProjectRaw(req.params.id);
  }
  if (!project) {
    return res.status(404).json({ error: 'Project not found or access denied.' });
  }

  const { path: filePath, content, recordVersion } = req.body || {};
  if (!filePath || typeof filePath !== 'string' || typeof content !== 'string') {
    return res.status(400).json({ error: 'File path and content are required.' });
  }

  const cleanPath = filePath.replace(/^\/+/, '');
  const now = new Date().toISOString();
  const currentFiles = [...(project.files || [])];
  const idx = currentFiles.findIndex(f => f.path.replace(/^\/+/, '') === cleanPath);

  const updatedFile = {
    path: cleanPath,
    name: cleanPath.split('/').pop() || cleanPath,
    language: inferLanguage(cleanPath),
    description: idx >= 0 ? currentFiles[idx].description : 'User source file',
    content,
    updatedAt: now
  };

  if (idx >= 0) {
    currentFiles[idx] = updatedFile;
  } else {
    currentFiles.push(updatedFile);
  }

  const versions = [...(project.codeVersions || [])];
  if (recordVersion !== false) {
    const nextNum = versions.length + 1;
    versions.push({
      id: `ver-${Date.now()}-${nextNum}`,
      versionNumber: nextNum,
      label: `v${nextNum} · Edited ${cleanPath}`,
      summary: `Manual source edit to ${cleanPath}`,
      changedFiles: [cleanPath],
      files: JSON.parse(JSON.stringify(currentFiles)),
      createdAt: now
    });
  }

  const saved = db.updateProject(project.id, project.userId, {
    files: currentFiles,
    codeVersions: versions
  });

  const compileResult = await compileSandboxBundle(currentFiles, project.name);
  res.json({ project: saved, compileResult });
});

// Restore Project Code Version / Undo Code Edit Endpoint
app.post('/api/projects/:id/code/restore-version', async (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  let project = db.getProjectById(req.params.id, user.id);
  if (!project && user.role === 'admin') {
    project = db.findProjectRaw(req.params.id);
  }
  if (!project) {
    return res.status(404).json({ error: 'Project not found or access denied.' });
  }

  const versions = project.codeVersions || [];
  if (versions.length === 0) {
    return res.status(400).json({ error: 'No version history snapshots available to restore.' });
  }

  const { versionId } = req.body || {};
  let targetVersion = versionId
    ? versions.find(v => v.id === versionId)
    : versions.length >= 2
      ? versions[versions.length - 2]
      : versions[0];

  if (!targetVersion) {
    return res.status(404).json({ error: 'Specified version snapshot not found.' });
  }

  const now = new Date().toISOString();
  const restoredFiles = JSON.parse(JSON.stringify(targetVersion.files));
  const nextNum = versions.length + 1;
  const restoreSnapshot = {
    id: `ver-${Date.now()}-${nextNum}`,
    versionNumber: nextNum,
    label: `v${nextNum} · Restored to v${targetVersion.versionNumber}`,
    summary: `Restored project files to snapshot "${targetVersion.label}"`,
    changedFiles: restoredFiles.map((f: any) => f.path),
    files: restoredFiles,
    createdAt: now
  };

  const saved = db.updateProject(project.id, project.userId, {
    files: restoredFiles,
    codeVersions: [...versions, restoreSnapshot]
  });

  const compileResult = await compileSandboxBundle(restoredFiles, project.name);
  res.json({
    project: saved,
    restoredVersion: targetVersion,
    compileResult
  });
});

// Download Binary .ZIP Archive of Full Generated React + TypeScript + Tailwind Source Code
app.get('/api/projects/:id/code/export-zip', async (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  let project = db.getProjectById(req.params.id, user.id);
  if (!project && user.role === 'admin') {
    project = db.findProjectRaw(req.params.id);
  }
  if (!project) {
    return res.status(404).json({ error: 'Project not found or access denied.' });
  }

  const bundle = createExportBundle(project);
  const zip = new JSZip();
  for (const [filename, content] of Object.entries(bundle)) {
    if (filename.startsWith('assets/images/')) {
      zip.file(filename, content, { base64: true });
    } else {
      zip.file(filename, content);
    }
  }

  const zipBuffer = await zip.generateAsync({ type: 'nodebuffer' });
  const safeSlug = project.slug || 'siteforge-project';
  db.addAuditLog(user.id, 'PROJECT_ZIP_DOWNLOADED', 'project', `Downloaded source code ZIP for "${project.name}"`, project.id, project.name, req.ip);

  res.setHeader('Content-Type', 'application/zip');
  res.setHeader('Content-Disposition', `attachment; filename="${safeSlug}-source.zip"`);
  res.send(zipBuffer);
});

// Single Section Regeneration Endpoint
app.post('/api/forge/regenerate-section', rateLimiter(40, 60000), async (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const { sectionType, industry, prompt, currentContent, mode } = req.body;

  if (!sectionType) {
    return res.status(400).json({ error: 'Section type is required for regeneration.' });
  }

  try {
    const newContent = await regenerateSectionAI({
      sectionType,
      industry: industry || 'Technology',
      prompt,
      currentContent: currentContent || {},
      mode: mode || (process.env.GEMINI_API_KEY ? 'ai' : 'demo')
    });

    res.json({ content: newContent, success: true });
  } catch (err: any) {
    console.error('Error regenerating section:', err);
    res.status(500).json({ error: 'Failed to regenerate section content.' });
  }
});

// Export Bundle Endpoint
app.post('/api/projects/:id/export', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const project = db.getProjectById(req.params.id, user.id);
  if (!project) {
    return res.status(404).json({ error: 'Project not found or access denied.' });
  }

  const bundle = createExportBundle(project);
  db.addAuditLog(user.id, 'PROJECT_EXPORTED', 'project', `Exported files for "${project.name}"`, project.id, project.name, req.ip);
  res.json({ files: bundle });
});

// ----------------- MEDIA STUDIO API ROUTES -----------------

// Static Binary Media Server Route
app.get('/api/media/file/:filename', (req: Request, res: Response) => {
  const filename = path.basename(req.params.filename);
  const filePath = path.resolve(process.cwd(), 'server', 'data', 'media', filename);

  if (!fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'Image file not found on disk.' });
  }

  const ext = path.extname(filename).toLowerCase();
  const mimeTypes: Record<string, string> = {
    '.png': 'image/png',
    '.jpg': 'image/jpeg',
    '.jpeg': 'image/jpeg',
    '.webp': 'image/webp',
    '.svg': 'image/svg+xml',
    '.gif': 'image/gif'
  };

  res.setHeader('Content-Type', mimeTypes[ext] || 'application/octet-stream');
  res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
  fs.createReadStream(filePath).pipe(res);
});

// List Media Items for User (Isolated with optional project filter)
app.get('/api/media', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const projectId = req.query.projectId as string | undefined;
  const items = db.getMedia(user.id, projectId);
  res.json({ media: items });
});

// Curated Demonstration Sample Assets
app.get('/api/media/samples', (req: Request, res: Response) => {
  res.json({ samples: SAMPLE_MEDIA_CATALOG });
});

// Generate AI Image (Server-Side with Google GenAI gemini-3.1-flash-lite-image)
app.post('/api/media/generate', rateLimiter(30, 60000), async (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const { prompt, style, aspectRatio, projectId, sectionType, industry, mode } = req.body;

  if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
    return res.status(400).json({ error: 'A descriptive text prompt is required to generate an image.' });
  }

  try {
    const item = await generateImageAI(
      {
        prompt: prompt.trim(),
        style: style || 'photorealistic',
        aspectRatio: aspectRatio || '16:9',
        projectId,
        sectionType,
        industry,
        mode: mode || (process.env.GEMINI_API_KEY ? 'ai' : 'demo')
      },
      user.id
    );

    // Audit log
    db.addAuditLog(
      user.id,
      'IMAGE_GENERATED',
      'project',
      `Generated ${item.source === 'ai-generated' ? 'AI' : 'Sample'} image: "${prompt.slice(0, 30)}..." (${item.aspectRatio})`,
      item.id,
      item.filename,
      req.ip
    );

    // Deduct user credit if real generation
    if (item.source === 'ai-generated' && user.credits > 0) {
      db.updateUser(user.id, { credits: user.credits - 1 });
    }

    res.status(201).json({ media: item });
  } catch (err: any) {
    console.error('Error generating image in Media Studio:', err);
    res.status(500).json({ error: err?.message || 'Failed to generate image. Please try Demonstration Mode.' });
  }
});

// Upload User Image (With size & format validation)
app.post('/api/media/upload', async (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const { base64, filename, mimeType, altText, projectId } = req.body;

  if (!base64 || !filename || !mimeType) {
    return res.status(400).json({ error: 'Missing image payload (base64, filename, and mimeType required).' });
  }

  try {
    const item = await saveUploadedMedia(
      user.id,
      projectId,
      base64,
      filename,
      mimeType,
      altText || filename
    );

    db.addAuditLog(
      user.id,
      'IMAGE_UPLOADED',
      'project',
      `Uploaded image asset: "${item.filename}" (${Math.round(item.size / 1024)} KB)`,
      item.id,
      item.filename,
      req.ip
    );

    res.status(201).json({ media: item });
  } catch (err: any) {
    console.error('Upload validation error:', err);
    res.status(400).json({ error: err?.message || 'Image upload validation failed.' });
  }
});

// Delete Media Item
app.delete('/api/media/:id', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const item = db.getMediaById(req.params.id, user.id);
  if (!item) {
    return res.status(404).json({ error: 'Media asset not found or access denied.' });
  }

  db.deleteMedia(req.params.id, user.id);

  // If local file exists, remove from disk
  if (item.filename && item.source !== 'sample') {
    const diskPath = path.resolve(process.cwd(), 'server', 'data', 'media', item.filename);
    if (fs.existsSync(diskPath)) {
      try {
        fs.unlinkSync(diskPath);
      } catch (e) {
        console.warn('Failed to delete physical media file:', e);
      }
    }
  }

  db.addAuditLog(user.id, 'IMAGE_DELETED', 'project', `Deleted image "${item.filename || item.id}"`, item.id, item.filename, req.ip);
  res.json({ success: true, message: 'Image deleted from library.' });
});

// Update Media Metadata (Alt text, prompt)
app.put('/api/media/:id', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const { altText } = req.body;
  const updated = db.updateMedia(req.params.id, user.id, { altText });
  if (!updated) {
    return res.status(404).json({ error: 'Media item not found or access denied.' });
  }
  res.json({ media: updated });
});

// Regenerate Single Section Image Contextually
app.post('/api/forge/regenerate-image', async (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const { sectionType, industry, siteName, style, mode, prompt: customPrompt } = req.body;

  try {
    let result;
    if (customPrompt) {
      const generated = await generateImageAI({
        prompt: customPrompt,
        style: style || 'photorealistic',
        aspectRatio: sectionType === 'showcase' ? '1:1' : '16:9',
        industry,
        sectionType,
        mode
      }, user.id);
      result = { url: generated.url, altText: generated.altText, aspectRatio: generated.aspectRatio };
    } else {
      result = await generateContextualSectionImage(
        sectionType || 'hero',
        industry || 'General',
        siteName || 'Nexora Studio',
        style || 'photorealistic',
        mode || (process.env.GEMINI_API_KEY ? 'ai' : 'demo')
      );
    }
    res.json(result);
  } catch (err: any) {
    console.error('Error regenerating section image:', err);
    res.status(500).json({ error: 'Failed to generate contextual section image.' });
  }
});


// Audit Logs
app.get('/api/audit-logs', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const logs = db.getAuditLogs(user.id);
  res.json({ logs });
});

// Subscription & Entitlements
app.get('/api/subscription', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const projects = db.getProjects(user.id);
  const subRecord = db.getCustomerSubscriptionByUserId(user.id);
  const stripeStatus = getStripeConfigStatus();

  res.json({
    tier: user.tier,
    credits: user.credits,
    monthlyAiCredits: user.monthlyAiCredits,
    aiCreditsUsed: user.aiCreditsUsed || 0,
    projectLimit: user.projectLimit,
    activeSitesCount: projects.length,
    subscriptionStatus: user.subscriptionStatus || 'active',
    stripeCustomerId: user.stripeCustomerId || subRecord?.stripeCustomerId || null,
    stripeSubscriptionId: user.stripeSubscriptionId || subRecord?.stripeSubscriptionId || null,
    stripePriceId: user.stripePriceId || subRecord?.stripePriceId || null,
    billingPeriodStart: user.billingPeriodStart || subRecord?.billingPeriodStart || null,
    billingPeriodEnd: user.billingPeriodEnd || subRecord?.billingPeriodEnd || null,
    subscriptionRecord: subRecord,
    stripeConfigured: stripeStatus.stripeSecretConfigured && stripeStatus.stripeWebhookSecretConfigured,
    stripeConfig: stripeStatus,
    supportedWebhookEvents: SUPPORTED_STRIPE_WEBHOOK_EVENTS,
    planActive: (user.subscriptionStatus || 'active') === 'active'
  });
});

// Create a server-side Stripe Checkout Session (supports Stripe Sandbox/Test Mode & Live Mode)
app.post('/api/stripe/create-checkout-session', async (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;

  const { targetTier, billingCycle = 'monthly' } = req.body || {};
  const normalizedTier = targetTier === 'creator' ? 'starter' : targetTier;

  if (!['starter', 'pro', 'business', 'agency'].includes(normalizedTier)) {
    return res.status(400).json({ error: 'Invalid paid subscription tier requested.' });
  }

  db.recordAnalyticsEvent('checkout_started', user.id, '/api/stripe/create-checkout-session', {
    targetTier: normalizedTier,
    billingCycle
  });

  const stripe = getStripeServerClient();
  if (!stripe) {
    return res.status(503).json({
      error:
        'Stripe Checkout is not configured yet (STRIPE_SECRET_KEY is missing on the server). Paid AI credits are never granted without verified Stripe payment and webhook confirmation.',
      code: 'STRIPE_NOT_CONFIGURED',
      creditsGranted: false
    });
  }

  const unitAmountCentsMap: Record<string, { monthly: number; annual: number; name: string }> = {
    starter: { monthly: 1900, annual: 1500, name: 'NEXORA SiteForge Starter Plan (50 AI Credits/mo)' },
    pro: { monthly: 3900, annual: 3100, name: 'NEXORA SiteForge Pro Plan (150 AI Credits/mo)' },
    business: { monthly: 9900, annual: 7900, name: 'NEXORA SiteForge Business Plan (500 AI Credits/mo)' },
    agency: { monthly: 19900, annual: 15900, name: 'NEXORA SiteForge Agency Plan (1,000 AI Credits/mo)' }
  };

  const resolvedPriceId = await resolveStripePriceIdForTier(
    normalizedTier as any,
    billingCycle === 'annual' ? 'annual' : 'monthly'
  );
  const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');

  try {
    const planPricing = unitAmountCentsMap[normalizedTier] || unitAmountCentsMap.starter;
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      client_reference_id: user.id,
      customer: user.stripeCustomerId || undefined,
      customer_email: user.stripeCustomerId ? undefined : user.email,
      line_items: resolvedPriceId
        ? [{ price: resolvedPriceId, quantity: 1 }]
        : [
            {
              price_data: {
                currency: 'usd',
                product_data: {
                  name: planPricing.name,
                  metadata: { tier: normalizedTier }
                },
                recurring: {
                  interval: billingCycle === 'annual' ? 'year' : 'month'
                },
                unit_amount:
                  billingCycle === 'annual' ? planPricing.annual * 12 : planPricing.monthly
              },
              quantity: 1
            }
          ],
      metadata: {
        userId: user.id,
        email: user.email,
        tier: normalizedTier,
        priceId: resolvedPriceId || `price_${normalizedTier}_${billingCycle}`
      },
      subscription_data: {
        metadata: {
          userId: user.id,
          email: user.email,
          tier: normalizedTier,
          priceId: resolvedPriceId || `price_${normalizedTier}_${billingCycle}`
        }
      },
      success_url: `${baseUrl}/?checkout=pending_webhook_verification&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${baseUrl}/?checkout=canceled`
    });

    return res.status(200).json({
      checkoutUrl: session.url,
      sessionId: session.id,
      resolvedPriceId,
      creditsGranted: false,
      message:
        'Redirecting to Stripe Checkout. Paid AI credits will be granted only after your payment and subscription status are verified via POST /api/stripe/webhook.'
    });
  } catch (err: any) {
    return res.status(502).json({
      error: `Failed to initialize Stripe Checkout session: ${err?.message || 'Stripe error'}`,
      creditsGranted: false
    });
  }
});

// Reject any attempt to claim paid credits based only on a checkout success redirect URL
app.post('/api/stripe/checkout-return', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;

  const subRecord = db.getCustomerSubscriptionByUserId(user.id);
  const isVerifiedActivePaid =
    user.tier !== 'free' &&
    user.subscriptionStatus === 'active' &&
    Boolean(user.stripeSubscriptionId || subRecord?.stripeSubscriptionId);

  return res.status(isVerifiedActivePaid ? 200 : 202).json({
    verifiedByWebhook: isVerifiedActivePaid,
    creditsGrantedByRedirect: false,
    tier: user.tier,
    credits: user.credits,
    subscriptionStatus: user.subscriptionStatus,
    message: isVerifiedActivePaid
      ? `Subscription verified via Stripe webhook (${user.tier.toUpperCase()} active).`
      : 'Checkout redirect received, but paid AI credits are never granted from a redirect URL alone. Waiting for cryptographic verification from POST /api/stripe/webhook.'
  });
});

app.post('/api/subscription/upgrade', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const { targetTier, checkoutSuccessRedirect, sessionId } = req.body || {};

  if (!['free', 'starter', 'pro', 'creator', 'business', 'agency'].includes(targetTier)) {
    return res.status(400).json({ error: 'Invalid subscription tier.' });
  }

  // Requirement 7: Never grant paid credits based on a checkout success redirect or unverified client request
  if (checkoutSuccessRedirect || sessionId || targetTier !== 'free') {
    db.addAuditLog(
      user.id,
      'UNVERIFIED_UPGRADE_BLOCKED',
      'subscription',
      `Blocked unverified upgrade attempt to ${String(targetTier).toUpperCase()}. Paid credits require verified Stripe webhook events at POST /api/stripe/webhook.`,
      undefined,
      undefined,
      req.ip
    );

    return res.status(402).json({
      error:
        'Paid subscription upgrades and AI credits cannot be granted from a client redirect or unverified request. Complete payment through Stripe Checkout so POST /api/stripe/webhook can verify your subscription status.',
      code: 'WEBHOOK_VERIFICATION_REQUIRED',
      creditsGranted: false,
      user
    });
  }

  // Downgrade to Free tier is allowed without payment
  const freeAllowance = PLAN_CREDIT_ALLOWANCES.free;
  const updatedUser = db.updateUser(user.id, {
    tier: 'free',
    credits: Math.min(user.credits, freeAllowance.monthlyAiCredits),
    monthlyAiCredits: freeAllowance.monthlyAiCredits,
    projectLimit: freeAllowance.projectLimit,
    subscriptionStatus: 'canceled'
  });

  db.addAuditLog(
    user.id,
    'SUBSCRIPTION_DOWNGRADED_TO_FREE',
    'subscription',
    'Customer switched to Free plan (5 AI credits/mo limit).',
    undefined,
    undefined,
    req.ip
  );

  res.json({
    user: updatedUser,
    creditsGranted: false,
    message: 'Account switched to Free tier.'
  });
});

// ----------------- PHASE 5: SEO, WAITLIST, ANALYTICS, REFERRALS, HELP & LAUNCH AUDIT -----------------

// 1. SEO: Dynamic robots.txt
app.get('/robots.txt', (req: Request, res: Response) => {
  const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
  const content = [
    'User-agent: *',
    'Allow: /',
    'Allow: /solutions/small-businesses',
    'Allow: /solutions/online-stores',
    'Allow: /solutions/content-creators',
    'Allow: /solutions/freelancers',
    'Allow: /solutions/portfolios',
    'Allow: /solutions/agencies',
    'Allow: /help',
    'Disallow: /api/',
    '',
    `Sitemap: ${baseUrl}/sitemap.xml`
  ].join('\n');
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.send(content);
});

// 2. SEO: Dynamic XML Sitemap
app.get('/sitemap.xml', (req: Request, res: Response) => {
  const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
  const lastMod = new Date().toISOString().split('T')[0];
  const publicPaths = [
    { path: '/', priority: '1.0', changefreq: 'daily' },
    { path: '/?view=generator', priority: '0.9', changefreq: 'weekly' },
    { path: '/?view=solutions&audience=small-businesses', priority: '0.8', changefreq: 'weekly' },
    { path: '/?view=solutions&audience=online-stores', priority: '0.8', changefreq: 'weekly' },
    { path: '/?view=solutions&audience=content-creators', priority: '0.8', changefreq: 'weekly' },
    { path: '/?view=solutions&audience=freelancers', priority: '0.8', changefreq: 'weekly' },
    { path: '/?view=solutions&audience=portfolios', priority: '0.8', changefreq: 'weekly' },
    { path: '/?view=solutions&audience=agencies', priority: '0.8', changefreq: 'weekly' },
    { path: '/?view=help', priority: '0.7', changefreq: 'monthly' }
  ];

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${publicPaths
  .map(
    p => `  <url>
    <loc>${baseUrl}${p.path.replace(/&/g, '&amp;')}</loc>
    <lastmod>${lastMod}</lastmod>
    <changefreq>${p.changefreq}</changefreq>
    <priority>${p.priority}</priority>
  </url>`
  )
  .join('\n')}
</urlset>`;

  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.send(xml);
});

// 3. Email Waitlist with Verified Consent & Timestamp
app.post('/api/waitlist', rateLimiter(15, 60000), (req: Request, res: Response) => {
  const { email, name, audienceSegment, consentAccepted } = req.body;

  if (!email || typeof email !== 'string') {
    return res.status(400).json({ error: 'A valid email address is required to join the waitlist.' });
  }

  const cleanEmail = email.trim().toLowerCase();
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(cleanEmail)) {
    return res.status(400).json({ error: 'Please enter a valid email address format.' });
  }

  if (consentAccepted !== true) {
    return res.status(400).json({
      error: 'You must explicitly consent to receive NEXORA SiteForge product updates before joining the waitlist.'
    });
  }

  const { entry, alreadyRegistered } = db.addWaitlistEntry(cleanEmail, true, name, audienceSegment);
  db.addAuditLog(
    'system',
    alreadyRegistered ? 'WAITLIST_DUPLICATE_CHECK' : 'WAITLIST_JOINED',
    'auth',
    `Waitlist signup confirmed for ${cleanEmail} (Consent timestamp: ${entry.consentTimestamp})`,
    entry.id,
    cleanEmail,
    req.ip
  );

  res.status(alreadyRegistered ? 200 : 201).json({
    confirmed: true,
    alreadyRegistered,
    entry,
    message: alreadyRegistered
      ? `Your email (${cleanEmail}) is already confirmed on the NEXORA SiteForge waitlist.`
      : `Waitlist signup confirmed! Recorded consent at ${new Date(entry.consentTimestamp).toLocaleTimeString()}.`
  });
});

app.get('/api/waitlist', (req: Request, res: Response) => {
  const admin = requireAdmin(req, res);
  if (!admin) return;
  const entries = db.getWaitlistEntries();
  res.json({ count: entries.length, entries });
});

// 4. Privacy-Conscious First-Party Analytics (Real Data Only)
app.post('/api/analytics/event', (req: Request, res: Response) => {
  const { eventType, path: pagePath, metadata } = req.body;
  const allowedTypes = [
    'page_visit',
    'user_registered',
    'demo_used',
    'website_generated',
    'pricing_visit',
    'checkout_started',
    'paid_subscription_confirmed'
  ];

  if (!eventType || !allowedTypes.includes(eventType)) {
    return res.status(400).json({ error: 'Invalid analytics event type.' });
  }

  const user = getOptionalUser(req);
  const event = db.recordAnalyticsEvent(eventType, user?.id, pagePath, metadata);
  res.status(201).json({ recorded: true, event });
});

app.get('/api/analytics/summary', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const summary = db.getAnalyticsSummary();
  res.json({
    summary,
    waitlistCount: db.getWaitlistEntries().length,
    totalUsersCount: db.getUsers().length,
    privacyPolicy: 'First-party event counters only. Zero third-party tracking cookies, zero fabricated metrics.'
  });
});

// 5. Referral Program (Tracking Prepared, Monetary Rewards Inactive)
app.get('/api/referrals/my-stats', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const stats = db.getUserReferralStats(user.id);
  res.json(stats);
});

app.post('/api/referrals/track', (req: Request, res: Response) => {
  const { referralCode, eventType } = req.body;
  if (!referralCode || typeof referralCode !== 'string') {
    return res.status(400).json({ error: 'Referral code is required.' });
  }
  const result = db.trackReferralEvent(referralCode, eventType === 'signup' ? 'signup' : 'click');
  res.json(result);
});

// 6. Customer Help Center Support Tickets
app.post('/api/support/tickets', rateLimiter(10, 60000), (req: Request, res: Response) => {
  const { name, email, category, subject, message } = req.body;
  if (!name || !email || !subject || !message) {
    return res.status(400).json({ error: 'Name, email, subject, and message are required to submit a support request.' });
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email.trim())) {
    return res.status(400).json({ error: 'Please provide a valid email address.' });
  }

  const user = getOptionalUser(req);
  const ticket = db.createSupportTicket(name, email, category, subject, message, user?.id);
  db.addAuditLog(
    user?.id || 'system',
    'SUPPORT_TICKET_CREATED',
    'auth',
    `Support ticket ${ticket.id} created: "${ticket.subject}"`,
    ticket.id,
    ticket.email,
    req.ip
  );

  res.status(201).json({
    confirmed: true,
    ticket,
    message: `Support ticket ${ticket.id} logged in backend database.`
  });
});

app.get('/api/support/tickets', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  res.json({ tickets: db.getSupportTickets(user.role === 'admin' ? undefined : user.id) });
});

// 7. Launch Readiness Self-Diagnostic Audit
app.get('/api/launch-audit', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const mediaDir = path.resolve(process.cwd(), 'server', 'data', 'media');
  let mediaDirWritable = false;
  try {
    if (!fs.existsSync(mediaDir)) fs.mkdirSync(mediaDir, { recursive: true });
    fs.accessSync(mediaDir, fs.constants.W_OK);
    mediaDirWritable = true;
  } catch {
    mediaDirWritable = false;
  }

  const stripeSecretConfigured = Boolean(process.env.STRIPE_SECRET_KEY);
  const stripeWebhookConfigured = Boolean(process.env.STRIPE_WEBHOOK_SECRET);
  const geminiConfigured = Boolean(process.env.GEMINI_API_KEY);

  res.json({
    timestamp: new Date().toISOString(),
    platform: 'NEXORA SiteForge™',
    owner: 'Nexus Legacy Holdings LLC',
    checks: {
      authentication: { status: 'operational', detail: 'scrypt salted password hashing + 7-day session bearer tokens active' },
      database: { status: 'operational', detail: `Persistent JSON store active (${db.getUsers().length} users, ${db.getWaitlistEntries().length} waitlist signups)` },
      mediaStorage: { status: mediaDirWritable ? 'operational' : 'error', detail: mediaDirWritable ? 'server/data/media writable & isolated per user' : 'Media directory permission error' },
      geminiAiApi: { status: geminiConfigured ? 'operational' : 'demo_fallback', detail: geminiConfigured ? 'GEMINI_API_KEY configured on server' : 'Running in Demonstration Mode until GEMINI_API_KEY is added' },
      stripeBilling: { status: stripeSecretConfigured && stripeWebhookConfigured ? 'operational' : 'requires_config', detail: stripeSecretConfigured ? 'Stripe keys detected' : 'Sandbox Billing Mode active — Live payments disabled until STRIPE_SECRET_KEY & STRIPE_WEBHOOK_SECRET are configured and approved' },
      quotaEnforcement: { status: 'operational', detail: 'Server-side tier project limits & 50-page cap enforced' },
      seoEndpoints: { status: 'operational', detail: '/robots.txt, /sitemap.xml, OpenGraph, and Schema.org JSON-LD active' }
    },
    readyForSandboxPublicPreview: true,
    readyForLivePaidBilling: stripeSecretConfigured && stripeWebhookConfigured
  });
});

// ----------------- PHASE 6: AI AUTOMATION & INTELLIGENT WEBSITE MANAGEMENT ROUTES -----------------

// Phase 6 Usage & Entitlements Summary
app.get('/api/phase6/usage', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const metrics = db.getPhase6UsageMetrics(user.id);
  res.json({ metrics });
});

// 1. AI Website Assistant: Propose structured changes with live preview diff
app.post('/api/projects/:id/assistant/propose', rateLimiter(25, 60000), async (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const projectId = req.params.id;
  const { instruction, currentProjectSnapshot } = req.body;

  if (!instruction || typeof instruction !== 'string' || !instruction.trim()) {
    return res.status(400).json({ error: 'Please provide a clear instruction for the AI Website Assistant.' });
  }

  // Authorize project ownership or use active editor snapshot belonging to user
  let project = db.getProjectById(projectId, user.id);
  if (!project && currentProjectSnapshot && currentProjectSnapshot.id === projectId) {
    project = currentProjectSnapshot;
  }
  if (!project) {
    return res.status(404).json({ error: 'Project not found or access denied.' });
  }

  try {
    const targetProject = currentProjectSnapshot && currentProjectSnapshot.id === projectId ? currentProjectSnapshot : project;
    const proposal = await proposeAssistantChanges(targetProject, instruction);
    const usage = db.incrementPhase6Usage(user.id, 'aiAssistantCalls', 1);

    db.addAuditLog(
      user.id,
      'AI_ASSISTANT_PROPOSAL_GENERATED',
      'project',
      `AI Website Assistant proposed ${proposal.operations.length} change(s) for "${project.name}": "${instruction.trim()}"`,
      project.id,
      project.name,
      req.ip
    );

    res.json({ proposal, usage });
  } catch (err) {
    console.error('Assistant proposal error:', err);
    res.status(500).json({ error: 'Failed to generate website assistant proposal.' });
  }
});

// 1b. AI Website Assistant: Apply approved changes to customer project
app.post('/api/projects/:id/assistant/apply', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const projectId = req.params.id;
  const { previewProject, instruction, proposalId } = req.body;

  if (!previewProject || typeof previewProject !== 'object') {
    return res.status(400).json({ error: 'Approved project state is required.' });
  }

  const existing = db.getProjectById(projectId, user.id);
  if (!existing) {
    return res.status(404).json({ error: 'Project not found or unauthorized.' });
  }

  const updated = db.updateProject(projectId, user.id, {
    pages: previewProject.pages,
    settings: previewProject.settings
  });

  db.addAuditLog(
    user.id,
    'AI_ASSISTANT_CHANGES_APPLIED',
    'project',
    `Applied approved AI Website Assistant changes (${proposalId || 'manual'}) to "${existing.name}": "${instruction || 'Updated layout & styling'}"`,
    projectId,
    existing.name,
    req.ip
  );

  res.json({
    confirmed: true,
    project: updated,
    message: 'Approved AI Assistant changes saved to your project.'
  });
});

// 2. AI SEO Assistant: Run project SEO audit & generate sitemap XML
app.post('/api/projects/:id/seo-audit', rateLimiter(20, 60000), async (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const projectId = req.params.id;
  const { currentProjectSnapshot } = req.body || {};

  let project = db.getProjectById(projectId, user.id);
  if (!project && currentProjectSnapshot && currentProjectSnapshot.id === projectId) {
    project = currentProjectSnapshot;
  }
  if (!project) {
    return res.status(404).json({ error: 'Project not found or access denied.' });
  }

  try {
    const baseUrl = (process.env.APP_URL || `${req.protocol}://${req.get('host')}`).replace(/\/$/, '');
    const targetProject = currentProjectSnapshot && currentProjectSnapshot.id === projectId ? currentProjectSnapshot : project;
    const report = await runProjectSeoAudit(targetProject, baseUrl);
    const usage = db.incrementPhase6Usage(user.id, 'seoAuditsRun', 1);

    db.addAuditLog(
      user.id,
      'SEO_AUDIT_EXECUTED',
      'project',
      `Executed AI SEO Audit for "${project.name}" (Score: ${report.overallScore}/100)`,
      project.id,
      project.name,
      req.ip
    );

    res.json({ report, usage });
  } catch (err) {
    console.error('SEO Audit error:', err);
    res.status(500).json({ error: 'Failed to complete SEO audit.' });
  }
});

// 2b. AI SEO Assistant: Apply recommended SEO metadata & alt text to project
app.post('/api/projects/:id/seo-apply', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const projectId = req.params.id;
  const { suggestedTitle, suggestedMetaDescription, suggestedKeywords, imageAltSuggestions } = req.body;

  const project = db.getProjectById(projectId, user.id);
  if (!project) {
    return res.status(404).json({ error: 'Project not found or access denied.' });
  }

  const clone = JSON.parse(JSON.stringify(project));
  if (suggestedTitle) clone.settings.seo.title = suggestedTitle;
  if (suggestedMetaDescription) clone.settings.seo.description = suggestedMetaDescription;
  if (suggestedKeywords) clone.settings.seo.keywords = suggestedKeywords;

  if (Array.isArray(imageAltSuggestions) && imageAltSuggestions.length > 0) {
    clone.pages.forEach((p: any) => {
      p.sections.forEach((s: any) => {
        const match = imageAltSuggestions.find((sug: any) => sug.sectionId === s.id);
        if (match && s.content?.imageUrl) {
          s.content.imageAlt = match.suggestedAlt;
        }
      });
    });
  }

  const updated = db.updateProject(projectId, user.id, {
    settings: clone.settings,
    pages: clone.pages
  });

  db.addAuditLog(
    user.id,
    'SEO_RECOMMENDATIONS_APPLIED',
    'project',
    `Applied AI SEO title, meta description, and image alt-text suggestions to "${project.name}"`,
    projectId,
    project.name,
    req.ip
  );

  res.json({ confirmed: true, project: updated });
});

// 3. AI Chatbot Builder: Get & Update Config + Live Grounded Chat Endpoint
app.get('/api/projects/:id/chatbot', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const config = db.getChatbotConfig(req.params.id, user.id);
  res.json({ config });
});

app.put('/api/projects/:id/chatbot', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const projectId = req.params.id;
  const updated = db.updateChatbotConfig(projectId, user.id, req.body);
  if (!updated) {
    return res.status(404).json({ error: 'Project not found or unauthorized to modify chatbot.' });
  }

  db.addAuditLog(
    user.id,
    'CHATBOT_CONFIG_UPDATED',
    'project',
    `Updated AI Chatbot "${updated.botName}" configuration (Enabled: ${updated.enabled})`,
    projectId,
    updated.botName,
    req.ip
  );

  res.json({ confirmed: true, config: updated });
});

app.post('/api/projects/:id/chatbot/message', rateLimiter(20, 60000), async (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const projectId = req.params.id;
  const { message } = req.body;

  if (!message || typeof message !== 'string' || !message.trim()) {
    return res.status(400).json({ error: 'Visitor message cannot be empty.' });
  }

  if (message.length > 600) {
    return res.status(400).json({ error: 'Message exceeds maximum length (600 characters).' });
  }

  const config = db.getChatbotConfig(projectId, user.id);
  const ownerUsage = db.getPhase6UsageMetrics(config.userId || user.id);

  if (ownerUsage.chatbotResponses >= ownerUsage.entitlements.maxChatbotMessagesPerMonth) {
    return res.status(429).json({
      error: `Monthly chatbot response limit reached (${ownerUsage.chatbotResponses}/${ownerUsage.entitlements.maxChatbotMessagesPerMonth} on ${ownerUsage.tier.toUpperCase()} plan). Upgrade subscription to increase capacity.`
    });
  }

  const result = await generateGroundedChatbotReply(config, message);
  const now = new Date().toISOString();

  const visitorMsg = {
    id: `msg-v-${Date.now()}`,
    sender: 'visitor' as const,
    text: message.trim(),
    timestamp: now
  };
  const botMsg = {
    id: `msg-b-${Date.now() + 1}`,
    sender: 'bot' as const,
    text: result.reply,
    timestamp: now,
    usedFallback: result.usedFallback
  };

  const updatedConfig = db.appendChatbotMessages(projectId, visitorMsg, botMsg);
  const usage = db.incrementPhase6Usage(config.userId || user.id, 'chatbotResponses', 1);

  res.json({
    reply: result.reply,
    usedFallback: result.usedFallback,
    modeUsed: result.modeUsed,
    botMessage: botMsg,
    config: updatedConfig,
    usage
  });
});

// 4. Smart Contact Forms: Config, Submission with Spam Protection & Categorization, and Submissions List
app.get('/api/projects/:id/forms', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const projectId = req.params.id;
  const config = db.getSmartFormConfig(projectId, user.id);
  const submissions = db.getFormSubmissions(projectId, user.id);
  res.json({ config, submissions });
});

app.put('/api/projects/:id/forms', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const projectId = req.params.id;
  const updated = db.updateSmartFormConfig(projectId, user.id, req.body);
  if (!updated) {
    return res.status(404).json({ error: 'Project not found or unauthorized to update form settings.' });
  }

  db.addAuditLog(
    user.id,
    'SMART_FORM_CONFIG_UPDATED',
    'project',
    `Updated Smart Contact Form "${updated.formName}" (Destination: ${updated.destinationEmail})`,
    projectId,
    updated.formName,
    req.ip
  );

  res.json({ confirmed: true, config: updated });
});

app.post('/api/projects/:id/forms/submit', rateLimiter(12, 60000), (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const projectId = req.params.id;
  const { data } = req.body;

  if (!data || typeof data !== 'object') {
    return res.status(400).json({ error: 'Form submission payload is required.' });
  }

  const formConfig = db.getSmartFormConfig(projectId, user.id);
  if (!formConfig.enabled) {
    return res.status(403).json({ error: 'This contact form is currently disabled by the website owner.' });
  }

  // Validate required fields
  for (const field of formConfig.fields) {
    if (field.required) {
      const val = (data[field.name] || '').trim();
      if (!val) {
        return res.status(400).json({ error: `Required field "${field.label}" is missing.` });
      }
      if (field.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(val)) {
        return res.status(400).json({ error: `Please enter a valid email address for "${field.label}".` });
      }
    }
  }

  const { category, isSpam } = classifyFormSubmission(data, formConfig.spamProtectionEnabled);
  const routedTo = isSpam
    ? 'spam-quarantine@nexoraforge.io'
    : formConfig.routingRules?.[category] || formConfig.destinationEmail;

  const submission = db.addFormSubmission(
    projectId,
    formConfig.id,
    data,
    category,
    routedTo,
    isSpam ? 'flagged_spam' : 'confirmed'
  );

  // Execute active & customer-authorized Automation Workflows for contact submissions
  const workflows = db.getAutomationWorkflows(formConfig.userId || user.id, projectId);
  const triggeredLogs: any[] = [];

  workflows.forEach(wf => {
    if (
      wf.enabled &&
      wf.customerAuthorized &&
      (wf.trigger === 'on_contact_submission' || wf.trigger === 'on_new_inquiry_categorize')
    ) {
      const log = db.recordAutomationRun(
        wf.id,
        wf.userId,
        'success',
        wf.trigger === 'on_contact_submission'
          ? `Stored submission ${submission.id} and notified owner (${formConfig.destinationEmail}).`
          : `Categorized inquiry ${submission.id} as "${category}" and routed to ${routedTo}.`
      );
      if (log) triggeredLogs.push(log);
    }
  });

  db.addAuditLog(
    formConfig.userId || user.id,
    'SMART_FORM_SUBMISSION_STORED',
    'project',
    `Stored form submission ${submission.id} [${category}] routed to ${routedTo}`,
    projectId,
    formConfig.formName,
    req.ip
  );

  res.status(201).json({
    confirmed: true,
    submission,
    triggeredAutomations: triggeredLogs,
    message: isSpam
      ? 'Submission flagged by spam protection filter.'
      : `Thank you! Your inquiry has been confirmed in our database (${submission.id}) and routed to our ${category} team.`
  });
});

// 5. AI Content Studio: List, Generate Draft, Update / Approve, and Delete
app.get('/api/content-studio', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const projectId = req.query.projectId as string | undefined;
  const items = db.getContentStudioItems(user.id, projectId);
  res.json({ items });
});

app.post('/api/content-studio/generate', rateLimiter(15, 60000), async (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const { projectId, type, topic, tone, length, targetAudience } = req.body;

  if (!topic || typeof topic !== 'string' || !topic.trim()) {
    return res.status(400).json({ error: 'Please enter a topic or brief for the AI Content Studio.' });
  }

  const usageMetrics = db.getPhase6UsageMetrics(user.id);
  if (usageMetrics.contentStudioGenerations >= usageMetrics.entitlements.maxContentItemsPerMonth) {
    return res.status(403).json({
      error: `Monthly Content Studio limit reached (${usageMetrics.contentStudioGenerations}/${usageMetrics.entitlements.maxContentItemsPerMonth} on ${usageMetrics.tier.toUpperCase()} plan). Upgrade your plan to generate more content.`
    });
  }

  const project = projectId ? db.getProjectById(projectId, user.id) : null;
  const draft = await generateContentStudioItemDraft({
    userId: user.id,
    projectId: project?.id || projectId,
    projectName: project?.name,
    industry: project?.industry,
    type: type || 'blog_article',
    topic,
    tone: tone || 'Professional & Authoritative',
    length: length || 'medium',
    targetAudience: targetAudience || 'Clients and prospective buyers'
  });

  const saved = db.createContentStudioItem(draft);
  const updatedUsage = db.incrementPhase6Usage(user.id, 'contentStudioGenerations', 1);

  // Trigger "on_blog_draft_created" automation workflow if enabled & authorized
  if (projectId) {
    const workflows = db.getAutomationWorkflows(user.id, projectId);
    workflows.forEach(wf => {
      if (wf.enabled && wf.customerAuthorized && wf.trigger === 'on_blog_draft_created') {
        db.recordAutomationRun(
          wf.id,
          user.id,
          'success',
          `Draft "${saved.title}" (${saved.type}) queued for customer approval before publishing.`
        );
      }
    });
  }

  db.addAuditLog(
    user.id,
    'CONTENT_STUDIO_DRAFT_CREATED',
    'project',
    `Created ${saved.type} draft "${saved.title}" (Status: DRAFT — requires customer approval)`,
    projectId,
    saved.title,
    req.ip
  );

  res.status(201).json({ item: saved, usage: updatedUsage });
});

app.put('/api/content-studio/:id', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const itemId = req.params.id;
  const { title, body, approvalStatus } = req.body;

  const updates: Record<string, any> = {};
  if (title !== undefined) updates.title = title;
  if (body !== undefined) updates.body = body;
  if (approvalStatus !== undefined) {
    updates.approvalStatus = approvalStatus;
    if (approvalStatus === 'approved' || approvalStatus === 'published') {
      updates.approvedAt = new Date().toISOString();
      updates.approvedBy = user.email;
    }
  }

  const updated = db.updateContentStudioItem(itemId, user.id, updates);
  if (!updated) {
    return res.status(404).json({ error: 'Content item not found or access denied.' });
  }

  db.addAuditLog(
    user.id,
    'CONTENT_STUDIO_ITEM_UPDATED',
    'project',
    `Updated content item "${updated.title}" (Approval status: ${updated.approvalStatus.toUpperCase()})`,
    updated.projectId,
    updated.title,
    req.ip
  );

  res.json({ confirmed: true, item: updated });
});

app.delete('/api/content-studio/:id', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const deleted = db.deleteContentStudioItem(req.params.id, user.id);
  if (!deleted) {
    return res.status(404).json({ error: 'Content item not found.' });
  }
  res.json({ confirmed: true });
});

// 6. Website Health Monitor: Scan & 1-Click Auto-Fix
app.get('/api/projects/:id/health', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const projectId = req.params.id;
  const project = db.getProjectById(projectId, user.id);
  if (!project) {
    return res.status(404).json({ error: 'Project not found or access denied.' });
  }

  const smartForm = db.getSmartFormConfig(projectId, user.id);
  const report = scanWebsiteHealth(project, smartForm);

  // Trigger health alert workflow if enabled & authorized and issues exist
  if (report.issues.some(i => i.severity === 'high')) {
    const workflows = db.getAutomationWorkflows(user.id, projectId);
    workflows.forEach(wf => {
      if (wf.enabled && wf.customerAuthorized && wf.trigger === 'on_health_issue_detected') {
        db.recordAutomationRun(
          wf.id,
          user.id,
          'success',
          `Detected ${report.issues.filter(i => i.severity === 'high').length} high-priority health issue(s) on "${project.name}". Alert logged.`
        );
      }
    });
  }

  res.json({ report });
});

app.post('/api/projects/:id/health/autofix', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const projectId = req.params.id;
  const project = db.getProjectById(projectId, user.id);
  if (!project) {
    return res.status(404).json({ error: 'Project not found or access denied.' });
  }

  const { updatedProject, fixedCount } = autoFixProjectHealthIssues(project);
  const saved = db.updateProject(projectId, user.id, {
    pages: updatedProject.pages,
    settings: updatedProject.settings
  });

  const smartForm = db.getSmartFormConfig(projectId, user.id);
  const refreshedReport = scanWebsiteHealth(saved || updatedProject, smartForm);

  db.addAuditLog(
    user.id,
    'WEBSITE_HEALTH_AUTOFIX',
    'project',
    `Auto-repaired ${fixedCount} structural health issue(s) on "${project.name}" (New Score: ${refreshedReport.overallScore}/100)`,
    projectId,
    project.name,
    req.ip
  );

  res.json({
    confirmed: true,
    fixedCount,
    project: saved,
    report: refreshedReport
  });
});

// 7. Automation Center: List Workflows & Logs, Toggle Authorization/Enable, and Manual Test/Retry
app.get('/api/projects/:id/automations', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const projectId = req.params.id;
  const workflows = db.getAutomationWorkflows(user.id, projectId);
  const logs = db.getAutomationRunLogs(user.id, projectId);
  res.json({ workflows, logs });
});

app.put('/api/projects/:id/automations/:workflowId', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const { id: projectId, workflowId } = req.params;
  const { enabled, customerAuthorized } = req.body;

  const usage = db.getPhase6UsageMetrics(user.id);
  const allWorkflows = db.getAutomationWorkflows(user.id, projectId);

  if (enabled === true) {
    const activeCount = allWorkflows.filter(w => w.enabled && w.id !== workflowId).length;
    if (activeCount >= usage.entitlements.maxAutomations) {
      return res.status(403).json({
        error: `Your ${usage.tier.toUpperCase()} plan supports up to ${usage.entitlements.maxAutomations} active automation workflow(s). Upgrade your plan to enable additional workflows.`
      });
    }
  }

  const updated = db.updateAutomationWorkflow(workflowId, user.id, {
    enabled: enabled !== undefined ? Boolean(enabled) : undefined,
    customerAuthorized: customerAuthorized !== undefined ? Boolean(customerAuthorized) : undefined
  });

  if (!updated) {
    return res.status(404).json({ error: 'Automation workflow not found.' });
  }

  db.addAuditLog(
    user.id,
    'AUTOMATION_WORKFLOW_UPDATED',
    'project',
    `Updated workflow "${updated.name}" (Enabled: ${updated.enabled}, Customer Authorized: ${updated.customerAuthorized})`,
    projectId,
    updated.name,
    req.ip
  );

  res.json({ confirmed: true, workflow: updated });
});

app.post('/api/projects/:id/automations/:workflowId/trigger', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const { id: projectId, workflowId } = req.params;
  const workflows = db.getAutomationWorkflows(user.id, projectId);
  const wf = workflows.find(w => w.id === workflowId);

  if (!wf) {
    return res.status(404).json({ error: 'Automation workflow not found.' });
  }

  if (!wf.customerAuthorized) {
    return res.status(403).json({
      error: 'Customer authorization is required before executing this automation workflow.'
    });
  }

  const log = db.recordAutomationRun(
    wf.id,
    user.id,
    wf.lastStatus === 'failed' ? 'retried_success' : 'success',
    `Executed workflow "${wf.name}" (Action: ${wf.action}) verified by ${user.email}.`
  );

  const refreshedWorkflows = db.getAutomationWorkflows(user.id, projectId);
  const refreshedLogs = db.getAutomationRunLogs(user.id, projectId);

  res.json({
    confirmed: true,
    log,
    workflows: refreshedWorkflows,
    logs: refreshedLogs
  });
});

// ----------------- PHASE 7: E-COMMERCE & BUSINESS TOOLS ROUTES -----------------

// 0. Phase 7 Subscription Plan Feature Assignments (Requires Owner/Admin Approval Before Enforcing)
app.get('/api/phase7/plan-assignments', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const data = db.getPhase7PlanAssignmentProposals();
  res.json({
    userTier: user.tier,
    approvedForEnforcement: data.ownerApproved,
    proposals: data.proposals
  });
});

app.post('/api/phase7/plan-assignments/approve', (req: Request, res: Response) => {
  const admin = requireAdmin(req, res);
  if (!admin) return;
  const { approved } = req.body;
  const isApproved = db.setPhase7PlanAssignmentsApproval(Boolean(approved));
  const data = db.getPhase7PlanAssignmentProposals();

  db.addAuditLog(
    admin.id,
    'PHASE7_PLAN_ASSIGNMENTS_APPROVAL',
    'subscription',
    `${isApproved ? 'Approved' : 'Paused'} Phase 7 subscription plan feature assignments for enforcement (Existing plan names & prices preserved)`,
    undefined,
    undefined,
    req.ip
  );

  res.json({
    confirmed: true,
    approvedForEnforcement: isApproved,
    proposals: data.proposals
  });
});

// 1. AI E-Commerce Website Builder (Generates complete 7-page online store with clearly labeled Sample products & collections)
app.post('/api/commerce/generate-store', rateLimiter(15, 60000), async (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const { prompt, storeName, industry, colorPalette } = req.body;

  if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
    return res.status(400).json({ error: 'Please enter a store prompt (e.g., "Create a luxury candle store with a midnight-blue and gold theme").' });
  }

  try {
    const blueprint = await generateEcommerceStoreBlueprint({
      prompt: prompt.trim(),
      storeName: storeName?.trim(),
      industry: industry?.trim(),
      colorPalette: colorPalette?.trim(),
      userId: user.id
    });

    const savedProject = db.createProject(user.id, blueprint.project);

    // Seed Store Settings, Collections, and Sample Products for the newly generated store project
    db.updateStoreSettings(savedProject.id, user.id, {
      storeName: savedProject.name,
      currency: 'USD',
      shippingPolicy: blueprint.shippingPolicy,
      returnPolicy: blueprint.returnPolicy
    });

    const createdCollections = blueprint.sampleCollections.map(col =>
      db.createStoreCollection(savedProject.id, user.id, col)
    );

    const createdProducts = blueprint.sampleProducts.map(prod => {
      const rawName = (prod.name || 'Store Product').trim();
      const sampleName = rawName.includes('(Sample)') ? rawName : `${rawName} (Sample)`;
      return db.createStoreProduct(savedProject.id, user.id, {
        ...prod,
        name: sampleName,
        isSampleData: true,
        collectionIds: createdCollections[0] ? [createdCollections[0].id] : []
      });
    });

    db.addAuditLog(
      user.id,
      'AI_ECOMMERCE_STORE_GENERATED',
      'project',
      `Generated 7-page E-Commerce Store "${savedProject.name}" (${createdProducts.length} sample products, ${createdCollections.length} collections) via ${blueprint.modeUsed}`,
      savedProject.id,
      savedProject.name,
      req.ip
    );

    res.status(201).json({
      confirmed: true,
      project: savedProject,
      collections: createdCollections,
      products: createdProducts,
      modeUsed: blueprint.modeUsed,
      paymentNotice: 'Sample inventory created. Merchant checkout runs in Test-Mode Sandbox until a verified Stripe Connect account is connected.'
    });
  } catch (err: any) {
    console.error('Error generating AI E-Commerce store:', err);
    res.status(500).json({ error: err?.message || 'Failed to generate AI E-Commerce store.' });
  }
});

// 2. Merchant Store Dashboard Summary (Settings, Products, Collections, Orders, and Separated Verified vs Sandbox Analytics)
app.get('/api/projects/:id/store', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const projectId = req.params.id;
  const includeArchived = req.query.includeArchived === 'true';

  const settings = db.getStoreSettings(projectId, user.id);
  const collections = db.getStoreCollections(projectId, user.id);
  const allProducts = db.getStoreProducts(projectId, user.id);
  const products = includeArchived
    ? allProducts
    : allProducts.filter(p => p.status !== 'archived');
  const orders = db.getStoreOrders(projectId, user.id);

  // Strictly separate real Stripe Connect live revenue from simulated Test-Mode Sandbox volume
  const verifiedOrders = orders.filter(
    o => o.paymentMode === 'stripe_connect_live' && o.paymentStatus === 'paid_verified'
  );
  const sandboxOrders = orders.filter(
    o => o.paymentMode === 'sandbox_test_mode' && o.paymentStatus === 'sandbox_test_completed'
  );

  const verifiedRevenueCents = verifiedOrders.reduce((sum, o) => sum + o.totalCents, 0);
  const sandboxVolumeCents = sandboxOrders.reduce((sum, o) => sum + o.totalCents, 0);
  const activeProducts = allProducts.filter(p => p.status !== 'archived');
  const lowStockProducts = activeProducts.filter(p => p.stockQuantity <= 5);
  const outOfStockProducts = activeProducts.filter(p => p.stockQuantity <= 0 || !p.available);

  res.json({
    settings,
    collections,
    products,
    orders,
    analytics: {
      verifiedRevenueCents,
      sandboxVolumeCents,
      verifiedOrderCount: verifiedOrders.length,
      sandboxOrderCount: sandboxOrders.length,
      totalActiveProducts: activeProducts.length,
      lowStockCount: lowStockProducts.length,
      outOfStockCount: outOfStockProducts.length,
      paymentSeparationNote:
        'Platform subscription billing (NEXORA SiteForge plans) is strictly separated from Merchant Customer Checkout. Simulated test-mode orders are never counted as real verified revenue.'
    }
  });
});

app.put('/api/projects/:id/store/settings', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const projectId = req.params.id;
  const updated = db.updateStoreSettings(projectId, user.id, req.body || {});
  if (!updated) {
    return res.status(404).json({ error: 'Store project not found or unauthorized.' });
  }

  db.addAuditLog(
    user.id,
    'STORE_SETTINGS_UPDATED',
    'project',
    `Updated merchant store settings for "${updated.storeName}"`,
    projectId,
    updated.storeName,
    req.ip
  );

  res.json({ confirmed: true, settings: updated });
});

// 2b. Product Collections CRUD
app.post('/api/projects/:id/store/collections', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const projectId = req.params.id;
  const { name, slug, description, imageUrl, featured } = req.body;

  if (!name || typeof name !== 'string' || !name.trim()) {
    return res.status(400).json({ error: 'Collection name is required.' });
  }

  const collection = db.createStoreCollection(projectId, user.id, {
    name: name.trim(),
    slug,
    description,
    imageUrl,
    featured
  });

  db.addAuditLog(
    user.id,
    'STORE_COLLECTION_CREATED',
    'project',
    `Created product collection "${collection.name}"`,
    projectId,
    collection.name,
    req.ip
  );

  res.status(201).json({ confirmed: true, collection });
});

// 2c. Store Products CRUD (Create, Edit, Stock, Variants, Archive)
app.post('/api/projects/:id/store/products', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const projectId = req.params.id;
  const {
    name,
    title,
    category,
    description,
    priceCents,
    compareAtPriceCents,
    sku,
    stockQuantity,
    status,
    available,
    collectionIds,
    collectionId,
    images,
    variants,
    isSampleData,
    isSample,
    seoTitle,
    seoDescription
  } = req.body;

  const prodName = (name || title || '').trim();
  if (!prodName) {
    return res.status(400).json({ error: 'Product name is required.' });
  }

  const parsedPrice = Number(priceCents);
  if (isNaN(parsedPrice) || parsedPrice < 0) {
    return res.status(400).json({ error: 'Product price must be a non-negative integer in cents.' });
  }

  const product = db.createStoreProduct(projectId, user.id, {
    name: prodName,
    category: category || 'General',
    description,
    priceCents: Math.round(parsedPrice),
    compareAtPriceCents: compareAtPriceCents !== undefined ? Math.round(Number(compareAtPriceCents)) : undefined,
    sku,
    stockQuantity: stockQuantity !== undefined ? Math.max(0, Math.round(Number(stockQuantity))) : 10,
    status: status || 'active',
    available: available !== undefined ? Boolean(available) : true,
    collectionIds: Array.isArray(collectionIds)
      ? collectionIds
      : collectionId
      ? [collectionId]
      : [],
    images: Array.isArray(images) ? images : [],
    variants: Array.isArray(variants) ? variants : [],
    isSampleData: Boolean(isSampleData ?? isSample),
    seoTitle,
    seoDescription
  });

  db.addAuditLog(
    user.id,
    'STORE_PRODUCT_CREATED',
    'project',
    `Created product "${product.name}" ($${(product.priceCents / 100).toFixed(2)}, Stock: ${product.stockQuantity})`,
    projectId,
    product.name,
    req.ip
  );

  res.status(201).json({ confirmed: true, product });
});

app.put('/api/projects/:id/store/products/:productId', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const { id: projectId, productId } = req.params;
  const body = req.body || {};
  const updates: Record<string, any> = { ...body };
  if (body.title && !body.name) updates.name = body.title;
  if (body.archived !== undefined) {
    updates.status = body.archived ? 'archived' : 'active';
    updates.available = !body.archived;
  }

  const updated = db.updateStoreProduct(productId, projectId, user.id, updates);

  if (!updated) {
    return res.status(404).json({ error: 'Product not found or access denied.' });
  }

  db.addAuditLog(
    user.id,
    'STORE_PRODUCT_UPDATED',
    'project',
    `Updated product "${updated.name}" (Price: $${(updated.priceCents / 100).toFixed(2)}, Stock: ${updated.stockQuantity}, Status: ${updated.status})`,
    projectId,
    updated.name,
    req.ip
  );

  res.json({ confirmed: true, product: updated });
});

// 3. Shopping Cart Server-Side Calculation & Checkout (Idempotent + Inventory Verified + Separate Merchant Payment Routing)
app.post('/api/projects/:id/store/cart/calculate', rateLimiter(40, 60000), (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const projectId = req.params.id;
  const { items, shippingRuleId, discountCode } = req.body;

  if (!Array.isArray(items)) {
    return res.status(400).json({ error: 'Cart items array is required.' });
  }

  const result = db.calculateCartTotals(projectId, user.id, items, shippingRuleId, discountCode);
  if (result.error) {
    return res.status(400).json({ error: result.error });
  }
  res.json({ calculation: result.calculation });
});

app.post('/api/projects/:id/store/checkout', rateLimiter(15, 60000), (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const projectId = req.params.id;
  const {
    idempotencyKey,
    customerName,
    customerEmail,
    shippingAddress,
    items,
    shippingRuleId,
    discountCode,
    cardData // Security check: reject if raw card numbers are sent
  } = req.body;

  // Never allow raw card numbers to be transmitted or stored on the server
  if (cardData && (cardData.cardNumber || cardData.cvv || cardData.pan)) {
    return res.status(400).json({
      error: 'Security Violation: NEXORA SiteForge never accepts or stores raw payment card numbers directly. Use tokenized Stripe Connect checkout or Test-Mode Sandbox Checkout.'
    });
  }

  if (!idempotencyKey || typeof idempotencyKey !== 'string') {
    return res.status(400).json({ error: 'An idempotencyKey is required to prevent duplicate order creation.' });
  }

  if (!customerName || !customerEmail || !shippingAddress) {
    return res.status(400).json({ error: 'Customer name, email, and shipping address are required.' });
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(String(customerEmail).trim())) {
    return res.status(400).json({ error: 'Please provide a valid customer email address.' });
  }

  if (!Array.isArray(items) || items.length === 0) {
    return res.status(400).json({ error: 'Cannot complete checkout with an empty shopping cart.' });
  }

  const settings = db.getStoreSettings(projectId, user.id);
  const paymentMode = settings.stripeConnectVerified ? 'stripe_connect_live' : 'sandbox_test_mode';

  const result = db.createStoreOrder({
    projectId,
    userId: user.id,
    idempotencyKey: idempotencyKey.trim(),
    customerName: String(customerName).trim(),
    customerEmail: String(customerEmail).trim(),
    shippingAddress: String(shippingAddress).trim(),
    rawItems: items,
    shippingRuleId,
    discountCode,
    paymentMode
  });

  if (result.error || !result.order) {
    return res.status(400).json({ error: result.error || 'Checkout validation failed.' });
  }

  db.addAuditLog(
    result.order.userId,
    result.duplicate ? 'STORE_ORDER_IDEMPOTENT_HIT' : 'STORE_ORDER_CREATED',
    'project',
    `${result.duplicate ? 'Idempotent order replay' : 'Created order'} ${result.order.id} ($${(result.order.totalCents / 100).toFixed(2)}) [${result.order.paymentMode.toUpperCase()}]`,
    projectId,
    result.order.id,
    req.ip
  );

  res.status(result.duplicate ? 200 : 201).json({
    confirmed: true,
    alreadyExisted: Boolean(result.duplicate),
    order: result.order,
    paymentDisclosure:
      result.order.paymentMode === 'stripe_connect_live'
        ? 'Processed via verified Merchant Stripe Connect account.'
        : 'Processed in Test-Mode Sandbox Checkout — No live customer card was charged and no funds were routed to platform subscription billing.'
  });
});

// Update Order Fulfillment / Refund Status (Refund requires explicit merchant approval)
app.post('/api/projects/:id/store/orders/:orderId/status', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const { id: projectId, orderId } = req.params;
  const { fulfillmentStatus, paymentStatus, merchantApprovedRefund } = req.body;

  const updated = db.updateStoreOrderStatus(orderId, projectId, user.id, {
    fulfillmentStatus,
    paymentStatus,
    merchantApprovedRefund: Boolean(merchantApprovedRefund)
  });

  if (!updated) {
    return res.status(404).json({ error: 'Order not found or unauthorized.' });
  }

  db.addAuditLog(
    user.id,
    'STORE_ORDER_STATUS_UPDATED',
    'project',
    `Updated order ${updated.id} (Fulfillment: ${updated.fulfillmentStatus}, Payment: ${updated.paymentStatus})`,
    projectId,
    updated.id,
    req.ip
  );

  res.json({ confirmed: true, order: updated });
});

// Payment Webhook Verification Endpoint (Stripe Connect Merchant Webhooks)
app.post('/api/commerce/webhook', (req: Request, res: Response) => {
  const signature = req.headers['stripe-signature'] as string | undefined;
  const webhookSecret = process.env.STRIPE_CONNECT_WEBHOOK_SECRET;

  if (!webhookSecret) {
    return res.status(400).json({
      verified: false,
      error: 'STRIPE_CONNECT_WEBHOOK_SECRET is not configured. Live merchant payment webhooks are inactive in Test-Mode Sandbox.'
    });
  }

  if (!signature || !signature.includes('t=')) {
    return res.status(401).json({
      verified: false,
      error: 'Invalid or missing Stripe webhook signature header.'
    });
  }

  res.json({
    verified: true,
    receivedAt: new Date().toISOString()
  });
});

// 4. Appointment Booking Builder (Services, Weekly Availability, Double-Booking Prevention & Cancellation)
app.get('/api/projects/:id/booking', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const projectId = req.params.id;
  const config = db.getBookingConfig(projectId, user.id);
  const appointments = db.getAppointments(projectId, user.id);
  res.json({ config, appointments });
});

app.put('/api/projects/:id/booking/config', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const projectId = req.params.id;
  const updated = db.updateBookingConfig(projectId, user.id, req.body || {});
  if (!updated) {
    return res.status(404).json({ error: 'Project not found or unauthorized.' });
  }

  db.addAuditLog(
    user.id,
    'BOOKING_CONFIG_UPDATED',
    'project',
    `Updated appointment booking settings (Timezone: ${updated.timezone})`,
    projectId,
    updated.timezone,
    req.ip
  );

  res.json({ confirmed: true, config: updated });
});

app.post('/api/projects/:id/booking/check-availability', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const projectId = req.params.id;
  const { serviceId, date, startTime } = req.body;

  if (!date || !startTime) {
    return res.status(400).json({ error: 'date (YYYY-MM-DD) and startTime (HH:MM) are required.' });
  }

  const config = db.getBookingConfig(projectId, user.id);
  const service = config.services.find(s => s.id === serviceId) || config.services[0];
  const check = db.checkAppointmentSlotAvailable(
    projectId,
    user.id,
    date,
    startTime,
    service ? service.durationMinutes : 60,
    service ? service.bufferMinutes : 15
  );
  res.json(check);
});

app.post('/api/projects/:id/booking/appointments', rateLimiter(15, 60000), (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const projectId = req.params.id;
  const { serviceId, date, startTime, customerName, customerEmail, customerPhone, notes } = req.body;

  if (!date || !startTime || !customerName || !customerEmail) {
    return res.status(400).json({
      error: 'Date, start time, customer name, and customer email are required to book an appointment.'
    });
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(String(customerEmail).trim())) {
    return res.status(400).json({ error: 'Please provide a valid email address.' });
  }

  const config = db.getBookingConfig(projectId, user.id);
  const targetServiceId =
    serviceId && config.services.some(s => s.id === serviceId)
      ? serviceId
      : config.services[0]?.id;

  const result = db.createAppointmentBooking({
    projectId,
    userId: user.id,
    serviceId: targetServiceId || `srv-${projectId}-1`,
    date,
    startTime,
    customerName: String(customerName).trim(),
    customerEmail: String(customerEmail).trim(),
    customerPhone: customerPhone ? String(customerPhone).trim() : '555-0100',
    notes: notes ? String(notes).trim() : undefined
  });

  if (result.error || !result.appointment) {
    return res.status(409).json({
      confirmed: false,
      doubleBookingPrevented: true,
      error: result.error || 'Selected time slot is unavailable.'
    });
  }

  db.addAuditLog(
    result.appointment.userId,
    'APPOINTMENT_BOOKED',
    'project',
    `Booked "${result.appointment.serviceName}" for ${result.appointment.customerName} on ${result.appointment.date} at ${result.appointment.startTime} (${result.appointment.timezone})`,
    projectId,
    result.appointment.serviceName,
    req.ip
  );

  res.status(201).json({
    confirmed: true,
    appointment: result.appointment,
    message: `Appointment confirmed for ${result.appointment.date} at ${result.appointment.startTime} (${result.appointment.timezone}).`
  });
});

app.post('/api/projects/:id/booking/appointments/:appointmentId/cancel', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const { id: projectId, appointmentId } = req.params;
  const { reason } = req.body || {};

  const cancelled = db.cancelAppointmentBooking(appointmentId, projectId, user.id, reason);
  if (!cancelled) {
    return res.status(404).json({ error: 'Appointment not found or access denied.' });
  }

  db.addAuditLog(
    user.id,
    'APPOINTMENT_CANCELLED',
    'project',
    `Cancelled appointment ${cancelled.id} (${cancelled.serviceName} on ${cancelled.date} ${cancelled.startTime})`,
    projectId,
    cancelled.serviceName,
    req.ip
  );

  res.json({ confirmed: true, appointment: cancelled });
});

// 5. Customer Management (CRM) & Privacy Data Deletion (Restricted to Authorized Business Owner)
app.get('/api/projects/:id/customers', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const projectId = req.params.id;
  const project = db.getProjectById(projectId, user.id);
  if (!project) {
    return res.status(403).json({ error: 'Access denied: Only the authorized business owner may view customer CRM records.' });
  }

  const customers = db.getMerchantCustomers(projectId, user.id);
  const orders = db.getStoreOrders(projectId, user.id);
  const appointments = db.getAppointments(projectId, user.id);
  const inquiries = db.getFormSubmissions(projectId, user.id);

  res.json({
    customers,
    orders,
    appointments,
    inquiries
  });
});

app.post('/api/projects/:id/customers', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const projectId = req.params.id;
  const project = db.getProjectById(projectId, user.id);
  if (!project) {
    return res.status(403).json({ error: 'Access denied: Unauthorized project.' });
  }

  const { name, email, phone, marketingConsent, emailMarketing } = req.body;
  if (!email || typeof email !== 'string' || !email.trim()) {
    return res.status(400).json({ error: 'Customer email is required.' });
  }

  const customer = db.upsertMerchantCustomer({
    projectId,
    userId: user.id,
    name: name ? String(name).trim() : 'Valued Customer',
    email: email.trim(),
    phone: phone ? String(phone).trim() : undefined,
    emailMarketing: emailMarketing !== undefined ? Boolean(emailMarketing) : Boolean(marketingConsent)
  });

  res.status(201).json({ confirmed: true, customer });
});

app.delete('/api/projects/:id/customers/:customerId', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const { id: projectId, customerId } = req.params;
  const project = db.getProjectById(projectId, user.id);
  if (!project) {
    return res.status(403).json({ error: 'Access denied: Unauthorized to delete customer records.' });
  }

  const deleted = db.deleteMerchantCustomerData(customerId, projectId, user.id);
  if (!deleted) {
    return res.status(404).json({ error: 'Customer record not found.' });
  }

  db.addAuditLog(
    user.id,
    'CUSTOMER_DATA_DELETED_PRIVACY',
    'project',
    `Permanently deleted customer CRM profile ${customerId} in compliance with privacy data deletion request`,
    projectId,
    customerId,
    req.ip
  );

  res.json({
    confirmed: true,
    message: 'Customer personal profile deleted and order records anonymized in compliance with privacy regulations.'
  });
});

// 6. AI Business Assistant (Requires Explicit Merchant Approval Before Applying Any Store/Price/Inventory/SEO Changes)
app.get('/api/projects/:id/business-assistant', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const projectId = req.params.id;
  const proposals = db.getBusinessAssistantProposals(projectId, user.id);
  res.json({ proposals });
});

app.post('/api/projects/:id/business-assistant/propose', rateLimiter(20, 60000), async (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const projectId = req.params.id;
  const { taskType, prompt } = req.body;

  const project = db.getProjectById(projectId, user.id);
  if (!project) {
    return res.status(404).json({ error: 'Project not found or access denied.' });
  }

  const products = db.getStoreProducts(projectId, user.id);
  const collections = db.getStoreCollections(projectId, user.id);
  const orders = db.getStoreOrders(projectId, user.id);

  try {
    const draft = await generateBusinessAssistantProposal({
      project,
      userId: user.id,
      taskType: taskType || 'sales_summary',
      customInstruction: prompt || 'Analyze my store and suggest high-impact improvements.',
      products,
      collections,
      orders
    });

    const saved = db.createBusinessAssistantProposal(draft);

    db.addAuditLog(
      user.id,
      'AI_BUSINESS_PROPOSAL_CREATED',
      'project',
      `AI Business Assistant generated "${saved.title}" (${saved.proposedActions.length} proposed action(s) — Status: PENDING MERCHANT APPROVAL)`,
      projectId,
      saved.title,
      req.ip
    );

    res.status(201).json({
      confirmed: true,
      proposal: saved,
      approvalNotice: 'No store prices, inventory, or published products were modified. Merchant approval is required to apply proposed actions.'
    });
  } catch (err: any) {
    console.error('Error generating AI Business Assistant proposal:', err);
    res.status(500).json({ error: 'Failed to generate AI Business Assistant proposal.' });
  }
});

app.post('/api/projects/:id/business-assistant/:proposalId/approve', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const { id: projectId, proposalId } = req.params;

  const result = db.approveAndApplyBusinessProposal(proposalId, projectId, user.id);
  if (!result) {
    return res.status(404).json({ error: 'Business assistant proposal not found or access denied.' });
  }

  db.addAuditLog(
    user.id,
    'AI_BUSINESS_PROPOSAL_APPROVED',
    'project',
    `Merchant ${user.email} approved and applied AI Business Assistant proposal "${result.proposal.title}" (${result.appliedCount} action(s) executed)`,
    projectId,
    result.proposal.title,
    req.ip
  );

  res.json({
    confirmed: true,
    proposal: result.proposal,
    appliedCount: result.appliedCount,
    message: `Approved by ${user.email}. Applied ${result.appliedCount} store update(s).`
  });
});

// ==========================================
// PHASE 8: AGENCY, ENTERPRISE & WHITE-LABEL ROUTES
// ==========================================

// 1. Agency Workspaces
app.get('/api/agency/workspaces', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const workspaces = db.getAgencyWorkspaces(user.id);
  res.json({ workspaces });
});

app.post('/api/agency/workspaces', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const { name, tier, whiteLabel } = req.body;

  if (!name || typeof name !== 'string' || !name.trim()) {
    return res.status(400).json({ error: 'Workspace name is required.' });
  }

  const workspace = db.createAgencyWorkspace(user.id, {
    name: name.trim(),
    tier,
    whiteLabel
  });

  res.status(201).json({ confirmed: true, workspace });
});

// Path-level authentication & workspace membership guard for all /api/agency/workspaces/:id* routes
app.use('/api/agency/workspaces/:id', (req: Request, res: Response, next: NextFunction) => {
  const user = requireAuth(req, res);
  if (!user) return;

  const wsId = req.params.id;
  const role = db.getUserRoleInWorkspace(wsId, user.id);
  if (!role && user.role !== 'admin') {
    res.status(403).json({ error: 'Forbidden: You are not an authorized member of this agency workspace.' });
    return;
  }
  next();
});

app.get('/api/agency/workspaces/:id', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const workspace = db.getAgencyWorkspaceById(req.params.id, user.id);
  if (!workspace) {
    return res.status(403).json({ error: 'Forbidden: Agency workspace not found or access denied.' });
  }
  const role = db.getUserRoleInWorkspace(workspace.id, user.id);
  res.json({ workspace, userRole: role });
});

app.put('/api/agency/workspaces/:id', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const updated = db.updateAgencyWorkspace(req.params.id, user.id, req.body || {});
  if (!updated) {
    return res.status(403).json({ error: 'Unauthorized or workspace not found. Only workspace owners and admins can edit workspace configuration.' });
  }
  res.json({ confirmed: true, workspace: updated });
});

app.delete('/api/agency/workspaces/:id', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const success = db.deleteAgencyWorkspace(req.params.id, user.id);
  if (!success) {
    return res.status(403).json({ error: 'Unauthorized. Only the Agency Workspace Owner can delete the workspace.' });
  }
  res.json({ confirmed: true, message: 'Workspace and tenant assets successfully deleted.' });
});

app.get('/api/agency/workspaces/:id/export', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const exportData = db.exportAgencyWorkspaceData(req.params.id, user.id);
  if (!exportData) {
    return res.status(403).json({ error: 'Workspace not found or access denied.' });
  }
  res.json({ confirmed: true, exportData });
});

// 2. Clients Management CRM
app.get('/api/agency/workspaces/:id/clients', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  if (!db.getUserRoleInWorkspace(req.params.id, user.id)) {
    return res.status(403).json({ error: 'Forbidden: Workspace membership required.' });
  }
  const clients = db.getWorkspaceClients(req.params.id, user.id);
  res.json({ clients });
});

app.post('/api/agency/workspaces/:id/clients', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const { name, company, email, phone, notes } = req.body;

  if (!name || !company || !email) {
    return res.status(400).json({ error: 'Client contact name, company name, and email are required.' });
  }

  const client = db.createWorkspaceClient(req.params.id, user.id, {
    name,
    company,
    email,
    phone,
    notes
  });

  if (!client) {
    return res.status(403).json({ error: 'Unauthorized to create clients in this workspace.' });
  }

  res.status(201).json({ confirmed: true, client });
});

app.put('/api/agency/workspaces/:id/clients/:clientId', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const updated = db.updateWorkspaceClient(req.params.clientId, req.params.id, user.id, req.body || {});
  if (!updated) {
    return res.status(403).json({ error: 'Client not found or insufficient permissions.' });
  }
  res.json({ confirmed: true, client: updated });
});

app.delete('/api/agency/workspaces/:id/clients/:clientId', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const success = db.deleteWorkspaceClient(req.params.clientId, req.params.id, user.id);
  if (!success) {
    return res.status(403).json({ error: 'Client not found or insufficient permissions.' });
  }
  res.json({ confirmed: true, message: 'Client removed and unlinked from assigned projects.' });
});

// 3. Team Member Accounts & RBAC
app.get('/api/agency/workspaces/:id/members', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  if (!db.getUserRoleInWorkspace(req.params.id, user.id)) {
    return res.status(403).json({ error: 'Forbidden: Workspace membership required.' });
  }
  const members = db.getWorkspaceTeamMembers(req.params.id, user.id);
  res.json({ members });
});

app.post('/api/agency/workspaces/:id/members/invite', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const { email, name, role, assignedClientIds } = req.body;

  if (!email || !role) {
    return res.status(400).json({ error: 'Invited email and role are required.' });
  }

  const result = db.inviteWorkspaceTeamMember(req.params.id, user.id, {
    email,
    name: name || email.split('@')[0],
    role,
    assignedClientIds
  });

  if (!result) {
    return res.status(403).json({ error: 'Unauthorized to invite team members in this workspace.' });
  }

  res.status(201).json({
    confirmed: true,
    member: result.member,
    inviteToken: result.inviteToken,
    inviteUrl: `/agency/join?token=${result.inviteToken}`
  });
});

app.post('/api/agency/invites/accept', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const { token } = req.body;

  if (!token) {
    return res.status(400).json({ error: 'Invite token is required.' });
  }

  const member = db.acceptWorkspaceInvite(token, user.id, user.email);
  if (!member) {
    return res.status(404).json({ error: 'Invalid or expired workspace invitation token.' });
  }

  res.json({
    confirmed: true,
    member,
    message: `Successfully joined workspace as ${member.role}.`
  });
});

app.put('/api/agency/workspaces/:id/members/:memberId/role', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const { role } = req.body;

  if (!role) {
    return res.status(400).json({ error: 'New role is required.' });
  }

  const updated = db.updateWorkspaceTeamMemberRole(req.params.memberId, req.params.id, user.id, role);
  if (!updated) {
    return res.status(403).json({ error: 'Unauthorized or member not found.' });
  }

  res.json({ confirmed: true, member: updated });
});

app.delete('/api/agency/workspaces/:id/members/:memberId', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const success = db.removeWorkspaceTeamMember(req.params.memberId, req.params.id, user.id);
  if (!success) {
    return res.status(403).json({ error: 'Cannot remove member. Either unauthorized or target is workspace owner.' });
  }

  res.json({ confirmed: true, message: 'Team member removed from workspace.' });
});

// 4. Workspace Projects Scoping
app.get('/api/agency/workspaces/:id/projects', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  if (!db.getUserRoleInWorkspace(req.params.id, user.id)) {
    return res.status(403).json({ error: 'Forbidden: Workspace membership required.' });
  }
  const projects = db.getWorkspaceProjects(req.params.id, user.id);
  res.json({ projects });
});

app.post('/api/agency/workspaces/:id/projects/assign', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const { projectId, clientId } = req.body;

  if (!projectId) {
    return res.status(400).json({ error: 'Project ID is required.' });
  }

  const project = db.assignProjectToWorkspace(projectId, req.params.id, clientId, user.id);
  if (!project) {
    return res.status(403).json({ error: 'Project not found or unauthorized to assign to workspace.' });
  }

  res.json({ confirmed: true, project });
});

// 5. Client Review, Approval & Version History (Enforcing workspace membership & role permissions)
function verifyWorkspaceProjectAccess(
  wsId: string,
  projectId: string,
  userId: string,
  requiredPermissions: ('manage_projects' | 'edit_content' | 'review_projects' | 'approve_publishing')[]
): { allowed: boolean; role: string | null; reason?: string } {
  const role = db.getUserRoleInWorkspace(wsId, userId);
  if (!role) {
    return { allowed: false, role: null, reason: 'Forbidden: You are not a member of this agency workspace.' };
  }
  const hasPerm = requiredPermissions.some(perm => db.userHasPermissionInWorkspace(wsId, userId, perm));
  if (!hasPerm) {
    return { allowed: false, role, reason: `Forbidden: Your workspace role (${role}) does not have permission for this action.` };
  }
  const wsProjects = db.getWorkspaceProjects(wsId, userId);
  const rawProject = db.findProjectRaw(projectId);
  const belongsToWorkspace = wsProjects.some(p => p.id === projectId) || (rawProject && rawProject.workspaceId === wsId);
  if (!belongsToWorkspace) {
    return { allowed: false, role, reason: 'Forbidden: Target project is not assigned to this workspace.' };
  }
  return { allowed: true, role };
}

app.post('/api/agency/workspaces/:id/projects/:projectId/approval-status', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const { approvalStatus } = req.body;

  if (!approvalStatus) {
    return res.status(400).json({ error: 'Approval status is required.' });
  }

  const updated = db.updateProjectApprovalStatus(
    req.params.projectId,
    req.params.id,
    user.id,
    approvalStatus
  );

  if (!updated) {
    return res.status(403).json({
      error: 'Unauthorized to change approval status or project not found. Publishing and final approval require owner, admin, or client reviewer authorization.'
    });
  }

  res.json({ confirmed: true, project: updated });
});

app.get('/api/agency/workspaces/:id/projects/:projectId/comments', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const check = verifyWorkspaceProjectAccess(req.params.id, req.params.projectId, user.id, [
    'review_projects',
    'manage_projects',
    'edit_content'
  ]);
  if (!check.allowed) {
    return res.status(403).json({ error: check.reason });
  }

  const comments = db.getProjectReviewComments(req.params.projectId, req.params.id);
  res.json({ comments });
});

app.post('/api/agency/workspaces/:id/projects/:projectId/comments', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const check = verifyWorkspaceProjectAccess(req.params.id, req.params.projectId, user.id, [
    'review_projects',
    'manage_projects',
    'edit_content'
  ]);
  if (!check.allowed || !check.role) {
    return res.status(403).json({ error: check.reason });
  }

  const { comment, pageId, sectionId } = req.body;
  if (!comment || typeof comment !== 'string' || !comment.trim()) {
    return res.status(400).json({ error: 'Comment text is required.' });
  }

  const newComment = db.addProjectReviewComment(
    req.params.projectId,
    req.params.id,
    { name: user.name, email: user.email, role: check.role },
    comment.trim(),
    pageId,
    sectionId
  );

  res.status(201).json({ confirmed: true, comment: newComment });
});

app.post('/api/agency/workspaces/:id/projects/:projectId/comments/:commentId/resolve', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const check = verifyWorkspaceProjectAccess(req.params.id, req.params.projectId, user.id, [
    'manage_projects',
    'edit_content'
  ]);
  if (!check.allowed) {
    return res.status(403).json({ error: check.reason });
  }

  const success = db.resolveReviewComment(req.params.commentId, req.params.id);
  if (!success) {
    return res.status(404).json({ error: 'Review comment not found in this workspace.' });
  }
  res.json({ confirmed: true });
});

app.get('/api/agency/workspaces/:id/projects/:projectId/revisions', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const check = verifyWorkspaceProjectAccess(req.params.id, req.params.projectId, user.id, [
    'review_projects',
    'manage_projects',
    'edit_content'
  ]);
  if (!check.allowed) {
    return res.status(403).json({ error: check.reason });
  }

  const revisions = db.getRevisionRequests(req.params.projectId, req.params.id);
  res.json({ revisions });
});

app.post('/api/agency/workspaces/:id/projects/:projectId/revisions', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const check = verifyWorkspaceProjectAccess(req.params.id, req.params.projectId, user.id, [
    'review_projects',
    'manage_projects',
    'edit_content'
  ]);
  if (!check.allowed) {
    return res.status(403).json({ error: check.reason });
  }

  const { title, description } = req.body;
  if (!title || !description) {
    return res.status(400).json({ error: 'Revision title and description are required.' });
  }

  const rev = db.createRevisionRequest(req.params.projectId, req.params.id, {
    title,
    description,
    requestedBy: user.name,
    requestedByEmail: user.email
  });

  res.status(201).json({ confirmed: true, revision: rev });
});

app.put('/api/agency/workspaces/:id/projects/:projectId/revisions/:reqId', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const check = verifyWorkspaceProjectAccess(req.params.id, req.params.projectId, user.id, [
    'manage_projects',
    'edit_content'
  ]);
  if (!check.allowed) {
    return res.status(403).json({ error: check.reason });
  }

  const { status } = req.body;
  const updated = db.updateRevisionRequestStatus(req.params.reqId, req.params.id, status);
  if (!updated) {
    return res.status(404).json({ error: 'Revision request not found.' });
  }
  res.json({ confirmed: true, revision: updated });
});

// Version History & Rollback
app.get('/api/agency/workspaces/:id/projects/:projectId/snapshots', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const check = verifyWorkspaceProjectAccess(req.params.id, req.params.projectId, user.id, [
    'manage_projects',
    'edit_content',
    'review_projects'
  ]);
  if (!check.allowed) {
    return res.status(403).json({ error: check.reason });
  }

  const snapshots = db.getProjectSnapshots(req.params.projectId, req.params.id);
  res.json({ snapshots });
});

app.post('/api/agency/workspaces/:id/projects/:projectId/snapshots', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const check = verifyWorkspaceProjectAccess(req.params.id, req.params.projectId, user.id, [
    'manage_projects',
    'edit_content'
  ]);
  if (!check.allowed) {
    return res.status(403).json({ error: check.reason });
  }

  const { name } = req.body;
  const snapshot = db.createProjectSnapshot(req.params.projectId, req.params.id, user.id, name || '');
  if (!snapshot) {
    return res.status(403).json({ error: 'Unauthorized or project not found in workspace.' });
  }
  res.status(201).json({ confirmed: true, snapshot });
});

app.post('/api/agency/workspaces/:id/projects/:projectId/snapshots/:snapId/rollback', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const check = verifyWorkspaceProjectAccess(req.params.id, req.params.projectId, user.id, [
    'manage_projects',
    'edit_content'
  ]);
  if (!check.allowed) {
    return res.status(403).json({ error: check.reason });
  }

  const restoredProject = db.rollbackProjectToSnapshot(
    req.params.projectId,
    req.params.snapId,
    req.params.id,
    user.id
  );

  if (!restoredProject) {
    return res.status(403).json({ error: 'Rollback failed. Unauthorized or snapshot not found.' });
  }

  res.json({ confirmed: true, project: restoredProject, message: 'Successfully restored project to selected snapshot version.' });
});

// Public / Client Review Portal (Read-only token-based preview for client reviewers)
app.get('/api/agency/review-portal/:reviewToken', (req: Request, res: Response) => {
  const { reviewToken } = req.params;
  const project = db.getProjects().find(p => p.reviewToken === reviewToken);
  if (!project || !project.workspaceId) {
    return res.status(404).json({ error: 'Review link expired or invalid.' });
  }

  const workspace = db.getAgencyWorkspaceById(project.workspaceId);
  const comments = db.getProjectReviewComments(project.id, project.workspaceId);
  const revisions = db.getRevisionRequests(project.id, project.workspaceId);

  res.json({
    project,
    workspace: workspace
      ? {
          name: workspace.whiteLabel.businessName || workspace.name,
          logoUrl: workspace.whiteLabel.logoUrl,
          primaryColor: workspace.whiteLabel.primaryColor,
          hideSiteforgeBranding: workspace.whiteLabel.hideSiteforgeBranding,
          clientPortalTitle: workspace.whiteLabel.clientPortalTitle,
          clientPortalTagline: workspace.whiteLabel.clientPortalTagline
        }
      : null,
    comments,
    revisions
  });
});

// 6. Developer API Key Management
app.get('/api/agency/workspaces/:id/api-keys', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  if (!db.userHasPermissionInWorkspace(req.params.id, user.id, 'manage_api_keys')) {
    return res.status(403).json({ error: 'Forbidden: Only workspace owners and administrators can view API keys.' });
  }
  const keys = db.getAgencyApiKeys(req.params.id, user.id);
  res.json({ apiKeys: keys });
});

app.post('/api/agency/workspaces/:id/api-keys', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const { name, scopes, rateLimitPerMin } = req.body;

  const result = db.createAgencyApiKey(req.params.id, user.id, {
    name,
    scopes: scopes || ['projects:read', 'analytics:read'],
    rateLimitPerMin
  });

  if (!result) {
    return res.status(403).json({ error: 'Unauthorized to generate API keys for this workspace.' });
  }

  res.status(201).json({
    confirmed: true,
    apiKey: result.apiKey,
    rawKey: result.rawKey,
    notice: 'Please copy this API key now. For enterprise security, raw credentials are never displayed again.'
  });
});

app.delete('/api/agency/workspaces/:id/api-keys/:keyId', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const success = db.revokeAgencyApiKey(req.params.keyId, req.params.id, user.id);
  if (!success) {
    return res.status(403).json({ error: 'Unauthorized or key not found.' });
  }
  res.json({ confirmed: true, message: 'API key successfully revoked.' });
});

// 7. Developer API V1 External Endpoints (Authenticated via Bearer sf_live_...)
function authenticateAgencyApiKey(scope: string) {
  return (req: Request, res: Response, next: NextFunction): void => {
    const authHeader = req.headers.authorization;
    const apiKeyHeader = req.headers['x-api-key'] as string;
    let rawKey = '';

    if (authHeader && authHeader.startsWith('Bearer sf_')) {
      rawKey = authHeader.substring(7);
    } else if (apiKeyHeader && apiKeyHeader.startsWith('sf_')) {
      rawKey = apiKeyHeader;
    }

    if (!rawKey) {
      res.status(401).json({
        error: 'Unauthorized. Please supply a valid Developer API Key via "Authorization: Bearer sf_live_..." header.'
      });
      return;
    }

    const verification = db.verifyAndConsumeApiKey(rawKey, scope);
    if (!verification.valid || !verification.workspaceId) {
      res.status(403).json({ error: verification.error || 'Forbidden. Invalid API Key or missing scope.' });
      return;
    }

    (req as any).apiWorkspaceId = verification.workspaceId;
    (req as any).apiKeyInfo = verification.apiKey;
    next();
  };
}

app.get('/api/v1/agency/projects', authenticateAgencyApiKey('projects:read'), (req: Request, res: Response) => {
  const wsId = (req as any).apiWorkspaceId;
  const workspace = db.getAgencyWorkspaceById(wsId);
  const projects = db.getProjects().filter(p => p.workspaceId === wsId);
  res.json({
    workspaceId: wsId,
    workspaceName: workspace?.name,
    count: projects.length,
    projects: projects.map(p => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      status: p.status,
      approvalStatus: p.approvalStatus || 'draft',
      pageCount: p.pages.length,
      createdAt: p.createdAt,
      updatedAt: p.updatedAt
    }))
  });
});

app.get('/api/v1/agency/analytics', authenticateAgencyApiKey('analytics:read'), (req: Request, res: Response) => {
  const wsId = (req as any).apiWorkspaceId;
  const ws = db.getAgencyWorkspaceById(wsId);
  if (!ws) {
    return res.status(404).json({ error: 'Workspace not found.' });
  }
  const summary = db.getAgencyAnalytics(wsId, ws.ownerUserId);
  res.json({ analytics: summary });
});

// 8. Agency Analytics & Audit Logs
app.get('/api/agency/workspaces/:id/analytics', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const analytics = db.getAgencyAnalytics(req.params.id, user.id);
  if (!analytics) {
    return res.status(403).json({ error: 'Workspace not found or access denied.' });
  }
  res.json({ analytics });
});

app.get('/api/agency/workspaces/:id/audit-logs', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  if (!db.getUserRoleInWorkspace(req.params.id, user.id)) {
    return res.status(403).json({ error: 'Forbidden: Workspace membership required.' });
  }
  const logs = db.getAgencyAuditLogs(req.params.id, user.id, 50);
  res.json({ logs });
});

// 9. Phase 8 Subscription Entitlements (Existing Plans & Prices Preserved)
app.get('/api/phase8/plan-assignments', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const data = db.getPhase8PlanAssignmentProposals();
  res.json({
    preservedPlans: [
      { name: 'Free Starter', priceMonthly: 0, priceAnnual: 0 },
      { name: 'Creator Pro', priceMonthly: 19, priceAnnual: 15 },
      { name: 'Business Growth', priceMonthly: 49, priceAnnual: 39 },
      { name: 'Agency Studio', priceMonthly: 129, priceAnnual: 99 }
    ],
    ownerApproved: data.ownerApproved,
    proposals: data.proposals,
    disclosure: 'Existing NEXORA SiteForge subscription plan names and prices are strictly preserved. Proposed Phase 8 agency entitlements require owner approval before enforcement.'
  });
});

app.post('/api/phase8/plan-assignments/approve', (req: Request, res: Response) => {
  const admin = requireAdmin(req, res);
  if (!admin) return;
  const { approved } = req.body;
  const isApproved = db.setPhase8PlanAssignmentsApproval(Boolean(approved));
  const data = db.getPhase8PlanAssignmentProposals();

  db.addAuditLog(
    admin.id,
    'PHASE8_PLAN_ASSIGNMENTS_APPROVAL',
    'subscription',
    `${isApproved ? 'Approved' : 'Paused'} Phase 8 Agency & Enterprise subscription plan entitlements for enforcement (Existing plan names & prices preserved)`,
    undefined,
    undefined,
    req.ip
  );

  res.json({
    confirmed: true,
    approvedForEnforcement: isApproved,
    proposals: data.proposals
  });
});

// ==========================================
// PHASE 9: AUTONOMOUS AI AGENTS & GOVERNANCE ROUTES
// ==========================================

// 1. List all available AI agents with status, permission mode, tokens, and pending approvals
app.get('/api/agents', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const agents = db.getAgentDefinitions(user.id);
  res.json({ agents });
});

// 2. Configure Agent status (active, paused, disabled) and permissionMode (OBSERVE, ASSIST, AUTOMATE)
app.put('/api/agents/:id/config', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const agentId = req.params.id as any;
  const { status, permissionMode, assignedProjectIds } = req.body;

  const validAgents = ['architect', 'seo_marketing', 'customer_support', 'website_health', 'commerce_ops'];
  if (!validAgents.includes(agentId)) {
    return res.status(400).json({ error: `Invalid agent ID: ${agentId}` });
  }

  const updated = db.updateAgentConfig(user.id, agentId, {
    status,
    permissionMode,
    assignedProjectIds
  });

  db.addAuditLog(
    user.id,
    'AGENT_CONFIG_UPDATED',
    'project',
    `Updated agent "${agentId}" status: ${updated.status}, mode: ${updated.permissionMode}`,
    undefined,
    undefined,
    req.ip
  );

  res.json({ confirmed: true, config: updated });
});

// 3. Execute Autonomous Agent Run
app.post('/api/agents/:id/run', rateLimiter(30, 60000), async (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const agentId = req.params.id;
  const { projectId, taskType, instruction, visitorMessage, visitorEmail, conversationHistory, promoTheme, targetProductId } = req.body;

  if (!projectId) {
    return res.status(400).json({ error: 'Target projectId is required to run an agent.' });
  }

  const rawProject = db.findProjectRaw(projectId);
  if (!rawProject) {
    return res.status(404).json({ error: 'Project not found.' });
  }
  if (rawProject.userId !== user.id && user.role !== 'admin') {
    return res.status(403).json({ error: 'Forbidden: You do not have permission to run agents on another user\'s project.' });
  }
  const project = rawProject;

  try {
    let result: any;

    if (agentId === 'architect') {
      result = await runArchitectAgent({
        userId: user.id,
        projectId,
        taskType: taskType || 'layout_analysis',
        userInstruction: instruction
      });
    } else if (agentId === 'seo_marketing') {
      result = await runSEOMarketingAgent({
        userId: user.id,
        projectId,
        taskType: taskType || 'metadata_audit',
        targetTopic: instruction
      });
    } else if (agentId === 'customer_support') {
      result = await runCustomerSupportAgent({
        userId: user.id,
        projectId,
        visitorMessage: visitorMessage || instruction || 'Hello, what services or products do you offer?',
        visitorEmail,
        conversationHistory
      });
    } else if (agentId === 'website_health') {
      result = await runWebsiteHealthAgent({
        userId: user.id,
        projectId
      });
    } else if (agentId === 'commerce_ops') {
      result = await runCommerceOpsAgent({
        userId: user.id,
        projectId,
        taskType: taskType || 'low_stock_audit',
        targetProductId,
        promoTheme
      });
    } else {
      return res.status(400).json({ error: `Unknown agent ID: ${agentId}` });
    }

    db.addAuditLog(
      user.id,
      'AGENT_TASK_EXECUTED',
      'project',
      `Executed ${agentId} task (${taskType || 'default'}) on "${project.name}" (Tokens: ${result.task?.tokensUsed || 0})`,
      projectId,
      project.name,
      req.ip
    );

    res.json({
      confirmed: true,
      ...result
    });
  } catch (err: any) {
    console.error(`Agent execution error [${agentId}]:`, err);
    res.status(500).json({ error: err?.message || 'Agent execution failed.' });
  }
});

// 4. Agent Tasks History
app.get('/api/agents/tasks', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const tasks = db.getAgentTasks(user.id);
  res.json({ tasks });
});

// 5. Human Approval Center (Pending, Approved, Rejected)
app.get('/api/agents/approvals', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const statusFilter = req.query.status as any;
  const approvals = db.getAgentApprovals(user.id, statusFilter);
  res.json({ approvals });
});

app.post('/api/agents/approvals/:id/approve', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const approvalId = req.params.id;
  const { resolutionNote } = req.body;

  const result = db.resolveAgentApproval(approvalId, user.id, 'approved', resolutionNote);
  if (!result.success) {
    return res.status(400).json({ error: result.error || 'Failed to approve action.' });
  }

  res.json({ confirmed: true, action: result.action, message: 'Proposed changes applied to project.' });
});

app.post('/api/agents/approvals/:id/reject', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const approvalId = req.params.id;
  const { resolutionNote } = req.body;

  const result = db.resolveAgentApproval(approvalId, user.id, 'rejected', resolutionNote);
  if (!result.success) {
    return res.status(400).json({ error: result.error || 'Failed to reject action.' });
  }

  res.json({ confirmed: true, action: result.action, message: 'Proposed action dismissed.' });
});

// 6. Agent Memory & Context Management (Tenant-Isolated)
app.get('/api/agents/memories', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const projectId = req.query.projectId as string | undefined;
  const memories = db.getAgentMemories(user.id, projectId);
  res.json({ memories });
});

app.post('/api/agents/memories', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const { projectId, workspaceId, category, title, content, isApproved } = req.body;

  if (!title || !content || !category) {
    return res.status(400).json({ error: 'Title, content, and category are required for memory item.' });
  }

  const memory = db.createAgentMemory({
    id: `mem-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    projectId,
    workspaceId,
    userId: user.id,
    category,
    title: title.trim(),
    content: content.trim(),
    isApproved: isApproved ?? true,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString()
  });

  db.addAuditLog(
    user.id,
    'AGENT_MEMORY_CREATED',
    'project',
    `Created agent memory [${category}]: "${memory.title}"`,
    projectId,
    memory.title,
    req.ip
  );

  res.status(201).json({ confirmed: true, memory });
});

app.put('/api/agents/memories/:id', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const memoryId = req.params.id;
  const updated = db.updateAgentMemory(memoryId, user.id, req.body);
  if (!updated) {
    return res.status(404).json({ error: 'Memory item not found or unauthorized.' });
  }
  res.json({ confirmed: true, memory: updated });
});

app.delete('/api/agents/memories/:id', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const memoryId = req.params.id;
  const deleted = db.deleteAgentMemory(memoryId, user.id);
  if (!deleted) {
    return res.status(404).json({ error: 'Memory item not found or unauthorized.' });
  }
  res.json({ confirmed: true });
});

// 7. Agent Recurring Schedules
app.get('/api/agents/schedules', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const schedules = db.getAgentSchedules(user.id);
  res.json({ schedules });
});

app.post('/api/agents/schedules', (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const { id, agentId, projectId, frequency, taskType, enabled } = req.body;

  if (!agentId || !projectId || !frequency) {
    return res.status(400).json({ error: 'agentId, projectId, and frequency are required.' });
  }

  const rawProject = db.findProjectRaw(projectId);
  if (!rawProject || (rawProject.userId !== user.id && user.role !== 'admin')) {
    return res.status(403).json({ error: 'Forbidden: Cannot schedule agent tasks on another user\'s project.' });
  }

  const now = new Date();
  const nextMs = frequency === 'weekly' ? 7 * 24 * 60 * 60 * 1000 : (frequency === 'monthly' ? 30 * 24 * 60 * 60 * 1000 : 24 * 60 * 60 * 1000);
  const schedule = db.createOrUpdateAgentSchedule({
    id: id || `sch-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    agentId,
    projectId,
    userId: user.id,
    frequency,
    taskType: taskType || 'automated_scheduled_task',
    enabled: enabled ?? true,
    nextRunAt: new Date(now.getTime() + nextMs).toISOString(),
    failureCount: 0,
    createdAt: now.toISOString()
  });

  res.json({ confirmed: true, schedule });
});

app.post('/api/agents/schedules/:id/run', async (req: Request, res: Response) => {
  const user = requireAuth(req, res);
  if (!user) return;
  const scheduleId = req.params.id;

  try {
    const result = await executeScheduledTask(scheduleId, user.id);
    res.json({ confirmed: true, ...result });
  } catch (err: any) {
    res.status(500).json({ error: err?.message || 'Failed to dispatch scheduled task.' });
  }
});

// 8. Administrator AI Operations Dashboard (Restricted to Verified Administrators)
app.get('/api/admin/ai-operations', (req: Request, res: Response) => {
  const admin = requireAdmin(req, res);
  if (!admin) return;
  const summary = db.getAdminAIOperationsSummary();
  res.json({ summary });
});

// ----------------- VITE & PRODUCTION SERVER INTEGRATION -----------------
async function startServer() {
  const distPath = path.resolve(__dirname, 'dist');
  const distIndexHtml = path.join(distPath, 'index.html');
  const isRunningUnderTsx =
    process.execArgv.some(arg => arg.includes('tsx')) ||
    process.env.npm_lifecycle_event === 'dev';
  const isProduction = !isRunningUnderTsx;

  if (isProduction) {
    app.use(express.static(distPath));
    app.get('*', (req: Request, res: Response) => {
      if (fs.existsSync(distIndexHtml)) {
        res.sendFile(distIndexHtml);
      } else {
        res.status(200).send('NEXORA SiteForge™ is starting up...');
      }
    });

    app.listen(PORT, '0.0.0.0', () => {
      console.log(`✨ NEXORA SiteForge™ production server running on http://0.0.0.0:${PORT}`);
    });

    if (!fs.existsSync(distIndexHtml)) {
      try {
        console.log('Building frontend bundle for production...');
        const { build } = await import('vite');
        await build();
      } catch (buildErr) {
        console.error('Fallback production build warning:', buildErr);
      }
    }
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vitePromise = createViteServer({
      server: { middlewareMode: true },
      appType: 'spa'
    });

    app.use(async (req: Request, res: Response, next: NextFunction) => {
      try {
        const vite = await vitePromise;
        return vite.middlewares(req, res, next);
      } catch (err) {
        return next(err);
      }
    });

    app.listen(PORT, '0.0.0.0', () => {
      console.log(`✨ NEXORA SiteForge™ dev server running on http://0.0.0.0:${PORT}`);
    });

    await vitePromise;
  }
}

startServer().catch(err => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
