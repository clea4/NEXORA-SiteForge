/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useApp } from '../../context/AppContext.tsx';
import { STARTER_TEMPLATES } from '../../data/templates.ts';
import { PALETTE_MAP } from '../../types/schema.ts';
import {
  X,
  Sparkles,
  ArrowRight,
  ArrowLeft,
  Check,
  Palette,
  Layout,
  Sliders,
  Download,
  Save,
  Loader2,
  CheckCircle2
} from 'lucide-react';

const ONBOARDING_STEPS = [
  { id: 1, title: 'Welcome to SiteForge' },
  { id: 2, title: 'Describe Your Website' },
  { id: 3, title: 'Select a Design' },
  { id: 4, title: 'Generate or Choose Template' },
  { id: 5, title: 'Customize the Website' },
  { id: 6, title: 'Save or Export Project' }
];

export const OnboardingModal: React.FC = () => {
  const {
    isOnboardingOpen,
    setIsOnboardingOpen,
    apiStatus,
    currentProject,
    generateProjectWithAI,
    createProjectFromTemplate,
    updateSection,
    saveCurrentProject,
    exportCurrentProjectZip,
    setCurrentView,
    showToast
  } = useApp();

  const [step, setStep] = useState(1);
  const [siteName, setSiteName] = useState('Aurelia Botanical Studio');
  const [industry, setIndustry] = useState('Beauty & Wellness');
  const [description, setDescription] = useState(
    'A sustainable skincare and botanical perfumery crafting small-batch facial elixirs.'
  );
  const [selectedStyle, setSelectedStyle] = useState('Luxury Editorial');
  const [selectedPalette, setSelectedPalette] = useState('midnight-gold');
  const [isGenerating, setIsGenerating] = useState(false);

  // Step 5 inline quick customization state
  const [customHeadline, setCustomHeadline] = useState('');
  const [customSubheadline, setCustomSubheadline] = useState('');

  if (!isOnboardingOpen) return null;

  const handleGenerateSite = async () => {
    setIsGenerating(true);
    try {
      const prj = await generateProjectWithAI({
        name: siteName.trim() || 'Nexora Studio',
        description: description.trim(),
        industry,
        style: selectedStyle,
        colorPalette: selectedPalette,
        pages: ['Home', 'About', 'Services', 'Contact'],
        websiteType: 'Business',
        prompt: description.trim(),
        mode: apiStatus.geminiConfigured ? 'ai' : 'demo'
      });

      const heroSec = prj.pages[0]?.sections.find(s => s.type === 'hero');
      setCustomHeadline(heroSec?.content?.title || prj.name);
      setCustomSubheadline(heroSec?.content?.subtitle || prj.description);
      setStep(5);
    } catch (err) {
      showToast('Could not generate project. Try selecting a starter template.', 'error');
    } finally {
      setIsGenerating(false);
    }
  };

  const handleSelectStarterTemplate = async (templateId: string) => {
    const tpl = STARTER_TEMPLATES.find(t => t.id === templateId) || STARTER_TEMPLATES[0];
    setIsGenerating(true);
    try {
      const created = await createProjectFromTemplate({
        ...tpl,
        name: siteName.trim() || tpl.name,
        description: description.trim() || tpl.description
      });
      const heroSec = created.pages[0]?.sections.find(s => s.type === 'hero');
      setCustomHeadline(heroSec?.content?.title || created.name);
      setCustomSubheadline(heroSec?.content?.subtitle || created.description);
      setStep(5);
    } finally {
      setIsGenerating(false);
    }
  };

  const handleApplyCustomization = () => {
    if (currentProject) {
      const heroSec = currentProject.pages[0]?.sections.find(s => s.type === 'hero');
      if (heroSec) {
        updateSection(heroSec.id, {
          content: {
            ...heroSec.content,
            title: customHeadline || heroSec.content.title,
            subtitle: customSubheadline || heroSec.content.subtitle
          }
        });
        showToast('Applied headline & subtitle updates to your website.', 'success');
      }
    }
    setStep(6);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-3xl rounded-2xl border border-white/15 bg-[#0A0E1D] shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="px-6 py-4 border-b border-white/10 bg-[#080B16] flex items-center justify-between">
          <div>
            <div className="text-[11px] font-mono uppercase tracking-wider text-[#D4AF37]">
              Guided Customer Onboarding · Step {step} of 6
            </div>
            <h2 className="text-lg font-bold text-white font-display">
              {ONBOARDING_STEPS[step - 1].title}
            </h2>
          </div>
          <button
            onClick={() => setIsOnboardingOpen(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white"
            aria-label="Close onboarding"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Step Progress Bar */}
        <div className="px-6 py-3 bg-[#0D1224] border-b border-white/5 grid grid-cols-6 gap-2">
          {ONBOARDING_STEPS.map(s => (
            <button
              key={s.id}
              onClick={() => {
                if (s.id <= step || currentProject) setStep(s.id);
              }}
              className={`text-left p-2 rounded-lg border transition-all ${
                step === s.id
                  ? 'border-[#D4AF37] bg-[#D4AF37]/10 text-white'
                  : step > s.id
                  ? 'border-emerald-500/30 bg-emerald-500/5 text-emerald-300'
                  : 'border-white/5 bg-white/[0.02] text-slate-500'
              }`}
            >
              <div className="text-[10px] font-mono">0{s.id}</div>
              <div className="text-[11px] font-semibold truncate">{s.title}</div>
            </button>
          ))}
        </div>

        {/* Body */}
        <div className="p-6 md:p-8 overflow-y-auto space-y-6 flex-1">
          {step === 1 && (
            <div className="space-y-5">
              <p className="text-sm text-slate-300 leading-relaxed">
                Welcome to <strong className="text-white">NEXORA SiteForge™</strong>. This guided walkthrough takes you through the 6 real, supported steps from idea to saved project and clean HTML/CSS export.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10 space-y-1.5">
                  <div className="text-xs font-bold text-white">Real Editable Component Trees</div>
                  <p className="text-xs text-slate-400">
                    Every section generated is a structured layout with editable typography, color palettes, and responsive breakpoints.
                  </p>
                </div>
                <div className="p-4 rounded-xl bg-white/[0.03] border border-white/10 space-y-1.5">
                  <div className="text-xs font-bold text-white">
                    Engine Mode: {apiStatus.geminiConfigured ? 'Live Gemini AI' : 'Demonstration Mode'}
                  </div>
                  <p className="text-xs text-slate-400">
                    {apiStatus.geminiConfigured
                      ? 'Connected to server-side Gemini API for custom copy and image generation.'
                      : 'Using curated deterministic layouts (works immediately without requiring a paid API key).'}
                  </p>
                </div>
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Business or Website Name
                </label>
                <input
                  type="text"
                  value={siteName}
                  onChange={e => setSiteName(e.target.value)}
                  placeholder="e.g., Solstice Architecture Studio"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/15 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Industry / Category
                </label>
                <select
                  value={industry}
                  onChange={e => setIndustry(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/15 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                >
                  <option value="Beauty & Wellness">Beauty & Wellness</option>
                  <option value="Technology & SaaS">Technology & SaaS</option>
                  <option value="Fashion Boutique">Fashion Boutique</option>
                  <option value="Fine Dining & Hospitality">Fine Dining & Hospitality</option>
                  <option value="Architecture & Portfolio">Architecture & Portfolio</option>
                  <option value="Real Estate">Real Estate</option>
                  <option value="Legal & Advisory">Legal & Advisory</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Describe Your Website Idea
                </label>
                <textarea
                  rows={3}
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder="Describe your products, audience, and key offerings..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/15 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-2">
                  Preferred Design Aesthetic
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {['Luxury Editorial', 'Modern Minimalist', 'Futuristic Dark', 'Architectural Clean', 'Warm Artisanal'].map(
                    st => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setSelectedStyle(st)}
                        className={`p-3 rounded-xl border text-xs font-semibold text-left transition-all ${
                          selectedStyle === st
                            ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-white'
                            : 'border-white/10 bg-white/[0.02] text-slate-300 hover:text-white'
                        }`}
                      >
                        {st}
                      </button>
                    )
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-2">
                  Color Palette
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {Object.entries(PALETTE_MAP).map(([key, colors]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setSelectedPalette(key)}
                      className={`p-3 rounded-xl border flex items-center justify-between transition-all ${
                        selectedPalette === key
                          ? 'border-[#D4AF37] bg-[#D4AF37]/10'
                          : 'border-white/10 bg-white/[0.02]'
                      }`}
                    >
                      <span className="text-xs font-semibold text-white capitalize">
                        {key.replace('-', ' ')}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className="w-4 h-4 rounded-full border border-white/20" style={{ background: colors.background }} />
                        <span className="w-4 h-4 rounded-full border border-white/20" style={{ background: colors.primary }} />
                        <span className="w-4 h-4 rounded-full border border-white/20" style={{ background: colors.accent }} />
                      </div>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-6">
              <div className="p-5 rounded-2xl border border-[#D4AF37]/40 bg-[#D4AF37]/5 space-y-3">
                <div className="flex items-center gap-2 text-xs font-mono uppercase text-[#D4AF37]">
                  <Sparkles className="w-4 h-4" />
                  <span>Option A: Generate Custom Website From Your Description</span>
                </div>
                <p className="text-xs text-slate-300">
                  Forge <strong className="text-white">{siteName}</strong> ({industry}) with the{' '}
                  <span className="text-[#F3E5AB]">{selectedStyle}</span> aesthetic.
                </p>
                <button
                  onClick={handleGenerateSite}
                  disabled={isGenerating}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-slate-950 font-bold text-xs flex items-center gap-2"
                >
                  {isGenerating ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
                  <span>{isGenerating ? 'Forging Website...' : 'Generate My Website Now'}</span>
                </button>
              </div>

              <div className="space-y-3">
                <div className="text-xs font-mono uppercase text-slate-400">
                  Option B: Or Choose a Curated Starter Template
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {STARTER_TEMPLATES.slice(0, 3).map(tpl => (
                    <div
                      key={tpl.id}
                      className="p-4 rounded-xl border border-white/10 bg-white/[0.02] flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="text-[11px] text-slate-400">{tpl.industry}</div>
                        <div className="text-xs font-bold text-white mt-0.5">{tpl.name}</div>
                      </div>
                      <button
                        onClick={() => handleSelectStarterTemplate(tpl.id)}
                        disabled={isGenerating}
                        className="w-full py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-white"
                      >
                        Use {tpl.name}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>
                  Project <strong>{currentProject?.name || siteName}</strong> is active and ready for customization.
                </span>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Hero Headline (Live Editable)
                </label>
                <input
                  type="text"
                  value={customHeadline}
                  onChange={e => setCustomHeadline(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/15 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                  Hero Subheadline
                </label>
                <textarea
                  rows={2}
                  value={customSubheadline}
                  onChange={e => setCustomSubheadline(e.target.value)}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/15 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div className="flex items-center gap-3 pt-2">
                <button
                  onClick={handleApplyCustomization}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-slate-950 font-bold text-xs"
                >
                  Apply Changes & Continue to Step 6
                </button>
                <button
                  onClick={() => {
                    setIsOnboardingOpen(false);
                    setCurrentView('editor');
                  }}
                  className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white"
                >
                  Open Full Visual Editor
                </button>
              </div>
            </div>
          )}

          {step === 6 && (
            <div className="space-y-5">
              <p className="text-sm text-slate-300">
                Your website <strong className="text-white">{currentProject?.name || siteName}</strong> is ready. Choose how you want to save or export your project:
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <button
                  onClick={async () => {
                    await saveCurrentProject();
                    showToast('Project saved to your workspace!', 'success');
                  }}
                  className="p-4 rounded-xl border border-white/15 bg-white/[0.03] hover:bg-white/[0.06] text-left space-y-2 transition-all"
                >
                  <Save className="w-5 h-5 text-[#D4AF37]" />
                  <div className="text-xs font-bold text-white">Save to Workspace</div>
                  <p className="text-[11px] text-slate-400">
                    Persist your project to your authenticated account database.
                  </p>
                </button>

                <button
                  onClick={async () => {
                    await exportCurrentProjectZip();
                  }}
                  className="p-4 rounded-xl border border-white/15 bg-white/[0.03] hover:bg-white/[0.06] text-left space-y-2 transition-all"
                >
                  <Download className="w-5 h-5 text-[#D4AF37]" />
                  <div className="text-xs font-bold text-white">Export HTML/CSS ZIP</div>
                  <p className="text-[11px] text-slate-400">
                    Download standalone HTML5 pages and README deployment bundle.
                  </p>
                </button>

                <button
                  onClick={() => {
                    setIsOnboardingOpen(false);
                    setCurrentView('editor');
                  }}
                  className="p-4 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 text-left space-y-2 transition-all"
                >
                  <Sliders className="w-5 h-5 text-[#D4AF37]" />
                  <div className="text-xs font-bold text-white">Continue in Visual Editor</div>
                  <p className="text-[11px] text-slate-300">
                    Edit pages, sections, images, and responsive breakpoints.
                  </p>
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Footer Navigation */}
        <div className="px-6 py-4 border-t border-white/10 bg-[#080B16] flex items-center justify-between">
          <button
            onClick={() => setStep(prev => Math.max(1, prev - 1))}
            disabled={step === 1}
            className="px-4 py-2 rounded-lg text-xs font-semibold text-slate-300 hover:text-white disabled:opacity-30 flex items-center gap-1.5"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Previous Step</span>
          </button>

          {step < 6 ? (
            <button
              onClick={() => setStep(prev => Math.min(6, prev + 1))}
              className="px-5 py-2 rounded-lg bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-slate-950 font-bold text-xs flex items-center gap-1.5"
            >
              <span>Next Step</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          ) : (
            <button
              onClick={() => setIsOnboardingOpen(false)}
              className="px-5 py-2 rounded-lg bg-emerald-500 text-slate-950 font-bold text-xs flex items-center gap-1.5"
            >
              <Check className="w-3.5 h-3.5" />
              <span>Finish Onboarding</span>
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
