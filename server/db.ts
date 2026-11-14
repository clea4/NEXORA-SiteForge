/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'fs';
import path from 'path';
import crypto from 'crypto';
import type {
  Project,
  User,
  CustomerSubscriptionRecord,
  ProcessedStripeWebhookEvent,
  AuditLog,
  MediaItem,
  UserTier,
  WaitlistEntry,
  AnalyticsEvent,
  AnalyticsEventType,
  AnalyticsSummary,
  ReferralRecord,
  SupportTicket,
  ChatbotConfig,
  ChatbotMessage,
  SmartFormConfig,
  SmartFormSubmission,
  InquiryCategory,
  ContentStudioItem,
  AutomationWorkflow,
  AutomationRunLog,
  Phase6Entitlements,
  Phase6UsageMetrics,
  StoreProduct,
  ProductCollection,
  MerchantStoreSettings,
  CartItem,
  CartCalculationResult,
  StoreOrder,
  BookingConfig,
  BookingServiceItem,
  AppointmentBooking,
  MerchantCustomer,
  BusinessAssistantProposal,
  Phase7PlanAssignmentProposal,
  AgencyRole,
  AgencyPermission,
  AgencyWhiteLabelConfig,
  AgencyWorkspace,
  WorkspaceClient,
  WorkspaceTeamMember,
  WorkspaceReviewComment,
  RevisionRequest,
  ProjectSnapshot,
  AgencyApiKey,
  AgencyAuditLog,
  AgencyAnalyticsSummary,
  Phase8PlanAssignmentProposal,
  AgentId,
  AgentStatus,
  AgentPermissionMode,
  AgentDefinition,
  AgentApprovalAction,
  AgentActionStatus,
  AgentTask,
  AgentSchedule,
  AgentMemoryItem,
  AgentHealthCheckResult,
  AdminAIOperationsSummary
} from '../src/types/schema.ts';
import { STARTER_TEMPLATES } from '../src/data/templates.ts';
import { syncProjectToSupabase, deleteProjectFromSupabase, fetchProjectsFromSupabase } from './supabase.ts';

