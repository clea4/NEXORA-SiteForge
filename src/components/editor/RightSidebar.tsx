/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { useApp } from '../../context/AppContext.tsx';
import {
  Sliders,
  AlignLeft,
  AlignCenter,
  AlignRight,
  Trash2,
  Copy,
  Sparkles,
  Image as ImageIcon,
  Globe,
  Settings2
} from 'lucide-react';
import { Section } from '../../types/schema.ts';

export const RightSidebar: React.FC = () => {
  const {
    currentProject,
    activePage,
    selectedSectionId,
    updateSection,
    removeSection,
    duplicateSection,
    updateCurrentProject,
    setSelectedSectionId,
    showToast,
    regenerateSection,
    isRegeneratingSectionId,
    openMediaStudio,
    regenerateSectionImage
  } = useApp();

  if (!currentProject || !activePage) return null;

  const selectedSection = activePage.sections.find(s => s.id === selectedSectionId);

  // If no section is selected, show Project & SEO settings
  if (!selectedSection) {
    const seo = currentProject.settings.seo;
    return (
      <aside className="w-80 bg-[#080B16] border-l border-white/10 flex flex-col shrink-0 select-none z-20">
        <div className="p-4 border-b border-white/10 flex items-center justify-between bg-black/40">
          <div className="flex items-center gap-2">
            <Settings2 className="w-4 h-4 text-[#D4AF37]" />
            <span className="text-xs font-bold text-white uppercase tracking-wider">
              Project Settings
            </span>
          </div>
          <span className="text-[10px] text-slate-500 font-mono">Global</span>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          <div className="p-3 rounded-lg border border-white/5 bg-white/[0.02] text-xs text-slate-400">
            Click any section in the canvas to edit its properties, headings, and layout styles.
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Project Name
            </label>
            <input
              type="text"
              value={currentProject.name}
              onChange={e =>
                updateCurrentProject(prev => ({
                  ...prev,
                  name: e.target.value
                }))
              }
              className="w-full px-3 py-2 text-xs rounded bg-white/5 border border-white/10 text-white focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Target Industry
            </label>
            <input
              type="text"
              value={currentProject.industry}
              onChange={e =>
                updateCurrentProject(prev => ({
                  ...prev,
                  industry: e.target.value
                }))
              }
              className="w-full px-3 py-2 text-xs rounded bg-white/5 border border-white/10 text-white focus:outline-none focus:border-[#D4AF37]"
            />
          </div>

          <div className="pt-2 border-t border-white/10">
            <span className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-3">
              SEO & Metadata
            </span>

            <div className="space-y-3">
              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Page Title Tag</label>
                <input
                  type="text"
                  value={seo.title}
                  onChange={e =>
                    updateCurrentProject(prev => ({
                      ...prev,
                      settings: {
                        ...prev.settings,
                        seo: { ...prev.settings.seo, title: e.target.value }
                      }
                    }))
                  }
                  className="w-full px-3 py-1.5 text-xs rounded bg-white/5 border border-white/10 text-white focus:outline-none focus:border-[#D4AF37]"
                />
              </div>

              <div>
                <label className="block text-[11px] text-slate-400 mb-1">Meta Description</label>
                <textarea
                  rows={3}
                  value={seo.description}
                  onChange={e =>
                    updateCurrentProject(prev => ({
                      ...prev,
                      settings: {
                        ...prev.settings,
                        seo: { ...prev.settings.seo, description: e.target.value }
                      }
                    }))
                  }
                  className="w-full px-3 py-1.5 text-xs rounded bg-white/5 border border-white/10 text-white focus:outline-none focus:border-[#D4AF37] resize-none"
                />
              </div>
            </div>
          </div>

          <div className="pt-2 border-t border-white/10">
            <span className="text-xs font-bold text-slate-300 uppercase tracking-wider block mb-2">
              Custom Domain (Simulation)
            </span>
            <div className="flex gap-1.5">
              <input
                type="text"
                placeholder="e.g. www.mybrand.com"
                value={currentProject.settings.customDomain || ''}
                onChange={e =>
                  updateCurrentProject(prev => ({
                    ...prev,
                    settings: {
                      ...prev.settings,
                      customDomain: e.target.value
                    }
                  }))
                }
                className="flex-1 px-3 py-1.5 text-xs rounded bg-white/5 border border-white/10 text-white focus:outline-none"
              />
              <button
                onClick={() => showToast('Domain verified in sandbox simulation', 'success')}
                className="px-2.5 py-1.5 rounded bg-white/10 hover:bg-white/15 text-xs text-slate-200"
              >
                Connect
              </button>
            </div>
          </div>
        </div>
      </aside>
    );
  }

  // Section Properties Editor
  const c = selectedSection.content || {};
  const s = selectedSection.styles || {};

  const handleUpdate = (field: string, value: any) => {
    updateSection(selectedSection.id, {
      content: { ...c, [field]: value }
    });
  };

  const handleStyleUpdate = (styleField: string, value: any) => {
    updateSection(selectedSection.id, {
      styles: { ...s, [styleField]: value }
    });
  };

  return (
    <aside className="w-80 bg-[#080B16] border-l border-white/10 flex flex-col shrink-0 select-none z-20">
      {/* Top Header */}
      <div className="p-4 border-b border-white/10 flex items-center justify-between bg-black/40">
        <div>
          <span className="text-xs font-bold text-white uppercase tracking-wider block">
            {selectedSection.type} Properties
          </span>
          <span className="text-[10px] text-[#D4AF37] font-mono">
            {selectedSection.name}
          </span>
        </div>
        <div className="flex items-center gap-1">
          <button
            onClick={() => duplicateSection(selectedSection.id)}
            title="Duplicate section"
            className="p-1 rounded text-slate-400 hover:text-white"
          >
            <Copy className="w-3.5 h-3.5" />
          </button>
          <button
            onClick={() => removeSection(selectedSection.id)}
            title="Delete section"
            className="p-1 rounded text-rose-400 hover:text-rose-300"
          >
            <Trash2 className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      {/* Settings Form */}
      <div className="flex-1 overflow-y-auto p-4 space-y-5">
        {/* Quick AI Action */}
        <div className="p-3 rounded-xl bg-gradient-to-r from-purple-950/40 via-amber-950/20 to-slate-900 border border-[#D4AF37]/30 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-[#F3E5AB] flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
              AI Section Variations
            </span>
            <span className="text-[9px] uppercase font-mono text-slate-400">Gemini / Smart</span>
          </div>
          <p className="text-[10px] text-slate-300">
            Regenerate headlines, copy, badges, and layout variation without losing surrounding sections.
          </p>
          <button
            onClick={() => regenerateSection(selectedSection.id)}
            disabled={isRegeneratingSectionId === selectedSection.id}
            className="w-full py-2 px-3 rounded-lg bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 shadow hover:brightness-110 disabled:opacity-50 transition-all cursor-pointer"
          >
            <Sparkles className={`w-3.5 h-3.5 ${isRegeneratingSectionId === selectedSection.id ? 'animate-spin' : ''}`} />
            <span>{isRegeneratingSectionId === selectedSection.id ? 'Regenerating...' : 'Regenerate This Section'}</span>
          </button>
        </div>

        {/* SECTION CONTENT FIELDS */}
        <div className="space-y-3">
          <span className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block">
            Content Values
          </span>

          {c.kicker !== undefined && (
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Kicker / Overline</label>
              <input
                type="text"
                value={c.kicker}
                onChange={e => handleUpdate('kicker', e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded bg-white/5 border border-white/10 text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          )}

          {c.title !== undefined && (
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Main Title</label>
              <input
                type="text"
                value={c.title}
                onChange={e => handleUpdate('title', e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded bg-white/5 border border-white/10 text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          )}

          {c.heading !== undefined && (
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Section Heading</label>
              <input
                type="text"
                value={c.heading}
                onChange={e => handleUpdate('heading', e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded bg-white/5 border border-white/10 text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          )}

          {c.subtitle !== undefined && (
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Subtitle / Paragraph</label>
              <textarea
                rows={3}
                value={c.subtitle}
                onChange={e => handleUpdate('subtitle', e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded bg-white/5 border border-white/10 text-white focus:outline-none focus:border-[#D4AF37] resize-none"
              />
            </div>
          )}

          {c.subheading !== undefined && (
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Subheading</label>
              <textarea
                rows={2}
                value={c.subheading}
                onChange={e => handleUpdate('subheading', e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded bg-white/5 border border-white/10 text-white focus:outline-none focus:border-[#D4AF37] resize-none"
              />
            </div>
          )}

          {c.primaryCta !== undefined && (
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Primary Button Label</label>
              <input
                type="text"
                value={c.primaryCta}
                onChange={e => handleUpdate('primaryCta', e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded bg-white/5 border border-white/10 text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          )}

          {c.buttonText !== undefined && (
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Action Button Text</label>
              <input
                type="text"
                value={c.buttonText}
                onChange={e => handleUpdate('buttonText', e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded bg-white/5 border border-white/10 text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          )}

          {c.badge !== undefined && (
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Trust Badge / Guarantee</label>
              <input
                type="text"
                value={c.badge}
                onChange={e => handleUpdate('badge', e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded bg-white/5 border border-white/10 text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          )}

          {c.quote !== undefined && (
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Testimonial Quote</label>
              <textarea
                rows={3}
                value={c.quote}
                onChange={e => handleUpdate('quote', e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded bg-white/5 border border-white/10 text-white focus:outline-none focus:border-[#D4AF37] resize-none"
              />
            </div>
          )}

          {c.author !== undefined && (
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Author Name</label>
              <input
                type="text"
                value={c.author}
                onChange={e => handleUpdate('author', e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded bg-white/5 border border-white/10 text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          )}

          {c.role !== undefined && (
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Author Role & Title</label>
              <input
                type="text"
                value={c.role}
                onChange={e => handleUpdate('role', e.target.value)}
                className="w-full px-3 py-1.5 text-xs rounded bg-white/5 border border-white/10 text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          )}
        </div>

        {/* IMAGE & VISUAL ASSETS */}
        {(selectedSection.type === 'hero' || selectedSection.type === 'showcase' || Boolean(c.imageUrl)) && (
          <div className="pt-3 border-t border-white/10 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block">
                Visual & Media Asset
              </span>
              <button
                onClick={() => openMediaStudio({ sectionId: selectedSection.id, field: 'imageUrl' })}
                className="text-[10px] text-[#D4AF37] hover:underline flex items-center gap-1 font-semibold"
              >
                <Sparkles className="w-3 h-3" /> Media Studio
              </button>
            </div>

            {c.imageUrl ? (
              <div className="space-y-2">
                <div className="relative rounded-lg overflow-hidden border border-white/15 aspect-[16/9] bg-black/40">
                  <img src={c.imageUrl} alt={c.imageAlt || 'Section asset'} className="w-full h-full object-cover" />
                </div>
                <div className="flex gap-2">
                  <button
                    onClick={() => openMediaStudio({ sectionId: selectedSection.id, field: 'imageUrl' })}
                    className="flex-1 py-1.5 px-2 rounded bg-white/10 hover:bg-white/15 text-xs text-white font-medium flex items-center justify-center gap-1.5 transition-colors"
                  >
                    <ImageIcon className="w-3.5 h-3.5 text-[#D4AF37]" />
                    Replace
                  </button>
                  <button
                    onClick={() => regenerateSectionImage(selectedSection.id)}
                    className="py-1.5 px-3 rounded bg-purple-500/20 hover:bg-purple-500/30 text-xs text-purple-200 border border-purple-500/30 flex items-center gap-1 transition-colors"
                    title="Regenerate with AI"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                    Regenerate
                  </button>
                </div>
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1">Image Alt Text (SEO)</label>
                  <input
                    type="text"
                    value={c.imageAlt || ''}
                    onChange={e => handleUpdate('imageAlt', e.target.value)}
                    placeholder="Descriptive image text"
                    className="w-full px-2.5 py-1 text-xs rounded bg-white/5 border border-white/10 text-white focus:outline-none focus:border-[#D4AF37]"
                  />
                </div>
              </div>
            ) : (
              <button
                onClick={() => openMediaStudio({ sectionId: selectedSection.id, field: 'imageUrl' })}
                className="w-full py-3 px-3 rounded-lg border border-dashed border-[#D4AF37]/40 bg-[#D4AF37]/5 hover:bg-[#D4AF37]/10 text-[#F3E5AB] text-xs font-semibold flex items-center justify-center gap-2 transition-all"
              >
                <ImageIcon className="w-4 h-4 text-[#D4AF37]" />
                Add Image / AI Generate
              </button>
            )}
          </div>
        )}

        {/* SECTION STYLING */}
        <div className="pt-3 border-t border-white/10 space-y-3">
          <span className="text-[11px] font-bold text-slate-300 uppercase tracking-wider block">
            Layout & Alignment
          </span>

          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Text Alignment</label>
            <div className="grid grid-cols-3 gap-1.5 bg-black/40 p-1 rounded-lg border border-white/10">
              <button
                onClick={() => handleStyleUpdate('alignment', 'left')}
                className={`py-1 rounded flex justify-center ${s.alignment === 'left' ? 'bg-white/20 text-white' : 'text-slate-400 hover:text-white'}`}
              >
                <AlignLeft className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => handleStyleUpdate('alignment', 'center')}
                className={`py-1 rounded flex justify-center ${s.alignment === 'center' ? 'bg-white/20 text-white' : 'text-slate-400 hover:text-white'}`}
              >
                <AlignCenter className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => handleStyleUpdate('alignment', 'right')}
                className={`py-1 rounded flex justify-center ${s.alignment === 'right' ? 'bg-white/20 text-white' : 'text-slate-400 hover:text-white'}`}
              >
                <AlignRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Vertical Padding</label>
            <div className="grid grid-cols-3 gap-1.5">
              {(['compact', 'normal', 'spacious'] as const).map(p => (
                <button
                  key={p}
                  onClick={() => handleStyleUpdate('paddingY', p)}
                  className={`py-1 text-[10px] font-mono uppercase rounded border ${
                    (s.paddingY || 'normal') === p
                      ? 'border-[#D4AF37] bg-[#D4AF37]/20 text-white'
                      : 'border-white/10 bg-white/[0.02] text-slate-400 hover:text-white'
                  }`}
                >
                  {p}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-[11px] text-slate-400 mb-1">Background Surface</label>
            <div className="grid grid-cols-4 gap-1.5">
              {[
                { label: 'Deep Base', val: currentProject.settings.theme.colors.background },
                { label: 'Surface', val: currentProject.settings.theme.colors.surface },
                { label: 'Dark Navy', val: '#0B0F23' },
                { label: 'Pitch Black', val: '#05070D' }
              ].map((color, idx) => (
                <button
                  key={idx}
                  onClick={() => handleStyleUpdate('background', color.val)}
                  className="h-7 rounded border border-white/20 transition-transform hover:scale-105"
                  style={{ backgroundColor: color.val }}
                  title={color.label}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
};
