/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export type ViewportMode = 'desktop' | 'tablet' | 'mobile';

export type SectionType =
  | 'navigation'
  | 'hero'
  | 'features'
  | 'showcase'
  | 'stats'
  | 'testimonials'
  | 'pricing'
  | 'team'
  | 'faq'
  | 'contact'
  | 'cta'
  | 'footer'
  | 'ecommerce_catalog'
  | 'product_detail'
  | 'collections_grid'
  | 'shopping_cart'
  | 'shipping_returns'
  | 'appointment_booking';

export interface ThemeColors {
  primary: string;
  secondary: string;
  accent: string;
  background: string;
  surface: string;
  text: string;
  muted: string;
}

export const PALETTE_MAP: Record<string, ThemeColors> = {
  'midnight-gold': {
    primary: '#E2D9D2',
    secondary: '#8B5CF6',
    accent: '#D4AF37',
    background: '#080B16',
    surface: '#12162A',
    text: '#F8F9FC',
    muted: '#8E99AF'
  },
  'violet-lavender': {
    primary: '#C084FC',
    secondary: '#A855F7',
    accent: '#F3E5AB',
    background: '#0C0A1D',
    surface: '#1A163B',
    text: '#FAF5FF',
    muted: '#9E94B8'
  },
  'emerald-sanctuary': {
    primary: '#34D399',
    secondary: '#10B981',
    accent: '#FDE68A',
    background: '#070F0B',
    surface: '#10241A',
    text: '#F3FBF7',
    muted: '#8AA694'
  },
  'cyber-cyan': {
    primary: '#38BDF8',
    secondary: '#818CF8',
    accent: '#FACC15',
    background: '#080D1A',
    surface: '#101B33',
    text: '#F8FAFC',
    muted: '#8CA0C0'
  },
  'warm-linen': {
    primary: '#D97706',
    secondary: '#B45309',
    accent: '#E5C378',
    background: '#0C0A09',
    surface: '#1C1917',
    text: '#FAFAF9',
    muted: '#A8A29E'
  }
};

export interface ProjectTheme {
  fontFamily: string;
  displayFont: string;
  colors: ThemeColors;
  radius: 'none' | 'sm' | 'md' | 'lg' | 'full';
  mode: 'dark' | 'light';
}

export interface ProjectSEO {
  title: string;
  description: string;
  keywords: string;
  ogImage?: string;
  author?: string;
}

export interface SectionStyles {
  paddingY?: 'compact' | 'normal' | 'spacious';
  background?: string;
  textColor?: string;
  accentColor?: string;
  alignment?: 'left' | 'center' | 'right';
  containerWidth?: 'narrow' | 'standard' | 'wide' | 'full';
}

export interface Section {
  id: string;
  type: SectionType;
  name: string;
  variant: string;
  content: Record<string, any>;
  styles: SectionStyles;
}

export interface Page {
  id: string;
  title: string;
  slug: string;
  path: string;
  isHomePage: boolean;
  metaDescription?: string;
  sections: Section[];
}

export interface ProjectSettings {
  theme: ProjectTheme;
  seo: ProjectSEO;
  customDomain?: string;
  publishedUrl?: string;
  isPublished?: boolean;
}

export type ProjectBuilderType = 'website' | 'web_application';

export interface ProjectSourceFile {
  path: string;
  name: string;
  language: 'tsx' | 'ts' | 'css' | 'html' | 'json' | 'md';
  content: string;
  description?: string;
  updatedAt: string;
}

export interface CodeVersionSnapshot {
  id: string;
  versionNumber: number;
  label: string;
  prompt?: string;
  summary: string;
  changedFiles: string[];
  files: ProjectSourceFile[];
  createdAt: string;
}

export interface AICodeEditMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  timestamp: string;
  changedFiles?: string[];
  versionId?: string;
  modeUsed?: 'gemini_api' | 'domain_compiler';
  error?: string;
}

