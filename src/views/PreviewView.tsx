/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useApp } from '../context/AppContext.tsx';
import { ArrowLeft, Monitor, Tablet, Smartphone, Download, Eye } from 'lucide-react';
import { CanvasSection } from '../components/editor/CanvasSection.tsx';

export const PreviewView: React.FC = () => {
  const {
    currentProject,
    activePage,
    activePageId,
    switchPage,
    setCurrentView,
    viewportMode,
    setViewportMode,
    setIsExportModalOpen
  } = useApp();

  if (!currentProject || !activePage) {
    return (
      <div className="min-h-screen bg-[#080B16] flex items-center justify-center text-slate-400">
        No active project selected.
      </div>
    );
  }

  const getViewportWidth = () => {
    switch (viewportMode) {
      case 'mobile':
        return 'w-[375px] my-8 rounded-[36px] border-[6px] border-[#252B42] shadow-[0_25px_60px_-15px_rgba(0,0,0,0.8)] overflow-hidden';
      case 'tablet':
        return 'w-[768px] my-8 rounded-[24px] border-[6px] border-[#22283D] shadow-[0_25px_60px_-15px_rgba(0,0,0,0.8)] overflow-hidden';
      case 'desktop':
      default:
        return 'w-full max-w-6xl my-6 rounded-xl border border-white/10 shadow-2xl overflow-hidden';
    }
  };

  return (
    <div className="min-h-screen bg-[#04060B] flex flex-col text-slate-100">
      {/* Top Floating Preview Bar */}
      <header className="h-14 bg-[#080B16]/95 backdrop-blur-md border-b border-white/10 px-6 flex items-center justify-between gap-4 sticky top-0 z-50">
        <div className="flex items-center gap-4">
          <button
            onClick={() => setCurrentView('editor')}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-white transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Return to Editor</span>
          </button>

          <div className="h-4 w-[1px] bg-white/15 hidden sm:block" />

          {/* Page tabs */}
          <div className="flex items-center gap-1 overflow-x-auto max-w-xs sm:max-w-md">
            {currentProject.pages.map(p => (
              <button
                key={p.id}
                onClick={() => switchPage(p.id)}
                className={`px-2.5 py-1 rounded text-xs transition-colors whitespace-nowrap ${
                  p.id === activePageId
                    ? 'bg-[#D4AF37] text-slate-950 font-bold'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {p.title}
              </button>
            ))}
          </div>
        </div>

        {/* Viewport switch */}
        <div className="flex items-center p-1 rounded-lg bg-black/50 border border-white/10">
          <button
            onClick={() => setViewportMode('desktop')}
            className={`p-1.5 rounded ${viewportMode === 'desktop' ? 'bg-white/15 text-white' : 'text-slate-400'}`}
          >
            <Monitor className="w-4 h-4" />
          </button>
          <button
            onClick={() => setViewportMode('tablet')}
            className={`p-1.5 rounded ${viewportMode === 'tablet' ? 'bg-white/15 text-white' : 'text-slate-400'}`}
          >
            <Tablet className="w-4 h-4" />
          </button>
          <button
            onClick={() => setViewportMode('mobile')}
            className={`p-1.5 rounded ${viewportMode === 'mobile' ? 'bg-white/15 text-white' : 'text-slate-400'}`}
          >
            <Smartphone className="w-4 h-4" />
          </button>
        </div>

        <div>
          <button
            onClick={() => setIsExportModalOpen(true)}
            className="px-4 py-1.5 rounded-lg bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Export Code</span>
          </button>
        </div>
      </header>

      {/* Canvas Viewport */}
      <main className="flex-1 overflow-y-auto p-4 flex justify-center bg-[#04060B]">
        <div
          className={`${getViewportWidth()} transition-all duration-300`}
          style={{
            backgroundColor: currentProject.settings.theme.colors.background,
            fontFamily: currentProject.settings.theme.fontFamily
          }}
        >
          {activePage.sections.map(section => (
            <CanvasSection
              key={section.id}
              section={section}
              project={currentProject}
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
      </main>
    </div>
  );
};
