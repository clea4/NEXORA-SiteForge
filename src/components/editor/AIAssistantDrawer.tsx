/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useApp } from '../../context/AppContext.tsx';
import { AssistantProposal, Project } from '../../types/schema.ts';
import {
  Sparkles,
  X,
  Send,
  CheckCircle2,
  Undo2,
  RotateCcw,
  Loader2,
  Layers,
  Palette,
  FileText,
  Smartphone,
  ShieldCheck,
  ArrowRight
} from 'lucide-react';

interface AIAssistantDrawerProps {
  isOpen: boolean;
  onClose: () => void;
}

const EXAMPLE_INSTRUCTIONS = [
  "Change my website's background to lavender.",
  'Add a testimonials section.',
  'Make my homepage look more luxurious.',
  'Rewrite my About page.',
  'Add a contact section.',
  'Improve the mobile layout.'
];

export const AIAssistantDrawer: React.FC<AIAssistantDrawerProps> = ({ isOpen, onClose }) => {
  const {
    currentProject,
    currentUser,
    updateCurrentProject,
    canUndo,
    undo,
    showToast
  } = useApp();

  const [instruction, setInstruction] = useState('');
  const [isProposing, setIsProposing] = useState(false);
  const [isApplying, setIsApplying] = useState(false);
  const [activeProposal, setActiveProposal] = useState<AssistantProposal | null>(null);
  const [prePreviewSnapshot, setPrePreviewSnapshot] = useState<Project | null>(null);
  const [recentHistory, setRecentHistory] = useState<Array<{ id: string; instruction: string; summary: string; timestamp: string }>>([]);

  if (!isOpen || !currentProject) return null;

  const getHeaders = () => {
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
  };

  const handleProposeChanges = async (customPrompt?: string) => {
    const promptToRun = (customPrompt ?? instruction).trim();
    if (!promptToRun) {
      showToast('Please enter an instruction for the AI Website Assistant.', 'error');
      return;
    }

    // If we already have an unapplied preview active, use the original pre-preview snapshot as base
    const baseProject = prePreviewSnapshot || currentProject;
    setIsProposing(true);

    try {
      const res = await fetch(`/api/projects/${currentProject.id}/assistant/propose`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          instruction: promptToRun,
          currentProjectSnapshot: baseProject
        })
      });

      const data = await res.json();
      if (!res.ok || !data.proposal) {
        showToast(data.error || 'Could not generate assistant proposal.', 'error');
        setIsProposing(false);
        return;
      }

      // Save snapshot before applying live preview so Cancel restores cleanly
      if (!prePreviewSnapshot) {
        setPrePreviewSnapshot(JSON.parse(JSON.stringify(currentProject)));
      }

      setActiveProposal(data.proposal);
      // Show live preview on the editor canvas without recording undo history until approved
      updateCurrentProject(() => data.proposal.previewProject, false);
      showToast('Previewing proposed changes on canvas. Review and click Apply to save.', 'info');
    } catch (err) {
      console.error('Assistant propose error:', err);
      showToast('Network error while contacting AI Website Assistant.', 'error');
    } finally {
      setIsProposing(false);
    }
  };

  const handleApplyProposal = async () => {
    if (!activeProposal || !currentProject) return;
    setIsApplying(true);

    try {
      // Restore base snapshot briefly and apply with recordHistory=true so Undo works seamlessly
      if (prePreviewSnapshot) {
        updateCurrentProject(() => prePreviewSnapshot, false);
      }
      updateCurrentProject(() => activeProposal.previewProject, true);

      const res = await fetch(`/api/projects/${currentProject.id}/assistant/apply`, {
        method: 'POST',
        headers: getHeaders(),
        body: JSON.stringify({
          previewProject: activeProposal.previewProject,
          instruction: activeProposal.instruction,
          proposalId: activeProposal.id
        })
      });

      if (res.ok) {
        setRecentHistory(prev => [
          {
            id: activeProposal.id,
            instruction: activeProposal.instruction,
            summary: activeProposal.summary,
            timestamp: new Date().toLocaleTimeString()
          },
          ...prev.slice(0, 9)
        ]);
        showToast('Approved changes applied and saved to your project!', 'success');
        setActiveProposal(null);
        setPrePreviewSnapshot(null);
        setInstruction('');
      } else {
        const errData = await res.json();
        showToast(errData.error || 'Applied locally; backend save returned a warning.', 'info');
        setActiveProposal(null);
        setPrePreviewSnapshot(null);
      }
    } catch (err) {
      console.error('Apply assistant error:', err);
      showToast('Changes applied to editor canvas.', 'info');
      setActiveProposal(null);
      setPrePreviewSnapshot(null);
    } finally {
      setIsApplying(false);
    }
  };

  const handleCancelProposal = () => {
    if (prePreviewSnapshot) {
      updateCurrentProject(() => prePreviewSnapshot, false);
    }
    setActiveProposal(null);
    setPrePreviewSnapshot(null);
    showToast('Cancelled proposed changes and restored previous canvas state.', 'info');
  };

  const handleUndoLastApplied = () => {
    if (activeProposal && prePreviewSnapshot) {
      handleCancelProposal();
      return;
    }
    if (canUndo) {
      undo();
      showToast('Reverted previous change.', 'info');
    }
  };

  return (
    <div className="w-80 sm:w-96 bg-[#0B0F20] border-l border-[#D4AF37]/30 flex flex-col h-full z-30 shadow-2xl select-none">
      {/* Header */}
      <div className="p-4 border-b border-white/10 flex items-center justify-between bg-gradient-to-r from-[#131933] to-[#0B0F20]">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-[#D4AF37]/15 border border-[#D4AF37]/40 flex items-center justify-center text-[#D4AF37]">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <h3 className="text-xs font-extrabold uppercase tracking-wider text-white flex items-center gap-1.5">
              AI Website Assistant
              <span className="px-1.5 py-0.5 text-[9px] font-mono bg-[#D4AF37]/20 text-[#F3E5AB] rounded">
                PHASE 6
              </span>
            </h3>
            <p className="text-[11px] text-slate-400">Proposes structured edits with live preview</p>
          </div>
        </div>
        <button
          onClick={() => {
            if (activeProposal && prePreviewSnapshot) {
              updateCurrentProject(() => prePreviewSnapshot, false);
              setActiveProposal(null);
              setPrePreviewSnapshot(null);
            }
            onClose();
          }}
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          title="Close AI Assistant"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Main Body */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {/* Security & Sandbox Notice */}
        <div className="p-3 rounded-xl bg-emerald-500/5 border border-emerald-500/20 flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
          <div className="text-[11px] text-slate-300 leading-relaxed">
            <strong className="text-emerald-300">Safe Schema Execution:</strong> Changes are previewed on your canvas first and only saved when you click <strong>Apply</strong>. Arbitrary code execution is strictly blocked.
          </div>
        </div>

        {/* Prompt Input */}
        <div className="space-y-2">
          <label className="block text-[11px] font-bold uppercase tracking-wider text-slate-300">
            Describe How to Update "{currentProject.name}"
          </label>
          <div className="relative">
            <textarea
              rows={3}
              value={instruction}
              onChange={e => setInstruction(e.target.value)}
              placeholder="e.g., Change my website's background to lavender, add a testimonials section, or make my homepage look more luxurious..."
              className="w-full rounded-xl bg-black/50 border border-white/15 focus:border-[#D4AF37] px-3.5 py-2.5 text-xs text-white placeholder-slate-500 focus:outline-none resize-none"
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <button
              onClick={handleUndoLastApplied}
              disabled={!canUndo && !activeProposal}
              className="px-3 py-2 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-slate-200 disabled:opacity-35 disabled:cursor-not-allowed text-xs font-semibold flex items-center gap-1.5 transition-colors"
              title="Undo last applied change"
            >
              <Undo2 className="w-3.5 h-3.5" />
              <span>Undo</span>
            </button>
            <button
              onClick={() => handleProposeChanges()}
              disabled={isProposing || !instruction.trim()}
              className="flex-1 py-2 px-4 rounded-lg bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-slate-950 font-extrabold text-xs flex items-center justify-center gap-1.5 shadow hover:brightness-110 disabled:opacity-40 transition-all"
            >
              {isProposing ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  <span>Analyzing & Previewing...</span>
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5" />
                  <span>Preview Proposed Changes</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Active Proposal Review Card (Apply / Undo / Cancel) */}
        {activeProposal && (
          <div className="p-4 rounded-xl bg-[#141A33] border-2 border-[#D4AF37] space-y-3.5 shadow-xl animate-fade-in">
            <div className="flex items-center justify-between gap-2">
              <span className="px-2 py-0.5 rounded bg-[#D4AF37]/20 text-[#F3E5AB] text-[10px] font-bold uppercase tracking-wider flex items-center gap-1">
                <Sparkles className="w-3 h-3" /> Live Canvas Preview Active
              </span>
              <span className="text-[10px] font-mono text-slate-400">
                Engine: {activeProposal.modeUsed === 'ai' ? 'Gemini 3.8 Flash' : 'Structured Rules'}
              </span>
            </div>

            <div>
              <h4 className="text-xs font-bold text-white">{activeProposal.summary}</h4>
              <p className="text-[11px] text-slate-300 mt-0.5">“{activeProposal.instruction}”</p>
            </div>

            {/* Structured Operations Diff */}
            <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
              {activeProposal.operations.map((op, i) => (
                <div
                  key={i}
                  className="p-2.5 rounded-lg bg-black/40 border border-white/10 text-[11px] space-y-1"
                >
                  <div className="flex items-center gap-1.5 font-semibold text-[#F3E5AB]">
                    {op.opType === 'update_theme' && <Palette className="w-3.5 h-3.5 text-[#D4AF37]" />}
                    {op.opType === 'add_section' && <Layers className="w-3.5 h-3.5 text-emerald-400" />}
                    {op.opType === 'rewrite_page' && <FileText className="w-3.5 h-3.5 text-purple-400" />}
                    {op.opType === 'optimize_mobile' && <Smartphone className="w-3.5 h-3.5 text-sky-400" />}
                    <span>{op.description}</span>
                  </div>
                  {op.beforeSummary && (
                    <div className="text-slate-400 flex items-center gap-1 text-[10px]">
                      <span className="line-through opacity-75">{op.beforeSummary}</span>
                    </div>
                  )}
                  <div className="text-emerald-300 flex items-center gap-1 text-[10px]">
                    <ArrowRight className="w-3 h-3 shrink-0" />
                    <span>{op.afterSummary}</span>
                  </div>
                </div>
              ))}
            </div>

            {/* Action Buttons: Apply, Undo, Cancel */}
            <div className="pt-2 border-t border-white/10 flex items-center gap-2">
              <button
                onClick={handleApplyProposal}
                disabled={isApplying}
                className="flex-1 py-2 px-3 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs flex items-center justify-center gap-1.5 shadow transition-colors"
              >
                {isApplying ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                )}
                <span>Apply & Save</span>
              </button>
              <button
                onClick={handleUndoLastApplied}
                className="px-2.5 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-white text-xs font-semibold flex items-center gap-1 transition-colors"
                title="Undo / Revert Preview"
              >
                <Undo2 className="w-3.5 h-3.5" />
                <span>Undo</span>
              </button>
              <button
                onClick={handleCancelProposal}
                className="px-2.5 py-2 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/30 text-rose-300 text-xs font-semibold flex items-center gap-1 transition-colors"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span>Cancel</span>
              </button>
            </div>
          </div>
        )}

        {/* Quick Instruction Chips */}
        <div className="space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
            Try Instant Assistant Commands
          </div>
          <div className="grid grid-cols-1 gap-1.5">
            {EXAMPLE_INSTRUCTIONS.map((cmd, idx) => (
              <button
                key={idx}
                onClick={() => {
                  setInstruction(cmd);
                  handleProposeChanges(cmd);
                }}
                disabled={isProposing}
                className="text-left px-3 py-2 rounded-lg bg-white/[0.03] hover:bg-white/[0.08] border border-white/10 hover:border-[#D4AF37]/40 text-xs text-slate-200 flex items-center justify-between group transition-all"
              >
                <span>“{cmd}”</span>
                <ArrowRight className="w-3.5 h-3.5 text-slate-500 group-hover:text-[#D4AF37] group-hover:translate-x-0.5 transition-all shrink-0" />
              </button>
            ))}
          </div>
        </div>

        {/* Applied Session History */}
        {recentHistory.length > 0 && (
          <div className="space-y-2 pt-2 border-t border-white/10">
            <div className="text-[11px] font-bold uppercase tracking-wider text-slate-400">
              Applied Changes This Session
            </div>
            <div className="space-y-1.5">
              {recentHistory.map(item => (
                <div
                  key={item.id}
                  className="p-2.5 rounded-lg bg-white/[0.02] border border-white/5 text-[11px]"
                >
                  <div className="flex items-center justify-between text-emerald-400 font-semibold">
                    <span>✓ {item.summary}</span>
                    <span className="text-[10px] text-slate-500 font-mono">{item.timestamp}</span>
                  </div>
                  <div className="text-slate-400 mt-0.5 truncate">“{item.instruction}”</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
