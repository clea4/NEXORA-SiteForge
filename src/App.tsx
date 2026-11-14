/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { AppProvider, useApp } from './context/AppContext.tsx';
import { LandingView } from './views/LandingView.tsx';
import { DashboardView } from './views/DashboardView.tsx';
import { EditorView } from './views/EditorView.tsx';
import { PreviewView } from './views/PreviewView.tsx';
import { GeneratorView } from './views/GeneratorView.tsx';
import { SolutionsView } from './views/SolutionsView.tsx';
import { HelpCenterView } from './views/HelpCenterView.tsx';
import { AIGeneratorModal } from './components/modals/AIGeneratorModal.tsx';
import { NewProjectModal } from './components/modals/NewProjectModal.tsx';
import { ExportModal } from './components/modals/ExportModal.tsx';
import { TemplatePreviewModal } from './components/modals/TemplatePreviewModal.tsx';
import { PricingModal } from './components/modals/PricingModal.tsx';
import { MediaStudioModal } from './components/modals/MediaStudioModal.tsx';
import { AuthModal } from './components/modals/AuthModal.tsx';
import { OnboardingModal } from './components/modals/OnboardingModal.tsx';
import { Phase6SuiteModal } from './components/modals/Phase6SuiteModal.tsx';
import { Phase7CommerceModal } from './components/modals/Phase7CommerceModal.tsx';
import { Phase8AgencyModal } from './components/modals/Phase8AgencyModal.tsx';
import { Phase9AgentsModal } from './components/modals/Phase9AgentsModal.tsx';
import { SEOHead } from './components/seo/SEOHead.tsx';
import { CheckCircle2, AlertCircle, Info, Sparkles, X } from 'lucide-react';

const MainRouter: React.FC = () => {
  const {
    currentView,
    setCurrentView,
    activeAudience,
    currentProject,
    isDemoSandboxActive,
    setIsDemoSandboxActive,
    setIsAuthModalOpen,
    setIsOnboardingOpen,
    isPhase6ModalOpen,
    setIsPhase6ModalOpen,
    phase6InitialTab,
    toast
  } = useApp();

  return (
    <div className="min-h-screen bg-[#080B16] text-slate-100 flex flex-col relative">
      {/* Dynamic SEO Head & Structured Data */}
      <SEOHead
        currentView={currentView}
        activeAudience={activeAudience}
        projectName={currentProject?.name}
      />

      {/* Interactive Product Demo Distinction Banner */}
      {isDemoSandboxActive && (currentView === 'editor' || currentView === 'preview' || currentView === 'generator') && (
        <div className="bg-[#12182F] border-b border-[#D4AF37]/30 px-4 py-2 text-xs flex flex-wrap items-center justify-between gap-3 z-50">
          <div className="flex items-center gap-2 text-slate-200">
            <Sparkles className="w-3.5 h-3.5 text-[#D4AF37] shrink-0" />
            <span>
              <strong className="text-[#F3E5AB]">Interactive Demonstration Mode:</strong> Live section editing, responsive viewports, and HTML/CSS export are active. Cloud account sync & live Gemini AI require a registered account and server API key.
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsOnboardingOpen(true)}
              className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/15 text-white font-semibold text-[11px]"
            >
              Guided Tour
            </button>
            <button
              onClick={() => setIsAuthModalOpen(true)}
              className="px-2.5 py-1 rounded bg-[#D4AF37] text-slate-950 font-bold text-[11px]"
            >
              Save to Account
            </button>
            <button
              onClick={() => {
                setIsDemoSandboxActive(false);
                setCurrentView('landing');
              }}
              className="p-1 text-slate-400 hover:text-white"
              title="Exit Interactive Demo"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Active View */}
      {currentView === 'landing' && <LandingView />}
      {currentView === 'generator' && <GeneratorView />}
      {currentView === 'dashboard' && <DashboardView />}
      {currentView === 'editor' && <EditorView />}
      {currentView === 'preview' && <PreviewView />}
      {currentView === 'solutions' && <SolutionsView />}
      {currentView === 'help' && <HelpCenterView />}

      {/* Global Modals */}
      <AIGeneratorModal />
      <NewProjectModal />
      <ExportModal />
      <TemplatePreviewModal />
      <PricingModal />
      <MediaStudioModal />
      <AuthModal />
      <OnboardingModal />
      <Phase6SuiteModal
        isOpen={isPhase6ModalOpen}
        initialTab={phase6InitialTab}
        onClose={() => setIsPhase6ModalOpen(false)}
      />
      <Phase7CommerceModal />
      <Phase8AgencyModal />
      <Phase9AgentsModal />

      {/* Toast Notification Container */}
      {toast && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2 px-4 py-3 rounded-xl bg-[#11162B] border border-white/15 text-white shadow-2xl text-xs font-medium animate-fade-in">
          {toast.type === 'success' && <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />}
          {toast.type === 'error' && <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />}
          {toast.type === 'info' && <Info className="w-4 h-4 text-[#D4AF37] shrink-0" />}
          <span>{toast.message}</span>
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <AppProvider>
      <MainRouter />
    </AppProvider>
  );
}
