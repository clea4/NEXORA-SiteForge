/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import { useApp } from '../../context/AppContext.tsx';
import {
  SEOAuditReport,
  ChatbotConfig,
  SmartFormConfig,
  SmartFormSubmission,
  ContentStudioItem,
  ContentStudioType,
  WebsiteHealthReport,
  AutomationWorkflow,
  AutomationRunLog,
  Phase6UsageMetrics
} from '../../types/schema.ts';
import {
  X,
  Search,
  MessageSquare,
  MailCheck,
  FileText,
  Activity,
  Zap,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Download,
  Plus,
  Trash2,
  Send,
  ShieldCheck,
  RefreshCw,
  Loader2,
  Check,
  Lock,
  Play,
  CreditCard
} from 'lucide-react';

export type Phase6Tab = 'seo' | 'chatbot' | 'forms' | 'content' | 'health' | 'automations';

interface Phase6SuiteModalProps {
  isOpen: boolean;
  initialTab?: Phase6Tab;
  onClose: () => void;
}

export const Phase6SuiteModal: React.FC<Phase6SuiteModalProps> = ({
  isOpen,
  initialTab = 'seo',
  onClose
}) => {
  const {
    currentProject,
    projects,
    currentUser,
    updateCurrentProject,
    setIsPricingModalOpen,
    showToast
  } = useApp();

  const activeProject = currentProject || projects[0] || null;
  const [activeTab, setActiveTab] = useState<Phase6Tab>(initialTab);
  const [usageMetrics, setUsageMetrics] = useState<Phase6UsageMetrics | null>(null);

  // 1. SEO State
  const [seoReport, setSeoReport] = useState<SEOAuditReport | null>(null);
  const [isRunningSeo, setIsRunningSeo] = useState(false);
  const [isApplyingSeo, setIsApplyingSeo] = useState(false);

  // 2. Chatbot State
  const [chatbotConfig, setChatbotConfig] = useState<ChatbotConfig | null>(null);
  const [isSavingChatbot, setIsSavingChatbot] = useState(false);
  const [testChatInput, setTestChatInput] = useState('');
  const [isSendingChat, setIsSendingChat] = useState(false);
  const [newFaqQuestion, setNewFaqQuestion] = useState('');
  const [newFaqAnswer, setNewFaqAnswer] = useState('');

  // 3. Smart Forms State
  const [formConfig, setFormConfig] = useState<SmartFormConfig | null>(null);
  const [submissions, setSubmissions] = useState<SmartFormSubmission[]>([]);
  const [isSavingForm, setIsSavingForm] = useState(false);
  const [testFormValues, setTestFormValues] = useState<Record<string, string>>({});
  const [isSubmittingTestForm, setIsSubmittingTestForm] = useState(false);
  const [lastConfirmedSubmission, setLastConfirmedSubmission] = useState<SmartFormSubmission | null>(null);
  const [newFieldLabel, setNewFieldLabel] = useState('');
  const [newFieldType, setNewFieldType] = useState<'text' | 'email' | 'tel' | 'textarea'>('text');

  // 4. Content Studio State
  const [contentItems, setContentItems] = useState<ContentStudioItem[]>([]);
  const [selectedContentItem, setSelectedContentItem] = useState<ContentStudioItem | null>(null);
  const [contentType, setContentType] = useState<ContentStudioType>('blog_article');
  const [contentTopic, setContentTopic] = useState('');
  const [contentTone, setContentTone] = useState('Executive & Authoritative');
  const [contentLength, setContentLength] = useState<'short' | 'medium' | 'long'>('medium');
  const [contentAudience, setContentAudience] = useState('Prospective Clients & Decision Makers');
  const [isGeneratingContent, setIsGeneratingContent] = useState(false);

  // 5. Website Health Monitor State
  const [healthReport, setHealthReport] = useState<WebsiteHealthReport | null>(null);
  const [isScanningHealth, setIsScanningHealth] = useState(false);
  const [isAutoFixingHealth, setIsAutoFixingHealth] = useState(false);

  // 6. Automation Center State
  const [workflows, setWorkflows] = useState<AutomationWorkflow[]>([]);
  const [automationLogs, setAutomationLogs] = useState<AutomationRunLog[]>([]);
  const [isTriggeringWfId, setIsTriggeringWfId] = useState<string | null>(null);

  useEffect(() => {
    if (isOpen && initialTab) {
      setActiveTab(initialTab);
    }
  }, [isOpen, initialTab]);

  const getHeaders = useCallback(() => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    const token = localStorage.getItem('nexora_session_token');
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
      headers['x-session-token'] = token;
    }
    if (currentUser?.id) {
      headers['x-user-id'] = currentUser.id;
    }
    return headers;
  }, [currentUser]);

  const loadUsageMetrics = useCallback(async () => {
    try {
      const res = await fetch('/api/phase6/usage', { headers: getHeaders() });
      if (res.ok) {
        const data = await res.json();
        setUsageMetrics(data.metrics);
      }
    } catch (err) {
      console.error('Error loading Phase 6 usage:', err);
    }
  }, [getHeaders]);

  const loadActiveTabData = useCallback(async () => {
    if (!activeProject) return;
    await loadUsageMetrics();

    try {
      if (activeTab === 'chatbot') {
        const res = await fetch(`/api/projects/${activeProject.id}/chatbot`, { headers: getHeaders() });
        if (res.ok) {
          const data = await res.json();
          setChatbotConfig(data.config);
        }
      } else if (activeTab === 'forms') {
        const res = await fetch(`/api/projects/${activeProject.id}/forms`, { headers: getHeaders() });
        if (res.ok) {
          const data = await res.json();
          setFormConfig(data.config);
          setSubmissions(data.submissions || []);
        }
      } else if (activeTab === 'content') {
        const res = await fetch(`/api/content-studio?projectId=${activeProject.id}`, { headers: getHeaders() });
        if (res.ok) {
          const data = await res.json();
          setContentItems(data.items || []);
          if (!selectedContentItem && data.items?.length > 0) {
            setSelectedContentItem(data.items[0]);
          }
        }
      } else if (activeTab === 'health') {
        setIsScanningHealth(true);
        const res = await fetch(`/api/projects/${activeProject.id}/health`, { headers: getHeaders() });
        if (res.ok) {
          const data = await res.json();
          setHealthReport(data.report);
        }
        setIsScanningHealth(false);
      } else if (activeTab === 'automations') {
        const res = await fetch(`/api/projects/${activeProject.id}/automations`, { headers: getHeaders() });
        if (res.ok) {
          const data = await res.json();
          setWorkflows(data.workflows || []);
          setAutomationLogs(data.logs || []);
        }
      }
    } catch (err) {
      console.error('Error loading Phase 6 tab data:', err);
      setIsScanningHealth(false);
    }
  }, [activeProject, activeTab, getHeaders, loadUsageMetrics, selectedContentItem]);

  useEffect(() => {
    if (isOpen && activeProject) {
      loadActiveTabData();
    }
  }, [isOpen, activeProject, activeTab, loadActiveTabData]);

  if (!isOpen || !activeProject) return null;

  // --- 1. SEO Handlers ---
  const handleRunSeoAudit = async () => {
    setIsRunningSeo(true);
    try {
      const res = await fetch(`/api/projects/${activeProject.id}/seo-audit`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ currentProjectSnapshot: activeProject })
      });
      const data = await res.json();
      if (res.ok && data.report) {
        setSeoReport(data.report);
        if (data.usage) setUsageMetrics(data.usage);
        showToast(`SEO Audit completed (Score: ${data.report.overallScore}/100)`, 'success');
      } else {
        showToast(data.error || 'Failed to run SEO audit.', 'error');
      }
    } catch (err) {
      console.error('SEO audit error:', err);
      showToast('Error running SEO audit.', 'error');
    } finally {
      setIsRunningSeo(false);
    }
  };

  const handleApplySeoSuggestions = async () => {
    if (!seoReport) return;
    setIsApplyingSeo(true);
    try {
      const res = await fetch(`/api/projects/${activeProject.id}/seo-apply`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          suggestedTitle: seoReport.suggestedTitle,
          suggestedMetaDescription: seoReport.suggestedMetaDescription,
          suggestedKeywords: seoReport.suggestedKeywords,
          imageAltSuggestions: seoReport.imageAltSuggestions
        })
      });
      const data = await res.json();
      if (res.ok && data.project) {
        if (currentProject && currentProject.id === activeProject.id) {
          updateCurrentProject(() => data.project, true);
        }
        showToast('Applied SEO title, meta description, and image alt text to project!', 'success');
        handleRunSeoAudit();
      }
    } catch (err) {
      console.error('Apply SEO error:', err);
      showToast('Failed to apply SEO recommendations.', 'error');
    } finally {
      setIsApplyingSeo(false);
    }
  };

  const handleDownloadSitemap = () => {
    if (!seoReport?.sitemapXml) return;
    const blob = new Blob([seoReport.sitemapXml], { type: 'application/xml' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeProject.slug || 'website'}-sitemap.xml`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast('Downloaded project sitemap.xml', 'success');
  };

  // --- 2. Chatbot Handlers ---
  const handleSaveChatbot = async () => {
    if (!chatbotConfig) return;
    setIsSavingChatbot(true);
    try {
      const res = await fetch(`/api/projects/${activeProject.id}/chatbot`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify(chatbotConfig)
      });
      const data = await res.json();
      if (res.ok && data.config) {
        setChatbotConfig(data.config);
        showToast('Chatbot configuration saved to backend!', 'success');
      } else {
        showToast(data.error || 'Failed to save chatbot settings.', 'error');
      }
    } catch (err) {
      console.error('Save chatbot error:', err);
      showToast('Error saving chatbot settings.', 'error');
    } finally {
      setIsSavingChatbot(false);
    }
  };

  const handleSendTestChat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testChatInput.trim() || !chatbotConfig) return;
    const msg = testChatInput.trim();
    setTestChatInput('');
    setIsSendingChat(true);

    try {
      const res = await fetch(`/api/projects/${activeProject.id}/chatbot/message`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ message: msg })
      });
      const data = await res.json();
      if (res.ok) {
        if (data.config) setChatbotConfig(data.config);
        if (data.usage) setUsageMetrics(data.usage);
      } else {
        showToast(data.error || 'Chatbot response limit reached.', 'error');
      }
    } catch (err) {
      console.error('Test chat error:', err);
      showToast('Failed to send chatbot test message.', 'error');
    } finally {
      setIsSendingChat(false);
    }
  };

  const handleAddFaq = () => {
    if (!chatbotConfig || !newFaqQuestion.trim() || !newFaqAnswer.trim()) return;
    const updatedFaqs = [
      ...(chatbotConfig.faqs || []),
      {
        id: `faq-${Date.now()}`,
        question: newFaqQuestion.trim(),
        answer: newFaqAnswer.trim()
      }
    ];
    setChatbotConfig({ ...chatbotConfig, faqs: updatedFaqs });
    setNewFaqQuestion('');
    setNewFaqAnswer('');
  };

  // --- 3. Smart Forms Handlers ---
  const handleSaveFormConfig = async () => {
    if (!formConfig) return;
    setIsSavingForm(true);
    try {
      const res = await fetch(`/api/projects/${activeProject.id}/forms`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify(formConfig)
      });
      const data = await res.json();
      if (res.ok && data.config) {
        setFormConfig(data.config);
        showToast('Smart Contact Form configuration saved!', 'success');
      }
    } catch (err) {
      console.error('Save form error:', err);
      showToast('Failed to save form configuration.', 'error');
    } finally {
      setIsSavingForm(false);
    }
  };

  const handleAddFormField = () => {
    if (!formConfig || !newFieldLabel.trim()) return;
    const fieldName = newFieldLabel
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_');
    const updatedFields = [
      ...formConfig.fields,
      {
        id: `fld-${Date.now()}`,
        name: fieldName,
        label: newFieldLabel.trim(),
        type: newFieldType,
        required: false,
        placeholder: `Enter ${newFieldLabel.trim()}`
      }
    ];
    setFormConfig({ ...formConfig, fields: updatedFields });
    setNewFieldLabel('');
  };

  const handleTestFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formConfig) return;
    setIsSubmittingTestForm(true);
    setLastConfirmedSubmission(null);

    try {
      const res = await fetch(`/api/projects/${activeProject.id}/forms/submit`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({ data: testFormValues })
      });
      const data = await res.json();
      if (res.ok && data.confirmed && data.submission) {
        setLastConfirmedSubmission(data.submission);
        setSubmissions(prev => [data.submission, ...prev]);
        setTestFormValues({});
        showToast(data.message || 'Form submission verified and stored in backend!', 'success');
      } else {
        showToast(data.error || 'Form submission validation failed.', 'error');
      }
    } catch (err) {
      console.error('Form submit error:', err);
      showToast('Backend could not confirm submission.', 'error');
    } finally {
      setIsSubmittingTestForm(false);
    }
  };

  const handleExportSubmissions = (format: 'csv' | 'json') => {
    if (usageMetrics && !usageMetrics.entitlements.smartFormsExport) {
      showToast('CSV/JSON submission export requires Creator Pro or higher.', 'error');
      return;
    }
    if (submissions.length === 0) {
      showToast('No submissions to export yet.', 'info');
      return;
    }

    let content = '';
    let mime = 'application/json';
    let ext = 'json';

    if (format === 'json') {
      content = JSON.stringify(submissions, null, 2);
    } else {
      mime = 'text/csv';
      ext = 'csv';
      const headers = ['ID', 'Category', 'Status', 'RoutedTo', 'CreatedAt', 'FullName', 'Email', 'Message'];
      const rows = submissions.map(s => [
        s.id,
        s.category,
        s.status,
        s.routedTo,
        s.createdAt,
        `"${(s.data.fullName || '').replace(/"/g, '""')}"`,
        `"${(s.data.email || '').replace(/"/g, '""')}"`,
        `"${(s.data.message || '').replace(/"/g, '""')}"`
      ]);
      content = [headers.join(','), ...rows.map(r => r.join(','))].join('\n');
    }

    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${activeProject.slug}-inquiries.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(`Exported ${submissions.length} submissions as ${ext.toUpperCase()}`, 'success');
  };

  // --- 4. Content Studio Handlers ---
  const handleGenerateContent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!contentTopic.trim()) {
      showToast('Please enter a topic for the AI Content Studio.', 'error');
      return;
    }
    setIsGeneratingContent(true);
    try {
      const res = await fetch('/api/content-studio/generate', {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          projectId: activeProject.id,
          type: contentType,
          topic: contentTopic.trim(),
          tone: contentTone,
          length: contentLength,
          targetAudience: contentAudience
        })
      });
      const data = await res.json();
      if (res.ok && data.item) {
        setContentItems(prev => [data.item, ...prev]);
        setSelectedContentItem(data.item);
        if (data.usage) setUsageMetrics(data.usage);
        setContentTopic('');
        showToast('Draft generated! Review and approve before publishing.', 'success');
      } else {
        showToast(data.error || 'Failed to generate content draft.', 'error');
      }
    } catch (err) {
      console.error('Content generation error:', err);
      showToast('Error contacting AI Content Studio.', 'error');
    } finally {
      setIsGeneratingContent(false);
    }
  };

  const handleUpdateContentItem = async (
    itemId: string,
    updates: Partial<ContentStudioItem>
  ) => {
    try {
      const res = await fetch(`/api/content-studio/${itemId}`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify(updates)
      });
      const data = await res.json();
      if (res.ok && data.item) {
        setContentItems(prev => prev.map(i => (i.id === itemId ? data.item : i)));
        setSelectedContentItem(data.item);
        showToast(
          updates.approvalStatus
            ? `Content status updated to ${updates.approvalStatus.toUpperCase()}!`
            : 'Content draft saved!',
          'success'
        );
      }
    } catch (err) {
      console.error('Update content error:', err);
      showToast('Failed to update content item.', 'error');
    }
  };

  const handleDeleteContentItem = async (itemId: string) => {
    try {
      const res = await fetch(`/api/content-studio/${itemId}`, {
        method: 'DELETE',
        headers: getHeaders()
      });
      if (res.ok) {
        const remaining = contentItems.filter(i => i.id !== itemId);
        setContentItems(remaining);
        if (selectedContentItem?.id === itemId) {
          setSelectedContentItem(remaining[0] || null);
        }
        showToast('Content item deleted.', 'info');
      }
    } catch (err) {
      console.error('Delete content error:', err);
    }
  };

  // --- 5. Website Health Monitor Handlers ---
  const handleAutoFixHealth = async () => {
    setIsAutoFixingHealth(true);
    try {
      const res = await fetch(`/api/projects/${activeProject.id}/health/autofix`, {
        method: 'POST',
        headers: getHeaders()
      });
      const data = await res.json();
      if (res.ok) {
        if (data.report) setHealthReport(data.report);
        if (data.project && currentProject?.id === activeProject.id) {
          updateCurrentProject(() => data.project, true);
        }
        showToast(`Auto-fixed ${data.fixedCount || 0} structural issue(s)!`, 'success');
      }
    } catch (err) {
      console.error('Health autofix error:', err);
      showToast('Failed to auto-fix health issues.', 'error');
    } finally {
      setIsAutoFixingHealth(false);
    }
  };

  // --- 6. Automation Center Handlers ---
  const handleToggleWorkflow = async (
    wf: AutomationWorkflow,
    updates: { enabled?: boolean; customerAuthorized?: boolean }
  ) => {
    try {
      const res = await fetch(`/api/projects/${activeProject.id}/automations/${wf.id}`, {
        method: 'PUT',
        headers: getHeaders(),
        body: JSON.stringify(updates)
      });
      const data = await res.json();
      if (res.ok && data.workflow) {
        setWorkflows(prev => prev.map(w => (w.id === wf.id ? data.workflow : w)));
        showToast(`Updated workflow "${data.workflow.name}"`, 'success');
      } else {
        showToast(data.error || 'Could not update workflow.', 'error');
      }
    } catch (err) {
      console.error('Update workflow error:', err);
    }
  };

  const handleTriggerWorkflow = async (wfId: string) => {
    setIsTriggeringWfId(wfId);
    try {
      const res = await fetch(`/api/projects/${activeProject.id}/automations/${wfId}/trigger`, {
        method: 'POST',
        headers: getHeaders()
      });
      const data = await res.json();
      if (res.ok) {
        if (data.workflows) setWorkflows(data.workflows);
        if (data.logs) setAutomationLogs(data.logs);
        loadUsageMetrics();
        showToast('Workflow executed and logged successfully!', 'success');
      } else {
        showToast(data.error || 'Workflow execution blocked.', 'error');
      }
    } catch (err) {
      console.error('Trigger workflow error:', err);
    } finally {
      setIsTriggeringWfId(null);
    }
  };

  const navTabs: Array<{ id: Phase6Tab; label: string; icon: React.ReactNode }> = [
    { id: 'seo', label: 'AI SEO Assistant', icon: <Search className="w-3.5 h-3.5" /> },
    { id: 'chatbot', label: 'AI Chatbot Builder', icon: <MessageSquare className="w-3.5 h-3.5" /> },
    { id: 'forms', label: 'Smart Contact Forms', icon: <MailCheck className="w-3.5 h-3.5" /> },
    { id: 'content', label: 'AI Content Studio', icon: <FileText className="w-3.5 h-3.5" /> },
    { id: 'health', label: 'Website Health Monitor', icon: <Activity className="w-3.5 h-3.5" /> },
    { id: 'automations', label: 'Automation Center & Usage', icon: <Zap className="w-3.5 h-3.5" /> }
  ];

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-6">
      <div className="w-full max-w-6xl h-[90vh] bg-[#0B0F20] border border-white/15 rounded-2xl shadow-2xl flex flex-col overflow-hidden">
        {/* Top Header */}
        <div className="px-6 py-4 bg-[#10162F] border-b border-white/10 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-[#D4AF37]/15 border border-[#D4AF37]/40 flex items-center justify-center text-[#D4AF37]">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-extrabold text-white tracking-tight">
                  Intelligent Website Management & AI Automation
                </h2>
                <span className="px-2 py-0.5 rounded bg-[#D4AF37]/20 text-[#F3E5AB] text-[10px] font-mono font-bold">
                  PHASE 6 SUITE
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Active Website: <strong className="text-slate-200">{activeProject.name}</strong> ({activeProject.industry})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {usageMetrics && (
              <div className="hidden md:flex items-center gap-3 px-3 py-1.5 rounded-lg bg-black/40 border border-white/10 text-[11px]">
                <span className="text-slate-400">
                  Plan: <strong className="text-[#D4AF37] uppercase">{usageMetrics.tier}</strong>
                </span>
                <span className="text-slate-600">|</span>
                <span className="text-slate-400">
                  Est. AI Cost: <strong className="text-emerald-400 font-mono">${usageMetrics.estimatedApiCostUsd.toFixed(4)}</strong>
                </span>
              </div>
            )}
            <button
              onClick={onClose}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="px-6 bg-[#0D1226] border-b border-white/10 flex items-center gap-1 overflow-x-auto">
          {navTabs.map(t => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={`px-4 py-3 text-xs font-bold flex items-center gap-2 border-b-2 whitespace-nowrap transition-colors ${
                activeTab === t.id
                  ? 'border-[#D4AF37] text-[#F3E5AB] bg-white/[0.03]'
                  : 'border-transparent text-slate-400 hover:text-white'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </div>

        {/* Tab Content Container */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* ================= TAB 1: AI SEO ASSISTANT ================= */}
          {activeTab === 'seo' && (
            <div className="space-y-6">
              <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-bold text-white">AI SEO Assistant & Metadata Auditor</h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    Generate page title & meta suggestions, analyze H1/H2 heading structure, audit image alt attributes, and export your project sitemap.xml.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {seoReport && (
                    <>
                      <button
                        onClick={handleDownloadSitemap}
                        className="px-3.5 py-2 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-semibold text-white flex items-center gap-1.5"
                      >
                        <Download className="w-3.5 h-3.5 text-[#D4AF37]" />
                        <span>Download Sitemap.xml</span>
                      </button>
                      <button
                        onClick={handleApplySeoSuggestions}
                        disabled={isApplyingSeo}
                        className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs flex items-center gap-1.5"
                      >
                        {isApplyingSeo ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Check className="w-3.5 h-3.5" />}
                        <span>Apply Suggestions to Website</span>
                      </button>
                    </>
                  )}
                  <button
                    onClick={handleRunSeoAudit}
                    disabled={isRunningSeo}
                    className="px-4 py-2 rounded-lg bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-slate-950 font-extrabold text-xs flex items-center gap-1.5 shadow"
                  >
                    {isRunningSeo ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
                    <span>{seoReport ? 'Re-Run SEO Audit' : 'Run AI SEO Audit'}</span>
                  </button>
                </div>
              </div>

              {!seoReport ? (
                <div className="py-16 text-center rounded-2xl border border-dashed border-white/10 bg-white/[0.01] space-y-3">
                  <Search className="w-8 h-8 text-[#D4AF37] mx-auto opacity-80" />
                  <h4 className="text-sm font-bold text-white">Ready to Analyze "{activeProject.name}"</h4>
                  <p className="text-xs text-slate-400 max-w-md mx-auto">
                    Click <strong>Run AI SEO Audit</strong> above to inspect your pages, heading hierarchy, missing metadata warnings, and generate tailored SEO improvements.
                  </p>
                </div>
              ) : (
                <div className="space-y-6">
                  {/* Advisory Disclaimer */}
                  <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-200 flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <span>{seoReport.disclaimer}</span>
                  </div>

                  {/* Score & Metadata Suggestions */}
                  <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                    <div className="p-5 rounded-xl bg-white/[0.03] border border-white/10 flex flex-col justify-between">
                      <div>
                        <span className="text-[11px] font-mono uppercase text-slate-400">Technical Readiness Score</span>
                        <div className="text-4xl font-extrabold text-[#D4AF37] font-mono mt-2">
                          {seoReport.overallScore} <span className="text-lg text-slate-500">/ 100</span>
                        </div>
                      </div>
                      <div className="mt-4 space-y-1.5">
                        {seoReport.checklist.map(item => (
                          <div key={item.id} className="flex items-start gap-2 text-xs">
                            <span className={item.passed ? 'text-emerald-400' : 'text-amber-400'}>
                              {item.passed ? '✓' : '!'}
                            </span>
                            <div>
                              <div className="text-slate-200 font-medium">{item.label}</div>
                              <div className="text-[10px] text-slate-500">{item.explanation}</div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="lg:col-span-2 p-5 rounded-xl bg-white/[0.03] border border-white/10 space-y-3">
                      <div className="flex items-center justify-between">
                        <h4 className="text-xs font-bold uppercase tracking-wider text-[#F3E5AB]">
                          AI-Suggested Title & Meta Tags
                        </h4>
                        <span className="text-[10px] font-mono text-slate-400">
                          Mode: {seoReport.modeUsed === 'ai' ? 'Gemini 3.8 Flash' : 'Deterministic Analyzer'}
                        </span>
                      </div>
                      <div>
                        <label className="text-[11px] text-slate-400 block">Suggested Page Title</label>
                        <div className="mt-1 p-2.5 rounded-lg bg-black/50 border border-white/10 text-xs text-white font-semibold">
                          {seoReport.suggestedTitle}
                        </div>
                      </div>
                      <div>
                        <label className="text-[11px] text-slate-400 block">Suggested Meta Description</label>
                        <div className="mt-1 p-2.5 rounded-lg bg-black/50 border border-white/10 text-xs text-slate-200">
                          {seoReport.suggestedMetaDescription}
                        </div>
                      </div>
                      <div>
                        <label className="text-[11px] text-slate-400 block">Suggested Target Keywords</label>
                        <div className="mt-1 p-2.5 rounded-lg bg-black/50 border border-white/10 text-xs font-mono text-[#D4AF37]">
                          {seoReport.suggestedKeywords}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Warnings & Heading Analysis */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10 space-y-3">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-white">
                        Heading Structure Analysis (H1 / H2)
                      </h4>
                      <div className="space-y-2">
                        {seoReport.headingAnalysis.map((h, i) => (
                          <div key={i} className="p-3 rounded-lg bg-black/40 border border-white/10 text-xs">
                            <div className="flex items-center justify-between font-bold text-white">
                              <span>{h.pageTitle} (/{h.pageSlug})</span>
                              <span className="font-mono text-[11px] text-[#F3E5AB]">
                                H1: {h.h1Count} · H2: {h.h2Count}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-400 mt-1">{h.recommendation}</p>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10 space-y-3">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-white">
                        Content & Internal Linking Recommendations
                      </h4>
                      {seoReport.missingMetadataWarnings.length > 0 && (
                        <div className="p-2.5 rounded-lg bg-rose-500/10 border border-rose-500/30 space-y-1">
                          <div className="text-[11px] font-bold text-rose-300">Missing Metadata Warnings:</div>
                          {seoReport.missingMetadataWarnings.map((w, i) => (
                            <div key={i} className="text-[11px] text-rose-200">• {w}</div>
                          ))}
                        </div>
                      )}
                      <div className="space-y-1.5">
                        {seoReport.contentImprovements.map((tip, i) => (
                          <div key={i} className="p-2.5 rounded-lg bg-black/40 border border-white/10 text-xs text-slate-300">
                            • {tip}
                          </div>
                        ))}
                      </div>
                      {seoReport.internalLinkSuggestions.map((lnk, i) => (
                        <div key={i} className="p-2.5 rounded-lg bg-purple-500/10 border border-purple-500/25 text-xs">
                          <div className="font-semibold text-purple-200">
                            Link {lnk.fromPage} → {lnk.toPage} (“{lnk.suggestedAnchorText}”)
                          </div>
                          <div className="text-[11px] text-slate-400 mt-0.5">{lnk.reason}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* ================= TAB 2: AI CHATBOT BUILDER ================= */}
          {activeTab === 'chatbot' && chatbotConfig && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left 7 Cols: Configuration & Knowledge Base */}
              <div className="lg:col-span-7 space-y-4">
                <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10 flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-white">Customer Website AI Chatbot Builder</h3>
                    <p className="text-xs text-slate-400">
                      Grounded strictly in your authorized business facts & FAQs. Never invents prices or policies.
                    </p>
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={chatbotConfig.enabled}
                      onChange={e => setChatbotConfig({ ...chatbotConfig, enabled: e.target.checked })}
                      className="rounded border-white/20 bg-black text-[#D4AF37]"
                    />
                    <span className="text-xs font-bold text-emerald-400">
                      {chatbotConfig.enabled ? 'Embedded on Website' : 'Enable on Website'}
                    </span>
                  </label>
                </div>

                <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10 space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Chatbot Display Name</label>
                      <input
                        type="text"
                        value={chatbotConfig.botName}
                        onChange={e => setChatbotConfig({ ...chatbotConfig, botName: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Brand Accent Color</label>
                      <div className="flex items-center gap-2">
                        <input
                          type="color"
                          value={chatbotConfig.brandColor}
                          onChange={e => setChatbotConfig({ ...chatbotConfig, brandColor: e.target.value })}
                          className="w-9 h-9 rounded cursor-pointer bg-transparent border border-white/15"
                        />
                        <input
                          type="text"
                          value={chatbotConfig.brandColor}
                          onChange={e => setChatbotConfig({ ...chatbotConfig, brandColor: e.target.value })}
                          className="flex-1 px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white font-mono"
                        />
                      </div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Welcome Greeting</label>
                    <input
                      type="text"
                      value={chatbotConfig.welcomeMessage}
                      onChange={e => setChatbotConfig({ ...chatbotConfig, welcomeMessage: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Authorized Business Information & Knowledge Base
                    </label>
                    <textarea
                      rows={4}
                      value={chatbotConfig.knowledgeBase}
                      onChange={e => setChatbotConfig({ ...chatbotConfig, knowledgeBase: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white font-mono"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">
                      Safe Fallback Answer (Used when visitor asks about unverified policies, prices, or stock)
                    </label>
                    <input
                      type="text"
                      value={chatbotConfig.fallbackMessage}
                      onChange={e => setChatbotConfig({ ...chatbotConfig, fallbackMessage: e.target.value })}
                      className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-amber-200"
                    />
                  </div>

                  {/* FAQs */}
                  <div className="pt-2 border-t border-white/10 space-y-2">
                    <label className="block text-[11px] font-bold uppercase text-slate-300">
                      Authorized FAQ Pairs ({chatbotConfig.faqs.length})
                    </label>
                    <div className="space-y-2 max-h-40 overflow-y-auto">
                      {chatbotConfig.faqs.map((faq, idx) => (
                        <div key={faq.id || idx} className="p-2.5 rounded-lg bg-black/40 border border-white/10 text-xs flex items-start justify-between gap-2">
                          <div>
                            <div className="font-bold text-white">Q: {faq.question}</div>
                            <div className="text-slate-400 mt-0.5">A: {faq.answer}</div>
                          </div>
                          <button
                            onClick={() =>
                              setChatbotConfig({
                                ...chatbotConfig,
                                faqs: chatbotConfig.faqs.filter((_, i) => i !== idx)
                              })
                            }
                            className="text-rose-400 hover:text-rose-300 p-1"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                      <input
                        type="text"
                        placeholder="New FAQ Question..."
                        value={newFaqQuestion}
                        onChange={e => setNewFaqQuestion(e.target.value)}
                        className="px-3 py-1.5 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                      />
                      <div className="flex gap-2">
                        <input
                          type="text"
                          placeholder="Authorized Answer..."
                          value={newFaqAnswer}
                          onChange={e => setNewFaqAnswer(e.target.value)}
                          className="flex-1 px-3 py-1.5 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                        />
                        <button
                          type="button"
                          onClick={handleAddFaq}
                          className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-bold text-white"
                        >
                          Add
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 flex justify-end">
                    <button
                      onClick={handleSaveChatbot}
                      disabled={isSavingChatbot}
                      className="px-5 py-2 rounded-lg bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-slate-950 font-extrabold text-xs flex items-center gap-1.5"
                    >
                      {isSavingChatbot ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <CheckCircle2 className="w-3.5 h-3.5" />}
                      <span>Save Chatbot Configuration</span>
                    </button>
                  </div>
                </div>
              </div>

              {/* Right 5 Cols: Live Grounded Chatbot Preview & History */}
              <div className="lg:col-span-5 flex flex-col rounded-xl bg-[#11172E] border border-white/15 overflow-hidden h-[540px]">
                <div
                  className="p-3.5 flex items-center justify-between text-slate-950 font-extrabold text-xs"
                  style={{ backgroundColor: chatbotConfig.brandColor || '#D4AF37' }}
                >
                  <div className="flex items-center gap-2">
                    <MessageSquare className="w-4 h-4" />
                    <span>{chatbotConfig.botName} (Live Preview)</span>
                  </div>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-black/20 text-white">
                    Responses: {chatbotConfig.usageCount || 0}
                  </span>
                </div>

                <div className="px-3 py-2 bg-black/40 border-b border-white/10 text-[10px] text-slate-400">
                  {chatbotConfig.privacyNotice}
                </div>

                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                  <div className="p-3 rounded-xl bg-white/10 text-xs text-slate-100 max-w-[85%]">
                    {chatbotConfig.welcomeMessage}
                  </div>
                  {(chatbotConfig.conversationHistory || []).map(msg => (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${msg.sender === 'visitor' ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`p-3 rounded-xl text-xs max-w-[85%] ${
                          msg.sender === 'visitor'
                            ? 'bg-[#D4AF37] text-slate-950 font-semibold'
                            : msg.usedFallback
                            ? 'bg-amber-500/15 border border-amber-500/30 text-amber-100'
                            : 'bg-white/10 text-slate-100'
                        }`}
                      >
                        {msg.text}
                      </div>
                      <span className="text-[9px] text-slate-500 mt-0.5 font-mono">
                        {msg.sender === 'bot' && msg.usedFallback ? 'Safe Fallback Triggered' : msg.sender}
                      </span>
                    </div>
                  ))}
                </div>

                <form onSubmit={handleSendTestChat} className="p-3 border-t border-white/10 bg-black/40 flex gap-2">
                  <input
                    type="text"
                    value={testChatInput}
                    onChange={e => setTestChatInput(e.target.value)}
                    placeholder="Ask an FAQ or test an unknown policy question..."
                    className="flex-1 px-3 py-2 rounded-lg bg-black/60 border border-white/15 text-xs text-white"
                  />
                  <button
                    type="submit"
                    disabled={isSendingChat || !testChatInput.trim()}
                    className="px-3.5 py-2 rounded-lg bg-[#D4AF37] text-slate-950 font-bold text-xs disabled:opacity-40"
                  >
                    {isSendingChat ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
                  </button>
                </form>
              </div>
            </div>
          )}

          {/* ================= TAB 3: SMART CONTACT FORMS ================= */}
          {activeTab === 'forms' && formConfig && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {/* Form Builder Configuration */}
                <div className="p-5 rounded-xl bg-white/[0.03] border border-white/10 space-y-4">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-white">Smart Contact Form Builder</h3>
                    <label className="flex items-center gap-2 text-xs text-emerald-400 font-bold cursor-pointer">
                      <input
                        type="checkbox"
                        checked={formConfig.spamProtectionEnabled}
                        onChange={e =>
                          setFormConfig({ ...formConfig, spamProtectionEnabled: e.target.checked })
                        }
                      />
                      <span>Spam Protection Active</span>
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Form Title</label>
                      <input
                        type="text"
                        value={formConfig.formName}
                        onChange={e => setFormConfig({ ...formConfig, formName: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Owner Notification Email</label>
                      <input
                        type="email"
                        value={formConfig.destinationEmail}
                        onChange={e => setFormConfig({ ...formConfig, destinationEmail: e.target.value })}
                        className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                      />
                    </div>
                  </div>

                  {/* Custom Fields List */}
                  <div className="space-y-2">
                    <label className="block text-[11px] font-bold uppercase text-slate-300">
                      Configured Form Fields ({formConfig.fields.length})
                    </label>
                    {formConfig.fields.map((fld, idx) => (
                      <div
                        key={fld.id}
                        className="p-2.5 rounded-lg bg-black/40 border border-white/10 flex items-center justify-between text-xs"
                      >
                        <div>
                          <span className="font-bold text-white">{fld.label}</span>
                          <span className="ml-2 text-[10px] font-mono text-slate-400 uppercase">({fld.type})</span>
                        </div>
                        <div className="flex items-center gap-3">
                          <label className="flex items-center gap-1 text-[11px] text-slate-300 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={fld.required}
                              onChange={e => {
                                const updated = [...formConfig.fields];
                                updated[idx] = { ...fld, required: e.target.checked };
                                setFormConfig({ ...formConfig, fields: updated });
                              }}
                            />
                            <span>Required</span>
                          </label>
                          <button
                            onClick={() =>
                              setFormConfig({
                                ...formConfig,
                                fields: formConfig.fields.filter((_, i) => i !== idx)
                              })
                            }
                            className="text-rose-400 hover:text-rose-300"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}

                    <div className="flex gap-2 pt-2">
                      <input
                        type="text"
                        placeholder="Add custom field (e.g. Phone Number, Budget)..."
                        value={newFieldLabel}
                        onChange={e => setNewFieldLabel(e.target.value)}
                        className="flex-1 px-3 py-1.5 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                      />
                      <select
                        value={newFieldType}
                        onChange={e => setNewFieldType(e.target.value as any)}
                        className="px-2.5 py-1.5 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                      >
                        <option value="text">Text</option>
                        <option value="email">Email</option>
                        <option value="tel">Phone</option>
                        <option value="textarea">Textarea</option>
                      </select>
                      <button
                        type="button"
                        onClick={handleAddFormField}
                        className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-bold text-white flex items-center gap-1"
                      >
                        <Plus className="w-3.5 h-3.5" /> Add
                      </button>
                    </div>
                  </div>

                  <button
                    onClick={handleSaveFormConfig}
                    disabled={isSavingForm}
                    className="w-full py-2 rounded-lg bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-slate-950 font-extrabold text-xs"
                  >
                    {isSavingForm ? 'Saving...' : 'Save Form Configuration'}
                  </button>
                </div>

                {/* Live Interactive Submission Tester */}
                <div className="p-5 rounded-xl bg-white/[0.03] border border-white/10 space-y-4">
                  <div>
                    <h3 className="text-sm font-bold text-white">Live Form Preview & Backend Storage Tester</h3>
                    <p className="text-xs text-slate-400">
                      Submit a test inquiry below. Confirmation is only displayed when verified and stored by the backend.
                    </p>
                  </div>

                  <form onSubmit={handleTestFormSubmit} className="space-y-3">
                    {formConfig.fields.map(fld => (
                      <div key={fld.id}>
                        <label className="block text-xs text-slate-300 mb-1">
                          {fld.label} {fld.required && <span className="text-[#D4AF37]">*</span>}
                        </label>
                        {fld.type === 'textarea' ? (
                          <textarea
                            rows={3}
                            required={fld.required}
                            placeholder={fld.placeholder}
                            value={testFormValues[fld.name] || ''}
                            onChange={e =>
                              setTestFormValues({ ...testFormValues, [fld.name]: e.target.value })
                            }
                            className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                          />
                        ) : fld.type === 'select' ? (
                          <select
                            value={testFormValues[fld.name] || ''}
                            onChange={e =>
                              setTestFormValues({ ...testFormValues, [fld.name]: e.target.value })
                            }
                            className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                          >
                            <option value="">Select an option...</option>
                            {(fld.options || []).map(opt => (
                              <option key={opt} value={opt}>
                                {opt}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <input
                            type={fld.type}
                            required={fld.required}
                            placeholder={fld.placeholder}
                            value={testFormValues[fld.name] || ''}
                            onChange={e =>
                              setTestFormValues({ ...testFormValues, [fld.name]: e.target.value })
                            }
                            className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                          />
                        )}
                      </div>
                    ))}

                    <button
                      type="submit"
                      disabled={isSubmittingTestForm}
                      className="w-full py-2.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-1.5"
                    >
                      {isSubmittingTestForm ? (
                        <Loader2 className="w-4 h-4 animate-spin" />
                      ) : (
                        <Send className="w-3.5 h-3.5" />
                      )}
                      <span>Submit Verified Inquiry</span>
                    </button>
                  </form>

                  {lastConfirmedSubmission && (
                    <div className="p-3 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 space-y-1">
                      <div className="font-bold flex items-center gap-1.5">
                        <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                        Backend Storage Confirmed (ID: {lastConfirmedSubmission.id})
                      </div>
                      <div>
                        Auto-Categorized as: <strong>{lastConfirmedSubmission.category}</strong> → Routed to:{' '}
                        <span className="font-mono">{lastConfirmedSubmission.routedTo}</span>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Stored Submissions Inbox & Export */}
              <div className="p-5 rounded-xl bg-white/[0.03] border border-white/10 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-white">
                    Stored Form Submissions ({submissions.length})
                  </h4>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleExportSubmissions('csv')}
                      className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-white flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5 text-[#D4AF37]" />
                      <span>Export CSV</span>
                    </button>
                    <button
                      onClick={() => handleExportSubmissions('json')}
                      className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-white flex items-center gap-1.5"
                    >
                      <Download className="w-3.5 h-3.5 text-purple-400" />
                      <span>Export JSON</span>
                    </button>
                  </div>
                </div>

                {submissions.length === 0 ? (
                  <p className="text-xs text-slate-500 py-4 text-center">
                    No form submissions recorded for this project yet. Use the live tester above to submit one.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left border-collapse text-xs">
                      <thead>
                        <tr className="border-b border-white/10 text-slate-400 text-[11px]">
                          <th className="py-2 px-3">ID</th>
                          <th className="py-2 px-3">Category</th>
                          <th className="py-2 px-3">Sender</th>
                          <th className="py-2 px-3">Message</th>
                          <th className="py-2 px-3">Routed To</th>
                          <th className="py-2 px-3">Timestamp</th>
                        </tr>
                      </thead>
                      <tbody>
                        {submissions.map(sub => (
                          <tr key={sub.id} className="border-b border-white/5 hover:bg-white/[0.02]">
                            <td className="py-2 px-3 font-mono text-[11px] text-slate-400">{sub.id}</td>
                            <td className="py-2 px-3">
                              <span className="px-2 py-0.5 rounded bg-[#D4AF37]/15 text-[#F3E5AB] text-[10px] font-bold">
                                {sub.category}
                              </span>
                            </td>
                            <td className="py-2 px-3 text-white">
                              {sub.data.fullName || 'Visitor'} ({sub.data.email || 'N/A'})
                            </td>
                            <td className="py-2 px-3 text-slate-300 max-w-xs truncate">
                              {sub.data.message || JSON.stringify(sub.data)}
                            </td>
                            <td className="py-2 px-3 font-mono text-[11px] text-emerald-400">{sub.routedTo}</td>
                            <td className="py-2 px-3 text-[11px] text-slate-500">
                              {new Date(sub.createdAt).toLocaleString()}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ================= TAB 4: AI CONTENT STUDIO ================= */}
          {activeTab === 'content' && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              {/* Left 5 Cols: Generator Controls */}
              <div className="lg:col-span-5 space-y-4">
                <form
                  onSubmit={handleGenerateContent}
                  className="p-5 rounded-xl bg-white/[0.03] border border-white/10 space-y-3.5"
                >
                  <h3 className="text-sm font-bold text-white">AI Content Studio Generator</h3>
                  <p className="text-xs text-slate-400">
                    All generated items start as <strong>DRAFT</strong> and require your explicit approval before publishing or sending.
                  </p>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Content Format</label>
                    <select
                      value={contentType}
                      onChange={e => setContentType(e.target.value as ContentStudioType)}
                      className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                    >
                      <option value="blog_article">Blog Article Draft</option>
                      <option value="product_description">Product / Service Description</option>
                      <option value="landing_copy">Landing Page Copy</option>
                      <option value="faq_set">Customer FAQs</option>
                      <option value="email_campaign">Email Marketing Draft</option>
                      <option value="social_caption">Social Media Captions</option>
                      <option value="announcement">Website Announcement</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Topic or Campaign Brief</label>
                    <input
                      type="text"
                      value={contentTopic}
                      onChange={e => setContentTopic(e.target.value)}
                      placeholder="e.g., Spring 2026 Collection Launch or Why Bespoke Architecture Matters"
                      className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Writing Tone</label>
                      <select
                        value={contentTone}
                        onChange={e => setContentTone(e.target.value)}
                        className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                      >
                        <option value="Executive & Authoritative">Executive & Authoritative</option>
                        <option value="Luxury & Editorial">Luxury & Editorial</option>
                        <option value="Warm & Conversational">Warm & Conversational</option>
                        <option value="Direct & Conversion-Focused">Direct & Conversion-Focused</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Length</label>
                      <select
                        value={contentLength}
                        onChange={e => setContentLength(e.target.value as any)}
                        className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                      >
                        <option value="short">Short</option>
                        <option value="medium">Medium</option>
                        <option value="long">Long-Form</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Target Audience</label>
                    <input
                      type="text"
                      value={contentAudience}
                      onChange={e => setContentAudience(e.target.value)}
                      className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isGeneratingContent}
                    className="w-full py-2.5 rounded-lg bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-slate-950 font-extrabold text-xs flex items-center justify-center gap-1.5"
                  >
                    {isGeneratingContent ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Drafting Content...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>Generate Content Draft</span>
                      </>
                    )}
                  </button>
                </form>

                {/* Saved Content Items List */}
                <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10 space-y-2 max-h-64 overflow-y-auto">
                  <div className="text-[11px] font-bold uppercase text-slate-400">
                    Saved Content Library ({contentItems.length})
                  </div>
                  {contentItems.map(item => (
                    <div
                      key={item.id}
                      onClick={() => setSelectedContentItem(item)}
                      className={`p-2.5 rounded-lg border cursor-pointer transition-colors text-xs flex items-center justify-between ${
                        selectedContentItem?.id === item.id
                          ? 'bg-[#D4AF37]/15 border-[#D4AF37]'
                          : 'bg-black/40 border-white/10 hover:bg-white/5'
                      }`}
                    >
                      <div className="truncate pr-2">
                        <div className="font-bold text-white truncate">{item.title}</div>
                        <div className="text-[10px] text-slate-400 uppercase font-mono">{item.type}</div>
                      </div>
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase shrink-0 ${
                          item.approvalStatus === 'approved' || item.approvalStatus === 'published'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-amber-500/20 text-amber-300'
                        }`}
                      >
                        {item.approvalStatus}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Right 7 Cols: Content Editor, Customer Approval & Export */}
              <div className="lg:col-span-7">
                {selectedContentItem ? (
                  <div className="p-5 rounded-xl bg-white/[0.03] border border-white/10 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                      <div className="flex items-center gap-2">
                        <span
                          className={`px-2.5 py-1 rounded text-[10px] font-bold uppercase ${
                            selectedContentItem.approvalStatus === 'approved'
                              ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                              : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                          }`}
                        >
                          Status: {selectedContentItem.approvalStatus}
                        </span>
                        <span className="text-[11px] text-slate-400">
                          Tone: {selectedContentItem.tone}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        {selectedContentItem.approvalStatus === 'draft' ? (
                          <button
                            onClick={() =>
                              handleUpdateContentItem(selectedContentItem.id, {
                                approvalStatus: 'approved',
                                title: selectedContentItem.title,
                                body: selectedContentItem.body
                              })
                            }
                            className="px-3 py-1.5 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs flex items-center gap-1"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>Approve for Publishing</span>
                          </button>
                        ) : (
                          <button
                            onClick={() =>
                              handleUpdateContentItem(selectedContentItem.id, {
                                approvalStatus: 'draft'
                              })
                            }
                            className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs text-slate-200"
                          >
                            Revert to Draft
                          </button>
                        )}
                        <button
                          onClick={() => {
                            const blob = new Blob(
                              [`# ${selectedContentItem.title}\n\n${selectedContentItem.body}`],
                              { type: 'text/markdown' }
                            );
                            const url = URL.createObjectURL(blob);
                            const a = document.createElement('a');
                            a.href = url;
                            a.download = `${selectedContentItem.title.toLowerCase().replace(/\W+/g, '-')}.md`;
                            document.body.appendChild(a);
                            a.click();
                            document.body.removeChild(a);
                            URL.revokeObjectURL(url);
                            showToast('Exported content as Markdown file', 'success');
                          }}
                          className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-white flex items-center gap-1"
                        >
                          <Download className="w-3.5 h-3.5 text-[#D4AF37]" />
                          <span>Export .MD</span>
                        </button>
                        <button
                          onClick={() => handleDeleteContentItem(selectedContentItem.id)}
                          className="p-1.5 rounded-lg text-rose-400 hover:bg-rose-500/20"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Title / Subject Line</label>
                      <input
                        type="text"
                        value={selectedContentItem.title}
                        onChange={e =>
                          setSelectedContentItem({ ...selectedContentItem, title: e.target.value })
                        }
                        className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-sm font-bold text-white"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] text-slate-400 mb-1">Editable Content Body</label>
                      <textarea
                        rows={12}
                        value={selectedContentItem.body}
                        onChange={e =>
                          setSelectedContentItem({ ...selectedContentItem, body: e.target.value })
                        }
                        className="w-full px-3.5 py-3 rounded-lg bg-black/50 border border-white/15 text-xs text-slate-100 leading-relaxed font-mono"
                      />
                    </div>

                    <div className="flex justify-end">
                      <button
                        onClick={() =>
                          handleUpdateContentItem(selectedContentItem.id, {
                            title: selectedContentItem.title,
                            body: selectedContentItem.body
                          })
                        }
                        className="px-4 py-2 rounded-lg bg-[#D4AF37] text-slate-950 font-extrabold text-xs"
                      >
                        Save Edits
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="h-full flex items-center justify-center rounded-xl border border-dashed border-white/10 p-12 text-center text-xs text-slate-400">
                    Generate a new content draft on the left to review, edit, approve, and export it here.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ================= TAB 5: WEBSITE HEALTH MONITOR ================= */}
          {activeTab === 'health' && (
            <div className="space-y-6">
              <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h3 className="text-sm font-bold text-white">Website Health Monitor & Structural Diagnostics</h3>
                  <p className="text-xs text-slate-400">
                    Scans for broken internal links, missing images, empty buttons, missing page titles, missing alt text, mobile layout issues, and form bindings.
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {healthReport && healthReport.issues.some(i => i.autoFixable) && (
                    <button
                      onClick={handleAutoFixHealth}
                      disabled={isAutoFixingHealth}
                      className="px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs flex items-center gap-1.5"
                    >
                      {isAutoFixingHealth ? (
                        <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      ) : (
                        <Sparkles className="w-3.5 h-3.5" />
                      )}
                      <span>Auto-Fix Structural Issues</span>
                    </button>
                  )}
                  <button
                    onClick={loadActiveTabData}
                    disabled={isScanningHealth}
                    className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-bold text-white flex items-center gap-1.5"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isScanningHealth ? 'animate-spin' : ''}`} />
                    <span>Re-Scan Website</span>
                  </button>
                </div>
              </div>

              {healthReport && (
                <>
                  <div className="p-3 rounded-xl bg-sky-500/10 border border-sky-500/25 text-xs text-sky-200 flex items-start gap-2.5">
                    <ShieldCheck className="w-4 h-4 text-sky-400 shrink-0 mt-0.5" />
                    <span>{healthReport.disclaimer}</span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="p-5 rounded-xl bg-white/[0.03] border border-white/10">
                      <div className="text-[11px] font-mono uppercase text-slate-400">Overall Health Score</div>
                      <div className="text-4xl font-extrabold text-emerald-400 font-mono mt-2">
                        {healthReport.overallScore} <span className="text-lg text-slate-500">/ 100</span>
                      </div>
                      <div className="text-xs text-slate-400 mt-2">
                        Passed {healthReport.passedChecks} of {healthReport.totalChecks} diagnostic categories
                      </div>
                    </div>

                    <div className="md:col-span-2 p-5 rounded-xl bg-white/[0.03] border border-white/10 space-y-3">
                      <h4 className="text-xs font-bold uppercase tracking-wider text-white">
                        Detected Issues & Suggested Fixes ({healthReport.issues.length})
                      </h4>
                      {healthReport.issues.length === 0 ? (
                        <div className="p-6 rounded-lg bg-emerald-500/10 border border-emerald-500/25 text-center text-xs text-emerald-200 font-semibold">
                          ✓ Zero structural issues detected! All links, buttons, page titles, and alt attributes passed inspection.
                        </div>
                      ) : (
                        <div className="space-y-2 max-h-80 overflow-y-auto">
                          {healthReport.issues.map(iss => (
                            <div
                              key={iss.id}
                              className="p-3 rounded-lg bg-black/40 border border-white/10 text-xs space-y-1"
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-white">{iss.location}</span>
                                <span
                                  className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                    iss.severity === 'high'
                                      ? 'bg-rose-500/20 text-rose-300'
                                      : iss.severity === 'medium'
                                      ? 'bg-amber-500/20 text-amber-300'
                                      : 'bg-sky-500/20 text-sky-300'
                                  }`}
                                >
                                  {iss.severity} · {iss.category.replace('_', ' ')}
                                </span>
                              </div>
                              <p className="text-slate-300">{iss.description}</p>
                              <p className="text-emerald-300 text-[11px]">
                                <strong>Suggested Fix:</strong> {iss.suggestedFix}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* ================= TAB 6: AUTOMATION CENTER & PLAN USAGE ================= */}
          {activeTab === 'automations' && (
            <div className="space-y-6">
              {/* Subscription Plan Entitlements & AI Cost Estimator */}
              {usageMetrics && (
                <div className="p-5 rounded-xl bg-gradient-to-r from-[#131A35] to-[#0D1226] border border-[#D4AF37]/30 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <span className="text-[10px] font-mono uppercase tracking-wider px-2 py-0.5 rounded bg-[#D4AF37]/20 text-[#F3E5AB]">
                        Existing Subscription Integration
                      </span>
                      <h3 className="text-sm font-extrabold text-white mt-1">
                        Active Tier: <span className="text-[#D4AF37] uppercase">{usageMetrics.tier}</span> Plan Entitlements & Usage
                      </h3>
                    </div>
                    <button
                      onClick={() => {
                        onClose();
                        setIsPricingModalOpen(true);
                      }}
                      className="px-3.5 py-1.5 rounded-lg bg-[#D4AF37] text-slate-950 font-extrabold text-xs flex items-center gap-1.5"
                    >
                      <CreditCard className="w-3.5 h-3.5" />
                      <span>View Plans / Upgrade</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
                    <div className="p-3 rounded-lg bg-black/40 border border-white/10">
                      <div className="text-[10px] text-slate-400">AI Assistant Edits</div>
                      <div className="text-lg font-extrabold text-white font-mono mt-0.5">
                        {usageMetrics.aiAssistantCalls}
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-black/40 border border-white/10">
                      <div className="text-[10px] text-slate-400">Chatbot Replies</div>
                      <div className="text-lg font-extrabold text-white font-mono mt-0.5">
                        {usageMetrics.chatbotResponses} / {usageMetrics.entitlements.maxChatbotMessagesPerMonth}
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-black/40 border border-white/10">
                      <div className="text-[10px] text-slate-400">Content Studio Drafts</div>
                      <div className="text-lg font-extrabold text-white font-mono mt-0.5">
                        {usageMetrics.contentStudioGenerations} / {usageMetrics.entitlements.maxContentItemsPerMonth}
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-black/40 border border-white/10">
                      <div className="text-[10px] text-slate-400">Active Automations</div>
                      <div className="text-lg font-extrabold text-white font-mono mt-0.5">
                        {workflows.filter(w => w.enabled).length} / {usageMetrics.entitlements.maxAutomations}
                      </div>
                    </div>
                    <div className="p-3 rounded-lg bg-black/40 border border-emerald-500/30">
                      <div className="text-[10px] text-emerald-300">Est. Monthly API Cost</div>
                      <div className="text-lg font-extrabold text-emerald-400 font-mono mt-0.5">
                        ${usageMetrics.estimatedApiCostUsd.toFixed(4)}
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Workflows List */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-7 space-y-3">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-white">
                    Customer-Authorized Automation Workflows ({workflows.length})
                  </h4>
                  {workflows.map(wf => (
                    <div
                      key={wf.id}
                      className="p-4 rounded-xl bg-white/[0.03] border border-white/10 space-y-3"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <h5 className="text-xs font-bold text-white">{wf.name}</h5>
                          <p className="text-[11px] text-slate-400 mt-0.5">{wf.description}</p>
                        </div>
                        <button
                          onClick={() => handleTriggerWorkflow(wf.id)}
                          disabled={isTriggeringWfId === wf.id || !wf.customerAuthorized}
                          className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 disabled:opacity-40 text-xs font-bold text-[#F3E5AB] flex items-center gap-1 shrink-0"
                        >
                          {isTriggeringWfId === wf.id ? (
                            <Loader2 className="w-3 h-3 animate-spin" />
                          ) : (
                            <Play className="w-3 h-3" />
                          )}
                          <span>Run / Test</span>
                        </button>
                      </div>

                      <div className="pt-2 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs">
                        <div className="flex items-center gap-4">
                          <label className="flex items-center gap-1.5 cursor-pointer text-slate-200">
                            <input
                              type="checkbox"
                              checked={wf.customerAuthorized}
                              onChange={e =>
                                handleToggleWorkflow(wf, { customerAuthorized: e.target.checked })
                              }
                            />
                            <span>Customer Authorized</span>
                          </label>
                          <label className="flex items-center gap-1.5 cursor-pointer text-emerald-400 font-semibold">
                            <input
                              type="checkbox"
                              checked={wf.enabled}
                              onChange={e => handleToggleWorkflow(wf, { enabled: e.target.checked })}
                            />
                            <span>Enabled</span>
                          </label>
                        </div>
                        <span className="text-[11px] font-mono text-slate-400">
                          Runs: {wf.runCount} {wf.lastRunAt ? `· Last: ${new Date(wf.lastRunAt).toLocaleTimeString()}` : ''}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Workflow Execution History */}
                <div className="lg:col-span-5 p-4 rounded-xl bg-white/[0.03] border border-white/10 flex flex-col max-h-[460px]">
                  <h4 className="text-xs font-bold uppercase tracking-wider text-white mb-3">
                    Workflow Execution History ({automationLogs.length})
                  </h4>
                  <div className="flex-1 overflow-y-auto space-y-2">
                    {automationLogs.length === 0 ? (
                      <p className="text-xs text-slate-500 py-8 text-center">
                        No workflow executions logged yet. Submit a contact form, generate a content draft, or click "Run / Test" on an authorized workflow.
                      </p>
                    ) : (
                      automationLogs.map(log => (
                        <div
                          key={log.id}
                          className="p-3 rounded-lg bg-black/40 border border-white/10 text-xs space-y-1"
                        >
                          <div className="flex items-center justify-between">
                            <span className="font-bold text-emerald-400">✓ {log.workflowName}</span>
                            <span className="text-[10px] font-mono text-slate-500">
                              {new Date(log.timestamp).toLocaleTimeString()}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-300">{log.details}</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