export interface ProjectDeploymentConfig {
  hostingMode: 'self_hosted_export' | 'siteforge_optional_cloud';
  framework: 'vite-react-ts-tailwind';
  buildCommand: string;
  installCommand: string;
  outputDirectory: string;
  nodeVersion: string;
  ownershipStatus: 'full_customer_ownership';
  optionalManagedHostingStatus: 'prepared_not_provisioned' | 'configured';
  lastExportedAt?: string;
}

export interface SandboxCompileResult {
  success: boolean;
  bundledCode?: string;
  srcDoc?: string;
  errors: {
    file: string;
    line?: number;
    column?: number;
    message: string;
  }[];
  compiledAt: string;
}

export interface Project {
  id: string;
  userId: string;
  name: string;
  slug: string;
  description: string;
  industry: string;
  thumbnail: string;
  status: 'draft' | 'published' | 'archived';
  createdAt: string;
  updatedAt: string;
  settings: ProjectSettings;
  pages: Page[];
  workspaceId?: string;
  clientId?: string;
  approvalStatus?: 'draft' | 'in_review' | 'changes_requested' | 'approved' | 'published';
  reviewToken?: string;
  // Multi-File React + TypeScript + Tailwind Code Engine Fields
  projectType?: ProjectBuilderType;
  prompt?: string;
  files?: ProjectSourceFile[];
  codeVersions?: CodeVersionSnapshot[];
  aiChatHistory?: AICodeEditMessage[];
  deploymentConfig?: ProjectDeploymentConfig;
  lastGenerationEngine?: 'gemini_api' | 'domain_compiler';
}

export type UserTier = 'free' | 'starter' | 'pro' | 'business' | 'creator' | 'agency';

export type SubscriptionBillingStatus =
  | 'active'
  | 'trial'
  | 'past_due'
  | 'canceled'
  | 'incomplete'
  | 'unpaid';

export interface User {
  id: string;
  name: string;
  email: string;
  role: 'user' | 'admin' | 'creator';
  tier: UserTier;
  avatar?: string;
  credits: number;
  isEmailVerified: boolean;
  subscriptionStatus: SubscriptionBillingStatus;
  projectLimit: number;
  monthlyAiCredits: number;
  aiCreditsUsed: number;
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;
  stripePriceId?: string;
  billingPeriodStart?: string;
  billingPeriodEnd?: string;
  createdAt?: string;
}

export interface CustomerSubscriptionRecord {
  id: string;
  userId: string;
  userEmail: string;
  stripeCustomerId: string;
  stripeSubscriptionId: string;
  stripePriceId: string;
  tier: UserTier;
  subscriptionStatus: SubscriptionBillingStatus;
  monthlyAiCredits: number;
  creditsRemaining: number;
  billingPeriodStart: string;
  billingPeriodEnd: string;
  cancelAtPeriodEnd: boolean;
  livemode: boolean;
  lastStripeEventId: string;
  updatedAt: string;
}

export interface ProcessedStripeWebhookEvent {
  eventId: string;
  eventType: string;
  livemode: boolean;
  processedAt: string;
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;
  userId?: string;
  status: 'processed' | 'ignored';
  summary: string;
}

export interface AuditLog {
  id: string;
  userId: string;
  userEmail: string;
  action: string;
  resourceType: 'project' | 'page' | 'subscription' | 'auth';
  resourceId?: string;
  resourceName?: string;
  details: string;
  timestamp: string;
  ipAddress?: string;
}

export interface AIGenerationParams {
  name?: string;
  description?: string;
  industry?: string;
  style?: string;
  colorPalette?: string;
  pages?: string[];
  websiteType?: string;
  projectType?: ProjectBuilderType;
  prompt?: string;
  mode?: 'ai' | 'demo';
  templatePreset?: string;
}

export interface RegenerateSectionParams {
  projectId?: string;
  sectionId: string;
  sectionType: SectionType;
  prompt?: string;
  industry?: string;
  mode?: 'ai' | 'demo';
  currentContent: Record<string, any>;
}

export interface SubscriptionTier {
  id: 'free' | 'creator' | 'business' | 'agency';
  name: string;
  priceMonthly: number;
  priceAnnual: number;
  description: string;
  badge?: string;
  features: string[];
  limits: {
    websites: number;
    aiCredits: number;
    customDomains: number;
    codeExport: boolean;
    analytics: boolean;
    prioritySupport: boolean;
  };
}

