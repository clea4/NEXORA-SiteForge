/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback } from 'react';
import {
  X,
  Building2,
  Users,
  ShieldCheck,
  CheckCircle2,
  Palette,
  BarChart3,
  Code,
  Lock,
  Plus,
  Trash2,
  Edit2,
  Copy,
  ExternalLink,
  Download,
  AlertTriangle,
  RefreshCw,
  GitBranch,
  MessageSquare,
  Sparkles,
  Key,
  Layers,
  ChevronRight,
  ArrowRight,
  Send,
  Eye,
  Check,
  FileText
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  AgencyWorkspace,
  WorkspaceClient,
  WorkspaceTeamMember,
  AgencyRole,
  AgencyApiKey,
  AgencyAuditLog,
  AgencyAnalyticsSummary,
  Phase8PlanAssignmentProposal,
  Project,
  ProjectSnapshot,
  WorkspaceReviewComment,
  RevisionRequest
} from '../../types/schema';

export const Phase8AgencyModal: React.FC = () => {
  const {
    isPhase8ModalOpen,
    setIsPhase8ModalOpen,
    phase8InitialTab,
    currentUser,
    projects,
    showToast,
    openProject
  } = useApp();

  const [activeTab, setActiveTab] = useState<
    'workspaces' | 'clients' | 'team-rbac' | 'projects-review' | 'whitelabel' | 'analytics' | 'api-keys' | 'security-plans'
  >(phase8InitialTab || 'workspaces');

  // Workspaces state
  const [workspaces, setWorkspaces] = useState<AgencyWorkspace[]>([]);
  const [currentWorkspace, setCurrentWorkspace] = useState<AgencyWorkspace | null>(null);
  const [userRole, setUserRole] = useState<AgencyRole | null>(null);
  const [isLoadingWorkspaces, setIsLoadingWorkspaces] = useState(false);

  // Sub-resource state
  const [clients, setClients] = useState<WorkspaceClient[]>([]);
  const [teamMembers, setTeamMembers] = useState<WorkspaceTeamMember[]>([]);
  const [workspaceProjects, setWorkspaceProjects] = useState<Project[]>([]);
  const [apiKeys, setApiKeys] = useState<AgencyApiKey[]>([]);
  const [analytics, setAnalytics] = useState<AgencyAnalyticsSummary | null>(null);
  const [auditLogs, setAuditLogs] = useState<AgencyAuditLog[]>([]);

  // Modals & sub-dialogs
  const [isNewWorkspaceOpen, setIsNewWorkspaceOpen] = useState(false);
  const [newWorkspaceName, setNewWorkspaceName] = useState('');
  const [newWorkspaceTier, setNewWorkspaceTier] = useState<'starter' | 'growth' | 'agency_studio' | 'enterprise'>('agency_studio');

  const [isNewClientOpen, setIsNewClientOpen] = useState(false);
  const [clientForm, setClientForm] = useState({ name: '', company: '', email: '', phone: '', notes: '' });

  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [inviteForm, setInviteForm] = useState<{ email: string; name: string; role: AgencyRole }>({
    email: '',
    name: '',
    role: 'designer'
  });
  const [lastGeneratedInvite, setLastGeneratedInvite] = useState<{ token: string; url: string; email: string } | null>(null);

  const [isAssignProjectOpen, setIsAssignProjectOpen] = useState(false);
  const [selectedProjectToAssign, setSelectedProjectToAssign] = useState('');
  const [selectedClientForAssign, setSelectedClientForAssign] = useState('');

  const [isNewApiKeyOpen, setIsNewApiKeyOpen] = useState(false);
  const [apiKeyForm, setApiKeyForm] = useState({ name: 'Production Integration', scopes: ['projects:read', 'analytics:read'] });
  const [newApiKeyRaw, setNewApiKeyRaw] = useState<string | null>(null);

  // Review & snapshot state
  const [selectedProjectForReview, setSelectedProjectForReview] = useState<Project | null>(null);
  const [reviewComments, setReviewComments] = useState<WorkspaceReviewComment[]>([]);
  const [revisionRequests, setRevisionRequests] = useState<RevisionRequest[]>([]);
  const [projectSnapshots, setProjectSnapshots] = useState<ProjectSnapshot[]>([]);
  const [newCommentText, setNewCommentText] = useState('');
  const [newRevisionForm, setNewRevisionForm] = useState({ title: '', description: '' });
  const [newSnapshotName, setNewSnapshotName] = useState('');

  // White-label state
  const [whiteLabelForm, setWhiteLabelForm] = useState({
    businessName: '',
    logoUrl: '',
    primaryColor: '#D4AF37',
    accentColor: '#8B5CF6',
    clientPortalTitle: '',
    clientPortalTagline: '',
    hideSiteforgeBranding: false,
    emailTemplateHeader: ''
  });

  // Phase 8 plan entitlements
  const [planProposals, setPlanProposals] = useState<Phase8PlanAssignmentProposal[]>([]);
  const [isPlansApproved, setIsPlansApproved] = useState(false);

  // Sync initial tab
  useEffect(() => {
    if (phase8InitialTab) setActiveTab(phase8InitialTab);
  }, [phase8InitialTab]);

  const getAgencyAuthHeaders = useCallback((withJson = false): Record<string, string> => {
    const headers: Record<string, string> = {};
    if (withJson) headers['Content-Type'] = 'application/json';
    const token = typeof window !== 'undefined' ? localStorage.getItem('nexora_session_token') : null;
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
      headers['x-session-token'] = token;
    }
    return headers;
  }, []);

  // Load user workspaces
  const loadWorkspaces = useCallback(async () => {
    setIsLoadingWorkspaces(true);
    const headers = getAgencyAuthHeaders();
    try {
      const res = await fetch('/api/agency/workspaces', { headers });
      if (res.ok) {
        const data = await res.json();
        setWorkspaces(data.workspaces || []);
        if (data.workspaces?.length > 0) {
          if (!currentWorkspace || !data.workspaces.some((w: AgencyWorkspace) => w.id === currentWorkspace.id)) {
            setCurrentWorkspace(data.workspaces[0]);
          }
        } else {
          setCurrentWorkspace(null);
        }
      }
    } catch (err) {
      console.error('Failed to load workspaces:', err);
    } finally {
      setIsLoadingWorkspaces(false);
    }
  }, [getAgencyAuthHeaders, currentWorkspace]);

  useEffect(() => {
    if (isPhase8ModalOpen) {
      loadWorkspaces();
    }
  }, [isPhase8ModalOpen, loadWorkspaces]);

  // Load workspace-specific resources
  const loadWorkspaceResources = useCallback(async (wsId: string) => {
    const headers = getAgencyAuthHeaders();
    try {
      // 1. Workspace details and role
      const wsRes = await fetch(`/api/agency/workspaces/${wsId}`, { headers });
      if (wsRes.ok) {
        const wsData = await wsRes.json();
        setUserRole(wsData.userRole);
        if (wsData.workspace?.whiteLabel) {
          setWhiteLabelForm({
            businessName: wsData.workspace.whiteLabel.businessName || wsData.workspace.name,
            logoUrl: wsData.workspace.whiteLabel.logoUrl || '',
            primaryColor: wsData.workspace.whiteLabel.primaryColor || '#D4AF37',
            accentColor: wsData.workspace.whiteLabel.accentColor || '#8B5CF6',
            clientPortalTitle: wsData.workspace.whiteLabel.clientPortalTitle || '',
            clientPortalTagline: wsData.workspace.whiteLabel.clientPortalTagline || '',
            hideSiteforgeBranding: Boolean(wsData.workspace.whiteLabel.hideSiteforgeBranding),
            emailTemplateHeader: wsData.workspace.whiteLabel.emailTemplateHeader || ''
          });
        }
      }

      // 2. Clients
      const clientsRes = await fetch(`/api/agency/workspaces/${wsId}/clients`, { headers });
      if (clientsRes.ok) {
        const cData = await clientsRes.json();
        setClients(cData.clients || []);
      }

      // 3. Members
      const membersRes = await fetch(`/api/agency/workspaces/${wsId}/members`, { headers });
      if (membersRes.ok) {
        const mData = await membersRes.json();
        setTeamMembers(mData.members || []);
      }

      // 4. Projects
      const projectsRes = await fetch(`/api/agency/workspaces/${wsId}/projects`, { headers });
      if (projectsRes.ok) {
        const pData = await projectsRes.json();
        setWorkspaceProjects(pData.projects || []);
      }

      // 5. API Keys
      const keysRes = await fetch(`/api/agency/workspaces/${wsId}/api-keys`, { headers });
      if (keysRes.ok) {
        const kData = await keysRes.json();
        setApiKeys(kData.apiKeys || []);
      }

      // 6. Analytics
      const analyticsRes = await fetch(`/api/agency/workspaces/${wsId}/analytics`, { headers });
      if (analyticsRes.ok) {
        const aData = await analyticsRes.json();
        setAnalytics(aData.analytics);
      }

      // 7. Audit logs
      const logsRes = await fetch(`/api/agency/workspaces/${wsId}/audit-logs`, { headers });
      if (logsRes.ok) {
        const lData = await logsRes.json();
        setAuditLogs(lData.logs || []);
      }

      // 8. Plan proposals
      const plansRes = await fetch('/api/phase8/plan-assignments', { headers });
      if (plansRes.ok) {
        const planData = await plansRes.json();
        setPlanProposals(planData.proposals || []);
        setIsPlansApproved(Boolean(planData.ownerApproved));
      }
    } catch (err) {
      console.error('Failed to load workspace resources:', err);
    }
  }, [currentUser]);

  useEffect(() => {
    if (currentWorkspace) {
      loadWorkspaceResources(currentWorkspace.id);
    }
  }, [currentWorkspace, loadWorkspaceResources]);

  // Handle Workspace Creation
  const handleCreateWorkspace = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newWorkspaceName.trim()) return;

    try {
      const res = await fetch('/api/agency/workspaces', {
        method: 'POST',
        headers: getAgencyAuthHeaders(true),
        body: JSON.stringify({
          name: newWorkspaceName.trim(),
          tier: newWorkspaceTier
        })
      });

      if (res.ok) {
        const data = await res.json();
        showToast(`Created agency workspace "${data.workspace.name}"`, 'success');
        setNewWorkspaceName('');
        setIsNewWorkspaceOpen(false);
        await loadWorkspaces();
        setCurrentWorkspace(data.workspace);
      } else {
        const err = await res.json();
        showToast(err.error || 'Failed to create workspace', 'error');
      }
    } catch {
      showToast('Error connecting to server', 'error');
    }
  };

  // Handle Workspace Deletion
  const handleDeleteWorkspace = async (wsId: string) => {
    if (!window.confirm('Are you sure you want to delete this agency workspace? All client profiles, team memberships, API keys, and snapshots will be permanently removed. Assigned projects will be decoupled back to their creators.')) {
      return;
    }

    try {
      const res = await fetch(`/api/agency/workspaces/${wsId}`, {
        method: 'DELETE',
        headers: getAgencyAuthHeaders()
      });

      if (res.ok) {
        showToast('Workspace and tenant assets deleted', 'info');
        await loadWorkspaces();
      } else {
        const err = await res.json();
        showToast(err.error || 'Failed to delete workspace', 'error');
      }
    } catch {
      showToast('Error connecting to server', 'error');
    }
  };

  // Handle Workspace Export (JSON Download)
  const handleExportWorkspace = async (wsId: string) => {
    try {
      const res = await fetch(`/api/agency/workspaces/${wsId}/export`, {
        headers: getAgencyAuthHeaders()
      });
      if (res.ok) {
        const data = await res.json();
        const blob = new Blob([JSON.stringify(data.exportData, null, 2)], { type: 'application/json' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `siteforge-workspace-${wsId}-${Date.now()}.json`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);
        showToast('Workspace data package exported successfully', 'success');
      }
    } catch {
      showToast('Export failed', 'error');
    }
  };

  // Handle Client Creation
  const handleCreateClient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentWorkspace || !clientForm.name || !clientForm.company || !clientForm.email) return;

    try {
      const res = await fetch(`/api/agency/workspaces/${currentWorkspace.id}/clients`, {
        method: 'POST',
        headers: getAgencyAuthHeaders(true),
        body: JSON.stringify(clientForm)
      });

      if (res.ok) {
        const data = await res.json();
        showToast(`Client "${data.client.name}" created`, 'success');
        setClientForm({ name: '', company: '', email: '', phone: '', notes: '' });
        setIsNewClientOpen(false);
        loadWorkspaceResources(currentWorkspace.id);
      } else {
        const err = await res.json();
        showToast(err.error || 'Failed to create client', 'error');
      }
    } catch {
      showToast('Error connecting to server', 'error');
    }
  };

  // Handle Invite Member
  const handleInviteMember = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentWorkspace || !inviteForm.email) return;

    try {
      const res = await fetch(`/api/agency/workspaces/${currentWorkspace.id}/members/invite`, {
        method: 'POST',
        headers: getAgencyAuthHeaders(true),
        body: JSON.stringify(inviteForm)
      });

      if (res.ok) {
        const data = await res.json();
        setLastGeneratedInvite({
          token: data.inviteToken,
          url: data.inviteUrl,
          email: inviteForm.email
        });
        showToast(`Invite created for ${inviteForm.email}`, 'success');
        setInviteForm({ email: '', name: '', role: 'designer' });
        loadWorkspaceResources(currentWorkspace.id);
      } else {
        const err = await res.json();
        showToast(err.error || 'Failed to send invitation', 'error');
      }
    } catch {
      showToast('Error connecting to server', 'error');
    }
  };

  // Simulated Accept Invite
  const handleSimulateAcceptInvite = async (token: string) => {
    try {
      const res = await fetch('/api/agency/invites/accept', {
        method: 'POST',
        headers: getAgencyAuthHeaders(true),
        body: JSON.stringify({ token })
      });

      if (res.ok) {
        showToast('Invite accepted successfully!', 'success');
        setLastGeneratedInvite(null);
        if (currentWorkspace) loadWorkspaceResources(currentWorkspace.id);
      } else {
        const err = await res.json();
        showToast(err.error || 'Failed to accept invite', 'error');
      }
    } catch {
      showToast('Error accepting invite', 'error');
    }
  };

  // Handle Assign Project to Workspace
  const handleAssignProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentWorkspace || !selectedProjectToAssign) return;

    try {
      const res = await fetch(`/api/agency/workspaces/${currentWorkspace.id}/projects/assign`, {
        method: 'POST',
        headers: getAgencyAuthHeaders(true),
        body: JSON.stringify({
          projectId: selectedProjectToAssign,
          clientId: selectedClientForAssign || undefined
        })
      });

      if (res.ok) {
        showToast('Project assigned to agency workspace', 'success');
        setIsAssignProjectOpen(false);
        setSelectedProjectToAssign('');
        setSelectedClientForAssign('');
        loadWorkspaceResources(currentWorkspace.id);
      } else {
        const err = await res.json();
        showToast(err.error || 'Failed to assign project', 'error');
      }
    } catch {
      showToast('Error assigning project', 'error');
    }
  };

  // Handle Approval Status Change
  const handleUpdateApprovalStatus = async (
    projectId: string,
    status: 'draft' | 'in_review' | 'changes_requested' | 'approved' | 'published'
  ) => {
    if (!currentWorkspace) return;

    try {
      const res = await fetch(`/api/agency/workspaces/${currentWorkspace.id}/projects/${projectId}/approval-status`, {
        method: 'POST',
        headers: getAgencyAuthHeaders(true),
        body: JSON.stringify({ approvalStatus: status })
      });

      if (res.ok) {
        showToast(`Project status updated to ${status.toUpperCase().replace('_', ' ')}`, 'success');
        loadWorkspaceResources(currentWorkspace.id);
        if (selectedProjectForReview?.id === projectId) {
          const data = await res.json();
          setSelectedProjectForReview(data.project);
        }
      } else {
        const err = await res.json();
        showToast(err.error || 'Failed to update approval status', 'error');
      }
    } catch {
      showToast('Error updating status', 'error');
    }
  };

  // Open Project Review Drawer
  const openProjectReview = async (project: Project) => {
    if (!currentWorkspace) return;
    setSelectedProjectForReview(project);

    try {
      const headers = getAgencyAuthHeaders();
      const [comRes, revRes, snapRes] = await Promise.all([
        fetch(`/api/agency/workspaces/${currentWorkspace.id}/projects/${project.id}/comments`, { headers }),
        fetch(`/api/agency/workspaces/${currentWorkspace.id}/projects/${project.id}/revisions`, { headers }),
        fetch(`/api/agency/workspaces/${currentWorkspace.id}/projects/${project.id}/snapshots`, { headers })
      ]);

      if (comRes.ok) {
        const cData = await comRes.json();
        setReviewComments(cData.comments || []);
      }
      if (revRes.ok) {
        const rData = await revRes.json();
        setRevisionRequests(rData.revisions || []);
      }
      if (snapRes.ok) {
        const sData = await snapRes.json();
        setProjectSnapshots(sData.snapshots || []);
      }
    } catch (err) {
      console.error('Failed to load review details:', err);
    }
  };

  // Add Comment
  const handleAddComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentWorkspace || !selectedProjectForReview || !newCommentText.trim()) return;

    try {
      const res = await fetch(`/api/agency/workspaces/${currentWorkspace.id}/projects/${selectedProjectForReview.id}/comments`, {
        method: 'POST',
        headers: getAgencyAuthHeaders(true),
        body: JSON.stringify({ comment: newCommentText.trim() })
      });

      if (res.ok) {
        const data = await res.json();
        setReviewComments(prev => [...prev, data.comment]);
        setNewCommentText('');
        showToast('Comment posted', 'success');
      }
    } catch {
      showToast('Failed to post comment', 'error');
    }
  };

  // Create Revision Request
  const handleCreateRevision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentWorkspace || !selectedProjectForReview || !newRevisionForm.title.trim()) return;

    try {
      const res = await fetch(`/api/agency/workspaces/${currentWorkspace.id}/projects/${selectedProjectForReview.id}/revisions`, {
        method: 'POST',
        headers: getAgencyAuthHeaders(true),
        body: JSON.stringify(newRevisionForm)
      });

      if (res.ok) {
        const data = await res.json();
        setRevisionRequests(prev => [...prev, data.revision]);
        setNewRevisionForm({ title: '', description: '' });
        showToast('Revision request logged and project set to CHANGES REQUESTED', 'info');
        loadWorkspaceResources(currentWorkspace.id);
      }
    } catch {
      showToast('Failed to create revision request', 'error');
    }
  };

  // Create Snapshot
  const handleCreateSnapshot = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentWorkspace || !selectedProjectForReview) return;

    try {
      const res = await fetch(`/api/agency/workspaces/${currentWorkspace.id}/projects/${selectedProjectForReview.id}/snapshots`, {
        method: 'POST',
        headers: getAgencyAuthHeaders(true),
        body: JSON.stringify({ name: newSnapshotName.trim() })
      });

      if (res.ok) {
        const data = await res.json();
        setProjectSnapshots(prev => [data.snapshot, ...prev]);
        setNewSnapshotName('');
        showToast(`Created version snapshot "${data.snapshot.name}"`, 'success');
      }
    } catch {
      showToast('Failed to create snapshot', 'error');
    }
  };

  // Rollback to Snapshot
  const handleRollbackSnapshot = async (snapId: string) => {
    if (!currentWorkspace || !selectedProjectForReview) return;
    if (!window.confirm('Restore project state to this version? Current working changes will be superseded by the selected snapshot.')) return;

    try {
      const res = await fetch(`/api/agency/workspaces/${currentWorkspace.id}/projects/${selectedProjectForReview.id}/snapshots/${snapId}/rollback`, {
        method: 'POST',
        headers: getAgencyAuthHeaders()
      });

      if (res.ok) {
        const data = await res.json();
        showToast(data.message || 'Rollback successful', 'success');
        setSelectedProjectForReview(data.project);
        loadWorkspaceResources(currentWorkspace.id);
      }
    } catch {
      showToast('Rollback failed', 'error');
    }
  };

  // Save White-Label Settings
  const handleSaveWhiteLabel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentWorkspace) return;

    try {
      const res = await fetch(`/api/agency/workspaces/${currentWorkspace.id}`, {
        method: 'PUT',
        headers: getAgencyAuthHeaders(true),
        body: JSON.stringify({ whiteLabel: whiteLabelForm })
      });

      if (res.ok) {
        showToast('White-label branding settings saved', 'success');
        loadWorkspaceResources(currentWorkspace.id);
      } else {
        const err = await res.json();
        showToast(err.error || 'Failed to save branding', 'error');
      }
    } catch {
      showToast('Error saving settings', 'error');
    }
  };

  // Create API Key
  const handleCreateApiKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentWorkspace || !apiKeyForm.name.trim()) return;

    try {
      const res = await fetch(`/api/agency/workspaces/${currentWorkspace.id}/api-keys`, {
        method: 'POST',
        headers: getAgencyAuthHeaders(true),
        body: JSON.stringify(apiKeyForm)
      });

      if (res.ok) {
        const data = await res.json();
        setNewApiKeyRaw(data.rawKey);
        showToast('API Key generated successfully', 'success');
        loadWorkspaceResources(currentWorkspace.id);
      } else {
        const err = await res.json();
        showToast(err.error || 'Failed to create API key', 'error');
      }
    } catch {
      showToast('Error generating key', 'error');
    }
  };

  // Revoke API Key
  const handleRevokeApiKey = async (keyId: string) => {
    if (!currentWorkspace || !window.confirm('Revoke this Developer API key? Applications using this key will immediately lose access.')) return;

    try {
      const res = await fetch(`/api/agency/workspaces/${currentWorkspace.id}/api-keys/${keyId}`, {
        method: 'DELETE',
        headers: getAgencyAuthHeaders()
      });

      if (res.ok) {
        showToast('API Key revoked', 'info');
        loadWorkspaceResources(currentWorkspace.id);
      }
    } catch {
      showToast('Error revoking key', 'error');
    }
  };

  // Toggle Plan Proposals Approval
  const handleTogglePlanApproval = async (approved: boolean) => {
    try {
      const res = await fetch('/api/phase8/plan-assignments/approve', {
        method: 'POST',
        headers: getAgencyAuthHeaders(true),
        body: JSON.stringify({ approved })
      });

      if (res.ok) {
        const data = await res.json();
        setIsPlansApproved(Boolean(data.approvedForEnforcement));
        showToast(
          approved ? 'Phase 8 Agency Entitlements approved for enforcement' : 'Phase 8 Agency Entitlements enforcement paused',
          'success'
        );
      }
    } catch {
      showToast('Failed to update plan approval', 'error');
    }
  };

  if (!isPhase8ModalOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-md flex items-center justify-center p-2 sm:p-4 md:p-6 overflow-hidden">
      <div className="bg-[#0B0D17] border border-white/15 rounded-2xl w-full max-w-7xl h-[92vh] flex flex-col shadow-2xl overflow-hidden text-slate-100">
        
        {/* MODAL HEADER */}
        <header className="px-6 py-4 bg-[#12162A]/90 border-b border-white/10 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#D4AF37] to-[#8B5CF6] flex items-center justify-center shadow-lg">
              <Building2 className="w-5 h-5 text-slate-950 font-bold" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-lg font-extrabold text-white font-display tracking-tight">
                  NEXORA Agency & Enterprise Studio™
                </h2>
                <span className="px-2 py-0.5 rounded-full text-[10px] font-mono uppercase font-bold bg-[#D4AF37]/20 border border-[#D4AF37]/40 text-[#F3E5AB]">
                  Phase 8
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Multi-Tenant Workspaces, White-Label Portals, RBAC Governance, Client Reviews & Developer API
              </p>
            </div>
          </div>

          {/* Active Workspace Selector & Controls */}
          <div className="flex items-center gap-3">
            {workspaces.length > 0 && (
              <div className="flex items-center gap-2 bg-black/40 border border-white/10 rounded-xl px-3 py-1.5">
                <span className="text-[10px] uppercase font-mono text-slate-400">Workspace:</span>
                <select
                  value={currentWorkspace?.id || ''}
                  onChange={e => {
                    const ws = workspaces.find(w => w.id === e.target.value);
                    if (ws) setCurrentWorkspace(ws);
                  }}
                  className="bg-transparent text-xs font-bold text-white focus:outline-none cursor-pointer"
                >
                  {workspaces.map(w => (
                    <option key={w.id} value={w.id} className="bg-slate-900">
                      {w.name} ({w.tier.toUpperCase()})
                    </option>
                  ))}
                </select>
                {userRole && (
                  <span className="ml-2 px-2 py-0.5 rounded text-[10px] font-mono uppercase bg-[#8B5CF6]/20 border border-[#8B5CF6]/40 text-purple-200">
                    {userRole.replace('_', ' ')}
                  </span>
                )}
              </div>
            )}

            <button
              onClick={() => setIsNewWorkspaceOpen(true)}
              className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-slate-950 text-xs font-bold flex items-center gap-1 hover:brightness-110 shadow transition-all cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>New Workspace</span>
            </button>

            <button
              onClick={() => setIsPhase8ModalOpen(false)}
              className="p-2 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </header>

        {/* TAB NAVIGATION */}
        <nav className="px-6 py-2 bg-[#0E1222] border-b border-white/10 flex items-center gap-1 overflow-x-auto text-xs scrollbar-none">
          {[
            { id: 'workspaces', label: 'Workspaces', icon: Building2 },
            { id: 'clients', label: 'Clients CRM', icon: BriefcaseIcon },
            { id: 'team-rbac', label: 'Team & RBAC', icon: ShieldCheck },
            { id: 'projects-review', label: 'Projects & Review', icon: GitBranch },
            { id: 'whitelabel', label: 'White-Label Branding', icon: Palette },
            { id: 'analytics', label: 'Agency Analytics', icon: BarChart3 },
            { id: 'api-keys', label: 'Developer API', icon: Code },
            { id: 'security-plans', label: 'Security & Plans', icon: Lock }
          ].map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`px-3 py-2 rounded-lg font-semibold flex items-center gap-2 whitespace-nowrap transition-colors cursor-pointer ${
                  isActive
                    ? 'bg-[#D4AF37]/20 text-[#F3E5AB] border border-[#D4AF37]/40 shadow-sm'
                    : 'text-slate-400 hover:text-white hover:bg-white/5'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-[#D4AF37]' : 'text-slate-400'}`} />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </nav>

        {/* TAB CONTENT AREA */}
        <div className="flex-1 p-6 overflow-y-auto">

          {/* TAB 1: WORKSPACES */}
          {activeTab === 'workspaces' && (
            <div className="space-y-6 max-w-6xl mx-auto">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 rounded-xl border border-white/10 bg-white/5">
                <div>
                  <h3 className="text-base font-bold text-white">Multi-Tenant Agency Workspaces</h3>
                  <p className="text-xs text-slate-400 mt-1 max-w-2xl">
                    Each agency workspace operates with strict database and backend isolation. Clients, projects, media assets, team roles, and audit logs never leak across agency tenants or personal accounts.
                  </p>
                </div>
                <button
                  onClick={() => setIsNewWorkspaceOpen(true)}
                  className="px-4 py-2 rounded-lg bg-[#D4AF37] hover:bg-[#e3be42] text-slate-950 font-bold text-xs flex items-center gap-1.5 self-start"
                >
                  <Plus className="w-4 h-4" />
                  <span>Create Workspace</span>
                </button>
              </div>

              {/* Workspaces Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {workspaces.map(ws => {
                  const isCurrent = currentWorkspace?.id === ws.id;
                  const isOwner = ws.ownerUserId === currentUser?.id;
                  return (
                    <div
                      key={ws.id}
                      className={`p-5 rounded-xl border transition-all ${
                        isCurrent
                          ? 'border-[#D4AF37] bg-[#D4AF37]/10 shadow-lg'
                          : 'border-white/10 bg-black/40 hover:border-white/20'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2 mb-3">
                        <div>
                          <span className="px-2 py-0.5 rounded text-[10px] font-mono uppercase bg-[#8B5CF6]/20 border border-[#8B5CF6]/40 text-purple-200 font-bold">
                            {ws.tier.toUpperCase()} TIER
                          </span>
                          <h4 className="text-base font-bold text-white mt-1.5">{ws.name}</h4>
                          <span className="text-[10px] font-mono text-slate-400">/{ws.slug}</span>
                        </div>
                        {isCurrent && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                            Active
                          </span>
                        )}
                      </div>

                      <div className="space-y-1.5 text-xs text-slate-300 my-4 py-3 border-y border-white/10">
                        <div className="flex justify-between">
                          <span className="text-slate-400">White-Label Branding:</span>
                          <span className={ws.whiteLabel?.enabled ? 'text-emerald-400 font-semibold' : 'text-slate-400'}>
                            {ws.whiteLabel?.enabled ? 'Active' : 'Standard'}
                          </span>
                        </div>
                        <div className="flex justify-between">
                          <span className="text-slate-400">Created:</span>
                          <span className="font-mono text-slate-300">{new Date(ws.createdAt).toLocaleDateString()}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 pt-2">
                        {!isCurrent ? (
                          <button
                            onClick={() => setCurrentWorkspace(ws)}
                            className="flex-1 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white transition-colors"
                          >
                            Switch To
                          </button>
                        ) : (
                          <span className="flex-1 py-1.5 text-center text-xs text-[#F3E5AB] font-bold">
                            Currently Selected
                          </span>
                        )}
                        <button
                          onClick={() => handleExportWorkspace(ws.id)}
                          title="Export Workspace JSON Package (GDPR/Compliance)"
                          className="p-1.5 rounded-lg border border-white/10 hover:bg-white/10 text-slate-300"
                        >
                          <Download className="w-4 h-4" />
                        </button>
                        {isOwner && (
                          <button
                            onClick={() => handleDeleteWorkspace(ws.id)}
                            title="Delete Workspace (Owner Only)"
                            className="p-1.5 rounded-lg border border-rose-500/30 text-rose-400 hover:bg-rose-500/20"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              {workspaces.length === 0 && !isLoadingWorkspaces && (
                <div className="text-center py-12 border border-dashed border-white/15 rounded-xl">
                  <Building2 className="w-12 h-12 text-slate-500 mx-auto mb-3" />
                  <h4 className="text-sm font-bold text-white">No Agency Workspaces Created</h4>
                  <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                    Create your first multi-tenant workspace to invite designers, organize customer projects by client, and enable white-label client approval portals.
                  </p>
                  <button
                    onClick={() => setIsNewWorkspaceOpen(true)}
                    className="mt-4 px-4 py-2 rounded-lg bg-[#D4AF37] text-slate-950 font-bold text-xs"
                  >
                    Create First Workspace
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TAB 2: CLIENTS CRM */}
          {activeTab === 'clients' && currentWorkspace && (
            <div className="space-y-6 max-w-6xl mx-auto">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 rounded-xl border border-white/10 bg-white/5">
                <div>
                  <h3 className="text-base font-bold text-white">Clients CRM — {currentWorkspace.name}</h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Manage agency clients, assign website projects, and grant secure portal review access.
                  </p>
                </div>
                <button
                  onClick={() => setIsNewClientOpen(true)}
                  className="px-4 py-2 rounded-lg bg-[#D4AF37] hover:bg-[#e3be42] text-slate-950 font-bold text-xs flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>Add New Client</span>
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {clients.map(client => (
                  <div key={client.id} className="p-5 rounded-xl border border-white/10 bg-black/40 space-y-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <h4 className="text-sm font-bold text-white">{client.name}</h4>
                        <p className="text-xs text-[#D4AF37] font-semibold">{client.company}</p>
                      </div>
                      <span className={`px-2 py-0.5 rounded text-[10px] font-mono uppercase ${
                        client.status === 'active' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-slate-500/20 text-slate-400'
                      }`}>
                        {client.status}
                      </span>
                    </div>

                    <div className="space-y-1 text-xs text-slate-300">
                      <div><span className="text-slate-400">Email:</span> {client.email}</div>
                      {client.phone && <div><span className="text-slate-400">Phone:</span> {client.phone}</div>}
                      {client.notes && <div><span className="text-slate-400">Notes:</span> {client.notes}</div>}
                    </div>

                    <div className="p-2.5 rounded-lg bg-white/5 border border-white/10 flex items-center justify-between text-xs">
                      <span className="text-[10px] font-mono text-slate-400">Portal Code:</span>
                      <span className="font-mono font-bold text-[#F3E5AB]">{client.portalAccessCode}</span>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-white/10 text-xs">
                      <span className="text-slate-400">
                        {workspaceProjects.filter(p => p.clientId === client.id).length} Projects Assigned
                      </span>
                      <button
                        onClick={async () => {
                          if (window.confirm(`Delete client "${client.name}"? Projects will be unlinked.`)) {
                            await fetch(`/api/agency/workspaces/${currentWorkspace.id}/clients/${client.id}`, {
                              method: 'DELETE',
                              headers: getAgencyAuthHeaders()
                            });
                            loadWorkspaceResources(currentWorkspace.id);
                          }
                        }}
                        className="text-rose-400 hover:text-rose-300 font-semibold"
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>

              {clients.length === 0 && (
                <div className="text-center py-12 border border-dashed border-white/15 rounded-xl">
                  <BriefcaseIcon className="w-12 h-12 text-slate-500 mx-auto mb-3" />
                  <h4 className="text-sm font-bold text-white">No Clients Added Yet</h4>
                  <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                    Add your clients to group their websites and provide them with personalized preview links.
                  </p>
                  <button
                    onClick={() => setIsNewClientOpen(true)}
                    className="mt-4 px-4 py-2 rounded-lg bg-[#D4AF37] text-slate-950 font-bold text-xs"
                  >
                    Add Client
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: TEAM & RBAC */}
          {activeTab === 'team-rbac' && currentWorkspace && (
            <div className="space-y-6 max-w-6xl mx-auto">
              {/* Role Permissions Matrix Banner */}
              <div className="p-5 rounded-xl border border-white/10 bg-[#12162A]/50 space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="text-sm font-bold text-white flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#D4AF37]" />
                    <span>Role-Based Access Control (RBAC) Governance</span>
                  </h3>
                  <button
                    onClick={() => setIsInviteOpen(true)}
                    className="px-3.5 py-1.5 rounded-lg bg-[#D4AF37] text-slate-950 font-bold text-xs flex items-center gap-1"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Invite Team Member</span>
                  </button>
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2 pt-2 text-[11px]">
                  <div className="p-2.5 rounded bg-white/5 border border-white/10">
                    <span className="font-bold text-[#F3E5AB] block mb-1">Agency Owner</span>
                    <span className="text-slate-400">Full workspace control, billing, API keys & deletions</span>
                  </div>
                  <div className="p-2.5 rounded bg-white/5 border border-white/10">
                    <span className="font-bold text-purple-300 block mb-1">Administrator</span>
                    <span className="text-slate-400">Manage clients, team ops & projects</span>
                  </div>
                  <div className="p-2.5 rounded bg-white/5 border border-white/10">
                    <span className="font-bold text-sky-300 block mb-1">Designer</span>
                    <span className="text-slate-400">Create & edit website sections & layouts</span>
                  </div>
                  <div className="p-2.5 rounded bg-white/5 border border-white/10">
                    <span className="font-bold text-emerald-300 block mb-1">Content Editor</span>
                    <span className="text-slate-400">Edit text copy and update media assets</span>
                  </div>
                  <div className="p-2.5 rounded bg-white/5 border border-white/10">
                    <span className="font-bold text-amber-300 block mb-1">Client Reviewer</span>
                    <span className="text-slate-400">View portals, comment & authorize approval</span>
                  </div>
                  <div className="p-2.5 rounded bg-white/5 border border-white/10">
                    <span className="font-bold text-rose-300 block mb-1">Billing Manager</span>
                    <span className="text-slate-400">Manage permitted subscription billing operations</span>
                  </div>
                </div>
              </div>

              {/* Last Generated Invite Banner */}
              {lastGeneratedInvite && (
                <div className="p-4 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
                  <div>
                    <span className="font-bold text-[#F3E5AB]">New Invitation Created for {lastGeneratedInvite.email}</span>
                    <p className="text-[11px] text-slate-300 mt-0.5 font-mono">
                      Token: {lastGeneratedInvite.token}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(lastGeneratedInvite.url);
                        showToast('Invite URL copied to clipboard', 'info');
                      }}
                      className="px-3 py-1.5 rounded bg-black/60 border border-white/20 text-white font-semibold flex items-center gap-1 hover:bg-black/90"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy Link</span>
                    </button>
                    <button
                      onClick={() => handleSimulateAcceptInvite(lastGeneratedInvite.token)}
                      className="px-3 py-1.5 rounded bg-[#D4AF37] text-slate-950 font-bold hover:brightness-110"
                    >
                      Simulate Accept
                    </button>
                  </div>
                </div>
              )}

              {/* Team Members List */}
              <div className="border border-white/10 rounded-xl overflow-hidden bg-black/40">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#12162A] text-slate-400 uppercase font-mono text-[10px] border-b border-white/10">
                    <tr>
                      <th className="py-3 px-4">Member Name</th>
                      <th className="py-3 px-4">Email</th>
                      <th className="py-3 px-4">Role</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {teamMembers.map(member => (
                      <tr key={member.id} className="hover:bg-white/5 transition-colors">
                        <td className="py-3 px-4 font-bold text-white">{member.name}</td>
                        <td className="py-3 px-4 text-slate-300 font-mono">{member.email}</td>
                        <td className="py-3 px-4">
                          <select
                            value={member.role}
                            disabled={member.role === 'agency_owner'}
                            onChange={async e => {
                              const newRole = e.target.value as AgencyRole;
                              await fetch(`/api/agency/workspaces/${currentWorkspace.id}/members/${member.id}/role`, {
                                method: 'PUT',
                                headers: getAgencyAuthHeaders(true),
                                body: JSON.stringify({ role: newRole })
                              });
                              showToast(`Role updated to ${newRole}`, 'success');
                              loadWorkspaceResources(currentWorkspace.id);
                            }}
                            className="bg-black/60 border border-white/10 rounded px-2 py-1 text-xs text-slate-200 focus:outline-none"
                          >
                            <option value="agency_owner" disabled>Agency Owner</option>
                            <option value="administrator">Administrator</option>
                            <option value="designer">Designer</option>
                            <option value="content_editor">Content Editor</option>
                            <option value="client_reviewer">Client Reviewer</option>
                            <option value="billing_manager">Billing Manager</option>
                          </select>
                        </td>
                        <td className="py-3 px-4">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-mono uppercase ${
                            member.status === 'accepted'
                              ? 'bg-emerald-500/20 text-emerald-300'
                              : 'bg-amber-500/20 text-amber-300'
                          }`}>
                            {member.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          {member.role !== 'agency_owner' && (
                            <button
                              onClick={async () => {
                                if (window.confirm(`Remove ${member.name} from workspace?`)) {
                                  await fetch(`/api/agency/workspaces/${currentWorkspace.id}/members/${member.id}`, {
                                    method: 'DELETE',
                                    headers: getAgencyAuthHeaders()
                                  });
                                  showToast('Member removed', 'info');
                                  loadWorkspaceResources(currentWorkspace.id);
                                }
                              }}
                              className="text-rose-400 hover:text-rose-300 font-semibold"
                            >
                              Remove
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* TAB 4: PROJECTS & REVIEWS */}
          {activeTab === 'projects-review' && currentWorkspace && (
            <div className="space-y-6 max-w-6xl mx-auto">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 rounded-xl border border-white/10 bg-white/5">
                <div>
                  <h3 className="text-base font-bold text-white">Client Approval & Version History Workflow</h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Manage revision requests, client comments, version snapshots, and publishing authorizations before going live.
                  </p>
                </div>
                <button
                  onClick={() => setIsAssignProjectOpen(true)}
                  className="px-4 py-2 rounded-lg bg-[#D4AF37] hover:bg-[#e3be42] text-slate-950 font-bold text-xs flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>Assign Project to Client</span>
                </button>
              </div>

              {/* Projects Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {workspaceProjects.map(proj => {
                  const client = clients.find(c => c.id === proj.clientId);
                  const approvalStatus = proj.approvalStatus || 'draft';
                  return (
                    <div key={proj.id} className="p-5 rounded-xl border border-white/10 bg-black/40 flex flex-col justify-between space-y-4">
                      <div>
                        <div className="flex items-start justify-between gap-2 mb-2">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-mono uppercase font-bold ${
                            approvalStatus === 'published' ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40' :
                            approvalStatus === 'approved' ? 'bg-sky-500/20 text-sky-300 border border-sky-500/40' :
                            approvalStatus === 'in_review' ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40' :
                            approvalStatus === 'changes_requested' ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40' :
                            'bg-slate-500/20 text-slate-400 border border-slate-500/40'
                          }`}>
                            {approvalStatus.replace('_', ' ')}
                          </span>
                          <span className="text-[10px] font-mono text-slate-400">
                            {proj.pages?.length || 1} Pages
                          </span>
                        </div>
                        <h4 className="text-base font-bold text-white">{proj.name}</h4>
                        <p className="text-xs text-slate-400 mt-1 line-clamp-2">{proj.description}</p>
                        {client && (
                          <div className="mt-2 text-xs text-[#D4AF37] font-semibold flex items-center gap-1">
                            <BriefcaseIcon className="w-3 h-3" />
                            <span>Client: {client.company} ({client.name})</span>
                          </div>
                        )}
                      </div>

                      {/* Review & Workflow Controls */}
                      <div className="space-y-2 pt-3 border-t border-white/10">
                        <div className="flex flex-wrap items-center gap-1.5 text-xs">
                          {approvalStatus === 'draft' && (
                            <button
                              onClick={() => handleUpdateApprovalStatus(proj.id, 'in_review')}
                              className="px-2.5 py-1 rounded bg-purple-600/30 text-purple-200 border border-purple-500/40 hover:bg-purple-600/50"
                            >
                              Submit for Review
                            </button>
                          )}
                          {approvalStatus === 'in_review' && (
                            <>
                              <button
                                onClick={() => handleUpdateApprovalStatus(proj.id, 'changes_requested')}
                                className="px-2.5 py-1 rounded bg-rose-600/30 text-rose-200 border border-rose-500/40 hover:bg-rose-600/50"
                              >
                                Request Changes
                              </button>
                              <button
                                onClick={() => handleUpdateApprovalStatus(proj.id, 'approved')}
                                className="px-2.5 py-1 rounded bg-sky-600/30 text-sky-200 border border-sky-500/40 hover:bg-sky-600/50 font-bold"
                              >
                                Approve
                              </button>
                            </>
                          )}
                          {approvalStatus === 'approved' && (
                            <button
                              onClick={() => handleUpdateApprovalStatus(proj.id, 'published')}
                              className="px-3 py-1 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold shadow"
                            >
                              Authorize Publish
                            </button>
                          )}
                          {approvalStatus === 'changes_requested' && (
                            <button
                              onClick={() => handleUpdateApprovalStatus(proj.id, 'in_review')}
                              className="px-2.5 py-1 rounded bg-purple-600/30 text-purple-200 border border-purple-500/40 hover:bg-purple-600/50"
                            >
                              Resubmit for Review
                            </button>
                          )}
                        </div>

                        <div className="flex items-center gap-2 pt-1">
                          <button
                            onClick={() => openProjectReview(proj)}
                            className="flex-1 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-xs font-semibold text-white flex items-center justify-center gap-1"
                          >
                            <MessageSquare className="w-3.5 h-3.5 text-[#D4AF37]" />
                            <span>Reviews & Snapshots</span>
                          </button>
                          <button
                            onClick={() => {
                              openProject(proj, 'editor');
                              setIsPhase8ModalOpen(false);
                            }}
                            className="px-3 py-1.5 rounded-lg border border-white/10 hover:bg-white/10 text-xs text-slate-300"
                          >
                            Open Editor
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {workspaceProjects.length === 0 && (
                <div className="text-center py-12 border border-dashed border-white/15 rounded-xl">
                  <GitBranch className="w-12 h-12 text-slate-500 mx-auto mb-3" />
                  <h4 className="text-sm font-bold text-white">No Projects Assigned to this Workspace</h4>
                  <p className="text-xs text-slate-400 mt-1 max-w-md mx-auto">
                    Assign one of your existing websites to this workspace and associate it with an agency client.
                  </p>
                  <button
                    onClick={() => setIsAssignProjectOpen(true)}
                    className="mt-4 px-4 py-2 rounded-lg bg-[#D4AF37] text-slate-950 font-bold text-xs"
                  >
                    Assign Project
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TAB 5: WHITE-LABEL BRANDING */}
          {activeTab === 'whitelabel' && currentWorkspace && (
            <div className="max-w-3xl mx-auto space-y-6">
              <div className="p-5 rounded-xl border border-white/10 bg-white/5">
                <h3 className="text-base font-bold text-white">White-Label Branding Suite</h3>
                <p className="text-xs text-slate-400 mt-1">
                  Customize your agency client portal, dashboard headers, logo, and colors. In compliance with enterprise licensing, legal platform notices remain accessible.
                </p>
              </div>

              <form onSubmit={handleSaveWhiteLabel} className="space-y-4 bg-black/40 border border-white/10 rounded-xl p-6">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Agency Business Name</label>
                  <input
                    type="text"
                    value={whiteLabelForm.businessName}
                    onChange={e => setWhiteLabelForm({ ...whiteLabelForm, businessName: e.target.value })}
                    className="w-full bg-black/60 border border-white/15 rounded-lg px-3 py-2 text-xs text-white"
                    placeholder="Apex Creative Studio"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Workspace Logo URL</label>
                  <input
                    type="url"
                    value={whiteLabelForm.logoUrl}
                    onChange={e => setWhiteLabelForm({ ...whiteLabelForm, logoUrl: e.target.value })}
                    className="w-full bg-black/60 border border-white/15 rounded-lg px-3 py-2 text-xs text-white"
                    placeholder="https://example.com/agency-logo.png"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Primary Brand Color</label>
                    <input
                      type="color"
                      value={whiteLabelForm.primaryColor}
                      onChange={e => setWhiteLabelForm({ ...whiteLabelForm, primaryColor: e.target.value })}
                      className="w-full h-9 bg-black/60 border border-white/15 rounded-lg p-1 cursor-pointer"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Accent Brand Color</label>
                    <input
                      type="color"
                      value={whiteLabelForm.accentColor}
                      onChange={e => setWhiteLabelForm({ ...whiteLabelForm, accentColor: e.target.value })}
                      className="w-full h-9 bg-black/60 border border-white/15 rounded-lg p-1 cursor-pointer"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Client Portal Title</label>
                  <input
                    type="text"
                    value={whiteLabelForm.clientPortalTitle}
                    onChange={e => setWhiteLabelForm({ ...whiteLabelForm, clientPortalTitle: e.target.value })}
                    className="w-full bg-black/60 border border-white/15 rounded-lg px-3 py-2 text-xs text-white"
                    placeholder="Apex Creative Client Review Hub"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Client Portal Tagline</label>
                  <input
                    type="text"
                    value={whiteLabelForm.clientPortalTagline}
                    onChange={e => setWhiteLabelForm({ ...whiteLabelForm, clientPortalTagline: e.target.value })}
                    className="w-full bg-black/60 border border-white/15 rounded-lg px-3 py-2 text-xs text-white"
                    placeholder="Collaborate, review live previews, and approve milestones"
                  />
                </div>

                <div className="pt-2 border-t border-white/10 flex items-center justify-between">
                  <div>
                    <span className="text-xs font-bold text-white block">Client Portal White-Labeling</span>
                    <span className="text-[11px] text-slate-400">Hide SiteForge platform badge on client preview portals</span>
                  </div>
                  <input
                    type="checkbox"
                    checked={whiteLabelForm.hideSiteforgeBranding}
                    onChange={e => setWhiteLabelForm({ ...whiteLabelForm, hideSiteforgeBranding: e.target.checked })}
                    className="w-4 h-4 rounded text-[#D4AF37] focus:ring-0"
                  />
                </div>

                {/* Custom Domain Notice Card */}
                <div className="p-4 rounded-xl border border-white/15 bg-white/5 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-white">Custom Domain CNAME Configuration</span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono uppercase bg-amber-500/20 text-amber-300 border border-amber-500/30">
                      Pending DNS Configuration
                    </span>
                  </div>
                  <p className="text-slate-400 text-[11px]">
                    To point a custom agency domain (e.g., <code className="text-[#F3E5AB]">portal.youragency.com</code>), create a DNS CNAME record pointing to <code className="text-[#F3E5AB]">cname.nexorasiteforge.com</code>. Domains are activated once verified.
                  </p>
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 rounded-lg bg-[#D4AF37] hover:bg-[#e3be42] text-slate-950 font-bold text-xs shadow transition-all"
                >
                  Save White-Label Branding
                </button>
              </form>
            </div>
          )}

          {/* TAB 6: AGENCY ANALYTICS */}
          {activeTab === 'analytics' && currentWorkspace && analytics && (
            <div className="space-y-6 max-w-6xl mx-auto">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 rounded-xl border border-white/10 bg-white/5">
                <div>
                  <h3 className="text-base font-bold text-white">Real-Time Agency Performance Analytics</h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Live telemetry across clients, projects, team seats, and transparent estimated AI consumption costs.
                  </p>
                </div>
                <div className="px-3 py-1.5 rounded-lg bg-black/60 border border-white/10 text-xs font-mono text-[#F3E5AB]">
                  Workspace: {analytics.workspaceName}
                </div>
              </div>

              {/* Key Metrics Grid */}
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3">
                <div className="p-4 rounded-xl border border-white/10 bg-black/40">
                  <span className="text-[10px] font-mono uppercase text-slate-400 block mb-1">Clients</span>
                  <span className="text-2xl font-extrabold text-white">{analytics.clientCount}</span>
                </div>
                <div className="p-4 rounded-xl border border-white/10 bg-black/40">
                  <span className="text-[10px] font-mono uppercase text-slate-400 block mb-1">Projects</span>
                  <span className="text-2xl font-extrabold text-white">{analytics.projectCount}</span>
                </div>
                <div className="p-4 rounded-xl border border-white/10 bg-black/40">
                  <span className="text-[10px] font-mono uppercase text-slate-400 block mb-1">Published</span>
                  <span className="text-2xl font-extrabold text-emerald-400">{analytics.publishedCount}</span>
                </div>
                <div className="p-4 rounded-xl border border-white/10 bg-black/40">
                  <span className="text-[10px] font-mono uppercase text-slate-400 block mb-1">In Review</span>
                  <span className="text-2xl font-extrabold text-purple-400">{analytics.inReviewCount}</span>
                </div>
                <div className="p-4 rounded-xl border border-white/10 bg-black/40">
                  <span className="text-[10px] font-mono uppercase text-slate-400 block mb-1">Team Seats</span>
                  <span className="text-2xl font-extrabold text-[#F3E5AB]">
                    {analytics.teamMemberCount}/{analytics.planSeatsLimit}
                  </span>
                </div>
                <div className="p-4 rounded-xl border border-white/10 bg-black/40">
                  <span className="text-[10px] font-mono uppercase text-slate-400 block mb-1">Active API Keys</span>
                  <span className="text-2xl font-extrabold text-sky-400">{analytics.activeApiKeysCount}</span>
                </div>
              </div>

              {/* AI & Infrastructure Expense Tracker */}
              <div className="p-5 rounded-xl border border-white/10 bg-[#12162A]/40 space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-sm font-bold text-white flex items-center gap-2">
                    <Sparkles className="w-4 h-4 text-[#D4AF37]" />
                    <span>AI Model & Generation Consumption</span>
                  </h4>
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono uppercase bg-[#D4AF37]/20 text-[#F3E5AB]">
                    Actual Usage
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  <div className="p-4 rounded-lg bg-black/40 border border-white/10">
                    <span className="text-slate-400 block mb-1">AI Assistant & Text Generations</span>
                    <span className="text-xl font-bold text-white">{analytics.aiGenerationsUsed} executions</span>
                    <span className="text-[10px] text-slate-400 block mt-1">Gemini 2.5 Flash architecture</span>
                  </div>
                  <div className="p-4 rounded-lg bg-black/40 border border-white/10">
                    <span className="text-slate-400 block mb-1">Media Studio Images Generated</span>
                    <span className="text-xl font-bold text-white">{analytics.imagesGenerated} images</span>
                    <span className="text-[10px] text-slate-400 block mt-1">Photorealistic & illustration styles</span>
                  </div>
                  <div className="p-4 rounded-lg bg-black/40 border border-white/10">
                    <span className="text-slate-400 block mb-1">Estimated API Expenses</span>
                    <span className="text-xl font-extrabold text-emerald-400 font-mono">
                      ${analytics.estimatedApiCostUsd.toFixed(4)} USD
                    </span>
                    <span className="text-[10px] text-slate-400 block mt-1">
                      Clearly labeled estimate ($0.00015/1k tok, $0.03/img)
                    </span>
                  </div>
                </div>
              </div>

              {/* Recent Activity Audit Trail */}
              <div className="space-y-3">
                <h4 className="text-sm font-bold text-white">Recent Workspace Activity</h4>
                <div className="divide-y divide-white/5 border border-white/10 rounded-xl bg-black/40 overflow-hidden text-xs">
                  {analytics.recentActivity.map(act => (
                    <div key={act.id} className="p-3.5 flex items-center justify-between gap-4">
                      <div>
                        <span className="font-semibold text-white">{act.details}</span>
                        <div className="flex items-center gap-2 text-[10px] text-slate-400 mt-0.5">
                          <span>{act.userEmail}</span>
                          <span>·</span>
                          <span className="uppercase font-mono">{act.userRole}</span>
                          <span>·</span>
                          <span>IP: {act.ipAddress}</span>
                        </div>
                      </div>
                      <span className="font-mono text-[10px] text-slate-500 whitespace-nowrap">
                        {new Date(act.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                  ))}
                  {analytics.recentActivity.length === 0 && (
                    <div className="p-6 text-center text-slate-500 text-xs">No activity logged yet</div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 7: DEVELOPER API */}
          {activeTab === 'api-keys' && currentWorkspace && (
            <div className="space-y-6 max-w-6xl mx-auto">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-5 rounded-xl border border-white/10 bg-white/5">
                <div>
                  <h3 className="text-base font-bold text-white">Developer API Key Governance</h3>
                  <p className="text-xs text-slate-400 mt-1">
                    Manage scoped integration keys, set rate limits, and interact with the external Developer API v1.
                  </p>
                </div>
                <button
                  onClick={() => setIsNewApiKeyOpen(true)}
                  className="px-4 py-2 rounded-lg bg-[#D4AF37] hover:bg-[#e3be42] text-slate-950 font-bold text-xs flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  <span>Generate API Key</span>
                </button>
              </div>

              {/* Raw Key Display Modal/Notice */}
              {newApiKeyRaw && (
                <div className="p-5 rounded-xl border border-emerald-500/50 bg-emerald-500/10 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-emerald-300">Generated Developer API Key</span>
                    <button
                      onClick={() => setNewApiKeyRaw(null)}
                      className="text-slate-400 hover:text-white text-xs"
                    >
                      Dismiss
                    </button>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      readOnly
                      value={newApiKeyRaw}
                      className="flex-1 bg-black/80 border border-emerald-500/40 rounded-lg px-3 py-2 text-xs font-mono text-emerald-200"
                    />
                    <button
                      onClick={() => {
                        navigator.clipboard.writeText(newApiKeyRaw);
                        showToast('API Key copied to clipboard', 'info');
                      }}
                      className="px-3 py-2 rounded-lg bg-emerald-600 text-white font-bold text-xs flex items-center gap-1 hover:bg-emerald-500"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copy</span>
                    </button>
                  </div>
                  <p className="text-[11px] text-amber-300">
                    Warning: For security, raw keys are never displayed again. Store it securely.
                  </p>
                </div>
              )}

              {/* Active API Keys Table */}
              <div className="border border-white/10 rounded-xl overflow-hidden bg-black/40">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#12162A] text-slate-400 uppercase font-mono text-[10px] border-b border-white/10">
                    <tr>
                      <th className="py-3 px-4">Key Name</th>
                      <th className="py-3 px-4">Key Identifier</th>
                      <th className="py-3 px-4">Scopes</th>
                      <th className="py-3 px-4">Requests</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5">
                    {apiKeys.map(k => (
                      <tr key={k.id} className="hover:bg-white/5">
                        <td className="py-3 px-4 font-bold text-white">{k.name}</td>
                        <td className="py-3 px-4 font-mono text-slate-300">{k.maskedKey}</td>
                        <td className="py-3 px-4">
                          <div className="flex flex-wrap gap-1">
                            {k.scopes.map(sc => (
                              <span key={sc} className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-white/10 text-slate-300">
                                {sc}
                              </span>
                            ))}
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono text-slate-300">{k.requestCount} reqs</td>
                        <td className="py-3 px-4">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-mono uppercase ${
                            k.status === 'active' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'
                          }`}>
                            {k.status}
                          </span>
                        </td>
                        <td className="py-3 px-4 text-right">
                          {k.status === 'active' && (
                            <button
                              onClick={() => handleRevokeApiKey(k.id)}
                              className="text-rose-400 hover:text-rose-300 font-semibold"
                            >
                              Revoke
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                    {apiKeys.length === 0 && (
                      <tr>
                        <td colSpan={6} className="py-6 text-center text-slate-500">
                          No API keys generated yet. Click Generate API Key above.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>

              {/* Interactive API v1 Documentation */}
              <div className="p-5 rounded-xl border border-white/10 bg-[#12162A]/40 space-y-4">
                <h4 className="text-sm font-bold text-white flex items-center gap-2">
                  <Code className="w-4 h-4 text-[#D4AF37]" />
                  <span>Developer API v1 Documentation</span>
                </h4>
                <div className="space-y-3 text-xs">
                  <div className="p-3.5 rounded-lg bg-black/60 border border-white/10 font-mono">
                    <div className="text-emerald-400 font-bold mb-1">GET /api/v1/agency/projects</div>
                    <div className="text-slate-400 text-[11px] mb-2">Scope required: <code className="text-[#F3E5AB]">projects:read</code></div>
                    <pre className="text-slate-300 text-[11px] overflow-x-auto">
{`curl -X GET "https://.../api/v1/agency/projects" \\
  -H "Authorization: Bearer sf_live_..."`}
                    </pre>
                  </div>
                  <div className="p-3.5 rounded-lg bg-black/60 border border-white/10 font-mono">
                    <div className="text-emerald-400 font-bold mb-1">GET /api/v1/agency/analytics</div>
                    <div className="text-slate-400 text-[11px] mb-2">Scope required: <code className="text-[#F3E5AB]">analytics:read</code></div>
                    <pre className="text-slate-300 text-[11px] overflow-x-auto">
{`curl -X GET "https://.../api/v1/agency/analytics" \\
  -H "Authorization: Bearer sf_live_..."`}
                    </pre>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 8: SECURITY & PLANS */}
          {activeTab === 'security-plans' && (
            <div className="space-y-6 max-w-6xl mx-auto">
              {/* Enterprise Security Architecture */}
              <div className="p-5 rounded-xl border border-white/10 bg-[#12162A]/40 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-base font-bold text-white flex items-center gap-2">
                      <Lock className="w-4 h-4 text-[#D4AF37]" />
                      <span>Enterprise Security & Multi-Tenant Isolation Architecture</span>
                    </h3>
                    <p className="text-xs text-slate-400 mt-1">
                      NEXORA SiteForge™ enforces strict server-side cryptographic scoping, tenant isolation, and audit trails.
                    </p>
                  </div>
                  <span className="px-3 py-1 rounded-full text-xs font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                    Protected
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div className="p-3.5 rounded-lg bg-black/40 border border-white/10">
                    <span className="font-bold text-white block mb-1">Multi-Tenant Isolation</span>
                    <span className="text-slate-400 text-[11px]">Backend authorization checks verify workspace membership on every request.</span>
                  </div>
                  <div className="p-3.5 rounded-lg bg-black/40 border border-white/10">
                    <span className="font-bold text-white block mb-1">Secure Invitation Tokens</span>
                    <span className="text-slate-400 text-[11px]">24-byte cryptographically random hex tokens with single-use binding.</span>
                  </div>
                  <div className="p-3.5 rounded-lg bg-black/40 border border-white/10">
                    <span className="font-bold text-white block mb-1">Audit Logging Stream</span>
                    <span className="text-slate-400 text-[11px]">Every workspace action, role change, and deletion is recorded with IP and timestamp.</span>
                  </div>
                  <div className="p-3.5 rounded-lg bg-black/40 border border-white/10">
                    <span className="font-bold text-white block mb-1">Future SSO / SAML Hook</span>
                    <span className="text-slate-400 text-[11px]">Schema prepared for enterprise identity federation without claiming unverified certs.</span>
                  </div>
                </div>
              </div>

              {/* Preserved Subscription Plan Matrix with Phase 8 Entitlements */}
              <div className="p-5 rounded-xl border border-[#D4AF37]/30 bg-black/40 space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-white flex items-center gap-2">
                      <Sparkles className="w-4 h-4 text-[#D4AF37]" />
                      <span>Subscription Integration: Existing Plans & Phase 8 Entitlements</span>
                    </h3>
                    <p className="text-xs text-slate-400 mt-1">
                      All existing subscription plans and prices are preserved ($0, $19, $49, $129). Proposed Phase 8 agency entitlements require owner approval before enforcement.
                    </p>
                  </div>
                  <button
                    onClick={() => handleTogglePlanApproval(!isPlansApproved)}
                    className={`px-4 py-2 rounded-lg font-bold text-xs flex items-center gap-1.5 transition-all ${
                      isPlansApproved
                        ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                        : 'bg-[#D4AF37] hover:bg-[#e3be42] text-slate-950'
                    }`}
                  >
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{isPlansApproved ? 'Approved (Enforcing)' : 'Approve Entitlements'}</span>
                  </button>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs border border-white/10 rounded-lg overflow-hidden">
                    <thead className="bg-[#12162A] text-slate-400 uppercase font-mono text-[10px] border-b border-white/10">
                      <tr>
                        <th className="py-3 px-4">Plan Name</th>
                        <th className="py-3 px-4">Price (Unchanged)</th>
                        <th className="py-3 px-4">Workspaces Allowed</th>
                        <th className="py-3 px-4">Team Seats</th>
                        <th className="py-3 px-4">White-Label Branding</th>
                        <th className="py-3 px-4">Client Review Portal</th>
                        <th className="py-3 px-4">Developer API Keys</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5">
                      {planProposals.map(p => (
                        <tr key={p.tier} className="hover:bg-white/5">
                          <td className="py-3 px-4 font-bold text-white">{p.planName}</td>
                          <td className="py-3 px-4 font-mono text-[#F3E5AB]">
                            ${p.priceMonthly}/mo <span className="text-slate-500">(${p.priceAnnual}/mo annual)</span>
                          </td>
                          <td className="py-3 px-4">{p.agencyWorkspacesAllowed === 999 ? 'Unlimited' : p.agencyWorkspacesAllowed}</td>
                          <td className="py-3 px-4">{p.teamSeatsAllowed} seats</td>
                          <td className="py-3 px-4">
                            <span className={p.whiteLabelBranding ? 'text-emerald-400 font-semibold' : 'text-slate-500'}>
                              {p.whiteLabelBranding ? 'Full Suite' : 'Not Included'}
                            </span>
                          </td>
                          <td className="py-3 px-4">
                            <span className={p.clientReviewPortal ? 'text-emerald-400 font-semibold' : 'text-slate-500'}>
                              {p.clientReviewPortal ? 'Supported' : 'Not Included'}
                            </span>
                          </td>
                          <td className="py-3 px-4 font-mono">
                            {p.developerApiKeysAllowed === 999 ? 'Unlimited' : p.developerApiKeysAllowed}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

        </div>

        {/* REVIEW DRAWER / MODAL FOR SELECTED PROJECT */}
        {selectedProjectForReview && (
          <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex justify-end">
            <div className="w-full max-w-xl bg-[#0F1326] border-l border-white/15 h-full flex flex-col shadow-2xl p-6 overflow-y-auto space-y-6">
              <div className="flex items-center justify-between pb-4 border-b border-white/10">
                <div>
                  <span className="text-[10px] font-mono uppercase text-[#D4AF37] font-bold">Project Governance</span>
                  <h3 className="text-base font-bold text-white mt-0.5">{selectedProjectForReview.name}</h3>
                </div>
                <button
                  onClick={() => setSelectedProjectForReview(null)}
                  className="p-1.5 rounded-lg text-slate-400 hover:text-white"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Approval status actions */}
              <div className="p-4 rounded-xl border border-white/10 bg-black/40 space-y-2">
                <span className="text-xs font-bold text-white block">Approval Status</span>
                <div className="flex flex-wrap gap-2 text-xs">
                  {(['draft', 'in_review', 'changes_requested', 'approved', 'published'] as const).map(st => (
                    <button
                      key={st}
                      onClick={() => handleUpdateApprovalStatus(selectedProjectForReview.id, st)}
                      className={`px-3 py-1.5 rounded-lg font-bold transition-colors ${
                        (selectedProjectForReview.approvalStatus || 'draft') === st
                          ? 'bg-[#D4AF37] text-slate-950'
                          : 'bg-white/10 text-slate-300 hover:bg-white/20'
                      }`}
                    >
                      {st.toUpperCase().replace('_', ' ')}
                    </button>
                  ))}
                </div>
              </div>

              {/* Version Snapshots & Rollback */}
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                    <GitBranch className="w-4 h-4 text-[#D4AF37]" />
                    <span>Version Snapshots ({projectSnapshots.length})</span>
                  </h4>
                </div>

                <form onSubmit={handleCreateSnapshot} className="flex gap-2">
                  <input
                    type="text"
                    value={newSnapshotName}
                    onChange={e => setNewSnapshotName(e.target.value)}
                    placeholder="Snapshot name (e.g. v2.1 Pre-Client Review)"
                    className="flex-1 bg-black/60 border border-white/15 rounded-lg px-3 py-1.5 text-xs text-white"
                  />
                  <button type="submit" className="px-3 py-1.5 rounded-lg bg-[#D4AF37] text-slate-950 font-bold text-xs">
                    Save Snapshot
                  </button>
                </form>

                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {projectSnapshots.map(snap => (
                    <div key={snap.id} className="p-2.5 rounded-lg bg-black/40 border border-white/10 flex items-center justify-between text-xs">
                      <div>
                        <span className="font-bold text-white block">{snap.name}</span>
                        <span className="text-[10px] text-slate-400 font-mono">
                          {new Date(snap.snapshotDate).toLocaleString()} · by {snap.createdBy}
                        </span>
                      </div>
                      <button
                        onClick={() => handleRollbackSnapshot(snap.id)}
                        className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 text-slate-200 font-semibold text-[11px]"
                      >
                        Rollback
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Review Comments */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold text-white flex items-center gap-1.5">
                  <MessageSquare className="w-4 h-4 text-[#D4AF37]" />
                  <span>Review Comments ({reviewComments.length})</span>
                </h4>

                <form onSubmit={handleAddComment} className="flex gap-2">
                  <input
                    type="text"
                    value={newCommentText}
                    onChange={e => setNewCommentText(e.target.value)}
                    placeholder="Add client feedback or reviewer note..."
                    className="flex-1 bg-black/60 border border-white/15 rounded-lg px-3 py-1.5 text-xs text-white"
                  />
                  <button type="submit" className="px-3 py-1.5 rounded-lg bg-[#D4AF37] text-slate-950 font-bold text-xs">
                    Post
                  </button>
                </form>

                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {reviewComments.map(c => (
                    <div key={c.id} className="p-3 rounded-lg bg-black/40 border border-white/10 text-xs space-y-1">
                      <div className="flex items-center justify-between text-[10px] text-slate-400">
                        <span className="font-bold text-white">{c.authorName} ({c.authorRole})</span>
                        <span className="font-mono">{new Date(c.createdAt).toLocaleTimeString()}</span>
                      </div>
                      <p className="text-slate-200">{c.comment}</p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Revision Requests */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold text-white">Revision Requests ({revisionRequests.length})</h4>
                <form onSubmit={handleCreateRevision} className="space-y-2">
                  <input
                    type="text"
                    value={newRevisionForm.title}
                    onChange={e => setNewRevisionForm({ ...newRevisionForm, title: e.target.value })}
                    placeholder="Revision Title (e.g. Update Hero Copy & Gold Accents)"
                    className="w-full bg-black/60 border border-white/15 rounded-lg px-3 py-1.5 text-xs text-white"
                  />
                  <textarea
                    value={newRevisionForm.description}
                    onChange={e => setNewRevisionForm({ ...newRevisionForm, description: e.target.value })}
                    placeholder="Specific changes requested by client..."
                    rows={2}
                    className="w-full bg-black/60 border border-white/15 rounded-lg px-3 py-1.5 text-xs text-white"
                  />
                  <button type="submit" className="w-full py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-bold text-xs">
                    Log Revision Request & Mark Changes Requested
                  </button>
                </form>

                <div className="space-y-2 max-h-48 overflow-y-auto">
                  {revisionRequests.map(r => (
                    <div key={r.id} className="p-3 rounded-lg bg-black/40 border border-white/10 text-xs space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-white">{r.title}</span>
                        <span className="px-2 py-0.5 rounded text-[10px] font-mono uppercase bg-rose-500/20 text-rose-300">
                          {r.status}
                        </span>
                      </div>
                      <p className="text-slate-300">{r.description}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* DIALOG: NEW WORKSPACE */}
        {isNewWorkspaceOpen && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-[#12162A] border border-white/15 rounded-2xl p-6 w-full max-w-md shadow-2xl space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white">Create Agency Workspace</h3>
                <button onClick={() => setIsNewWorkspaceOpen(false)} className="text-slate-400 hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreateWorkspace} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Workspace Name</label>
                  <input
                    type="text"
                    required
                    value={newWorkspaceName}
                    onChange={e => setNewWorkspaceName(e.target.value)}
                    placeholder="e.g. Apex Creative Studio"
                    className="w-full bg-black/60 border border-white/15 rounded-lg px-3 py-2 text-xs text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Tier</label>
                  <select
                    value={newWorkspaceTier}
                    onChange={e => setNewWorkspaceTier(e.target.value as any)}
                    className="w-full bg-black/60 border border-white/15 rounded-lg px-3 py-2 text-xs text-white"
                  >
                    <option value="growth">Growth (Up to 5 team seats)</option>
                    <option value="agency_studio">Agency Studio (Up to 25 team seats, full white-label)</option>
                    <option value="enterprise">Enterprise Custom</option>
                  </select>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsNewWorkspaceOpen(false)}
                    className="px-4 py-2 rounded-lg bg-white/10 text-white font-semibold text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-[#D4AF37] hover:bg-[#e3be42] text-slate-950 font-bold text-xs"
                  >
                    Create Workspace
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* DIALOG: NEW CLIENT */}
        {isNewClientOpen && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-[#12162A] border border-white/15 rounded-2xl p-6 w-full max-w-md shadow-2xl space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white">Add New Client</h3>
                <button onClick={() => setIsNewClientOpen(false)} className="text-slate-400 hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreateClient} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Contact Name</label>
                  <input
                    type="text"
                    required
                    value={clientForm.name}
                    onChange={e => setClientForm({ ...clientForm, name: e.target.value })}
                    placeholder="e.g. Julian Hayes"
                    className="w-full bg-black/60 border border-white/15 rounded-lg px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Company / Brand</label>
                  <input
                    type="text"
                    required
                    value={clientForm.company}
                    onChange={e => setClientForm({ ...clientForm, company: e.target.value })}
                    placeholder="e.g. Maison Lumière Candle Co."
                    className="w-full bg-black/60 border border-white/15 rounded-lg px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Email</label>
                  <input
                    type="email"
                    required
                    value={clientForm.email}
                    onChange={e => setClientForm({ ...clientForm, email: e.target.value })}
                    placeholder="julian@maisonlumiere.com"
                    className="w-full bg-black/60 border border-white/15 rounded-lg px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Phone (Optional)</label>
                  <input
                    type="tel"
                    value={clientForm.phone}
                    onChange={e => setClientForm({ ...clientForm, phone: e.target.value })}
                    placeholder="+1 (555) 019-2834"
                    className="w-full bg-black/60 border border-white/15 rounded-lg px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Notes</label>
                  <textarea
                    rows={2}
                    value={clientForm.notes}
                    onChange={e => setClientForm({ ...clientForm, notes: e.target.value })}
                    placeholder="Brief notes or client requirements..."
                    className="w-full bg-black/60 border border-white/15 rounded-lg px-3 py-2 text-xs text-white"
                  />
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsNewClientOpen(false)}
                    className="px-4 py-2 rounded-lg bg-white/10 text-white font-semibold text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-[#D4AF37] hover:bg-[#e3be42] text-slate-950 font-bold text-xs"
                  >
                    Save Client
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* DIALOG: INVITE MEMBER */}
        {isInviteOpen && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-[#12162A] border border-white/15 rounded-2xl p-6 w-full max-w-md shadow-2xl space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white">Invite Team Member</h3>
                <button onClick={() => setIsInviteOpen(false)} className="text-slate-400 hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleInviteMember} className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Email Address</label>
                  <input
                    type="email"
                    required
                    value={inviteForm.email}
                    onChange={e => setInviteForm({ ...inviteForm, email: e.target.value })}
                    placeholder="designer@agency.com"
                    className="w-full bg-black/60 border border-white/15 rounded-lg px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Full Name</label>
                  <input
                    type="text"
                    value={inviteForm.name}
                    onChange={e => setInviteForm({ ...inviteForm, name: e.target.value })}
                    placeholder="e.g. Sarah Jenkins"
                    className="w-full bg-black/60 border border-white/15 rounded-lg px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Role Assignment</label>
                  <select
                    value={inviteForm.role}
                    onChange={e => setInviteForm({ ...inviteForm, role: e.target.value as AgencyRole })}
                    className="w-full bg-black/60 border border-white/15 rounded-lg px-3 py-2 text-xs text-white"
                  >
                    <option value="administrator">Administrator</option>
                    <option value="designer">Designer</option>
                    <option value="content_editor">Content Editor</option>
                    <option value="client_reviewer">Client Reviewer</option>
                    <option value="billing_manager">Billing Manager</option>
                  </select>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsInviteOpen(false)}
                    className="px-4 py-2 rounded-lg bg-white/10 text-white font-semibold text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-[#D4AF37] hover:bg-[#e3be42] text-slate-950 font-bold text-xs"
                  >
                    Send Invitation
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* DIALOG: ASSIGN PROJECT */}
        {isAssignProjectOpen && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-[#12162A] border border-white/15 rounded-2xl p-6 w-full max-w-md shadow-2xl space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white">Assign Website to Workspace</h3>
                <button onClick={() => setIsAssignProjectOpen(false)} className="text-slate-400 hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleAssignProject} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Select Project</label>
                  <select
                    required
                    value={selectedProjectToAssign}
                    onChange={e => setSelectedProjectToAssign(e.target.value)}
                    className="w-full bg-black/60 border border-white/15 rounded-lg px-3 py-2 text-xs text-white"
                  >
                    <option value="">-- Choose Website Project --</option>
                    {projects.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.pages.length} pages)
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Assign to Client (Optional)</label>
                  <select
                    value={selectedClientForAssign}
                    onChange={e => setSelectedClientForAssign(e.target.value)}
                    className="w-full bg-black/60 border border-white/15 rounded-lg px-3 py-2 text-xs text-white"
                  >
                    <option value="">-- None / Internal Agency Project --</option>
                    {clients.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.company} ({c.name})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsAssignProjectOpen(false)}
                    className="px-4 py-2 rounded-lg bg-white/10 text-white font-semibold text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-[#D4AF37] hover:bg-[#e3be42] text-slate-950 font-bold text-xs"
                  >
                    Confirm Assignment
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* DIALOG: NEW API KEY */}
        {isNewApiKeyOpen && (
          <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-[#12162A] border border-white/15 rounded-2xl p-6 w-full max-w-md shadow-2xl space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white">Generate Developer API Key</h3>
                <button onClick={() => setIsNewApiKeyOpen(false)} className="text-slate-400 hover:text-white">
                  <X className="w-5 h-5" />
                </button>
              </div>

              <form onSubmit={handleCreateApiKey} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">Key Description / Integration Name</label>
                  <input
                    type="text"
                    required
                    value={apiKeyForm.name}
                    onChange={e => setApiKeyForm({ ...apiKeyForm, name: e.target.value })}
                    placeholder="e.g. CI/CD Pipeline or Mobile App"
                    className="w-full bg-black/60 border border-white/15 rounded-lg px-3 py-2 text-xs text-white"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-2">Scoped Permissions</label>
                  <div className="space-y-1.5 text-xs">
                    {['projects:read', 'projects:write', 'analytics:read', 'clients:read', 'media:read'].map(sc => (
                      <label key={sc} className="flex items-center gap-2 text-slate-300">
                        <input
                          type="checkbox"
                          checked={apiKeyForm.scopes.includes(sc)}
                          onChange={e => {
                            if (e.target.checked) {
                              setApiKeyForm({ ...apiKeyForm, scopes: [...apiKeyForm.scopes, sc] });
                            } else {
                              setApiKeyForm({ ...apiKeyForm, scopes: apiKeyForm.scopes.filter(s => s !== sc) });
                            }
                          }}
                          className="rounded text-[#D4AF37]"
                        />
                        <code className="text-[#F3E5AB]">{sc}</code>
                      </label>
                    ))}
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsNewApiKeyOpen(false)}
                    className="px-4 py-2 rounded-lg bg-white/10 text-white font-semibold text-xs"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-lg bg-[#D4AF37] hover:bg-[#e3be42] text-slate-950 font-bold text-xs"
                  >
                    Generate Key
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

      </div>
    </div>
  );
};

// Simple briefcase icon helper
function BriefcaseIcon(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      {...props}
      xmlns="http://www.w3.org/2000/svg"
      width="24"
      height="24"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect width="20" height="14" x="2" y="7" rx="2" />
      <path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
    </svg>
  );
}
