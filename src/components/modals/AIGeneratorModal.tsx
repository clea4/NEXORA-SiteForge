/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useApp } from '../../context/AppContext.tsx';
import { Sparkles, Layers, Palette, Compass, ArrowRight, Loader2, Check, X } from 'lucide-react';
import { AIGenerationParams } from '../../types/schema.ts';

const INDUSTRIES = [
  'Fashion Boutique',
  'Beauty & Skincare',
  'Restaurant & Dining',
  'Personal Portfolio',
  'Online Education',
  'Technology Company',
  'Real Estate & Architecture',
  'Digital Product Business',
  'Nonprofit Organization',
  'Luxury Travel Agency'
];

const STYLES = [
  { id: 'Modern Minimalist', desc: 'Ultra-clean whitespace, crisp geometry, understated elegance' },
  { id: 'Editorial Luxury', desc: 'Serif titles, rich dark contrast, haute-couture atmosphere' },
  { id: 'Cyber High-Tech', desc: 'Deep violet space, luminous laser accents, terminal precision' },
  { id: 'Warm Artisanal', desc: 'Organic stone textures, earth tones, heritage typography' },
  { id: 'Executive Corporate', desc: 'Authoritative structure, structured grids, high credibility' }
];

const PALETTES = [
  { id: 'midnight-gold', name: 'Midnight Onyx & Gold', primary: '#E2D9D2', accent: '#D4AF37', bg: '#080B16' },
  { id: 'violet-lavender', name: 'Deep Violet & Lavender', primary: '#C084FC', accent: '#F3E5AB', bg: '#0C0A1D' },
  { id: 'emerald-sanctuary', name: 'Emerald & Champagne', primary: '#34D399', accent: '#FDE68A', bg: '#070F0B' },
  { id: 'cyber-cyan', name: 'Obsidian & Cyan', primary: '#38BDF8', accent: '#FACC15', bg: '#080D1A' },
  { id: 'warm-linen', name: 'Warm Amber & Stone', primary: '#D97706', accent: '#E5C378', bg: '#0C0A09' }
];

const ALL_PAGES = ['Home', 'About', 'Services', 'Portfolio', 'Pricing', 'Contact', 'FAQ'];

