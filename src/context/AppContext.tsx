/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import JSZip from 'jszip';
import {
  Project,
  Page,
  Section,
  SectionType,
  User,
  UserTier,
  ViewportMode,
  AIGenerationParams,
  MediaItem,
  AppView,
  AudienceSlug,
  AnalyticsEventType
} from '../types/schema.ts';
import { STARTER_TEMPLATES } from '../data/templates.ts';

interface AppContextType {
  currentView: AppView;
  setCurrentView: (view: AppView) => void;
  activeAudience: AudienceSlug;
  setActiveAudience: (slug: AudienceSlug) => void;
  navigateToAudience: (slug: AudienceSlug) => void;
  isOnboardingOpen: boolean;
  setIsOnboardingOpen: (open: boolean) => void;
  isDemoSandboxActive: boolean;
  setIsDemoSandboxActive: (active: boolean) => void;
  launchInteractiveDemo: (templateId?: string) => void;
  trackAnalyticsEvent: (
    eventType: AnalyticsEventType,
    path?: string,
    metadata?: Record<string, any>
  ) => Promise<void>;
  currentUser: User | null;
  usersList: User[];
  switchUser: (userId: string) => Promise<void>;
  projects: Project[];
  currentProject: Project | null;
  activePageId: string;
  selectedSectionId: string | null;
  setSelectedSectionId: (id: string | null) => void;
  viewportMode: ViewportMode;
  setViewportMode: (mode: ViewportMode) => void;
  // Autosave & Connectivity
  isSaving: boolean;
  autosaveStatus: 'idle' | 'saving' | 'saved' | 'failed';
  lastSaved: string | null;
  toast: { message: string; type: 'success' | 'error' | 'info' } | null;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;

  // Authentication & Account Management
  login: (email: string, password?: string) => Promise<{ success: boolean; user?: User; error?: string }>;
  register: (name: string, email: string, password?: string, tier?: UserTier) => Promise<{ success: boolean; user?: User; error?: string }>;
  logout: () => Promise<void>;
  forgotPassword: (email: string) => Promise<{ success: boolean; resetToken?: string; error?: string }>;
  resetPassword: (token: string, newPassword: string) => Promise<{ success: boolean; error?: string }>;
  changePassword: (currentPassword: string, newPassword: string) => Promise<{ success: boolean; error?: string }>;
  updateProfile: (name: string, avatar?: string) => Promise<{ success: boolean; error?: string }>;
  deleteAccount: (confirmEmail: string) => Promise<{ success: boolean; error?: string }>;
  verifyEmail: (token: string) => Promise<{ success: boolean; error?: string }>;

  // Generator & AI Mode State
  generatorPrompt: string;
  setGeneratorPrompt: (prompt: string) => void;
  generationMode: 'ai' | 'demo';
  setGenerationMode: (mode: 'ai' | 'demo') => void;
  apiStatus: { geminiConfigured: boolean; model: string; demonstrationModeAvailable: boolean };
  isRegeneratingSectionId: string | null;
  regenerateSection: (sectionId: string, promptInstruction?: string) => Promise<void>;
  exportCurrentProjectZip: () => Promise<void>;
  
  // Modals
  isAIModalOpen: boolean;
  setIsAIModalOpen: (open: boolean) => void;
  isNewProjectModalOpen: boolean;
  setIsNewProjectModalOpen: (open: boolean) => void;
  isExportModalOpen: boolean;
  setIsExportModalOpen: (open: boolean) => void;
  isPublishModalOpen: boolean;
  setIsPublishModalOpen: (open: boolean) => void;
  isPricingModalOpen: boolean;
  setIsPricingModalOpen: (open: boolean) => void;
  isAuthModalOpen: boolean;
  setIsAuthModalOpen: (open: boolean) => void;
  authModalInitialMode: 'login' | 'register';
  openAuthModal: (mode?: 'login' | 'register') => void;
  isTemplatePreviewOpen: boolean;
  setIsTemplatePreviewOpen: (open: boolean) => void;
  previewTemplate: Project | null;
  setPreviewTemplate: (tpl: Project | null) => void;
  // Phase 6: AI Website Assistant Drawer & Intelligent Website Management Suite
  isAssistantDrawerOpen: boolean;
  setIsAssistantDrawerOpen: (open: boolean) => void;
  isPhase6ModalOpen: boolean;
  setIsPhase6ModalOpen: (open: boolean) => void;
  phase6InitialTab: 'seo' | 'chatbot' | 'forms' | 'content' | 'health' | 'automations';
  openPhase6Modal: (tab?: 'seo' | 'chatbot' | 'forms' | 'content' | 'health' | 'automations') => void;
  // Phase 7: E-Commerce & Business Tools Suite
  isPhase7ModalOpen: boolean;
  setIsPhase7ModalOpen: (open: boolean) => void;
  phase7InitialTab: 'store-builder' | 'products' | 'cart-checkout' | 'booking' | 'orders-analytics' | 'customers' | 'business-assistant' | 'plan-assignments';
  openPhase7Modal: (tab?: 'store-builder' | 'products' | 'cart-checkout' | 'booking' | 'orders-analytics' | 'customers' | 'business-assistant' | 'plan-assignments') => void;
  // Phase 8: Agency, Enterprise & White-Label Suite
  isPhase8ModalOpen: boolean;
  setIsPhase8ModalOpen: (open: boolean) => void;
  phase8InitialTab: 'workspaces' | 'clients' | 'team-rbac' | 'projects-review' | 'whitelabel' | 'analytics' | 'api-keys' | 'security-plans';
  openPhase8Modal: (tab?: 'workspaces' | 'clients' | 'team-rbac' | 'projects-review' | 'whitelabel' | 'analytics' | 'api-keys' | 'security-plans') => void;
  // Phase 9: Autonomous AI Agents & Intelligent Website Management Suite
  isPhase9ModalOpen: boolean;
  setIsPhase9ModalOpen: (open: boolean) => void;
  phase9InitialTab: 'control-center' | 'architect' | 'seo-marketing' | 'support-agent' | 'health-agent' | 'commerce-ops' | 'approvals' | 'memories' | 'schedules' | 'admin-ops';
  openPhase9Modal: (tab?: 'control-center' | 'architect' | 'seo-marketing' | 'support-agent' | 'health-agent' | 'commerce-ops' | 'approvals' | 'memories' | 'schedules' | 'admin-ops') => void;

  // Media Studio
  isMediaStudioOpen: boolean;
  setIsMediaStudioOpen: (open: boolean) => void;
  mediaStudioTarget: { sectionId: string; field: string; itemIndex?: number } | null;
  openMediaStudio: (target?: { sectionId: string; field: string; itemIndex?: number }) => void;
  closeMediaStudio: () => void;
  applyImageToTarget: (imageUrl: string, altText?: string) => void;
  regenerateSectionImage: (sectionId: string, itemIndex?: number) => Promise<void>;
  mediaItems: MediaItem[];
  loadMedia: () => Promise<void>;
  isRegeneratingImage: boolean;

