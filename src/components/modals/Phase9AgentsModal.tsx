/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useTransition } from 'react';
import {
  Bot,
  Cpu,
  ShieldCheck,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Layout,
  Search,
  MessageSquare,
  HeartPulse,
  ShoppingBag,
  Sliders,
  Calendar,
  Database,
  Sparkles,
  RefreshCw,
  Play,
  Pause,
  Power,
  Eye,
  Check,
  X,
  ChevronRight,
  TrendingUp,
  Coins,
  Lock,
  UserCheck,
  FileText,
  Trash2,
  Plus,
  Clock,
  ArrowRight,
  Send,
  Zap
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  AgentId,
  AgentStatus,
  AgentPermissionMode,
  AgentDefinition,
  AgentApprovalAction,
  AgentTask,
  AgentMemoryItem,
  AgentSchedule,
  AgentHealthCheckResult,
  AdminAIOperationsSummary
} from '../../types/schema';

export const Phase9AgentsModal: React.FC = () => {
  const {
    isPhase9ModalOpen,
    setIsPhase9ModalOpen,
    phase9InitialTab,
    currentProject,
    currentUser,
    showToast,
    projects
  } = useApp();

  const [activeTab, setActiveTab] = useState<string>(phase9InitialTab || 'control-center');
  const [agents, setAgents] = useState<AgentDefinition[]>([]);
  const [approvals, setApprovals] = useState<AgentApprovalAction[]>([]);
  const [tasks, setTasks] = useState<AgentTask[]>([]);
  const [memories, setMemories] = useState<AgentMemoryItem[]>([]);
  const [schedules, setSchedules] = useState<AgentSchedule[]>([]);
  const [adminSummary, setAdminSummary] = useState<AdminAIOperationsSummary | null>(null);
  const [loading, setLoading] = useState(false);
  const [selectedProjectId, setSelectedProjectId] = useState<string>(currentProject?.id || '');

  // Architect Agent Sub-state
  const [architectPrompt, setArchitectPrompt] = useState('Draft an architectural testimonials and client trust section with fluid responsive layout');
  const [architectTaskType, setArchitectTaskType] = useState<'layout_analysis' | 'draft_section' | 'accessibility_audit'>('draft_section');
  const [architectResult, setArchitectResult] = useState<any>(null);
  const [architectRunning, setArchitectRunning] = useState(false);

  // SEO Agent Sub-state
  const [seoTargetTopic, setSeoTargetTopic] = useState('luxury bespoke crafts & private consultations');
  const [seoResult, setSeoResult] = useState<any>(null);
  const [seoRunning, setSeoRunning] = useState(false);

  // Customer Support Agent Sub-state
  const [chatInput, setChatInput] = useState('');
  const [chatHistory, setChatHistory] = useState<Array<{ sender: 'visitor' | 'agent'; text: string; escalated?: boolean }>>([
    {
      sender: 'agent',
      text: 'Hello! I am the automated NEXORA SiteForge AI concierge. How may I assist you with our catalog, shipping guidelines, or appointment bookings today?'
    }
  ]);
  const [supportRunning, setSupportRunning] = useState(false);

  // Health Sentinel Sub-state
  const [healthReport, setHealthReport] = useState<AgentHealthCheckResult | null>(null);
  const [healthRunning, setHealthRunning] = useState(false);

  // Commerce Ops Sub-state
  const [commerceTaskType, setCommerceTaskType] = useState<'low_stock_audit' | 'draft_product_description' | 'draft_promo_campaign'>('low_stock_audit');
  const [commerceResult, setCommerceResult] = useState<any>(null);
  const [commerceRunning, setCommerceRunning] = useState(false);

  // Memory creation sub-state
  const [newMemoryCategory, setNewMemoryCategory] = useState<AgentMemoryItem['category']>('brand_guidelines');
  const [newMemoryTitle, setNewMemoryTitle] = useState('');
  const [newMemoryContent, setNewMemoryContent] = useState('');
  const [isAddingMemory, setIsAddingMemory] = useState(false);

  // Set default project on open
  useEffect(() => {
    if (currentProject?.id) {
      setSelectedProjectId(currentProject.id);
    } else if (projects.length > 0) {
      setSelectedProjectId(projects[0].id);
    }
  }, [currentProject, projects]);

  useEffect(() => {
    if (phase9InitialTab) {
      setActiveTab(phase9InitialTab);
    }
  }, [phase9InitialTab]);

  const getAgentAuthHeaders = (withJson = true): Record<string, string> => {
    const headers: Record<string, string> = {};
    if (withJson) headers['Content-Type'] = 'application/json';
    const token = typeof window !== 'undefined' ? localStorage.getItem('nexora_session_token') : null;
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
      headers['x-session-token'] = token;
    }
    return headers;
  };

  // Load all initial agent data
  const loadAgentData = async () => {
    const token = typeof window !== 'undefined' ? localStorage.getItem('nexora_session_token') : null;
    if (!token) return;
    setLoading(true);
    try {
      const headers = getAgentAuthHeaders();

      const [agentsRes, approvalsRes, tasksRes, memoriesRes, schedulesRes] = await Promise.all([
        fetch('/api/agents', { headers }),
        fetch('/api/agents/approvals', { headers }),
        fetch('/api/agents/tasks', { headers }),
        fetch('/api/agents/memories', { headers }),
        fetch('/api/agents/schedules', { headers })
      ]);

      if (agentsRes.ok) {
        const data = await agentsRes.json();
        setAgents(data.agents || []);
      }
      if (approvalsRes.ok) {
        const data = await approvalsRes.json();
        setApprovals(data.approvals || []);
      }
      if (tasksRes.ok) {
        const data = await tasksRes.json();
        setTasks(data.tasks || []);
      }
      if (memoriesRes.ok) {
        const data = await memoriesRes.json();
        setMemories(data.memories || []);
      }
      if (schedulesRes.ok) {
        const data = await schedulesRes.json();
        setSchedules(data.schedules || []);
      }
      if (currentUser?.role === 'admin') {
        const adminRes = await fetch('/api/admin/ai-operations', { headers });
        if (adminRes.ok) {
          const data = await adminRes.json();
          setAdminSummary(data.summary || null);
        }
      }
    } catch (err) {
      console.error('Failed to load agent data:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isPhase9ModalOpen) {
      loadAgentData();
    }
  }, [isPhase9ModalOpen, currentUser]);

  if (!isPhase9ModalOpen) return null;

  // Toggle Agent Status (active / paused / disabled)
  const handleToggleAgentStatus = async (agentId: AgentId, newStatus: AgentStatus) => {
    try {
      const res = await fetch(`/api/agents/${agentId}/config`, {
        method: 'PUT',
        headers: getAgentAuthHeaders(),
        body: JSON.stringify({ status: newStatus })
      });
      if (res.ok) {
        showToast(`Agent status updated to ${newStatus.toUpperCase()}`, 'success');
        loadAgentData();
      }
    } catch (err) {
      showToast('Failed to update agent status', 'error');
    }
  };

  // Update Agent Permission Mode (OBSERVE, ASSIST, AUTOMATE)
  const handleUpdatePermissionMode = async (agentId: AgentId, mode: AgentPermissionMode) => {
    try {
      const res = await fetch(`/api/agents/${agentId}/config`, {
        method: 'PUT',
        headers: getAgentAuthHeaders(),
        body: JSON.stringify({ permissionMode: mode })
      });
      if (res.ok) {
        showToast(`Permission mode set to ${mode}`, 'success');
        loadAgentData();
      }
    } catch (err) {
      showToast('Failed to update permission mode', 'error');
    }
  };

  // Approve action from Human Approval Center
  const handleApproveAction = async (approvalId: string) => {
    try {
      const res = await fetch(`/api/agents/approvals/${approvalId}/approve`, {
        method: 'POST',
        headers: getAgentAuthHeaders(),
        body: JSON.stringify({ resolutionNote: 'Approved by website owner via Human Approval Center' })
      });
      if (res.ok) {
        showToast('Approved! Proposed changes applied to website.', 'success');
        loadAgentData();
      } else {
        const data = await res.json();
        showToast(data.error || 'Failed to approve action', 'error');
      }
    } catch (err) {
      showToast('Error approving action', 'error');
    }
  };

  // Reject action from Human Approval Center
  const handleRejectAction = async (approvalId: string) => {
    try {
      const res = await fetch(`/api/agents/approvals/${approvalId}/reject`, {
        method: 'POST',
        headers: getAgentAuthHeaders(),
        body: JSON.stringify({ resolutionNote: 'Dismissed by website owner' })
      });
      if (res.ok) {
        showToast('Proposed action dismissed.', 'info');
        loadAgentData();
      }
    } catch (err) {
      showToast('Error rejecting action', 'error');
    }
  };

  // Execute SiteForge Architect Agent
  const handleRunArchitect = async () => {
    if (!selectedProjectId) {
      showToast('Please select a target project', 'error');
      return;
    }
    setArchitectRunning(true);
    setArchitectResult(null);
    try {
      const res = await fetch('/api/agents/architect/run', {
        method: 'POST',
        headers: getAgentAuthHeaders(),
        body: JSON.stringify({
          projectId: selectedProjectId,
          taskType: architectTaskType,
          instruction: architectPrompt
        })
      });
      const data = await res.json();
      if (res.ok) {
        setArchitectResult(data);
        showToast('Architect task completed with live diff', 'success');
        loadAgentData();
      } else {
        showToast(data.error || 'Architect execution failed', 'error');
      }
    } catch (err) {
      showToast('Architect execution network error', 'error');
    } finally {
      setArchitectRunning(false);
    }
  };

  // Execute SEO Agent
  const handleRunSEO = async () => {
    if (!selectedProjectId) {
      showToast('Please select a target project', 'error');
      return;
    }
    setSeoRunning(true);
    setSeoResult(null);
    try {
      const res = await fetch('/api/agents/seo_marketing/run', {
        method: 'POST',
        headers: getAgentAuthHeaders(),
        body: JSON.stringify({
          projectId: selectedProjectId,
          taskType: 'metadata_audit',
          instruction: seoTargetTopic
        })
      });
      const data = await res.json();
      if (res.ok) {
        setSeoResult(data);
        showToast('SEO & Marketing review completed', 'success');
        loadAgentData();
      } else {
        showToast(data.error || 'SEO execution failed', 'error');
      }
    } catch (err) {
      showToast('SEO execution network error', 'error');
    } finally {
      setSeoRunning(false);
    }
  };

  // Send message to Customer Support Agent
  const handleSendSupportMessage = async () => {
    if (!chatInput.trim()) return;
    const msg = chatInput.trim();
    setChatInput('');
    setChatHistory(prev => [...prev, { sender: 'visitor', text: msg }]);
    setSupportRunning(true);

    try {
      const res = await fetch('/api/agents/customer_support/run', {
        method: 'POST',
        headers: getAgentAuthHeaders(),
        body: JSON.stringify({
          projectId: selectedProjectId,
          visitorMessage: msg,
          conversationHistory: chatHistory
        })
      });
      const data = await res.json();
      if (res.ok && data.agentReply) {
        setChatHistory(prev => [
          ...prev,
          {
            sender: 'agent',
            text: data.agentReply,
            escalated: data.isEscalatedToHuman
          }
        ]);
        if (data.isEscalatedToHuman) {
          showToast('Inquiry flagged and escalated to human customer care team', 'info');
        }
        loadAgentData();
      } else {
        setChatHistory(prev => [
          ...prev,
          { sender: 'agent', text: 'I apologize, our support agent is currently offline. Please leave an inquiry in our contact form.' }
        ]);
      }
    } catch (err) {
      setChatHistory(prev => [
        ...prev,
        { sender: 'agent', text: 'Connection interrupted. Please try again shortly.' }
      ]);
    } finally {
      setSupportRunning(false);
    }
  };

  // Execute Website Health Sentinel
  const handleRunHealthCheck = async () => {
    if (!selectedProjectId) {
      showToast('Please select a target project', 'error');
      return;
    }
    setHealthRunning(true);
    try {
      const res = await fetch('/api/agents/website_health/run', {
        method: 'POST',
        headers: getAgentAuthHeaders(),
        body: JSON.stringify({ projectId: selectedProjectId })
      });
      const data = await res.json();
      if (res.ok) {
        setHealthReport(data.healthReport);
        showToast(`Health sentinel finished. Score: ${data.healthReport?.overallScore}/100`, 'success');
        loadAgentData();
      }
    } catch (err) {
      showToast('Health check execution failed', 'error');
    } finally {
      setHealthRunning(false);
    }
  };

  // Execute Commerce Operations Agent
  const handleRunCommerceOps = async () => {
    if (!selectedProjectId) {
      showToast('Please select a target project', 'error');
      return;
    }
    setCommerceRunning(true);
    setCommerceResult(null);
    try {
      const res = await fetch('/api/agents/commerce_ops/run', {
        method: 'POST',
        headers: getAgentAuthHeaders(),
        body: JSON.stringify({
          projectId: selectedProjectId,
          taskType: commerceTaskType
        })
      });
      const data = await res.json();
      if (res.ok) {
        setCommerceResult(data);
        showToast('Commerce ops audit complete', 'success');
        loadAgentData();
      }
    } catch (err) {
      showToast('Commerce agent execution failed', 'error');
    } finally {
      setCommerceRunning(false);
    }
  };

  // Add Memory Item
  const handleSaveMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newMemoryTitle.trim() || !newMemoryContent.trim()) return;

    try {
      const res = await fetch('/api/agents/memories', {
        method: 'POST',
        headers: getAgentAuthHeaders(),
        body: JSON.stringify({
          projectId: selectedProjectId,
          category: newMemoryCategory,
          title: newMemoryTitle,
          content: newMemoryContent,
          isApproved: true
        })
      });
      if (res.ok) {
        showToast('Brand memory context saved to agent memory store', 'success');
        setNewMemoryTitle('');
        setNewMemoryContent('');
        setIsAddingMemory(false);
        loadAgentData();
      }
    } catch (err) {
      showToast('Failed to save memory item', 'error');
    }
  };

  // Delete Memory Item
  const handleDeleteMemory = async (id: string) => {
    try {
      const res = await fetch(`/api/agents/memories/${id}`, {
        method: 'DELETE',
        headers: getAgentAuthHeaders(false)
      });
      if (res.ok) {
        showToast('Memory item removed', 'info');
        loadAgentData();
      }
    } catch (err) {
      showToast('Failed to delete memory item', 'error');
    }
  };

  // Dispatch scheduled task now
  const handleRunScheduleNow = async (schedId: string) => {
    try {
      const res = await fetch(`/api/agents/schedules/${schedId}/run`, {
        method: 'POST',
        headers: getAgentAuthHeaders()
      });
      const data = await res.json();
      if (res.ok) {
        showToast(data.message || 'Scheduled task dispatched', 'success');
        loadAgentData();
      } else {
        showToast(data.error || 'Execution failed', 'error');
      }
    } catch (err) {
      showToast('Error dispatching task', 'error');
    }
  };

  const pendingApprovalsCount = approvals.filter(a => a.status === 'pending_approval').length;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-md p-4 sm:p-6 overflow-y-auto">
      <div className="relative w-full max-w-6xl bg-neutral-900 border border-neutral-800 rounded-2xl shadow-2xl text-neutral-100 flex flex-col max-h-[92vh] overflow-hidden">
        
        {/* Header */}
        <div className="px-6 py-4 border-b border-neutral-800 bg-neutral-950/60 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-amber-600 to-indigo-600 flex items-center justify-center text-white shadow-lg">
              <Bot className="w-6 h-6" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold tracking-tight text-white">NEXORA SiteForge™ AI Agents</h2>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                  PHASE 9 AUTONOMOUS
                </span>
                <span className="text-[10px] text-neutral-400">Nexus Legacy Holdings LLC</span>
              </div>
              <p className="text-xs text-neutral-400">
                Autonomous layout architects, grounded support bots, SEO optimizers, reliability monitors, and human approval gates
              </p>
            </div>
          </div>

          <div className="flex items-center gap-4">
            {/* Target Project Selector */}
            <div className="hidden md:flex items-center gap-2 text-xs text-neutral-400">
              <span>Active Target:</span>
              <select
                value={selectedProjectId}
                onChange={e => setSelectedProjectId(e.target.value)}
                className="bg-neutral-800 border border-neutral-700 rounded-lg px-2.5 py-1 text-xs text-neutral-200 focus:outline-none focus:border-amber-500"
              >
                {projects.map(p => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
            </div>

            <button
              onClick={() => setIsPhase9ModalOpen(false)}
              className="p-1.5 rounded-lg text-neutral-400 hover:text-white hover:bg-neutral-800 transition"
              title="Close Modal"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center border-b border-neutral-800 bg-neutral-900/90 px-4 overflow-x-auto no-scrollbar gap-1 text-xs font-medium">
          {[
            { id: 'control-center', label: 'Agent Control Center', icon: Cpu },
            { id: 'approvals', label: `Approval Queue (${pendingApprovalsCount})`, icon: ShieldCheck, alert: pendingApprovalsCount > 0 },
            { id: 'architect', label: 'SiteForge Architect', icon: Layout },
            { id: 'seo-marketing', label: 'SEO & Marketing', icon: Search },
            { id: 'support-agent', label: 'Support & Concierge', icon: MessageSquare },
            { id: 'health-agent', label: 'Health Sentinel', icon: HeartPulse },
            { id: 'commerce-ops', label: 'Commerce Ops', icon: ShoppingBag },
            { id: 'memories', label: 'Agent Memory Hub', icon: Database },
            { id: 'schedules', label: 'Recurring Schedules', icon: Calendar },
            { id: 'admin-ops', label: 'Admin Oversight', icon: TrendingUp }
          ].map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 py-3 px-3.5 border-b-2 transition whitespace-nowrap ${
                  isActive
                    ? 'border-amber-500 text-amber-400 bg-amber-500/5'
                    : 'border-transparent text-neutral-400 hover:text-neutral-200 hover:border-neutral-700'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{tab.label}</span>
                {tab.alert && (
                  <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                )}
              </button>
            );
          })}
        </div>

        {/* Modal Body Content */}
        <div className="flex-1 p-6 overflow-y-auto space-y-6">

          {/* TAB 1: AGENT CONTROL CENTER */}
          {activeTab === 'control-center' && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 p-4 rounded-xl bg-neutral-950/70 border border-neutral-800">
                <div>
                  <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                    <Cpu className="w-4 h-4 text-amber-400" />
                    Autonomous Agent Mesh Status
                  </h3>
                  <p className="text-xs text-neutral-400 mt-0.5">
                    Configure server-enforced operating modes and enable, pause, or disable individual specialized AI agents.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={loadAgentData}
                    disabled={loading}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-xs text-neutral-200 transition"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                    Refresh Status
                  </button>
                </div>
              </div>

              {/* Agent Cards Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {agents.map(ag => {
                  const isEnabled = ag.status === 'active';
                  const isPaused = ag.status === 'paused';
                  const isDisabled = ag.status === 'disabled';

                  return (
                    <div
                      key={ag.id}
                      className={`p-4 rounded-xl border transition flex flex-col justify-between ${
                        isDisabled
                          ? 'bg-neutral-950/40 border-neutral-800/60 opacity-60'
                          : isPaused
                          ? 'bg-neutral-950/80 border-amber-500/30'
                          : 'bg-neutral-950/90 border-neutral-800 hover:border-neutral-700'
                      }`}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <div className="flex items-center gap-2.5">
                            <div className="w-8 h-8 rounded-lg bg-neutral-800 flex items-center justify-center text-amber-400 border border-neutral-700">
                              {ag.id === 'architect' && <Layout className="w-4 h-4" />}
                              {ag.id === 'seo_marketing' && <Search className="w-4 h-4" />}
                              {ag.id === 'customer_support' && <MessageSquare className="w-4 h-4" />}
                              {ag.id === 'website_health' && <HeartPulse className="w-4 h-4" />}
                              {ag.id === 'commerce_ops' && <ShoppingBag className="w-4 h-4" />}
                            </div>
                            <div>
                              <h4 className="text-sm font-semibold text-white">{ag.name}</h4>
                              <p className="text-[11px] text-neutral-400 line-clamp-1">{ag.tagline}</p>
                            </div>
                          </div>
                          
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full uppercase tracking-wider ${
                              isEnabled
                                ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                                : isPaused
                                ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                                : 'bg-rose-500/20 text-rose-300 border border-rose-500/30'
                            }`}
                          >
                            {ag.status}
                          </span>
                        </div>

                        <p className="text-xs text-neutral-300 mt-2 mb-3 leading-relaxed">
                          {ag.description}
                        </p>

                        {/* Capabilities List */}
                        <div className="space-y-1 mb-3">
                          {ag.capabilities.slice(0, 3).map((cap, i) => (
                            <div key={i} className="flex items-center gap-1.5 text-[11px] text-neutral-400">
                              <CheckCircle2 className="w-3 h-3 text-emerald-400 shrink-0" />
                              <span className="truncate">{cap}</span>
                            </div>
                          ))}
                        </div>

                        {/* Metrics Bar */}
                        <div className="grid grid-cols-3 gap-2 py-2 px-2.5 rounded-lg bg-neutral-900 border border-neutral-800/80 text-[11px] mb-3">
                          <div>
                            <span className="text-neutral-500 block text-[9px] uppercase">Tasks</span>
                            <span className="font-semibold text-neutral-200">{ag.completedTaskCount}</span>
                          </div>
                          <div>
                            <span className="text-neutral-500 block text-[9px] uppercase">Tokens</span>
                            <span className="font-semibold text-neutral-200">{ag.totalTokensUsed}</span>
                          </div>
                          <div>
                            <span className="text-neutral-500 block text-[9px] uppercase">Cost (USD)</span>
                            <span className="font-semibold text-amber-400">${ag.estimatedCostUsd}</span>
                          </div>
                        </div>
                      </div>

                      {/* Controls: Permission Mode + Action buttons */}
                      <div className="pt-2 border-t border-neutral-800/80 space-y-2">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-[11px] text-neutral-400">Permission:</span>
                          <div className="flex items-center gap-1">
                            {(['OBSERVE', 'ASSIST', 'AUTOMATE'] as AgentPermissionMode[]).map(mode => (
                              <button
                                key={mode}
                                onClick={() => handleUpdatePermissionMode(ag.id, mode)}
                                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded transition ${
                                  ag.permissionMode === mode
                                    ? 'bg-amber-500 text-neutral-950 font-bold'
                                    : 'bg-neutral-800 text-neutral-400 hover:text-neutral-200'
                                }`}
                                title={
                                  mode === 'OBSERVE'
                                    ? 'Insights and audits only (No proposed changes)'
                                    : mode === 'ASSIST'
                                    ? 'Drafts actions held in Human Approval Queue'
                                    : 'Auto-applies low impact changes; sensitive actions require approval'
                                }
                              >
                                {mode}
                              </button>
                            ))}
                          </div>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {isEnabled ? (
                            <button
                              onClick={() => handleToggleAgentStatus(ag.id, 'paused')}
                              className="flex-1 flex items-center justify-center gap-1 px-2 py-1 rounded bg-neutral-800 hover:bg-neutral-700 text-xs text-amber-300 transition"
                            >
                              <Pause className="w-3 h-3" /> Pause
                            </button>
                          ) : (
                            <button
                              onClick={() => handleToggleAgentStatus(ag.id, 'active')}
                              className="flex-1 flex items-center justify-center gap-1 px-2 py-1 rounded bg-emerald-600/30 hover:bg-emerald-600/50 text-xs text-emerald-200 transition"
                            >
                              <Play className="w-3 h-3" /> Enable
                            </button>
                          )}
                          <button
                            onClick={() => handleToggleAgentStatus(ag.id, isDisabled ? 'active' : 'disabled')}
                            className="p-1 rounded bg-neutral-800 hover:bg-neutral-700 text-neutral-400 hover:text-white transition"
                            title={isDisabled ? 'Turn on Agent' : 'Fully Disable Agent'}
                          >
                            <Power className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 2: HUMAN APPROVAL QUEUE */}
          {activeTab === 'approvals' && (
            <div className="space-y-6">
              <div className="p-4 rounded-xl bg-amber-950/20 border border-amber-500/30 flex items-start gap-3">
                <ShieldCheck className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <div className="text-xs">
                  <h4 className="font-semibold text-amber-200">Autonomous Governance & Human Oversight</h4>
                  <p className="text-neutral-300 mt-1">
                    Sensitive website mutations (section drafting, color theme updates, SEO metadata changes, and catalog descriptions) are staged in this approval queue. No code or layout changes affect the live website until you review and confirm.
                  </p>
                </div>
              </div>

              {approvals.length === 0 ? (
                <div className="text-center py-12 border border-dashed border-neutral-800 rounded-xl">
                  <CheckCircle2 className="w-8 h-8 text-emerald-400 mx-auto mb-2" />
                  <p className="text-sm font-medium text-neutral-300">Approval Queue is Clear</p>
                  <p className="text-xs text-neutral-500 mt-1">No pending agent actions require human confirmation right now.</p>
                </div>
              ) : (
                <div className="space-y-4">
                  {approvals.map(action => {
                    const isPending = action.status === 'pending_approval';
                    return (
                      <div
                        key={action.id}
                        className={`p-4 rounded-xl border transition ${
                          isPending
                            ? 'bg-neutral-950/90 border-amber-500/40'
                            : action.status === 'approved_applied'
                            ? 'bg-neutral-950/50 border-emerald-500/20'
                            : 'bg-neutral-950/30 border-neutral-800 opacity-60'
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 mb-3">
                          <div className="flex items-center gap-2">
                            <span className="text-xs font-semibold px-2 py-0.5 rounded bg-neutral-800 text-neutral-200 border border-neutral-700">
                              {action.agentName}
                            </span>
                            <span className={`text-[10px] font-bold px-2 py-0.5 rounded uppercase ${
                              action.impact === 'high' ? 'bg-rose-500/20 text-rose-300' : action.impact === 'medium' ? 'bg-amber-500/20 text-amber-300' : 'bg-blue-500/20 text-blue-300'
                            }`}>
                              {action.impact} Impact
                            </span>
                            <span className="text-xs text-neutral-400">Target: {action.projectName}</span>
                          </div>
                          <span className={`text-xs font-semibold uppercase ${
                            isPending ? 'text-amber-400 animate-pulse' : action.status === 'approved_applied' ? 'text-emerald-400' : 'text-neutral-500'
                          }`}>
                            {action.status.replace('_', ' ')}
                          </span>
                        </div>

                        <h4 className="text-sm font-bold text-white mb-1">{action.title}</h4>
                        <p className="text-xs text-neutral-300 mb-2">{action.description}</p>
                        
                        <div className="p-3 rounded-lg bg-neutral-900 border border-neutral-800 text-xs space-y-1 mb-3">
                          <div className="text-neutral-400">
                            <strong className="text-neutral-300">Consequences:</strong> {action.consequences}
                          </div>
                          <div className="text-neutral-400">
                            <strong className="text-neutral-300">Cost:</strong> ~${action.estimatedCostUsd} USD
                          </div>
                          {action.resolutionNote && (
                            <div className="text-neutral-400 italic">
                              <strong className="text-neutral-300">Resolution Note:</strong> {action.resolutionNote}
                            </div>
                          )}
                        </div>

                        {/* Diff Inspection View */}
                        {(action.beforeState || action.afterState) && (
                          <div className="grid grid-cols-2 gap-2 text-[11px] p-2.5 rounded-lg bg-black/40 border border-neutral-800 mb-3 font-mono">
                            <div>
                              <span className="text-neutral-500 block mb-0.5">CURRENT STATE</span>
                              <pre className="text-rose-300 overflow-x-auto whitespace-pre-wrap">
                                {JSON.stringify(action.beforeState, null, 2)}
                              </pre>
                            </div>
                            <div>
                              <span className="text-neutral-500 block mb-0.5">PROPOSED STATE</span>
                              <pre className="text-emerald-300 overflow-x-auto whitespace-pre-wrap">
                                {JSON.stringify(action.afterState, null, 2)}
                              </pre>
                            </div>
                          </div>
                        )}

                        {isPending && (
                          <div className="flex items-center justify-end gap-2 pt-2 border-t border-neutral-800/80">
                            <button
                              onClick={() => handleRejectAction(action.id)}
                              className="px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-xs text-neutral-300 transition flex items-center gap-1.5"
                            >
                              <X className="w-3.5 h-3.5 text-rose-400" /> Reject & Dismiss
                            </button>
                            <button
                              onClick={() => handleApproveAction(action.id)}
                              className="px-4 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-xs font-semibold text-white transition flex items-center gap-1.5 shadow-lg shadow-emerald-950"
                            >
                              <Check className="w-3.5 h-3.5" /> Approve & Apply Changes
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: SITEFORGE ARCHITECT AGENT */}
          {activeTab === 'architect' && (
            <div className="space-y-6">
              <div className="p-4 rounded-xl bg-neutral-950/70 border border-neutral-800 flex flex-col md:flex-row gap-4 justify-between items-start md:items-center">
                <div>
                  <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                    <Layout className="w-4 h-4 text-amber-400" />
                    SiteForge Architect Agent
                  </h3>
                  <p className="text-xs text-neutral-400 mt-0.5">
                    Autonomous layout analysis, responsive flow verification, and custom section drafting with instant rollback protection.
                  </p>
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-medium">
                    Snapshot Rollback Active
                  </span>
                </div>
              </div>

              {/* Task Config Box */}
              <div className="p-4 rounded-xl bg-neutral-950 border border-neutral-800 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {[
                    { id: 'draft_section', label: 'Draft New Section', desc: 'Creates testimonials, stats, or features' },
                    { id: 'layout_analysis', label: 'Analyze Visual Hierarchy', desc: 'Checks rhythm and visual weight' },
                    { id: 'accessibility_audit', label: 'WCAG 2.1 Contrast Check', desc: 'Verifies heading orders and colors' }
                  ].map(t => (
                    <button
                      key={t.id}
                      onClick={() => setArchitectTaskType(t.id as any)}
                      className={`p-3 rounded-lg border text-left transition ${
                        architectTaskType === t.id
                          ? 'border-amber-500 bg-amber-500/10 text-white'
                          : 'border-neutral-800 bg-neutral-900/50 text-neutral-400 hover:border-neutral-700'
                      }`}
                    >
                      <div className="text-xs font-semibold">{t.label}</div>
                      <div className="text-[10px] text-neutral-500 mt-0.5">{t.desc}</div>
                    </button>
                  ))}
                </div>

                <div>
                  <label className="block text-xs font-medium text-neutral-300 mb-1">Architectural Brief / Directive:</label>
                  <input
                    type="text"
                    value={architectPrompt}
                    onChange={e => setArchitectPrompt(e.target.value)}
                    placeholder="e.g. Propose a testimonials section with client endorsements and 5-star ratings"
                    className="w-full bg-neutral-900 border border-neutral-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    onClick={handleRunArchitect}
                    disabled={architectRunning}
                    className="flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-xs font-semibold text-neutral-950 transition disabled:opacity-50"
                  >
                    {architectRunning ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                    {architectRunning ? 'Architect Analyzing...' : 'Run Architect Agent'}
                  </button>
                </div>
              </div>

              {/* Architect Result View */}
              {architectResult && (
                <div className="p-4 rounded-xl bg-neutral-950 border border-neutral-800 space-y-4">
                  <div className="flex items-center justify-between border-b border-neutral-800 pb-2">
                    <h4 className="text-xs font-bold text-white uppercase tracking-wider">Architect Diagnostic Output</h4>
                    <span className="text-[11px] text-neutral-400">Tokens: {architectResult.task?.tokensUsed}</span>
                  </div>

                  <div className="text-xs text-neutral-300 whitespace-pre-line leading-relaxed bg-neutral-900 p-3.5 rounded-lg border border-neutral-800">
                    {architectResult.analysisReport}
                  </div>

                  {architectResult.suggestedSection && (
                    <div className="p-4 rounded-lg bg-neutral-900/80 border border-amber-500/30 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-semibold text-amber-300">Drafted Section Proposal</span>
                        <span className="text-[10px] uppercase font-bold text-neutral-400">{architectResult.suggestedSection.type}</span>
                      </div>
                      <h5 className="text-sm font-bold text-white">{architectResult.suggestedSection.name}</h5>
                      <p className="text-xs text-neutral-400">{architectResult.suggestedSection.content.headline}</p>
                      
                      {architectResult.approvalAction && (
                        <div className="pt-2 flex items-center justify-between text-xs text-amber-200">
                          <span>Held in Human Approval Queue for your final confirmation.</span>
                          <button
                            onClick={() => setActiveTab('approvals')}
                            className="text-amber-400 hover:underline flex items-center gap-1 font-semibold"
                          >
                            Go to Queue <ArrowRight className="w-3 h-3" />
                          </button>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 4: SEO & MARKETING AGENT */}
          {activeTab === 'seo-marketing' && (
            <div className="space-y-6">
              <div className="p-4 rounded-xl bg-neutral-950/70 border border-neutral-800 flex justify-between items-center">
                <div>
                  <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                    <Search className="w-4 h-4 text-amber-400" />
                    SEO & Marketing Growth Agent
                  </h3>
                  <p className="text-xs text-neutral-400 mt-0.5">
                    Reviews search metadata, discovers targeted keywords, drafts marketing copy, and creates SEO reports.
                  </p>
                </div>
                <button
                  onClick={handleRunSEO}
                  disabled={seoRunning}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-xs font-semibold text-neutral-950 transition disabled:opacity-50"
                >
                  {seoRunning ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                  {seoRunning ? 'Auditing SEO...' : 'Run SEO Audit'}
                </button>
              </div>

              <div className="p-4 rounded-xl bg-neutral-950 border border-neutral-800">
                <label className="block text-xs font-medium text-neutral-300 mb-1">Target Keyword Topic / Niche:</label>
                <input
                  type="text"
                  value={seoTargetTopic}
                  onChange={e => setSeoTargetTopic(e.target.value)}
                  className="w-full bg-neutral-900 border border-neutral-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                />
              </div>

              {seoResult && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div className="p-4 rounded-xl bg-neutral-950 border border-neutral-800 text-center">
                      <div className="text-2xl font-black text-amber-400">{seoResult.seoScore} / 100</div>
                      <div className="text-xs text-neutral-400 mt-1">SEO Health Score</div>
                    </div>
                    <div className="p-4 rounded-xl bg-neutral-950 border border-neutral-800 col-span-2">
                      <div className="text-xs font-semibold text-white mb-1">Recommended Meta Title</div>
                      <div className="text-xs text-neutral-300 font-mono bg-neutral-900 p-2 rounded border border-neutral-800">
                        {seoResult.suggestedMetaTitle || 'Default Title'}
                      </div>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-neutral-950 border border-neutral-800 space-y-3">
                    <h4 className="text-xs font-bold text-white uppercase tracking-wider">SEO Recommendations</h4>
                    <p className="text-xs text-neutral-300 whitespace-pre-line leading-relaxed">{seoResult.report}</p>

                    <div>
                      <span className="text-xs font-semibold text-neutral-400 block mb-1.5">Recommended Keywords:</span>
                      <div className="flex flex-wrap gap-1.5">
                        {seoResult.suggestedKeywords?.map((kw: string, i: number) => (
                          <span key={i} className="text-[11px] px-2 py-0.5 rounded-full bg-neutral-800 text-amber-300 border border-neutral-700">
                            {kw}
                          </span>
                        ))}
                      </div>
                    </div>

                    {seoResult.approvalAction && (
                      <div className="pt-3 border-t border-neutral-800 flex items-center justify-between text-xs text-amber-300">
                        <span>Prepared metadata update held in Approval Queue.</span>
                        <button
                          onClick={() => setActiveTab('approvals')}
                          className="font-bold underline hover:text-white"
                        >
                          Review in Approval Queue
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 5: CUSTOMER SUPPORT & CONCIERGE AGENT */}
          {activeTab === 'support-agent' && (
            <div className="space-y-6">
              <div className="p-4 rounded-xl bg-neutral-950/70 border border-neutral-800 flex justify-between items-center">
                <div>
                  <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                    <MessageSquare className="w-4 h-4 text-amber-400" />
                    Customer Support & Concierge Agent
                  </h3>
                  <p className="text-xs text-neutral-400 mt-0.5">
                    Grounded exclusively in approved brand guidelines, business FAQs, and store products. Escalates complex requests to humans.
                  </p>
                </div>
                <div className="text-[11px] text-neutral-400 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" /> Zero Hallucinations Policy
                </div>
              </div>

              {/* Chat Test Console */}
              <div className="flex flex-col h-[380px] bg-neutral-950 border border-neutral-800 rounded-xl overflow-hidden">
                <div className="p-3 bg-neutral-900/80 border-b border-neutral-800 flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span className="font-semibold text-white">Live Grounded Visitor Chat Preview</span>
                  </div>
                  <span className="text-[10px] text-neutral-400">Strictly identifies as AI automated assistant</span>
                </div>

                <div className="flex-1 p-4 overflow-y-auto space-y-3">
                  {chatHistory.map((item, idx) => (
                    <div
                      key={idx}
                      className={`flex flex-col ${item.sender === 'visitor' ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[80%] rounded-xl px-3.5 py-2 text-xs leading-relaxed ${
                          item.sender === 'visitor'
                            ? 'bg-amber-600 text-neutral-950 font-medium'
                            : 'bg-neutral-800 text-neutral-200 border border-neutral-700'
                        }`}
                      >
                        {item.text}
                      </div>
                      {item.escalated && (
                        <span className="text-[10px] text-amber-400 font-medium mt-1 flex items-center gap-1">
                          <AlertTriangle className="w-3 h-3 text-amber-400" /> Escalated to human care ticket
                        </span>
                      )}
                    </div>
                  ))}
                  {supportRunning && (
                    <div className="flex items-center gap-2 text-xs text-neutral-400 italic">
                      <RefreshCw className="w-3.5 h-3.5 animate-spin text-amber-400" />
                      Consulting verified FAQ knowledge base...
                    </div>
                  )}
                </div>

                <div className="p-3 border-t border-neutral-800 bg-neutral-900/50 flex items-center gap-2">
                  <input
                    type="text"
                    value={chatInput}
                    onChange={e => setChatInput(e.target.value)}
                    onKeyDown={e => e.key === 'Enter' && handleSendSupportMessage()}
                    placeholder="Ask a question as a visitor (e.g. 'What is your return policy?' or 'Can I get a refund?')"
                    className="flex-1 bg-neutral-800 border border-neutral-700 rounded-lg px-3 py-2 text-xs text-white focus:outline-none focus:border-amber-500"
                  />
                  <button
                    onClick={handleSendSupportMessage}
                    disabled={supportRunning || !chatInput.trim()}
                    className="p-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-neutral-950 font-bold transition disabled:opacity-50"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* TAB 6: WEBSITE HEALTH AGENT */}
          {activeTab === 'health-agent' && (
            <div className="space-y-6">
              <div className="p-4 rounded-xl bg-neutral-950/70 border border-neutral-800 flex justify-between items-center">
                <div>
                  <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                    <HeartPulse className="w-4 h-4 text-amber-400" />
                    Website Health & Reliability Sentinel
                  </h3>
                  <p className="text-xs text-neutral-400 mt-0.5">
                    Non-intrusive rate-limited scanning of broken links, placeholder images, form endpoints, and uptime status.
                  </p>
                </div>
                <button
                  onClick={handleRunHealthCheck}
                  disabled={healthRunning}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-xs font-semibold text-neutral-950 transition disabled:opacity-50"
                >
                  {healthRunning ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                  {healthRunning ? 'Scanning Website...' : 'Run Diagnostics'}
                </button>
              </div>

              {healthReport && (
                <div className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                    <div className="p-4 rounded-xl bg-neutral-950 border border-neutral-800 text-center">
                      <div className="text-2xl font-black text-emerald-400">{healthReport.overallScore} / 100</div>
                      <div className="text-xs text-neutral-400 mt-1">Health Score</div>
                    </div>
                    <div className="p-4 rounded-xl bg-neutral-950 border border-neutral-800 text-center">
                      <div className="text-2xl font-black text-white">{healthReport.uptimeStatus.toUpperCase()}</div>
                      <div className="text-xs text-neutral-400 mt-1">Uptime Status</div>
                    </div>
                    <div className="p-4 rounded-xl bg-neutral-950 border border-neutral-800 text-center">
                      <div className="text-2xl font-black text-amber-400">{healthReport.brokenLinks.length}</div>
                      <div className="text-xs text-neutral-400 mt-1">Broken Links</div>
                    </div>
                    <div className="p-4 rounded-xl bg-neutral-950 border border-neutral-800 text-center">
                      <div className="text-2xl font-black text-blue-400">{healthReport.missingImages.length}</div>
                      <div className="text-xs text-neutral-400 mt-1">Missing Images</div>
                    </div>
                  </div>

                  <div className="p-4 rounded-xl bg-neutral-950 border border-neutral-800 space-y-3">
                    <h4 className="text-xs font-bold text-white uppercase tracking-wider">Contact Form Endpoint Health</h4>
                    <div className="flex items-center gap-2 text-xs text-emerald-400 bg-emerald-950/20 p-2.5 rounded-lg border border-emerald-500/30">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      {healthReport.contactFormTest.message}
                    </div>

                    <h4 className="text-xs font-bold text-white uppercase tracking-wider mt-4">Suggested Actionable Fixes</h4>
                    <div className="space-y-2">
                      {healthReport.suggestedFixes.map((fix, idx) => (
                        <div key={idx} className="flex items-center justify-between p-2.5 rounded-lg bg-neutral-900 border border-neutral-800 text-xs">
                          <span className="text-neutral-200">{fix.title}</span>
                          <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-amber-500/20 text-amber-300">
                            Actionable Patch Ready
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 7: COMMERCE OPERATIONS AGENT */}
          {activeTab === 'commerce-ops' && (
            <div className="space-y-6">
              <div className="p-4 rounded-xl bg-neutral-950/70 border border-neutral-800 flex justify-between items-center">
                <div>
                  <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                    <ShoppingBag className="w-4 h-4 text-amber-400" />
                    Commerce Operations & Inventory Agent
                  </h3>
                  <p className="text-xs text-neutral-400 mt-0.5">
                    Order volume audits, low-stock alerts (stock &le; 5 units), and artisan copywriting. Strictly no autonomous price modifications or refunds.
                  </p>
                </div>
                <button
                  onClick={handleRunCommerceOps}
                  disabled={commerceRunning}
                  className="flex items-center gap-2 px-4 py-2 rounded-lg bg-amber-600 hover:bg-amber-500 text-xs font-semibold text-neutral-950 transition disabled:opacity-50"
                >
                  {commerceRunning ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Play className="w-3.5 h-3.5" />}
                  {commerceRunning ? 'Executing Commerce Ops...' : 'Run Audit'}
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {[
                  { id: 'low_stock_audit', label: 'Low Stock Audit (<= 5 units)', desc: 'Identifies inventory needing restock' },
                  { id: 'draft_product_description', label: 'Artisan Copywriting', desc: 'Crafts luxury product narrative' },
                  { id: 'draft_promo_campaign', label: 'Propose Promo Campaign', desc: 'Prepares discount coupon & banner' }
                ].map(t => (
                  <button
                    key={t.id}
                    onClick={() => setCommerceTaskType(t.id as any)}
                    className={`p-3 rounded-lg border text-left transition ${
                      commerceTaskType === t.id
                        ? 'border-amber-500 bg-amber-500/10 text-white'
                        : 'border-neutral-800 bg-neutral-900/50 text-neutral-400 hover:border-neutral-700'
                    }`}
                  >
                    <div className="text-xs font-semibold">{t.label}</div>
                    <div className="text-[10px] text-neutral-500 mt-0.5">{t.desc}</div>
                  </button>
                ))}
              </div>

              {commerceResult && (
                <div className="p-4 rounded-xl bg-neutral-950 border border-neutral-800 space-y-4">
                  <div className="text-xs text-neutral-300 bg-neutral-900 p-3 rounded-lg border border-neutral-800">
                    {commerceResult.summary}
                  </div>

                  {commerceResult.lowStockItems?.length > 0 && (
                    <div>
                      <h4 className="text-xs font-bold text-amber-400 uppercase tracking-wider mb-2">
                        Depleted Stock Alert ({commerceResult.lowStockItems.length} Products)
                      </h4>
                      <div className="space-y-2">
                        {commerceResult.lowStockItems.map((item: any) => (
                          <div key={item.id} className="flex items-center justify-between p-2 rounded-lg bg-neutral-900 border border-neutral-800 text-xs">
                            <span className="font-medium text-white">{item.name}</span>
                            <span className="text-amber-400 font-bold">{item.stock} Units Remaining ({item.sku})</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {commerceResult.draftProductDescription && (
                    <div className="p-4 rounded-lg bg-neutral-900 border border-amber-500/30 space-y-2">
                      <span className="text-xs font-semibold text-amber-300">Drafted Product Description</span>
                      <h5 className="text-sm font-bold text-white">{commerceResult.draftProductDescription.title}</h5>
                      <p className="text-xs text-neutral-300">{commerceResult.draftProductDescription.body}</p>
                      <ul className="list-disc pl-4 text-xs text-neutral-400 space-y-1">
                        {commerceResult.draftProductDescription.bulletPoints?.map((bp: string, i: number) => (
                          <li key={i}>{bp}</li>
                        ))}
                      </ul>
                      {commerceResult.approvalAction && (
                        <div className="pt-2 text-xs text-amber-400">
                          Staged in Human Approval Queue before applying to store catalog.
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* TAB 8: AGENT MEMORY HUB */}
          {activeTab === 'memories' && (
            <div className="space-y-6">
              <div className="p-4 rounded-xl bg-neutral-950/70 border border-neutral-800 flex justify-between items-center">
                <div>
                  <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                    <Database className="w-4 h-4 text-amber-400" />
                    Tenant-Isolated Agent Memory & Guidelines
                  </h3>
                  <p className="text-xs text-neutral-400 mt-0.5">
                    Agents strictly read verified brand memory and approved FAQs. Separate memory is maintained for each workspace and user.
                  </p>
                </div>
                <button
                  onClick={() => setIsAddingMemory(!isAddingMemory)}
                  className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-600 hover:bg-amber-500 text-neutral-950 font-bold text-xs transition"
                >
                  <Plus className="w-3.5 h-3.5" /> Add Memory Item
                </button>
              </div>

              {isAddingMemory && (
                <form onSubmit={handleSaveMemory} className="p-4 rounded-xl bg-neutral-950 border border-amber-500/30 space-y-3">
                  <h4 className="text-xs font-bold text-white uppercase">Create New Brand Memory Item</h4>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-neutral-400 mb-1">Category:</label>
                      <select
                        value={newMemoryCategory}
                        onChange={e => setNewMemoryCategory(e.target.value as any)}
                        className="w-full bg-neutral-900 border border-neutral-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                      >
                        <option value="brand_guidelines">Brand Guidelines</option>
                        <option value="business_description">Business Description</option>
                        <option value="approved_faqs">Approved FAQs</option>
                        <option value="writing_style">Writing Style</option>
                        <option value="website_structure">Website Structure</option>
                        <option value="customer_preferences">Customer Preferences</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-neutral-400 mb-1">Title / Key:</label>
                      <input
                        type="text"
                        value={newMemoryTitle}
                        onChange={e => setNewMemoryTitle(e.target.value)}
                        placeholder="e.g. Return Policy FAQ or Brand Tone"
                        className="w-full bg-neutral-900 border border-neutral-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                        required
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] text-neutral-400 mb-1">Content / Instruction:</label>
                    <textarea
                      value={newMemoryContent}
                      onChange={e => setNewMemoryContent(e.target.value)}
                      placeholder="Write exact grounding facts, policies, or preferences..."
                      rows={3}
                      className="w-full bg-neutral-900 border border-neutral-700 rounded-lg px-2.5 py-1.5 text-xs text-white"
                      required
                    />
                  </div>
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setIsAddingMemory(false)}
                      className="px-3 py-1 rounded bg-neutral-800 text-xs text-neutral-300"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-4 py-1 rounded bg-amber-600 hover:bg-amber-500 text-neutral-950 font-bold text-xs"
                    >
                      Save Memory
                    </button>
                  </div>
                </form>
              )}

              {/* Memory Items List */}
              <div className="space-y-3">
                {memories.map(mem => (
                  <div key={mem.id} className="p-3.5 rounded-xl bg-neutral-950 border border-neutral-800 flex items-start justify-between gap-4">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-neutral-800 text-amber-300 border border-neutral-700">
                          {mem.category.replace('_', ' ')}
                        </span>
                        <h4 className="text-xs font-bold text-white">{mem.title}</h4>
                      </div>
                      <p className="text-xs text-neutral-300 leading-relaxed">{mem.content}</p>
                    </div>
                    <button
                      onClick={() => handleDeleteMemory(mem.id)}
                      className="p-1 rounded text-neutral-500 hover:text-rose-400 transition"
                      title="Delete Memory Item"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 9: RECURRING SCHEDULES */}
          {activeTab === 'schedules' && (
            <div className="space-y-6">
              <div className="p-4 rounded-xl bg-neutral-950/70 border border-neutral-800">
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <Calendar className="w-4 h-4 text-amber-400" />
                  Scheduled Autonomous Operations
                </h3>
                <p className="text-xs text-neutral-400 mt-0.5">
                  Automated weekly health checks, monthly SEO audits, and daily inventory alerts dispatched by background infrastructure.
                </p>
              </div>

              <div className="space-y-3">
                {schedules.map(sch => (
                  <div key={sch.id} className="p-4 rounded-xl bg-neutral-950 border border-neutral-800 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 mb-1">
                        <span className="text-xs font-bold text-white capitalize">{sch.agentId.replace('_', ' ')}</span>
                        <span className="text-[10px] font-semibold px-2 py-0.5 rounded-full bg-neutral-800 text-amber-300 uppercase">
                          {sch.frequency}
                        </span>
                        <span className="text-xs text-neutral-400">({sch.taskType})</span>
                      </div>
                      <div className="text-[11px] text-neutral-400">
                        Next Run: {new Date(sch.nextRunAt).toLocaleString()} · Last status: {sch.lastStatus || 'Pending'}
                      </div>
                    </div>

                    <button
                      onClick={() => handleRunScheduleNow(sch.id)}
                      className="px-3 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-xs font-semibold text-neutral-200 flex items-center gap-1.5 transition"
                    >
                      <Play className="w-3 h-3 text-amber-400" /> Dispatch Now
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 10: ADMINISTRATOR AI OPERATIONS DASHBOARD */}
          {activeTab === 'admin-ops' && adminSummary && (
            <div className="space-y-6">
              <div className="p-4 rounded-xl bg-neutral-950/70 border border-neutral-800">
                <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                  <TrendingUp className="w-4 h-4 text-amber-400" />
                  Platform Administrator AI Operations Overview
                </h3>
                <p className="text-xs text-neutral-400 mt-0.5">
                  Nexus Legacy Holdings LLC owner oversight: tokens consumed, budget limits ($15.00/mo cap), failure rates, and customer trends.
                </p>
              </div>

              {/* Stat Highlights */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                <div className="p-4 rounded-xl bg-neutral-950 border border-neutral-800 text-center">
                  <div className="text-2xl font-black text-white">{adminSummary.totalTasksCompleted}</div>
                  <div className="text-xs text-neutral-400 mt-1">Tasks Completed</div>
                </div>
                <div className="p-4 rounded-xl bg-neutral-950 border border-neutral-800 text-center">
                  <div className="text-2xl font-black text-amber-400">{adminSummary.totalTokensConsumed}</div>
                  <div className="text-xs text-neutral-400 mt-1">Tokens Consumed</div>
                </div>
                <div className="p-4 rounded-xl bg-neutral-950 border border-neutral-800 text-center">
                  <div className="text-2xl font-black text-emerald-400">${adminSummary.totalEstimatedExpensesUsd}</div>
                  <div className="text-xs text-neutral-400 mt-1">Estimated Cost (USD)</div>
                </div>
                <div className="p-4 rounded-xl bg-neutral-950 border border-neutral-800 text-center">
                  <div className="text-2xl font-black text-blue-400">${adminSummary.monthlySpendingLimitUsd}.00</div>
                  <div className="text-xs text-neutral-400 mt-1">Monthly Spending Cap</div>
                </div>
              </div>

              {/* Breakdown Table */}
              <div className="p-4 rounded-xl bg-neutral-950 border border-neutral-800">
                <h4 className="text-xs font-bold text-white uppercase tracking-wider mb-3">Agent Breakdown</h4>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="text-neutral-500 border-b border-neutral-800">
                        <th className="pb-2 font-medium">AGENT</th>
                        <th className="pb-2 font-medium">MODE</th>
                        <th className="pb-2 font-medium">TASKS</th>
                        <th className="pb-2 font-medium">TOKENS</th>
                        <th className="pb-2 font-medium">EST. COST</th>
                        <th className="pb-2 font-medium">FAILURES</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-800/60">
                      {adminSummary.agentBreakdown?.map(item => (
                        <tr key={item.agentId} className="text-neutral-300">
                          <td className="py-2.5 font-semibold text-white">{item.name}</td>
                          <td className="py-2.5">{item.permissionMode}</td>
                          <td className="py-2.5">{item.tasksCount}</td>
                          <td className="py-2.5 font-mono">{item.tokensUsed}</td>
                          <td className="py-2.5 font-semibold text-amber-400">${item.costUsd}</td>
                          <td className="py-2.5 text-neutral-400">{item.errorCount}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

        </div>

        {/* Footer */}
        <div className="px-6 py-3.5 border-t border-neutral-800 bg-neutral-950/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-neutral-400">
          <div className="flex items-center gap-2">
            <Lock className="w-3.5 h-3.5 text-amber-400" />
            <span>Strict prompt injection defenses active. High-impact operations require human approval.</span>
          </div>
          <button
            onClick={() => setIsPhase9ModalOpen(false)}
            className="px-4 py-1.5 rounded-lg bg-neutral-800 hover:bg-neutral-700 text-neutral-200 transition font-medium"
          >
            Close Agent Center
          </button>
        </div>

      </div>
    </div>
  );
};