export const AIGeneratorModal: React.FC = () => {
  const { currentUser, isAIModalOpen, setIsAIModalOpen, openAuthModal, generateProjectWithAI, openProject, showToast } = useApp();
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [isGenerating, setIsGenerating] = useState(false);
  const [modalError, setModalError] = useState<string | null>(null);
  const [generationPhase, setGenerationPhase] = useState<string>('Initializing neural forge engine...');

  const [formData, setFormData] = useState<AIGenerationParams>({
    name: 'Aura Spatial Labs',
    description: 'Next-generation acoustic architecture and tactile sound pavilions for contemporary museums and concert halls.',
    industry: 'Technology Company',
    style: 'Cyber High-Tech',
    colorPalette: 'midnight-gold',
    pages: ['Home', 'Services', 'About', 'Contact'],
    websiteType: 'Technology / SaaS'
  });

  if (!isAIModalOpen) return null;

  const handlePageToggle = (page: string) => {
    if (page === 'Home') return; // Home is required
    setFormData(prev => {
      const currentPages = prev.pages || ['Home'];
      const exists = currentPages.includes(page);
      return {
        ...prev,
        pages: exists ? currentPages.filter(p => p !== page) : [...currentPages, page]
      };
    });
  };

  const handleStartForge = async () => {
    setModalError(null);
    if (!(formData.name || '').trim() || !(formData.description || '').trim()) {
      showToast('Please enter website name and description', 'error');
      return;
    }

    setIsGenerating(true);
    const phases = [
      'Analyzing domain requirements and copywriting tone...',
      'Synthesizing responsive layout matrices with Gemini 3.8...',
      'Calibrating typography and champagne-gold color tokens...',
      'Compiling safe, editable component schema tree...',
      'Finalizing production build...'
    ];

    let phaseIndex = 0;
    const interval = setInterval(() => {
      phaseIndex = (phaseIndex + 1) % phases.length;
      setGenerationPhase(phases[phaseIndex]);
    }, 1100);

    try {
      const forgedProject = await generateProjectWithAI(formData);
      clearInterval(interval);
      setIsGenerating(false);
      setIsAIModalOpen(false);
      openProject(forgedProject, 'editor');
    } catch (err: any) {
      clearInterval(interval);
      setIsGenerating(false);
      setModalError(err.message || 'Forge generation encountered an issue');
      showToast(err.message || 'Forge generation encountered an issue', 'error');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-2xl overflow-hidden rounded-2xl border border-white/10 bg-[#0B0F23] shadow-2xl flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-[#080B16]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-[#8B5CF6]/40 to-[#D4AF37]/30 flex items-center justify-center text-[#F3E5AB]">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white font-display">AI Website Generator</h2>
              <p className="text-xs text-slate-400">Describe your idea · We forge an editable, responsive website</p>
            </div>
          </div>
          <button
            onClick={() => !isGenerating && setIsAIModalOpen(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          {!currentUser && (
            <div className="p-3.5 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/10 flex flex-wrap items-center justify-between gap-3 text-xs">
              <span className="text-[#F3E5AB] font-medium">
                Sign in or create a free account to generate and save your website.
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setIsAIModalOpen(false);
                    openAuthModal('login');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#D4AF37] text-slate-950 font-bold text-xs"
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsAIModalOpen(false);
                    openAuthModal('register');
                  }}
                  className="px-3 py-1.5 rounded-lg border border-white/20 bg-black/50 text-white font-semibold text-xs"
                >
                  Free Sign Up
                </button>
              </div>
            </div>
          )}

          {modalError && (
            <div className="p-3 rounded-xl border border-rose-500/35 bg-rose-500/10 text-rose-200 text-xs flex items-center justify-between gap-3">
              <span>{modalError}</span>
              {!currentUser && (
                <button
                  type="button"
                  onClick={() => {
                    setIsAIModalOpen(false);
                    openAuthModal('login');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-[#D4AF37] text-slate-950 font-bold text-xs shrink-0"
                >
                  Sign In
                </button>
              )}
            </div>
          )}

          {isGenerating ? (
            <div className="py-16 flex flex-col items-center justify-center text-center space-y-6">
              <div className="relative w-20 h-20">
                <div className="absolute inset-0 rounded-full border-2 border-violet-500/20 animate-ping" />
                <div className="absolute inset-0 rounded-full border-2 border-t-[#D4AF37] border-r-[#8B5CF6] border-b-transparent border-l-transparent animate-spin" />
                <div className="absolute inset-3 rounded-full bg-[#111633] flex items-center justify-center text-[#F3E5AB]">
                  <Sparkles className="w-6 h-6 animate-pulse" />
                </div>
              </div>
              <div className="max-w-md space-y-2">
                <h3 className="text-lg font-bold text-white font-display">Forging "{formData.name}"</h3>
                <p className="text-sm text-[#A78BFA] transition-all font-mono">{generationPhase}</p>
                <div className="w-64 h-1.5 bg-white/10 rounded-full mx-auto overflow-hidden mt-4">
                  <div className="h-full bg-gradient-to-r from-[#D4AF37] via-[#8B5CF6] to-[#38BDF8] rounded-full animate-pulse" />
                </div>
              </div>
            </div>
          ) : (
            <>
              {/* Wizard Tabs */}
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <div className="flex items-center gap-2">
                  <span className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center ${step === 1 ? 'bg-[#D4AF37] text-slate-950' : 'bg-white/10 text-slate-300'}`}>1</span>
                  <span className="text-xs font-medium text-slate-200">Vision & Identity</span>
                </div>
                <div className="w-8 h-[1px] bg-white/10" />
                <div className="flex items-center gap-2">
                  <span className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center ${step === 2 ? 'bg-[#D4AF37] text-slate-950' : 'bg-white/10 text-slate-300'}`}>2</span>
                  <span className="text-xs font-medium text-slate-200">Style & Palette</span>
                </div>
                <div className="w-8 h-[1px] bg-white/10" />
                <div className="flex items-center gap-2">
                  <span className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center ${step === 3 ? 'bg-[#D4AF37] text-slate-950' : 'bg-white/10 text-slate-300'}`}>3</span>
                  <span className="text-xs font-medium text-slate-200">Pages & Architecture</span>
                </div>
              </div>

              {/* Step 1: Vision */}
              {step === 1 && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Website / Business Name <span className="text-rose-400">*</span>
                    </label>
                    <input
                      type="text"
                      value={formData.name}
                      onChange={e => setFormData({ ...formData, name: e.target.value })}
                      placeholder="e.g. Lumina Atelier, QuantMetrics, Asteria Studio"
                      className="w-full px-4 py-2.5 rounded-lg bg-black/40 border border-white/10 text-white placeholder-slate-500 text-sm focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Industry / Sector
                    </label>
                    <select
                      value={formData.industry}
                      onChange={e => setFormData({ ...formData, industry: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-lg bg-black/40 border border-white/10 text-white text-sm focus:outline-none focus:border-[#D4AF37]"
                    >
                      {INDUSTRIES.map(ind => (
                        <option key={ind} value={ind} className="bg-slate-900 text-white">
                          {ind}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Website Vision & Key Offerings <span className="text-rose-400">*</span>
                    </label>
                    <textarea
                      rows={4}
                      value={formData.description}
                      onChange={e => setFormData({ ...formData, description: e.target.value })}
                      placeholder="Describe what you offer, your unique value proposition, target audience, and key highlights..."
                      className="w-full px-4 py-2.5 rounded-lg bg-black/40 border border-white/10 text-white placeholder-slate-500 text-sm focus:outline-none focus:border-[#D4AF37] leading-relaxed resize-none"
                    />
                  </div>
                </div>
              )}

              {/* Step 2: Style & Palette */}
              {step === 2 && (
                <div className="space-y-5">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-2">
                      Preferred Design Style
                    </label>
                    <div className="grid grid-cols-1 gap-2.5">
                      {STYLES.map(s => {
                        const selected = formData.style === s.id;
                        return (
                          <div
                            key={s.id}
                            onClick={() => setFormData({ ...formData, style: s.id })}
                            className={`p-3 rounded-xl border cursor-pointer transition-all flex items-center justify-between ${
                              selected
                                ? 'border-[#D4AF37] bg-[#D4AF37]/10 text-white shadow-sm'
                                : 'border-white/10 bg-white/[0.02] text-slate-300 hover:border-white/20'
                            }`}
                          >
                            <div>
                              <div className="text-xs font-bold text-white">{s.id}</div>
                              <div className="text-[11px] text-slate-400 mt-0.5">{s.desc}</div>
                            </div>
                            {selected && <Check className="w-4 h-4 text-[#D4AF37] shrink-0" />}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-2">
                      Color Palette Tokens
                    </label>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {PALETTES.map(p => {
                        const selected = formData.colorPalette === p.id;
                        return (
                          <div
                            key={p.id}
                            onClick={() => setFormData({ ...formData, colorPalette: p.id })}
                            className={`p-3 rounded-xl border cursor-pointer transition-all flex items-center justify-between ${
                              selected
                                ? 'border-[#D4AF37] bg-[#D4AF37]/10'
                                : 'border-white/10 bg-white/[0.02] hover:border-white/20'
                            }`}
                          >
                            <div className="flex items-center gap-2.5">
                              <div className="flex -space-x-1.5">
                                <div className="w-4 h-4 rounded-full border border-black/40" style={{ backgroundColor: p.bg }} />
                                <div className="w-4 h-4 rounded-full border border-black/40" style={{ backgroundColor: p.primary }} />
                                <div className="w-4 h-4 rounded-full border border-black/40" style={{ backgroundColor: p.accent }} />
                              </div>
                              <span className="text-xs font-medium text-slate-200">{p.name}</span>
                            </div>
                            {selected && <Check className="w-4 h-4 text-[#D4AF37]" />}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* Step 3: Pages */}
              {step === 3 && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-2">
                      Target Pages to Forge
                    </label>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {ALL_PAGES.map(page => {
                        const isSelected = (formData.pages || []).includes(page);
                        const isHome = page === 'Home';
                        return (
                          <div
                            key={page}
                            onClick={() => handlePageToggle(page)}
                            className={`px-3 py-2.5 rounded-lg border text-xs font-medium cursor-pointer transition-all flex items-center justify-between ${
                              isSelected
                                ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-white'
                                : 'border-white/10 bg-white/[0.02] text-slate-400 hover:border-white/20'
                            }`}
                          >
                            <span>{page} {isHome && '(Required)'}</span>
                            {isSelected && <Check className="w-3.5 h-3.5 text-[#D4AF37]" />}
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1.5">
                      Website Architecture Type
                    </label>
                    <select
                      value={formData.websiteType}
                      onChange={e => setFormData({ ...formData, websiteType: e.target.value })}
                      className="w-full px-4 py-2.5 rounded-lg bg-black/40 border border-white/10 text-white text-sm focus:outline-none focus:border-[#D4AF37]"
                    >
                      <option value="SaaS / Technology Product" className="bg-slate-900">SaaS / Technology Product</option>
                      <option value="Creative Agency / Studio" className="bg-slate-900">Creative Agency / Studio</option>
                      <option value="Boutique Luxury Store" className="bg-slate-900">Boutique Luxury Store</option>
                      <option value="Professional Services / Consultancy" className="bg-slate-900">Professional Services / Consultancy</option>
                      <option value="Personal Portfolio & Monograph" className="bg-slate-900">Personal Portfolio & Monograph</option>
                      <option value="Nonprofit Foundation" className="bg-slate-900">Nonprofit Foundation</option>
                    </select>
                  </div>

                  <div className="p-3.5 rounded-xl border border-white/10 bg-white/[0.02] text-xs text-slate-400 space-y-1">
                    <div className="font-semibold text-slate-200">Strict Schema Verification Guarantee:</div>
                    <p>All AI-generated sections are rigorously validated against Nexora’s responsive component framework with zero unsafe script execution.</p>
                  </div>
                </div>
              )}
            </>
          )}
        </div>

        {/* Modal Footer */}
        {!isGenerating && (
          <div className="flex items-center justify-between px-6 py-4 border-t border-white/10 bg-[#080B16]">
            {step > 1 ? (
              <button
                onClick={() => setStep((step - 1) as any)}
                className="px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white transition-colors"
              >
                Back
              </button>
            ) : <div />}

            {step < 3 ? (
              <button
                onClick={() => setStep((step + 1) as any)}
                className="px-5 py-2 rounded-lg bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-md hover:brightness-110 transition-all"
              >
                Continue <ArrowRight className="w-3.5 h-3.5" />
              </button>
            ) : (
              <button
                onClick={handleStartForge}
                className="px-6 py-2.5 rounded-lg bg-gradient-to-r from-[#D4AF37] via-[#8B5CF6] to-[#60A5FA] text-white font-extrabold text-xs flex items-center gap-2 shadow-lg hover:brightness-110 transition-all"
              >
                <Sparkles className="w-4 h-4 text-[#FFFDF8]" /> Forge Website Now
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
};
