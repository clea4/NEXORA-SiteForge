/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useApp } from '../../context/AppContext.tsx';
import { Project, ViewportMode } from '../../types/schema.ts';
import { X, Monitor, Tablet, Smartphone, Sparkles, ArrowRight } from 'lucide-react';
import { CanvasSection } from '../editor/CanvasSection.tsx';

export const TemplatePreviewModal: React.FC = () => {
  const {
    isTemplatePreviewOpen,
    setIsTemplatePreviewOpen,
    previewTemplate,
    createProjectFromTemplate,
    openProject
  } = useApp();

  const [mode, setMode] = useState<ViewportMode>('desktop');
  const [activePageIdx, setActivePageIdx] = useState(0);

  if (!isTemplatePreviewOpen || !previewTemplate) return null;

  const activePage = previewTemplate.pages[activePageIdx] || previewTemplate.pages[0];

  const handleUseTemplate = async () => {
    const cloned = await createProjectFromTemplate(previewTemplate);
    setIsTemplatePreviewOpen(false);
    openProject(cloned, 'editor');
  };

  const getContainerWidth = () => {
    switch (mode) {
      case 'mobile':
        return 'w-[375px] rounded-[32px] border-[4px] border-[#252B42] shadow-2xl';
      case 'tablet':
        return 'w-[768px] rounded-[20px] border-[4px] border-[#22283D] shadow-2xl';
      case 'desktop':
      default:
        return 'w-full max-w-5xl rounded-xl border border-white/10 shadow-2xl';
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/85 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-6xl overflow-hidden rounded-2xl border border-white/10 bg-[#080B16] shadow-2xl flex flex-col h-[90vh]">
        {/* Top bar */}
        <div className="h-14 px-6 border-b border-white/10 bg-black/40 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3">
            <div>
              <span className="text-sm font-bold text-white font-display block leading-none">
                {previewTemplate.name}
              </span>
              <span className="text-[10px] text-slate-400 font-mono mt-0.5 block">
                {previewTemplate.industry} · Starter Template
              </span>
            </div>
          </div>

          {/* Viewport switch */}
          <div className="flex items-center p-1 rounded-lg bg-white/5 border border-white/10">
            <button
              onClick={() => setMode('desktop')}
              className={`p-1.5 rounded ${mode === 'desktop' ? 'bg-white/15 text-white' : 'text-slate-400'}`}
            >
              <Monitor className="w-4 h-4" />
            </button>
            <button
              onClick={() => setMode('tablet')}
              className={`p-1.5 rounded ${mode === 'tablet' ? 'bg-white/15 text-white' : 'text-slate-400'}`}
            >
              <Tablet className="w-4 h-4" />
            </button>
            <button
              onClick={() => setMode('mobile')}
              className={`p-1.5 rounded ${mode === 'mobile' ? 'bg-white/15 text-white' : 'text-slate-400'}`}
            >
              <Smartphone className="w-4 h-4" />
            </button>
          </div>

          {/* Action button */}
          <div className="flex items-center gap-3">
            <button
              onClick={handleUseTemplate}
              className="px-4 py-2 rounded-lg bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow hover:brightness-110 transition-all"
            >
              <Sparkles className="w-3.5 h-3.5" /> Use This Template
            </button>
            <button
              onClick={() => setIsTemplatePreviewOpen(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Preview Viewport Canvas */}
        <div className="flex-1 overflow-y-auto bg-[#04060B] p-6 flex justify-center">
          <div
            className={`${getContainerWidth()} overflow-hidden my-auto`}
            style={{
              backgroundColor: previewTemplate.settings.theme.colors.background,
              fontFamily: previewTemplate.settings.theme.fontFamily
            }}
          >
            {activePage.sections.map(section => (
              <CanvasSection
                key={section.id}
                section={section}
                project={previewTemplate}
                isSelected={false}
                isFirst={false}
                isLast={false}
                onSelect={() => {}}
                onMoveUp={() => {}}
                onMoveDown={() => {}}
                onDuplicate={() => {}}
                onDelete={() => {}}
                onUpdateContent={() => {}}
                onAddSectionBelow={() => {}}
              />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
