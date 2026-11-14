/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { useApp } from '../../context/AppContext.tsx';
import { CanvasSection } from './CanvasSection.tsx';
import { Plus, Layout } from 'lucide-react';

export const Canvas: React.FC = () => {
  const {
    currentProject,
    activePage,
    selectedSectionId,
    setSelectedSectionId,
    viewportMode,
    moveSection,
    duplicateSection,
    removeSection,
    updateSection,
    addSection,
    regenerateSection,
    isRegeneratingSectionId
  } = useApp();

  if (!currentProject || !activePage) {
    return (
      <div className="flex-1 flex items-center justify-center bg-[#05070D] p-8 text-slate-500">
        No active project or page selected.
      </div>
    );
  }

  const sections = activePage.sections || [];

  const getViewportContainerClass = () => {
    switch (viewportMode) {
      case 'mobile':
        return 'w-[375px] min-h-[720px] my-6 rounded-[36px] border-[6px] border-[#22293F] shadow-[0_25px_60px_-15px_rgba(0,0,0,0.8)] overflow-hidden transition-all duration-300';
      case 'tablet':
        return 'w-[768px] min-h-[900px] my-6 rounded-[24px] border-[6px] border-[#1E253A] shadow-[0_25px_60px_-15px_rgba(0,0,0,0.8)] overflow-hidden transition-all duration-300';
      case 'desktop':
      default:
        return 'w-full max-w-6xl my-4 rounded-xl border border-white/10 shadow-2xl overflow-hidden transition-all duration-300';
    }
  };

  return (
    <div
      onClick={() => setSelectedSectionId(null)}
      className="flex-1 overflow-y-auto bg-[#05070E] flex flex-col items-center p-4 relative select-text"
      style={{
        backgroundImage: 'radial-gradient(circle at 50% 0%, rgba(139, 92, 246, 0.05) 0%, transparent 60%)'
      }}
    >
      {/* Device Frame Viewport Container */}
      <div
        className={getViewportContainerClass()}
        style={{
          backgroundColor: currentProject.settings.theme.colors.background,
          fontFamily: currentProject.settings.theme.fontFamily || 'Plus Jakarta Sans'
        }}
      >
        {/* Mobile speaker notch simulation */}
        {viewportMode === 'mobile' && (
          <div className="w-full bg-[#181D2E] py-2 flex justify-center items-center border-b border-white/5">
            <div className="w-16 h-1 rounded-full bg-slate-600" />
          </div>
        )}

        {sections.length === 0 ? (
          <div className="py-24 px-6 text-center space-y-4">
            <div className="w-12 h-12 rounded-xl bg-white/5 mx-auto flex items-center justify-center text-slate-400">
              <Layout className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-bold text-white">This page is currently empty</h3>
              <p className="text-xs text-slate-400 mt-1 max-w-sm mx-auto">
                Add sections using the left component sidebar or click the button below to insert a Hero section.
              </p>
            </div>
            <button
              onClick={() => addSection('hero')}
              className="px-4 py-2 rounded-lg bg-[#D4AF37] text-slate-950 font-bold text-xs inline-flex items-center gap-1.5 shadow"
            >
              <Plus className="w-3.5 h-3.5" /> Insert Hero Section
            </button>
          </div>
        ) : (
          sections.map((section, idx) => (
            <CanvasSection
              key={section.id}
              section={section}
              project={currentProject}
              isSelected={selectedSectionId === section.id}
              isFirst={idx === 0}
              isLast={idx === sections.length - 1}
              isRegenerating={isRegeneratingSectionId === section.id}
              onSelect={() => setSelectedSectionId(section.id)}
              onMoveUp={() => moveSection(section.id, 'up')}
              onMoveDown={() => moveSection(section.id, 'down')}
              onDuplicate={() => duplicateSection(section.id)}
              onDelete={() => removeSection(section.id)}
              onRegenerate={() => regenerateSection(section.id)}
              onUpdateContent={(field, val) => {
                updateSection(section.id, {
                  content: { ...section.content, [field]: val }
                });
              }}
              onAddSectionBelow={() => addSection('features', idx + 1)}
            />
          ))
        )}
      </div>
    </div>
  );
};