  // Project management
  loadProjects: (customUserId?: string) => Promise<void>;
  openProject: (project: Project, view?: 'editor' | 'preview' | 'generator') => void;
  createProjectFromTemplate: (template: Project) => Promise<Project>;
  createBlankProject: (name: string, industry: string) => Promise<Project>;
  saveCurrentProject: () => Promise<void>;
  updateCurrentProject: (updater: (prev: Project) => Project, recordHistory?: boolean) => void;
  deleteProject: (projectId: string) => Promise<void>;
  duplicateProject: (projectId: string) => Promise<void>;
  generateProjectWithAI: (params: AIGenerationParams) => Promise<Project>;

  // Editor Actions
  activePage: Page | null;
  switchPage: (pageId: string) => void;
  addPage: (title: string) => void;
  deletePage: (pageId: string) => void;
  addSection: (type: SectionType, atIndex?: number) => void;
  updateSection: (sectionId: string, updates: Partial<Section>) => void;
  removeSection: (sectionId: string) => void;
  moveSection: (sectionId: string, direction: 'up' | 'down') => void;
  duplicateSection: (sectionId: string) => void;
  
  // History
  canUndo: boolean;
  canRedo: boolean;
  undo: () => void;
  redo: () => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentView, setCurrentView] = useState<AppView>('landing');
  const [activeAudience, setActiveAudience] = useState<AudienceSlug>('small-businesses');
  const [isOnboardingOpen, setIsOnboardingOpen] = useState<boolean>(false);
  const [isDemoSandboxActive, setIsDemoSandboxActive] = useState<boolean>(false);
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [usersList, setUsersList] = useState<User[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [currentProject, setCurrentProject] = useState<Project | null>(null);
  const [activePageId, setActivePageId] = useState<string>('');
  const [selectedSectionId, setSelectedSectionId] = useState<string | null>(null);
  const [viewportMode, setViewportMode] = useState<ViewportMode>('desktop');
  const [isSaving, setIsSaving] = useState(false);
  const [autosaveStatus, setAutosaveStatus] = useState<'idle' | 'saving' | 'saved' | 'failed'>('idle');
  const [lastSaved, setLastSaved] = useState<string | null>(null);
  const [toast, setToast] = useState<{ message: string; type: 'success' | 'error' | 'info' } | null>(null);
  const autosaveTimerRef = useRef<NodeJS.Timeout | null>(null);

  // Helper for Authorization Headers
  const getAuthHeaders = useCallback((_customUserId?: string): Record<string, string> => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    const token = typeof window !== 'undefined' ? localStorage.getItem('nexora_session_token') : null;
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
      headers['x-session-token'] = token;
    }
    return headers;
  }, []);

  // Generator & Demonstration Mode
  const [generatorPrompt, setGeneratorPrompt] = useState<string>('A boutique luxury fashion house in Paris creating sustainable cashmere coats');
  const [generationMode, setGenerationMode] = useState<'ai' | 'demo'>('demo');
  const [apiStatus, setApiStatus] = useState<{ geminiConfigured: boolean; model: string; demonstrationModeAvailable: boolean }>({
    geminiConfigured: false,
    model: 'gemini-3.8-flash',
    demonstrationModeAvailable: true
  });
  const [isRegeneratingSectionId, setIsRegeneratingSectionId] = useState<string | null>(null);

  // Undo / Redo stacks
  const [undoStack, setUndoStack] = useState<Project[]>([]);
  const [redoStack, setRedoStack] = useState<Project[]>([]);

  // Modals
  const [isAIModalOpen, setIsAIModalOpen] = useState(false);
  const [isNewProjectModalOpen, setIsNewProjectModalOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isPublishModalOpen, setIsPublishModalOpen] = useState(false);
  const [isPricingModalOpen, setIsPricingModalOpen] = useState(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
  const [authModalInitialMode, setAuthModalInitialMode] = useState<'login' | 'register'>('login');
  const [isTemplatePreviewOpen, setIsTemplatePreviewOpen] = useState(false);
  const [previewTemplate, setPreviewTemplate] = useState<Project | null>(null);

  const openAuthModal = useCallback((mode: 'login' | 'register' = 'login') => {
    setAuthModalInitialMode(mode);
    setIsAuthModalOpen(true);
  }, []);
  const [isAssistantDrawerOpen, setIsAssistantDrawerOpen] = useState(false);
  const [isPhase6ModalOpen, setIsPhase6ModalOpen] = useState(false);
  const [phase6InitialTab, setPhase6InitialTab] = useState<'seo' | 'chatbot' | 'forms' | 'content' | 'health' | 'automations'>('seo');
  const [isPhase7ModalOpen, setIsPhase7ModalOpen] = useState(false);
  const [phase7InitialTab, setPhase7InitialTab] = useState<'store-builder' | 'products' | 'cart-checkout' | 'booking' | 'orders-analytics' | 'customers' | 'business-assistant' | 'plan-assignments'>('products');

  const [isPhase8ModalOpen, setIsPhase8ModalOpen] = useState(false);
  const [phase8InitialTab, setPhase8InitialTab] = useState<'workspaces' | 'clients' | 'team-rbac' | 'projects-review' | 'whitelabel' | 'analytics' | 'api-keys' | 'security-plans'>('workspaces');

  const openPhase6Modal = useCallback((tab: 'seo' | 'chatbot' | 'forms' | 'content' | 'health' | 'automations' = 'seo') => {
    setPhase6InitialTab(tab);
    setIsPhase6ModalOpen(true);
  }, []);

  const openPhase7Modal = useCallback((tab: 'store-builder' | 'products' | 'cart-checkout' | 'booking' | 'orders-analytics' | 'customers' | 'business-assistant' | 'plan-assignments' = 'products') => {
    setPhase7InitialTab(tab);
    setIsPhase7ModalOpen(true);
  }, []);

  const openPhase8Modal = useCallback((tab: 'workspaces' | 'clients' | 'team-rbac' | 'projects-review' | 'whitelabel' | 'analytics' | 'api-keys' | 'security-plans' = 'workspaces') => {
    setPhase8InitialTab(tab);
    setIsPhase8ModalOpen(true);
  }, []);

  const [isPhase9ModalOpen, setIsPhase9ModalOpen] = useState(false);
  const [phase9InitialTab, setPhase9InitialTab] = useState<'control-center' | 'architect' | 'seo-marketing' | 'support-agent' | 'health-agent' | 'commerce-ops' | 'approvals' | 'memories' | 'schedules' | 'admin-ops'>('control-center');

  const openPhase9Modal = useCallback((tab: 'control-center' | 'architect' | 'seo-marketing' | 'support-agent' | 'health-agent' | 'commerce-ops' | 'approvals' | 'memories' | 'schedules' | 'admin-ops' = 'control-center') => {
    setPhase9InitialTab(tab);
    setIsPhase9ModalOpen(true);
  }, []);

  // Media Studio Modal State
  const [isMediaStudioOpen, setIsMediaStudioOpen] = useState(false);
  const [mediaStudioTarget, setMediaStudioTarget] = useState<{ sectionId: string; field: string; itemIndex?: number } | null>(null);
  const [mediaItems, setMediaItems] = useState<MediaItem[]>([]);
  const [isRegeneratingImage, setIsRegeneratingImage] = useState(false);

  // Derived Active Page
  const activePage = currentProject?.pages.find(p => p.id === activePageId) || currentProject?.pages[0] || null;

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'info') => {
    setToast({ message, type });
    setTimeout(() => {
      setToast(prev => (prev?.message === message ? null : prev));
    }, 3500);
  }, []);

  // Auth & Session loader (restores session via Bearer/x-session-token header OR HttpOnly nexora_session cookie)
  const loadUserAndProjects = useCallback(async () => {
    try {
      const headers = getAuthHeaders();
      const authRes = await fetch('/api/auth/me', { headers, credentials: 'include' });
      if (authRes.ok) {
        const authData = await authRes.json();
        setCurrentUser(authData.user);

        if (authData.user?.role === 'admin') {
          const usersRes = await fetch('/api/users', { headers, credentials: 'include' });
          if (usersRes.ok) {
            const usersData = await usersRes.json();
            setUsersList(usersData.users || []);
          }
        }

        const prjRes = await fetch('/api/projects', { headers, credentials: 'include' });
        if (prjRes.ok) {
          const prjData = await prjRes.json();
          setProjects(prjData.projects || []);
        }
      } else {
        if (typeof window !== 'undefined') {
          localStorage.removeItem('nexora_session_token');
        }
        setCurrentUser(null);
        setProjects(STARTER_TEMPLATES.slice(0, 3));
      }

      const statusRes = await fetch('/api/forge/status');
      if (statusRes.ok) {
        const statusData = await statusRes.json();
        setApiStatus(statusData);
        setGenerationMode(statusData.geminiConfigured ? 'ai' : 'demo');
      }
    } catch (err) {
      console.warn('Network sync error; using client templates fallback:', err);
      setProjects(STARTER_TEMPLATES.slice(0, 3));
    }
  }, [getAuthHeaders]);

  useEffect(() => {
    loadUserAndProjects();

    // Parse initial URL query parameters for SEO routes & referral tracking
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const viewParam = params.get('view') as AppView | null;
      const audienceParam = params.get('audience') as AudienceSlug | null;
      const refCode = params.get('ref');

      if (audienceParam) {
        setActiveAudience(audienceParam);
      }
      if (viewParam && ['landing', 'dashboard', 'editor', 'preview', 'generator', 'solutions', 'help'].includes(viewParam)) {
        setCurrentView(viewParam);
      }
      if (refCode) {
        localStorage.setItem('nexora_referral_code', refCode.toUpperCase());
        fetch('/api/referrals/track', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ referralCode: refCode, eventType: 'click' })
        }).catch(() => {});
      }

      // Record initial first-party page visit
      fetch('/api/analytics/event', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventType: 'page_visit',
          path: window.location.pathname + window.location.search
        })
      }).catch(() => {});
    }
  }, [loadUserAndProjects]);

  const trackAnalyticsEvent = useCallback(
    async (eventType: AnalyticsEventType, path?: string, metadata?: Record<string, any>) => {
      try {
        await fetch('/api/analytics/event', {
          method: 'POST',
          headers: getAuthHeaders(),
          body: JSON.stringify({
            eventType,
            path: path || `/${currentView}`,
            metadata
          })
        });
      } catch {
        // Non-blocking privacy-first analytics
      }
    },
    [getAuthHeaders, currentView]
  );

  // Track pricing modal opens
  useEffect(() => {
    if (isPricingModalOpen) {
      trackAnalyticsEvent('pricing_visit', '/pricing-modal');
    }
  }, [isPricingModalOpen, trackAnalyticsEvent]);

  const navigateToAudience = useCallback((slug: AudienceSlug) => {
    setActiveAudience(slug);
    setCurrentView('solutions');
    if (typeof window !== 'undefined') {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
  }, []);

  const launchInteractiveDemo = useCallback(
    (templateId?: string) => {
      setIsDemoSandboxActive(true);
      setGenerationMode('demo');
      const chosenTemplate =
        (templateId && STARTER_TEMPLATES.find(t => t.id === templateId)) ||
        STARTER_TEMPLATES[0];

      const demoClone: Project = {
        ...JSON.parse(JSON.stringify(chosenTemplate)),
        id: `demo-sandbox-${Date.now()}`,
        name: `${chosenTemplate.name} (Interactive Demo)`,
        status: 'draft',
        updatedAt: new Date().toISOString()
      };

      setCurrentProject(demoClone);
      setActivePageId(demoClone.pages[0]?.id || '');
      setSelectedSectionId(demoClone.pages[0]?.sections[1]?.id || demoClone.pages[0]?.sections[0]?.id || null);
      setUndoStack([]);
      setRedoStack([]);
      setCurrentView('editor');
      trackAnalyticsEvent('demo_used', '/interactive-demo', { templateId: chosenTemplate.id });
      showToast('Interactive Demo Mode active — explore the visual editor and live responsive preview.', 'info');
    },
    [trackAnalyticsEvent, showToast]
  );

  const loadProjects = async (customUserId?: string) => {
    try {
      const headers = getAuthHeaders(customUserId);
      const res = await fetch('/api/projects', { headers });
      if (res.ok) {
        const data = await res.json();
        setProjects(data.projects || []);
      }
    } catch (err) {
      console.error('Error fetching projects:', err);
    }
  };

  const loadMedia = useCallback(async (_customUserId?: string) => {
    try {
      const headers = getAuthHeaders();
      const res = await fetch('/api/media', { headers });
      if (res.ok) {
        const data = await res.json();
        if (data.media) setMediaItems(data.media);
      }
    } catch (err) {
      console.warn('Failed to load media items:', err);
    }
  }, [getAuthHeaders]);

  const openMediaStudio = useCallback((target?: { sectionId: string; field: string; itemIndex?: number }) => {
    setMediaStudioTarget(target || null);
    setIsMediaStudioOpen(true);
  }, []);

  const closeMediaStudio = useCallback(() => {
    setIsMediaStudioOpen(false);
    setMediaStudioTarget(null);
  }, []);

  const applyImageToTarget = useCallback((imageUrl: string, altText: string = '') => {
    if (!currentProject || !activePage) return;

    if (mediaStudioTarget) {
      const { sectionId, field, itemIndex } = mediaStudioTarget;
      updateCurrentProject(prev => {
        const newPages = prev.pages.map(p => {
          if (p.id !== activePage.id) return p;
          return {
            ...p,
            sections: p.sections.map(s => {
              if (s.id !== sectionId) return s;
              const content = { ...(s.content || {}) };
              if (itemIndex !== undefined && Array.isArray(content.items)) {
                const newItems = [...content.items];
                newItems[itemIndex] = {
                  ...newItems[itemIndex],
                  imageUrl,
                  imageAlt: altText || newItems[itemIndex].title || 'Showcase visual'
                };
                content.items = newItems;
              } else {
                content[field] = imageUrl;
                content.imageAlt = altText || content.title || 'Section visual';
              }
              return { ...s, content };
            })
          };
        });
        return { ...prev, pages: newPages };
      }, true);
      showToast('Image inserted into website', 'success');
      closeMediaStudio();
    }
  }, [currentProject, activePage, mediaStudioTarget, showToast, closeMediaStudio]);

  const regenerateSectionImage = useCallback(async (sectionId: string, itemIndex?: number) => {
    if (!currentProject || !activePage) return;
    const section = activePage.sections.find(s => s.id === sectionId);
    if (!section) return;

    setIsRegeneratingImage(true);
    try {
      const res = await fetch('/api/forge/regenerate-image', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          sectionType: section.type,
          industry: currentProject.industry,
          siteName: currentProject.name,
          style: 'photorealistic',
          mode: generationMode
        })
      });

      if (res.ok) {
        const data = await res.json();
        if (data.url) {
          updateCurrentProject(prev => {
            const newPages = prev.pages.map(p => {
              if (p.id !== activePage.id) return p;
              return {
                ...p,
                sections: p.sections.map(s => {
                  if (s.id !== sectionId) return s;
                  const content = { ...(s.content || {}) };
                  if (itemIndex !== undefined && Array.isArray(content.items)) {
                    const newItems = [...content.items];
                    newItems[itemIndex] = {
                      ...newItems[itemIndex],
                      imageUrl: data.url,
                      imageAlt: data.altText
                    };
                    content.items = newItems;
                  } else {
                    content.imageUrl = data.url;
                    content.imageAlt = data.altText;
                  }
                  return { ...s, content };
                })
              };
            });
            return { ...prev, pages: newPages };
          }, true);
          showToast('Fresh contextual image generated and applied', 'success');
        }
      }
    } catch (err) {
      console.error('Image regeneration failed:', err);
      showToast('Failed to regenerate section image', 'error');
    } finally {
      setIsRegeneratingImage(false);
    }
  }, [currentProject, activePage, currentUser, generationMode, showToast]);

  // Phase 3 Authentication Methods
  const login = async (email: string, password?: string) => {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();
      if (!res.ok) {
        return { success: false, error: data.error || 'Login failed.' };
      }
      if (data.sessionToken) {
        localStorage.setItem('nexora_session_token', data.sessionToken);
      }
      setCurrentUser(data.user);
      await loadProjects(data.user.id);
      await loadMedia(data.user.id);
      return { success: true, user: data.user };
    } catch (err: any) {
      return { success: false, error: err.message || 'Network error during login.' };
    }
  };

  const register = async (name: string, email: string, password?: string, tier: UserTier = 'free') => {
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ name, email, password, tier })
      });
      const data = await res.json();
      if (!res.ok) {
        return { success: false, error: data.error || 'Registration failed.' };
      }
      if (data.sessionToken) {
        localStorage.setItem('nexora_session_token', data.sessionToken);
      }
      setCurrentUser(data.user);
      await loadProjects(data.user.id);
      await loadMedia(data.user.id);
      return { success: true, user: data.user };
    } catch (err: any) {
      return { success: false, error: err.message || 'Network error during registration.' };
    }
  };

  const logout = async () => {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        headers: getAuthHeaders(),
        credentials: 'include'
      });
    } catch (e) {
      console.warn('Logout error:', e);
    } finally {
      localStorage.removeItem('nexora_session_token');
      setCurrentUser(null);
      setProjects(STARTER_TEMPLATES.slice(0, 3));
      showToast('Logged out of session', 'info');
      setCurrentView('landing');
    }
  };

  const forgotPassword = async (email: string) => {
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email })
      });
      const data = await res.json();
      if (!res.ok) return { success: false, error: data.error };
      return { success: true, resetToken: data.resetToken };
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed to request reset.' };
    }
  };

  const resetPassword = async (token: string, newPassword: string) => {
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, newPassword })
      });
      const data = await res.json();
      if (!res.ok) return { success: false, error: data.error };
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed to reset password.' };
    }
  };

  const changePassword = async (currentPassword: string, newPassword: string) => {
    try {
      const res = await fetch('/api/auth/change-password', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ currentPassword, newPassword })
      });
      const data = await res.json();
      if (!res.ok) return { success: false, error: data.error };
      showToast('Password changed successfully', 'success');
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed to change password.' };
    }
  };

  const updateProfile = async (name: string, avatar?: string) => {
    try {
      const res = await fetch('/api/auth/profile', {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify({ name, avatar })
      });
      const data = await res.json();
      if (!res.ok) return { success: false, error: data.error };
      setCurrentUser(data.user);
      showToast('Profile updated', 'success');
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed to update profile.' };
    }
  };

  const deleteAccount = async (confirmEmail: string) => {
    try {
      const res = await fetch('/api/auth/account', {
        method: 'DELETE',
        headers: getAuthHeaders(),
        body: JSON.stringify({ confirmEmail })
      });
      const data = await res.json();
      if (!res.ok) return { success: false, error: data.error };
      localStorage.removeItem('nexora_session_token');
      showToast('Account permanently deleted', 'info');
      setCurrentProject(null);
      await loadUserAndProjects();
      setCurrentView('landing');
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || 'Failed to delete account.' };
    }
  };

  const verifyEmail = async (token: string) => {
    try {
      const res = await fetch('/api/auth/verify-email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token })
      });
      const data = await res.json();
      if (!res.ok) return { success: false, error: data.error };
      if (currentUser) {
        setCurrentUser({ ...currentUser, isEmailVerified: true });
      }
      showToast('Email verified successfully!', 'success');
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || 'Verification failed.' };
    }
  };

  const switchUser = async (userId: string) => {
    const target = usersList.find(u => u.id === userId);
    if (target) {
      setCurrentUser(target);
      try {
        const res = await fetch('/api/projects', {
          headers: getAuthHeaders(target.id)
        });
        if (res.ok) {
          const data = await res.json();
          setProjects(data.projects || []);
          loadMedia(target.id);
          showToast(`Switched account to ${target.name} (${target.tier.toUpperCase()})`, 'info');
        }
      } catch (err) {
        console.error('Failed to load projects for switched user:', err);
      }
    }
  };

  const openProject = (project: Project, view: 'editor' | 'preview' | 'generator' = 'editor') => {
    setCurrentProject(project);
    const initialPage = project.pages.find(p => p.isHomePage) || project.pages[0];
    if (initialPage) {
      setActivePageId(initialPage.id);
    }
    setSelectedSectionId(null);
    setUndoStack([]);
    setRedoStack([]);
    setCurrentView(view);
  };

  const saveCurrentProject = useCallback(async (projectToSave?: Project) => {
    const validArg =
      projectToSave && typeof projectToSave === 'object' && 'pages' in projectToSave && Array.isArray((projectToSave as Project).pages)
        ? projectToSave
        : undefined;
    const target = validArg || currentProject;
    if (!target) return;

    const token = typeof window !== 'undefined' ? localStorage.getItem('nexora_session_token') : null;
    const isLocalDemoOrTemplate =
      !token ||
      !currentUser ||
      isDemoSandboxActive ||
      target.id.startsWith('demo-sandbox-') ||
      target.id.startsWith('template-');

    setIsSaving(true);
    setAutosaveStatus('saving');

    // If user is in Interactive Demo Mode or unauthenticated, persist cleanly to local session cache without 401/404 errors
    if (isLocalDemoOrTemplate && (!token || !currentUser || isDemoSandboxActive)) {
      try {
        localStorage.setItem(`nexora_offline_${target.id}`, JSON.stringify(target));
      } catch (_) {}
      setProjects(prev => prev.map(p => (p.id === target.id ? target : p)));
      const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setLastSaved(timeStr);
      setAutosaveStatus('saved');
      setIsSaving(false);
      return;
    }

    try {
      // If authenticated user is saving a starter template for the first time, create it in their account
      if (target.id.startsWith('template-') || target.id.startsWith('demo-sandbox-')) {
        const createRes = await fetch('/api/projects', {
          method: 'POST',
          headers: getAuthHeaders(),
          body: JSON.stringify({
            name: target.name,
            description: target.description,
            industry: target.industry,
            pages: target.pages,
            settings: target.settings
          })
        });
        if (createRes.ok) {
          const createData = await createRes.json();
          setCurrentProject(createData.project);
          const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
          setLastSaved(timeStr);
          setAutosaveStatus('saved');
          await loadProjects();
          setIsSaving(false);
          return;
        }
      }

      const res = await fetch(`/api/projects/${target.id}`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify(target)
      });

      if (res.ok) {
        const data = await res.json();
        setCurrentProject(data.project);
        const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
        setLastSaved(timeStr);
        setAutosaveStatus('saved');
        // Clear emergency offline cache upon successful persistence
        try { localStorage.removeItem(`nexora_offline_${target.id}`); } catch (_) {}
      } else {
        setAutosaveStatus('failed');
        try { localStorage.setItem(`nexora_offline_${target.id}`, JSON.stringify(target)); } catch (_) {}
        showToast('Save failed: cached in browser offline backup', 'error');
      }
    } catch (err) {
      console.error('Network save error:', err);
      setAutosaveStatus('failed');
      try { localStorage.setItem(`nexora_offline_${target.id}`, JSON.stringify(target)); } catch (_) {}
      showToast('Network error: changes saved in offline backup', 'info');
    } finally {
      setIsSaving(false);
    }
  }, [currentProject, currentUser, isDemoSandboxActive, getAuthHeaders, showToast]);

  // Debounced Autosave Trigger on every project mutation
  const updateCurrentProject = useCallback(
    (updater: (prev: Project) => Project, recordHistory = true) => {
      setCurrentProject(prev => {
        if (!prev) return null;
        if (recordHistory) {
          setUndoStack(old => [...old.slice(-20), JSON.parse(JSON.stringify(prev))]);
          setRedoStack([]);
        }
        const updated = updater(prev);

        // Debounced Autosave (2.5s debounce after edit)
        setAutosaveStatus('saving');
        if (autosaveTimerRef.current) {
          clearTimeout(autosaveTimerRef.current);
        }
        autosaveTimerRef.current = setTimeout(() => {
          saveCurrentProject(updated);
        }, 2500);

        return updated;
      });
    },
    [saveCurrentProject]
  );

  const undo = () => {
    if (undoStack.length === 0 || !currentProject) return;
    const previous = undoStack[undoStack.length - 1];
    setRedoStack(r => [...r, JSON.parse(JSON.stringify(currentProject))]);
    setUndoStack(u => u.slice(0, -1));
    setCurrentProject(previous);
    showToast('Undo action applied', 'info');
  };

  const redo = () => {
    if (redoStack.length === 0 || !currentProject) return;
    const next = redoStack[redoStack.length - 1];
    setUndoStack(u => [...u, JSON.parse(JSON.stringify(currentProject))]);
    setRedoStack(r => r.slice(0, -1));
    setCurrentProject(next);
    showToast('Redo action applied', 'info');
  };

  const createProjectFromTemplate = async (template: Project): Promise<Project> => {
    try {
      const res = await fetch('/api/projects', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          name: `${template.name} (My Forge)`,
          templateId: template.id
        })
      });

      if (res.status === 403) {
        const errData = await res.json().catch(() => ({}));
        showToast(errData.error || 'Project limit reached for your plan.', 'error');
        setIsPricingModalOpen(true);
        throw new Error(errData.error || 'Project limit reached');
      }

      if (res.ok) {
        const data = await res.json();
        await loadProjects();
        showToast(`Created new project from ${template.name}`, 'success');
        return data.project;
      }
    } catch (err: any) {
      console.error('Template clone error:', err);
      if (err.message && err.message.includes('Project limit')) throw err;
    }

    // Local fallback
    const cloned: Project = {
      ...JSON.parse(JSON.stringify(template)),
      id: `prj-${Date.now()}`,
      name: `${template.name} (My Forge)`,
      userId: currentUser?.id || 'default'
    };
    setProjects(prev => [cloned, ...prev]);
    return cloned;
  };

  const createBlankProject = async (name: string, industry: string): Promise<Project> => {
    const blankProject: Partial<Project> = {
      name: name || 'Untitled Site',
      industry: industry || 'Technology',
      pages: [
        {
          id: `page-${Date.now()}-home`,
          title: 'Home',
          slug: 'home',
          path: '/',
          isHomePage: true,
          sections: [
            {
              id: `sec-${Date.now()}-nav`,
              type: 'navigation',
              name: 'Navigation Bar',
              variant: 'clean',
              styles: { paddingY: 'compact', background: '#080B16', textColor: '#F8F9FC' },
              content: {
                brandName: (name || 'UNTITLED').toUpperCase(),
                links: [{ label: 'About', href: '#about' }, { label: 'Contact', href: '#contact' }],
                ctaLabel: 'Get Started',
                ctaHref: '#contact'
              }
            },
            {
              id: `sec-${Date.now()}-hero`,
              type: 'hero',
              name: 'Hero Section',
              variant: 'split',
              styles: { paddingY: 'spacious', background: '#080B16', alignment: 'left' },
              content: {
                kicker: `${(industry || 'INNOVATION').toUpperCase()} · LAUNCHING 2026`,
                title: `Welcome to ${name || 'Your New Website'}.`,
                subtitle: 'Describe your vision or drag new components from the left sidebar to build your online presence.',
                primaryCta: 'Explore Features',
                secondaryCta: 'Contact Us',
                badge: 'NEXORA SiteForge Verified'
              }
            },
            {
              id: `sec-${Date.now()}-cta`,
              type: 'cta',
              name: 'Call to Action',
              variant: 'banner',
              styles: { paddingY: 'normal', background: '#12162A', alignment: 'center' },
              content: {
                title: 'Ready to Take the Next Step?',
                subtitle: 'Get in touch with our team today and let us bring your vision into reality.',
                buttonText: 'Contact Us Now'
              }
            },
            {
              id: `sec-${Date.now()}-footer`,
              type: 'footer',
              name: 'Footer',
              variant: 'simple',
              styles: { paddingY: 'compact', background: '#080B16' },
              content: {
                brandText: (name || 'NEXORA').toUpperCase(),
                tagline: 'Forged with Nexora SiteForge™.',
                copyright: `© 2026 ${name || 'Nexora'}. All rights reserved.`,
                links: ['Privacy', 'Terms']
              }
            }
          ]
        }
      ]
    };

    const res = await fetch('/api/projects', {
      method: 'POST',
      headers: getAuthHeaders(),
      body: JSON.stringify(blankProject)
    });

    if (res.status === 403) {
      const errData = await res.json().catch(() => ({}));
      showToast(errData.error || 'Project limit reached for your plan.', 'error');
      setIsPricingModalOpen(true);
      throw new Error(errData.error || 'Project limit reached');
    }

    const data = await res.json();
    await loadProjects();
    showToast(`Created new project: ${data.project.name}`, 'success');
    return data.project;
  };

  const deleteProject = async (projectId: string) => {
    try {
      const res = await fetch(`/api/projects/${projectId}`, {
        method: 'DELETE',
        headers: getAuthHeaders()
      });
      if (res.ok) {
        showToast('Project deleted', 'info');
        loadProjects();
        if (currentProject?.id === projectId) {
          setCurrentProject(null);
          setCurrentView('dashboard');
        }
      }
    } catch (err) {
      console.error('Delete error:', err);
    }
  };

  const duplicateProject = async (projectId: string) => {
    try {
      const res = await fetch(`/api/projects/${projectId}/duplicate`, {
        method: 'POST',
        headers: getAuthHeaders()
      });
      if (res.status === 403) {
        const errData = await res.json().catch(() => ({}));
        showToast(errData.error || 'Project limit reached for your plan.', 'error');
        setIsPricingModalOpen(true);
        return;
      }
      if (res.ok) {
        const data = await res.json();
        showToast(`Duplicated into "${data.project.name}"`, 'success');
        loadProjects();
      }
    } catch (err) {
      console.error('Duplicate error:', err);
    }
  };

  const generateProjectWithAI = async (params: AIGenerationParams): Promise<Project> => {
    const res = await fetch('/api/forge/generate', {
      method: 'POST',
      headers: getAuthHeaders(),
      credentials: 'include',
      body: JSON.stringify(params)
    });

    if (res.status === 401) {
      if (typeof window !== 'undefined') {
        localStorage.removeItem('nexora_session_token');
      }
      setCurrentUser(null);
      openAuthModal('login');
      const errorData = await res.json().catch(() => ({}));
      throw new Error(errorData.error || 'Authentication required. Please log in with a valid session.');
    }

    if (res.status === 403) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(errorData.error || 'Usage limit reached for your current plan.');
    }

    if (!res.ok) {
      const errorData = await res.json().catch(() => ({}));
      throw new Error(errorData.error || 'AI generation failed');
    }

    const data = await res.json();
    if (data.user) {
      setCurrentUser(data.user);
    }
    await loadProjects();
    showToast(`✨ Successfully forged "${data.project.name}"`, 'success');
    return data.project;
  };

  // Active page helpers
  const switchPage = (pageId: string) => {
    setActivePageId(pageId);
    setSelectedSectionId(null);
  };

  const addPage = (title: string) => {
    if (!currentProject) return;
    const newPage: Page = {
      id: `page-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      title,
      slug: title.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
      path: `/${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
      isHomePage: false,
      sections: [
        {
          id: `sec-${Date.now()}-nav`,
          type: 'navigation',
          name: 'Navigation Bar',
          variant: 'clean',
          styles: { paddingY: 'compact', background: currentProject.settings.theme.colors.background },
          content: {
            brandName: currentProject.name.toUpperCase(),
            links: [{ label: 'Home', href: '/' }, { label: title, href: '#' }],
            ctaLabel: 'Contact',
            ctaHref: '#contact'
          }
        },
        {
          id: `sec-${Date.now()}-hero`,
          type: 'hero',
          name: `${title} Header`,
          variant: 'centered',
          styles: { paddingY: 'normal', background: currentProject.settings.theme.colors.background, alignment: 'center' },
          content: {
            title,
            subtitle: `Welcome to the ${title} page for ${currentProject.name}.`,
            primaryCta: 'Learn More'
          }
        },
        {
          id: `sec-${Date.now()}-foot`,
          type: 'footer',
          name: 'Footer',
          variant: 'simple',
          styles: { paddingY: 'compact', background: currentProject.settings.theme.colors.background },
          content: {
            brandText: currentProject.name.toUpperCase(),
            copyright: `© 2026 ${currentProject.name}. All rights reserved.`
          }
        }
      ]
    };

    updateCurrentProject(prev => ({
      ...prev,
      pages: [...prev.pages, newPage]
    }));

    setActivePageId(newPage.id);
    showToast(`Added new page "${title}"`, 'success');
  };

  const deletePage = (pageId: string) => {
    if (!currentProject || currentProject.pages.length <= 1) {
      showToast('A website must contain at least one page', 'error');
      return;
    }

    const pageToDelete = currentProject.pages.find(p => p.id === pageId);
    if (pageToDelete?.isHomePage) {
      showToast('Cannot delete the homepage', 'error');
      return;
    }

    updateCurrentProject(prev => {
      const remaining = prev.pages.filter(p => p.id !== pageId);
      return { ...prev, pages: remaining };
    });

    const fallbackPage = currentProject.pages.find(p => p.id !== pageId);
    if (fallbackPage) setActivePageId(fallbackPage.id);
    showToast('Page removed', 'info');
  };

  const addSection = (type: SectionType, atIndex?: number) => {
    if (!currentProject || !activePage) return;

    const newSec: Section = {
      id: `sec-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
      type,
      name: `${type.charAt(0).toUpperCase() + type.slice(1)} Section`,
      variant: 'default',
      styles: {
        paddingY: 'normal',
        background: currentProject.settings.theme.colors.background,
        textColor: currentProject.settings.theme.colors.text,
        accentColor: currentProject.settings.theme.colors.accent,
        alignment: type === 'cta' || type === 'testimonials' ? 'center' : 'left'
      },
      content: getDefaultSectionContent(type, currentProject.name)
    };

    updateCurrentProject(prev => {
      const updatedPages = prev.pages.map(page => {
        if (page.id !== activePage.id) return page;
        const secs = [...page.sections];
        if (typeof atIndex === 'number' && atIndex >= 0 && atIndex <= secs.length) {
          secs.splice(atIndex, 0, newSec);
        } else {
          // Insert just before footer if exists
          const footerIdx = secs.findIndex(s => s.type === 'footer');
          if (footerIdx !== -1) {
            secs.splice(footerIdx, 0, newSec);
          } else {
            secs.push(newSec);
          }
        }
        return { ...page, sections: secs };
      });
      return { ...prev, pages: updatedPages };
    });

    setSelectedSectionId(newSec.id);
    showToast(`Added ${type} section`, 'success');
  };

  const updateSection = (sectionId: string, updates: Partial<Section>) => {
    if (!currentProject || !activePage) return;

    updateCurrentProject(prev => {
      const updatedPages = prev.pages.map(page => {
        if (page.id !== activePage.id) return page;
        const secs = page.sections.map(s => {
          if (s.id !== sectionId) return s;
          return {
            ...s,
            ...updates,
            content: updates.content ? { ...s.content, ...updates.content } : s.content,
            styles: updates.styles ? { ...s.styles, ...updates.styles } : s.styles
          };
        });
        return { ...page, sections: secs };
      });
      return { ...prev, pages: updatedPages };
    }, false); // don't flood undo stack on every keystroke
  };

  const removeSection = (sectionId: string) => {
    if (!currentProject || !activePage) return;

    updateCurrentProject(prev => {
      const updatedPages = prev.pages.map(page => {
        if (page.id !== activePage.id) return page;
        return {
          ...page,
          sections: page.sections.filter(s => s.id !== sectionId)
        };
      });
      return { ...prev, pages: updatedPages };
    });

    if (selectedSectionId === sectionId) {
      setSelectedSectionId(null);
    }
    showToast('Section removed', 'info');
  };

  const moveSection = (sectionId: string, direction: 'up' | 'down') => {
    if (!currentProject || !activePage) return;

    updateCurrentProject(prev => {
      const updatedPages = prev.pages.map(page => {
        if (page.id !== activePage.id) return page;
        const secs = [...page.sections];
        const idx = secs.findIndex(s => s.id === sectionId);
        if (idx === -1) return page;

        const targetIdx = direction === 'up' ? idx - 1 : idx + 1;
        if (targetIdx < 0 || targetIdx >= secs.length) return page;

        const [item] = secs.splice(idx, 1);
        secs.splice(targetIdx, 0, item);
        return { ...page, sections: secs };
      });
      return { ...prev, pages: updatedPages };
    });
  };

  const duplicateSection = (sectionId: string) => {
    if (!currentProject || !activePage) return;

    updateCurrentProject(prev => {
      const updatedPages = prev.pages.map(page => {
        if (page.id !== activePage.id) return page;
        const secs = [...page.sections];
        const idx = secs.findIndex(s => s.id === sectionId);
        if (idx === -1) return page;

        const target = secs[idx];
        const duplicated: Section = {
          ...JSON.parse(JSON.stringify(target)),
          id: `sec-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
          name: `${target.name} (Copy)`
        };

        secs.splice(idx + 1, 0, duplicated);
        return { ...page, sections: secs };
      });
      return { ...prev, pages: updatedPages };
    });

    showToast('Section duplicated', 'success');
  };

  const regenerateSection = async (sectionId: string, promptInstruction?: string) => {
    if (!currentProject || !activePage) return;
    const section = activePage.sections.find(s => s.id === sectionId);
    if (!section) return;

    setIsRegeneratingSectionId(sectionId);
    try {
      const res = await fetch('/api/forge/regenerate-section', {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          sectionType: section.type,
          industry: currentProject.industry,
          prompt: promptInstruction,
          currentContent: section.content,
          mode: generationMode
        })
      });

      if (res.ok) {
        const data = await res.json();
        if (data.content) {
          updateCurrentProject(prev => {
            const updatedPages = prev.pages.map(page => {
              if (page.id !== activePage.id) return page;
              return {
                ...page,
                sections: page.sections.map(s => {
                  if (s.id !== sectionId) return s;
                  return { ...s, content: data.content };
                })
              };
            });
            return { ...prev, pages: updatedPages };
          }, true);
          showToast(`Regenerated ${section.type} section (${generationMode === 'demo' ? 'Demonstration Mode' : 'Gemini AI'})`, 'success');
        }
      } else {
        showToast('Section regeneration failed. Please retry.', 'error');
      }
    } catch (err) {
      console.error('Regeneration error:', err);
      showToast('Error communicating with generation engine', 'error');
    } finally {
      setIsRegeneratingSectionId(null);
    }
  };

  const exportCurrentProjectZip = async () => {
    if (!currentProject) {
      showToast('No active website to export', 'error');
      return;
    }
    try {
      const res = await fetch(`/api/projects/${currentProject.id}/export`, {
        method: 'POST',
        headers: getAuthHeaders()
      });
      if (!res.ok) throw new Error('Export endpoint error');
      const data = await res.json();
      if (data.files) {
        const zip = new JSZip();
        Object.entries(data.files).forEach(([name, content]) => {
          if (name.startsWith('assets/images/')) {
            zip.file(name, content as string, { base64: true });
          } else {
            zip.file(name, content as string);
          }
        });
        const blob = await zip.generateAsync({ type: 'blob' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `${currentProject.slug || 'nexora-website'}-export.zip`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        showToast(`Exported "${currentProject.name}" ZIP successfully`, 'success');
      }
    } catch (err) {
      console.error('Export error:', err);
      showToast('Failed to export ZIP file', 'error');
    }
  };

  return (
    <AppContext.Provider
      value={{
        currentView,
        setCurrentView,
        activeAudience,
        setActiveAudience,
        navigateToAudience,
        isOnboardingOpen,
        setIsOnboardingOpen,
        isDemoSandboxActive,
        setIsDemoSandboxActive,
        launchInteractiveDemo,
        trackAnalyticsEvent,
        currentUser,
        usersList,
        switchUser,
        projects,
        currentProject,
        activePageId,
        selectedSectionId,
        viewportMode,
        setViewportMode,
        setSelectedSectionId,
        isSaving,
        autosaveStatus,
        lastSaved,
        toast,
        showToast,
        login,
        register,
        logout,
        forgotPassword,
        resetPassword,
        changePassword,
        updateProfile,
        deleteAccount,
        verifyEmail,
        generatorPrompt,
        setGeneratorPrompt,
        generationMode,
        setGenerationMode,
        apiStatus,
        isRegeneratingSectionId,
        regenerateSection,
        exportCurrentProjectZip,
        isAIModalOpen,
        setIsAIModalOpen,
        isNewProjectModalOpen,
        setIsNewProjectModalOpen,
        isExportModalOpen,
        setIsExportModalOpen,
        isPublishModalOpen,
        setIsPublishModalOpen,
        isPricingModalOpen,
        setIsPricingModalOpen,
        isAuthModalOpen,
        setIsAuthModalOpen,
        authModalInitialMode,
        openAuthModal,
        isTemplatePreviewOpen,
        setIsTemplatePreviewOpen,
        previewTemplate,
        setPreviewTemplate,
        isAssistantDrawerOpen,
        setIsAssistantDrawerOpen,
        isPhase6ModalOpen,
        setIsPhase6ModalOpen,
        phase6InitialTab,
        openPhase6Modal,
        isPhase7ModalOpen,
        setIsPhase7ModalOpen,
        phase7InitialTab,
        openPhase7Modal,
        isPhase8ModalOpen,
        setIsPhase8ModalOpen,
        phase8InitialTab,
        openPhase8Modal,
        isPhase9ModalOpen,
        setIsPhase9ModalOpen,
        phase9InitialTab,
        openPhase9Modal,
        isMediaStudioOpen,
        setIsMediaStudioOpen,
        mediaStudioTarget,
        openMediaStudio,
        closeMediaStudio,
        applyImageToTarget,
        regenerateSectionImage,
        mediaItems,
        loadMedia,
        isRegeneratingImage,
        loadProjects,
        openProject,
        createProjectFromTemplate,
        createBlankProject,
        saveCurrentProject,
        updateCurrentProject,
        deleteProject,
        duplicateProject,
        generateProjectWithAI,
        activePage,
        switchPage,
        addPage,
        deletePage,
        addSection,
        updateSection,
        removeSection,
        moveSection,
        duplicateSection,
        canUndo: undoStack.length > 0,
        canRedo: redoStack.length > 0,
        undo,
        redo
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};

function getDefaultSectionContent(type: SectionType, projectName: string) {
  switch (type) {
    case 'hero':
      return {
        kicker: 'NEW LAUNCH 2026',
        title: `Transforming Modern Standards with ${projectName}`,
        subtitle: 'Designed to deliver exceptional value with elegance and speed.',
        primaryCta: 'Get Started Now',
        secondaryCta: 'View Details',
        badge: 'Premier Edition'
      };
    case 'features':
      return {
        heading: 'Crafted with Purpose',
        subheading: 'Core advantages engineered to exceed expectations.',
        items: [
          { title: 'Sub-second Velocity', desc: 'Accelerate your throughput with zero latency.' },
          { title: 'Architectural Integrity', desc: 'Built upon rock-solid engineering foundations.' },
          { title: 'Dedicated Guidance', desc: 'White-glove consultation available at every milestone.' }
        ]
      };
    case 'showcase':
      return {
        heading: 'Curated Works',
        subheading: 'A preview of signature offerings and milestones.',
        items: [
          { title: 'Collection Alpha', tag: 'Premier Series', price: '$490' },
          { title: 'Studio Edition', tag: 'Bespoke Work', price: '$850' },
          { title: 'Enterprise Suite', tag: 'Full Scale', price: 'Custom' }
        ]
      };
    case 'stats':
      return {
        items: [
          { value: '99.98%', label: 'Uptime reliability standard' },
          { value: '14,000+', label: 'Active organizations served' },
          { value: '< 24h', label: 'Average deployment turnaround' }
        ]
      };
    case 'testimonials':
      return {
        quote: 'Working with this platform completely shifted our operational capacity. The speed and quality are unmatched.',
        author: 'Julian Thorne',
        role: 'Chief Experience Officer, Vanguard Media'
      };
    case 'pricing':
      return {
        heading: 'Transparent Pricing Plans',
        subheading: 'Choose the cadence that supports your ambition.',
        items: [
          {
            tier: 'Standard',
            price: '$29',
            cadence: 'mo',
            desc: 'For individuals and emerging practices.',
            features: ['Core toolchain access', 'Community forums', 'Standard updates']
          },
          {
            tier: 'Professional',
            price: '$79',
            cadence: 'mo',
            badge: 'Recommended',
            desc: 'For scaling operations needing high priority.',
            features: ['Unlimited capacity', 'Custom domains & export', 'Priority support 24/7']
          }
        ]
      };
    case 'contact':
      return {
        heading: 'Initiate a Conversation',
        subheading: 'Our team responds within one business day.',
        email: 'concierge@nexoraforge.io',
        address: '450 Lexington Avenue, Suite 1900, New York, NY'
      };
    case 'cta':
      return {
        title: 'Ready to Experience the Next Level?',
        subtitle: 'Join over 10,000 creators and enterprises forging with Nexora.',
        buttonText: 'Start Your Journey Today',
        disclaimer: 'No credit card required to begin.'
      };
    case 'footer':
      return {
        brandText: projectName.toUpperCase(),
        tagline: 'Forged with Nexora SiteForge™.',
        copyright: `© 2026 ${projectName}. All rights reserved.`,
        links: ['Privacy Policy', 'Terms of Service', 'Support']
      };
    case 'ecommerce_catalog':
      return {
        heading: `${projectName} Online Store Catalog`,
        subheading: 'Explore our curated collection with live cart calculation and inventory tracking.',
        showFilters: true,
        items: [
          {
            title: 'Noir Vetiver Reserve (Sample)',
            tag: 'Signature Collection',
            price: '$68.00',
            imageUrl: 'https://images.unsplash.com/photo-1603006905003-be475563bc59?auto=format&fit=crop&w=900&q=80'
          },
          {
            title: 'Gilded Amber & Fig (Sample)',
            tag: 'Signature Collection',
            price: '$74.00',
            imageUrl: 'https://images.unsplash.com/photo-1602874801007-bd458bb1b8b6?auto=format&fit=crop&w=900&q=80'
          },
          {
            title: 'Celestial Oud & Saffron (Sample)',
            tag: 'Limited Reserve',
            price: '$92.00',
            imageUrl: 'https://images.unsplash.com/photo-1572726729207-a78d6feb18d7?auto=format&fit=crop&w=900&q=80'
          }
        ]
      };
    case 'product_detail':
      return {
        title: 'Noir Vetiver & Smoked Cedar (Sample)',
        subtitle: 'Single-Origin Botanical Soy & Coconut Wax · 60-Hour Burn',
        price: '$68.00',
        sku: 'SF-SMPL-001',
        availability: 'In Stock (Sample Inventory)',
        description:
          'Hand-poured in small batches using sustainable botanical wax, double-braided cotton wicks, and rare essential oils.',
        imageUrl: 'https://images.unsplash.com/photo-1603006905003-be475563bc59?auto=format&fit=crop&w=900&q=80',
        variants: ['Standard 8 oz ($68.00)', 'Grand 16 oz Double-Wick ($92.00)']
      };
    case 'collections_grid':
      return {
        heading: 'Shop by Curated Collection',
        subheading: 'Organize your catalog into thematic seasonal and signature collections.',
        items: [
          {
            title: 'Signature Reserve',
            desc: 'Our flagship vessels crafted for refined evening ambiance.',
            tag: 'Featured Collection',
            imageUrl: 'https://images.unsplash.com/photo-1603006905003-be475563bc59?auto=format&fit=crop&w=900&q=80'
          },
          {
            title: 'Seasonal Botanicals',
            desc: 'Limited-edition blends inspired by rare botanical harvests.',
            tag: 'New Arrivals',
            imageUrl: 'https://images.unsplash.com/photo-1602874801007-bd458bb1b8b6?auto=format&fit=crop&w=900&q=80'
          },
          {
            title: 'Gift Sets & Accoutrements',
            desc: 'Curated discovery boxes, wick trimmers, and brass snuffers.',
            tag: 'Gifting',
            imageUrl: 'https://images.unsplash.com/photo-1572726729207-a78d6feb18d7?auto=format&fit=crop&w=900&q=80'
          }
        ]
      };
    case 'shopping_cart':
      return {
        heading: 'Shopping Cart & Secure Customer Checkout',
        subheading: 'Supports quantity updates, shipping estimates, discount codes (e.g., LUXURY10), and Test-Mode Sandbox Checkout.',
        paymentNotice: 'Test-Mode Sandbox Checkout Active — Connect a verified Stripe Connect merchant account in Commerce Settings to accept live customer payments.'
      };
    case 'shipping_returns':
      return {
        heading: 'Shipping, Returns & Satisfaction Guarantee',
        shippingPolicy: 'Complimentary insured ground shipping on orders over $150. Orders dispatch within 1–2 business days with full tracking.',
        returnsPolicy: 'Unused items in original packaging may be returned within 30 days of delivery for a full refund or exchange.',
        items: [
          { title: 'Dispatch & Fulfillment', desc: 'All orders are carefully inspected and packaged within 24–48 business hours.' },
          { title: 'Domestic & Express Shipping', desc: 'Standard Ground ($8.95) and Express 2-Day Air ($24.00) calculated at checkout.' },
          { title: '30-Day Hassle-Free Returns', desc: 'Request a return authorization through our Customer Care team within 30 days.' }
        ]
      };
    case 'appointment_booking':
      return {
        heading: 'Book an Appointment or Consultation',
        subheading: 'Real-time availability calendar with timezone support and automatic double-booking prevention.',
        timezone: 'America/New_York',
        cancellationPolicy: 'Appointments may be cancelled or rescheduled up to 24 hours prior to the start time.'
      };
    default:
      return {};
  }
}

