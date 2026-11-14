/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect, useState } from 'react';
import { useApp } from '../context/AppContext.tsx';
import { EditorToolbar } from '../components/editor/EditorToolbar.tsx';
import { LeftSidebar } from '../components/editor/LeftSidebar.tsx';
import { Canvas } from '../components/editor/Canvas.tsx';
import { RightSidebar } from '../components/editor/RightSidebar.tsx';
import { AIAssistantDrawer } from '../components/editor/AIAssistantDrawer.tsx';
import { SandboxedCodeStudio } from '../components/editor/SandboxedCodeStudio.tsx';
import { Code2, Layers, Sparkles } from 'lucide-react';

export const EditorView: React.FC = () => {
  const {
    currentProject,
    updateCurrentProject,
    viewportMode,
    setViewportMode,
    undo,
    redo,
    saveCurrentProject,
    isAssistantDrawerOpen,
    setIsAssistantDrawerOpen,
    showToast
  } = useApp();

  const [editorMode, setEditorMode] = useState<'code_studio' | 'visual_canvas'>(
    currentProject?.files && currentProject.files.length > 0 ? 'code_studio' : 'visual_canvas'
  );

  // Keyboard shortcut listener: Ctrl+Z / Ctrl+Y / Ctrl+S
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'z') {
        if (e.shiftKey) {
          e.preventDefault();
          redo();
        } else {
          e.preventDefault();
          undo();
        }
      } else if ((e.metaKey || e.ctrlKey) && e.key === 'y') {
        e.preventDefault();
        redo();
      } else if ((e.metaKey || e.ctrlKey) && e.key === 's') {
        e.preventDefault();
        saveCurrentProject();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [undo, redo, saveCurrentProject]);

  if (!currentProject) {
    return (
      <div className="min-h-screen bg-[#080B16] flex items-center justify-center text-slate-400">
        No active project loaded.
      </div>
    );
  }

  return (
    <div className="h-screen w-screen flex flex-col bg-[#080B16] text-slate-100 overflow-hidden">
      {/* Top Toolbar */}
      <EditorToolbar />

      {/* Sub-navigation bar switching between Multi-File React/TS Code & Sandbox Studio and Visual Section Canvas */}
      <div className="h-10 bg-[#0A0E1F] border-b border-white/10 px-4 flex items-center justify-between text-xs shrink-0">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setEditorMode('code_studio')}
            className={`px-3 py-1 rounded-lg font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
              editorMode === 'code_studio'
                ? 'bg-[#D4AF37] text-slate-950 shadow'
                : 'bg-white/5 text-slate-300 hover:text-white'
            }`}
          >
            <Code2 className="w-3.5 h-3.5" />
            <span>React + TS Code & Live Sandbox ({currentProject.files?.length || 15} files)</span>
          </button>

          <button
            onClick={() => setEditorMode('visual_canvas')}
            className={`px-3 py-1 rounded-lg font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
              editorMode === 'visual_canvas'
                ? 'bg-[#D4AF37] text-slate-950 shadow'
                : 'bg-white/5 text-slate-300 hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Visual Section Block Editor</span>
          </button>
        </div>

        <div className="hidden md:flex items-center gap-2 text-[11px] text-slate-400">
          <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
          <span>
            Project Type: <strong className="text-[#F3E5AB] uppercase">{currentProject.projectType || 'website'}</strong>
          </span>
        </div>
      </div>

      {/* Main Workspace */}
      {editorMode === 'code_studio' ? (
        <SandboxedCodeStudio
          project={currentProject}
          viewportMode={viewportMode}
          setViewportMode={setViewportMode}
          onProjectUpdated={updated => {
            updateCurrentProject(() => updated, false);
          }}
          onSwitchToVisualCanvas={() => setEditorMode('visual_canvas')}
          showToast={showToast}
        />
      ) : (
        <div className="flex-1 flex overflow-hidden relative">
          {/* Left Sidebar: Pages & Blocks Palette */}
          <LeftSidebar />

          {/* Center Live Canvas */}
          <Canvas />

          {/* Right Sidebar: Contextual Properties & Styling */}
          <RightSidebar />

          {/* Phase 6: AI Website Assistant Drawer */}
          <AIAssistantDrawer
            isOpen={isAssistantDrawerOpen}
            onClose={() => setIsAssistantDrawerOpen(false)}
          />
        </div>
      )}
    </div>
  );
};
