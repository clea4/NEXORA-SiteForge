/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext.tsx';
import { Logo } from '../components/brand/Logo.tsx';
import {
  Plus,
  Sparkles,
  Search,
  ExternalLink,
  MoreVertical,
  Edit3,
  Copy,
  Trash2,
  Eye,
  Download,
  Calendar,
  Layers,
  Shield,
  CreditCard,
  UserCheck,
  History,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Lock,
  LogOut,
  Mail,
  ShieldAlert,
  Server,
  KeyRound,
  FileCode,
  Globe,
  Archive,
  RefreshCw,
  AlertCircle,
  BarChart3,
  HelpCircle,
  Compass,
  ShoppingBag,
  Building2,
  Bot
} from 'lucide-react';
import { Project, AuditLog, UserTier } from '../types/schema.ts';
import { GrowthAndLaunchPanel } from '../components/dashboard/GrowthAndLaunchPanel.tsx';

export const DashboardView: React.FC = () => {
  const {
    projects,
    currentUser,
    usersList,
    switchUser,
    openProject,
    deleteProject,
    duplicateProject,
    setIsAIModalOpen,
    setIsNewProjectModalOpen,
    setIsPricingModalOpen,
    setIsAuthModalOpen,
    setIsOnboardingOpen,
    setCurrentView,
    updateCurrentProject,
    changePassword,
    updateProfile,
    deleteAccount,
    verifyEmail,
    logout,
    openPhase6Modal,
    openPhase7Modal,
    openPhase8Modal,
    openPhase9Modal,
    showToast
  } = useApp();

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedIndustry, setSelectedIndustry] = useState('All');
  const [selectedStatus, setSelectedStatus] = useState<'All' | 'draft' | 'published' | 'archived'>('All');
  const [activeTab, setActiveTab] = useState<'projects' | 'recent' | 'account' | 'audit' | 'growth'>('projects');
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [menuOpenId, setMenuOpenId] = useState<string | null>(null);

  // Rename modal state
  const [renameProject, setRenameProject] = useState<Project | null>(null);
  const [renameInput, setRenameInput] = useState('');

  // Delete modal state
  const [deleteConfirmProject, setDeleteConfirmProject] = useState<Project | null>(null);
  const [deleteNameInput, setDeleteNameInput] = useState('');

  // Account Settings Form States
  const [profileName, setProfileName] = useState(currentUser?.name || '');
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isUpdatingPassword, setIsUpdatingPassword] = useState(false);
  const [passwordSuccess, setPasswordSuccess] = useState<string | null>(null);
  const [passwordError, setPasswordError] = useState<string | null>(null);

  // Delete Account Confirmation State
  const [isDeleteAccountOpen, setIsDeleteAccountOpen] = useState(false);
  const [deleteEmailConfirm, setDeleteEmailConfirm] = useState('');
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);

  useEffect(() => {
    if (currentUser) {
      setProfileName(currentUser.name);
    }
  }, [currentUser]);

  const getDashboardAuthHeaders = (withJson = true): Record<string, string> => {
    const headers: Record<string, string> = {};
    if (withJson) headers['Content-Type'] = 'application/json';
    const token = typeof window !== 'undefined' ? localStorage.getItem('nexora_session_token') : null;
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
      headers['x-session-token'] = token;
    }
    return headers;
  };

  useEffect(() => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('nexora_session_token') : null;
    if (activeTab === 'audit' && token) {
      fetch('/api/audit-logs', {
        headers: getDashboardAuthHeaders(false)
      })
        .then(res => res.json())
        .then(data => setAuditLogs(data.logs || []))
        .catch(err => console.error('Failed to load logs:', err));
    }
  }, [activeTab, currentUser]);

  // Filtered projects
  const filteredProjects = projects.filter(p => {
    const matchesSearch =
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.description.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesIndustry = selectedIndustry === 'All' || p.industry === selectedIndustry;
    const matchesStatus = selectedStatus === 'All' || (p.status || 'draft') === selectedStatus;
    return matchesSearch && matchesIndustry && matchesStatus;
  });

  // Recently edited projects (top 3 sorted by updatedAt desc)
  const recentProjects = [...projects]
    .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
    .slice(0, 3);

  // Status counts
  const draftCount = projects.filter(p => (p.status || 'draft') === 'draft').length;
  const publishedCount = projects.filter(p => p.status === 'published').length;
  const archivedCount = projects.filter(p => p.status === 'archived').length;

  const handleConfirmRename = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameProject || !renameInput.trim()) return;

    try {
      const res = await fetch(`/api/projects/${renameProject.id}`, {
        method: 'PUT',
        headers: getDashboardAuthHeaders(),
        body: JSON.stringify({
          name: renameInput.trim(),
          slug: renameInput.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')
        })
      });

      if (res.ok) {
        showToast(`Renamed project to "${renameInput.trim()}"`, 'success');
        setRenameProject(null);
        // Refresh project list
        window.location.reload();
      }
    } catch (err) {
      console.error('Rename error:', err);
    }
  };

  const handleToggleProjectStatus = async (project: Project, newStatus: 'draft' | 'published' | 'archived') => {
    try {
      const res = await fetch(`/api/projects/${project.id}`, {
        method: 'PUT',
        headers: getDashboardAuthHeaders(),
        body: JSON.stringify({ status: newStatus })
      });
      if (res.ok) {
        showToast(`Project status set to ${newStatus.toUpperCase()}`, 'success');
        setMenuOpenId(null);
        window.location.reload();
      }
    } catch (e) {
      console.error('Status update failed:', e);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteConfirmProject) return;
    if (deleteNameInput !== deleteConfirmProject.name) {
      showToast('Project name does not match confirmation input', 'error');
      return;
    }

    await deleteProject(deleteConfirmProject.id);
    setDeleteConfirmProject(null);
    setDeleteNameInput('');
  };

  const handleSaveProfileName = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profileName.trim()) return;
    await updateProfile(profileName.trim());
  };

  const handleChangePasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError(null);
    setPasswordSuccess(null);

    if (newPassword.length < 6) {
      setPasswordError('New password must be at least 6 characters.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('New password and confirmation do not match.');
      return;
    }

    setIsUpdatingPassword(true);
    const res = await changePassword(currentPassword, newPassword);
    setIsUpdatingPassword(false);

    if (res.success) {
      setPasswordSuccess('Password securely changed. Use this new password on your next login.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } else {
      setPasswordError(res.error || 'Failed to change password.');
    }
  };

  const handleDeleteAccountSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || deleteEmailConfirm.toLowerCase() !== currentUser.email.toLowerCase()) {
      showToast('Confirmation email does not match your account email', 'error');
      return;
    }
    setIsDeletingAccount(true);
    await deleteAccount(deleteEmailConfirm);
    setIsDeletingAccount(false);
    setIsDeleteAccountOpen(false);
  };

  const handleSimulateEmailVerification = async () => {
    if (!currentUser) return;
    const res = await verifyEmail('vfy_demo_token');
    if (res.success) {
      showToast('Email verified successfully!', 'success');
    }
  };

  // Quota calculation
  const maxProjectLimit = currentUser?.projectLimit || 10;
  const projectUsagePercent = Math.min(100, Math.round((projects.length / maxProjectLimit) * 100));

  return (
    <div className="min-h-screen bg-[#080B16] text-slate-100 flex flex-col font-sans">
      {/* Top Header */}
      <header className="h-16 border-b border-white/10 px-6 flex items-center justify-between gap-6 bg-[#080B16]/90 backdrop-blur-md sticky top-0 z-40">
        <div className="flex items-center gap-6">
          <div onClick={() => setCurrentView('landing')} className="cursor-pointer">
            <Logo size="md" />
          </div>
          <div className="h-4 w-[1px] bg-white/10 hidden md:block" />
          <nav className="hidden md:flex items-center gap-1.5">
            <button
              onClick={() => setActiveTab('projects')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                activeTab === 'projects' ? 'bg-white/10 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Websites ({projects.length})</span>
            </button>
            <button
              onClick={() => setActiveTab('recent')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                activeTab === 'recent' ? 'bg-white/10 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Clock className="w-3.5 h-3.5" />
              <span>Recently Edited</span>
            </button>
            <button
              onClick={() => setActiveTab('account')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                activeTab === 'account' ? 'bg-white/10 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              <CreditCard className="w-3.5 h-3.5" />
              <span>Account & Plan</span>
            </button>
            <button
              onClick={() => setActiveTab('audit')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                activeTab === 'audit' ? 'bg-white/10 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>Audit Trail</span>
            </button>
            <button
              onClick={() => setActiveTab('growth')}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 ${
                activeTab === 'growth' ? 'bg-[#D4AF37]/20 text-[#F3E5AB] shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
            >
              <BarChart3 className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>Analytics & Launch</span>
            </button>
            <button
              onClick={() => openPhase8Modal('workspaces')}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 bg-[#8B5CF6]/15 hover:bg-[#8B5CF6]/25 border border-[#8B5CF6]/30 text-purple-200 cursor-pointer"
              title="Agency Dashboard & Multi-Tenant Studio"
            >
              <Building2 className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>Agency & Enterprise</span>
            </button>
            <button
              onClick={() => openPhase9Modal('control-center')}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-amber-300 cursor-pointer"
              title="Phase 9 AI Agents Control Center & Approval Queue"
            >
              <Bot className="w-3.5 h-3.5 text-amber-400" />
              <span>AI Agents</span>
            </button>
            <button
              onClick={() => setCurrentView('help')}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-400 hover:text-white transition-colors flex items-center gap-1.5"
            >
              <HelpCircle className="w-3.5 h-3.5" />
              <span>Help</span>
            </button>
          </nav>
        </div>

        {/* User Account Controls */}
        <div className="flex items-center gap-3">
          {currentUser ? (
            <div className="flex items-center gap-3">
              <button
                onClick={() => setIsPricingModalOpen(true)}
                className="hidden lg:flex items-center gap-2 px-3 py-1.5 rounded-full bg-[#D4AF37]/10 border border-[#D4AF37]/30 text-[#F3E5AB] text-xs font-mono hover:bg-[#D4AF37]/20 transition-all cursor-pointer"
                title="Manage Plan & Quotas"
              >
                <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span className="capitalize font-bold">{currentUser.tier} Plan</span>
                <span className="text-slate-400">·</span>
                <span>{projects.length}/{maxProjectLimit} Sites</span>
              </button>

              {/* Demo user switcher dropdown */}
              <select
                value={currentUser.id}
                onChange={e => switchUser(e.target.value)}
                className="bg-black/60 border border-white/15 text-xs text-slate-300 rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-[#D4AF37]"
                title="Switch Customer Role"
              >
                {usersList.map(u => (
                  <option key={u.id} value={u.id} className="bg-slate-900">
                    {u.name} ({u.tier.toUpperCase()})
                  </option>
                ))}
              </select>

              <button
                onClick={logout}
                className="p-2 rounded-lg text-slate-400 hover:text-rose-300 hover:bg-rose-500/10 transition-colors cursor-pointer"
                title="Sign Out"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <button
              onClick={() => setIsAuthModalOpen(true)}
              className="px-3.5 py-1.5 rounded-lg border border-white/20 bg-white/5 text-xs font-bold text-white hover:bg-white/10"
            >
              Sign In
            </button>
          )}

          <button
            onClick={() => setIsNewProjectModalOpen(true)}
            className="px-3.5 py-2 rounded-lg bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow hover:brightness-110 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span className="hidden sm:inline">New Website</span>
          </button>
        </div>
      </header>

      {/* Main Body */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-6 md:p-8 space-y-8">
        
        {/* 1. PERSONALIZED WELCOME & QUOTA STATUS BANNER */}
        <section className="relative overflow-hidden rounded-2xl border border-white/10 bg-gradient-to-r from-[#12162A] via-[#0C0F22] to-[#080B16] p-6 md:p-8 shadow-xl">
          <div className="absolute top-0 right-0 w-96 h-96 bg-gradient-to-br from-[#8B5CF6]/15 via-[#D4AF37]/10 to-transparent blur-3xl pointer-events-none" />

          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase font-bold bg-[#D4AF37]/15 border border-[#D4AF37]/30 text-[#F3E5AB]">
                  NEXORA Customer Workspace
                </span>
                {currentUser?.isEmailVerified ? (
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase font-bold bg-emerald-500/15 border border-emerald-500/30 text-emerald-300 flex items-center gap-1">
                    <CheckCircle2 className="w-3 h-3 text-emerald-400" />
                    Verified Email
                  </span>
                ) : (
                  <button
                    onClick={handleSimulateEmailVerification}
                    className="px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase font-bold bg-amber-500/15 border border-amber-500/30 text-amber-300 flex items-center gap-1 hover:bg-amber-500/25 transition-colors"
                    title="Click to verify this email address"
                  >
                    <AlertTriangle className="w-3 h-3 text-amber-400" />
                    Unverified · Click to Verify
                  </button>
                )}
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-mono uppercase bg-purple-500/15 border border-purple-500/30 text-purple-300 font-bold">
                  {currentUser?.tier.toUpperCase()} Tier
                </span>
              </div>

              <h1 className="text-2xl md:text-3xl font-extrabold text-white font-display tracking-tight">
                Welcome back, {currentUser?.name || 'Creator'}.
              </h1>
              <p className="text-xs md:text-sm text-slate-400 leading-relaxed">
                Forge high-performance websites with editable section architecture, persistent server-side storage, and automated Gemini intelligence.
              </p>
            </div>

            {/* Quick Actions & Quota Gauge */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <div className="p-3 rounded-xl bg-black/40 border border-white/10 min-w-[160px]">
                <div className="flex justify-between items-center text-[10px] font-mono text-slate-400 mb-1">
                  <span>Site Quota</span>
                  <span className="font-bold text-white">{projects.length}/{maxProjectLimit}</span>
                </div>
                <div className="w-full h-2 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className={`h-full rounded-full transition-all duration-500 ${
                      projectUsagePercent > 80 ? 'bg-amber-400' : 'bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB]'
                    }`}
                    style={{ width: `${projectUsagePercent}%` }}
                  />
                </div>
                <div className="text-[10px] text-slate-500 font-mono mt-1 text-right">
                  {maxProjectLimit - projects.length > 0
                    ? `${maxProjectLimit - projects.length} slots remaining`
                    : 'Quota full · Upgrade to add'}
                </div>
              </div>

              <button
                onClick={() => setCurrentView('generator')}
                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-purple-600 to-indigo-600 text-white font-bold text-xs flex items-center justify-center gap-1.5 shadow hover:brightness-110 transition-all cursor-pointer"
              >
                <Sparkles className="w-4 h-4 text-amber-300" />
                <span>AI Generator Studio</span>
              </button>
            </div>
          </div>

          {/* Phase 6: AI Automation & Intelligent Website Management Quick-Launch Bar */}
          <div className="relative z-10 mt-6 pt-5 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <Sparkles className="w-4 h-4 text-[#D4AF37]" />
              <span className="font-bold text-white">Phase 6 Intelligent Management:</span>
              <span className="text-slate-400 hidden sm:inline">
                Manage SEO, Grounded Chatbots, Smart Forms, Content Studio, Health & Automations
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => openPhase6Modal('seo')}
                className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-[#F3E5AB] transition-colors"
              >
                SEO Assistant
              </button>
              <button
                onClick={() => openPhase6Modal('chatbot')}
                className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 transition-colors"
              >
                AI Chatbot Builder
              </button>
              <button
                onClick={() => openPhase6Modal('forms')}
                className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 transition-colors"
              >
                Smart Forms
              </button>
              <button
                onClick={() => openPhase6Modal('content')}
                className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 transition-colors"
              >
                Content Studio
              </button>
              <button
                onClick={() => openPhase6Modal('health')}
                className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-emerald-300 transition-colors"
              >
                Health Monitor
              </button>
              <button
                onClick={() => openPhase6Modal('automations')}
                className="px-3 py-1.5 rounded-lg bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 border border-[#D4AF37]/40 text-xs font-bold text-[#F3E5AB] transition-colors"
              >
                Automation Center
              </button>
            </div>
          </div>

          {/* Phase 7: E-Commerce, Appointments, CRM & AI Business Assistant Quick-Launch Bar */}
          <div className="relative z-10 mt-4 pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <ShoppingBag className="w-4 h-4 text-[#D4AF37]" />
              <span className="font-bold text-white">Phase 7 E-Commerce & Business Suite:</span>
              <span className="text-slate-400 hidden sm:inline">
                AI Store Builder, Products, Cart & Sandbox Checkout, Appointments, CRM & AI Business Assistant
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => openPhase7Modal('store-builder')}
                className="px-3 py-1.5 rounded-lg bg-[#D4AF37] hover:bg-[#e3be42] text-slate-950 text-xs font-extrabold transition-colors"
              >
                AI Store Builder
              </button>
              <button
                onClick={() => openPhase7Modal('products')}
                className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 transition-colors"
              >
                Product Catalog
              </button>
              <button
                onClick={() => openPhase7Modal('cart-checkout')}
                className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 transition-colors"
              >
                Cart & Checkout
              </button>
              <button
                onClick={() => openPhase7Modal('booking')}
                className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 transition-colors"
              >
                Appointments
              </button>
              <button
                onClick={() => openPhase7Modal('orders-analytics')}
                className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-emerald-300 transition-colors"
              >
                Orders & Revenue
              </button>
              <button
                onClick={() => openPhase7Modal('customers')}
                className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 transition-colors"
              >
                Customer CRM
              </button>
              <button
                onClick={() => openPhase7Modal('business-assistant')}
                className="px-3 py-1.5 rounded-lg bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 border border-[#D4AF37]/40 text-xs font-bold text-[#F3E5AB] transition-colors"
              >
                AI Business Assistant
              </button>
            </div>
          </div>

          {/* Phase 8: Agency, Enterprise & White-Label Platform Quick-Launch Bar */}
          <div className="relative z-10 mt-4 pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-300">
              <Building2 className="w-4 h-4 text-[#D4AF37]" />
              <span className="font-bold text-white">Phase 8 Agency & Enterprise Suite:</span>
              <span className="text-slate-400 hidden sm:inline">
                Multi-Tenant Workspaces, Clients CRM, Team RBAC, Client Approvals & Rollback, White-Label & Developer API
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => openPhase8Modal('workspaces')}
                className="px-3 py-1.5 rounded-lg bg-[#D4AF37] hover:bg-[#e3be42] text-slate-950 text-xs font-extrabold transition-colors cursor-pointer"
              >
                Agency Workspaces
              </button>
              <button
                onClick={() => openPhase8Modal('clients')}
                className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 transition-colors cursor-pointer"
              >
                Clients CRM
              </button>
              <button
                onClick={() => openPhase8Modal('team-rbac')}
                className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 transition-colors cursor-pointer"
              >
                Team & RBAC
              </button>
              <button
                onClick={() => openPhase8Modal('projects-review')}
                className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-purple-200 transition-colors cursor-pointer"
              >
                Approvals & Rollback
              </button>
              <button
                onClick={() => openPhase8Modal('whitelabel')}
                className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-slate-200 transition-colors cursor-pointer"
              >
                White-Label
              </button>
              <button
                onClick={() => openPhase8Modal('api-keys')}
                className="px-3 py-1.5 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-semibold text-sky-200 transition-colors cursor-pointer"
              >
                Developer API
              </button>
              <button
                onClick={() => openPhase8Modal('security-plans')}
                className="px-3 py-1.5 rounded-lg bg-[#D4AF37]/15 hover:bg-[#D4AF37]/25 border border-[#D4AF37]/40 text-xs font-bold text-[#F3E5AB] transition-colors cursor-pointer"
              >
                Enterprise Security & Plans
              </button>
            </div>
          </div>
        </section>

        {/* 2. RECENTLY EDITED WEBSITES CAROUSEL */}
        {(activeTab === 'projects' || activeTab === 'recent') && recentProjects.length > 0 && (
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Clock className="w-4 h-4 text-[#D4AF37]" />
                <h2 className="text-sm font-bold text-white tracking-wider uppercase font-mono">
                  Recently Edited Projects
                </h2>
              </div>
              <span className="text-[11px] text-slate-500 font-mono">
                Auto-saved & isolated to {currentUser?.email}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {recentProjects.map(project => {
                const updatedTime = new Date(project.updatedAt).toLocaleTimeString([], {
                  hour: '2-digit',
                  minute: '2-digit'
                });
                const updatedDate = new Date(project.updatedAt).toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric'
                });

                return (
                  <div
                    key={`recent-${project.id}`}
                    onClick={() => openProject(project, 'editor')}
                    className="p-4 rounded-xl border border-white/10 bg-[#0B0F23] hover:border-[#D4AF37]/50 hover:bg-[#101530] transition-all cursor-pointer group flex flex-col justify-between shadow-md"
                  >
                    <div>
                      <div className="flex items-center justify-between text-[10px] font-mono mb-2">
                        <span className="text-[#D4AF37] font-semibold uppercase">{project.industry}</span>
                        <span className={`px-2 py-0.5 rounded uppercase font-bold text-[9px] ${
                          project.status === 'published' ? 'bg-emerald-500/20 text-emerald-300' :
                          project.status === 'archived' ? 'bg-slate-700 text-slate-300' :
                          'bg-amber-500/20 text-amber-300'
                        }`}>
                          {project.status || 'draft'}
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-white group-hover:text-[#F3E5AB] transition-colors truncate">
                        {project.name}
                      </h3>
                      <p className="text-[11px] text-slate-400 line-clamp-1 mt-0.5">
                        {project.description}
                      </p>
                    </div>

                    <div className="pt-3 mt-3 border-t border-white/5 flex items-center justify-between text-[11px] text-slate-500">
                      <span>Edited {updatedDate} at {updatedTime}</span>
                      <span className="text-[#D4AF37] font-bold group-hover:translate-x-1 transition-transform">
                        Edit →
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* 3. MY WEBSITES TAB & PROJECT MANAGEMENT */}
        {activeTab === 'projects' && (
          <section className="space-y-6">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <h2 className="text-xl font-extrabold text-white font-display">
                  My Websites
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Organize, duplicate, rename, preview, and export your site fleet.
                </p>
              </div>

              {/* Status Filters & Search */}
              <div className="flex flex-wrap items-center gap-3">
                {/* Status Tabs */}
                <div className="flex items-center p-1 rounded-lg bg-black/40 border border-white/10 text-xs font-semibold">
                  <button
                    onClick={() => setSelectedStatus('All')}
                    className={`px-2.5 py-1 rounded-md transition-colors ${
                      selectedStatus === 'All' ? 'bg-white/15 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    All ({projects.length})
                  </button>
                  <button
                    onClick={() => setSelectedStatus('draft')}
                    className={`px-2.5 py-1 rounded-md transition-colors ${
                      selectedStatus === 'draft' ? 'bg-amber-500/20 text-amber-300' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Drafts ({draftCount})
                  </button>
                  <button
                    onClick={() => setSelectedStatus('published')}
                    className={`px-2.5 py-1 rounded-md transition-colors ${
                      selectedStatus === 'published' ? 'bg-emerald-500/20 text-emerald-300' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Live ({publishedCount})
                  </button>
                  <button
                    onClick={() => setSelectedStatus('archived')}
                    className={`px-2.5 py-1 rounded-md transition-colors ${
                      selectedStatus === 'archived' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    Archived ({archivedCount})
                  </button>
                </div>

                {/* Industry Filter */}
                <select
                  value={selectedIndustry}
                  onChange={e => setSelectedIndustry(e.target.value)}
                  className="px-2.5 py-1.5 text-xs rounded-lg bg-black/40 border border-white/10 text-slate-300 focus:outline-none focus:border-[#D4AF37]"
                >
                  <option value="All">All Industries</option>
                  <option value="Fashion Boutique">Fashion Boutique</option>
                  <option value="Beauty Brand">Beauty Brand</option>
                  <option value="Culinary & Fine Dining">Culinary & Dining</option>
                  <option value="Architecture & Portfolio">Architecture & Portfolio</option>
                  <option value="Technology & SaaS">Technology & SaaS</option>
                  <option value="Real Estate Development">Real Estate</option>
                </select>

                {/* Search Bar */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    placeholder="Filter websites..."
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                    className="pl-8 pr-3 py-1.5 text-xs rounded-lg bg-white/5 border border-white/10 text-white placeholder-slate-500 focus:outline-none focus:border-[#D4AF37] w-40 sm:w-56"
                  />
                </div>
              </div>
            </div>

            {/* Projects Grid */}
            {filteredProjects.length === 0 ? (
              <div className="p-16 rounded-2xl border border-white/10 bg-white/[0.01] text-center space-y-4">
                <div className="w-12 h-12 rounded-xl bg-white/5 mx-auto flex items-center justify-center text-slate-400">
                  <Layers className="w-6 h-6" />
                </div>
                <div className="max-w-md mx-auto">
                  <h3 className="text-base font-bold text-white font-display">No websites found</h3>
                  <p className="text-xs text-slate-400 mt-1">
                    {searchQuery || selectedStatus !== 'All'
                      ? 'No projects match your filter criteria.'
                      : 'You do not have any websites in this view yet. Start by generating an AI site or selecting a template.'}
                  </p>
                </div>
                <div className="flex justify-center gap-3">
                  <button
                    onClick={() => setIsNewProjectModalOpen(true)}
                    className="px-4 py-2 rounded-lg bg-[#D4AF37] text-slate-950 font-bold text-xs shadow hover:brightness-110"
                  >
                    Create New Website
                  </button>
                  <button
                    onClick={() => setCurrentView('generator')}
                    className="px-4 py-2 rounded-lg border border-purple-500/40 bg-purple-500/10 text-purple-200 font-bold text-xs hover:bg-purple-500/20"
                  >
                    AI Generator
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredProjects.map(project => {
                  const lastEdited = new Date(project.updatedAt).toLocaleDateString(undefined, {
                    month: 'short',
                    day: 'numeric',
                    year: 'numeric'
                  });

                  return (
                    <div
                      key={project.id}
                      className="rounded-2xl border border-white/10 bg-[#0B0F23] hover:border-[#D4AF37]/40 transition-all flex flex-col justify-between overflow-hidden group shadow-lg"
                    >
                      {/* Thumbnail Preview Area */}
                      <div
                        onClick={() => openProject(project, 'editor')}
                        className="h-44 p-5 flex flex-col justify-between relative cursor-pointer overflow-hidden border-b border-white/10"
                        style={{
                          backgroundColor: project.settings.theme.colors.background
                        }}
                      >
                        <div className="flex items-center justify-between z-10">
                          <span
                            className="text-[10px] font-mono uppercase tracking-wider font-bold px-2 py-0.5 rounded"
                            style={{
                              backgroundColor: `${project.settings.theme.colors.accent}20`,
                              color: project.settings.theme.colors.accent
                            }}
                          >
                            {project.industry}
                          </span>
                          <span className={`text-[9px] font-mono px-2 py-0.5 rounded uppercase font-bold ${
                            project.status === 'published' ? 'bg-emerald-500/30 text-emerald-300' :
                            project.status === 'archived' ? 'bg-slate-700 text-slate-300' :
                            'bg-black/60 text-amber-300'
                          }`}>
                            {project.status || 'draft'}
                          </span>
                        </div>

                        {/* Visual mini-canvas representation */}
                        <div className="my-auto z-10 text-center">
                          <h4
                            className="text-lg font-extrabold tracking-tight truncate px-2"
                            style={{ color: project.settings.theme.colors.text }}
                          >
                            {project.name}
                          </h4>
                          <p
                            className="text-xs max-w-xs mx-auto line-clamp-1 mt-1 opacity-70"
                            style={{ color: project.settings.theme.colors.muted }}
                          >
                            {project.description}
                          </p>
                        </div>

                        {/* Bottom preview info */}
                        <div className="flex items-center justify-between text-[10px] font-mono z-10 opacity-60">
                          <span>{project.pages.length} Pages</span>
                          <span>{project.settings.theme.fontFamily}</span>
                        </div>

                        {/* Hover Overlay */}
                        <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-3 backdrop-blur-[2px] z-20">
                          <button
                            onClick={e => {
                              e.stopPropagation();
                              openProject(project, 'editor');
                            }}
                            className="px-3 py-1.5 rounded-lg bg-[#D4AF37] text-slate-950 font-bold text-xs shadow hover:brightness-110 flex items-center gap-1.5"
                          >
                            <Edit3 className="w-3.5 h-3.5" /> Continue Edit
                          </button>
                          <button
                            onClick={e => {
                              e.stopPropagation();
                              openProject(project, 'preview');
                            }}
                            className="px-3 py-1.5 rounded-lg bg-black/80 text-white font-medium text-xs border border-white/20 hover:border-white/50 flex items-center gap-1.5"
                          >
                            <Eye className="w-3.5 h-3.5" /> Preview
                          </button>
                        </div>
                      </div>

                      {/* Card Details & Actions Footer */}
                      <div className="p-4 flex items-center justify-between gap-4 text-xs">
                        <div>
                          <div className="font-bold text-white truncate max-w-[180px]">{project.name}</div>
                          <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                            Last edited {lastEdited}
                          </div>
                        </div>

                        {/* Actions Menu Dropdown */}
                        <div className="relative">
                          <button
                            onClick={() => setMenuOpenId(menuOpenId === project.id ? null : project.id)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
                          >
                            <MoreVertical className="w-4 h-4" />
                          </button>

                          {menuOpenId === project.id && (
                            <div className="absolute right-0 bottom-full mb-1 w-48 rounded-xl border border-white/15 bg-[#12162A] shadow-2xl p-1 z-30 animate-fade-in text-xs">
                              <button
                                onClick={() => {
                                  openProject(project, 'editor');
                                  setMenuOpenId(null);
                                }}
                                className="w-full text-left px-3 py-1.5 rounded hover:bg-white/10 flex items-center gap-2 text-slate-200"
                              >
                                <Edit3 className="w-3.5 h-3.5 text-[#D4AF37]" /> Open in Editor
                              </button>
                              <button
                                onClick={() => {
                                  openProject(project, 'preview');
                                  setMenuOpenId(null);
                                }}
                                className="w-full text-left px-3 py-1.5 rounded hover:bg-white/10 flex items-center gap-2 text-slate-200"
                              >
                                <Eye className="w-3.5 h-3.5 text-blue-400" /> Live Preview
                              </button>
                              <button
                                onClick={() => {
                                  setRenameProject(project);
                                  setRenameInput(project.name);
                                  setMenuOpenId(null);
                                }}
                                className="w-full text-left px-3 py-1.5 rounded hover:bg-white/10 flex items-center gap-2 text-slate-200"
                              >
                                <FileCode className="w-3.5 h-3.5 text-purple-400" /> Rename Website
                              </button>
                              <button
                                onClick={() => {
                                  duplicateProject(project.id);
                                  setMenuOpenId(null);
                                }}
                                className="w-full text-left px-3 py-1.5 rounded hover:bg-white/10 flex items-center gap-2 text-slate-200"
                              >
                                <Copy className="w-3.5 h-3.5 text-emerald-400" /> Duplicate Project
                              </button>

                              {/* Status Toggles */}
                              <div className="my-1 border-t border-white/10 pt-1">
                                <div className="px-3 py-1 text-[10px] font-mono text-slate-400 uppercase">Status</div>
                                <button
                                  onClick={() => handleToggleProjectStatus(project, 'draft')}
                                  className="w-full text-left px-3 py-1 rounded hover:bg-white/10 text-amber-300 text-[11px]"
                                >
                                  • Mark as Draft
                                </button>
                                <button
                                  onClick={() => handleToggleProjectStatus(project, 'published')}
                                  className="w-full text-left px-3 py-1 rounded hover:bg-white/10 text-emerald-300 text-[11px]"
                                >
                                  • Mark as Published
                                </button>
                                <button
                                  onClick={() => handleToggleProjectStatus(project, 'archived')}
                                  className="w-full text-left px-3 py-1 rounded hover:bg-white/10 text-slate-400 text-[11px]"
                                >
                                  • Archive Website
                                </button>
                              </div>

                              <div className="border-t border-white/10 my-1" />
                              <button
                                onClick={() => {
                                  setDeleteConfirmProject(project);
                                  setMenuOpenId(null);
                                }}
                                className="w-full text-left px-3 py-1.5 rounded hover:bg-rose-500/20 text-rose-400 flex items-center gap-2"
                              >
                                <Trash2 className="w-3.5 h-3.5 text-rose-400" /> Delete Website
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}

        {/* 4. COMPREHENSIVE ACCOUNT SETTINGS TAB */}
        {activeTab === 'account' && currentUser && (
          <div className="space-y-8 max-w-4xl mx-auto">
            <div>
              <h2 className="text-2xl font-bold text-white font-display">
                Account & Security Settings
              </h2>
              <p className="text-xs text-slate-400 mt-1">
                Manage your credentials, subscription entitlements, password security, and storage isolation.
              </p>
            </div>

            {/* Profile Overview Card */}
            <div className="p-6 rounded-2xl border border-white/10 bg-[#0B0F23] space-y-5 shadow-xl">
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <div className="flex items-center gap-4">
                  <img
                    src={currentUser.avatar || `https://api.dicebear.com/7.x/bottts/svg?seed=${currentUser.name}`}
                    alt={currentUser.name}
                    className="w-14 h-14 rounded-2xl border border-[#D4AF37]/40 bg-black/40 p-1"
                  />
                  <div>
                    <h3 className="text-base font-bold text-white">{currentUser.name}</h3>
                    <p className="text-xs text-slate-400 font-mono">{currentUser.email}</p>
                    <div className="flex items-center gap-2 mt-1">
                      <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-[#D4AF37]/15 text-[#F3E5AB]">
                        {currentUser.tier.toUpperCase()} Member
                      </span>
                      {currentUser.isEmailVerified && (
                        <span className="text-[10px] font-mono text-emerald-400 flex items-center gap-0.5">
                          <CheckCircle2 className="w-3 h-3" /> Verified
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <button
                  onClick={logout}
                  className="px-3.5 py-1.5 rounded-lg border border-rose-500/30 bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" /> Sign Out
                </button>
              </div>

              {/* Display Name Editor */}
              <form onSubmit={handleSaveProfileName} className="space-y-3 pt-2">
                <h4 className="text-xs font-semibold uppercase font-mono text-slate-300">
                  Update Display Name
                </h4>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={profileName}
                    onChange={e => setProfileName(e.target.value)}
                    required
                    className="flex-1 px-3 py-2 text-xs rounded-xl bg-black/50 border border-white/15 text-white focus:outline-none focus:border-[#D4AF37]"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-[#D4AF37] text-slate-950 font-bold text-xs hover:brightness-110"
                  >
                    Save Name
                  </button>
                </div>
              </form>
            </div>

            {/* Password Security Form */}
            <div className="p-6 rounded-2xl border border-white/10 bg-[#0B0F23] space-y-4 shadow-xl">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#D4AF37]" />
                <h3 className="text-sm font-bold text-white uppercase font-mono tracking-wider">
                  Password & Security
                </h3>
              </div>
              <p className="text-xs text-slate-400">
                Passwords are cryptographically salted and hashed using scrypt. Passwords are never stored plaintext.
              </p>

              {passwordSuccess && (
                <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                  <span>{passwordSuccess}</span>
                </div>
              )}

              {passwordError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                  <span>{passwordError}</span>
                </div>
              )}

              <form onSubmit={handleChangePasswordSubmit} className="space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] text-slate-300 mb-1">Current Password</label>
                    <input
                      type="password"
                      value={currentPassword}
                      onChange={e => setCurrentPassword(e.target.value)}
                      placeholder="••••••••••••"
                      className="w-full px-3 py-2 text-xs rounded-xl bg-black/50 border border-white/15 text-white focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-300 mb-1">New Password</label>
                    <input
                      type="password"
                      required
                      value={newPassword}
                      onChange={e => setNewPassword(e.target.value)}
                      placeholder="Min 6 characters"
                      className="w-full px-3 py-2 text-xs rounded-xl bg-black/50 border border-white/15 text-white focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-300 mb-1">Confirm New Password</label>
                    <input
                      type="password"
                      required
                      value={confirmPassword}
                      onChange={e => setConfirmPassword(e.target.value)}
                      placeholder="Repeat new password"
                      className="w-full px-3 py-2 text-xs rounded-xl bg-black/50 border border-white/15 text-white focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                </div>

                <div className="flex justify-end pt-2">
                  <button
                    type="submit"
                    disabled={isUpdatingPassword}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-slate-950 font-bold text-xs hover:brightness-110 disabled:opacity-50"
                  >
                    {isUpdatingPassword ? 'Updating...' : 'Update Password'}
                  </button>
                </div>
              </form>
            </div>

            {/* Subscription & Entitlements Card (Phase 4 Foundation) */}
            <div className="p-6 rounded-2xl border border-white/10 bg-[#0B0F23] space-y-4 shadow-xl">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <CreditCard className="w-4 h-4 text-[#D4AF37]" />
                  <h3 className="text-sm font-bold text-white uppercase font-mono tracking-wider">
                    Subscription & Quotas (Phase 4 Architecture)
                  </h3>
                </div>
                <span className="text-[10px] font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded border border-emerald-500/20">
                  Status: {currentUser.subscriptionStatus.toUpperCase()}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 rounded-xl border border-white/10 bg-black/40">
                  <div className="text-[11px] text-slate-400 font-mono uppercase">Current Plan</div>
                  <div className="text-xl font-bold text-white capitalize mt-1 font-display">
                    {currentUser.tier}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-1">Tier permissions enforced on server</div>
                </div>

                <div className="p-4 rounded-xl border border-white/10 bg-black/40">
                  <div className="text-[11px] text-slate-400 font-mono uppercase">Project Allowance</div>
                  <div className="text-xl font-bold text-[#F3E5AB] mt-1 font-mono">
                    {projects.length} / {maxProjectLimit}
                  </div>
                  <div className="text-[10px] text-slate-500 mt-1">Simulated quota per tier</div>
                </div>

                <div className="p-4 rounded-xl border border-white/10 bg-black/40">
                  <div className="text-[11px] text-slate-400 font-mono uppercase">AI Forge Credits</div>
                  <div className="text-xl font-bold text-white mt-1 font-mono">
                    {currentUser.credits} left
                  </div>
                  <div className="text-[10px] text-slate-500 mt-1">Refreshes monthly cycle</div>
                </div>
              </div>

              <div className="p-3 rounded-xl bg-purple-500/10 border border-purple-500/20 text-xs text-purple-200 flex items-center justify-between">
                <span>Want to test higher limits or agency privileges?</span>
                <button
                  onClick={() => setIsPricingModalOpen(true)}
                  className="px-3 py-1 rounded-lg bg-[#D4AF37] text-slate-950 font-bold text-xs"
                >
                  View Plans
                </button>
              </div>
            </div>

            {/* Backend Readiness & Checklist Card */}
            <div className="p-6 rounded-2xl border border-white/10 bg-[#0B0F23] space-y-4 shadow-xl">
              <div className="flex items-center gap-2">
                <Server className="w-4 h-4 text-emerald-400" />
                <h3 className="text-sm font-bold text-white uppercase font-mono tracking-wider">
                  Backend Architecture & Deployment Checklist
                </h3>
              </div>
              <p className="text-xs text-slate-400">
                Phase 3 operates on an encrypted Node.js/Express server storage engine. Below is the deployment checklist for connecting Firestore and Firebase Authentication:
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                <div className="p-3 rounded-xl bg-black/40 border border-white/10 space-y-1.5">
                  <div className="font-bold text-white flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>User Data Isolation</span>
                  </div>
                  <p className="text-slate-400 text-[11px]">
                    Projects and media assets are partitioned by authenticated user ID; cross-account access is strictly rejected.
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-black/40 border border-white/10 space-y-1.5">
                  <div className="font-bold text-white flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>Cryptographic Hashing</span>
                  </div>
                  <p className="text-slate-400 text-[11px]">
                    Passwords run through scrypt with 16-byte random salts. Raw passwords never touch the database.
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-black/40 border border-white/10 space-y-1.5">
                  <div className="font-bold text-white flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>Debounced Autosave</span>
                  </div>
                  <p className="text-slate-400 text-[11px]">
                    2.5-second debounced save on keystroke with fallback to offline localStorage if network drops.
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-black/40 border border-white/10 space-y-1.5">
                  <div className="font-bold text-white flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                    <span>Subscription Tamper Protection</span>
                  </div>
                  <p className="text-slate-400 text-[11px]">
                    Client updates to tier, credits, and project quotas are sanitized and discarded on the server.
                  </p>
                </div>
              </div>
            </div>

            {/* Danger Zone: Account Deletion */}
            <div className="p-6 rounded-2xl border border-rose-500/30 bg-rose-950/10 space-y-3">
              <div className="flex items-center gap-2 text-rose-400">
                <ShieldAlert className="w-4 h-4" />
                <h3 className="text-sm font-bold font-mono uppercase tracking-wider">
                  Danger Zone · Account Deletion
                </h3>
              </div>
              <p className="text-xs text-slate-300">
                Deleting your account will immediately purge all your created websites, generated media, and database records permanently.
              </p>
              <button
                onClick={() => setIsDeleteAccountOpen(true)}
                className="px-4 py-2 rounded-xl bg-rose-600/80 hover:bg-rose-600 text-white font-bold text-xs transition-colors"
              >
                Request Account Deletion
              </button>
            </div>
          </div>
        )}

        {/* 5. AUDIT TRAIL TAB */}
        {activeTab === 'audit' && (
          <div className="space-y-4">
            <div>
              <h2 className="text-xl font-bold text-white font-display">Account Audit Logs</h2>
              <p className="text-xs text-slate-400 mt-0.5">
                Activity log tracking creations, saves, authentications, exports, and security actions.
              </p>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#0B0F23] overflow-hidden shadow-xl">
              <table className="w-full text-left text-xs">
                <thead className="bg-black/40 border-b border-white/10 text-slate-400 uppercase tracking-wider font-mono text-[10px]">
                  <tr>
                    <th className="p-3.5">Action</th>
                    <th className="p-3.5">Resource</th>
                    <th className="p-3.5">Details</th>
                    <th className="p-3.5">Timestamp</th>
                    <th className="p-3.5">IP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/5 font-mono">
                  {auditLogs.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="p-6 text-center text-slate-500">
                        No audit records currently available.
                      </td>
                    </tr>
                  ) : (
                    auditLogs.map(log => (
                      <tr key={log.id} className="hover:bg-white/[0.02]">
                        <td className="p-3.5 font-bold text-[#D4AF37]">{log.action}</td>
                        <td className="p-3.5 text-slate-300">{log.resourceName || log.resourceType}</td>
                        <td className="p-3.5 text-slate-400 font-sans">{log.details}</td>
                        <td className="p-3.5 text-slate-500 tabular-nums">
                          {new Date(log.timestamp).toLocaleString()}
                        </td>
                        <td className="p-3.5 text-slate-500">{log.ipAddress || '127.0.0.1'}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* 5. GROWTH, ANALYTICS, REFERRALS & LAUNCH READINESS TAB */}
        {activeTab === 'growth' && <GrowthAndLaunchPanel />}
      </main>

      {/* RENAME PROJECT MODAL */}
      {renameProject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-md rounded-2xl border border-white/15 bg-[#0B0F23] p-6 space-y-4">
            <h3 className="text-base font-bold text-white font-display">Rename Website</h3>
            <form onSubmit={handleConfirmRename} className="space-y-4">
              <div>
                <label className="block text-xs text-slate-300 mb-1">New Website Name</label>
                <input
                  type="text"
                  value={renameInput}
                  onChange={e => setRenameInput(e.target.value)}
                  autoFocus
                  required
                  className="w-full px-3 py-2 text-sm rounded bg-black/50 border border-white/15 text-white focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRenameProject(null)}
                  className="px-3 py-1.5 text-xs text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded-lg bg-[#D4AF37] text-slate-950 font-bold text-xs"
                >
                  Save Name
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* DELETE PROJECT CONFIRMATION MODAL */}
      {deleteConfirmProject && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-md rounded-2xl border border-rose-500/30 bg-[#0E070A] p-6 space-y-4">
            <div className="flex items-center gap-2 text-rose-400">
              <AlertTriangle className="w-5 h-5" />
              <h3 className="text-base font-bold font-display">Delete Website Confirmation</h3>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              This action is permanent and cannot be undone. To confirm, please type the project name{' '}
              <strong className="text-white select-all font-mono">"{deleteConfirmProject.name}"</strong> below:
            </p>
            <input
              type="text"
              value={deleteNameInput}
              onChange={e => setDeleteNameInput(e.target.value)}
              placeholder="Type website name to confirm"
              autoFocus
              className="w-full px-3 py-2 text-xs rounded bg-black/60 border border-rose-500/30 text-white focus:outline-none focus:border-rose-400"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDeleteConfirmProject(null)}
                className="px-3 py-1.5 text-xs text-slate-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                disabled={deleteNameInput !== deleteConfirmProject.name}
                className="px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white font-bold text-xs transition-colors"
              >
                Permanently Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {/* DELETE ACCOUNT CONFIRMATION MODAL */}
      {isDeleteAccountOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
          <div className="w-full max-w-md rounded-2xl border border-rose-500/40 bg-[#12070A] p-6 space-y-4">
            <div className="flex items-center gap-2 text-rose-400">
              <ShieldAlert className="w-5 h-5" />
              <h3 className="text-base font-bold font-display">Confirm Permanent Account Deletion</h3>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">
              This will permanently delete your account, authentication tokens, all <strong className="text-white">{projects.length} websites</strong>, and custom uploaded media assets.
            </p>
            <form onSubmit={handleDeleteAccountSubmit} className="space-y-4">
              <div>
                <label className="block text-xs text-slate-400 mb-1">
                  Type your email address <strong className="text-white font-mono">{currentUser?.email}</strong> to confirm:
                </label>
                <input
                  type="email"
                  required
                  value={deleteEmailConfirm}
                  onChange={e => setDeleteEmailConfirm(e.target.value)}
                  placeholder="Enter your email"
                  className="w-full px-3 py-2 text-xs rounded bg-black/60 border border-rose-500/30 text-white focus:outline-none focus:border-rose-400"
                />
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsDeleteAccountOpen(false)}
                  className="px-3 py-1.5 text-xs text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isDeletingAccount || deleteEmailConfirm.toLowerCase() !== currentUser?.email.toLowerCase()}
                  className="px-4 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 disabled:opacity-40 text-white font-bold text-xs transition-colors"
                >
                  {isDeletingAccount ? 'Purging...' : 'Delete My Account'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
