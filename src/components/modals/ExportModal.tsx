/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { useApp } from '../../context/AppContext.tsx';
import { Download, FileCode, Check, Copy, X, Terminal, Globe, ExternalLink, Loader2 } from 'lucide-react';
import JSZip from 'jszip';

export const ExportModal: React.FC = () => {
  const { isExportModalOpen, setIsExportModalOpen, currentProject, showToast } = useApp();
  const [files, setFiles] = useState<Record<string, string>>({});
  const [selectedFile, setSelectedFile] = useState<string>('index.html');
  const [isLoading, setIsLoading] = useState(false);
  const [isZipping, setIsZipping] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (isExportModalOpen && currentProject) {
      setIsLoading(true);
      const token = typeof window !== 'undefined' ? localStorage.getItem('nexora_session_token') : null;
      fetch(`/api/projects/${currentProject.id}/export`, {
        method: 'POST',
        headers: token ? { Authorization: `Bearer ${token}`, 'x-session-token': token } : {}
      })
        .then(res => res.json())
        .then(data => {
          if (data.files) {
            setFiles(data.files);
            const defaultKey = Object.keys(data.files).includes('index.html') ? 'index.html' : Object.keys(data.files)[0];
            setSelectedFile(defaultKey);
          }
        })
        .catch(err => {
          console.error('Export fetch error:', err);
          showToast('Failed to prepare export bundle', 'error');
        })
        .finally(() => setIsLoading(false));
    }
  }, [isExportModalOpen, currentProject]);

  if (!isExportModalOpen || !currentProject) return null;

  const handleCopyCode = () => {
    const code = files[selectedFile] || '';
    navigator.clipboard.writeText(code);
    setCopied(true);
    showToast(`Copied ${selectedFile} to clipboard`, 'success');
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadZip = async () => {
    if (Object.keys(files).length === 0) return;
    setIsZipping(true);
    try {
      const zip = new JSZip();
      Object.entries(files).forEach(([filename, content]) => {
        if (filename.startsWith('assets/images/')) {
          zip.file(filename, content, { base64: true });
        } else {
          zip.file(filename, content);
        }
      });

      const blob = await zip.generateAsync({ type: 'blob' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `${currentProject.slug || 'nexora-website'}-export.zip`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      showToast('Downloaded website ZIP successfully', 'success');
    } catch (err) {
      console.error('ZIP generation error:', err);
      showToast('Error generating ZIP archive', 'error');
    } finally {
      setIsZipping(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in">
      <div className="relative w-full max-w-4xl overflow-hidden rounded-2xl border border-white/10 bg-[#0B0F23] shadow-2xl flex flex-col h-[85vh]">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-[#080B16]">
          <div className="flex items-center gap-3">
            <div className="w-8 h-8 rounded-lg bg-[#D4AF37]/20 border border-[#D4AF37]/40 flex items-center justify-center text-[#F3E5AB]">
              <Download className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white font-display">Export Website Package</h2>
              <p className="text-xs text-slate-400">
                Production-ready standalone HTML/CSS & JSON blueprints for "{currentProject.name}"
              </p>
            </div>
          </div>
          <button
            onClick={() => setIsExportModalOpen(false)}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 flex overflow-hidden">
          {isLoading ? (
            <div className="flex-1 flex items-center justify-center text-slate-400 gap-2">
              <Loader2 className="w-5 h-5 animate-spin text-[#D4AF37]" />
              <span className="text-sm">Synthesizing clean production bundle...</span>
            </div>
          ) : (
            <>
              {/* File list sidebar */}
              <div className="w-60 border-r border-white/10 bg-black/30 p-3 flex flex-col justify-between shrink-0">
                <div className="space-y-1">
                  <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider px-2 py-1 block">
                    Generated Files
                  </span>
                  {Object.keys(files).map(filename => (
                    <button
                      key={filename}
                      onClick={() => setSelectedFile(filename)}
                      className={`w-full px-2.5 py-2 rounded-lg text-xs font-mono flex items-center gap-2 transition-all ${
                        selectedFile === filename
                          ? 'bg-[#D4AF37]/20 text-[#F3E5AB] border border-[#D4AF37]/40'
                          : 'text-slate-400 hover:text-white hover:bg-white/5'
                      }`}
                    >
                      <FileCode className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">{filename}</span>
                    </button>
                  ))}
                </div>

                <div className="p-3 rounded-lg border border-white/10 bg-white/[0.02] text-[11px] text-slate-400 space-y-1">
                  <div className="font-semibold text-slate-200">Zero Dependencies:</div>
                  <p>Each HTML page is completely standalone and works anywhere without build steps.</p>
                </div>
              </div>

              {/* Code viewer */}
              <div className="flex-1 flex flex-col bg-[#05070E] overflow-hidden">
                <div className="h-10 px-4 border-b border-white/10 flex items-center justify-between bg-black/40 text-xs">
                  <span className="font-mono text-slate-300 font-semibold">{selectedFile}</span>
                  <button
                    onClick={handleCopyCode}
                    className="flex items-center gap-1 text-slate-300 hover:text-white font-medium"
                  >
                    {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copied ? 'Copied' : 'Copy Code'}</span>
                  </button>
                </div>
                <div className="flex-1 overflow-auto p-4 font-mono text-xs text-slate-300 leading-relaxed bg-[#060812]">
                  <pre>{files[selectedFile] || ''}</pre>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-4 border-t border-white/10 bg-[#080B16] flex items-center justify-between">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <Globe className="w-4 h-4 text-[#D4AF37]" />
            <span>Ready for instant deployment to Vercel, Netlify, or GitHub Pages.</span>
          </div>
          <button
            onClick={handleDownloadZip}
            disabled={isZipping || isLoading}
            className="px-5 py-2.5 rounded-lg bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-slate-950 font-extrabold text-xs flex items-center gap-2 shadow hover:brightness-110 disabled:opacity-50 transition-all"
          >
            {isZipping ? <Loader2 className="w-4 h-4 animate-spin" /> : <Download className="w-4 h-4" />}
            <span>Download All Files (.ZIP)</span>
          </button>
        </div>
      </div>
    </div>
  );
};