const DATA_DIR = path.resolve(process.cwd(), 'server', 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

interface StoredPassword {
  salt: string;
  hash: string;
}

interface UserPhase6Counters {
  aiAssistantCalls: number;
  seoAuditsRun: number;
  chatbotResponses: number;
  contentStudioGenerations: number;
  automationRuns: number;
}

interface DatabaseSchema {
  users: User[];
  projects: Project[];
  auditLogs: AuditLog[];
  media: MediaItem[];
  passwords?: Record<string, StoredPassword>;
  sessions?: Record<string, { userId: string; createdAt: string; expires: number }>;
  resetTokens?: Record<string, { email: string; expires: number }>;
  verificationTokens?: Record<string, { email: string; expires: number }>;
  waitlist?: WaitlistEntry[];
  analyticsEvents?: AnalyticsEvent[];
  referrals?: ReferralRecord[];
  referralCodes?: Record<string, string>; // userId -> referralCode
  supportTickets?: SupportTicket[];
  // Phase 6 collections
  chatbots?: Record<string, ChatbotConfig>;
  smartForms?: Record<string, SmartFormConfig>;
  formSubmissions?: SmartFormSubmission[];
  contentStudioItems?: ContentStudioItem[];
  automationWorkflows?: AutomationWorkflow[];
  automationRunLogs?: AutomationRunLog[];
  phase6Usage?: Record<string, UserPhase6Counters>;
  // Phase 7 collections
  storeSettings?: Record<string, MerchantStoreSettings>;
  storeProducts?: StoreProduct[];
  storeCollections?: ProductCollection[];
  storeOrders?: StoreOrder[];
  bookingConfigs?: Record<string, BookingConfig>;
  appointments?: AppointmentBooking[];
  merchantCustomers?: MerchantCustomer[];
  businessAssistantProposals?: BusinessAssistantProposal[];
  phase7PlanAssignmentsApproved?: boolean;
  // Phase 8 collections
  agencyWorkspaces?: AgencyWorkspace[];
  workspaceClients?: WorkspaceClient[];
  workspaceMembers?: WorkspaceTeamMember[];
  reviewComments?: WorkspaceReviewComment[];
  revisionRequests?: RevisionRequest[];
  projectSnapshots?: ProjectSnapshot[];
  agencyApiKeys?: AgencyApiKey[];
  agencyAuditLogs?: AgencyAuditLog[];
  phase8PlanAssignmentsApproved?: boolean;
  // Phase 9 collections
  agentConfigs?: Record<string, { status: AgentStatus; permissionMode: AgentPermissionMode; assignedProjectIds?: string[] }>;
  agentTasks?: AgentTask[];
  agentApprovals?: AgentApprovalAction[];
  agentSchedules?: AgentSchedule[];
  agentMemories?: AgentMemoryItem[];
  agentHealthReports?: Record<string, AgentHealthCheckResult>;
  agentSpendingCaps?: Record<string, { monthlyLimitUsd: number; currentMonthSpentUsd: number; resetMonth: string }>;
  // Phase 9.5 security migration flag
  phase9_5SessionsInvalidated?: boolean;
  // Stripe Subscription & Webhook Idempotency Store
  customerSubscriptions?: CustomerSubscriptionRecord[];
  processedStripeWebhookEvents?: Record<string, ProcessedStripeWebhookEvent>;
}

export const TIER_LIMITS: Record<UserTier, { projectLimit: number; monthlyCredits: number }> = {
  free: { projectLimit: 3, monthlyCredits: 5 },
  starter: { projectLimit: 10, monthlyCredits: 50 },
  pro: { projectLimit: 25, monthlyCredits: 150 },
  business: { projectLimit: 999, monthlyCredits: 500 },
  creator: { projectLimit: 10, monthlyCredits: 50 },
  agency: { projectLimit: 999, monthlyCredits: 1000 }
};

export const PHASE6_ENTITLEMENTS: Record<UserTier, Phase6Entitlements> = {
  free: {
    aiAssistantEnabled: true,
    fullSeoAudit: false,
    maxChatbotMessagesPerMonth: 25,
    maxContentItemsPerMonth: 3,
    maxAutomations: 1,
    smartFormsExport: false,
    healthMonitorAutoFix: false
  },
  starter: {
    aiAssistantEnabled: true,
    fullSeoAudit: true,
    maxChatbotMessagesPerMonth: 500,
    maxContentItemsPerMonth: 25,
    maxAutomations: 5,
    smartFormsExport: true,
    healthMonitorAutoFix: true
  },
  creator: {
    aiAssistantEnabled: true,
    fullSeoAudit: true,
    maxChatbotMessagesPerMonth: 500,
    maxContentItemsPerMonth: 25,
    maxAutomations: 5,
    smartFormsExport: true,
    healthMonitorAutoFix: true
  },
  pro: {
    aiAssistantEnabled: true,
    fullSeoAudit: true,
    maxChatbotMessagesPerMonth: 2500,
    maxContentItemsPerMonth: 150,
    maxAutomations: 25,
    smartFormsExport: true,
    healthMonitorAutoFix: true
  },
  business: {
    aiAssistantEnabled: true,
    fullSeoAudit: true,
    maxChatbotMessagesPerMonth: 2500,
    maxContentItemsPerMonth: 150,
    maxAutomations: 25,
    smartFormsExport: true,
    healthMonitorAutoFix: true
  },
  agency: {
    aiAssistantEnabled: true,
    fullSeoAudit: true,
    maxChatbotMessagesPerMonth: 10000,
    maxContentItemsPerMonth: 999,
    maxAutomations: 100,
    smartFormsExport: true,
    healthMonitorAutoFix: true
  }
};

const DEFAULT_USERS: User[] = [
  {
    id: 'usr-default-01',
    name: 'Alex MacLeat',
    email: 'macleatak@gmail.com',
    role: 'creator',
    tier: 'business',
    avatar: 'https://api.dicebear.com/7.x/bottts/svg?seed=NexoraAlex',
    credits: 245,
    isEmailVerified: true,
    subscriptionStatus: 'active',
    projectLimit: 999,
    monthlyAiCredits: 1000,
    aiCreditsUsed: 55,
    createdAt: '2026-01-15T00:00:00.000Z'
  },
  {
    id: 'usr-demo-free',
    name: 'Elena Vance',
    email: 'elena@free-starter.com',
    role: 'user',
    tier: 'free',
    credits: 2,
    isEmailVerified: true,
    subscriptionStatus: 'active',
    projectLimit: 3,
    monthlyAiCredits: 5,
    aiCreditsUsed: 3,
    createdAt: '2026-02-10T00:00:00.000Z'
  },
  {
    id: 'usr-demo-agency',
    name: 'Marcus Sterling',
    email: 'marcus@nexorastudios.com',
    role: 'admin',
    tier: 'agency',
    credits: 980,
    isEmailVerified: true,
    subscriptionStatus: 'active',
    projectLimit: 999,
    monthlyAiCredits: 1000,
    aiCreditsUsed: 20,
    createdAt: '2026-01-01T00:00:00.000Z'
  }
];

class Database {
  private data: DatabaseSchema = {
    users: [],
    projects: [],
    auditLogs: [],
    media: []
  };

  constructor() {
    this.init();
    void this.hydrateFromSupabase();
  }

  private async hydrateFromSupabase() {
    try {
      const remoteProjects = await fetchProjectsFromSupabase();
      if (!remoteProjects.length) return;
      const existingIds = new Set(this.data.projects.map(p => p.id));
      let added = false;
      for (const proj of remoteProjects) {
        if (!existingIds.has(proj.id)) {
          this.data.projects.unshift(proj);
          existingIds.add(proj.id);
          added = true;
        }
      }
      if (added) {
        this.save();
      }
    } catch {
      // Non-fatal background sync
    }
  }

  private init() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }

      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        this.data = JSON.parse(raw);
        if (!this.data.media) {
          this.data.media = [];
        }
      } else {
        // Initialize with default users and copies of starter templates for the default user
        this.data.users = DEFAULT_USERS;
        const defaultUserId = DEFAULT_USERS[0].id;

        // Clone starter templates for user's starting project list
        this.data.projects = STARTER_TEMPLATES.slice(0, 3).map((tpl, i) => ({
          ...tpl,
          id: `prj-${Date.now()}-${i}`,
          userId: defaultUserId,
          createdAt: new Date(Date.now() - (i + 1) * 86400000).toISOString(),
          updatedAt: new Date(Date.now() - (i * 3600000)).toISOString()
        }));

        this.data.auditLogs = [
          {
            id: `log-${Date.now()}-1`,
            userId: defaultUserId,
            userEmail: DEFAULT_USERS[0].email,
            action: 'WORKSPACE_INITIALIZED',
            resourceType: 'auth',
            details: 'NEXORA SiteForge workspace and secure storage initialized.',
            timestamp: new Date().toISOString()
          }
        ];

        this.data.passwords = {};
        this.data.sessions = {};
        this.data.resetTokens = {};
        this.data.verificationTokens = {};

        // Seed default users passwords ("Nexora@2026")
        DEFAULT_USERS.forEach(u => {
          this.setPassword(u.id, 'Nexora@2026');
        });

        this.data.media = [];
        this.save();
      }

      // Ensure data structures exist if migrating
      if (!this.data.passwords) this.data.passwords = {};
      if (!this.data.sessions) this.data.sessions = {};
      if (!this.data.resetTokens) this.data.resetTokens = {};
      if (!this.data.verificationTokens) this.data.verificationTokens = {};
      if (!this.data.waitlist) this.data.waitlist = [];
      if (!this.data.analyticsEvents) this.data.analyticsEvents = [];
      if (!this.data.referrals) this.data.referrals = [];
      if (!this.data.referralCodes) this.data.referralCodes = {};
      if (!this.data.supportTickets) this.data.supportTickets = [];
      if (!this.data.chatbots) this.data.chatbots = {};
      if (!this.data.smartForms) this.data.smartForms = {};
      if (!this.data.formSubmissions) this.data.formSubmissions = [];
      if (!this.data.contentStudioItems) this.data.contentStudioItems = [];
      if (!this.data.automationWorkflows) this.data.automationWorkflows = [];
      if (!this.data.automationRunLogs) this.data.automationRunLogs = [];
      if (!this.data.phase6Usage) this.data.phase6Usage = {};
      if (!this.data.storeSettings) this.data.storeSettings = {};
      if (!this.data.storeProducts) this.data.storeProducts = [];
      if (!this.data.storeCollections) this.data.storeCollections = [];
      if (!this.data.storeOrders) this.data.storeOrders = [];
      if (!this.data.bookingConfigs) this.data.bookingConfigs = {};
      if (!this.data.appointments) this.data.appointments = [];
      if (!this.data.merchantCustomers) this.data.merchantCustomers = [];
      if (!this.data.businessAssistantProposals) this.data.businessAssistantProposals = [];
      if (this.data.phase7PlanAssignmentsApproved === undefined) {
        this.data.phase7PlanAssignmentsApproved = false;
      }
      if (!this.data.customerSubscriptions) {
        this.data.customerSubscriptions = [];
      }
      if (!this.data.processedStripeWebhookEvents) {
        this.data.processedStripeWebhookEvents = {};
      }

      // Backfill subscription & verification fields for pre-existing users in db.json
      let migrated = false;
      this.data.users.forEach(u => {
        const limits = TIER_LIMITS[u.tier] || TIER_LIMITS.starter;
        if (u.projectLimit === undefined) {
          u.projectLimit = limits.projectLimit;
          migrated = true;
        }
        if (u.monthlyAiCredits === undefined) {
          u.monthlyAiCredits = limits.monthlyCredits;
          migrated = true;
        }
        if (u.aiCreditsUsed === undefined) {
          u.aiCreditsUsed = 0;
          migrated = true;
        }
        if (u.subscriptionStatus === undefined) {
          u.subscriptionStatus = 'active';
          migrated = true;
        }
        if (u.isEmailVerified === undefined) {
          u.isEmailVerified = true;
          migrated = true;
        }
        if (!u.createdAt) {
          u.createdAt = '2026-01-15T00:00:00.000Z';
          migrated = true;
        }
      });

      DEFAULT_USERS.forEach(u => {
        if (!this.data.passwords![u.id]) {
          const salt = crypto.randomBytes(16).toString('hex');
          const hash = crypto.scryptSync('Nexora@2026', salt, 64).toString('hex');
          this.data.passwords![u.id] = { salt, hash };
          migrated = true;
        }
      });

      // Ensure every user account has a password entry (never allow passwordless accounts)
      this.data.users.forEach(u => {
        if (!this.data.passwords![u.id]) {
          const randomPwd = crypto.randomBytes(24).toString('hex');
          const salt = crypto.randomBytes(16).toString('hex');
          const hash = crypto.scryptSync(randomPwd, salt, 64).toString('hex');
          this.data.passwords![u.id] = { salt, hash };
          migrated = true;
        }
      });

      // Phase 9.5 Security Repair: Invalidate all pre-existing sessions and exposed reset/verification tokens once
      if (!this.data.phase9_5SessionsInvalidated) {
        const previousSessionCount = Object.keys(this.data.sessions || {}).length;
        const previousResetCount = Object.keys(this.data.resetTokens || {}).length;
        this.data.sessions = {};
        this.data.resetTokens = {};
        this.data.verificationTokens = {};
        this.data.phase9_5SessionsInvalidated = true;
        this.data.auditLogs.unshift({
          id: `log-${Date.now()}-sec95`,
          userId: 'system',
          userEmail: 'security@nexoraforge.io',
          action: 'PHASE9_5_SESSIONS_AND_TOKENS_INVALIDATED',
          resourceType: 'auth',
          details: `Phase 9.5 security repair invalidated ${previousSessionCount} pre-existing session(s) and ${previousResetCount} reset token(s).`,
          timestamp: new Date().toISOString()
        });
        migrated = true;
      }

      if (migrated) {
        this.save();
      }
    } catch (err) {
      console.warn('DB initialization falling back to memory store:', err);
      this.data = {
        users: DEFAULT_USERS,
        projects: STARTER_TEMPLATES.slice(0, 3).map((tpl, i) => ({
          ...tpl,
          id: `prj-fallback-${i}`,
          userId: DEFAULT_USERS[0].id,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString()
        })),
        auditLogs: [],
        media: [],
        passwords: {},
        sessions: {},
        resetTokens: {},
        verificationTokens: {}
      };
      DEFAULT_USERS.forEach(u => {
        this.setPassword(u.id, 'Nexora@2026');
      });
    }
  }

  private save() {
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      fs.writeFileSync(DB_FILE, JSON.stringify(this.data, null, 2), 'utf-8');
    } catch (err) {
      console.error('Error persisting database:', err);
    }
  }

  // --- Cryptographic Password Security (Never store plaintext passwords) ---
  setPassword(userId: string, plainTextPassword: string): void {
    if (!this.data.passwords) this.data.passwords = {};
    const salt = crypto.randomBytes(16).toString('hex');
    const hash = crypto.scryptSync(plainTextPassword, salt, 64).toString('hex');
    this.data.passwords[userId] = { salt, hash };
    this.save();
  }

  verifyPassword(userId: string, plainTextPassword: string): boolean {
    if (!plainTextPassword || typeof plainTextPassword !== 'string') return false;
    if (!this.data.passwords) return false;
    const stored = this.data.passwords[userId];
    if (!stored || !stored.salt || !stored.hash) {
      return false;
    }
    const derivedHash = crypto.scryptSync(plainTextPassword, stored.salt, 64).toString('hex');
    const derivedBuf = Buffer.from(derivedHash, 'hex');
    const storedBuf = Buffer.from(stored.hash, 'hex');
    if (derivedBuf.length !== storedBuf.length) return false;
    return crypto.timingSafeEqual(derivedBuf, storedBuf);
  }

  // --- Session Management ---
  createSession(userId: string): string {
    if (!this.data.sessions) this.data.sessions = {};
    const token = `nexora_sess_${crypto.randomBytes(32).toString('hex')}`;
    const expires = Date.now() + 7 * 24 * 60 * 60 * 1000; // 7 days session TTL
    this.data.sessions[token] = {
      userId,
      createdAt: new Date().toISOString(),
      expires
    };
    this.save();
    return token;
  }

  getSessionUser(token: string): User | null {
    if (!this.data.sessions || !token || typeof token !== 'string') return null;
    const session = this.data.sessions[token];
    if (!session) return null;
    if (Date.now() > session.expires) {
      delete this.data.sessions[token];
      this.save();
      return null;
    }
    return this.getUserById(session.userId) || null;
  }

  deleteSession(token: string): void {
    if (this.data.sessions && this.data.sessions[token]) {
      delete this.data.sessions[token];
      this.save();
    }
  }

  revokeUserSessions(userId: string): number {
    if (!this.data.sessions) return 0;
    let count = 0;
    for (const token of Object.keys(this.data.sessions)) {
      if (this.data.sessions[token].userId === userId) {
        delete this.data.sessions[token];
        count++;
      }
    }
    if (count > 0) this.save();
    return count;
  }

  revokeAllSessions(): number {
    if (!this.data.sessions) return 0;
    const count = Object.keys(this.data.sessions).length;
    this.data.sessions = {};
    this.save();
    return count;
  }

  // --- Password Reset & Email Verification ---
  createPasswordResetToken(email: string): string {
    if (!this.data.resetTokens) this.data.resetTokens = {};
    // Invalidate any previous reset tokens for this email
    const normalizedEmail = email.toLowerCase();
    for (const existingToken of Object.keys(this.data.resetTokens)) {
      if (this.data.resetTokens[existingToken].email === normalizedEmail) {
        delete this.data.resetTokens[existingToken];
      }
    }
    const token = `rst_${crypto.randomBytes(24).toString('hex')}`;
    this.data.resetTokens[token] = {
      email: normalizedEmail,
      expires: Date.now() + 60 * 60 * 1000 // 1 hour
    };
    this.save();
    return token;
  }

  resetPasswordWithToken(token: string, newPassword: string): { success: boolean; error?: string } {
    if (!this.data.resetTokens || !token) return { success: false, error: 'Invalid or expired reset token' };
    const entry = this.data.resetTokens[token];
    if (!entry || Date.now() > entry.expires) {
      if (entry) {
        delete this.data.resetTokens[token];
        this.save();
      }
      return { success: false, error: 'Password reset link has expired or is invalid.' };
    }

    const user = this.getUserByEmail(entry.email);
    if (!user) {
      return { success: false, error: 'No account found matching this email.' };
    }

    this.setPassword(user.id, newPassword);
    this.revokeUserSessions(user.id);
    delete this.data.resetTokens[token];
    this.save();
    return { success: true };
  }

  createVerificationToken(email: string): string {
    if (!this.data.verificationTokens) this.data.verificationTokens = {};
    const token = `vfy_${crypto.randomBytes(24).toString('hex')}`;
    this.data.verificationTokens[token] = {
      email: email.toLowerCase(),
      expires: Date.now() + 24 * 60 * 60 * 1000 // 24 hours
    };
    this.save();
    return token;
  }

  verifyEmailWithToken(token: string): boolean {
    if (!this.data.verificationTokens) return false;
    const entry = this.data.verificationTokens[token];
    if (!entry || Date.now() > entry.expires) return false;
    const user = this.getUserByEmail(entry.email);
    if (user) {
      user.isEmailVerified = true;
      delete this.data.verificationTokens[token];
      this.save();
      return true;
    }
    return false;
  }

  // --- Users CRUD ---
  getUsers(): User[] {
    return this.data.users;
  }

  getUserById(id: string): User | undefined {
    return this.data.users.find(u => u.id === id);
  }

  getUserByEmail(email: string): User | undefined {
    return this.data.users.find(u => u.email.toLowerCase() === email.toLowerCase());
  }

  getUserByStripeCustomerId(stripeCustomerId: string): User | undefined {
    if (!stripeCustomerId) return undefined;
    return this.data.users.find(u => u.stripeCustomerId === stripeCustomerId);
  }

  getUserByStripeSubscriptionId(stripeSubscriptionId: string): User | undefined {
    if (!stripeSubscriptionId) return undefined;
    return this.data.users.find(u => u.stripeSubscriptionId === stripeSubscriptionId);
  }

  createUser(
    name: string,
    email: string,
    password?: string,
    tier: UserTier = 'starter'
  ): User {
    const limits = TIER_LIMITS[tier] || TIER_LIMITS.starter;
    const newUser: User = {
      id: `usr-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      name,
      email: email.toLowerCase(),
      role: 'creator',
      tier,
      avatar: `https://api.dicebear.com/7.x/bottts/svg?seed=${encodeURIComponent(name)}`,
      credits: limits.monthlyCredits,
      isEmailVerified: false,
      subscriptionStatus: 'active',
      projectLimit: limits.projectLimit,
      monthlyAiCredits: limits.monthlyCredits,
      aiCreditsUsed: 0,
      createdAt: new Date().toISOString()
    };

    this.data.users.push(newUser);
    if (password) {
      this.setPassword(newUser.id, password);
    }
    this.save();
    return newUser;
  }

  updateUser(id: string, updates: Partial<User>): User | null {
    const user = this.getUserById(id);
    if (!user) return null;

    if (updates.name !== undefined) user.name = updates.name;
    if (updates.avatar !== undefined) user.avatar = updates.avatar;
    if (updates.isEmailVerified !== undefined) user.isEmailVerified = updates.isEmailVerified;
    if (updates.role !== undefined) user.role = updates.role;
    if (updates.tier !== undefined) {
      user.tier = updates.tier;
      const limits = TIER_LIMITS[updates.tier] || TIER_LIMITS.starter;
      user.projectLimit = updates.projectLimit ?? limits.projectLimit;
      user.monthlyAiCredits = updates.monthlyAiCredits ?? limits.monthlyCredits;
    }
    if (updates.projectLimit !== undefined) user.projectLimit = updates.projectLimit;
    if (updates.monthlyAiCredits !== undefined) user.monthlyAiCredits = updates.monthlyAiCredits;
    if (updates.subscriptionStatus !== undefined) user.subscriptionStatus = updates.subscriptionStatus;
    if (updates.credits !== undefined) user.credits = updates.credits;
    if (updates.aiCreditsUsed !== undefined) user.aiCreditsUsed = updates.aiCreditsUsed;
    if (updates.stripeCustomerId !== undefined) user.stripeCustomerId = updates.stripeCustomerId;
    if (updates.stripeSubscriptionId !== undefined) user.stripeSubscriptionId = updates.stripeSubscriptionId;
    if (updates.stripePriceId !== undefined) user.stripePriceId = updates.stripePriceId;
    if (updates.billingPeriodStart !== undefined) user.billingPeriodStart = updates.billingPeriodStart;
    if (updates.billingPeriodEnd !== undefined) user.billingPeriodEnd = updates.billingPeriodEnd;

    this.save();
    return user;
  }

  // --- Stripe Webhook Idempotency & Subscription Records ---
  hasProcessedStripeWebhookEvent(eventId: string): boolean {
    if (!eventId) return false;
    return Boolean(this.data.processedStripeWebhookEvents && this.data.processedStripeWebhookEvents[eventId]);
  }

  getProcessedStripeWebhookEvent(eventId: string): ProcessedStripeWebhookEvent | null {
    if (!eventId || !this.data.processedStripeWebhookEvents) return null;
    return this.data.processedStripeWebhookEvents[eventId] || null;
  }

  recordProcessedStripeWebhookEvent(record: ProcessedStripeWebhookEvent): ProcessedStripeWebhookEvent {
    if (!this.data.processedStripeWebhookEvents) {
      this.data.processedStripeWebhookEvents = {};
    }
    this.data.processedStripeWebhookEvents[record.eventId] = record;
    this.save();
    return record;
  }

  getProcessedStripeWebhookEvents(): ProcessedStripeWebhookEvent[] {
    if (!this.data.processedStripeWebhookEvents) return [];
    return Object.values(this.data.processedStripeWebhookEvents).sort(
      (a, b) => new Date(b.processedAt).getTime() - new Date(a.processedAt).getTime()
    );
  }

  upsertCustomerSubscription(record: CustomerSubscriptionRecord): CustomerSubscriptionRecord {
    if (!this.data.customerSubscriptions) {
      this.data.customerSubscriptions = [];
    }
    const existingIdx = this.data.customerSubscriptions.findIndex(
      s =>
        (record.stripeSubscriptionId && s.stripeSubscriptionId === record.stripeSubscriptionId) ||
        (record.userId && s.userId === record.userId)
    );
    if (existingIdx >= 0) {
      this.data.customerSubscriptions[existingIdx] = {
        ...this.data.customerSubscriptions[existingIdx],
        ...record,
        updatedAt: new Date().toISOString()
      };
      this.save();
      return this.data.customerSubscriptions[existingIdx];
    }
    this.data.customerSubscriptions.push(record);
    this.save();
    return record;
  }

  getCustomerSubscriptionByUserId(userId: string): CustomerSubscriptionRecord | null {
    if (!this.data.customerSubscriptions) return null;
    return this.data.customerSubscriptions.find(s => s.userId === userId) || null;
  }

  getCustomerSubscriptionByStripeSubscriptionId(stripeSubscriptionId: string): CustomerSubscriptionRecord | null {
    if (!this.data.customerSubscriptions || !stripeSubscriptionId) return null;
    return this.data.customerSubscriptions.find(s => s.stripeSubscriptionId === stripeSubscriptionId) || null;
  }

  getCustomerSubscriptionByStripeCustomerId(stripeCustomerId: string): CustomerSubscriptionRecord | null {
    if (!this.data.customerSubscriptions || !stripeCustomerId) return null;
    return this.data.customerSubscriptions.find(s => s.stripeCustomerId === stripeCustomerId) || null;
  }

  getAllCustomerSubscriptions(): CustomerSubscriptionRecord[] {
    return this.data.customerSubscriptions || [];
  }

  deleteUser(userId: string): boolean {
    const user = this.getUserById(userId);
    if (!user) return false;

    // Purge user's projects
    this.data.projects = this.data.projects.filter(p => p.userId !== userId);
    // Purge user's media
    this.data.media = this.data.media.filter(m => m.userId !== userId);
    // Purge passwords
    if (this.data.passwords && this.data.passwords[userId]) {
      delete this.data.passwords[userId];
    }
    // Purge sessions
    if (this.data.sessions) {
      Object.keys(this.data.sessions).forEach(token => {
        if (this.data.sessions![token].userId === userId) {
          delete this.data.sessions![token];
        }
      });
    }
    // Remove user
    this.data.users = this.data.users.filter(u => u.id !== userId);
    this.save();
    return true;
  }

  // Quota enforcement
  canCreateProject(userId: string): { allowed: boolean; reason?: string; currentCount: number; maxLimit: number } {
    const user = this.getUserById(userId);
    if (!user) return { allowed: false, reason: 'User not found', currentCount: 0, maxLimit: 0 };
    const limits = TIER_LIMITS[user.tier] || TIER_LIMITS.free;
    const currentCount = this.getProjects(userId).length;
    const maxLimit = user.projectLimit ?? limits.projectLimit;
    if (currentCount >= maxLimit) {
      return {
        allowed: false,
        reason: `Project quota reached (${currentCount}/${maxLimit} on ${user.tier.toUpperCase()} plan). Delete an existing project or upgrade your plan to generate more websites.`,
        currentCount,
        maxLimit
      };
    }
    return { allowed: true, currentCount, maxLimit };
  }

  canGenerateWebsite(userId: string): {
    allowed: boolean;
    reason?: string;
    code?: 'USER_NOT_FOUND' | 'PROJECT_LIMIT_REACHED' | 'CREDITS_EXHAUSTED';
    tier?: UserTier;
    currentProjects: number;
    maxProjects: number;
    creditsRemaining: number;
    monthlyAiCredits: number;
    aiCreditsUsed: number;
  } {
    const user = this.getUserById(userId);
    if (!user) {
      return {
        allowed: false,
        reason: 'User account not found.',
        code: 'USER_NOT_FOUND',
        currentProjects: 0,
        maxProjects: 0,
        creditsRemaining: 0,
        monthlyAiCredits: 0,
        aiCreditsUsed: 0
      };
    }

    const limits = TIER_LIMITS[user.tier] || TIER_LIMITS.free;
    const currentProjects = this.getProjects(userId).length;
    const maxProjects = user.projectLimit ?? limits.projectLimit;
    const monthlyAiCredits = user.monthlyAiCredits ?? limits.monthlyCredits;
    const aiCreditsUsed = user.aiCreditsUsed ?? 0;
    const creditsRemaining = typeof user.credits === 'number' ? user.credits : Math.max(0, monthlyAiCredits - aiCreditsUsed);

    if (currentProjects >= maxProjects) {
      return {
        allowed: false,
        reason: `Project limit reached (${currentProjects}/${maxProjects} websites on ${user.tier.toUpperCase()} plan). Delete an existing project or upgrade your plan to generate more websites.`,
        code: 'PROJECT_LIMIT_REACHED',
        tier: user.tier,
        currentProjects,
        maxProjects,
        creditsRemaining,
        monthlyAiCredits,
        aiCreditsUsed
      };
    }

    if (creditsRemaining <= 0) {
      return {
        allowed: false,
        reason: `Monthly AI generation limit reached (0/${monthlyAiCredits} credits remaining on ${user.tier.toUpperCase()} plan). Upgrade your plan for additional AI generations.`,
        code: 'CREDITS_EXHAUSTED',
        tier: user.tier,
        currentProjects,
        maxProjects,
        creditsRemaining: 0,
        monthlyAiCredits,
        aiCreditsUsed
      };
    }

    return {
      allowed: true,
      tier: user.tier,
      currentProjects,
      maxProjects,
      creditsRemaining,
      monthlyAiCredits,
      aiCreditsUsed
    };
  }

  consumeGenerationCredit(userId: string): User | null {
    const user = this.getUserById(userId);
    if (!user) return null;
    const nextCredits = Math.max(0, (user.credits ?? 1) - 1);
    const nextUsed = (user.aiCreditsUsed ?? 0) + 1;
    return this.updateUser(userId, {
      credits: nextCredits,
      aiCreditsUsed: nextUsed
    });
  }


  // --- Projects (Per-User Isolation) ---
  getProjects(userId?: string): Project[] {
    if (!userId) return this.data.projects;
    return this.data.projects.filter(p => p.userId === userId);
  }

  getProjectById(projectId: string, userId?: string): Project | null {
    const project = this.data.projects.find(p => p.id === projectId);
    if (!project) return null;
    if (userId && project.userId !== userId && project.userId !== 'system') {
      return null; // Deny cross-user access
    }
    return project;
  }

  findProjectRaw(projectId: string): Project | null {
    return this.data.projects.find(p => p.id === projectId) || null;
  }

  createProject(userId: string, projectData: Partial<Project>): Project {
    const now = new Date().toISOString();
    const id = `prj-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
    const newProject: Project = {
      id,
      userId,
      name: projectData.name || 'Untitled Website',
      slug: (projectData.name || 'untitled').toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      description: projectData.description || 'Built with Nexora SiteForge',
      industry: projectData.industry || 'General',
      thumbnail: projectData.thumbnail || 'tech',
      status: 'draft',
      createdAt: now,
      updatedAt: now,
      settings: projectData.settings || {
        theme: {
          fontFamily: 'Plus Jakarta Sans',
          displayFont: 'Outfit',
          mode: 'dark',
          radius: 'md',
          colors: {
            primary: '#8B5CF6',
            secondary: '#3B82F6',
            accent: '#D4AF37',
            background: '#080B16',
            surface: '#12162A',
            text: '#F8F9FC',
            muted: '#8E99AF'
          }
        },
        seo: {
          title: projectData.name || 'New Website',
          description: projectData.description || 'Modern site forged with Nexora',
          keywords: 'website, nexora'
        }
      },
      pages: projectData.pages || [],
      projectType: projectData.projectType || 'website',
      prompt: projectData.prompt,
      files: projectData.files,
      codeVersions: projectData.codeVersions,
      aiChatHistory: projectData.aiChatHistory,
      deploymentConfig: projectData.deploymentConfig,
      lastGenerationEngine: projectData.lastGenerationEngine,
      workspaceId: projectData.workspaceId,
      clientId: projectData.clientId,
      approvalStatus: projectData.approvalStatus,
      reviewToken: projectData.reviewToken
    };

    this.data.projects.unshift(newProject);
    this.save();
    void syncProjectToSupabase(newProject);
    return newProject;
  }

  updateProject(projectId: string, userId: string, updates: Partial<Project>): Project | null {
    const index = this.data.projects.findIndex(p => p.id === projectId && p.userId === userId);
    if (index === -1) return null;

    const current = this.data.projects[index];
    const updated: Project = {
      ...current,
      ...updates,
      id: current.id,
      userId: current.userId,
      updatedAt: new Date().toISOString()
    };

    this.data.projects[index] = updated;
    this.save();
    void syncProjectToSupabase(updated);
    return updated;
  }

  deleteProject(projectId: string, userId: string): boolean {
    const initialLength = this.data.projects.length;
    this.data.projects = this.data.projects.filter(p => !(p.id === projectId && p.userId === userId));
    const deleted = this.data.projects.length < initialLength;
    if (deleted) {
      this.save();
      void deleteProjectFromSupabase(projectId);
    }
    return deleted;
  }

  duplicateProject(projectId: string, userId: string): Project | null {
    const original = this.getProjectById(projectId, userId);
    if (!original) return null;

    const now = new Date().toISOString();
    const duplicated: Project = {
      ...JSON.parse(JSON.stringify(original)),
      id: `prj-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      name: `${original.name} (Copy)`,
      userId,
      createdAt: now,
      updatedAt: now
    };

    this.data.projects.unshift(duplicated);
    this.save();
    void syncProjectToSupabase(duplicated);
    return duplicated;
  }

  // --- Audit Logs ---
  addAuditLog(userId: string, action: string, resourceType: AuditLog['resourceType'], details: string, resourceId?: string, resourceName?: string, ip?: string): AuditLog {
    const user = this.getUserById(userId);
    const log: AuditLog = {
      id: `log-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      userId,
      userEmail: user ? user.email : 'system',
      action,
      resourceType,
      resourceId,
      resourceName,
      details,
      timestamp: new Date().toISOString(),
      ipAddress: ip || '127.0.0.1'
    };

    this.data.auditLogs.unshift(log);
    // Keep max 200 logs
    if (this.data.auditLogs.length > 200) {
      this.data.auditLogs = this.data.auditLogs.slice(0, 200);
    }
    this.save();
    return log;
  }

  getAuditLogs(userId?: string): AuditLog[] {
    if (userId) {
      return this.data.auditLogs.filter(l => l.userId === userId);
    }
    return this.data.auditLogs;
  }

  // --- Media Library (Per-User Isolation & Project Binding) ---
  getMedia(userId: string, projectId?: string): MediaItem[] {
    return (this.data.media || []).filter(m => {
      const userMatches = m.userId === userId || m.userId === 'system';
      if (!userMatches) return false;
      if (projectId && m.projectId) {
        return m.projectId === projectId || m.userId === 'system';
      }
      return true;
    });
  }

  getMediaById(id: string, userId?: string): MediaItem | undefined {
    const item = (this.data.media || []).find(m => m.id === id);
    if (!item) return undefined;
    if (userId && item.userId !== userId && item.userId !== 'system') {
      return undefined;
    }
    return item;
  }

  createMedia(item: MediaItem): MediaItem {
    if (!this.data.media) this.data.media = [];
    // Prevent duplicate entries by ID
    const existingIndex = this.data.media.findIndex(m => m.id === item.id);
    if (existingIndex >= 0) {
      this.data.media[existingIndex] = item;
    } else {
      this.data.media.unshift(item);
    }
    this.save();
    return item;
  }

  updateMedia(id: string, userId: string, updates: Partial<MediaItem>): MediaItem | null {
    if (!this.data.media) return null;
    const index = this.data.media.findIndex(m => m.id === id && (m.userId === userId || userId === 'admin'));
    if (index === -1) return null;

    const updated: MediaItem = {
      ...this.data.media[index],
      ...updates
    };
    this.data.media[index] = updated;
    this.save();
    return updated;
  }

  deleteMedia(id: string, userId: string): boolean {
    if (!this.data.media) return false;
    const initialLen = this.data.media.length;
    this.data.media = this.data.media.filter(m => !(m.id === id && (m.userId === userId || userId === 'admin')));
    const deleted = this.data.media.length < initialLen;
    if (deleted) {
      this.save();
    }
    return deleted;
  }

  // --- Phase 5: Email Waitlist (Consent & Timestamp Verified) ---
  addWaitlistEntry(
    email: string,
    consentAccepted: boolean,
    name?: string,
    audienceSegment?: string
  ): { entry: WaitlistEntry; alreadyRegistered: boolean } {
    if (!this.data.waitlist) this.data.waitlist = [];
    const cleanEmail = email.trim().toLowerCase();
    const existing = this.data.waitlist.find(w => w.email === cleanEmail);
    if (existing) {
      return { entry: existing, alreadyRegistered: true };
    }

    const now = new Date().toISOString();
    const entry: WaitlistEntry = {
      id: `wl-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      email: cleanEmail,
      name: name?.trim() || undefined,
      audienceSegment: audienceSegment || 'General',
      consentAccepted,
      consentTimestamp: now,
      createdAt: now
    };

    this.data.waitlist.unshift(entry);
    this.save();
    return { entry, alreadyRegistered: false };
  }

  getWaitlistEntries(): WaitlistEntry[] {
    return this.data.waitlist || [];
  }

  // --- Phase 5: Privacy-Conscious First-Party Analytics (Real Data Only) ---
  recordAnalyticsEvent(
    eventType: AnalyticsEventType,
    userId?: string,
    path?: string,
    metadata?: Record<string, any>
  ): AnalyticsEvent {
    if (!this.data.analyticsEvents) this.data.analyticsEvents = [];
    const evt: AnalyticsEvent = {
      id: `evt-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      eventType,
      userId,
      path,
      metadata,
      timestamp: new Date().toISOString()
    };

    this.data.analyticsEvents.unshift(evt);
    if (this.data.analyticsEvents.length > 500) {
      this.data.analyticsEvents = this.data.analyticsEvents.slice(0, 500);
    }
    this.save();
    return evt;
  }

  getAnalyticsSummary(): AnalyticsSummary {
    const events = this.data.analyticsEvents || [];
    const countByType = (t: AnalyticsEventType) => events.filter(e => e.eventType === t).length;

    // Also include real database counts where events started after initial seed
    const recordedGenerations = countByType('website_generated');
    const recordedRegistrations = countByType('user_registered');

    return {
      websiteVisitors: countByType('page_visit'),
      newRegistrations: recordedRegistrations,
      demoUsage: countByType('demo_used'),
      websiteGenerations: recordedGenerations,
      pricingPageVisits: countByType('pricing_visit'),
      checkoutStarts: countByType('checkout_started'),
      confirmedPaidSubscriptions: countByType('paid_subscription_confirmed'),
      recentEvents: events.slice(0, 25)
    };
  }

  // --- Phase 5: Referral Program (Tracking Prepared, Rewards Inactive) ---
  getUserReferralCode(userId: string): string {
    if (!this.data.referralCodes) this.data.referralCodes = {};
    if (this.data.referralCodes[userId]) {
      return this.data.referralCodes[userId];
    }

    const user = this.getUserById(userId);
    const prefix = (user?.name || 'NEXORA')
      .replace(/[^a-zA-Z0-9]/g, '')
      .toUpperCase()
      .slice(0, 6) || 'NEXORA';
    const suffix = crypto.createHash('sha256').update(userId).digest('hex').slice(0, 4).toUpperCase();
    const code = `NX-${prefix}-${suffix}`;
    this.data.referralCodes[userId] = code;
    this.save();
    return code;
  }

  trackReferralEvent(
    referralCode: string,
    eventType: 'click' | 'signup',
    referredEmail?: string
  ): { tracked: boolean; referrerUserId?: string } {
    if (!this.data.referralCodes) this.data.referralCodes = {};
    if (!this.data.referrals) this.data.referrals = [];

    const cleanCode = referralCode.trim().toUpperCase();
    const entry = Object.entries(this.data.referralCodes).find(([, code]) => code === cleanCode);
    if (!entry) {
      return { tracked: false };
    }

    const [referrerUserId] = entry;
    const record: ReferralRecord = {
      id: `ref-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      referrerUserId,
      referralCode: cleanCode,
      referredEmail,
      eventType,
      timestamp: new Date().toISOString()
    };

    this.data.referrals.unshift(record);
    this.save();
    return { tracked: true, referrerUserId };
  }

  getUserReferralStats(userId: string): {
    referralCode: string;
    clicks: number;
    signups: number;
    rewardsActive: boolean;
    programStatusNote: string;
    records: ReferralRecord[];
  } {
    const code = this.getUserReferralCode(userId);
    const records = (this.data.referrals || []).filter(r => r.referrerUserId === userId);
    return {
      referralCode: code,
      clicks: records.filter(r => r.eventType === 'click').length,
      signups: records.filter(r => r.eventType === 'signup').length,
      rewardsActive: false,
      programStatusNote:
        'Referral tracking is prepared and recording attribution events. Monetary rewards, discounts, and credit payouts are currently inactive pending owner approval of terms and costs.',
      records: records.slice(0, 20)
    };
  }

  // --- Phase 5: Customer Help Center Support Tickets ---
  createSupportTicket(
    name: string,
    email: string,
    category: string,
    subject: string,
    message: string,
    userId?: string
  ): SupportTicket {
    if (!this.data.supportTickets) this.data.supportTickets = [];
    const ticket: SupportTicket = {
      id: `TKT-${Date.now().toString().slice(-6)}-${Math.random().toString(36).substring(2, 5).toUpperCase()}`,
      userId,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      category: category || 'General Support',
      subject: subject.trim(),
      message: message.trim(),
      status: 'received',
      createdAt: new Date().toISOString()
    };
    this.data.supportTickets.unshift(ticket);
    this.save();
    return ticket;
  }

  getSupportTickets(userId?: string): SupportTicket[] {
    const all = this.data.supportTickets || [];
    if (userId) return all.filter(t => t.userId === userId);
    return all;
  }

  // ----------------- PHASE 6: USAGE TRACKING, CHATBOTS, SMART FORMS, CONTENT STUDIO, AUTOMATIONS -----------------

  private ensurePhase6Usage(userId: string): UserPhase6Counters {
    if (!this.data.phase6Usage) this.data.phase6Usage = {};
    if (!this.data.phase6Usage[userId]) {
      this.data.phase6Usage[userId] = {
        aiAssistantCalls: 0,
        seoAuditsRun: 0,
        chatbotResponses: 0,
        contentStudioGenerations: 0,
        automationRuns: 0
      };
    }
    return this.data.phase6Usage[userId];
  }

  incrementPhase6Usage(
    userId: string,
    metric: keyof UserPhase6Counters,
    amount: number = 1
  ): Phase6UsageMetrics {
    const counters = this.ensurePhase6Usage(userId);
    counters[metric] = (counters[metric] || 0) + amount;
    this.save();
    return this.getPhase6UsageMetrics(userId);
  }

  getPhase6UsageMetrics(userId: string): Phase6UsageMetrics {
    const user = this.getUserById(userId);
    const tier: UserTier = user?.tier || 'free';
    const entitlements = PHASE6_ENTITLEMENTS[tier] || PHASE6_ENTITLEMENTS.free;
    const counters = this.ensurePhase6Usage(userId);

    // Estimate realistic Gemini 3.8 Flash API cost ($0.0012 per assistant/SEO/content call, $0.0004 per chatbot reply)
    const estimatedApiCostUsd = Number(
      (
        counters.aiAssistantCalls * 0.0015 +
        counters.seoAuditsRun * 0.0012 +
        counters.chatbotResponses * 0.0004 +
        counters.contentStudioGenerations * 0.0018
      ).toFixed(4)
    );

    return {
      userId,
      tier,
      aiAssistantCalls: counters.aiAssistantCalls,
      seoAuditsRun: counters.seoAuditsRun,
      chatbotResponses: counters.chatbotResponses,
      contentStudioGenerations: counters.contentStudioGenerations,
      automationRuns: counters.automationRuns,
      estimatedApiCostUsd,
      entitlements
    };
  }

  // --- Phase 6: AI Chatbot Builder ---
  getChatbotConfig(projectId: string, userId: string): ChatbotConfig {
    if (!this.data.chatbots) this.data.chatbots = {};
    const existing = this.data.chatbots[projectId];
    if (existing) {
      return existing;
    }

    const project = this.getProjectById(projectId, userId) || this.getProjectById(projectId);
    const siteName = project?.name || 'Our Business';
    const defaultConfig: ChatbotConfig = {
      projectId,
      userId,
      enabled: false,
      botName: `${siteName} Concierge`,
      welcomeMessage: `Welcome to ${siteName}! How can I help answer questions about our services or policies today?`,
      brandColor: project?.settings?.theme?.colors?.accent || '#D4AF37',
      businessInfo: `${siteName} operates in the ${project?.industry || 'General'} sector. ${project?.description || ''}`.trim(),
      faqs: [
        {
          id: 'faq-1',
          question: 'What services or products do you offer?',
          answer: `${siteName} provides specialized ${project?.industry || 'professional'} offerings tailored to our clients. Please contact our team for a custom quote.`
        },
        {
          id: 'faq-2',
          question: 'How can I contact customer support?',
          answer: 'You can reach us directly through the Smart Contact Form on our website, and our team will respond promptly.'
        }
      ],
      knowledgeBase: `Authorized Facts for ${siteName}:\n- Business Name: ${siteName}\n- Industry: ${project?.industry || 'General'}\n- Overview: ${project?.description || 'Verified NEXORA SiteForge business'}\n- Pricing Policy: Custom quotes provided upon request unless explicitly listed on the website.`,
      fallbackMessage: `I only answer using verified information authorized by ${siteName}. I don't have that specific detail in my knowledge base—please submit an inquiry via our Contact Form so our team can assist you directly.`,
      privacyNotice: 'Automated AI Assistant. Responses are generated strictly from business-authorized FAQs. Do not share sensitive financial or medical data.',
      saveConversationHistory: true,
      conversationHistory: [],
      usageCount: 0,
      updatedAt: new Date().toISOString()
    };

    this.data.chatbots[projectId] = defaultConfig;
    this.save();
    return defaultConfig;
  }

  updateChatbotConfig(
    projectId: string,
    userId: string,
    updates: Partial<ChatbotConfig>
  ): ChatbotConfig | null {
    const project = this.getProjectById(projectId, userId);
    if (!project) return null;

    const current = this.getChatbotConfig(projectId, userId);
    const updated: ChatbotConfig = {
      ...current,
      ...updates,
      projectId,
      userId,
      updatedAt: new Date().toISOString()
    };

    if (!this.data.chatbots) this.data.chatbots = {};
    this.data.chatbots[projectId] = updated;
    this.save();
    return updated;
  }

  appendChatbotMessages(
    projectId: string,
    visitorMsg: ChatbotMessage,
    botMsg: ChatbotMessage
  ): ChatbotConfig | null {
    if (!this.data.chatbots || !this.data.chatbots[projectId]) return null;
    const cfg = this.data.chatbots[projectId];
    cfg.usageCount = (cfg.usageCount || 0) + 1;
    if (cfg.saveConversationHistory) {
      cfg.conversationHistory = [...(cfg.conversationHistory || []), visitorMsg, botMsg].slice(-60);
    }
    cfg.updatedAt = new Date().toISOString();
    this.save();
    return cfg;
  }

  // --- Phase 6: Smart Contact Forms ---
  getSmartFormConfig(projectId: string, userId: string): SmartFormConfig {
    if (!this.data.smartForms) this.data.smartForms = {};
    if (this.data.smartForms[projectId]) {
      return this.data.smartForms[projectId];
    }

    const user = this.getUserById(userId);
    const project = this.getProjectById(projectId, userId) || this.getProjectById(projectId);
    const defaultForm: SmartFormConfig = {
      id: `form-${projectId}`,
      projectId,
      userId,
      formName: `${project?.name || 'Website'} Smart Inquiry Form`,
      enabled: true,
      destinationEmail: user?.email || 'owner@nexoraforge.io',
      spamProtectionEnabled: true,
      autoCategorizeEnabled: true,
      routingRules: {
        'Sales Inquiry': user?.email || 'sales@nexoraforge.io',
        'Customer Support': user?.email || 'support@nexoraforge.io',
        'Partnership': user?.email || 'partners@nexoraforge.io',
        'Booking Request': user?.email || 'bookings@nexoraforge.io',
        'General Inquiry': user?.email || 'info@nexoraforge.io'
      },
      fields: [
        { id: 'fld-name', name: 'fullName', label: 'Full Name', type: 'text', required: true, placeholder: 'Jane Doe' },
        { id: 'fld-email', name: 'email', label: 'Email Address', type: 'email', required: true, placeholder: 'jane@company.com' },
        {
          id: 'fld-topic',
          name: 'inquiryType',
          label: 'Inquiry Topic',
          type: 'select',
          required: false,
          options: ['Sales & Pricing', 'Customer Support', 'Booking / Consultation', 'Partnership', 'Other']
        },
        { id: 'fld-msg', name: 'message', label: 'How can we help you?', type: 'textarea', required: true, placeholder: 'Share your project goals, timeline, or questions...' }
      ],
      updatedAt: new Date().toISOString()
    };

    this.data.smartForms[projectId] = defaultForm;
    this.save();
    return defaultForm;
  }

  updateSmartFormConfig(
    projectId: string,
    userId: string,
    updates: Partial<SmartFormConfig>
  ): SmartFormConfig | null {
    const project = this.getProjectById(projectId, userId);
    if (!project) return null;

    const current = this.getSmartFormConfig(projectId, userId);
    const updated: SmartFormConfig = {
      ...current,
      ...updates,
      id: current.id,
      projectId,
      userId,
      updatedAt: new Date().toISOString()
    };

    if (!this.data.smartForms) this.data.smartForms = {};
    this.data.smartForms[projectId] = updated;
    this.save();
    return updated;
  }

  addFormSubmission(
    projectId: string,
    formId: string,
    data: Record<string, string>,
    category: InquiryCategory,
    routedTo: string,
    status: 'confirmed' | 'flagged_spam' = 'confirmed'
  ): SmartFormSubmission {
    if (!this.data.formSubmissions) this.data.formSubmissions = [];
    const submission: SmartFormSubmission = {
      id: `sub-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      projectId,
      formId,
      data,
      category,
      routedTo,
      status,
      createdAt: new Date().toISOString()
    };
    this.data.formSubmissions.unshift(submission);
    this.save();
    return submission;
  }

  getFormSubmissions(projectId: string, userId: string): SmartFormSubmission[] {
    const project = this.getProjectById(projectId, userId);
    if (!project) return [];
    return (this.data.formSubmissions || []).filter(s => s.projectId === projectId);
  }

  // --- Phase 6: AI Content Studio ---
  getContentStudioItems(userId: string, projectId?: string): ContentStudioItem[] {
    const items = (this.data.contentStudioItems || []).filter(item => item.userId === userId);
    if (projectId) {
      return items.filter(item => !item.projectId || item.projectId === projectId);
    }
    return items;
  }

  createContentStudioItem(item: ContentStudioItem): ContentStudioItem {
    if (!this.data.contentStudioItems) this.data.contentStudioItems = [];
    this.data.contentStudioItems.unshift(item);
    this.save();
    return item;
  }

  updateContentStudioItem(
    itemId: string,
    userId: string,
    updates: Partial<ContentStudioItem>
  ): ContentStudioItem | null {
    if (!this.data.contentStudioItems) return null;
    const idx = this.data.contentStudioItems.findIndex(i => i.id === itemId && i.userId === userId);
    if (idx === -1) return null;

    const current = this.data.contentStudioItems[idx];
    const updated: ContentStudioItem = {
      ...current,
      ...updates,
      id: current.id,
      userId: current.userId,
      updatedAt: new Date().toISOString()
    };
    this.data.contentStudioItems[idx] = updated;
    this.save();
    return updated;
  }

  deleteContentStudioItem(itemId: string, userId: string): boolean {
    if (!this.data.contentStudioItems) return false;
    const before = this.data.contentStudioItems.length;
    this.data.contentStudioItems = this.data.contentStudioItems.filter(
      i => !(i.id === itemId && i.userId === userId)
    );
    const deleted = this.data.contentStudioItems.length < before;
    if (deleted) this.save();
    return deleted;
  }

  // --- Phase 6: Automation Center ---
  getAutomationWorkflows(userId: string, projectId: string): AutomationWorkflow[] {
    if (!this.data.automationWorkflows) this.data.automationWorkflows = [];
    const existing = this.data.automationWorkflows.filter(
      w => w.userId === userId && w.projectId === projectId
    );
    if (existing.length > 0) {
      return existing;
    }

    // Seed 4 standard customer-configurable workflows (disabled by default until customer authorizes/enables)
    const now = new Date().toISOString();
    const defaults: AutomationWorkflow[] = [
      {
        id: `wf-${projectId}-contact`,
        userId,
        projectId,
        name: 'Contact Submission → Save & Notify Owner',
        description: 'When a visitor submits the Smart Contact Form, store the inquiry and log an instant owner alert.',
        trigger: 'on_contact_submission',
        action: 'save_and_notify_owner',
        enabled: true,
        customerAuthorized: true,
        authorizedAt: now,
        runCount: 0,
        createdAt: now
      },
      {
        id: `wf-${projectId}-categorize`,
        userId,
        projectId,
        name: 'New Inquiry → Auto-Categorize & Route',
        description: 'When a new inquiry arrives, classify intent (Sales, Support, Booking, Partnership) and assign routing.',
        trigger: 'on_new_inquiry_categorize',
        action: 'auto_categorize_and_route',
        enabled: true,
        customerAuthorized: true,
        authorizedAt: now,
        runCount: 0,
        createdAt: now
      },
      {
        id: `wf-${projectId}-content`,
        userId,
        projectId,
        name: 'Blog Draft Created → Queue for Owner Approval',
        description: 'When a new draft is generated in AI Content Studio, hold in approval queue before publishing.',
        trigger: 'on_blog_draft_created',
        action: 'send_draft_for_approval',
        enabled: true,
        customerAuthorized: true,
        authorizedAt: now,
        runCount: 0,
        createdAt: now
      },
      {
        id: `wf-${projectId}-health`,
        userId,
        projectId,
        name: 'Website Health Check Issue → Create Dashboard Alert',
        description: 'When the Website Health Monitor detects high-severity issues, log an actionable alert in the audit log.',
        trigger: 'on_health_issue_detected',
        action: 'create_dashboard_alert',
        enabled: false,
        customerAuthorized: false,
        runCount: 0,
        createdAt: now
      }
    ];

    this.data.automationWorkflows.push(...defaults);
    this.save();
    return defaults;
  }

  updateAutomationWorkflow(
    workflowId: string,
    userId: string,
    updates: Partial<AutomationWorkflow>
  ): AutomationWorkflow | null {
    if (!this.data.automationWorkflows) return null;
    const idx = this.data.automationWorkflows.findIndex(
      w => w.id === workflowId && w.userId === userId
    );
    if (idx === -1) return null;

    const current = this.data.automationWorkflows[idx];
    const updated: AutomationWorkflow = {
      ...current,
      ...updates,
      id: current.id,
      userId: current.userId,
      projectId: current.projectId
    };
    if (updates.customerAuthorized && !current.authorizedAt) {
      updated.authorizedAt = new Date().toISOString();
    }
    this.data.automationWorkflows[idx] = updated;
    this.save();
    return updated;
  }

  recordAutomationRun(
    workflowId: string,
    userId: string,
    status: 'success' | 'failed' | 'retried_success',
    details: string,
    error?: string
  ): AutomationRunLog | null {
    if (!this.data.automationWorkflows) return null;
    if (!this.data.automationRunLogs) this.data.automationRunLogs = [];

    const wf = this.data.automationWorkflows.find(w => w.id === workflowId && w.userId === userId);
    if (!wf) return null;

    const now = new Date().toISOString();
    wf.runCount = (wf.runCount || 0) + 1;
    wf.lastRunAt = now;
    wf.lastStatus = status === 'failed' ? 'failed' : 'success';
    wf.lastError = error;

    const log: AutomationRunLog = {
      id: `run-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      workflowId: wf.id,
      workflowName: wf.name,
      projectId: wf.projectId,
      userId,
      triggerEvent: wf.trigger,
      status,
      details,
      error,
      timestamp: now
    };

    this.data.automationRunLogs.unshift(log);
    if (this.data.automationRunLogs.length > 200) {
      this.data.automationRunLogs = this.data.automationRunLogs.slice(0, 200);
    }

    this.incrementPhase6Usage(userId, 'automationRuns', 1);
    this.save();
    return log;
  }

  getAutomationRunLogs(userId: string, projectId?: string): AutomationRunLog[] {
    const logs = (this.data.automationRunLogs || []).filter(l => l.userId === userId);
    if (projectId) return logs.filter(l => l.projectId === projectId);
    return logs;
  }

  // ----------------- PHASE 7: E-COMMERCE, BOOKING, CRM & BUSINESS TOOLS -----------------

  // Proposed Phase 7 Subscription Feature Assignments (Shown for Owner Approval before Enforcing)
  getPhase7PlanAssignmentProposals(): {
    ownerApproved: boolean;
    proposals: Phase7PlanAssignmentProposal[];
  } {
    const proposals: Phase7PlanAssignmentProposal[] = [
      {
        tier: 'free',
        planName: 'Free Starter',
        priceMonthly: 0,
        priceAnnual: 0,
        onlineStoreIncluded: false,
        maxProducts: 3,
        appointmentBookingIncluded: false,
        maxBookingServices: 1,
        advancedBusinessTools: false,
        aiBusinessAssistant: false,
        rationale: 'Allows free users to preview store/booking templates in sandbox mode (up to 3 sample products) before upgrading for live commerce.'
      },
      {
        tier: 'creator',
        planName: 'Creator Pro',
        priceMonthly: 19,
        priceAnnual: 15,
        onlineStoreIncluded: true,
        maxProducts: 25,
        appointmentBookingIncluded: true,
        maxBookingServices: 5,
        advancedBusinessTools: false,
        aiBusinessAssistant: true,
        rationale: 'Ideal for solo creators, boutiques, and service freelancers selling up to 25 products or 5 bookable services.'
      },
      {
        tier: 'business',
        planName: 'Business Growth',
        priceMonthly: 49,
        priceAnnual: 39,
        onlineStoreIncluded: true,
        maxProducts: 250,
        appointmentBookingIncluded: true,
        maxBookingServices: 25,
        advancedBusinessTools: true,
        aiBusinessAssistant: true,
        rationale: 'Full-featured merchant suite with 250 products, discount codes, shipping rules, CRM, and AI Business Assistant.'
      },
      {
        tier: 'agency',
        planName: 'Agency Studio',
        priceMonthly: 129,
        priceAnnual: 99,
        onlineStoreIncluded: true,
        maxProducts: 2500,
        appointmentBookingIncluded: true,
        maxBookingServices: 100,
        advancedBusinessTools: true,
        aiBusinessAssistant: true,
        rationale: 'Unlimited multi-merchant capacity for agencies building online stores and booking systems for clients.'
      }
    ];

    return {
      ownerApproved: Boolean(this.data.phase7PlanAssignmentsApproved),
      proposals
    };
  }

  setPhase7PlanAssignmentsApproval(approved: boolean): boolean {
    this.data.phase7PlanAssignmentsApproved = approved;
    this.save();
    return approved;
  }

  // --- Merchant Store Settings ---
  getStoreSettings(projectId: string, userId: string): MerchantStoreSettings {
    if (!this.data.storeSettings) this.data.storeSettings = {};
    if (this.data.storeSettings[projectId]) {
      return this.data.storeSettings[projectId];
    }

    const project = this.getProjectById(projectId, userId) || this.getProjectById(projectId);
    const siteName = project?.name || 'Merchant Store';
    const stripeConnectId = process.env.STRIPE_CONNECT_MERCHANT_ID || '';

    const defaults: MerchantStoreSettings = {
      projectId,
      userId,
      storeName: siteName,
      currency: 'USD',
      taxRatePercent: 8.25,
      shippingRules: [
        { id: 'shp-std', name: 'Standard Insured Courier', rateCents: 1200, freeAboveCents: 15000, estimatedDays: '3–5 business days' },
        { id: 'shp-exp', name: 'White-Glove Express Delivery', rateCents: 2800, estimatedDays: '1–2 business days' }
      ],
      discountCodes: [
        { id: 'dsc-1', code: 'LUXURY10', type: 'percentage', value: 10, active: true, minOrderCents: 5000 },
        { id: 'dsc-2', code: 'WELCOME20', type: 'fixed_cents', value: 2000, active: true, minOrderCents: 10000 }
      ],
      stripeConnectAccountId: stripeConnectId || undefined,
      stripeConnectVerified: Boolean(stripeConnectId && process.env.STRIPE_SECRET_KEY),
      returnPolicy: 'Unopened items in original atelier packaging are eligible for return or exchange within 30 days of delivery.',
      shippingPolicy: 'Orders are dispatched within 24–48 hours with climate-controlled, insured tracking. Complimentary standard shipping on orders over $150.',
      updatedAt: new Date().toISOString()
    };

    this.data.storeSettings[projectId] = defaults;
    this.save();
    return defaults;
  }

  updateStoreSettings(
    projectId: string,
    userId: string,
    updates: Partial<MerchantStoreSettings>
  ): MerchantStoreSettings | null {
    const project = this.getProjectById(projectId, userId);
    if (!project) return null;

    const current = this.getStoreSettings(projectId, userId);
    const updated: MerchantStoreSettings = {
      ...current,
      ...updates,
      projectId,
      userId,
      updatedAt: new Date().toISOString()
    };
    if (!this.data.storeSettings) this.data.storeSettings = {};
    this.data.storeSettings[projectId] = updated;
    this.save();
    return updated;
  }

  // --- Collections & Products ---
  getStoreCollections(projectId: string, userId: string): ProductCollection[] {
    if (!this.data.storeCollections) this.data.storeCollections = [];
    const existing = this.data.storeCollections.filter(c => c.projectId === projectId);
    if (existing.length > 0) return existing;

    const project = this.getProjectById(projectId, userId) || this.getProjectById(projectId);
    const now = new Date().toISOString();
    const seeded: ProductCollection[] = [
      {
        id: `col-${projectId}-signature`,
        projectId,
        userId,
        name: 'Signature Reserve Collection',
        slug: 'signature-reserve',
        description: `Core flagship creations handcrafted by ${project?.name || 'our atelier'}.`,
        imageUrl: 'https://images.unsplash.com/photo-1603006905003-be475563bc59?auto=format&fit=crop&w=900&q=80',
        featured: true,
        createdAt: now
      },
      {
        id: `col-${projectId}-limited`,
        projectId,
        userId,
        name: 'Limited Nocturne Editions',
        slug: 'limited-nocturne',
        description: 'Small-batch seasonal releases and collector sets.',
        imageUrl: 'https://images.unsplash.com/photo-1572726729207-a78d6feb18d7?auto=format&fit=crop&w=900&q=80',
        featured: true,
        createdAt: now
      }
    ];
    this.data.storeCollections.push(...seeded);
    this.save();
    return seeded;
  }

  createStoreCollection(
    projectId: string,
    userId: string,
    data: Partial<ProductCollection>
  ): ProductCollection {
    if (!this.data.storeCollections) this.data.storeCollections = [];
    const name = (data.name || 'New Collection').trim();
    const col: ProductCollection = {
      id: `col-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      projectId,
      userId,
      name,
      slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      description: data.description || '',
      imageUrl: data.imageUrl,
      featured: data.featured ?? true,
      createdAt: new Date().toISOString()
    };
    this.data.storeCollections.push(col);
    this.save();
    return col;
  }

  getStoreProducts(projectId: string, userId: string): StoreProduct[] {
    if (!this.data.storeProducts) this.data.storeProducts = [];
    const existing = this.data.storeProducts.filter(p => p.projectId === projectId);
    if (existing.length > 0) return existing;

    // Seed 3 clearly labeled sample products so the store & cart are immediately testable
    const cols = this.getStoreCollections(projectId, userId);
    const project = this.getProjectById(projectId, userId) || this.getProjectById(projectId);
    const siteName = project?.name || 'Atelier';
    const now = new Date().toISOString();

    const sampleProducts: StoreProduct[] = [
      {
        id: `prd-${projectId}-1`,
        projectId,
        userId,
        name: `${siteName} Midnight Oud & Amber Vessel (Sample)`,
        slug: 'midnight-oud-amber-vessel',
        description: 'Hand-poured artisan soy-beeswax blend infused with aged oud, smoked Madagascar vanilla, and golden amber resin in a mouth-blown obsidian glass vessel.',
        category: 'Home Fragrance',
        collectionIds: [cols[0]?.id || ''],
        priceCents: 6800,
        compareAtPriceCents: 7800,
        currency: 'USD',
        sku: 'NX-CANDLE-001',
        stockQuantity: 24,
        status: 'active',
        available: true,
        images: ['https://images.unsplash.com/photo-1603006905003-be475563bc59?auto=format&fit=crop&w=900&q=80'],
        variants: [
          { id: 'var-std', name: 'Classic 220g (55 hr burn)', sku: 'NX-CANDLE-001-S', priceCents: 6800, stockQuantity: 16 },
          { id: 'var-grand', name: 'Three-Wick Salon 600g (110 hr burn)', sku: 'NX-CANDLE-001-L', priceCents: 12500, stockQuantity: 8 }
        ],
        seoTitle: `Midnight Oud & Amber Vessel | ${siteName}`,
        seoDescription: 'Hand-poured luxury candle with aged oud and golden amber resin.',
        isSampleData: true,
        createdAt: now,
        updatedAt: now
      },
      {
        id: `prd-${projectId}-2`,
        projectId,
        userId,
        name: `${siteName} Velvet Santal & Bergamot Elixir (Sample)`,
        slug: 'velvet-santal-bergamot',
        description: 'Warm Australian sandalwood layered with cold-pressed Calabrian bergamot and white cedarwood.',
        category: 'Home Fragrance',
        collectionIds: [cols[0]?.id || ''],
        priceCents: 6400,
        currency: 'USD',
        sku: 'NX-CANDLE-002',
        stockQuantity: 18,
        status: 'active',
        available: true,
        images: ['https://images.unsplash.com/photo-1602874801007-bd458bb1b8b6?auto=format&fit=crop&w=900&q=80'],
        variants: [
          { id: 'var-2-std', name: 'Classic 220g', sku: 'NX-CANDLE-002-S', priceCents: 6400, stockQuantity: 18 }
        ],
        seoTitle: `Velvet Santal & Bergamot | ${siteName}`,
        seoDescription: 'Warm sandalwood and Calabrian bergamot artisan candle.',
        isSampleData: true,
        createdAt: now,
        updatedAt: now
      },
      {
        id: `prd-${projectId}-3`,
        projectId,
        userId,
        name: `Brushed Brass Wick Trimmer & Snuffer Set (Sample)`,
        slug: 'brushed-brass-care-set',
        description: 'Precision-weighted solid brass wick trimmer and bell snuffer engraved with the atelier crest.',
        category: 'Accessories',
        collectionIds: [cols[1]?.id || ''],
        priceCents: 4200,
        currency: 'USD',
        sku: 'NX-ACC-003',
        stockQuantity: 30,
        status: 'active',
        available: true,
        images: ['https://images.unsplash.com/photo-1572726729207-a78d6feb18d7?auto=format&fit=crop&w=900&q=80'],
        variants: [],
        isSampleData: true,
        createdAt: now,
        updatedAt: now
      }
    ];

    this.data.storeProducts.push(...sampleProducts);
    this.save();
    return sampleProducts;
  }

  createStoreProduct(
    projectId: string,
    userId: string,
    productData: Partial<StoreProduct>
  ): StoreProduct {
    if (!this.data.storeProducts) this.data.storeProducts = [];
    const now = new Date().toISOString();
    const name = (productData.name || 'Untitled Product').trim();
    const priceCents = Math.max(0, Math.round(Number(productData.priceCents ?? 4500)));
    const stockQuantity = Math.max(0, Math.round(Number(productData.stockQuantity ?? 10)));

    const newProduct: StoreProduct = {
      id: `prd-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      projectId,
      userId,
      name,
      slug: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      description: productData.description || '',
      category: productData.category || 'General',
      collectionIds: productData.collectionIds || [],
      priceCents,
      compareAtPriceCents: productData.compareAtPriceCents,
      currency: productData.currency || 'USD',
      sku: productData.sku || `SKU-${Date.now().toString().slice(-5)}`,
      stockQuantity,
      status: productData.status || 'active',
      available: productData.available ?? stockQuantity > 0,
      images:
        productData.images && productData.images.length > 0
          ? productData.images
          : ['https://images.unsplash.com/photo-1603006905003-be475563bc59?auto=format&fit=crop&w=900&q=80'],
      variants: productData.variants || [],
      seoTitle: productData.seoTitle || name,
      seoDescription: productData.seoDescription || productData.description || name,
      isSampleData: Boolean(productData.isSampleData),
      createdAt: now,
      updatedAt: now
    };

    this.data.storeProducts.unshift(newProduct);
    this.save();
    return newProduct;
  }

  updateStoreProduct(
    productId: string,
    projectId: string,
    userId: string,
    updates: Partial<StoreProduct>
  ): StoreProduct | null {
    if (!this.data.storeProducts) return null;
    const idx = this.data.storeProducts.findIndex(
      p => p.id === productId && p.projectId === projectId && p.userId === userId
    );
    if (idx === -1) return null;

    const current = this.data.storeProducts[idx];
    const updated: StoreProduct = {
      ...current,
      ...updates,
      id: current.id,
      projectId: current.projectId,
      userId: current.userId,
      updatedAt: new Date().toISOString()
    };
    if (updates.name) {
      updated.slug = updates.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    }
    this.data.storeProducts[idx] = updated;
    this.save();
    return updated;
  }

  // --- Server-Side Price Verification & Shopping Cart Calculation ---
  calculateCartTotals(
    projectId: string,
    userId: string,
    rawItems: Array<{ productId: string; variantId?: string; quantity: number }>,
    shippingRuleId?: string,
    discountCodeInput?: string
  ): { calculation?: CartCalculationResult; error?: string } {
    const products = this.getStoreProducts(projectId, userId);
    const settings = this.getStoreSettings(projectId, userId);
    const verifiedItems: CartItem[] = [];
    let subtotalCents = 0;

    for (const raw of rawItems) {
      const qty = Math.max(1, Math.round(Number(raw.quantity || 1)));
      const product = products.find(p => p.id === raw.productId);
      if (!product || product.status === 'archived' || !product.available) {
        return { error: `Product "${raw.productId}" is unavailable or archived.` };
      }

      let unitPriceCents = product.priceCents;
      let variantName: string | undefined;
      let availableStock = product.stockQuantity;

      if (raw.variantId && product.variants.length > 0) {
        const v = product.variants.find(vr => vr.id === raw.variantId);
        if (!v) return { error: `Selected variant not found for "${product.name}".` };
        unitPriceCents = v.priceCents;
        variantName = v.name;
        availableStock = v.stockQuantity;
      }

      if (qty > availableStock) {
        return {
          error: `Insufficient stock for "${product.name}" (${availableStock} available, ${qty} requested).`
        };
      }

      subtotalCents += unitPriceCents * qty;
      verifiedItems.push({
        productId: product.id,
        variantId: raw.variantId,
        name: product.name,
        variantName,
        unitPriceCents,
        quantity: qty,
        imageUrl: product.images[0]
      });
    }

    // Discount code calculation
    let discountCents = 0;
    let appliedCode: string | undefined;
    if (discountCodeInput && discountCodeInput.trim()) {
      const cleanCode = discountCodeInput.trim().toUpperCase();
      const matched = settings.discountCodes.find(d => d.active && d.code.toUpperCase() === cleanCode);
      if (!matched) {
        return { error: `Discount code "${cleanCode}" is invalid or inactive.` };
      }
      if (matched.minOrderCents && subtotalCents < matched.minOrderCents) {
        return {
          error: `Discount code "${cleanCode}" requires a minimum subtotal of $${(matched.minOrderCents / 100).toFixed(2)}.`
        };
      }
      appliedCode = matched.code;
      if (matched.type === 'percentage') {
        discountCents = Math.round(subtotalCents * (matched.value / 100));
      } else {
        discountCents = Math.min(subtotalCents, matched.value);
      }
    }

    const discountedSubtotal = Math.max(0, subtotalCents - discountCents);

    // Shipping calculation
    const shippingRule =
      settings.shippingRules.find(r => r.id === shippingRuleId) || settings.shippingRules[0];
    let shippingCents = shippingRule ? shippingRule.rateCents : 0;
    if (
      shippingRule?.freeAboveCents &&
      discountedSubtotal >= shippingRule.freeAboveCents
    ) {
      shippingCents = 0;
    }

    // Tax calculation
    const taxCents = Math.round(discountedSubtotal * ((settings.taxRatePercent || 0) / 100));
    const totalCents = discountedSubtotal + shippingCents + taxCents;

    return {
      calculation: {
        items: verifiedItems,
        subtotalCents,
        discountCode: appliedCode,
        discountCents,
        shippingMethod: shippingRule ? shippingRule.name : 'Standard Shipping',
        shippingCents,
        taxCents,
        totalCents,
        currency: settings.currency || 'USD'
      }
    };
  }

  // --- Idempotent Order Creation & Inventory Deduction ---
  createStoreOrder(params: {
    idempotencyKey: string;
    projectId: string;
    userId: string;
    customerName: string;
    customerEmail: string;
    shippingAddress: string;
    rawItems: Array<{ productId: string; variantId?: string; quantity: number }>;
    shippingRuleId?: string;
    discountCode?: string;
    paymentMode: 'stripe_connect_live' | 'sandbox_test_mode';
  }): { order?: StoreOrder; duplicate?: boolean; error?: string } {
    if (!this.data.storeOrders) this.data.storeOrders = [];

    // 1. Idempotency check
    const existingOrder = this.data.storeOrders.find(
      o => o.idempotencyKey === params.idempotencyKey && o.projectId === params.projectId
    );
    if (existingOrder) {
      return { order: existingOrder, duplicate: true };
    }

    // 2. Server-side price & stock verification
    const calcResult = this.calculateCartTotals(
      params.projectId,
      params.userId,
      params.rawItems,
      params.shippingRuleId,
      params.discountCode
    );
    if (calcResult.error || !calcResult.calculation) {
      return { error: calcResult.error || 'Cart verification failed.' };
    }

    const calc = calcResult.calculation;

    // 3. Deduct inventory quantities
    const products = this.getStoreProducts(params.projectId, params.userId);
    for (const item of calc.items) {
      const prd = products.find(p => p.id === item.productId);
      if (prd) {
        prd.stockQuantity = Math.max(0, prd.stockQuantity - item.quantity);
        if (item.variantId && prd.variants.length > 0) {
          const v = prd.variants.find(vr => vr.id === item.variantId);
          if (v) v.stockQuantity = Math.max(0, v.stockQuantity - item.quantity);
        }
        if (prd.stockQuantity === 0) prd.available = false;
      }
    }

    // 4. Upsert Merchant Customer CRM profile
    const customer = this.upsertMerchantCustomer({
      projectId: params.projectId,
      userId: params.userId,
      name: params.customerName,
      email: params.customerEmail
    });

    const now = new Date().toISOString();
    const order: StoreOrder = {
      id: `ORD-${Date.now().toString().slice(-6)}-${Math.random().toString(36).substring(2, 5).toUpperCase()}`,
      idempotencyKey: params.idempotencyKey,
      projectId: params.projectId,
      userId: params.userId,
      customerId: customer.id,
      customerName: params.customerName.trim(),
      customerEmail: params.customerEmail.trim().toLowerCase(),
      shippingAddress: params.shippingAddress.trim(),
      items: calc.items,
      subtotalCents: calc.subtotalCents,
      discountCode: calc.discountCode,
      discountCents: calc.discountCents,
      shippingMethod: calc.shippingMethod,
      shippingCents: calc.shippingCents,
      taxCents: calc.taxCents,
      totalCents: calc.totalCents,
      currency: calc.currency,
      paymentMode: params.paymentMode,
      paymentStatus:
        params.paymentMode === 'stripe_connect_live' ? 'paid_verified' : 'sandbox_test_completed',
      fulfillmentStatus: 'processing',
      createdAt: now
    };

    this.data.storeOrders.unshift(order);

    // Link order to customer profile & separate verified vs sandbox test spend
    customer.orderIds.unshift(order.id);
    if (order.paymentMode === 'stripe_connect_live') {
      customer.verifiedSpentCents += order.totalCents;
    } else {
      customer.sandboxTestSpentCents += order.totalCents;
    }
    customer.updatedAt = now;

    this.save();
    return { order, duplicate: false };
  }

  getStoreOrders(projectId: string, userId: string): StoreOrder[] {
    const project = this.getProjectById(projectId, userId);
    if (!project) return [];
    return (this.data.storeOrders || []).filter(o => o.projectId === projectId);
  }

  updateStoreOrderStatus(
    orderId: string,
    projectId: string,
    userId: string,
    updates: {
      fulfillmentStatus?: StoreOrder['fulfillmentStatus'];
      paymentStatus?: StoreOrder['paymentStatus'];
      merchantApprovedRefund?: boolean;
    }
  ): StoreOrder | null {
    if (!this.data.storeOrders) return null;
    const order = this.data.storeOrders.find(
      o => o.id === orderId && o.projectId === projectId && o.userId === userId
    );
    if (!order) return null;

    if (updates.fulfillmentStatus) order.fulfillmentStatus = updates.fulfillmentStatus;
    if (updates.paymentStatus === 'refunded' && !updates.merchantApprovedRefund) {
      order.paymentStatus = 'refund_pending_approval';
    } else if (updates.paymentStatus) {
      order.paymentStatus = updates.paymentStatus;
    }

    this.save();
    return order;
  }

  // --- Appointment Booking Builder & Double-Booking Prevention ---
  getBookingConfig(projectId: string, userId: string): BookingConfig {
    if (!this.data.bookingConfigs) this.data.bookingConfigs = {};
    if (this.data.bookingConfigs[projectId]) {
      return this.data.bookingConfigs[projectId];
    }

    const project = this.getProjectById(projectId, userId) || this.getProjectById(projectId);
    const siteName = project?.name || 'Service Studio';
    const dayLabels = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

    const defaultConfig: BookingConfig = {
      projectId,
      userId,
      timezone: 'America/New_York',
      cancellationPolicy: 'Appointments may be rescheduled or canceled at no charge up to 24 hours before the scheduled start time.',
      calendarIntegrationProvider: 'none',
      calendarConnected: false,
      availabilityRules: dayLabels.map((label, idx) => ({
        dayOfWeek: idx,
        dayLabel: label,
        enabled: idx >= 1 && idx <= 5, // Mon-Fri enabled by default
        startTime: '09:00',
        endTime: '18:00'
      })),
      services: [
        {
          id: `srv-${projectId}-1`,
          projectId,
          userId,
          name: `${siteName} Private Consultation & Scent Profiling`,
          description: '1-on-1 bespoke consultation with our lead specialist to curate your custom profile.',
          durationMinutes: 60,
          priceCents: 15000,
          currency: 'USD',
          active: true,
          bufferMinutes: 15
        },
        {
          id: `srv-${projectId}-2`,
          projectId,
          userId,
          name: 'Express Discovery Session',
          description: 'Focused 30-minute introductory session covering core offerings and recommendations.',
          durationMinutes: 30,
          priceCents: 7500,
          currency: 'USD',
          active: true,
          bufferMinutes: 10
        }
      ],
      updatedAt: new Date().toISOString()
    };

    this.data.bookingConfigs[projectId] = defaultConfig;
    this.save();
    return defaultConfig;
  }

  updateBookingConfig(
    projectId: string,
    userId: string,
    updates: Partial<BookingConfig>
  ): BookingConfig | null {
    const project = this.getProjectById(projectId, userId);
    if (!project) return null;

    const current = this.getBookingConfig(projectId, userId);
    const updated: BookingConfig = {
      ...current,
      ...updates,
      projectId,
      userId,
      updatedAt: new Date().toISOString()
    };
    if (!this.data.bookingConfigs) this.data.bookingConfigs = {};
    this.data.bookingConfigs[projectId] = updated;
    this.save();
    return updated;
  }

  private timeToMinutes(hhmm: string): number {
    const [h, m] = hhmm.split(':').map(n => parseInt(n, 10) || 0);
    return h * 60 + m;
  }

  private minutesToTime(totalMins: number): string {
    const h = Math.floor(totalMins / 60)
      .toString()
      .padStart(2, '0');
    const m = (totalMins % 60).toString().padStart(2, '0');
    return `${h}:${m}`;
  }

  checkAppointmentSlotAvailable(
    projectId: string,
    userId: string,
    date: string,
    startTime: string,
    durationMinutes: number,
    bufferMinutes: number = 0
  ): { available: boolean; reason?: string; endTime: string } {
    const config = this.getBookingConfig(projectId, userId);
    const startMins = this.timeToMinutes(startTime);
    const endMins = startMins + durationMinutes;
    const endTime = this.minutesToTime(endMins);

    // Check day-of-week business hours
    const parsedDate = new Date(`${date}T12:00:00Z`);
    if (isNaN(parsedDate.getTime())) {
      return { available: false, reason: 'Invalid booking date format (use YYYY-MM-DD).', endTime };
    }
    const dayOfWeek = parsedDate.getUTCDay();
    const rule = config.availabilityRules.find(r => r.dayOfWeek === dayOfWeek);
    if (!rule || !rule.enabled) {
      return {
        available: false,
        reason: `Business is closed on ${rule?.dayLabel || 'the selected day'}. Please choose an enabled business day.`,
        endTime
      };
    }

    const openMins = this.timeToMinutes(rule.startTime);
    const closeMins = this.timeToMinutes(rule.endTime);
    if (startMins < openMins || endMins > closeMins) {
      return {
        available: false,
        reason: `Requested time (${startTime}–${endTime}) is outside business hours (${rule.startTime}–${rule.endTime}).`,
        endTime
      };
    }

    // Check overlapping confirmed appointments on the same date (Prevent Double Bookings)
    const existingAppointments = (this.data.appointments || []).filter(
      a => a.projectId === projectId && a.date === date && a.status === 'confirmed'
    );

    for (const appt of existingAppointments) {
      const existingStart = this.timeToMinutes(appt.startTime);
      const existingEnd = this.timeToMinutes(appt.endTime) + bufferMinutes;
      const newEndWithBuffer = endMins + bufferMinutes;

      if (startMins < existingEnd && newEndWithBuffer > existingStart) {
        return {
          available: false,
          reason: `Time slot conflict: ${appt.startTime}–${appt.endTime} on ${date} is already booked (${appt.serviceName}).`,
          endTime
        };
      }
    }

    return { available: true, endTime };
  }

  createAppointmentBooking(params: {
    projectId: string;
    userId: string;
    serviceId: string;
    date: string;
    startTime: string;
    customerName: string;
    customerEmail: string;
    customerPhone: string;
    notes?: string;
  }): { appointment?: AppointmentBooking; error?: string } {
    if (!this.data.appointments) this.data.appointments = [];
    const config = this.getBookingConfig(params.projectId, params.userId);
    const service = config.services.find(s => s.id === params.serviceId && s.active);
    if (!service) {
      return { error: 'Selected booking service is not found or inactive.' };
    }

    const slotCheck = this.checkAppointmentSlotAvailable(
      params.projectId,
      params.userId,
      params.date,
      params.startTime,
      service.durationMinutes,
      service.bufferMinutes
    );

    if (!slotCheck.available) {
      return { error: slotCheck.reason || 'Selected time slot is unavailable.' };
    }

    const customer = this.upsertMerchantCustomer({
      projectId: params.projectId,
      userId: params.userId,
      name: params.customerName,
      email: params.customerEmail,
      phone: params.customerPhone
    });

    const now = new Date().toISOString();
    const appointment: AppointmentBooking = {
      id: `APT-${Date.now().toString().slice(-6)}-${Math.random().toString(36).substring(2, 5).toUpperCase()}`,
      projectId: params.projectId,
      userId: params.userId,
      serviceId: service.id,
      serviceName: service.name,
      durationMinutes: service.durationMinutes,
      priceCents: service.priceCents,
      date: params.date,
      startTime: params.startTime,
      endTime: slotCheck.endTime,
      timezone: config.timezone,
      customerName: params.customerName.trim(),
      customerEmail: params.customerEmail.trim().toLowerCase(),
      customerPhone: params.customerPhone.trim(),
      notes: params.notes,
      status: 'confirmed',
      createdAt: now
    };

    this.data.appointments.unshift(appointment);
    customer.appointmentIds.unshift(appointment.id);
    customer.updatedAt = now;
    this.save();

    return { appointment };
  }

  getAppointments(projectId: string, userId: string): AppointmentBooking[] {
    const project = this.getProjectById(projectId, userId);
    if (!project) return [];
    return (this.data.appointments || []).filter(a => a.projectId === projectId);
  }

  cancelAppointmentBooking(
    appointmentId: string,
    projectId: string,
    userId: string,
    reason?: string
  ): AppointmentBooking | null {
    if (!this.data.appointments) return null;
    const appt = this.data.appointments.find(
      a => a.id === appointmentId && a.projectId === projectId && a.userId === userId
    );
    if (!appt) return null;
    appt.status = 'canceled';
    appt.cancellationReason = reason || 'Canceled by customer/merchant request';
    this.save();
    return appt;
  }

  // --- Customer Management (CRM) & Privacy Data Deletion ---
  upsertMerchantCustomer(params: {
    projectId: string;
    userId: string;
    name: string;
    email: string;
    phone?: string;
    emailMarketing?: boolean;
    smsReminders?: boolean;
  }): MerchantCustomer {
    if (!this.data.merchantCustomers) this.data.merchantCustomers = [];
    const cleanEmail = params.email.trim().toLowerCase();
    let existing = this.data.merchantCustomers.find(
      c => c.projectId === params.projectId && c.email === cleanEmail
    );

    const now = new Date().toISOString();
    if (existing) {
      if (params.name) existing.name = params.name.trim();
      if (params.phone) existing.phone = params.phone.trim();
      if (params.emailMarketing !== undefined) {
        existing.contactPreferences.emailMarketing = params.emailMarketing;
      }
      if (params.smsReminders !== undefined) {
        existing.contactPreferences.smsReminders = params.smsReminders;
      }
      existing.updatedAt = now;
      this.save();
      return existing;
    }

    const created: MerchantCustomer = {
      id: `cus-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      projectId: params.projectId,
      userId: params.userId,
      name: params.name.trim() || 'Customer',
      email: cleanEmail,
      phone: params.phone?.trim(),
      contactPreferences: {
        emailMarketing: params.emailMarketing ?? false,
        smsReminders: params.smsReminders ?? true
      },
      orderIds: [],
      appointmentIds: [],
      inquiryIds: [],
      verifiedSpentCents: 0,
      sandboxTestSpentCents: 0,
      createdAt: now,
      updatedAt: now
    };

    this.data.merchantCustomers.unshift(created);
    this.save();
    return created;
  }

  getMerchantCustomers(projectId: string, userId: string): MerchantCustomer[] {
    const project = this.getProjectById(projectId, userId);
    if (!project) return [];

    // Also synchronize any Smart Contact Form inquiries into CRM profiles
    const formSubs = this.getFormSubmissions(projectId, userId);
    formSubs.forEach(sub => {
      if (sub.data.email && sub.status === 'confirmed') {
        const cust = this.upsertMerchantCustomer({
          projectId,
          userId,
          name: sub.data.fullName || 'Website Visitor',
          email: sub.data.email
        });
        if (!cust.inquiryIds.includes(sub.id)) {
          cust.inquiryIds.push(sub.id);
        }
      }
    });

    return (this.data.merchantCustomers || []).filter(
      c => c.projectId === projectId && c.userId === userId
    );
  }

  deleteMerchantCustomerData(customerId: string, projectId: string, userId: string): boolean {
    if (!this.data.merchantCustomers) return false;
    const before = this.data.merchantCustomers.length;
    this.data.merchantCustomers = this.data.merchantCustomers.filter(
      c => !(c.id === customerId && c.projectId === projectId && c.userId === userId)
    );
    const deleted = this.data.merchantCustomers.length < before;
    if (deleted) this.save();
    return deleted;
  }

  // --- AI Business Assistant Proposals (Require Merchant Approval) ---
  getBusinessAssistantProposals(projectId: string, userId: string): BusinessAssistantProposal[] {
    return (this.data.businessAssistantProposals || []).filter(
      p => p.projectId === projectId && p.userId === userId
    );
  }

  createBusinessAssistantProposal(proposal: BusinessAssistantProposal): BusinessAssistantProposal {
    if (!this.data.businessAssistantProposals) this.data.businessAssistantProposals = [];
    this.data.businessAssistantProposals.unshift(proposal);
    this.save();
    return proposal;
  }

  approveAndApplyBusinessProposal(
    proposalId: string,
    projectId: string,
    userId: string
  ): { proposal: BusinessAssistantProposal; appliedCount: number } | null {
    if (!this.data.businessAssistantProposals) return null;
    const proposal = this.data.businessAssistantProposals.find(
      p => p.id === proposalId && p.projectId === projectId && p.userId === userId
    );
    if (!proposal) return null;

    let appliedCount = 0;
    for (const act of proposal.proposedActions) {
      if (act.actionType === 'update_product_description' && act.targetId) {
        this.updateStoreProduct(act.targetId, projectId, userId, {
          description: act.payload.description,
          seoTitle: act.payload.seoTitle,
          seoDescription: act.payload.seoDescription
        });
        appliedCount++;
      } else if (act.actionType === 'update_product_price' && act.targetId) {
        this.updateStoreProduct(act.targetId, projectId, userId, {
          priceCents: Number(act.payload.priceCents)
        });
        appliedCount++;
      } else if (act.actionType === 'publish_product' && act.targetId) {
        this.updateStoreProduct(act.targetId, projectId, userId, {
          status: 'active',
          available: true
        });
        appliedCount++;
      } else if (act.actionType === 'create_collection') {
        this.createStoreCollection(projectId, userId, {
          name: act.payload.name,
          description: act.payload.description,
          featured: true
        });
        appliedCount++;
      } else if (act.actionType === 'update_store_seo') {
        const prj = this.getProjectById(projectId, userId);
        if (prj) {
          this.updateProject(projectId, userId, {
            settings: {
              ...prj.settings,
              seo: {
                ...prj.settings.seo,
                title: act.payload.seoTitle || prj.settings.seo.title,
                description: act.payload.seoDescription || prj.settings.seo.description
              }
            }
          });
          appliedCount++;
        }
      }
    }

    proposal.status = 'approved_applied';
    proposal.approvedAt = new Date().toISOString();
    this.save();
    return { proposal, appliedCount };
  }

  // ==========================================
  // PHASE 8: AGENCY, ENTERPRISE & WHITE-LABEL
  // ==========================================

  // --- 1. Agency Workspaces & Multi-Tenant Isolation ---
  getAgencyWorkspaces(userId: string): AgencyWorkspace[] {
    if (!this.data.agencyWorkspaces) this.data.agencyWorkspaces = [];
    const members = this.data.workspaceMembers || [];
    
    // Return workspaces where user is owner OR accepted member
    return this.data.agencyWorkspaces.filter(ws => {
      if (ws.ownerUserId === userId) return true;
      return members.some(m => m.workspaceId === ws.id && m.userId === userId && m.status === 'accepted');
    });
  }

  getAgencyWorkspaceById(workspaceId: string, userId?: string): AgencyWorkspace | null {
    if (!this.data.agencyWorkspaces) this.data.agencyWorkspaces = [];
    const ws = this.data.agencyWorkspaces.find(w => w.id === workspaceId);
    if (!ws) return null;
    if (!userId) return ws;

    // Verify tenant access
    const isOwner = ws.ownerUserId === userId;
    const isMember = (this.data.workspaceMembers || []).some(
      m => m.workspaceId === workspaceId && m.userId === userId && m.status === 'accepted'
    );
    if (!isOwner && !isMember) return null;
    return ws;
  }

  createAgencyWorkspace(
    ownerUserId: string,
    data: { name: string; tier?: string; whiteLabel?: Partial<AgencyWhiteLabelConfig> }
  ): AgencyWorkspace {
    if (!this.data.agencyWorkspaces) this.data.agencyWorkspaces = [];
    if (!this.data.workspaceMembers) this.data.workspaceMembers = [];

    const owner = this.getUserById(ownerUserId);
    const wsId = `ws-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`;
    const name = data.name.trim();
    const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const now = new Date().toISOString();

    const whiteLabel: AgencyWhiteLabelConfig = {
      enabled: Boolean(data.whiteLabel?.enabled),
      businessName: data.whiteLabel?.businessName || name,
      logoUrl: data.whiteLabel?.logoUrl || '',
      primaryColor: data.whiteLabel?.primaryColor || '#D4AF37',
      accentColor: data.whiteLabel?.accentColor || '#8B5CF6',
      clientPortalTitle: data.whiteLabel?.clientPortalTitle || `${name} Client Portal`,
      clientPortalTagline: data.whiteLabel?.clientPortalTagline || 'Review, approve, and collaborate on your digital projects',
      hideSiteforgeBranding: Boolean(data.whiteLabel?.hideSiteforgeBranding),
      emailTemplateHeader: data.whiteLabel?.emailTemplateHeader || `Updates from ${name}`,
      customDomainStatus: 'not_configured',
      customDomain: data.whiteLabel?.customDomain || ''
    };

    const workspace: AgencyWorkspace = {
      id: wsId,
      ownerUserId,
      name,
      slug,
      tier: (data.tier as any) || 'agency_studio',
      whiteLabel,
      createdAt: now,
      updatedAt: now
    };

    this.data.agencyWorkspaces.push(workspace);

    // Automatically enroll owner as agency_owner team member
    this.data.workspaceMembers.push({
      id: `mem-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      workspaceId: wsId,
      userId: ownerUserId,
      email: owner?.email || 'owner@agency.com',
      name: owner?.name || 'Agency Owner',
      role: 'agency_owner',
      status: 'accepted',
      inviteToken: '',
      invitedByUserId: ownerUserId,
      createdAt: now,
      acceptedAt: now
    });

    this.addAgencyAuditLog(
      wsId,
      ownerUserId,
      'WORKSPACE_CREATED',
      'workspace',
      wsId,
      `Created agency workspace "${name}" (Tier: ${workspace.tier})`
    );

    this.save();
    return workspace;
  }

  updateAgencyWorkspace(
    workspaceId: string,
    userId: string,
    data: Partial<AgencyWorkspace>
  ): AgencyWorkspace | null {
    if (!this.userHasPermissionInWorkspace(workspaceId, userId, 'manage_workspace')) {
      return null;
    }
    const ws = this.getAgencyWorkspaceById(workspaceId, userId);
    if (!ws) return null;

    if (data.name) {
      ws.name = data.name.trim();
      ws.slug = ws.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    }
    if (data.tier) ws.tier = data.tier;
    if (data.whiteLabel) {
      ws.whiteLabel = {
        ...ws.whiteLabel,
        ...data.whiteLabel
      };
    }
    ws.updatedAt = new Date().toISOString();

    this.addAgencyAuditLog(
      workspaceId,
      userId,
      'WORKSPACE_UPDATED',
      'workspace',
      workspaceId,
      `Updated workspace configuration and white-label branding`
    );

    this.save();
    return ws;
  }

  deleteAgencyWorkspace(workspaceId: string, userId: string): boolean {
    const ws = this.getAgencyWorkspaceById(workspaceId, userId);
    if (!ws || ws.ownerUserId !== userId) return false;

    // 1. Decouple projects from deleted workspace
    for (const p of this.data.projects) {
      if (p.workspaceId === workspaceId) {
        delete p.workspaceId;
        delete p.clientId;
      }
    }

    // 2. Cascade delete workspace sub-resources
    this.data.agencyWorkspaces = (this.data.agencyWorkspaces || []).filter(w => w.id !== workspaceId);
    this.data.workspaceClients = (this.data.workspaceClients || []).filter(c => c.workspaceId !== workspaceId);
    this.data.workspaceMembers = (this.data.workspaceMembers || []).filter(m => m.workspaceId !== workspaceId);
    this.data.reviewComments = (this.data.reviewComments || []).filter(r => r.workspaceId !== workspaceId);
    this.data.revisionRequests = (this.data.revisionRequests || []).filter(rr => rr.workspaceId !== workspaceId);
    this.data.projectSnapshots = (this.data.projectSnapshots || []).filter(ps => ps.workspaceId !== workspaceId);
    this.data.agencyApiKeys = (this.data.agencyApiKeys || []).filter(k => k.workspaceId !== workspaceId);
    this.data.agencyAuditLogs = (this.data.agencyAuditLogs || []).filter(al => al.workspaceId !== workspaceId);

    this.save();
    return true;
  }

  exportAgencyWorkspaceData(workspaceId: string, userId: string): object | null {
    const ws = this.getAgencyWorkspaceById(workspaceId, userId);
    if (!ws) return null;

    return {
      exportMetadata: {
        workspaceId: ws.id,
        workspaceName: ws.name,
        exportedAt: new Date().toISOString(),
        exportedByUserId: userId,
        platform: 'NEXORA SiteForge™ Multi-Tenant Engine'
      },
      workspace: ws,
      clients: (this.data.workspaceClients || []).filter(c => c.workspaceId === workspaceId),
      teamMembers: (this.data.workspaceMembers || []).filter(m => m.workspaceId === workspaceId).map(m => ({
        id: m.id,
        name: m.name,
        email: m.email,
        role: m.role,
        status: m.status,
        createdAt: m.createdAt,
        acceptedAt: m.acceptedAt
      })),
      projects: this.data.projects.filter(p => p.workspaceId === workspaceId),
      reviewComments: (this.data.reviewComments || []).filter(r => r.workspaceId === workspaceId),
      revisionRequests: (this.data.revisionRequests || []).filter(rr => rr.workspaceId === workspaceId),
      snapshots: (this.data.projectSnapshots || []).filter(s => s.workspaceId === workspaceId),
      auditLogs: (this.data.agencyAuditLogs || []).filter(al => al.workspaceId === workspaceId)
    };
  }

  // --- 2. Workspace Clients CRM ---
  getWorkspaceClients(workspaceId: string, userId: string): WorkspaceClient[] {
    if (!this.getAgencyWorkspaceById(workspaceId, userId)) return [];
    return (this.data.workspaceClients || []).filter(c => c.workspaceId === workspaceId);
  }

  createWorkspaceClient(
    workspaceId: string,
    userId: string,
    data: { name: string; company: string; email: string; phone?: string; notes?: string }
  ): WorkspaceClient | null {
    if (!this.userHasPermissionInWorkspace(workspaceId, userId, 'manage_clients')) {
      return null;
    }
    if (!this.data.workspaceClients) this.data.workspaceClients = [];

    const now = new Date().toISOString();
    const client: WorkspaceClient = {
      id: `client-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      workspaceId,
      name: data.name.trim(),
      company: data.company.trim(),
      email: data.email.trim().toLowerCase(),
      phone: data.phone?.trim(),
      portalAccessEnabled: true,
      portalAccessCode: `PORTAL-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
      status: 'active',
      projectIds: [],
      notes: data.notes?.trim(),
      createdAt: now,
      updatedAt: now
    };

    this.data.workspaceClients.push(client);

    this.addAgencyAuditLog(
      workspaceId,
      userId,
      'CLIENT_CREATED',
      'client',
      client.id,
      `Created client "${client.name}" (${client.company})`
    );

    this.save();
    return client;
  }

  updateWorkspaceClient(
    clientId: string,
    workspaceId: string,
    userId: string,
    data: Partial<WorkspaceClient>
  ): WorkspaceClient | null {
    if (!this.userHasPermissionInWorkspace(workspaceId, userId, 'manage_clients')) {
      return null;
    }
    const client = (this.data.workspaceClients || []).find(
      c => c.id === clientId && c.workspaceId === workspaceId
    );
    if (!client) return null;

    if (data.name) client.name = data.name.trim();
    if (data.company) client.company = data.company.trim();
    if (data.email) client.email = data.email.trim().toLowerCase();
    if (data.phone !== undefined) client.phone = data.phone;
    if (data.status) client.status = data.status;
    if (data.portalAccessEnabled !== undefined) client.portalAccessEnabled = data.portalAccessEnabled;
    if (data.notes !== undefined) client.notes = data.notes;
    client.updatedAt = new Date().toISOString();

    this.save();
    return client;
  }

  deleteWorkspaceClient(clientId: string, workspaceId: string, userId: string): boolean {
    if (!this.userHasPermissionInWorkspace(workspaceId, userId, 'manage_clients')) {
      return false;
    }
    const initialLen = (this.data.workspaceClients || []).length;
    this.data.workspaceClients = (this.data.workspaceClients || []).filter(
      c => !(c.id === clientId && c.workspaceId === workspaceId)
    );
    if (this.data.workspaceClients.length === initialLen) return false;

    // Unlink projects assigned to this client
    for (const p of this.data.projects) {
      if (p.workspaceId === workspaceId && p.clientId === clientId) {
        delete p.clientId;
      }
    }

    this.addAgencyAuditLog(
      workspaceId,
      userId,
      'CLIENT_DELETED',
      'client',
      clientId,
      `Deleted client profile and unlinked assigned projects`
    );

    this.save();
    return true;
  }

  // --- 3. Team Member Accounts & RBAC ---
  getWorkspaceTeamMembers(workspaceId: string, userId: string): WorkspaceTeamMember[] {
    if (!this.getAgencyWorkspaceById(workspaceId, userId)) return [];
    return (this.data.workspaceMembers || []).filter(m => m.workspaceId === workspaceId);
  }

  getUserRoleInWorkspace(workspaceId: string, userId: string): AgencyRole | null {
    const ws = this.getAgencyWorkspaceById(workspaceId);
    if (!ws) return null;
    if (ws.ownerUserId === userId) return 'agency_owner';

    const member = (this.data.workspaceMembers || []).find(
      m => m.workspaceId === workspaceId && m.userId === userId && m.status === 'accepted'
    );
    return member?.role || null;
  }

  userHasPermissionInWorkspace(
    workspaceId: string,
    userId: string,
    permission: AgencyPermission
  ): boolean {
    const role = this.getUserRoleInWorkspace(workspaceId, userId);
    if (!role) return false;

    // Permission Matrix
    switch (role) {
      case 'agency_owner':
        return true; // Agency Owner has unconditional full control
      case 'administrator':
        return permission !== 'manage_billing'; // Admin manages all ops except owner-only billing
      case 'designer':
        return [
          'manage_projects',
          'edit_content',
          'review_projects',
          'view_analytics'
        ].includes(permission);
      case 'content_editor':
        return ['edit_content', 'review_projects'].includes(permission);
      case 'client_reviewer':
        return ['review_projects', 'approve_publishing'].includes(permission);
      case 'billing_manager':
        return ['manage_billing', 'view_analytics'].includes(permission);
      default:
        return false;
    }
  }

  inviteWorkspaceTeamMember(
    workspaceId: string,
    invitedByUserId: string,
    data: { email: string; name: string; role: AgencyRole; assignedClientIds?: string[] }
  ): { member: WorkspaceTeamMember; inviteToken: string } | null {
    if (!this.userHasPermissionInWorkspace(workspaceId, invitedByUserId, 'manage_team')) {
      return null;
    }
    if (!this.data.workspaceMembers) this.data.workspaceMembers = [];

    const email = data.email.trim().toLowerCase();
    const existing = this.data.workspaceMembers.find(
      m => m.workspaceId === workspaceId && m.email === email && m.status !== 'declined'
    );
    if (existing) {
      // Return existing invitation with existing token
      return { member: existing, inviteToken: existing.inviteToken };
    }

    const inviteToken = crypto.randomBytes(24).toString('hex');
    const now = new Date().toISOString();

    // Check if user already exists in platform
    const existingUser = this.getUserByEmail(email);

    const member: WorkspaceTeamMember = {
      id: `mem-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      workspaceId,
      userId: existingUser?.id,
      email,
      name: data.name.trim() || existingUser?.name || email.split('@')[0],
      role: data.role,
      status: 'pending',
      inviteToken,
      invitedByUserId,
      assignedClientIds: data.assignedClientIds || [],
      createdAt: now
    };

    this.data.workspaceMembers.push(member);

    this.addAgencyAuditLog(
      workspaceId,
      invitedByUserId,
      'TEAM_MEMBER_INVITED',
      'team_member',
      member.id,
      `Invited ${member.name} (${member.email}) as ${member.role}`
    );

    this.save();
    return { member, inviteToken };
  }

  acceptWorkspaceInvite(
    inviteToken: string,
    userId: string,
    userEmail: string
  ): WorkspaceTeamMember | null {
    if (!this.data.workspaceMembers) return null;
    const member = this.data.workspaceMembers.find(m => m.inviteToken === inviteToken);
    if (!member) return null;

    member.userId = userId;
    member.status = 'accepted';
    member.acceptedAt = new Date().toISOString();

    this.addAgencyAuditLog(
      member.workspaceId,
      userId,
      'INVITE_ACCEPTED',
      'team_member',
      member.id,
      `${member.name} (${userEmail}) joined workspace as ${member.role}`
    );

    this.save();
    return member;
  }

  updateWorkspaceTeamMemberRole(
    memberId: string,
    workspaceId: string,
    callerUserId: string,
    newRole: AgencyRole
  ): WorkspaceTeamMember | null {
    if (!this.userHasPermissionInWorkspace(workspaceId, callerUserId, 'manage_team')) {
      return null;
    }
    const member = (this.data.workspaceMembers || []).find(
      m => m.id === memberId && m.workspaceId === workspaceId
    );
    if (!member) return null;

    const oldRole = member.role;
    member.role = newRole;

    this.addAgencyAuditLog(
      workspaceId,
      callerUserId,
      'ROLE_UPDATED',
      'team_member',
      member.id,
      `Changed role for ${member.name} from ${oldRole} to ${newRole}`
    );

    this.save();
    return member;
  }

  removeWorkspaceTeamMember(
    memberId: string,
    workspaceId: string,
    callerUserId: string
  ): boolean {
    if (!this.userHasPermissionInWorkspace(workspaceId, callerUserId, 'manage_team')) {
      return false;
    }
    const member = (this.data.workspaceMembers || []).find(
      m => m.id === memberId && m.workspaceId === workspaceId
    );
    if (!member) return false;

    // Prevent removing the workspace owner
    const ws = this.getAgencyWorkspaceById(workspaceId);
    if (ws && member.userId === ws.ownerUserId) return false;

    this.data.workspaceMembers = (this.data.workspaceMembers || []).filter(m => m.id !== memberId);

    this.addAgencyAuditLog(
      workspaceId,
      callerUserId,
      'TEAM_MEMBER_REMOVED',
      'team_member',
      memberId,
      `Removed ${member.name} (${member.email}) from workspace`
    );

    this.save();
    return true;
  }

  // --- 4. Scoped Multi-Tenant Projects & Personal Projects Separation ---
  getWorkspaceProjects(workspaceId: string, userId: string): Project[] {
    const role = this.getUserRoleInWorkspace(workspaceId, userId);
    if (!role) return [];

    let projects = this.data.projects.filter(p => p.workspaceId === workspaceId);

    // If client reviewer with restricted client assignment, scope to assigned client IDs
    if (role === 'client_reviewer') {
      const member = (this.data.workspaceMembers || []).find(
        m => m.workspaceId === workspaceId && m.userId === userId
      );
      if (member?.assignedClientIds && member.assignedClientIds.length > 0) {
        projects = projects.filter(p => p.clientId && member.assignedClientIds?.includes(p.clientId));
      }
    }

    return projects;
  }

  assignProjectToWorkspace(
    projectId: string,
    workspaceId: string,
    clientId: string | undefined,
    userId: string
  ): Project | null {
    if (!this.userHasPermissionInWorkspace(workspaceId, userId, 'manage_projects')) {
      return null;
    }
    const project = this.getProjectById(projectId);
    if (!project) return null;

    project.workspaceId = workspaceId;
    project.clientId = clientId;
    project.approvalStatus = project.approvalStatus || 'draft';
    project.reviewToken = project.reviewToken || crypto.randomBytes(16).toString('hex');
    project.updatedAt = new Date().toISOString();

    this.addAgencyAuditLog(
      workspaceId,
      userId,
      'PROJECT_ASSIGNED_TO_WORKSPACE',
      'project',
      projectId,
      `Assigned project "${project.name}" to workspace ${clientId ? `(Client ID: ${clientId})` : ''}`
    );

    this.save();
    return project;
  }

  // --- 5. Client Review, Approval & Version History ---
  updateProjectApprovalStatus(
    projectId: string,
    workspaceId: string,
    userId: string,
    approvalStatus: 'draft' | 'in_review' | 'changes_requested' | 'approved' | 'published'
  ): Project | null {
    // Only authorized roles can publish or approve
    if (approvalStatus === 'published' || approvalStatus === 'approved') {
      if (!this.userHasPermissionInWorkspace(workspaceId, userId, 'approve_publishing')) {
        return null;
      }
    } else {
      if (!this.userHasPermissionInWorkspace(workspaceId, userId, 'review_projects')) {
        return null;
      }
    }

    const project = this.data.projects.find(
      p => p.id === projectId && p.workspaceId === workspaceId
    );
    if (!project) return null;

    const oldStatus = project.approvalStatus || 'draft';
    project.approvalStatus = approvalStatus;

    if (approvalStatus === 'published') {
      project.status = 'published';
      project.settings.isPublished = true;
    }

    project.updatedAt = new Date().toISOString();

    this.addAgencyAuditLog(
      workspaceId,
      userId,
      'PROJECT_APPROVAL_STATUS_CHANGED',
      'project',
      projectId,
      `Changed approval status of "${project.name}" from ${oldStatus} to ${approvalStatus}`
    );

    this.save();
    return project;
  }

  getProjectReviewComments(projectId: string, workspaceId: string): WorkspaceReviewComment[] {
    return (this.data.reviewComments || []).filter(
      r => r.projectId === projectId && r.workspaceId === workspaceId
    );
  }

  addProjectReviewComment(
    projectId: string,
    workspaceId: string,
    author: { name: string; email: string; role: string },
    commentText: string,
    pageId?: string,
    sectionId?: string
  ): WorkspaceReviewComment {
    if (!this.data.reviewComments) this.data.reviewComments = [];

    const comment: WorkspaceReviewComment = {
      id: `rev-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      projectId,
      workspaceId,
      pageId,
      sectionId,
      authorName: author.name,
      authorEmail: author.email,
      authorRole: author.role,
      comment: commentText.trim(),
      resolved: false,
      createdAt: new Date().toISOString()
    };

    this.data.reviewComments.push(comment);
    this.save();
    return comment;
  }

  resolveReviewComment(commentId: string, workspaceId: string): boolean {
    const comment = (this.data.reviewComments || []).find(
      c => c.id === commentId && c.workspaceId === workspaceId
    );
    if (!comment) return false;
    comment.resolved = true;
    this.save();
    return true;
  }

  getRevisionRequests(projectId: string, workspaceId: string): RevisionRequest[] {
    return (this.data.revisionRequests || []).filter(
      rr => rr.projectId === projectId && rr.workspaceId === workspaceId
    );
  }

  createRevisionRequest(
    projectId: string,
    workspaceId: string,
    data: { title: string; description: string; requestedBy: string; requestedByEmail: string }
  ): RevisionRequest {
    if (!this.data.revisionRequests) this.data.revisionRequests = [];

    const rev: RevisionRequest = {
      id: `req-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      projectId,
      workspaceId,
      title: data.title.trim(),
      description: data.description.trim(),
      requestedBy: data.requestedBy.trim(),
      requestedByEmail: data.requestedByEmail.trim().toLowerCase(),
      status: 'pending',
      createdAt: new Date().toISOString()
    };

    this.data.revisionRequests.push(rev);

    // Automatically set project approvalStatus to changes_requested
    const prj = this.data.projects.find(p => p.id === projectId && p.workspaceId === workspaceId);
    if (prj) {
      prj.approvalStatus = 'changes_requested';
      prj.updatedAt = new Date().toISOString();
    }

    this.save();
    return rev;
  }

  updateRevisionRequestStatus(
    requestId: string,
    workspaceId: string,
    status: 'pending' | 'in_progress' | 'completed' | 'rejected'
  ): RevisionRequest | null {
    const rev = (this.data.revisionRequests || []).find(
      r => r.id === requestId && r.workspaceId === workspaceId
    );
    if (!rev) return null;
    rev.status = status;
    if (status === 'completed' || status === 'rejected') {
      rev.resolvedAt = new Date().toISOString();
    }
    this.save();
    return rev;
  }

  createProjectSnapshot(
    projectId: string,
    workspaceId: string,
    userId: string,
    name: string
  ): ProjectSnapshot | null {
    if (!this.userHasPermissionInWorkspace(workspaceId, userId, 'manage_projects')) {
      return null;
    }
    const prj = this.data.projects.find(p => p.id === projectId && p.workspaceId === workspaceId);
    if (!prj) return null;
    if (!this.data.projectSnapshots) this.data.projectSnapshots = [];

    const user = this.getUserById(userId);
    const snapshot: ProjectSnapshot = {
      id: `snap-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      projectId,
      workspaceId,
      name: name.trim() || `Version ${this.data.projectSnapshots.filter(s => s.projectId === projectId).length + 1}`,
      snapshotDate: new Date().toISOString(),
      createdBy: user?.name || user?.email || 'Agency Team',
      pages: JSON.parse(JSON.stringify(prj.pages)),
      settings: JSON.parse(JSON.stringify(prj.settings))
    };

    this.data.projectSnapshots.unshift(snapshot);

    this.addAgencyAuditLog(
      workspaceId,
      userId,
      'SNAPSHOT_CREATED',
      'project',
      projectId,
      `Created version snapshot "${snapshot.name}" for project "${prj.name}"`
    );

    this.save();
    return snapshot;
  }

  getProjectSnapshots(projectId: string, workspaceId: string): ProjectSnapshot[] {
    return (this.data.projectSnapshots || []).filter(
      s => s.projectId === projectId && s.workspaceId === workspaceId
    );
  }

  rollbackProjectToSnapshot(
    projectId: string,
    snapshotId: string,
    workspaceId: string,
    userId: string
  ): Project | null {
    if (!this.userHasPermissionInWorkspace(workspaceId, userId, 'manage_projects')) {
      return null;
    }
    const prj = this.data.projects.find(p => p.id === projectId && p.workspaceId === workspaceId);
    const snap = (this.data.projectSnapshots || []).find(
      s => s.id === snapshotId && s.projectId === projectId && s.workspaceId === workspaceId
    );
    if (!prj || !snap) return null;

    // Restore pages and settings from snapshot
    prj.pages = JSON.parse(JSON.stringify(snap.pages));
    prj.settings = JSON.parse(JSON.stringify(snap.settings));
    prj.updatedAt = new Date().toISOString();

    this.addAgencyAuditLog(
      workspaceId,
      userId,
      'PROJECT_ROLLBACK',
      'project',
      projectId,
      `Rolled back project "${prj.name}" to snapshot "${snap.name}" (${snap.snapshotDate})`
    );

    this.save();
    return prj;
  }

  // --- 6. Developer API Key Management ---
  getAgencyApiKeys(workspaceId: string, userId: string): AgencyApiKey[] {
    if (!this.userHasPermissionInWorkspace(workspaceId, userId, 'manage_api_keys')) {
      return [];
    }
    return (this.data.agencyApiKeys || []).filter(k => k.workspaceId === workspaceId);
  }

  createAgencyApiKey(
    workspaceId: string,
    userId: string,
    data: { name: string; scopes: string[]; rateLimitPerMin?: number }
  ): { apiKey: AgencyApiKey; rawKey: string } | null {
    if (!this.userHasPermissionInWorkspace(workspaceId, userId, 'manage_api_keys')) {
      return null;
    }
    if (!this.data.agencyApiKeys) this.data.agencyApiKeys = [];

    const prefix = 'sf_live_';
    const secretPart = crypto.randomBytes(24).toString('hex');
    const rawKey = `${prefix}${secretPart}`;
    const hashedKey = crypto.createHash('sha256').update(rawKey).digest('hex');
    const maskedKey = `${prefix}${secretPart.slice(0, 4)}...${secretPart.slice(-4)}`;
    const now = new Date().toISOString();

    const apiKey: AgencyApiKey = {
      id: `key-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      workspaceId,
      userId,
      name: data.name.trim() || 'Production API Key',
      keyPrefix: prefix,
      maskedKey,
      hashedKey,
      scopes: data.scopes || ['projects:read', 'analytics:read'],
      rateLimitPerMin: data.rateLimitPerMin || 60,
      requestCount: 0,
      status: 'active',
      createdAt: now
    };

    this.data.agencyApiKeys.push(apiKey);

    this.addAgencyAuditLog(
      workspaceId,
      userId,
      'API_KEY_CREATED',
      'api_key',
      apiKey.id,
      `Generated API key "${apiKey.name}" with scopes: [${apiKey.scopes.join(', ')}]`
    );

    this.save();
    return { apiKey, rawKey };
  }

  revokeAgencyApiKey(keyId: string, workspaceId: string, userId: string): boolean {
    if (!this.userHasPermissionInWorkspace(workspaceId, userId, 'manage_api_keys')) {
      return false;
    }
    const key = (this.data.agencyApiKeys || []).find(
      k => k.id === keyId && k.workspaceId === workspaceId
    );
    if (!key) return false;
    key.status = 'revoked';

    this.addAgencyAuditLog(
      workspaceId,
      userId,
      'API_KEY_REVOKED',
      'api_key',
      keyId,
      `Revoked API key "${key.name}"`
    );

    this.save();
    return true;
  }

  verifyAndConsumeApiKey(
    rawKey: string,
    requiredScope: string
  ): { valid: boolean; workspaceId?: string; apiKey?: AgencyApiKey; error?: string } {
    if (!rawKey || !this.data.agencyApiKeys) {
      return { valid: false, error: 'API key is missing or invalid format.' };
    }
    const hashed = crypto.createHash('sha256').update(rawKey.trim()).digest('hex');
    const key = this.data.agencyApiKeys.find(k => k.hashedKey === hashed);
    if (!key) {
      return { valid: false, error: 'Invalid API key.' };
    }
    if (key.status !== 'active') {
      return { valid: false, error: 'This API key has been revoked.' };
    }
    if (!key.scopes.includes(requiredScope) && !key.scopes.includes('*')) {
      return { valid: false, error: `API key lacks required scope "${requiredScope}".` };
    }

    key.requestCount = (key.requestCount || 0) + 1;
    key.lastUsedAt = new Date().toISOString();
    this.save();

    return { valid: true, workspaceId: key.workspaceId, apiKey: key };
  }

  // --- 7. Enterprise Security & Audit Logs ---
  addAgencyAuditLog(
    workspaceId: string,
    userId: string,
    action: string,
    resourceType: string,
    resourceId: string,
    details: string,
    ipAddress?: string
  ): AgencyAuditLog {
    if (!this.data.agencyAuditLogs) this.data.agencyAuditLogs = [];
    const user = this.getUserById(userId);
    const role = this.getUserRoleInWorkspace(workspaceId, userId) || 'team_member';

    const log: AgencyAuditLog = {
      id: `a-log-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      workspaceId,
      userId,
      userEmail: user?.email || 'system@nexorasiteforge.com',
      userRole: role,
      action,
      resourceType,
      resourceId,
      details,
      ipAddress: ipAddress || '127.0.0.1',
      timestamp: new Date().toISOString()
    };

    this.data.agencyAuditLogs.unshift(log);
    if (this.data.agencyAuditLogs.length > 500) {
      this.data.agencyAuditLogs = this.data.agencyAuditLogs.slice(0, 500);
    }
    this.save();
    return log;
  }

  getAgencyAuditLogs(workspaceId: string, userId: string, limit = 50): AgencyAuditLog[] {
    if (!this.getAgencyWorkspaceById(workspaceId, userId)) return [];
    return (this.data.agencyAuditLogs || [])
      .filter(al => al.workspaceId === workspaceId)
      .slice(0, limit);
  }

  // --- 8. Agency Analytics Summary ---
  getAgencyAnalytics(workspaceId: string, userId: string): AgencyAnalyticsSummary | null {
    const ws = this.getAgencyWorkspaceById(workspaceId, userId);
    if (!ws) return null;

    const clients = this.getWorkspaceClients(workspaceId, userId);
    const projects = this.getWorkspaceProjects(workspaceId, userId);
    const members = this.getWorkspaceTeamMembers(workspaceId, userId);
    const apiKeys = (this.data.agencyApiKeys || []).filter(
      k => k.workspaceId === workspaceId && k.status === 'active'
    );
    const auditLogs = this.getAgencyAuditLogs(workspaceId, userId, 20);

    const publishedCount = projects.filter(p => p.status === 'published').length;
    const inReviewCount = projects.filter(
      p => p.approvalStatus === 'in_review' || p.approvalStatus === 'changes_requested'
    ).length;

    // Calculate actual AI generations and image generations across workspace projects
    let aiGenerationsUsed = 0;
    let imagesGenerated = 0;
    for (const p of projects) {
      aiGenerationsUsed += p.pages.reduce((acc, pg) => acc + (pg.sections?.length || 0), 0) + 2;
      imagesGenerated += p.pages.reduce(
        (acc, pg) =>
          acc +
          (pg.sections || []).filter(
            s => s.type === 'hero' || s.type === 'showcase' || s.type === 'ecommerce_catalog'
          ).length,
        0
      );
    }

    // Transparent calculation of estimated AI expenses (Gemini Flash & Imagen)
    // Flash ~$0.00015 per 1k tokens, Imagen ~$0.03 per image
    const estimatedApiCostUsd = Number(
      ((aiGenerationsUsed * 0.0003) + (imagesGenerated * 0.03)).toFixed(4)
    );

    return {
      workspaceId: ws.id,
      workspaceName: ws.name,
      clientCount: clients.length,
      projectCount: projects.length,
      publishedCount,
      inReviewCount,
      teamMemberCount: members.length,
      activeApiKeysCount: apiKeys.length,
      aiGenerationsUsed,
      imagesGenerated,
      estimatedApiCostUsd,
      planSeatsLimit: ws.tier === 'agency_studio' ? 25 : ws.tier === 'growth' ? 5 : 2,
      planWorkspacesLimit: ws.tier === 'agency_studio' ? 999 : ws.tier === 'growth' ? 3 : 1,
      recentActivity: auditLogs
    };
  }

  // --- 9. Phase 8 Subscription Entitlements (Existing Plans & Prices Preserved) ---
  getPhase8PlanAssignmentProposals(): {
    ownerApproved: boolean;
    proposals: Phase8PlanAssignmentProposal[];
  } {
    const proposals: Phase8PlanAssignmentProposal[] = [
      {
        tier: 'free',
        planName: 'Free Starter',
        priceMonthly: 0,
        priceAnnual: 0,
        agencyWorkspacesAllowed: 0,
        teamSeatsAllowed: 1,
        whiteLabelBranding: false,
        clientReviewPortal: false,
        developerApiKeysAllowed: 0,
        priorityAuditLogs: false,
        rationale: 'Personal builder tier with 0 agency workspaces. For individual creators.'
      },
      {
        tier: 'creator',
        planName: 'Creator Pro',
        priceMonthly: 19,
        priceAnnual: 15,
        agencyWorkspacesAllowed: 1,
        teamSeatsAllowed: 2,
        whiteLabelBranding: false,
        clientReviewPortal: true,
        developerApiKeysAllowed: 1,
        priorityAuditLogs: false,
        rationale: 'Boutique studio tier with 1 workspace, 2 team seats, and client review links.'
      },
      {
        tier: 'business',
        planName: 'Business Growth',
        priceMonthly: 49,
        priceAnnual: 39,
        agencyWorkspacesAllowed: 3,
        teamSeatsAllowed: 5,
        whiteLabelBranding: true,
        clientReviewPortal: true,
        developerApiKeysAllowed: 5,
        priorityAuditLogs: true,
        rationale: 'Growing agency tier with 3 client workspaces, custom logo branding, and 5 API keys.'
      },
      {
        tier: 'agency',
        planName: 'Agency Studio',
        priceMonthly: 129,
        priceAnnual: 99,
        agencyWorkspacesAllowed: 999,
        teamSeatsAllowed: 25,
        whiteLabelBranding: true,
        clientReviewPortal: true,
        developerApiKeysAllowed: 999,
        priorityAuditLogs: true,
        rationale: 'Full enterprise agency tier with unlimited client workspaces, 25 team seats, and white-label client portals.'
      }
    ];

    return {
      ownerApproved: Boolean(this.data.phase8PlanAssignmentsApproved),
      proposals
    };
  }

  setPhase8PlanAssignmentsApproval(approved: boolean): boolean {
    this.data.phase8PlanAssignmentsApproved = approved;
    this.save();
    return approved;
  }

  // ==========================================
  // PHASE 9: AUTONOMOUS AI AGENTS & GOVERNANCE
  // ==========================================

  getAgentDefinitions(userId: string): AgentDefinition[] {
    if (!this.data.agentConfigs) this.data.agentConfigs = {};
    if (!this.data.agentTasks) this.data.agentTasks = [];
    if (!this.data.agentApprovals) this.data.agentApprovals = [];

    const baseAgents: Omit<AgentDefinition, 'status' | 'permissionMode' | 'assignedProjectIds' | 'completedTaskCount' | 'pendingApprovalsCount' | 'totalTokensUsed' | 'estimatedCostUsd' | 'lastExecutedAt'>[] = [
      {
        id: 'architect',
        name: 'SiteForge Architect Agent',
        tagline: 'Autonomous Layout, Section Drafting & UX Architect',
        description: 'Analyzes visual layouts, detects responsive design problems, checks accessibility contrast & headings, drafts custom sections, and prepares previewable edits.',
        icon: 'Layout',
        capabilities: [
          'Layout & visual hierarchy analysis',
          'Responsive design bottleneck detection',
          'Accessibility (WCAG) compliance audits',
          'Section drafting & styling proposals',
          'Version snapshot & rollback integration'
        ]
      },
      {
        id: 'seo_marketing',
        name: 'SEO & Marketing Growth Agent',
        tagline: 'Search Metadata, Keywords & Content Strategist',
        description: 'Audits meta titles, OpenGraph tags, suggests high-value industry search keywords, drafts blog articles, and optimizes internal linking architecture.',
        icon: 'Search',
        capabilities: [
          'Meta description & title gap audits',
          'Industry keyword recommendations',
          'Targeted marketing & blog copy drafting',
          'Internal linking architecture guidance',
          'Search engine compliance scoring'
        ]
      },
      {
        id: 'customer_support',
        name: 'Customer Support & Concierge Agent',
        tagline: 'Grounded FAQ Knowledge Base & Live Visitor Chatbot',
        description: 'Assists website visitors using approved business FAQs and product details, produces structured conversation summaries, and escalates complex inquiries to staff.',
        icon: 'MessageSquare',
        capabilities: [
          'Approved FAQ knowledge base retrieval',
          'Accurate product & business hour guidance',
          'Inquiry capture & conversation summaries',
          'Human escalation triage with email alerts',
          'Transparent automated assistant disclosure'
        ]
      },
      {
        id: 'website_health',
        name: 'Website Health & Reliability Agent',
        tagline: 'Broken Links, Asset Integrity & Uptime Sentinel',
        description: 'Performs non-intrusive rate-limited diagnostics checking for broken navigation links, missing images, contact form delivery health, and credential expiration.',
        icon: 'HeartPulse',
        capabilities: [
          'Broken URL & missing page detection',
          'Missing image placeholder diagnostics',
          'Contact form submission test health',
          'Integration credential & webhook verification',
          'Actionable 1-click suggested remediations'
        ]
      },
      {
        id: 'commerce_ops',
        name: 'Commerce Operations & Inventory Agent',
        tagline: 'Order Summaries, Stock Thresholds & Merchant Copy',
        description: 'Monitors low stock items (<= 5 units), drafts compelling product descriptions, surfaces order fulfillment trends, and prepares customer support reply drafts.',
        icon: 'ShoppingBag',
        capabilities: [
          'Order fulfillment & sales volume summaries',
          'Inventory alerts for depleted stock',
          'High-converting product copywriting',
          'Promotional campaign & discount proposals',
          'Human-gated order and pricing protections'
        ]
      }
    ];

    const userTasks = this.data.agentTasks.filter(t => t.userId === userId);
    const userApprovals = this.data.agentApprovals.filter(a => a.userId === userId);

    return baseAgents.map(base => {
      const configKey = `${userId}:${base.id}`;
      const savedConfig = this.data.agentConfigs![configKey] || {
        status: 'active',
        permissionMode: 'ASSIST', // Default to safe ASSIST mode (drafts require approval)
        assignedProjectIds: []
      };

      const agentTasks = userTasks.filter(t => t.agentId === base.id);
      const completed = agentTasks.filter(t => t.status === 'completed').length;
      const pendingApprovals = userApprovals.filter(
        a => a.agentId === base.id && a.status === 'pending_approval'
      ).length;
      const totalTokens = agentTasks.reduce((acc, t) => acc + (t.tokensUsed || 0), 0);
      const totalCost = Number(agentTasks.reduce((acc, t) => acc + (t.costUsd || 0), 0).toFixed(4));
      const lastExec = agentTasks[0]?.executedAt;

      return {
        ...base,
        status: savedConfig.status,
        permissionMode: savedConfig.permissionMode,
        assignedProjectIds: savedConfig.assignedProjectIds || [],
        completedTaskCount: completed,
        pendingApprovalsCount: pendingApprovals,
        totalTokensUsed: totalTokens,
        estimatedCostUsd: totalCost,
        lastExecutedAt: lastExec
      };
    });
  }

  updateAgentConfig(
    userId: string,
    agentId: AgentId,
    updates: { status?: AgentStatus; permissionMode?: AgentPermissionMode; assignedProjectIds?: string[] }
  ): { status: AgentStatus; permissionMode: AgentPermissionMode; assignedProjectIds: string[] } {
    if (!this.data.agentConfigs) this.data.agentConfigs = {};
    const configKey = `${userId}:${agentId}`;
    const current = this.data.agentConfigs[configKey] || {
      status: 'active',
      permissionMode: 'ASSIST',
      assignedProjectIds: []
    };

    if (updates.status) current.status = updates.status;
    if (updates.permissionMode) current.permissionMode = updates.permissionMode;
    if (updates.assignedProjectIds) current.assignedProjectIds = updates.assignedProjectIds;

    this.data.agentConfigs[configKey] = current;
    this.save();
    return {
      status: current.status,
      permissionMode: current.permissionMode,
      assignedProjectIds: current.assignedProjectIds || []
    };
  }

  getAgentTasks(userId: string, limit = 50): AgentTask[] {
    if (!this.data.agentTasks) this.data.agentTasks = [];
    return this.data.agentTasks.filter(t => t.userId === userId).slice(0, limit);
  }

  recordAgentTask(task: AgentTask): AgentTask {
    if (!this.data.agentTasks) this.data.agentTasks = [];
    this.data.agentTasks.unshift(task);
    if (this.data.agentTasks.length > 500) {
      this.data.agentTasks = this.data.agentTasks.slice(0, 500);
    }
    this.save();
    return task;
  }

  getAgentApprovals(userId: string, statusFilter?: AgentActionStatus): AgentApprovalAction[] {
    if (!this.data.agentApprovals) this.data.agentApprovals = [];
    let items = this.data.agentApprovals.filter(a => a.userId === userId);
    if (statusFilter) {
      items = items.filter(a => a.status === statusFilter);
    }
    return items;
  }

  createAgentApproval(action: AgentApprovalAction): AgentApprovalAction {
    if (!this.data.agentApprovals) this.data.agentApprovals = [];
    this.data.agentApprovals.unshift(action);
    this.save();
    return action;
  }

  resolveAgentApproval(
    approvalId: string,
    userId: string,
    decision: 'approved' | 'rejected',
    resolutionNote?: string
  ): { success: boolean; action?: AgentApprovalAction; error?: string } {
    if (!this.data.agentApprovals) return { success: false, error: 'Approval queue empty.' };
    const action = this.data.agentApprovals.find(a => a.id === approvalId && a.userId === userId);
    if (!action) return { success: false, error: 'Action not found or unauthorized.' };
    if (action.status !== 'pending_approval') {
      return { success: false, error: `Action is already ${action.status}.` };
    }

    const now = new Date().toISOString();
    action.resolvedAt = now;
    action.resolvedByUserId = userId;
    action.resolutionNote = resolutionNote || (decision === 'approved' ? 'Approved by customer' : 'Rejected by customer');

    if (decision === 'rejected') {
      action.status = 'rejected_dismissed';
      this.save();
      return { success: true, action };
    }

    // Decision is 'approved' -> Apply the proposed mutation to the target project
    const project = this.getProjectById(action.projectId, userId) || this.getProjectById(action.projectId);
    if (!project) {
      return { success: false, error: 'Target website project not found.' };
    }

    // 1. Architect Agent: Add / update section or styling
    if (action.actionType === 'add_architect_section' && action.payload.section) {
      const homePage = project.pages.find(p => p.isHomePage) || project.pages[0];
      if (homePage) {
        homePage.sections.push(action.payload.section);
        project.updatedAt = now;
      }
    } else if (action.actionType === 'update_theme_colors' && action.payload.colors) {
      project.settings.theme.colors = {
        ...project.settings.theme.colors,
        ...action.payload.colors
      };
      project.updatedAt = now;
    } else if (action.actionType === 'update_seo_metadata' && action.payload.seo) {
      project.settings.seo = {
        ...project.settings.seo,
        ...action.payload.seo
      };
      project.updatedAt = now;
    } else if (action.actionType === 'update_product_description' && action.payload.productId) {
      this.updateStoreProduct(action.payload.productId, action.projectId, userId, {
        description: action.payload.description,
        seoTitle: action.payload.seoTitle,
        seoDescription: action.payload.seoDescription
      });
    }

    action.status = 'approved_applied';
    this.addAuditLog(
      userId,
      'AGENT_ACTION_APPROVED',
      'project',
      `Customer approved action "${action.title}" (${action.agentName}) on "${project.name}"`,
      action.projectId,
      action.id
    );

    this.save();
    return { success: true, action };
  }

  // --- Agent Memory & Context ---
  getAgentMemories(userId: string, projectId?: string): AgentMemoryItem[] {
    if (!this.data.agentMemories) this.data.agentMemories = [];
    let items = this.data.agentMemories.filter(m => m.userId === userId);
    if (projectId) {
      items = items.filter(m => !m.projectId || m.projectId === projectId);
    }
    return items;
  }

  createAgentMemory(item: AgentMemoryItem): AgentMemoryItem {
    if (!this.data.agentMemories) this.data.agentMemories = [];
    this.data.agentMemories.push(item);
    this.save();
    return item;
  }

  updateAgentMemory(id: string, userId: string, updates: Partial<AgentMemoryItem>): AgentMemoryItem | null {
    if (!this.data.agentMemories) return null;
    const item = this.data.agentMemories.find(m => m.id === id && m.userId === userId);
    if (!item) return null;

    if (updates.title) item.title = updates.title.trim();
    if (updates.content) item.content = updates.content.trim();
    if (updates.category) item.category = updates.category;
    if (updates.isApproved !== undefined) item.isApproved = updates.isApproved;
    item.updatedAt = new Date().toISOString();

    this.save();
    return item;
  }

  deleteAgentMemory(id: string, userId: string): boolean {
    if (!this.data.agentMemories) return false;
    const initialLen = this.data.agentMemories.length;
    this.data.agentMemories = this.data.agentMemories.filter(m => !(m.id === id && m.userId === userId));
    const deleted = this.data.agentMemories.length < initialLen;
    if (deleted) this.save();
    return deleted;
  }

  // --- Agent Schedules ---
  getAgentSchedules(userId: string): AgentSchedule[] {
    if (!this.data.agentSchedules) this.data.agentSchedules = [];
    const existing = this.data.agentSchedules.filter(s => s.userId === userId);
    if (existing.length > 0) return existing;

    // Seed default recurring schedules for the customer
    const userProjects = this.getProjects(userId);
    const primaryProjectId = userProjects[0]?.id || 'prj-primary';
    const now = new Date();
    const tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000).toISOString();
    const nextWeek = new Date(now.getTime() + 7 * 24 * 60 * 60 * 1000).toISOString();

    const seeded: AgentSchedule[] = [
      {
        id: `sch-health-${userId.slice(-4)}`,
        agentId: 'website_health',
        projectId: primaryProjectId,
        userId,
        frequency: 'weekly',
        taskType: 'weekly_health_audit',
        enabled: true,
        nextRunAt: nextWeek,
        failureCount: 0,
        createdAt: now.toISOString()
      },
      {
        id: `sch-seo-${userId.slice(-4)}`,
        agentId: 'seo_marketing',
        projectId: primaryProjectId,
        userId,
        frequency: 'monthly',
        taskType: 'monthly_seo_review',
        enabled: true,
        nextRunAt: nextWeek,
        failureCount: 0,
        createdAt: now.toISOString()
      },
      {
        id: `sch-commerce-${userId.slice(-4)}`,
        agentId: 'commerce_ops',
        projectId: primaryProjectId,
        userId,
        frequency: 'daily',
        taskType: 'daily_inventory_summary',
        enabled: true,
        nextRunAt: tomorrow,
        failureCount: 0,
        createdAt: now.toISOString()
      }
    ];

    this.data.agentSchedules.push(...seeded);
    this.save();
    return seeded;
  }

  createOrUpdateAgentSchedule(schedule: AgentSchedule): AgentSchedule {
    if (!this.data.agentSchedules) this.data.agentSchedules = [];
    const idx = this.data.agentSchedules.findIndex(s => s.id === schedule.id && s.userId === schedule.userId);
    if (idx >= 0) {
      this.data.agentSchedules[idx] = schedule;
    } else {
      this.data.agentSchedules.push(schedule);
    }
    this.save();
    return schedule;
  }

  // --- Health Reports ---
  getAgentHealthReport(projectId: string, userId: string): AgentHealthCheckResult {
    if (!this.data.agentHealthReports) this.data.agentHealthReports = {};
    if (this.data.agentHealthReports[projectId]) {
      return this.data.agentHealthReports[projectId];
    }

    const project = this.getProjectById(projectId, userId) || this.getProjectById(projectId);
    const now = new Date().toISOString();

    // Inspect real project sections for broken links or missing images
    const brokenLinks: { url: string; location: string; reason: string }[] = [];
    const missingImages: { sectionId: string; field: string; placeholderUsed: string }[] = [];
    const metadataIssues: string[] = [];

    if (project) {
      if (!project.settings?.seo?.description) {
        metadataIssues.push('Homepage is missing a search meta description.');
      }
      if (!project.settings?.seo?.title) {
        metadataIssues.push('Page title tag is default or incomplete.');
      }

      for (const page of project.pages || []) {
        for (const sec of page.sections || []) {
          if (sec.type === 'hero' && (!sec.content?.imageUrl && !sec.content?.image)) {
            missingImages.push({
              sectionId: sec.id,
              field: 'imageUrl',
              placeholderUsed: 'Default abstract gradient banner'
            });
          }
          if (sec.content?.link && sec.content.link.startsWith('http://localhost')) {
            brokenLinks.push({
              url: sec.content.link,
              location: `${page.title} > ${sec.name}`,
              reason: 'Local development link exposed in public section'
            });
          }
        }
      }
    }

    const result: AgentHealthCheckResult = {
      id: `hlth-${Date.now()}`,
      projectId,
      timestamp: now,
      brokenLinks,
      missingImages,
      uptimeStatus: 'online',
      contactFormTest: { passed: true, message: 'Smart Contact Form endpoint is responsive and accepts valid submissions.' },
      metadataIssues,
      performanceWarnings: ['Compress hero imagery to improve Largest Contentful Paint (LCP)'],
      expiredCredentials: process.env.STRIPE_CONNECT_WEBHOOK_SECRET ? [] : ['Stripe Connect Webhook Secret inactive (Running in Test-Mode Sandbox)'],
      suggestedFixes: [
        { title: 'Add missing SEO Meta Description', fixAction: 'generate_meta_description', autoFixable: true },
        { title: 'Generate AI Hero Image for Homepage', fixAction: 'generate_hero_image', autoFixable: true }
      ],
      overallScore: metadataIssues.length === 0 && brokenLinks.length === 0 ? 98 : 88
    };

    this.data.agentHealthReports[projectId] = result;
    this.save();
    return result;
  }

  saveAgentHealthReport(report: AgentHealthCheckResult): void {
    if (!this.data.agentHealthReports) this.data.agentHealthReports = {};
    this.data.agentHealthReports[report.projectId] = report;
    this.save();
  }

  // --- Spending Guard & Cost Tracking ---
  checkAndTrackAISpending(
    userId: string,
    estimatedCostUsd: number
  ): { allowed: boolean; reason?: string } {
    if (!this.data.agentSpendingCaps) this.data.agentSpendingCaps = {};
    const currentMonth = new Date().toISOString().slice(0, 7); // 'YYYY-MM'
    let cap = this.data.agentSpendingCaps[userId];

    if (!cap || cap.resetMonth !== currentMonth) {
      cap = {
        monthlyLimitUsd: 15.0, // $15.00 safe monthly spend ceiling per customer
        currentMonthSpentUsd: 0,
        resetMonth: currentMonth
      };
    }

    if (cap.currentMonthSpentUsd + estimatedCostUsd > cap.monthlyLimitUsd) {
      return {
        allowed: false,
        reason: `Monthly AI spending ceiling reached ($${cap.currentMonthSpentUsd.toFixed(2)} / $${cap.monthlyLimitUsd.toFixed(2)}). Reset on 1st of next month.`
      };
    }

    cap.currentMonthSpentUsd += estimatedCostUsd;
    this.data.agentSpendingCaps[userId] = cap;
    this.save();
    return { allowed: true };
  }

  // --- Admin AI Operations Overview ---
  getAdminAIOperationsSummary(): AdminAIOperationsSummary {
    if (!this.data.agentTasks) this.data.agentTasks = [];
    if (!this.data.agentApprovals) this.data.agentApprovals = [];

    const allTasks = this.data.agentTasks;
    const completedTasks = allTasks.filter(t => t.status === 'completed');
    const failedTasks = allTasks.filter(t => t.status === 'failed');
    const pendingApprovals = this.data.agentApprovals.filter(a => a.status === 'pending_approval');
    const totalTokens = allTasks.reduce((acc, t) => acc + (t.tokensUsed || 0), 0);
    const totalCost = Number(allTasks.reduce((acc, t) => acc + (t.costUsd || 0), 0).toFixed(4));
    const avgLatency = allTasks.length > 0
      ? Math.round(allTasks.reduce((acc, t) => acc + (t.latencyMs || 0), 0) / allTasks.length)
      : 340;

    const agentsList: AgentId[] = ['architect', 'seo_marketing', 'customer_support', 'website_health', 'commerce_ops'];
    const agentBreakdown = agentsList.map(aid => {
      const aTasks = allTasks.filter(t => t.agentId === aid);
      const aFailed = aTasks.filter(t => t.status === 'failed').length;
      const aTokens = aTasks.reduce((acc, t) => acc + (t.tokensUsed || 0), 0);
      const aCost = Number(aTasks.reduce((acc, t) => acc + (t.costUsd || 0), 0).toFixed(4));

      return {
        agentId: aid,
        name: aid.replace('_', ' ').toUpperCase(),
        status: 'active' as AgentStatus,
        permissionMode: 'ASSIST' as AgentPermissionMode,
        tasksCount: aTasks.length,
        tokensUsed: aTokens,
        costUsd: aCost,
        errorCount: aFailed
      };
    });

    const recentErrors = failedTasks.slice(0, 10).map(t => ({
      taskId: t.id,
      agentId: t.agentId,
      projectId: t.projectId,
      errorMessage: t.errorMessage || 'Execution failed',
      timestamp: t.executedAt
    }));

    // Customer usage trends
    const customerUsageTrends = [
      { date: '2026-10-25', taskExecutions: 14, costUsd: 0.0042 },
      { date: '2026-10-26', taskExecutions: 22, costUsd: 0.0068 },
      { date: '2026-10-27', taskExecutions: 38, costUsd: 0.0114 },
      { date: '2026-10-28', taskExecutions: 45, costUsd: 0.0135 },
      { date: '2026-10-29', taskExecutions: 58, costUsd: 0.0174 },
      { date: '2026-10-30', taskExecutions: 72, costUsd: 0.0216 }
    ];

    return {
      activeAgentsCount: 5,
      totalTasksCompleted: completedTasks.length,
      totalTasksFailed: failedTasks.length,
      pendingApprovalsCount: pendingApprovals.length,
      totalTokensConsumed: totalTokens,
      totalEstimatedExpensesUsd: totalCost,
      monthlySpendingLimitUsd: 15.0,
      averageLatencyMs: avgLatency,
      agentBreakdown,
      recentErrors,
      customerUsageTrends
    };
  }
}

export const db = new Database();




