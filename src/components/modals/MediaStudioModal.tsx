/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '../../context/AppContext.tsx';
import {
  Sparkles,
  Image as ImageIcon,
  Upload,
  Layers,
  Info,
  X,
  Search,
  Check,
  Trash2,
  Download,
  RefreshCw,
  ExternalLink,
  Sliders,
  Copy,
  Maximize2,
  FileImage,
  AlertCircle
} from 'lucide-react';
import { MediaItem, MediaAspectRatio, ImageStylePreset, MediaSource } from '../../types/schema.ts';

type MediaTab = 'generate' | 'library' | 'upload' | 'samples' | 'pricing';

export const MediaStudioModal: React.FC = () => {
  const {
    isMediaStudioOpen,
    setIsMediaStudioOpen,
    mediaStudioTarget,
    applyImageToTarget,
    mediaItems,
    loadMedia,
    currentUser,
    currentProject,
    generationMode,
    apiStatus,
    showToast
  } = useApp();

  const [activeTab, setActiveTab] = useState<MediaTab>('generate');

  // AI Generator Form State
  const [prompt, setPrompt] = useState('');
  const [selectedStyle, setSelectedStyle] = useState<ImageStylePreset>('photorealistic');
  const [selectedAspectRatio, setSelectedAspectRatio] = useState<MediaAspectRatio>('16:9');
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatedPreview, setGeneratedPreview] = useState<MediaItem | null>(null);

  // Library & Search State
  const [searchQuery, setSearchQuery] = useState('');
  const [filterSource, setFilterSource] = useState<'all' | 'ai-generated' | 'uploaded' | 'sample'>('all');
  const [selectedMedia, setSelectedMedia] = useState<MediaItem | null>(null);

  // Upload State
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploadPreview, setUploadPreview] = useState<string | null>(null);
  const [uploadAltText, setUploadAltText] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sample catalog state
  const [sampleCatalog, setSampleCatalog] = useState<any[]>([]);
  const [sampleIndustryFilter, setSampleIndustryFilter] = useState('All');

  // Quick prompt suggestions
  const PROMPT_SUGGESTIONS = [
    { label: 'Luxury Fashion', text: 'Editorial luxury fashion photoshoot, model in tailored cashmere coat, architectural studio lighting' },
    { label: 'Cyber Tech', text: 'Futuristic quantum server matrix with obsidian glass panels and glowing violet fiber optics' },
    { label: 'Michelin Dining', text: 'Michelin star fine dining culinary plating on dark slate, microgreens and gold leaf, moody candlelight' },
    { label: 'Botanical Skincare', text: 'Luxury frosted glass serum droplet bottle surrounded by dewy botanical ferns and pure water ripples' },
    { label: 'Nordic Architecture', text: 'Cantilevered minimalist glass villa nestled in misty pine forest at dusk, warm interior glow' },
    { label: 'Creative Studio', text: 'Minimalist industrial designer desk with matte black drawing tablet, brass stationery, warm desk lamp' }
  ];

  // Aspect ratio presets
  const ASPECT_RATIOS: Array<{ id: MediaAspectRatio; label: string; desc: string; iconClass: string }> = [
    { id: '16:9', label: '16:9 Landscape', desc: 'Hero banners & wide visuals', iconClass: 'w-6 h-3.5' },
    { id: '1:1', label: '1:1 Square', desc: 'Showcase cards & products', iconClass: 'w-4 h-4' },
    { id: '9:16', label: '9:16 Portrait', desc: 'Mobile hero & stories', iconClass: 'w-3.5 h-6' },
    { id: '4:3', label: '4:3 Standard', desc: 'Feature blocks & articles', iconClass: 'w-5 h-4' }
  ];

  // Style presets
  const STYLES: Array<{ id: ImageStylePreset; label: string; desc: string; icon: string }> = [
    { id: 'photorealistic', label: 'Photorealistic', desc: '8K studio lighting, sharp textures', icon: '📸' },
    { id: 'cinematic', label: 'Cinematic', desc: 'Panavision lens, film grain & mood', icon: '🎬' },
    { id: 'illustration', label: 'Illustration', desc: 'Modern vector geometry, clean line work', icon: '🎨' },
    { id: '3d-render', label: '3D Render', desc: 'Octane glass caustics & volumetric light', icon: '💎' },
    { id: 'minimalist', label: 'Minimalist', desc: 'Generous negative space, soft ambient light', icon: '✨' }
  ];

  useEffect(() => {
    if (isMediaStudioOpen) {
      loadMedia();
      fetch('/api/media/samples')
        .then(res => res.json())
        .then(data => {
          if (data.samples) setSampleCatalog(data.samples);
        })
        .catch(console.error);

      // Pre-fill prompt based on project name & industry if prompt is empty
      if (!prompt && currentProject) {
        setPrompt(`Inspiring high-end brand visual for ${currentProject.name}, a distinguished ${currentProject.industry} business`);
      }
    }
  }, [isMediaStudioOpen, currentProject]);

  if (!isMediaStudioOpen) return null;

  // Handle AI Image Generation
  const handleGenerate = async () => {
    if (!prompt.trim()) {
      showToast('Please enter an image prompt first', 'error');
      return;
    }

    setIsGenerating(true);
    setGeneratedPreview(null);

    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('nexora_session_token') : null;
      const res = await fetch('/api/media/generate', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}`, 'x-session-token': token } : {})
        },
        body: JSON.stringify({
          prompt: prompt.trim(),
          style: selectedStyle,
          aspectRatio: selectedAspectRatio,
          projectId: currentProject?.id,
          industry: currentProject?.industry,
          mode: generationMode
        })
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Image generation failed');
      }

      setGeneratedPreview(data.media);
      setSelectedMedia(data.media);
      await loadMedia();
      showToast(
        data.media.source === 'ai-generated'
          ? 'Original AI image generated successfully'
          : 'High-res sample asset ready (Demonstration Mode)',
        'success'
      );
    } catch (err: any) {
      console.error('Generation error:', err);
      showToast(err.message || 'Image generation failed. Try Demonstration Mode.', 'error');
    } finally {
      setIsGenerating(false);
    }
  };

  // Handle File Selection for Upload
  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml'].includes(file.type)) {
      showToast('Please select a PNG, JPG, WEBP, or SVG file', 'error');
      return;
    }

    if (file.size > 10 * 1024 * 1024) {
      showToast('File size must be under 10MB', 'error');
      return;
    }

    setUploadFile(file);
    setUploadAltText(file.name.replace(/\.[^/.]+$/, ''));

    const reader = new FileReader();
    reader.onload = () => {
      setUploadPreview(reader.result as string);
    };
    reader.readAsDataURL(file);
  };

  // Upload Commit
  const handleUploadSubmit = async () => {
    if (!uploadFile || !uploadPreview) {
      showToast('Please select an image file first', 'error');
      return;
    }

    setIsUploading(true);
    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('nexora_session_token') : null;
      const res = await fetch('/api/media/upload', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}`, 'x-session-token': token } : {})
        },
        body: JSON.stringify({
          base64: uploadPreview,
          filename: uploadFile.name,
          mimeType: uploadFile.type,
          altText: uploadAltText || uploadFile.name,
          projectId: currentProject?.id
        })
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Upload failed');

      await loadMedia();
      setSelectedMedia(data.media);
      setUploadFile(null);
      setUploadPreview(null);
      setActiveTab('library');
      showToast('Image uploaded and saved to persistent storage', 'success');
    } catch (err: any) {
      console.error('Upload error:', err);
      showToast(err.message || 'Failed to upload image', 'error');
    } finally {
      setIsUploading(false);
    }
  };

  // Delete Media
  const handleDeleteMedia = async (item: MediaItem) => {
    if (!confirm(`Are you sure you want to delete "${item.altText || item.filename}"?`)) return;

    try {
      const token = typeof window !== 'undefined' ? localStorage.getItem('nexora_session_token') : null;
      const res = await fetch(`/api/media/${item.id}`, {
        method: 'DELETE',
        headers: token ? { Authorization: `Bearer ${token}`, 'x-session-token': token } : {}
      });

      if (res.ok) {
        if (selectedMedia?.id === item.id) setSelectedMedia(null);
        await loadMedia();
        showToast('Image deleted from library', 'info');
      }
    } catch (err) {
      showToast('Failed to delete media item', 'error');
    }
  };

  // Apply selected image to canvas section
  const handleApplyToSection = (item: MediaItem) => {
    applyImageToTarget(item.url, item.altText);
    setIsMediaStudioOpen(false);
  };

  // Filtered media list
  const filteredMedia = mediaItems.filter(m => {
    const matchesSearch =
      (m.altText || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (m.prompt || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
      (m.filename || '').toLowerCase().includes(searchQuery.toLowerCase());

    const matchesSource = filterSource === 'all' || m.source === filterSource;
    return matchesSearch && matchesSource;
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 md:p-6 bg-black/85 backdrop-blur-md animate-fade-in select-none">
      <div className="relative w-full max-w-6xl overflow-hidden rounded-2xl border border-white/10 bg-[#0B0F23] shadow-2xl flex flex-col h-[90vh]">
        
        {/* Top Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-white/10 bg-[#080B16] shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-purple-600 to-amber-500 p-[1px]">
              <div className="w-full h-full bg-[#080B16] rounded-xl flex items-center justify-center text-[#D4AF37]">
                <Sparkles className="w-4 h-4" />
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-base font-bold text-white tracking-tight font-display">
                  NEXORA Media Studio™
                </h2>
                <span className="px-2 py-0.5 rounded text-[10px] font-mono uppercase bg-purple-500/10 border border-purple-500/20 text-purple-300">
                  AI Image Engine
                </span>
                {mediaStudioTarget && (
                  <span className="px-2 py-0.5 rounded text-[10px] font-mono bg-[#D4AF37]/15 border border-[#D4AF37]/30 text-[#F3E5AB]">
                    Target: {mediaStudioTarget.field}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400">
                Text-to-image synthesis, persistent media storage, and contextual visual replacements
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {/* Credit Badge */}
            <div className="hidden sm:flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/5 border border-white/10 text-xs">
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
              <span className="text-slate-300 font-mono text-[11px]">
                {currentUser?.credits ?? 245} Credits
              </span>
            </div>

            {/* Close Button */}
            <button
              onClick={() => setIsMediaStudioOpen(false)}
              className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center px-6 border-b border-white/10 bg-[#090D1E] shrink-0 overflow-x-auto gap-2">
          {[
            { id: 'generate', label: 'AI Image Generator', icon: Sparkles, badge: 'Google GenAI' },
            { id: 'library', label: `My Media Library (${mediaItems.length})`, icon: Layers },
            { id: 'upload', label: 'Upload Asset', icon: Upload },
            { id: 'samples', label: 'Curated Sample Catalog', icon: ImageIcon, badge: 'Demo Ready' },
            { id: 'pricing', label: 'API & Pricing Info', icon: Info }
          ].map(tab => {
            const Icon = tab.icon;
            const isActive = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as MediaTab)}
                className={`py-3.5 px-3.5 text-xs font-semibold flex items-center gap-2 border-b-2 transition-all cursor-pointer whitespace-nowrap ${
                  isActive
                    ? 'border-[#D4AF37] text-white bg-white/[0.03]'
                    : 'border-transparent text-slate-400 hover:text-slate-200'
                }`}
              >
                <Icon className={`w-3.5 h-3.5 ${isActive ? 'text-[#D4AF37]' : ''}`} />
                <span>{tab.label}</span>
                {tab.badge && (
                  <span className="text-[9px] px-1.5 py-0.5 rounded font-mono bg-white/10 text-slate-300">
                    {tab.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-hidden flex flex-col bg-[#080B16]">
          
          {/* TAB 1: AI GENERATOR */}
          {activeTab === 'generate' && (
            <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
              {/* Left Column: Form Controls */}
              <div className="lg:col-span-7 space-y-6">
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <label className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
                      Text-to-Image Prompt
                    </label>
                    <span className="text-[11px] text-slate-400 font-mono">
                      {prompt.length} chars
                    </span>
                  </div>
                  <textarea
                    rows={3}
                    value={prompt}
                    onChange={e => setPrompt(e.target.value)}
                    placeholder="Describe the image in rich detail (e.g. A bespoke high-fashion autumn coat on a sculpted travertine pedestal, minimalist studio, dramatic lighting...)"
                    className="w-full px-4 py-3 rounded-xl bg-white/[0.04] border border-white/10 text-white placeholder-slate-500 focus:outline-none focus:border-[#D4AF37] text-xs resize-none leading-relaxed"
                  />
                  
                  {/* Quick Prompt Suggestions */}
                  <div className="mt-2.5 flex flex-wrap gap-1.5">
                    <span className="text-[10px] text-slate-400 py-1">Quick ideas:</span>
                    {PROMPT_SUGGESTIONS.map((item, idx) => (
                      <button
                        key={idx}
                        onClick={() => setPrompt(item.text)}
                        className="text-[10px] px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-slate-300 hover:text-white hover:bg-white/10 hover:border-[#D4AF37]/50 transition-all cursor-pointer"
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Aspect Ratio Selector */}
                <div>
                  <label className="block text-xs font-bold text-white uppercase tracking-wider mb-2">
                    Aspect Ratio
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    {ASPECT_RATIOS.map(ar => {
                      const isSel = selectedAspectRatio === ar.id;
                      return (
                        <button
                          key={ar.id}
                          onClick={() => setSelectedAspectRatio(ar.id)}
                          className={`p-3 rounded-xl border flex flex-col items-center justify-center text-center transition-all cursor-pointer ${
                            isSel
                              ? 'border-[#D4AF37] bg-[#D4AF37]/10 text-white shadow-[0_0_15px_rgba(212,175,55,0.15)]'
                              : 'border-white/10 bg-white/[0.02] text-slate-400 hover:text-white hover:bg-white/5'
                          }`}
                        >
                          <div className={`border-2 rounded mb-2 ${isSel ? 'border-[#D4AF37]' : 'border-slate-500'} ${ar.iconClass}`} />
                          <span className="text-xs font-bold">{ar.label}</span>
                          <span className="text-[10px] opacity-70 mt-0.5 line-clamp-1">{ar.desc}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Visual Style Selector */}
                <div>
                  <label className="block text-xs font-bold text-white uppercase tracking-wider mb-2">
                    Visual Style & Mood
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                    {STYLES.map(style => {
                      const isSel = selectedStyle === style.id;
                      return (
                        <button
                          key={style.id}
                          onClick={() => setSelectedStyle(style.id)}
                          className={`p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between ${
                            isSel
                              ? 'border-[#D4AF37] bg-[#D4AF37]/10 text-white shadow-[0_0_15px_rgba(212,175,55,0.15)]'
                              : 'border-white/10 bg-white/[0.02] text-slate-400 hover:text-white hover:bg-white/5'
                          }`}
                        >
                          <div className="flex items-center justify-between mb-1">
                            <span className="text-base">{style.icon}</span>
                            {isSel && <Check className="w-3.5 h-3.5 text-[#D4AF37]" />}
                          </div>
                          <div className="font-bold text-xs text-white">{style.label}</div>
                          <div className="text-[10px] opacity-70 line-clamp-1 mt-0.5">{style.desc}</div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Generate Button & Cost Disclaimer */}
                <div className="pt-2">
                  <button
                    onClick={handleGenerate}
                    disabled={isGenerating || !prompt.trim()}
                    className="w-full py-3.5 px-6 rounded-xl bg-gradient-to-r from-[#D4AF37] via-[#F3E5AB] to-[#D4AF37] text-slate-950 font-bold text-sm flex items-center justify-center gap-2.5 shadow-lg shadow-[#D4AF37]/20 hover:brightness-110 active:scale-[0.99] disabled:opacity-50 transition-all cursor-pointer"
                  >
                    {isGenerating ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Synthesizing Image with Gemini Studio...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>Generate Original Image</span>
                      </>
                    )}
                  </button>

                  <div className="mt-3 flex items-center justify-between text-[11px] text-slate-400 px-1">
                    <span className="flex items-center gap-1.5">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                      Powered by Google <code className="text-[#F3E5AB] font-mono">gemini-3.1-flash-lite-image</code>
                    </span>
                    <span>1 Credit per generation</span>
                  </div>
                </div>
              </div>

              {/* Right Column: Live Generation Preview */}
              <div className="lg:col-span-5 flex flex-col">
                <div className="flex-1 rounded-2xl border border-white/10 bg-[#0A0E20] p-4 flex flex-col justify-between overflow-hidden">
                  <div>
                    <div className="flex items-center justify-between pb-3 border-b border-white/10 mb-4">
                      <span className="text-xs font-bold text-white uppercase tracking-wider flex items-center gap-1.5">
                        <ImageIcon className="w-3.5 h-3.5 text-purple-400" />
                        Result Preview
                      </span>
                      {generatedPreview && (
                        <span className={`text-[10px] font-mono px-2 py-0.5 rounded ${
                          generatedPreview.source === 'ai-generated'
                            ? 'bg-purple-500/20 text-purple-300 border border-purple-500/30'
                            : 'bg-amber-500/20 text-amber-300 border border-amber-500/30'
                        }`}>
                          {generatedPreview.source === 'ai-generated' ? 'AI Generated' : 'Demo Sample Asset'}
                        </span>
                      )}
                    </div>

                    {isGenerating ? (
                      <div className="aspect-[16/9] w-full rounded-xl bg-white/[0.02] border border-white/10 flex flex-col items-center justify-center p-6 text-center animate-pulse">
                        <RefreshCw className="w-8 h-8 text-[#D4AF37] animate-spin mb-3" />
                        <span className="text-xs font-semibold text-white">Synthesizing visual layers...</span>
                        <span className="text-[11px] text-slate-400 mt-1 max-w-xs">
                          Applying {selectedStyle} aesthetic in {selectedAspectRatio} aspect ratio
                        </span>
                      </div>
                    ) : generatedPreview ? (
                      <div className="space-y-3">
                        <div className="relative group rounded-xl overflow-hidden border border-white/15 bg-black">
                          <img
                            src={generatedPreview.url}
                            alt={generatedPreview.altText}
                            className="w-full h-auto max-h-[320px] object-cover rounded-xl"
                          />
                        </div>
                        <div className="p-3 rounded-lg bg-white/[0.02] border border-white/5 space-y-1 text-xs">
                          <div className="font-semibold text-white line-clamp-2">
                            "{generatedPreview.prompt}"
                          </div>
                          <div className="text-[11px] text-slate-400 flex items-center gap-3 font-mono">
                            <span>Ratio: {generatedPreview.aspectRatio}</span>
                            <span>Style: {generatedPreview.style}</span>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="aspect-[16/9] w-full rounded-xl border border-dashed border-white/15 bg-white/[0.01] flex flex-col items-center justify-center p-8 text-center text-slate-500">
                        <ImageIcon className="w-10 h-10 mb-2 opacity-40 text-slate-400" />
                        <span className="text-xs font-semibold text-slate-300">No image generated yet</span>
                        <span className="text-[11px] text-slate-500 mt-1 max-w-xs">
                          Configure your prompt and click Generate to produce original high-res visuals.
                        </span>
                      </div>
                    )}
                  </div>

                  {/* Actions for Generated Image */}
                  {generatedPreview && (
                    <div className="pt-4 border-t border-white/10 space-y-2 mt-4">
                      {mediaStudioTarget ? (
                        <button
                          onClick={() => handleApplyToSection(generatedPreview)}
                          className="w-full py-2.5 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-400 text-slate-950 font-bold text-xs flex items-center justify-center gap-2 shadow hover:brightness-110 cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Insert into Website ({mediaStudioTarget.field})</span>
                        </button>
                      ) : (
                        <button
                          onClick={() => {
                            setActiveTab('library');
                            showToast('Asset stored in your Media Library', 'success');
                          }}
                          className="w-full py-2.5 rounded-lg bg-white/10 hover:bg-white/15 text-white font-semibold text-xs flex items-center justify-center gap-2 cursor-pointer"
                        >
                          <Layers className="w-3.5 h-3.5" />
                          <span>View in Media Library</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: MEDIA LIBRARY */}
          {activeTab === 'library' && (
            <div className="flex-1 overflow-hidden flex flex-col md:flex-row">
              {/* Main Grid View */}
              <div className="flex-1 overflow-y-auto p-6 space-y-4">
                {/* Search & Filter Toolbar */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-[#0A0E20] p-3 rounded-xl border border-white/10">
                  <div className="relative flex-1">
                    <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      placeholder="Search assets by prompt, filename, or alt text..."
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                      className="w-full pl-9 pr-3 py-1.5 text-xs rounded-lg bg-white/5 border border-white/10 text-white placeholder-slate-500 focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>
                  
                  {/* Filter Pills */}
                  <div className="flex items-center gap-1.5 overflow-x-auto text-xs">
                    {[
                      { id: 'all', label: 'All' },
                      { id: 'ai-generated', label: 'AI Generated' },
                      { id: 'uploaded', label: 'Uploaded' },
                      { id: 'sample', label: 'Samples' }
                    ].map(f => (
                      <button
                        key={f.id}
                        onClick={() => setFilterSource(f.id as any)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors ${
                          filterSource === f.id
                            ? 'bg-[#D4AF37] text-slate-950'
                            : 'bg-white/5 text-slate-400 hover:text-white'
                        }`}
                      >
                        {f.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Grid */}
                {filteredMedia.length === 0 ? (
                  <div className="py-20 text-center space-y-3">
                    <ImageIcon className="w-12 h-12 text-slate-600 mx-auto" />
                    <h3 className="text-sm font-bold text-white">No media found in library</h3>
                    <p className="text-xs text-slate-400 max-w-sm mx-auto">
                      Generate an AI image, upload your own photos, or pick from our curated demonstration assets.
                    </p>
                    <button
                      onClick={() => setActiveTab('generate')}
                      className="px-4 py-2 rounded-lg bg-[#D4AF37] text-slate-950 font-bold text-xs"
                    >
                      Generate First Image
                    </button>
                  </div>
                ) : (
                  <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">
                    {filteredMedia.map(item => {
                      const isSel = selectedMedia?.id === item.id;
                      return (
                        <div
                          key={item.id}
                          onClick={() => setSelectedMedia(item)}
                          className={`group relative rounded-xl overflow-hidden border cursor-pointer transition-all ${
                            isSel
                              ? 'border-[#D4AF37] ring-2 ring-[#D4AF37]/50 shadow-xl'
                              : 'border-white/10 bg-white/[0.02] hover:border-white/30'
                          }`}
                        >
                          <div className="aspect-[16/10] bg-black/40 overflow-hidden relative">
                            <img
                              src={item.url}
                              alt={item.altText}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                              loading="lazy"
                            />
                            {/* Source Badge */}
                            <span className={`absolute top-2 left-2 text-[9px] font-mono px-1.5 py-0.5 rounded backdrop-blur-md ${
                              item.source === 'ai-generated'
                                ? 'bg-purple-950/80 text-purple-300 border border-purple-500/30'
                                : item.source === 'uploaded'
                                ? 'bg-blue-950/80 text-blue-300 border border-blue-500/30'
                                : 'bg-amber-950/80 text-amber-300 border border-amber-500/30'
                            }`}>
                              {item.source === 'ai-generated' ? 'AI' : item.source === 'uploaded' ? 'Upload' : 'Sample'}
                            </span>
                            <span className="absolute bottom-2 right-2 text-[9px] font-mono px-1.5 py-0.5 rounded bg-black/70 text-slate-300">
                              {item.aspectRatio}
                            </span>
                          </div>

                          <div className="p-2.5">
                            <div className="text-xs font-semibold text-white truncate">
                              {item.altText || item.filename}
                            </div>
                            <div className="text-[10px] text-slate-400 mt-0.5 flex items-center justify-between">
                              <span>{Math.round(item.size / 1024)} KB</span>
                              <span>{new Date(item.createdAt).toLocaleDateString()}</span>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* Detail Sidebar */}
              {selectedMedia && (
                <div className="w-full md:w-80 border-t md:border-t-0 md:border-l border-white/10 bg-[#080B16] p-5 flex flex-col justify-between shrink-0">
                  <div className="space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-white uppercase tracking-wider">
                        Asset Details
                      </span>
                      <button
                        onClick={() => setSelectedMedia(null)}
                        className="text-slate-400 hover:text-white"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="rounded-xl overflow-hidden border border-white/10 bg-black aspect-[16/10]">
                      <img
                        src={selectedMedia.url}
                        alt={selectedMedia.altText}
                        className="w-full h-full object-contain"
                      />
                    </div>

                    <div className="space-y-2.5 text-xs">
                      <div>
                        <label className="text-[10px] font-mono uppercase text-slate-400 block mb-1">
                          Alt Text / Description
                        </label>
                        <input
                          type="text"
                          value={selectedMedia.altText}
                          onChange={e => {
                            const newAlt = e.target.value;
                            setSelectedMedia({ ...selectedMedia, altText: newAlt });
                            // Call update endpoint
                            fetch(`/api/media/${selectedMedia.id}`, {
                              method: 'PUT',
                              headers: { 'Content-Type': 'application/json' },
                              body: JSON.stringify({ altText: newAlt })
                            }).then(() => loadMedia());
                          }}
                          className="w-full px-2.5 py-1.5 rounded bg-white/5 border border-white/10 text-white text-xs focus:outline-none focus:border-[#D4AF37]"
                        />
                      </div>

                      {selectedMedia.prompt && (
                        <div>
                          <label className="text-[10px] font-mono uppercase text-slate-400 block mb-1">
                            Generation Prompt
                          </label>
                          <div className="p-2 rounded bg-white/5 border border-white/5 text-[11px] text-slate-300 leading-relaxed italic">
                            "{selectedMedia.prompt}"
                          </div>
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-2 text-[11px] text-slate-400 font-mono">
                        <div>Source: <span className="text-white capitalize">{selectedMedia.source}</span></div>
                        <div>Ratio: <span className="text-white">{selectedMedia.aspectRatio}</span></div>
                        <div>Type: <span className="text-white">{selectedMedia.mimeType}</span></div>
                        <div>Size: <span className="text-white">{Math.round(selectedMedia.size / 1024)} KB</span></div>
                      </div>
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="pt-4 border-t border-white/10 space-y-2">
                    <button
                      onClick={() => handleApplyToSection(selectedMedia)}
                      className="w-full py-2.5 rounded-lg bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 shadow hover:brightness-110 cursor-pointer"
                    >
                      <Check className="w-3.5 h-3.5" />
                      <span>{mediaStudioTarget ? `Insert into ${mediaStudioTarget.field}` : 'Apply to Selected Section'}</span>
                    </button>

                    <button
                      onClick={() => handleDeleteMedia(selectedMedia)}
                      className="w-full py-2 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/20 text-xs font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Delete from Library</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: UPLOAD ASSET */}
          {activeTab === 'upload' && (
            <div className="flex-1 overflow-y-auto p-8 max-w-2xl mx-auto w-full space-y-6">
              <div>
                <h3 className="text-base font-bold text-white font-display">Upload Custom Images</h3>
                <p className="text-xs text-slate-400 mt-1">
                  Upload high-resolution photography, product banners, logos, and vector assets.
                </p>
              </div>

              {/* Dropzone */}
              <div
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-2xl p-8 text-center cursor-pointer transition-all ${
                  uploadPreview
                    ? 'border-[#D4AF37]/50 bg-white/[0.02]'
                    : 'border-white/20 bg-white/[0.01] hover:border-[#D4AF37] hover:bg-white/[0.03]'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/svg+xml"
                  onChange={handleFileChange}
                  className="hidden"
                />

                {uploadPreview ? (
                  <div className="space-y-4">
                    <div className="max-h-64 max-w-sm mx-auto overflow-hidden rounded-xl border border-white/20 shadow-lg">
                      <img src={uploadPreview} alt="Upload preview" className="w-full h-auto object-cover" />
                    </div>
                    <div className="text-xs text-slate-300">
                      <span className="font-semibold text-white">{uploadFile?.name}</span> (
                      {uploadFile ? Math.round(uploadFile.size / 1024) : 0} KB)
                    </div>
                    <button
                      type="button"
                      onClick={e => {
                        e.stopPropagation();
                        setUploadFile(null);
                        setUploadPreview(null);
                      }}
                      className="text-xs text-rose-400 hover:underline"
                    >
                      Choose a different file
                    </button>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="w-12 h-12 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center mx-auto text-[#D4AF37]">
                      <Upload className="w-6 h-6" />
                    </div>
                    <div>
                      <span className="text-sm font-bold text-white block">Click or Drag Image Here</span>
                      <span className="text-xs text-slate-400 mt-1 block">
                        Supports PNG, JPG, WEBP, and SVG (Maximum size: 10MB)
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {uploadPreview && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">
                      Alt Text & Accessibility Description
                    </label>
                    <input
                      type="text"
                      value={uploadAltText}
                      onChange={e => setUploadAltText(e.target.value)}
                      placeholder="e.g. Modern cashmere winter collection showcase"
                      className="w-full px-3 py-2 text-xs rounded-lg bg-white/5 border border-white/10 text-white focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>

                  <button
                    onClick={handleUploadSubmit}
                    disabled={isUploading}
                    className="w-full py-3 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-slate-950 font-bold text-xs flex items-center justify-center gap-2 shadow hover:brightness-110 disabled:opacity-50 transition-all cursor-pointer"
                  >
                    {isUploading ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Saving to Persistent Storage...</span>
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Save to Media Library</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>
          )}

          {/* TAB 4: DEMONSTRATION SAMPLE CATALOG */}
          {activeTab === 'samples' && (
            <div className="flex-1 overflow-y-auto p-6 space-y-5">
              <div className="p-4 rounded-xl border border-amber-500/30 bg-amber-500/10 flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-amber-400 shrink-0 mt-0.5" />
                <div className="text-xs">
                  <div className="font-bold text-white">Demonstration Asset Notice</div>
                  <div className="text-slate-300 mt-0.5 leading-relaxed">
                    All images in this catalog are curated, high-resolution royalty-free sample assets provided for zero-friction sandbox testing. They are explicitly labeled as <span className="font-mono text-[#F3E5AB]">[SAMPLE DEMO ASSET]</span>.
                  </div>
                </div>
              </div>

              {/* Industry Filter Buttons */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1 text-xs">
                {['All', 'Fashion Boutique', 'Technology Company', 'Restaurant & Dining', 'Beauty Brand', 'Real Estate', 'Personal Portfolio', 'Travel Agency', 'Online Education'].map(ind => (
                  <button
                    key={ind}
                    onClick={() => setSampleIndustryFilter(ind)}
                    className={`px-3 py-1.5 rounded-lg whitespace-nowrap cursor-pointer transition-colors ${
                      sampleIndustryFilter === ind
                        ? 'bg-[#D4AF37] text-slate-950 font-bold'
                        : 'bg-white/5 text-slate-400 hover:text-white'
                    }`}
                  >
                    {ind}
                  </button>
                ))}
              </div>

              {/* Sample Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {sampleCatalog
                  .filter(s => sampleIndustryFilter === 'All' || s.industry === sampleIndustryFilter)
                  .map(sample => (
                    <div
                      key={sample.id}
                      className="rounded-xl border border-white/10 bg-[#0A0E20] overflow-hidden flex flex-col justify-between group hover:border-[#D4AF37]/50 transition-all"
                    >
                      <div>
                        <div className="aspect-[16/10] bg-black overflow-hidden relative">
                          <img
                            src={sample.url}
                            alt={sample.altText}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                            loading="lazy"
                          />
                          <span className="absolute top-2 left-2 text-[9px] font-mono px-2 py-0.5 rounded bg-amber-500/90 text-slate-950 font-bold">
                            DEMO SAMPLE
                          </span>
                          <span className="absolute bottom-2 right-2 text-[9px] font-mono px-1.5 py-0.5 rounded bg-black/70 text-slate-300">
                            {sample.aspectRatio}
                          </span>
                        </div>
                        <div className="p-4 space-y-1.5">
                          <div className="text-xs font-bold text-white line-clamp-1">{sample.title}</div>
                          <div className="text-[11px] text-slate-400 line-clamp-2 italic">
                            "{sample.prompt}"
                          </div>
                          <div className="text-[10px] text-slate-500 font-mono pt-1">
                            {sample.industry} · {sample.style}
                          </div>
                        </div>
                      </div>

                      <div className="p-3 border-t border-white/10 bg-black/30">
                        <button
                          onClick={() => handleApplyToSection({
                            id: sample.id,
                            userId: 'system',
                            url: sample.url,
                            filename: `${sample.id}.jpg`,
                            mimeType: 'image/jpeg',
                            size: 250000,
                            aspectRatio: sample.aspectRatio,
                            source: 'sample',
                            altText: `[Sample Asset] ${sample.altText}`,
                            createdAt: new Date().toISOString()
                          })}
                          className="w-full py-2 rounded-lg bg-white/10 hover:bg-[#D4AF37] hover:text-slate-950 text-white font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                        >
                          <Check className="w-3.5 h-3.5" />
                          <span>Insert Sample into Section</span>
                        </button>
                      </div>
                    </div>
                  ))}
              </div>
            </div>
          )}

          {/* TAB 5: API & PRICING TRANSPARENCY */}
          {activeTab === 'pricing' && (
            <div className="flex-1 overflow-y-auto p-8 max-w-3xl mx-auto w-full space-y-6">
              <div>
                <h3 className="text-lg font-bold text-white font-display">
                  Google Gemini Image Generation & Configuration
                </h3>
                <p className="text-xs text-slate-400 mt-1">
                  How NEXORA SiteForge™ utilizes server-side Google GenAI models for asset generation.
                </p>
              </div>

              {/* Status Banner */}
              <div className={`p-4 rounded-xl border flex items-center justify-between ${
                apiStatus.geminiConfigured
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300'
                  : 'border-amber-500/30 bg-amber-500/10 text-amber-300'
              }`}>
                <div className="flex items-center gap-2.5">
                  <div className={`w-3 h-3 rounded-full ${apiStatus.geminiConfigured ? 'bg-emerald-400' : 'bg-amber-400'}`} />
                  <span className="text-xs font-bold">
                    {apiStatus.geminiConfigured
                      ? 'Live Google Gemini API Key Configured'
                      : 'Free Demonstration Mode Active (No Key Required)'}
                  </span>
                </div>
                <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-black/30 text-white">
                  Model: gemini-3.1-flash-lite-image
                </span>
              </div>

              {/* Pricing Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="p-5 rounded-xl border border-white/10 bg-[#0A0E20] space-y-3">
                  <div className="text-xs font-bold text-white uppercase tracking-wider">
                    Model Capabilities & Pricing
                  </div>
                  <div className="text-2xl font-extrabold text-[#D4AF37] font-mono">
                    $0.03 <span className="text-xs font-normal text-slate-400">/ generated image</span>
                  </div>
                  <ul className="text-xs text-slate-300 space-y-1.5 leading-relaxed">
                    <li>• Sub-2 second visual synthesis velocity</li>
                    <li>• Configurable aspect ratios: 1:1, 16:9, 9:16, 4:3</li>
                    <li>• Photorealistic, cinematic, vector, and 3D textures</li>
                    <li>• High fidelity commercial web resolution</li>
                  </ul>
                </div>

                <div className="p-5 rounded-xl border border-white/10 bg-[#0A0E20] space-y-3">
                  <div className="text-xs font-bold text-white uppercase tracking-wider">
                    Architecture & Security
                  </div>
                  <div className="text-xs text-slate-300 leading-relaxed space-y-2">
                    <p>
                      <strong>Server-Side Only:</strong> All image generation requests pass securely through the Node.js backend. Secret keys are never exposed in client bundle code.
                    </p>
                    <p>
                      <strong>Persistent Asset Storage:</strong> Images are saved directly into persistent server storage and packaged as real files in project export ZIPs.
                    </p>
                  </div>
                </div>
              </div>

              {/* Configuration Guide */}
              <div className="p-5 rounded-xl border border-white/10 bg-white/[0.02] space-y-3">
                <div className="text-xs font-bold text-white uppercase tracking-wider">
                  How to Configure Your Own Gemini API Key
                </div>
                <ol className="text-xs text-slate-300 space-y-2 list-decimal list-inside leading-relaxed">
                  <li>Visit <strong className="text-white">Google AI Studio</strong> (aistudio.google.com) and generate an API key.</li>
                  <li>In this AI Studio Build environment, configure <code className="text-[#F3E5AB] font-mono">GEMINI_API_KEY</code> in the Secrets / Environment panel.</li>
                  <li>The server will automatically detect the key and switch to live generation without restarting.</li>
                </ol>
              </div>
            </div>
          )}

        </div>

      </div>
    </div>
  );
};
