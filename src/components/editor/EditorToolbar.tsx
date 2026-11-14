/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useApp } from '../../context/AppContext.tsx';
import {
  ArrowLeft,
  Monitor,
  Tablet,
  Smartphone,
  Undo2,
  Redo2,
  Eye,
  Download,
  Save,
  CheckCircle2,
  Loader2,
  Globe,
  Sparkles,
  Image as ImageIcon,
  AlertCircle,
  RefreshCw,
  ShoppingBag,
  Building2,
  Bot
} from 'lucide-react';
import { Logo } from '../brand/Logo.tsx';

export const EditorToolbar: React.FC = () => {
  const {
    currentUser,
    openAuthModal,
    currentProject,
    setCurrentView,
    viewportMode,
    setViewportMode,
    canUndo,
    canRedo,
    undo,
    redo,
    saveCurrentProject,
    isSaving,
    autosaveStatus,
    lastSaved,
    updateCurrentProject,
    setIsExportModalOpen,
    setIsPublishModalOpen,
    openMediaStudio,
    isAssistantDrawerOpen,
    setIsAssistantDrawerOpen,
    openPhase6Modal,
    openPhase7Modal,
    openPhase8Modal,
    openPhase9Modal
  } = useApp();

  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [titleInput, setTitleInput] = useState(currentProject?.name || '');

  if (!currentProject) return null;

  const handleTitleSubmit = () => {
    setIsEditingTitle(false);
    if (titleInput.trim() && titleInput !== currentProject.name) {
      updateCurrentProject(prev => ({
        ...prev,
        name: titleInput.trim(),
        slug: titleInput.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-')
      }));
    }
  };

  return (
    <header className="h-14 bg-[#080B16] border-b border-white/10 px-4 flex items-center justify-between gap-4 select-none shrink-0 z-30">
      {/* Left: Navigation back & Project metadata */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => setCurrentView('dashboard')}
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors flex items-center gap-1.5 text-xs font-semibold"
          title="Return to Dashboard"
        >
          <ArrowLeft className="w-4 h-4" />
          <span className="hidden sm:inline">Dashboard</span>
        </button>

        <div className="h-4 w-[1px] bg-white/15 hidden sm:block" />

        {isEditingTitle ? (
          <input
            type="text"
            value={titleInput}
            onChange={e => setTitleInput(e.target.value)}
            onBlur={handleTitleSubmit}
            onKeyDown={e => e.key === 'Enter' && handleTitleSubmit()}
            autoFocus
            className="px-2 py-1 text-sm font-bold bg-black/60 border border-[#D4AF37] rounded text-white focus:outline-none"
          />
        ) : (
          <div
            onClick={() => {
              setTitleInput(currentProject.name);
              setIsEditingTitle(true);
            }}
            className="flex items-center gap-1.5 cursor-pointer group"
          >
            <span className="text-sm font-bold text-white group-hover:text-[#D4AF37] transition-colors truncate max-w-[180px] sm:max-w-[260px]">
              {currentProject.name}
            </span>
            <span className="text-[10px] text-slate-500 font-mono hidden md:inline">
              ({currentProject.industry})
            </span>
          </div>
        )}

        {/* Autosave status indicator with Saving, Saved, and Save Failed states */}
        <div className="hidden lg:flex items-center gap-1.5 text-[11px] font-mono pl-2">
          {autosaveStatus === 'saving' || isSaving ? (
            <div className="flex items-center gap-1.5 text-[#F3E5AB]">
              <Loader2 className="w-3 h-3 animate-spin text-[#D4AF37]" />
              <span>Saving changes...</span>
            </div>
          ) : autosaveStatus === 'failed' ? (
            <div className="flex items-center gap-1.5 text-rose-400 bg-rose-500/10 px-2 py-0.5 rounded border border-rose-500/30">
              <AlertCircle className="w-3 h-3" />
              <span>Save Failed (Offline)</span>
              <button
                onClick={() => saveCurrentProject()}
                className="ml-1 text-[10px] text-white underline hover:text-[#D4AF37] flex items-center gap-0.5"
                title="Retry saving now"
              >
                <RefreshCw className="w-2.5 h-2.5" /> Retry
              </button>
            </div>
          ) : lastSaved ? (
            <div className="flex items-center gap-1.5 text-slate-400">
              <CheckCircle2 className="w-3 h-3 text-emerald-400" />
              <span>Saved {lastSaved}</span>
            </div>
          ) : (
            <span className="text-slate-500">Auto-save active</span>
          )}
        </div>
      </div>

      {/* Center: Viewport Switcher */}
      <div className="flex items-center p-1 rounded-lg bg-black/40 border border-white/10">
        <button
          onClick={() => setViewportMode('desktop')}
          className={`p-1.5 rounded-md transition-colors ${
            viewportMode === 'desktop' ? 'bg-white/15 text-white shadow-sm' : 'text-slate-400 hover:text-white'
          }`}
          title="Desktop View (1200px+)"
        >
          <Monitor className="w-4 h-4" />
        </button>
        <button
          onClick={() => setViewportMode('tablet')}
          className={`p-1.5 rounded-md transition-colors ${
            viewportMode === 'tablet' ? 'bg-white/15 text-white shadow-sm' : 'text-slate-400 hover:text-white'
          }`}
          title="Tablet View (768px)"
        >
          <Tablet className="w-4 h-4" />
        </button>
        <button
          onClick={() => setViewportMode('mobile')}
          className={`p-1.5 rounded-md transition-colors ${
            viewportMode === 'mobile' ? 'bg-white/15 text-white shadow-sm' : 'text-slate-400 hover:text-white'
          }`}
          title="Mobile View (375px)"
        >
          <Smartphone className="w-4 h-4" />
        </button>
      </div>

      {/* Right: History, AI Assistant, Suite, Preview & Export */}
      <div className="flex items-center gap-2">
        <div className="flex items-center border border-white/10 rounded-lg bg-black/30 p-0.5">
          <button
            onClick={undo}
            disabled={!canUndo}
            className="p-1.5 rounded text-slate-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            title="Undo (Ctrl+Z)"
          >
            <Undo2 className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={redo}
            disabled={!canRedo}
            className="p-1.5 rounded text-slate-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
            title="Redo (Ctrl+Y)"
          >
            <Redo2 className="w-3.5 h-3.5" />
          </button>
        </div>

        <button
          onClick={() => setIsAssistantDrawerOpen(!isAssistantDrawerOpen)}
          className={`px-3 py-1.5 rounded-lg border text-xs font-extrabold flex items-center gap-1.5 transition-all ${
            isAssistantDrawerOpen
              ? 'border-[#D4AF37] bg-[#D4AF37] text-slate-950 shadow-lg'
              : 'border-[#D4AF37]/40 bg-[#D4AF37]/15 text-[#F3E5AB] hover:bg-[#D4AF37]/25'
          }`}
          title="Open AI Website Assistant (Natural Language Website Editor)"
        >
          <Sparkles className="w-3.5 h-3.5" />
          <span className="hidden md:inline">AI Assistant</span>
        </button>

        <button
          onClick={() => openPhase6Modal('seo')}
          className="px-3 py-1.5 rounded-lg border border-emerald-500/35 bg-emerald-500/10 text-emerald-200 hover:bg-emerald-500/20 text-xs font-semibold flex items-center gap-1.5 transition-colors"
          title="Open Phase 6 Suite: SEO, Chatbot, Smart Forms, Content Studio, Health & Automations"
        >
          <Globe className="w-3.5 h-3.5 text-emerald-400" />
          <span className="hidden xl:inline">AI & SEO Suite</span>
        </button>

        <button
          onClick={() => openPhase7Modal('products')}
          className="px-3 py-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25 text-xs font-semibold flex items-center gap-1.5 transition-colors"
          title="Open Phase 7 E-Commerce, Products, Checkout, Appointments, CRM & Business Assistant"
        >
          <ShoppingBag className="w-3.5 h-3.5 text-[#D4AF37]" />
          <span className="hidden xl:inline">Commerce & CRM</span>
        </button>

        <button
          onClick={() => openPhase8Modal('workspaces')}
          className="px-3 py-1.5 rounded-lg border border-[#8B5CF6]/35 bg-[#8B5CF6]/15 text-purple-200 hover:bg-[#8B5CF6]/25 text-xs font-semibold flex items-center gap-1.5 transition-colors"
          title="Open Phase 8 Agency, Enterprise & White-Label Suite"
        >
          <Building2 className="w-3.5 h-3.5 text-[#D4AF37]" />
          <span className="hidden xl:inline">Agency Suite</span>
        </button>

        <button
          onClick={() => openPhase9Modal('control-center')}
          className="px-3 py-1.5 rounded-lg border border-amber-500/40 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25 text-xs font-semibold flex items-center gap-1.5 transition-colors"
          title="Open Phase 9 AI Agents Control Center & Approval Queue"
        >
          <Bot className="w-3.5 h-3.5 text-amber-400" />
          <span className="hidden xl:inline">AI Agents</span>
        </button>

        <button
          onClick={() => openMediaStudio()}
          className="px-3 py-1.5 rounded-lg border border-purple-500/30 bg-purple-500/10 text-purple-200 hover:bg-purple-500/20 text-xs font-semibold flex items-center gap-1.5 transition-colors"
          title="Open AI Image Studio & Media Assets"
        >
          <ImageIcon className="w-3.5 h-3.5 text-purple-400" />
          <span className="hidden lg:inline">Media Studio</span>
        </button>

        <button
          onClick={() => setCurrentView('preview')}
          className="px-3 py-1.5 rounded-lg border border-white/15 bg-white/5 text-slate-200 hover:text-white hover:bg-white/10 text-xs font-semibold flex items-center gap-1.5 transition-colors"
          title="Preview site full-screen"
        >
          <Eye className="w-3.5 h-3.5 text-slate-300" />
          <span className="hidden md:inline">Preview</span>
        </button>

        <button
          onClick={() => setIsExportModalOpen(true)}
          className="px-3 py-1.5 rounded-lg border border-[#D4AF37]/30 bg-[#D4AF37]/10 text-[#F3E5AB] hover:bg-[#D4AF37]/20 text-xs font-semibold flex items-center gap-1.5 transition-colors"
          title="Export HTML and download ZIP"
        >
          <Download className="w-3.5 h-3.5 text-[#D4AF37]" />
          <span className="hidden sm:inline">Export ZIP</span>
        </button>

        {!currentUser && (
          <button
            onClick={() => openAuthModal('login')}
            className="px-3 py-1.5 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/15 text-[#F3E5AB] hover:bg-[#D4AF37]/25 text-xs font-bold transition-colors"
          >
            Sign In
          </button>
        )}

        <button
          onClick={() => saveCurrentProject()}
          disabled={isSaving}
          className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-slate-950 text-xs font-extrabold flex items-center gap-1.5 shadow hover:brightness-110 transition-all disabled:opacity-50"
        >
          <Save className="w-3.5 h-3.5" />
          <span>Save</span>
        </button>
      </div>
    </header>
  );
};
