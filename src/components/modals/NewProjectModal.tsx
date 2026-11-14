/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useApp } from '../../context/AppContext.tsx';
import { STARTER_TEMPLATES } from '../../data/templates.ts';
import { Sparkles, Layout, Palette, X, ArrowRight, Eye } from 'lucide-react';
import { Project } from '../../types/schema.ts';

export const NewProjectModal: React.FC = () => {
  const {
    isNewProjectModalOpen,
    setIsNewProjectModalOpen,
    setIsAIModalOpen,
    createProjectFromTemplate,
    createBlankProject,
    openProject,
    setPreviewTemplate,
    setIsTemplatePreviewOpen
  } = useApp();

  const [mode, setMode] = useState<'options' | 'templates' | 'blank'>('options');
  const [selectedIndustry, setSelectedIndustry] = useState<string>('All');
  const [blankName, setBlankName] = useState('');
  const [blankIndustry, setBlankIndustry] = useState('Technology Company');

  if (!isNewProjectModalOpen) return null;

  const industries = ['All', ...Array.from(new Set(STARTER_TEMPLATES.map(t => t.industry)))];

  const filteredTemplates = selectedIndustry === 'All'
    ? STARTER_TEMPLATES
    : STARTER_TEMPLATES.filter(t => t.industry === selectedIndustry);

  const handleSelectTemplate = async (template: Project) => {
    const project = await createProjectFromTemplate(template);
    setIsNewProjectModalOpen(false);
    openProject(project, 'editor');
  };

  const handleCreateBlank = async (e: React.FormEvent) => {
    e.preventDefault();
    if (blankName.trim()) {
      const project = await createBlankProject(blankName.trim(), blankIndustry);
      setIsNewProjectModalOpen(false);
      openProject(project, 'editor');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-4xl overflow-hidden rounded-2xl border border-white/10 bg-[#0B0F23] shadow-2xl flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-[#080B16]">
          <div>
            <h2 className="text-base font-bold text-white font-display">Create New Website</h2>
            <p className="text-xs text-slate-400">Choose how you want to start your next digital experience</p>
          </div>
          <button
            onClick={() => setIsNewProjectModalOpen(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto flex-1">
          {mode === 'options' && (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 py-4">
              {/* Option 1: AI Forge */}
              <div
                onClick={() => {
                  setIsNewProjectModalOpen(false);
                  setIsAIModalOpen(true);
                }}
                className="p-6 rounded-2xl border border-[#D4AF37]/40 bg-gradient-to-b from-[#D4AF37]/10 to-transparent hover:border-[#D4AF37] cursor-pointer transition-all flex flex-col justify-between group shadow-lg"
              >
                <div>
                  <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-[#D4AF37] to-[#8B5CF6] flex items-center justify-center text-slate-950 font-bold mb-4 shadow-md">
                    <Sparkles className="w-5 h-5 text-slate-950" />
                  </div>
                  <h3 className="text-lg font-bold text-white font-display mb-1 group-hover:text-[#F3E5AB] transition-colors">
                    AI Website Generator
                  </h3>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    Describe your business idea, style preferences, and pages. Gemini AI will synthesize complete structured copy, layouts, and tokens.
                  </p>
                </div>
                <div className="mt-6 flex items-center gap-1 text-xs font-bold text-[#D4AF37]">
                  <span>Launch Generator</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                </div>
              </div>

              {/* Option 2: Starter Templates */}
              <div
                onClick={() => setMode('templates')}
                className="p-6 rounded-2xl border border-white/10 bg-white/[0.02] hover:bg-white/[0.05] hover:border-white/20 cursor-pointer transition-all flex flex-col justify-between group"
              >
                <div>
                  <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-white font-bold mb-4">
                    <Palette className="w-5 h-5 text-slate-200" />
                  </div>
                  <h3 className="text-lg font-bold text-white font-display mb-1 group-hover:text-[#D4AF37] transition-colors">
                    Starter Templates
                  </h3>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Choose from 10 polished templates across Fashion, Dining, Architecture, SaaS, Real Estate, Education, and Non-profit industries.
                  </p>
                </div>
                <div className="mt-6 flex items-center gap-1 text-xs font-bold text-slate-300 group-hover:text-white">
                  <span>Browse 10 Templates</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                </div>
              </div>

              {/* Option 3: Blank Canvas */}
              <div
                onClick={() => setMode('blank')}
                className="p-6 rounded-2xl border border-white/10 bg-white/[0.02] hover:bg-white/[0.05] hover:border-white/20 cursor-pointer transition-all flex flex-col justify-between group"
              >
                <div>
                  <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-white font-bold mb-4">
                    <Layout className="w-5 h-5 text-slate-200" />
                  </div>
                  <h3 className="text-lg font-bold text-white font-display mb-1 group-hover:text-[#D4AF37] transition-colors">
                    Blank Canvas
                  </h3>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    Start with an empty structure and drag custom component blocks onto the canvas to construct your page from the ground up.
                  </p>
                </div>
                <div className="mt-6 flex items-center gap-1 text-xs font-bold text-slate-300 group-hover:text-white">
                  <span>Start from Scratch</span>
                  <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
                </div>
              </div>
            </div>
          )}

          {/* Mode: Starter Templates Browser */}
          {mode === 'templates' && (
            <div className="space-y-5">
              <div className="flex items-center justify-between">
                <button
                  onClick={() => setMode('options')}
                  className="text-xs font-semibold text-slate-400 hover:text-white"
                >
                  ← Back to Options
                </button>
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-lg">
                  {industries.map(ind => (
                    <button
                      key={ind}
                      onClick={() => setSelectedIndustry(ind)}
                      className={`px-3 py-1 rounded-full text-[11px] whitespace-nowrap transition-colors ${
                        selectedIndustry === ind
                          ? 'bg-[#D4AF37] text-slate-950 font-bold'
                          : 'bg-white/5 text-slate-400 hover:text-white'
                      }`}
                    >
                      {ind}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                {filteredTemplates.map(tpl => (
                  <div
                    key={tpl.id}
                    className="p-4 rounded-xl border border-white/10 bg-white/[0.02] hover:border-[#D4AF37]/50 transition-all flex flex-col justify-between group"
                  >
                    <div>
                      <div className="h-28 rounded-lg mb-3 flex items-center justify-center relative overflow-hidden border border-white/10"
                        style={{ backgroundColor: tpl.settings.theme.colors.background }}>
                        <div className="text-center p-3">
                          <span className="text-[10px] uppercase font-mono tracking-wider block" style={{ color: tpl.settings.theme.colors.accent }}>
                            {tpl.industry}
                          </span>
                          <span className="text-sm font-bold text-white block mt-1">
                            {tpl.name}
                          </span>
                        </div>
                      </div>

                      <h4 className="text-sm font-bold text-white">{tpl.name}</h4>
                      <p className="text-[11px] text-slate-400 mt-1 line-clamp-2">
                        {tpl.description}
                      </p>
                    </div>

                    <div className="mt-4 pt-3 border-t border-white/10 flex items-center justify-between gap-2">
                      <button
                        onClick={() => {
                          setPreviewTemplate(tpl);
                          setIsTemplatePreviewOpen(true);
                        }}
                        className="p-1.5 text-xs text-slate-400 hover:text-white flex items-center gap-1"
                        title="Live Preview"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Preview</span>
                      </button>
                      <button
                        onClick={() => handleSelectTemplate(tpl)}
                        className="px-3 py-1.5 rounded-lg bg-[#D4AF37] text-slate-950 text-xs font-bold shadow hover:brightness-110"
                      >
                        Use Template
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Mode: Blank Canvas Form */}
          {mode === 'blank' && (
            <div className="max-w-md mx-auto py-6 space-y-4">
              <button
                onClick={() => setMode('options')}
                className="text-xs font-semibold text-slate-400 hover:text-white mb-2"
              >
                ← Back to Options
              </button>

              <h3 className="text-lg font-bold text-white font-display">Configure Blank Canvas</h3>

              <form onSubmit={handleCreateBlank} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Website Name
                  </label>
                  <input
                    type="text"
                    value={blankName}
                    onChange={e => setBlankName(e.target.value)}
                    placeholder="e.g. Nexus Studio"
                    autoFocus
                    required
                    className="w-full px-3 py-2 text-sm rounded-lg bg-black/40 border border-white/10 text-white focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-300 mb-1">
                    Industry
                  </label>
                  <select
                    value={blankIndustry}
                    onChange={e => setBlankIndustry(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg bg-black/40 border border-white/10 text-white focus:outline-none focus:border-[#D4AF37]"
                  >
                    {industries.filter(i => i !== 'All').map(ind => (
                      <option key={ind} value={ind} className="bg-slate-900">
                        {ind}
                      </option>
                    ))}
                  </select>
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 rounded-lg bg-[#D4AF37] text-slate-950 font-bold text-xs shadow hover:brightness-110 transition-all"
                >
                  Create & Open Editor
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