export type MediaAspectRatio = '1:1' | '16:9' | '9:16' | '4:3' | '3:4';
export type ImageStylePreset = 'photorealistic' | 'cinematic' | 'illustration' | '3d-render' | 'minimalist';
export type MediaSource = 'ai-generated' | 'uploaded' | 'sample';

export interface ImageCropSettings {
  aspectRatio: MediaAspectRatio | 'auto';
  objectFit: 'cover' | 'contain' | 'fill';
  position: 'center' | 'top' | 'bottom' | 'left' | 'right';
}

export interface MediaItem {
  id: string;
  userId: string;
  projectId?: string;
  url: string;
  filename: string;
  mimeType: string;
  size: number;
  prompt?: string;
  style?: ImageStylePreset | string;
  aspectRatio: MediaAspectRatio;
  source: MediaSource;
  altText: string;
  createdAt: string;
  width?: number;
  height?: number;
  sectionType?: string;
}

export interface GenerateImageRequest {
  prompt: string;
  style?: ImageStylePreset;
  aspectRatio?: MediaAspectRatio;
  projectId?: string;
  sectionType?: string;
  industry?: string;
  mode?: 'ai' | 'demo';
}

export type AppView =
  | 'landing'
  | 'dashboard'
  | 'editor'
  | 'preview'
  | 'generator'
  | 'solutions'
  | 'help';

export type AudienceSlug =
  | 'small-businesses'
  | 'online-stores'
  | 'content-creators'
  | 'freelancers'
  | 'portfolios'
  | 'agencies';

export interface WaitlistEntry {
  id: string;
  email: string;
  name?: string;
  audienceSegment?: string;
  consentAccepted: boolean;
  consentTimestamp: string;
  createdAt: string;
}

export type AnalyticsEventType =
  | 'page_visit'
  | 'user_registered'
  | 'demo_used'
  | 'website_generated'
  | 'pricing_visit'
  | 'checkout_started'
  | 'paid_subscription_confirmed';

export interface AnalyticsEvent {
  id: string;
  eventType: AnalyticsEventType;
  path?: string;
  userId?: string;
  metadata?: Record<string, any>;
  timestamp: string;
}

export interface AnalyticsSummary {
  websiteVisitors: number;
  newRegistrations: number;
  demoUsage: number;
  websiteGenerations: number;
  pricingPageVisits: number;
  checkoutStarts: number;
  confirmedPaidSubscriptions: number;
  recentEvents: AnalyticsEvent[];
}

export interface ReferralRecord {
  id: string;
  referrerUserId: string;
  referralCode: string;
  referredEmail?: string;
  eventType: 'click' | 'signup';
  timestamp: string;
}

export interface SupportTicket {
  id: string;
  userId?: string;
  name: string;
  email: string;
  category: string;
  subject: string;
  message: string;
  status: 'open' | 'received';
  createdAt: string;
}

// ----------------- PHASE 6: AI AUTOMATION & INTELLIGENT WEBSITE MANAGEMENT -----------------

export type AssistantOpType =
  | 'update_theme'
  | 'add_section'
  | 'update_section'
  | 'rewrite_page'
  | 'optimize_mobile';

export interface AssistantChangeOp {
  opType: AssistantOpType;
  targetPageSlug?: string;
  targetSectionId?: string;
  sectionType?: SectionType;
  description: string;
  beforeSummary?: string;
  afterSummary: string;
  payload: Record<string, any>;
}

export interface AssistantProposal {
  id: string;
  projectId: string;
  instruction: string;
  summary: string;
  reasoning: string;
  operations: AssistantChangeOp[];
  previewProject: Project;
  modeUsed: 'ai' | 'deterministic';
  createdAt: string;
}

export interface SEOHeadingAnalysis {
  pageTitle: string;
  pageSlug: string;
  h1Count: number;
  h2Count: number;
  status: 'optimal' | 'warning';
  recommendation: string;
}

