/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { useApp } from '../context/AppContext.tsx';
import { Logo } from '../components/brand/Logo.tsx';
import { Canvas } from '../components/editor/Canvas.tsx';
import { SandboxedCodeStudio } from '../components/editor/SandboxedCodeStudio.tsx';
import { TEMPLATE_CATEGORY_PRESETS, STARTER_TEMPLATES } from '../data/templates.ts';
import { ProjectBuilderType } from '../types/schema.ts';
import {
  Sparkles,
  Monitor,
  Tablet,
  Smartphone,
  Undo2,
  Redo2,
  Download,
  Edit3,
  Loader2,
  CheckCircle2,
  AlertCircle,
  HelpCircle,
  Briefcase,
  User,
  ShoppingBag,
  Zap,
  ArrowLeft,
  Code2,
  Globe,
  Cpu,
  Layers,
  LogIn,
  UserPlus,
  LogOut,
  ShieldCheck
} from 'lucide-react';

const FLOWER_SHOP_BENCHMARK_PROMPT =
  'Create a luxury flower shop website with a homepage, product gallery, shopping cart interface, contact page, and elegant lavender-and-gold styling.';

export const GeneratorView: React.FC = () => {
  const {
    currentUser,
    projects,
    currentProject,
    openProject,
    updateCurrentProject,
    setCurrentView,
    generatorPrompt,
    setGeneratorPrompt,
    generationMode,
    apiStatus,
    generateProjectWithAI,
    canUndo,
    canRedo,
    undo,
    redo,
    viewportMode,
    setViewportMode,
    exportCurrentProjectZip,
    showToast,
    createProjectFromTemplate,
    openAuthModal,
    setIsPricingModalOpen,
    logout
  } = useApp();

  const [promptInput, setPromptInput] = useState(
    generatorPrompt || FLOWER_SHOP_BENCHMARK_PROMPT
  );
  const [projectType, setProjectType] = useState<ProjectBuilderType>(
    currentProject?.projectType || 'website'
  );
  const [workspaceMode, setWorkspaceMode] = useState<'code_studio' | 'visual_blocks'>('code_studio');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationStep, setGenerationStep] = useState<string>('');
  const [completionBanner, setCompletionBanner] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [showConfigGuide, setShowConfigGuide] = useState(false);
  const [selectedCategoryTab, setSelectedCategoryTab] = useState<'business' | 'portfolio' | 'store' | 'landing'>('store');

  // Clear stale authentication errors as soon as a valid session is established
  useEffect(() => {
    if (currentUser && errorMessage && (errorMessage.toLowerCase().includes('authentication') || errorMessage.toLowerCase().includes('log in'))) {
      setErrorMessage(null);
    }
  }, [currentUser, errorMessage]);

  const handleGenerate = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    setErrorMessage(null);
    setCompletionBanner(null);

    const trimmed = promptInput.trim();
    if (!trimmed) {
      setErrorMessage('Please enter a description of the website or web application you want to build.');
      return;
    }

    if (trimmed.length < 5) {
      setErrorMessage('Please provide a slightly more descriptive prompt (at least 5 characters).');
      return;
    }

    setIsGenerating(true);
    const steps = [
      `1/5 · Connecting to server-side AI engine (${projectType === 'web_application' ? 'Web Application' : 'Website'} mode)...`,
      '2/5 · Synthesizing multi-file React 18 + TypeScript + Tailwind CSS architecture...',
      '3/5 · Generating reusable components (Navbar, Footer, Shopping Cart) and domain pages...',
      '4/5 · Bundling and verifying TypeScript AST with esbuild for isolated sandbox execution...',
      '5/5 · Saving project files and mounting live sandboxed preview...'
    ];

    let stepIndex = 0;
    setGenerationStep(steps[0]);
    const stepInterval = setInterval(() => {
      stepIndex = (stepIndex + 1) % steps.length;
      setGenerationStep(steps[stepIndex]);
    }, 850);

    try {
      const isLavenderPrompt = trimmed.toLowerCase().includes('lavender');
      const generated = await generateProjectWithAI({
        name: '',
        description: trimmed,
        industry: isLavenderPrompt
          ? 'Luxury Floristry & Botanical Atelier'
          : selectedCategoryTab === 'store'
            ? 'Beauty Brand'
            : selectedCategoryTab === 'portfolio'
              ? 'Personal Portfolio'
              : selectedCategoryTab === 'landing'
                ? 'Digital Product'
                : 'Technology Company',
        style: 'Editorial Luxury',
        colorPalette: isLavenderPrompt ? 'violet-lavender' : 'midnight-gold',
        pages: ['Home', 'Product Gallery', 'Shopping Cart', 'Contact'],
        websiteType:
          projectType === 'web_application'
            ? 'Full-Stack Web Application'
            : selectedCategoryTab === 'store'
              ? 'E-Commerce Store'
              : 'Business Website',
        projectType,
        prompt: trimmed,
        mode: generationMode
      });

      clearInterval(stepInterval);
      setIsGenerating(false);
      openProject(generated, 'generator');
      setWorkspaceMode('code_studio');
      setCompletionBanner(
        `Generated "${generated.name}" (${generated.files?.length || 15} React + TypeScript + Tailwind CSS files) · Saved to project history.`
      );
      showToast(`"${generated.name}" generated and mounted in live sandbox!`, 'success');
    } catch (err: any) {
      clearInterval(stepInterval);
      setIsGenerating(false);
      setErrorMessage(err.message || 'Generation encountered an issue. Please check your prompt or sign in.');
      showToast('Generation failed: check error details', 'error');
    }
  };

  const handleApplyPreset = (preset: typeof TEMPLATE_CATEGORY_PRESETS[0]) => {
    setPromptInput(preset.samplePrompt);
    setGeneratorPrompt(preset.samplePrompt);
    setSelectedCategoryTab(preset.id as any);
  };

  const handleLoadStarterTemplate = async (templateId: string) => {
    const tpl = STARTER_TEMPLATES.find(t => t.id === templateId);
    if (!tpl) return;
    try {
      const project = await createProjectFromTemplate(tpl);
      openProject(project, 'generator');
      showToast(`Loaded "${tpl.name}" starter template!`, 'success');
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-[#080B16] text-slate-100 overflow-hidden font-sans">
      {/* Top Header Bar */}
      <header className="h-14 bg-[#080B16]/95 border-b border-white/10 px-4 md:px-6 flex items-center justify-between gap-4 shrink-0 select-none z-30">
        <div className="flex items-center gap-4">
          <button
            onClick={() => setCurrentView('landing')}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors flex items-center gap-1.5 text-xs font-semibold cursor-pointer"
            title="Return to Home"
          >
            <ArrowLeft className="w-4 h-4" />
            <span className="hidden sm:inline">Home</span>
          </button>

          <div className="h-4 w-[1px] bg-white/15" />

          <div onClick={() => setCurrentView('landing')} className="cursor-pointer">
            <Logo size="sm" showSubtitle={false} />
          </div>

          <span className="text-xs font-mono text-[#D4AF37] bg-[#D4AF37]/10 px-2.5 py-0.5 rounded-full border border-[#D4AF37]/30 hidden lg:inline">
            AI Website & Web Application Builder
          </span>
        </div>

        {/* Center Workspace Switcher: Code & Live Sandbox vs Visual Block Canvas */}
        <div className="flex items-center gap-2">
          <div className="flex items-center p-1 rounded-xl bg-black/50 border border-white/10 text-xs font-bold">
            <button
              onClick={() => setWorkspaceMode('code_studio')}
              className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
                workspaceMode === 'code_studio'
                  ? 'bg-[#D4AF37] text-slate-950 shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>Code & Sandbox Studio</span>
            </button>
            <button
              onClick={() => setWorkspaceMode('visual_blocks')}
              className={`px-3 py-1.5 rounded-lg flex items-center gap-1.5 transition-all cursor-pointer ${
                workspaceMode === 'visual_blocks'
                  ? 'bg-[#D4AF37] text-slate-950 shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              <span>Visual Section Canvas</span>
            </button>
          </div>

          {/* Viewport Switcher */}
          <div className="hidden sm:flex items-center p-1 rounded-lg bg-black/50 border border-white/10">
            <button
              onClick={() => setViewportMode('desktop')}
              className={`p-1.5 rounded transition-colors ${
                viewportMode === 'desktop' ? 'bg-white/15 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
              title="Desktop View (1200px+)"
            >
              <Monitor className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewportMode('tablet')}
              className={`p-1.5 rounded transition-colors ${
                viewportMode === 'tablet' ? 'bg-white/15 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
              title="Tablet View (768px)"
            >
              <Tablet className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewportMode('mobile')}
              className={`p-1.5 rounded transition-colors ${
                viewportMode === 'mobile' ? 'bg-white/15 text-white shadow-sm' : 'text-slate-400 hover:text-white'
              }`}
              title="Mobile View (375px)"
            >
              <Smartphone className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Actions: Undo/Redo, Export & Session Auth */}
        <div className="flex items-center gap-2">
          <div className="hidden md:flex items-center border border-white/10 rounded-lg bg-black/40 p-0.5">
            <button
              onClick={undo}
              disabled={!canUndo}
              className="p-1.5 rounded text-slate-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              title="Undo change (Ctrl+Z)"
            >
              <Undo2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={redo}
              disabled={!canRedo}
              className="p-1.5 rounded text-slate-400 hover:text-white disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
              title="Redo change (Ctrl+Y)"
            >
              <Redo2 className="w-3.5 h-3.5" />
            </button>
          </div>

          <button
            onClick={exportCurrentProjectZip}
            className="px-3 py-1.5 rounded-lg border border-[#D4AF37]/40 bg-[#D4AF37]/15 text-[#F3E5AB] hover:bg-[#D4AF37]/25 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Download full generated React/TS/Tailwind source files (.ZIP)"
          >
            <Download className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span className="hidden sm:inline">Export ZIP</span>
          </button>

          {currentProject && (
            <button
              onClick={() => setCurrentView('editor')}
              className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors hidden lg:flex cursor-pointer"
              title="Open in full multi-page editor"
            >
              <Edit3 className="w-3.5 h-3.5 text-slate-300" />
              <span>Full Editor</span>
            </button>
          )}

          <div className="h-4 w-[1px] bg-white/15 hidden sm:block" />

          {currentUser ? (
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => setCurrentView('dashboard')}
                className="px-3 py-1.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 hover:bg-emerald-500/25 text-emerald-200 text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                title="Open Customer Dashboard"
              >
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                <span className="max-w-[110px] truncate">{currentUser.name}</span>
                <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-black/40 text-[#F3E5AB] uppercase">
                  {currentUser.tier} · {currentUser.credits} cr
                </span>
              </button>
              <button
                onClick={logout}
                className="p-1.5 rounded-lg border border-white/10 bg-white/5 hover:bg-rose-500/20 hover:border-rose-500/30 text-slate-400 hover:text-rose-200 transition-colors cursor-pointer"
                title="Log Out"
              >
                <LogOut className="w-3.5 h-3.5" />
              </button>
            </div>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                onClick={() => openAuthModal('login')}
                className="px-3 py-1.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span>Sign In</span>
              </button>
              <button
                onClick={() => openAuthModal('register')}
                className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-slate-950 text-xs font-bold flex items-center gap-1.5 shadow hover:brightness-110 transition-all cursor-pointer"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sign Up Free</span>
              </button>
            </div>
          )}
        </div>
      </header>

      {/* Main Studio Body: Left AI Builder Controls + Right Live Sandbox / Canvas */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Control Panel */}
        <aside className="w-full md:w-96 bg-[#0B0F23] border-r border-white/10 flex flex-col shrink-0 overflow-y-auto p-5 space-y-4 z-20">
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-xs font-bold text-white uppercase tracking-wider font-display flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" /> AI Generation Engine
              </span>
              <button
                onClick={() => setShowConfigGuide(!showConfigGuide)}
                className="text-[11px] text-slate-400 hover:text-[#D4AF37] flex items-center gap-1 cursor-pointer"
                title="API and Sandbox Architecture Info"
              >
                <HelpCircle className="w-3.5 h-3.5" /> Status
              </button>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              Describe a website or full-stack web application in natural language. SiteForge generates real, editable React + TypeScript + Tailwind CSS source code.
            </p>
          </div>

          {/* STEP 1.3: Project Type Selector (Website vs. Web Application) */}
          <div className="space-y-1.5">
            <label className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block">
              1. Select Project Type
            </label>
            <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-black/50 border border-white/10">
              <button
                type="button"
                onClick={() => setProjectType('website')}
                className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  projectType === 'website'
                    ? 'bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-slate-950 shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Globe className="w-3.5 h-3.5" />
                <span>Website</span>
              </button>
              <button
                type="button"
                onClick={() => setProjectType('web_application')}
                className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                  projectType === 'web_application'
                    ? 'bg-gradient-to-r from-[#8B5CF6] to-[#6366F1] text-white shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <Cpu className="w-3.5 h-3.5" />
                <span>Web Application</span>
              </button>
            </div>
          </div>

          {/* Engine Status Indicator */}
          <div className="p-2.5 rounded-xl border border-white/10 bg-black/40 flex items-center justify-between text-[11px]">
            <span className="text-slate-300 font-medium">Server Gemini API:</span>
            <span
              className={`font-mono px-2 py-0.5 rounded-full ${
                apiStatus.geminiConfigured
                  ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                  : 'bg-amber-400/15 text-amber-300 border border-amber-400/30'
              }`}
            >
              {apiStatus.geminiConfigured ? 'Connected (gemini-3.8-flash)' : 'Compiler Mode (Key Optional)'}
            </span>
          </div>

          {/* Session & Plan Quota Status Card */}
          {currentUser ? (
            <div className="p-3 rounded-xl border border-emerald-500/25 bg-emerald-500/5 space-y-1.5 text-[11px]">
              <div className="flex items-center justify-between">
                <span className="font-bold text-emerald-300 flex items-center gap-1.5">
                  <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Active Session ({currentUser.tier.toUpperCase()} Plan)</span>
                </span>
                <span className="font-mono text-[10px] text-slate-400 truncate max-w-[130px]">
                  {currentUser.email}
                </span>
              </div>
              <div className="flex items-center justify-between text-[10px] font-mono text-slate-300 pt-1 border-t border-white/10">
                <span>AI Credits: <strong className="text-[#F3E5AB]">{currentUser.credits} / {currentUser.monthlyAiCredits || 5}</strong></span>
                <span>Websites: <strong className="text-[#F3E5AB]">{projects.filter(p => !p.id.startsWith('template-')).length} / {currentUser.projectLimit || 3}</strong></span>
              </div>
            </div>
          ) : (
            <div className="p-3.5 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 space-y-2.5 text-xs">
              <div className="flex items-start gap-2">
                <AlertCircle className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="font-bold text-[#F3E5AB]">Sign In Required to Generate</div>
                  <p className="text-[11px] text-slate-300 leading-snug">
                    Please sign in or create a free account (includes 3 websites &amp; 5 monthly AI credits) to generate and save projects.
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => openAuthModal('login')}
                  className="py-1.5 px-3 rounded-lg bg-[#D4AF37] text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 hover:brightness-110 transition-all cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" />
                  <span>Sign In</span>
                </button>
                <button
                  type="button"
                  onClick={() => openAuthModal('register')}
                  className="py-1.5 px-3 rounded-lg border border-white/20 bg-black/50 text-white hover:bg-white/10 font-semibold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                >
                  <UserPlus className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span>Free Sign Up</span>
                </button>
              </div>
            </div>
          )}

          {/* STEP 1.2: Large Natural-Language Prompt Input */}
          <form onSubmit={handleGenerate} className="space-y-3">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="text-xs font-bold text-slate-200">
                  2. Describe What You Want to Build
                </label>
                <span className="text-[10px] font-mono text-slate-500">
                  {promptInput.length} chars
                </span>
              </div>
              <textarea
                rows={6}
                value={promptInput}
                onChange={e => {
                  setPromptInput(e.target.value);
                  setGeneratorPrompt(e.target.value);
                  if (errorMessage) setErrorMessage(null);
                }}
                placeholder="Describe your website or web application pages, components, interactive features, and color styling..."
                className="w-full px-3.5 py-3 rounded-xl bg-black/60 border border-white/15 text-white placeholder-slate-500 text-xs leading-relaxed focus:outline-none focus:border-[#D4AF37] resize-y"
              />
            </div>

            {/* 1-Click Benchmark Prompt Button */}
            <button
              type="button"
              onClick={() => {
                setPromptInput(FLOWER_SHOP_BENCHMARK_PROMPT);
                setGeneratorPrompt(FLOWER_SHOP_BENCHMARK_PROMPT);
                setProjectType('website');
              }}
              className="w-full text-left p-2.5 rounded-xl border border-[#D4AF37]/30 bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 text-[11px] text-[#F3E5AB] transition-colors cursor-pointer"
            >
              <span className="font-bold block text-[#D4AF37] mb-0.5">
                ✦ Load Luxury Flower Shop Test Prompt:
              </span>
              <span className="line-clamp-2 opacity-90">"{FLOWER_SHOP_BENCHMARK_PROMPT}"</span>
            </button>

            {/* Error Message Box if validation or authentication fails */}
            {errorMessage && (
              <div className="p-3 rounded-xl border border-rose-500/35 bg-rose-500/10 text-rose-200 text-xs space-y-2.5 animate-fade-in">
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-400" />
                  <div className="leading-snug font-medium">{errorMessage}</div>
                </div>
                {(!currentUser ||
                  errorMessage.toLowerCase().includes('authentication') ||
                  errorMessage.toLowerCase().includes('log in') ||
                  errorMessage.toLowerCase().includes('session')) && (
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      onClick={() => openAuthModal('login')}
                      className="flex-1 py-1.5 px-3 rounded-lg bg-[#D4AF37] text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 hover:brightness-110 transition-all cursor-pointer"
                    >
                      <LogIn className="w-3.5 h-3.5" />
                      <span>Sign In Now</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openAuthModal('register')}
                      className="flex-1 py-1.5 px-3 rounded-lg border border-white/20 bg-black/50 text-white hover:bg-white/10 font-semibold text-xs flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                    >
                      <UserPlus className="w-3.5 h-3.5 text-[#D4AF37]" />
                      <span>Create Free Account</span>
                    </button>
                  </div>
                )}
                {(errorMessage.toLowerCase().includes('limit reached') ||
                  errorMessage.toLowerCase().includes('quota')) && (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={() => setIsPricingModalOpen(true)}
                      className="w-full py-1.5 px-3 rounded-lg bg-[#D4AF37] text-slate-950 font-bold text-xs hover:brightness-110 transition-all cursor-pointer"
                    >
                      View Plan Limits &amp; Upgrade Options
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Completion Status Box */}
            {completionBanner && !isGenerating && (
              <div className="p-3 rounded-xl border border-emerald-500/35 bg-emerald-500/10 text-emerald-200 text-xs flex items-start gap-2">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-400" />
                <div className="leading-snug">{completionBanner}</div>
              </div>
            )}

            {/* Generate Button */}
            <button
              type="submit"
              disabled={isGenerating}
              className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#D4AF37] via-[#8B5CF6] to-[#38BDF8] text-white font-extrabold text-xs uppercase tracking-wider flex items-center justify-center gap-2 shadow-xl hover:brightness-110 disabled:opacity-50 transition-all cursor-pointer"
            >
              {isGenerating ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-white" />
                  <span>Generating React + TS Project...</span>
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 text-[#FFFDF8]" />
                  <span>Generate {projectType === 'web_application' ? 'Web Application' : 'Website'}</span>
                </>
              )}
            </button>
          </form>

          {/* Loading status details during generation */}
          {isGenerating && (
            <div className="p-3.5 rounded-xl border border-[#D4AF37]/40 bg-black/60 space-y-2 animate-fade-in">
              <span className="text-[11px] text-[#F3E5AB] font-mono block leading-snug">
                {generationStep}
              </span>
              <div className="w-full h-1.5 bg-white/10 rounded-full overflow-hidden">
                <div className="h-full bg-gradient-to-r from-[#D4AF37] via-[#8B5CF6] to-[#38BDF8] rounded-full animate-pulse" />
              </div>
            </div>
          )}

          {/* Starter Templates Picker */}
          <div className="space-y-2.5 pt-3 border-t border-white/10">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-300 uppercase tracking-wider font-display">
                Starter Presets
              </span>
              <span className="text-[10px] text-slate-500 font-mono">1-Click Load</span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {TEMPLATE_CATEGORY_PRESETS.map(preset => {
                const isActive = selectedCategoryTab === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    onClick={() => {
                      handleApplyPreset(preset);
                      handleLoadStarterTemplate(preset.templateId);
                    }}
                    className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                      isActive
                        ? 'border-[#D4AF37] bg-[#D4AF37]/10 text-white'
                        : 'border-white/10 bg-white/[0.02] text-slate-400 hover:border-white/20 hover:text-white'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 font-bold text-xs text-white">
                      {preset.id === 'business' && <Briefcase className="w-3.5 h-3.5 text-[#D4AF37]" />}
                      {preset.id === 'portfolio' && <User className="w-3.5 h-3.5 text-[#A78BFA]" />}
                      {preset.id === 'store' && <ShoppingBag className="w-3.5 h-3.5 text-[#34D399]" />}
                      {preset.id === 'landing' && <Zap className="w-3.5 h-3.5 text-[#38BDF8]" />}
                      <span>{preset.name}</span>
                    </div>
                    <div className="text-[10px] text-slate-500 mt-1 line-clamp-1">
                      {preset.description}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="text-[10px] text-slate-500 font-mono text-center pt-1">
            NEXORA SiteForge™ · Nexus Legacy Holdings LLC
          </div>
        </aside>

        {/* Right Workspace: Sandboxed Code Studio OR Visual Block Canvas */}
        {workspaceMode === 'code_studio' && currentProject ? (
          <SandboxedCodeStudio
            project={currentProject}
            viewportMode={viewportMode}
            setViewportMode={setViewportMode}
            onProjectUpdated={updated => {
              updateCurrentProject(() => updated, false);
            }}
            onSwitchToVisualCanvas={() => setWorkspaceMode('visual_blocks')}
            showToast={showToast}
          />
        ) : (
          <main className="flex-1 flex flex-col bg-[#05070E] overflow-hidden relative">
            <div className="h-10 px-6 border-b border-white/10 bg-black/40 flex items-center justify-between text-xs text-slate-400 select-none">
              <div className="flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400" />
                <span className="font-semibold text-slate-200">
                  {currentProject ? currentProject.name : 'Sample Preview Canvas'}
                </span>
                {currentProject && (
                  <span className="text-[10px] text-slate-500 font-mono">
                    · {currentProject.industry} · {currentProject.files?.length || 0} Code Files
                  </span>
                )}
              </div>

              <div className="flex items-center gap-3">
                {currentProject && (
                  <button
                    onClick={() => setWorkspaceMode('code_studio')}
                    className="text-[11px] font-bold text-[#D4AF37] hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <Code2 className="w-3.5 h-3.5" /> Open Code & Live Sandbox
                  </button>
                )}
                <button
                  onClick={exportCurrentProjectZip}
                  className="text-[11px] font-bold text-[#F3E5AB] hover:underline flex items-center gap-1 cursor-pointer"
                >
                  <Download className="w-3 h-3" /> Download ZIP
                </button>
              </div>
            </div>

            <Canvas />
          </main>
        )}
      </div>

      {/* Info & API Configuration Modal */}
      {showConfigGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in">
          <div className="w-full max-w-lg rounded-2xl border border-white/15 bg-[#0B0F23] p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-base font-bold text-white font-display">
                AI Generation Engine & Sandbox Architecture
              </h3>
              <button
                onClick={() => setShowConfigGuide(false)}
                className="text-slate-400 hover:text-white text-xs"
              >
                ✕ Close
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-300 leading-relaxed">
              <p>
                <strong>Server-Side Gemini 3.8 Flash:</strong> When <code className="bg-white/10 px-1 py-0.5 rounded font-mono text-[#F3E5AB]">GEMINI_API_KEY</code> is configured in server secrets, SiteForge dispatches structured schema requests to <code className="bg-white/10 px-1 py-0.5 rounded font-mono text-[#F3E5AB]">gemini-3.8-flash</code> to synthesize multi-file React + TypeScript + Tailwind CSS applications.
              </p>
              <p>
                <strong>Isolated Sandbox Preview:</strong> Generated code is bundled via server-side <code className="bg-white/10 px-1 py-0.5 rounded font-mono text-[#F3E5AB]">esbuild</code> and executed strictly inside an isolated <code className="bg-white/10 px-1 py-0.5 rounded font-mono text-emerald-300">&lt;iframe sandbox="allow-scripts"&gt;</code> with a unique null origin so untrusted code never runs in the privileged SiteForge application context.
              </p>
              <div className="p-3 rounded-lg border border-white/10 bg-black/40 text-[11px] font-mono text-slate-400">
                Server API Key status: {apiStatus.geminiConfigured ? 'CONNECTED (Live Gemini 3.8 Flash)' : 'NOT CONFIGURED (Using Prompt-Driven React/TS Compiler)'}
              </div>
            </div>

            <div className="pt-2 flex justify-end">
              <button
                onClick={() => setShowConfigGuide(false)}
                className="px-4 py-2 rounded-lg bg-[#D4AF37] text-slate-950 font-bold text-xs"
              >
                Got It
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
