/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import JSZip from 'jszip';
import {
  Project,
  ProjectSourceFile,
  CodeVersionSnapshot,
  SandboxCompileResult,
  ViewportMode
} from '../../types/schema.ts';
import {
  Code2,
  Eye,
  Sparkles,
  FileCode,
  FolderTree,
  History,
  Undo2,
  Download,
  RefreshCw,
  CheckCircle2,
  AlertTriangle,
  Send,
  Loader2,
  Monitor,
  Tablet,
  Smartphone,
  ShieldCheck,
  Rocket,
  Save,
  Plus,
  Copy,
  Check,
  Layers
} from 'lucide-react';

interface SandboxedCodeStudioProps {
  project: Project;
  viewportMode: ViewportMode;
  setViewportMode: (mode: ViewportMode) => void;
  onProjectUpdated: (updatedProject: Project) => void;
  onSwitchToVisualCanvas?: () => void;
  showToast: (message: string, type?: 'success' | 'error' | 'info') => void;
}

export const SandboxedCodeStudio: React.FC<SandboxedCodeStudioProps> = ({
  project,
  viewportMode,
  setViewportMode,
  onProjectUpdated,
  onSwitchToVisualCanvas,
  showToast
}) => {
  const [activeStudioTab, setActiveStudioTab] = useState<'preview' | 'code' | 'versions' | 'ownership'>('preview');
  const [selectedFilePath, setSelectedFilePath] = useState<string>('src/App.tsx');
  const [editorContent, setEditorContent] = useState<string>('');
  const [isDirty, setIsDirty] = useState<boolean>(false);
  const [compileResult, setCompileResult] = useState<SandboxCompileResult | null>(null);
  const [isCompiling, setIsCompiling] = useState<boolean>(false);
  const [runtimeError, setRuntimeError] = useState<{ message: string; stack?: string } | null>(null);
  const [sandboxKey, setSandboxKey] = useState<number>(1);

  // Conversational AI editing state
  const [editInstruction, setEditInstruction] = useState<string>('');
  const [isApplyingAiEdit, setIsApplyingAiEdit] = useState<boolean>(false);
  const [aiEditProgress, setAiEditProgress] = useState<string>('');
  const [aiEditError, setAiEditError] = useState<string | null>(null);

  // New file modal state
  const [isAddingFile, setIsAddingFile] = useState<boolean>(false);
  const [newFilePathInput, setNewFilePathInput] = useState<string>('src/components/CustomBanner.tsx');
  const [copiedFile, setCopiedFile] = useState<boolean>(false);
  const [isDownloadingZip, setIsDownloadingZip] = useState<boolean>(false);

  const chatEndRef = useRef<HTMLDivElement | null>(null);

  const getAuthHeaders = useCallback((): Record<string, string> => {
    const headers: Record<string, string> = { 'Content-Type': 'application/json' };
    const token = typeof window !== 'undefined' ? localStorage.getItem('nexora_session_token') : null;
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
      headers['x-session-token'] = token;
    }
    return headers;
  }, []);

  // Compile project files via server esbuild sandbox bundler
  const compileProjectPreview = useCallback(
    async (targetProject: Project) => {
      setIsCompiling(true);
      setRuntimeError(null);
      try {
        // First try project-bound compile if saved on server
        if (
          targetProject.id &&
          !targetProject.id.startsWith('template-') &&
          !targetProject.id.startsWith('demo-sandbox-') &&
          (!targetProject.files || targetProject.files.length === 0)
        ) {
          const res = await fetch(`/api/projects/${targetProject.id}/code/compile`, {
            method: 'POST',
            headers: getAuthHeaders()
          });
          if (res.ok) {
            const data = await res.json();
            if (data.project) {
              onProjectUpdated(data.project);
            }
            if (data.compileResult) {
              setCompileResult(data.compileResult);
              setIsCompiling(false);
              return;
            }
          }
        }

        // Otherwise compile directly from files array
        if (targetProject.files && targetProject.files.length > 0) {
          const res = await fetch('/api/code-projects/compile', {
            method: 'POST',
            headers: getAuthHeaders(),
            body: JSON.stringify({
              files: targetProject.files,
              projectName: targetProject.name
            })
          });
          if (res.ok) {
            const data = await res.json();
            setCompileResult(data.compileResult);
          }
        }
      } catch (err) {
        console.error('Sandbox compilation error:', err);
      } finally {
        setIsCompiling(false);
      }
    },
    [getAuthHeaders, onProjectUpdated]
  );

  // Trigger initial compile when project changes
  useEffect(() => {
    compileProjectPreview(project);
  }, [project.id, project.updatedAt]);

  // Synchronize selected file editor content when project files or selectedFilePath change
  useEffect(() => {
    const files = project.files || [];
    if (files.length === 0) return;
    const found = files.find(f => f.path === selectedFilePath) || files.find(f => f.path === 'src/App.tsx') || files[0];
    if (found) {
      setSelectedFilePath(found.path);
      setEditorContent(found.content);
      setIsDirty(false);
    }
  }, [project.files, selectedFilePath]);

  // Listen for runtime error postMessages from the isolated <iframe sandbox="allow-scripts">
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (!event.data || typeof event.data !== 'object') return;
      if (event.data.type === 'SITEFORGE_SANDBOX_RUNTIME_ERROR') {
        setRuntimeError({
          message: event.data.message || 'Runtime error inside sandboxed preview',
          stack: event.data.stack
        });
      } else if (event.data.type === 'SITEFORGE_SANDBOX_MOUNTED') {
        setRuntimeError(null);
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  // Save manual edits to the currently selected source file
  const handleSaveFileEdit = async () => {
    if (!project) return;
    setIsCompiling(true);
    try {
      const res = await fetch(`/api/projects/${project.id}/code/file`, {
        method: 'PUT',
        headers: getAuthHeaders(),
        body: JSON.stringify({
          path: selectedFilePath,
          content: editorContent,
          recordVersion: true
        })
      });

      if (res.ok) {
        const data = await res.json();
        if (data.project) onProjectUpdated(data.project);
        if (data.compileResult) setCompileResult(data.compileResult);
        setIsDirty(false);
        showToast(`Saved & recompiled ${selectedFilePath}`, 'success');
      } else {
        // Local update fallback for unauthenticated demo projects
        const now = new Date().toISOString();
        const updatedFiles: ProjectSourceFile[] = (project.files || []).map(f =>
          f.path === selectedFilePath ? { ...f, content: editorContent, updatedAt: now } : f
        );
        const updatedProject: Project = {
          ...project,
          files: updatedFiles,
          updatedAt: now
        };
        onProjectUpdated(updatedProject);
        await compileProjectPreview(updatedProject);
        setIsDirty(false);
        showToast(`Updated ${selectedFilePath} in preview`, 'success');
      }
    } catch (err) {
      showToast('Failed to save file edit', 'error');
    } finally {
      setIsCompiling(false);
    }
  };

  // Create a new file in the project
  const handleCreateNewFile = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPath = newFilePathInput.trim().replace(/^\/+/, '');
    if (!cleanPath) return;

    const componentName =
      cleanPath
        .split('/')
        .pop()
        ?.replace(/\.\w+$/, '')
        .replace(/[^a-zA-Z0-9]/g, '') || 'NewComponent';

    const starterContent = cleanPath.endsWith('.tsx')
      ? `import React from 'react';\n\nexport const ${componentName}: React.FC = () => {\n  return (\n    <div className="p-6 rounded-2xl border border-[#D4AF37]/30 bg-[#1A1130] text-white">\n      <h3 className="text-lg font-bold font-serif">${componentName}</h3>\n    </div>\n  );\n};\n`
      : `// ${cleanPath}\nexport {};\n`;

    setIsAddingFile(false);
    setSelectedFilePath(cleanPath);
    setEditorContent(starterContent);

    const res = await fetch(`/api/projects/${project.id}/code/file`, {
      method: 'PUT',
      headers: getAuthHeaders(),
      body: JSON.stringify({
        path: cleanPath,
        content: starterContent,
        recordVersion: true
      })
    });
    if (res.ok) {
      const data = await res.json();
      if (data.project) onProjectUpdated(data.project);
      if (data.compileResult) setCompileResult(data.compileResult);
      showToast(`Created ${cleanPath}`, 'success');
    }
  };

  // Conversational AI Editing Handler
  const handleSendAiEdit = async (e?: React.FormEvent, presetPrompt?: string) => {
    if (e) e.preventDefault();
    const instruction = (presetPrompt ?? editInstruction).trim();
    if (!instruction) return;

    setAiEditError(null);
    setIsApplyingAiEdit(true);
    setAiEditProgress('Analyzing project files and applying requested changes...');

    try {
      const res = await fetch(`/api/projects/${project.id}/code/edit`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ instruction })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to apply AI code modification.');
      }

      if (data.project) {
        onProjectUpdated(data.project);
      }
      if (data.compileResult) {
        setCompileResult(data.compileResult);
      }
      setEditInstruction('');
      setSandboxKey(prev => prev + 1);
      showToast(`AI updated ${data.newVersion?.changedFiles?.length || 1} file(s)`, 'success');
      setTimeout(() => {
        chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
      }, 100);
    } catch (err: any) {
      setAiEditError(err.message || 'Could not apply AI edit.');
      showToast('AI code edit encountered an error', 'error');
    } finally {
      setIsApplyingAiEdit(false);
      setAiEditProgress('');
    }
  };

  // Restore a specific version snapshot or undo last code change
  const handleRestoreVersion = async (versionId?: string) => {
    setIsCompiling(true);
    try {
      const res = await fetch(`/api/projects/${project.id}/code/restore-version`, {
        method: 'POST',
        headers: getAuthHeaders(),
        body: JSON.stringify({ versionId })
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Failed to restore version');
      }
      if (data.project) {
        onProjectUpdated(data.project);
      }
      if (data.compileResult) {
        setCompileResult(data.compileResult);
      }
      setSandboxKey(prev => prev + 1);
      showToast(`Restored to ${data.restoredVersion?.label || 'previous version'}`, 'success');
    } catch (err: any) {
      showToast(err.message || 'Could not restore version', 'error');
    } finally {
      setIsCompiling(false);
    }
  };

  // Download full runnable React + TypeScript + Tailwind source code as .ZIP
  const handleDownloadSourceZip = async () => {
    setIsDownloadingZip(true);
    try {
      const zip = new JSZip();
      const files = project.files || [];
      files.forEach(file => {
        zip.file(file.path.replace(/^\/+/, ''), file.content);
      });
      zip.file('nexora-blueprint.json', JSON.stringify(project, null, 2));

      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${project.slug || 'siteforge-app'}-react-ts-source.zip`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      showToast(`Downloaded "${project.name}" full source code (.ZIP)`, 'success');
    } catch (err) {
      console.error('ZIP export error:', err);
      showToast('Failed to generate source ZIP archive', 'error');
    } finally {
      setIsDownloadingZip(false);
    }
  };

  const files = project.files || [];
  const versions = project.codeVersions || [];
  const chatHistory = project.aiChatHistory || [];

  const viewportWidthClass =
    viewportMode === 'mobile'
      ? 'w-[375px] max-w-full'
      : viewportMode === 'tablet'
        ? 'w-[768px] max-w-full'
        : 'w-full';

  return (
    <div className="flex-1 flex overflow-hidden bg-[#060812] text-slate-100">
      {/* LEFT / CENTER WORKSPACE: Sandboxed Preview, Code Editor, Version History, Ownership */}
      <div className="flex-1 flex flex-col overflow-hidden">
        {/* Sub-Toolbar */}
        <div className="h-12 px-4 border-b border-white/10 bg-[#0B0F23] flex items-center justify-between gap-3 shrink-0">
          {/* Mode Tabs */}
          <div className="flex items-center gap-1.5 bg-black/40 p-1 rounded-xl border border-white/10">
            <button
              onClick={() => setActiveStudioTab('preview')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                activeStudioTab === 'preview'
                  ? 'bg-[#D4AF37] text-slate-950 shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Eye className="w-3.5 h-3.5" />
              <span>Live Sandbox Preview</span>
            </button>

            <button
              onClick={() => setActiveStudioTab('code')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                activeStudioTab === 'code'
                  ? 'bg-[#D4AF37] text-slate-950 shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>Source Files ({files.length})</span>
            </button>

            <button
              onClick={() => setActiveStudioTab('versions')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                activeStudioTab === 'versions'
                  ? 'bg-[#D4AF37] text-slate-950 shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <History className="w-3.5 h-3.5" />
              <span>History ({versions.length})</span>
            </button>

            <button
              onClick={() => setActiveStudioTab('ownership')}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer ${
                activeStudioTab === 'ownership'
                  ? 'bg-[#D4AF37] text-slate-950 shadow'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              <Rocket className="w-3.5 h-3.5" />
              <span className="hidden md:inline">Ownership & Deploy</span>
            </button>
          </div>

          {/* Center: Responsive Viewport Controls + Sandbox Security Status */}
          <div className="hidden xl:flex items-center gap-3">
            <div className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-[11px] text-emerald-300 font-mono">
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
              <span>Isolated Sandbox (allow-scripts · null origin)</span>
            </div>

            <div className="flex items-center p-0.5 rounded-lg bg-black/50 border border-white/10">
              <button
                onClick={() => setViewportMode('desktop')}
                className={`p-1.5 rounded ${viewportMode === 'desktop' ? 'bg-white/15 text-white' : 'text-slate-400 hover:text-white'}`}
                title="Desktop Preview"
              >
                <Monitor className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setViewportMode('tablet')}
                className={`p-1.5 rounded ${viewportMode === 'tablet' ? 'bg-white/15 text-white' : 'text-slate-400 hover:text-white'}`}
                title="Tablet Preview (768px)"
              >
                <Tablet className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={() => setViewportMode('mobile')}
                className={`p-1.5 rounded ${viewportMode === 'mobile' ? 'bg-white/15 text-white' : 'text-slate-400 hover:text-white'}`}
                title="Mobile Preview (375px)"
              >
                <Smartphone className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Right Quick Actions: Undo, Reload, Visual Canvas Switch, ZIP Export */}
          <div className="flex items-center gap-2">
            {versions.length >= 2 && (
              <button
                onClick={() => handleRestoreVersion()}
                disabled={isCompiling}
                className="px-2.5 py-1.5 rounded-lg border border-white/15 bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-200 flex items-center gap-1 cursor-pointer"
                title="Undo last code change and restore previous version"
              >
                <Undo2 className="w-3.5 h-3.5 text-[#D4AF37]" />
                <span className="hidden sm:inline">Undo Edit</span>
              </button>
            )}

            <button
              onClick={() => {
                setSandboxKey(prev => prev + 1);
                compileProjectPreview(project);
              }}
              className="p-1.5 rounded-lg border border-white/10 bg-white/5 hover:bg-white/10 text-slate-300 hover:text-white cursor-pointer"
              title="Recompile & Refresh Sandbox Preview"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isCompiling ? 'animate-spin text-[#D4AF37]' : ''}`} />
            </button>

            {onSwitchToVisualCanvas && (
              <button
                onClick={onSwitchToVisualCanvas}
                className="px-2.5 py-1.5 rounded-lg border border-purple-500/30 bg-purple-500/10 hover:bg-purple-500/20 text-purple-200 text-xs font-semibold hidden md:flex items-center gap-1.5 cursor-pointer"
                title="Switch to Section Block Editor"
              >
                <Layers className="w-3.5 h-3.5 text-purple-400" />
                <span>Section Blocks</span>
              </button>
            )}

            <button
              onClick={handleDownloadSourceZip}
              disabled={isDownloadingZip}
              className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-slate-950 font-extrabold text-xs flex items-center gap-1.5 shadow hover:brightness-110 cursor-pointer"
            >
              {isDownloadingZip ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Download className="w-3.5 h-3.5" />}
              <span className="hidden sm:inline">Download ZIP</span>
            </button>
          </div>
        </div>

        {/* Compilation & Runtime Error Diagnostics Banner */}
        {((compileResult && !compileResult.success && compileResult.errors.length > 0) || runtimeError) && (
          <div className="bg-rose-950/90 border-b border-rose-500/40 px-4 py-3 text-xs text-rose-200 flex items-start justify-between gap-4">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
              <div className="space-y-1">
                <div className="font-bold text-rose-300">
                  {compileResult && !compileResult.success
                    ? `Sandbox Compilation Error (${compileResult.errors.length})`
                    : 'Sandbox Runtime Error Detected'}
                </div>
                {compileResult?.errors?.map((err, i) => (
                  <div key={i} className="font-mono text-[11px] text-rose-200">
                    [{err.file}
                    {err.line ? `:${err.line}:${err.column || 0}` : ''}] {err.message}
                  </div>
                ))}
                {runtimeError && (
                  <div className="font-mono text-[11px] text-rose-200">
                    {runtimeError.message}
                  </div>
                )}
              </div>
            </div>
            <button
              onClick={() => setActiveStudioTab('code')}
              className="px-3 py-1 rounded bg-rose-500/20 border border-rose-400/40 text-rose-200 hover:bg-rose-500/30 font-semibold shrink-0 cursor-pointer"
            >
              Inspect Code
            </button>
          </div>
        )}

        {/* TAB 1: LIVE SANDBOXED PREVIEW */}
        {activeStudioTab === 'preview' && (
          <div className="flex-1 bg-[#05070E] overflow-auto flex flex-col items-center justify-start p-4 md:p-6">
            <div
              className={`${viewportWidthClass} h-full min-h-[580px] rounded-2xl overflow-hidden border border-white/15 shadow-2xl bg-[#0F0A1C] flex flex-col transition-all duration-300`}
            >
              {/* Simulated Browser Address & Status Bar */}
              <div className="h-9 px-4 bg-[#0B0F23] border-b border-white/10 flex items-center justify-between text-[11px] text-slate-400 select-none shrink-0">
                <div className="flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-rose-500/70" />
                  <span className="w-2.5 h-2.5 rounded-full bg-amber-400/70" />
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/70" />
                </div>
                <div className="px-3 py-0.5 rounded-md bg-black/50 border border-white/10 font-mono text-[10px] text-slate-300 flex items-center gap-2">
                  <span className="w-2 h-2 rounded-full bg-emerald-400" />
                  <span>sandbox://{project.slug || 'siteforge-app'}.preview.local</span>
                  <span className="text-[#D4AF37]">({project.projectType === 'web_application' ? 'Web App' : 'Website'})</span>
                </div>
                <div className="font-mono text-[10px] text-slate-500">
                  {viewportMode.toUpperCase()}
                </div>
              </div>

              {/* Isolated Sandboxed Iframe (Notice: ONLY allow-scripts, NEVER allow-same-origin) */}
              <div className="flex-1 relative bg-[#0F0A1C]">
                {isCompiling && (
                  <div className="absolute inset-0 z-20 bg-black/70 backdrop-blur-sm flex items-center justify-center gap-2 text-xs text-[#F3E5AB]">
                    <Loader2 className="w-4 h-4 animate-spin text-[#D4AF37]" />
                    <span>Compiling React + TypeScript + Tailwind bundle...</span>
                  </div>
                )}

                {compileResult?.srcDoc ? (
                  <iframe
                    key={sandboxKey}
                    title={`Sandboxed Live Preview - ${project.name}`}
                    sandbox="allow-scripts"
                    srcDoc={compileResult.srcDoc}
                    className="w-full h-full border-0"
                  />
                ) : (
                  <div className="h-full flex items-center justify-center text-xs text-slate-400 p-8 text-center">
                    Preparing isolated sandbox preview...
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: MULTI-FILE SOURCE CODE EXPLORER & EDITOR */}
        {activeStudioTab === 'code' && (
          <div className="flex-1 flex overflow-hidden">
            {/* File Explorer Tree */}
            <div className="w-64 border-r border-white/10 bg-[#090D1F] flex flex-col justify-between shrink-0 overflow-y-auto">
              <div className="p-3 space-y-2">
                <div className="flex items-center justify-between px-2 py-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                    <FolderTree className="w-3.5 h-3.5 text-[#D4AF37]" />
                    <span>Project Files</span>
                  </span>
                  <button
                    onClick={() => setIsAddingFile(true)}
                    className="p-1 rounded hover:bg-white/10 text-[#F3E5AB] text-xs flex items-center gap-0.5 cursor-pointer"
                    title="Add new source file"
                  >
                    <Plus className="w-3.5 h-3.5" /> New
                  </button>
                </div>

                {isAddingFile && (
                  <form onSubmit={handleCreateNewFile} className="p-2 rounded-lg bg-black/50 border border-[#D4AF37]/40 space-y-2">
                    <input
                      type="text"
                      value={newFilePathInput}
                      onChange={e => setNewFilePathInput(e.target.value)}
                      placeholder="src/components/MyWidget.tsx"
                      className="w-full px-2 py-1 rounded bg-[#080B16] border border-white/15 text-[11px] font-mono text-white focus:outline-none focus:border-[#D4AF37]"
                    />
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setIsAddingFile(false)}
                        className="px-2 py-0.5 text-[10px] text-slate-400 hover:text-white"
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="px-2.5 py-0.5 rounded bg-[#D4AF37] text-slate-950 font-bold text-[10px]"
                      >
                        Create
                      </button>
                    </div>
                  </form>
                )}

                <div className="space-y-0.5">
                  {files.map(file => {
                    const isSelected = file.path === selectedFilePath;
                    return (
                      <button
                        key={file.path}
                        onClick={() => setSelectedFilePath(file.path)}
                        className={`w-full px-2.5 py-2 rounded-lg text-left text-xs font-mono flex items-center justify-between gap-2 transition-all cursor-pointer ${
                          isSelected
                            ? 'bg-[#D4AF37]/20 text-[#F3E5AB] border border-[#D4AF37]/40 font-semibold'
                            : 'text-slate-400 hover:text-white hover:bg-white/5'
                        }`}
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <FileCode className="w-3.5 h-3.5 shrink-0 text-[#D4AF37]" />
                          <span className="truncate">{file.path}</span>
                        </div>
                        <span className="text-[9px] uppercase text-slate-500">{file.language}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="p-3 border-t border-white/10 text-[11px] text-slate-400 space-y-1 bg-black/20">
                <div className="font-semibold text-slate-200 flex items-center gap-1.5">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Editable Source Code</span>
                </div>
                <p>Edit any React/TypeScript file directly and click Save & Compile to update the live preview.</p>
              </div>
            </div>

            {/* Source Code Editor */}
            <div className="flex-1 flex flex-col bg-[#05070E] overflow-hidden">
              <div className="h-10 px-4 border-b border-white/10 bg-black/40 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-[#F3E5AB]">{selectedFilePath}</span>
                  {isDirty && (
                    <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-semibold">
                      Unsaved Changes
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(editorContent);
                      setCopiedFile(true);
                      setTimeout(() => setCopiedFile(false), 1800);
                    }}
                    className="px-2.5 py-1 rounded bg-white/5 hover:bg-white/10 text-xs text-slate-300 flex items-center gap-1 cursor-pointer"
                  >
                    {copiedFile ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedFile ? 'Copied' : 'Copy'}</span>
                  </button>

                  <button
                    onClick={handleSaveFileEdit}
                    disabled={isCompiling}
                    className="px-3 py-1 rounded-lg bg-[#D4AF37] text-slate-950 font-bold text-xs flex items-center gap-1.5 hover:brightness-110 cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>Save & Compile Preview</span>
                  </button>
                </div>
              </div>

              <textarea
                value={editorContent}
                onChange={e => {
                  setEditorContent(e.target.value);
                  setIsDirty(true);
                }}
                spellCheck={false}
                className="flex-1 w-full p-4 bg-[#060812] text-slate-200 font-mono text-xs leading-relaxed focus:outline-none resize-none"
              />
            </div>
          </div>
        )}

        {/* TAB 3: VERSION HISTORY & 1-CLICK RESTORE */}
        {activeStudioTab === 'versions' && (
          <div className="flex-1 overflow-y-auto p-6 max-w-4xl mx-auto w-full space-y-6">
            <div className="flex items-center justify-between border-b border-white/10 pb-4">
              <div>
                <h2 className="text-lg font-bold text-white font-display flex items-center gap-2">
                  <History className="w-5 h-5 text-[#D4AF37]" />
                  <span>Project Version History & Rollback</span>
                </h2>
                <p className="text-xs text-slate-400 mt-0.5">
                  Every AI generation, conversational edit, and source file change creates an immutable snapshot you can restore at any time.
                </p>
              </div>
              {versions.length >= 2 && (
                <button
                  onClick={() => handleRestoreVersion()}
                  className="px-4 py-2 rounded-xl bg-[#D4AF37] text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                >
                  <Undo2 className="w-4 h-4" />
                  <span>Undo Last Change</span>
                </button>
              )}
            </div>

            <div className="space-y-3">
              {[...versions].reverse().map((ver: CodeVersionSnapshot, idx: number) => {
                const isLatest = idx === 0;
                return (
                  <div
                    key={ver.id}
                    className={`p-4 rounded-2xl border transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                      isLatest
                        ? 'border-[#D4AF37]/50 bg-[#D4AF37]/10'
                        : 'border-white/10 bg-[#0B0F23] hover:border-white/20'
                    }`}
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-full bg-black/50 border border-white/15 font-mono text-xs font-bold text-[#F3E5AB]">
                          {ver.label}
                        </span>
                        {isLatest && (
                          <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-bold uppercase">
                            Active Version
                          </span>
                        )}
                        <span className="text-[11px] text-slate-400 font-mono">
                          {new Date(ver.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                        </span>
                      </div>
                      <p className="text-xs text-slate-200">{ver.summary}</p>
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {ver.changedFiles.map(cf => (
                          <span
                            key={cf}
                            className="px-2 py-0.5 rounded bg-white/5 border border-white/10 font-mono text-[10px] text-slate-300"
                          >
                            {cf}
                          </span>
                        ))}
                      </div>
                    </div>

                    {!isLatest && (
                      <button
                        onClick={() => handleRestoreVersion(ver.id)}
                        className="px-3.5 py-2 rounded-xl border border-[#D4AF37]/40 bg-[#D4AF37]/15 hover:bg-[#D4AF37] text-[#F3E5AB] hover:text-slate-950 font-bold text-xs shrink-0 transition-all cursor-pointer"
                      >
                        Restore Snapshot
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 4: PROJECT OWNERSHIP, ZIP SOURCE DOWNLOAD & OPTIONAL SITEFORGE DEPLOYMENT */}
        {activeStudioTab === 'ownership' && (
          <div className="flex-1 overflow-y-auto p-6 max-w-4xl mx-auto w-full space-y-6">
            <div className="p-6 rounded-2xl border border-[#D4AF37]/40 bg-gradient-to-br from-[#131936] to-[#0B0F23] space-y-4">
              <div className="flex items-center justify-between flex-wrap gap-4">
                <div>
                  <span className="text-[11px] font-mono uppercase tracking-widest text-[#D4AF37] block">
                    Step 4 · Full Customer Source Code Ownership
                  </span>
                  <h2 className="text-xl font-bold text-white font-display mt-1">
                    Export Complete React + TypeScript + Tailwind Project (.ZIP)
                  </h2>
                </div>
                <button
                  onClick={handleDownloadSourceZip}
                  disabled={isDownloadingZip}
                  className="px-5 py-3 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-slate-950 font-extrabold text-xs flex items-center gap-2 shadow-xl hover:brightness-110 cursor-pointer"
                >
                  {isDownloadingZip ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
                  <span>Download Source Code (.ZIP)</span>
                </button>
              </div>

              <p className="text-xs text-slate-300 leading-relaxed">
                You retain <strong>100% full ownership and export rights</strong> to every generated component, page, stylesheet, and configuration file. Unzip and run <code className="px-1.5 py-0.5 rounded bg-black/50 text-[#F3E5AB] font-mono">npm install && npm run dev</code> locally or deploy to any hosting provider with zero platform lock-in.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 text-xs">
                <div className="p-3.5 rounded-xl bg-black/30 border border-white/10">
                  <div className="font-bold text-white mb-1">Included Files ({files.length})</div>
                  <div className="text-slate-400 text-[11px]">
                    package.json, vite.config.ts, tsconfig.json, index.html, src/App.tsx, src/pages/*, src/components/*
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-black/30 border border-white/10">
                  <div className="font-bold text-white mb-1">Build & Output</div>
                  <div className="text-slate-400 text-[11px] font-mono">
                    Command: {project.deploymentConfig?.buildCommand || 'npm run build'} · Dir: {project.deploymentConfig?.outputDirectory || 'dist'}
                  </div>
                </div>
                <div className="p-3.5 rounded-xl bg-black/30 border border-white/10">
                  <div className="font-bold text-white mb-1">Optional SiteForge Cloud</div>
                  <div className="text-emerald-300 text-[11px]">
                    Architecture Prepared (siteforge-deploy.json included; external cloud hosting optional)
                  </div>
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* RIGHT SIDEBAR: CONVERSATIONAL AI EDITING PANEL */}
      <aside className="w-80 lg:w-96 border-l border-white/10 bg-[#0B0F23] flex flex-col shrink-0">
        <div className="p-4 border-b border-white/10 bg-[#080B16] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-[#D4AF37]/20 border border-[#D4AF37]/40 flex items-center justify-center text-[#F3E5AB]">
              <Sparkles className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-xs font-bold text-white uppercase tracking-wider font-display">
                AI Code Editor Chat
              </h3>
              <p className="text-[10px] text-slate-400">
                Request iterative updates · Preserves existing files
              </p>
            </div>
          </div>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-white/5 border border-white/10 text-[#F3E5AB]">
            v{versions.length || 1}
          </span>
        </div>

        {/* Chat Messages History */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {chatHistory.length === 0 ? (
            <div className="p-4 rounded-xl border border-white/10 bg-white/[0.02] text-xs text-slate-400 space-y-2">
              <p className="text-slate-200 font-semibold">Conversational AI Editing Ready</p>
              <p>
                Ask SiteForge to add new sections, modify colors, add products to the gallery, or customize the shopping cart and contact form.
              </p>
            </div>
          ) : (
            chatHistory.map(msg => (
              <div
                key={msg.id}
                className={`p-3.5 rounded-2xl text-xs leading-relaxed space-y-2 ${
                  msg.role === 'user'
                    ? 'bg-[#D4AF37]/15 border border-[#D4AF37]/35 text-white ml-4'
                    : 'bg-black/40 border border-white/10 text-slate-200 mr-2'
                }`}
              >
                <div className="flex items-center justify-between text-[10px] text-slate-400 font-mono">
                  <span className="font-bold uppercase text-[#F3E5AB]">
                    {msg.role === 'user' ? 'You' : 'SiteForge AI Architect'}
                  </span>
                  <span>
                    {new Date(msg.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                  </span>
                </div>
                <div className="whitespace-pre-wrap">{msg.content}</div>
                {msg.changedFiles && msg.changedFiles.length > 0 && (
                  <div className="pt-1.5 border-t border-white/10 flex flex-wrap gap-1">
                    {msg.changedFiles.slice(0, 6).map(file => (
                      <button
                        key={file}
                        onClick={() => {
                          setSelectedFilePath(file);
                          setActiveStudioTab('code');
                        }}
                        className="px-2 py-0.5 rounded bg-white/5 hover:bg-white/15 border border-white/10 font-mono text-[10px] text-[#C4B5FD] cursor-pointer"
                      >
                        {file}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ))
          )}

          {isApplyingAiEdit && (
            <div className="p-3.5 rounded-2xl bg-black/50 border border-[#D4AF37]/40 text-xs text-[#F3E5AB] flex items-center gap-2.5">
              <Loader2 className="w-4 h-4 animate-spin text-[#D4AF37] shrink-0" />
              <span>{aiEditProgress || 'Updating project source files...'}</span>
            </div>
          )}

          {aiEditError && (
            <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300">
              {aiEditError}
            </div>
          )}

          <div ref={chatEndRef} />
        </div>

        {/* Quick Edit Suggestion Prompts */}
        <div className="px-4 py-2 border-t border-white/10 bg-black/20 space-y-1.5">
          <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
            Quick Follow-Up Prompts
          </span>
          <div className="flex flex-wrap gap-1.5">
            {[
              'Add a VIP Bridal Floral Couture package to the gallery and homepage',
              'Add a weekly residence subscription showcase banner',
              'Update the contact page with same-day Paris & NYC salon dispatch'
            ].map((chip, i) => (
              <button
                key={i}
                type="button"
                disabled={isApplyingAiEdit}
                onClick={() => handleSendAiEdit(undefined, chip)}
                className="text-left px-2.5 py-1 rounded-lg bg-white/[0.04] hover:bg-[#D4AF37]/15 border border-white/10 hover:border-[#D4AF37]/40 text-[10px] text-slate-300 hover:text-[#F3E5AB] transition-all line-clamp-1 cursor-pointer"
              >
                + {chip}
              </button>
            ))}
          </div>
        </div>

        {/* Conversational Input Box */}
        <form onSubmit={e => handleSendAiEdit(e)} className="p-3 border-t border-white/10 bg-[#080B16] space-y-2">
          <textarea
            rows={2}
            value={editInstruction}
            onChange={e => setEditInstruction(e.target.value)}
            placeholder="Describe changes to apply to your generated project..."
            className="w-full px-3 py-2 rounded-xl bg-black/60 border border-white/15 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-[#D4AF37] resize-none"
          />
          <div className="flex items-center justify-between gap-2">
            {versions.length >= 2 ? (
              <button
                type="button"
                onClick={() => handleRestoreVersion()}
                className="px-2.5 py-1.5 rounded-lg border border-white/10 text-[11px] text-slate-300 hover:text-white flex items-center gap-1 cursor-pointer"
              >
                <Undo2 className="w-3 h-3 text-[#D4AF37]" />
                <span>Undo</span>
              </button>
            ) : (
              <span className="text-[10px] text-slate-500 font-mono">Preserves existing files</span>
            )}

            <button
              type="submit"
              disabled={isApplyingAiEdit || !editInstruction.trim()}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-slate-950 font-extrabold text-xs flex items-center gap-1.5 disabled:opacity-40 hover:brightness-110 transition-all cursor-pointer"
            >
              {isApplyingAiEdit ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
              <span>Apply AI Change</span>
            </button>
          </div>
        </form>
      </aside>
    </div>
  );
};