export interface SEOImageAltSuggestion {
  sectionId: string;
  sectionName: string;
  imageUrl: string;
  currentAlt: string;
  suggestedAlt: string;
}

export interface SEOInternalLinkSuggestion {
  fromPage: string;
  toPage: string;
  suggestedAnchorText: string;
  reason: string;
}

export interface SEOChecklistItem {
  id: string;
  label: string;
  passed: boolean;
  explanation: string;
}

export interface SEOAuditReport {
  projectId: string;
  generatedAt: string;
  overallScore: number;
  suggestedTitle: string;
  suggestedMetaDescription: string;
  suggestedKeywords: string;
  headingAnalysis: SEOHeadingAnalysis[];
  imageAltSuggestions: SEOImageAltSuggestion[];
  internalLinkSuggestions: SEOInternalLinkSuggestion[];
  missingMetadataWarnings: string[];
  contentImprovements: string[];
  checklist: SEOChecklistItem[];
  sitemapXml: string;
  modeUsed: 'ai' | 'deterministic';
  disclaimer: string;
}

export interface ChatbotFAQ {
  id: string;
  question: string;
  answer: string;
}

export interface ChatbotMessage {
  id: string;
  sender: 'visitor' | 'bot';
  text: string;
  timestamp: string;
  usedFallback?: boolean;
}

export interface ChatbotConfig {
  projectId: string;
  userId: string;
  enabled: boolean;
  botName: string;
  welcomeMessage: string;
  brandColor: string;
  businessInfo: string;
  faqs: ChatbotFAQ[];
  knowledgeBase: string;
  fallbackMessage: string;
  privacyNotice: string;
  saveConversationHistory: boolean;
  conversationHistory: ChatbotMessage[];
  usageCount: number;
  updatedAt: string;
}

export interface SmartFormField {
  id: string;
  name: string;
  label: string;
  type: 'text' | 'email' | 'tel' | 'select' | 'textarea';
  required: boolean;
  placeholder?: string;
  options?: string[];
}

export type InquiryCategory =
  | 'Sales Inquiry'
  | 'Customer Support'
  | 'Partnership'
  | 'Booking Request'
  | 'General Inquiry'
  | 'Spam Blocked';

export interface SmartFormConfig {
  id: string;
  projectId: string;
  userId: string;
  formName: string;
  enabled: boolean;
  destinationEmail: string;
  spamProtectionEnabled: boolean;
  autoCategorizeEnabled: boolean;
  routingRules: Record<string, string>;
  fields: SmartFormField[];
  updatedAt: string;
}

export interface SmartFormSubmission {
  id: string;
  projectId: string;
  formId: string;
  data: Record<string, string>;
  category: InquiryCategory;
  routedTo: string;
  status: 'confirmed' | 'flagged_spam';
  createdAt: string;
}

export type ContentStudioType =
  | 'blog_article'
  | 'product_description'
  | 'landing_copy'
  | 'faq_set'
  | 'email_campaign'
  | 'social_caption'
  | 'announcement';

export interface ContentStudioItem {
  id: string;
  userId: string;
  projectId?: string;
  type: ContentStudioType;
  title: string;
  topic: string;
  tone: string;
  length: 'short' | 'medium' | 'long';
  targetAudience: string;
  body: string;
  approvalStatus: 'draft' | 'approved' | 'published';
  approvedAt?: string;
  approvedBy?: string;
  modeUsed: 'ai' | 'deterministic';
  createdAt: string;
  updatedAt: string;
}

export type HealthIssueCategory =
  | 'broken_link'
  | 'missing_image'
  | 'empty_button'
  | 'missing_title'
  | 'missing_alt'
  | 'mobile_layout'
  | 'form_integration'
  | 'performance';

export interface HealthIssue {
  id: string;
  category: HealthIssueCategory;
  severity: 'high' | 'medium' | 'low';
  location: string;
  description: string;
  suggestedFix: string;
  autoFixable: boolean;
  sectionId?: string;
}

export interface WebsiteHealthReport {
  projectId: string;
  scannedAt: string;
  overallScore: number;
  totalChecks: number;
  passedChecks: number;
  issues: HealthIssue[];
  disclaimer: string;
}

export type AutomationTriggerType =
  | 'on_contact_submission'
  | 'on_blog_draft_created'
  | 'on_health_issue_detected'
  | 'on_new_inquiry_categorize';

export type AutomationActionType =
  | 'save_and_notify_owner'
  | 'send_draft_for_approval'
  | 'create_dashboard_alert'
  | 'auto_categorize_and_route';

export interface AutomationRunLog {
  id: string;
  workflowId: string;
  workflowName: string;
  projectId: string;
  userId: string;
  triggerEvent: string;
  status: 'success' | 'failed' | 'retried_success';
  details: string;
  error?: string;
  timestamp: string;
}

export interface AutomationWorkflow {
  id: string;
  userId: string;
  projectId: string;
  name: string;
  description: string;
  trigger: AutomationTriggerType;
  action: AutomationActionType;
  enabled: boolean;
  customerAuthorized: boolean;
  authorizedAt?: string;
  runCount: number;
  lastRunAt?: string;
  lastStatus?: 'success' | 'failed';
  lastError?: string;
  createdAt: string;
}

export interface Phase6Entitlements {
  aiAssistantEnabled: boolean;
  fullSeoAudit: boolean;
  maxChatbotMessagesPerMonth: number;
  maxContentItemsPerMonth: number;
  maxAutomations: number;
  smartFormsExport: boolean;
  healthMonitorAutoFix: boolean;
}

export interface Phase6UsageMetrics {
  userId: string;
  tier: UserTier;
  aiAssistantCalls: number;
  seoAuditsRun: number;
  chatbotResponses: number;
  contentStudioGenerations: number;
  automationRuns: number;
  estimatedApiCostUsd: number;
  entitlements: Phase6Entitlements;
}

// ----------------- PHASE 7: E-COMMERCE, BOOKING, CRM & BUSINESS TOOLS -----------------

export interface ProductVariant {
  id: string;
  name: string;
  sku: string;
  priceCents: number;
  stockQuantity: number;
}

export interface StoreProduct {
  id: string;
  projectId: string;
  userId: string;
  name: string;
  slug: string;
  description: string;
  category: string;
  collectionIds: string[];
  priceCents: number;
  compareAtPriceCents?: number;
  currency: string;
  sku: string;
  stockQuantity: number;
  status: 'active' | 'draft' | 'archived';
  available: boolean;
  images: string[];
  variants: ProductVariant[];
  seoTitle?: string;
  seoDescription?: string;
  isSampleData?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ProductCollection {
  id: string;
  projectId: string;
  userId: string;
  name: string;
  slug: string;
  description: string;
  imageUrl?: string;
  featured: boolean;
  createdAt: string;
}

export interface ShippingRule {
  id: string;
  name: string;
  rateCents: number;
  freeAboveCents?: number;
  estimatedDays: string;
}

export interface DiscountCode {
  id: string;
  code: string;
  type: 'percentage' | 'fixed_cents';
  value: number;
  active: boolean;
  minOrderCents?: number;
}

export interface MerchantStoreSettings {
  projectId: string;
  userId: string;
  storeName: string;
  currency: string;
  taxRatePercent: number;
  shippingRules: ShippingRule[];
  discountCodes: DiscountCode[];
  stripeConnectAccountId?: string;
  stripeConnectVerified: boolean;
  returnPolicy: string;
  shippingPolicy: string;
  updatedAt: string;
}

export interface CartItem {
  productId: string;
  variantId?: string;
  name: string;
  variantName?: string;
  unitPriceCents: number;
  quantity: number;
  imageUrl?: string;
}

export interface CartCalculationResult {
  items: CartItem[];
  subtotalCents: number;
  discountCode?: string;
  discountCents: number;
  shippingMethod: string;
  shippingCents: number;
  taxCents: number;
  totalCents: number;
  currency: string;
}

export interface StoreOrder {
  id: string;
  idempotencyKey: string;
  projectId: string;
  userId: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  shippingAddress: string;
  items: CartItem[];
  subtotalCents: number;
  discountCode?: string;
  discountCents: number;
  shippingMethod: string;
  shippingCents: number;
  taxCents: number;
  totalCents: number;
  currency: string;
  paymentMode: 'stripe_connect_live' | 'sandbox_test_mode';
  paymentStatus: 'paid_verified' | 'sandbox_test_completed' | 'refund_pending_approval' | 'refunded';
  fulfillmentStatus: 'unfulfilled' | 'processing' | 'shipped' | 'completed' | 'canceled';
  createdAt: string;
}

export interface BookingServiceItem {
  id: string;
  projectId: string;
  userId: string;
  name: string;
  description: string;
  durationMinutes: number;
  priceCents: number;
  currency: string;
  active: boolean;
  bufferMinutes: number;
}

export interface BookingAvailabilityRule {
  dayOfWeek: number; // 0=Sun .. 6=Sat
  dayLabel: string;
  enabled: boolean;
  startTime: string; // "09:00"
  endTime: string; // "17:00"
}

export interface BookingConfig {
  projectId: string;
  userId: string;
  timezone: string;
  cancellationPolicy: string;
  calendarIntegrationProvider: 'none' | 'google_calendar' | 'ical';
  calendarConnected: boolean;
  availabilityRules: BookingAvailabilityRule[];
  services: BookingServiceItem[];
  updatedAt: string;
}

export interface AppointmentBooking {
  id: string;
  projectId: string;
  userId: string;
  serviceId: string;
  serviceName: string;
  durationMinutes: number;
  priceCents: number;
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM
  endTime: string; // HH:MM
  timezone: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  notes?: string;
  status: 'confirmed' | 'canceled' | 'completed';
  cancellationReason?: string;
  createdAt: string;
}

export interface MerchantCustomer {
  id: string;
  projectId: string;
  userId: string;
  name: string;
  email: string;
  phone?: string;
  contactPreferences: {
    emailMarketing: boolean;
    smsReminders: boolean;
  };
  orderIds: string[];
  appointmentIds: string[];
  inquiryIds: string[];
  verifiedSpentCents: number;
  sandboxTestSpentCents: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type BusinessAssistantTaskType =
  | 'product_description'
  | 'organize_collections'
  | 'promo_campaign'
  | 'store_seo'
  | 'missing_product_info'
  | 'sales_summary'
  | 'inventory_improvements';

export interface BusinessAssistantAction {
  actionType: 'update_product_description' | 'update_product_price' | 'publish_product' | 'create_collection' | 'update_store_seo' | 'advisory_report';
  targetId?: string;
  description: string;
  requiresMerchantApproval: boolean;
  payload: Record<string, any>;
}

export interface BusinessAssistantProposal {
  id: string;
  projectId: string;
  userId: string;
  taskType: BusinessAssistantTaskType;
  title: string;
  summary: string;
  contentBody: string;
  proposedActions: BusinessAssistantAction[];
  status: 'pending_approval' | 'approved_applied' | 'dismissed';
  modeUsed: 'ai' | 'deterministic';
  createdAt: string;
  approvedAt?: string;
}

export interface Phase7PlanAssignmentProposal {
  tier: 'free' | 'creator' | 'business' | 'agency';
  planName: string;
  priceMonthly: number;
  priceAnnual: number;
  onlineStoreIncluded: boolean;
  maxProducts: number;
  appointmentBookingIncluded: boolean;
  maxBookingServices: number;
  advancedBusinessTools: boolean;
  aiBusinessAssistant: boolean;
  rationale: string;
}

// ==========================================
// PHASE 8: AGENCY, ENTERPRISE & WHITE-LABEL
// ==========================================

export type AgencyRole =
  | 'agency_owner'
  | 'administrator'
  | 'designer'
  | 'content_editor'
  | 'client_reviewer'
  | 'billing_manager';

export type AgencyPermission =
  | 'manage_workspace'
  | 'manage_team'
  | 'manage_clients'
  | 'manage_projects'
  | 'edit_content'
  | 'review_projects'
  | 'approve_publishing'
  | 'manage_billing'
  | 'manage_api_keys'
  | 'view_analytics';

export interface AgencyWhiteLabelConfig {
  enabled: boolean;
  businessName: string;
  logoUrl?: string;
  primaryColor?: string;
  accentColor?: string;
  clientPortalTitle?: string;
  clientPortalTagline?: string;
  hideSiteforgeBranding: boolean;
  emailTemplateHeader?: string;
  customDomainStatus: 'not_configured' | 'pending_dns' | 'verified';
  customDomain?: string;
}

export interface AgencyWorkspace {
  id: string;
  ownerUserId: string;
  name: string;
  slug: string;
  tier: 'starter' | 'growth' | 'agency_studio' | 'enterprise';
  whiteLabel: AgencyWhiteLabelConfig;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceClient {
  id: string;
  workspaceId: string;
  name: string;
  company: string;
  email: string;
  phone?: string;
  portalAccessEnabled: boolean;
  portalAccessCode: string;
  status: 'active' | 'onboarding' | 'archived';
  projectIds: string[];
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface WorkspaceTeamMember {
  id: string;
  workspaceId: string;
  userId?: string;
  email: string;
  name: string;
  role: AgencyRole;
  status: 'pending' | 'accepted' | 'declined';
  inviteToken: string;
  invitedByUserId: string;
  assignedClientIds?: string[];
  createdAt: string;
  acceptedAt?: string;
}

export interface WorkspaceReviewComment {
  id: string;
  projectId: string;
  workspaceId: string;
  pageId?: string;
  sectionId?: string;
  authorName: string;
  authorEmail: string;
  authorRole: string;
  comment: string;
  resolved: boolean;
  createdAt: string;
}

export interface RevisionRequest {
  id: string;
  projectId: string;
  workspaceId: string;
  title: string;
  description: string;
  requestedBy: string;
  requestedByEmail: string;
  status: 'pending' | 'in_progress' | 'completed' | 'rejected';
  createdAt: string;
  resolvedAt?: string;
}

export interface ProjectSnapshot {
  id: string;
  projectId: string;
  workspaceId: string;
  name: string;
  snapshotDate: string;
  createdBy: string;
  pages: Page[];
  settings: ProjectSettings;
}

export interface AgencyApiKey {
  id: string;
  workspaceId: string;
  userId: string;
  name: string;
  keyPrefix: string;
  maskedKey: string;
  rawKey?: string; // only provided on initial creation
  hashedKey: string;
  scopes: string[];
  rateLimitPerMin: number;
  requestCount: number;
  status: 'active' | 'revoked';
  lastUsedAt?: string;
  createdAt: string;
}

export interface AgencyAuditLog {
  id: string;
  workspaceId: string;
  userId: string;
  userEmail: string;
  userRole: string;
  action: string;
  resourceType: string;
  resourceId: string;
  details: string;
  ipAddress?: string;
  timestamp: string;
}

export interface AgencyAnalyticsSummary {
  workspaceId: string;
  workspaceName: string;
  clientCount: number;
  projectCount: number;
  publishedCount: number;
  inReviewCount: number;
  teamMemberCount: number;
  activeApiKeysCount: number;
  aiGenerationsUsed: number;
  imagesGenerated: number;
  estimatedApiCostUsd: number;
  planSeatsLimit: number;
  planWorkspacesLimit: number;
  recentActivity: AgencyAuditLog[];
}

export interface Phase8PlanAssignmentProposal {
  tier: 'free' | 'creator' | 'business' | 'agency';
  planName: string;
  priceMonthly: number;
  priceAnnual: number;
  agencyWorkspacesAllowed: number;
  teamSeatsAllowed: number;
  whiteLabelBranding: boolean;
  clientReviewPortal: boolean;
  developerApiKeysAllowed: number;
  priorityAuditLogs: boolean;
  rationale: string;
}

// ==========================================
// PHASE 9: AUTONOMOUS AI AGENTS & GOVERNANCE
// ==========================================

export type AgentId =
  | 'architect'
  | 'seo_marketing'
  | 'customer_support'
  | 'website_health'
  | 'commerce_ops';

export type AgentStatus = 'active' | 'paused' | 'disabled';

export type AgentPermissionMode = 'OBSERVE' | 'ASSIST' | 'AUTOMATE';

export type AgentActionImpact = 'low' | 'medium' | 'high';

export type AgentActionStatus =
  | 'pending_approval'
  | 'approved_applied'
  | 'rejected_dismissed';

export type AgentMemoryCategory =
  | 'brand_guidelines'
  | 'business_description'
  | 'approved_faqs'
  | 'writing_style'
  | 'website_structure'
  | 'customer_preferences';

export interface AgentMemoryItem {
  id: string;
  projectId?: string;
  workspaceId?: string;
  userId: string;
  category: AgentMemoryCategory;
  title: string;
  content: string;
  isApproved: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AgentDefinition {
  id: AgentId;
  name: string;
  tagline: string;
  description: string;
  icon: string;
  capabilities: string[];
  status: AgentStatus;
  permissionMode: AgentPermissionMode;
  assignedProjectIds: string[];
  completedTaskCount: number;
  pendingApprovalsCount: number;
  totalTokensUsed: number;
  estimatedCostUsd: number;
  lastExecutedAt?: string;
}

export interface AgentApprovalAction {
  id: string;
  agentId: AgentId;
  agentName: string;
  projectId: string;
  projectName: string;
  workspaceId?: string;
  userId: string;
  actionType: string;
  title: string;
  description: string;
  impact: AgentActionImpact;
  consequences: string;
  estimatedCostUsd: number;
  status: AgentActionStatus;
  beforeState?: Record<string, any>;
  afterState?: Record<string, any>;
  payload: Record<string, any>;
  requiresOwnerApproval: boolean;
  createdAt: string;
  resolvedAt?: string;
  resolvedByUserId?: string;
  resolutionNote?: string;
}

export interface AgentTask {
  id: string;
  agentId: AgentId;
  projectId: string;
  workspaceId?: string;
  userId: string;
  taskType: string;
  status: 'running' | 'completed' | 'failed' | 'requires_approval';
  prompt?: string;
  summary: string;
  outputPayload?: Record<string, any>;
  errorMessage?: string;
  tokensUsed: number;
  costUsd: number;
  latencyMs: number;
  requiresApprovalId?: string;
  executedAt: string;
}

export interface AgentSchedule {
  id: string;
  agentId: AgentId;
  projectId: string;
  userId: string;
  frequency: 'daily' | 'weekly' | 'monthly';
  taskType: string;
  enabled: boolean;
  lastRunAt?: string;
  nextRunAt: string;
  lastStatus?: 'success' | 'failed';
  failureCount: number;
  createdAt: string;
}

export interface AgentHealthCheckResult {
  id: string;
  projectId: string;
  timestamp: string;
  brokenLinks: { url: string; location: string; reason: string }[];
  missingImages: { sectionId: string; field: string; placeholderUsed: string }[];
  uptimeStatus: 'online' | 'degraded' | 'offline';
  contactFormTest: { passed: boolean; message: string };
  metadataIssues: string[];
  performanceWarnings: string[];
  expiredCredentials: string[];
  suggestedFixes: { title: string; fixAction: string; autoFixable: boolean }[];
  overallScore: number;
}

export interface AdminAIOperationsSummary {
  activeAgentsCount: number;
  totalTasksCompleted: number;
  totalTasksFailed: number;
  pendingApprovalsCount: number;
  totalTokensConsumed: number;
  totalEstimatedExpensesUsd: number;
  monthlySpendingLimitUsd: number;
  averageLatencyMs: number;
  agentBreakdown: {
    agentId: AgentId;
    name: string;
    status: AgentStatus;
    permissionMode: AgentPermissionMode;
    tasksCount: number;
    tokensUsed: number;
    costUsd: number;
    errorCount: number;
  }[];
  recentErrors: {
    taskId: string;
    agentId: AgentId;
    projectId: string;
    errorMessage: string;
    timestamp: string;
  }[];
  customerUsageTrends: {
    date: string;
    taskExecutions: number;
    costUsd: number;
  }[];
}

