/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useApp } from '../../context/AppContext.tsx';
import {
  FileText,
  Plus,
  Trash2,
  Layers,
  Palette,
  Navigation,
  Sparkles,
  LayoutTemplate,
  Check,
  MoveVertical,
  Type
} from 'lucide-react';
import { SectionType, PALETTE_MAP } from '../../types/schema.ts';

const COMPONENT_ITEMS: { type: SectionType; title: string; desc: string; icon: string }[] = [
  { type: 'hero', title: 'Hero Section', desc: 'Prominent headline, value prop & CTAs', icon: '✦' },
  { type: 'features', title: 'Features Grid', desc: '3-column card pillars or capabilities', icon: '▦' },
  { type: 'showcase', title: 'Showcase Gallery', desc: 'Featured projects, menu or products', icon: '❖' },
  { type: 'ecommerce_catalog', title: 'Store Product Catalog', desc: 'E-Commerce product grid with live cart & inventory', icon: '🛍' },
  { type: 'product_detail', title: 'Product Detail Block', desc: 'Single product spotlight with variants & SKU', icon: '◈' },
  { type: 'collections_grid', title: 'Store Collections', desc: 'Curated seasonal & signature product collections', icon: '❖' },
  { type: 'shopping_cart', title: 'Shopping Cart & Checkout', desc: 'Interactive cart with shipping, discounts & sandbox checkout', icon: '🛒' },
  { type: 'shipping_returns', title: 'Shipping & Returns', desc: 'Store fulfillment, shipping & return policies', icon: '📦' },
  { type: 'appointment_booking', title: 'Appointment Scheduler', desc: 'Service booking calendar with double-booking guard', icon: '📅' },
  { type: 'contact', title: 'Smart Contact Form', desc: 'Verified inquiry form with routing & CRM sync', icon: '✉' },
  { type: 'stats', title: 'Metric Counters', desc: 'Quantitative impact and performance statistics', icon: '▲' },
  { type: 'testimonials', title: 'Testimonials', desc: 'Executive client review or quote', icon: '“' },
  { type: 'pricing', title: 'Pricing Tables', desc: 'Tier cards with feature checklists', icon: '$' },
  { type: 'cta', title: 'Call to Action', desc: 'High-conversion closing banner', icon: '★' },
  { type: 'footer', title: 'Footer Section', desc: 'Copyright, legal links & brand tagline', icon: '―' }
];

const FONT_OPTIONS = [
  { id: 'Plus Jakarta Sans', display: 'Outfit', name: 'Jakarta + Outfit (Modern Luxury)' },
  { id: 'Plus Jakarta Sans', display: 'Plus Jakarta Sans', name: 'Pure Neo-Grotesque (Tech & SaaS)' },
  { id: 'Source Serif 4', display: 'Outfit', name: 'Editorial Serif + Geometric' },
  { id: 'Plus Jakarta Sans', display: 'JetBrains Mono', name: 'Terminal Precision (Developer)' }
];

export const LeftSidebar: React.FC = () => {
  const {
    currentProject,
    activePage,
    activePageId,
    switchPage,
    addPage,
    deletePage,
    addSection,
    updateCurrentProject,
    showToast
  } = useApp();

  const [activeTab, setActiveTab] = useState<'pages' | 'components' | 'theme' | 'navigation'>('pages');
  const [newPageName, setNewPageName] = useState('');
  const [isAddingPage, setIsAddingPage] = useState(false);

  if (!currentProject) return null;

  const handleCreatePage = (e: React.FormEvent) => {
    e.preventDefault();
    if (newPageName.trim()) {
      addPage(newPageName.trim());
      setNewPageName('');
      setIsAddingPage(false);
    }
  };

  const handleApplyPalette = (paletteKey: string) => {
    const pal = PALETTE_MAP[paletteKey];
    if (!pal) return;

    updateCurrentProject(prev => ({
      ...prev,
      settings: {
        ...prev.settings,
        theme: {
          ...prev.settings.theme,
          colors: pal
        }
      }
    }));
    showToast(`Applied ${paletteKey} color tokens`, 'success');
  };

  return (
    <aside className="w-72 bg-[#080B16] border-r border-white/10 flex flex-col shrink-0 select-none z-20">
      {/* Top Sidebar Navigation Tabs */}
      <div className="grid grid-cols-4 border-b border-white/10 bg-black/40 p-1 text-xs">
        <button
          onClick={() => setActiveTab('pages')}
          className={`py-2 px-1 rounded-md font-semibold text-center transition-colors flex flex-col items-center gap-1 ${
            activeTab === 'pages' ? 'bg-white/15 text-white shadow-sm' : 'text-slate-400 hover:text-white'
          }`}
        >
          <FileText className="w-3.5 h-3.5" />
          <span className="text-[10px]">Pages</span>
        </button>
        <button
          onClick={() => setActiveTab('components')}
          className={`py-2 px-1 rounded-md font-semibold text-center transition-colors flex flex-col items-center gap-1 ${
            activeTab === 'components' ? 'bg-white/15 text-white shadow-sm' : 'text-slate-400 hover:text-white'
          }`}
        >
          <Layers className="w-3.5 h-3.5" />
          <span className="text-[10px]">Blocks</span>
        </button>
        <button
          onClick={() => setActiveTab('theme')}
          className={`py-2 px-1 rounded-md font-semibold text-center transition-colors flex flex-col items-center gap-1 ${
            activeTab === 'theme' ? 'bg-white/15 text-white shadow-sm' : 'text-slate-400 hover:text-white'
          }`}
        >
          <Palette className="w-3.5 h-3.5" />
          <span className="text-[10px]">Theme</span>
        </button>
        <button
          onClick={() => setActiveTab('navigation')}
          className={`py-2 px-1 rounded-md font-semibold text-center transition-colors flex flex-col items-center gap-1 ${
            activeTab === 'navigation' ? 'bg-white/15 text-white shadow-sm' : 'text-slate-400 hover:text-white'
          }`}
        >
          <Navigation className="w-3.5 h-3.5" />
          <span className="text-[10px]">Menu</span>
        </button>
      </div>

      {/* Tab Content Panel */}
      <div className="flex-1 overflow-y-auto p-4 space-y-4">
        {/* TAB 1: PAGES */}
        {activeTab === 'pages' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                Website Pages ({currentProject.pages.length})
              </span>
              <button
                onClick={() => setIsAddingPage(!isAddingPage)}
                className="p-1 rounded text-[#D4AF37] hover:bg-white/10 transition-colors"
                title="Add new page"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>

            {isAddingPage && (
              <form onSubmit={handleCreatePage} className="p-3 rounded-lg border border-white/10 bg-black/40 space-y-2">
                <input
                  type="text"
                  placeholder="Page Name (e.g. Portfolio)"
                  value={newPageName}
                  onChange={e => setNewPageName(e.target.value)}
                  autoFocus
                  className="w-full px-2.5 py-1.5 text-xs rounded bg-white/5 border border-white/15 text-white focus:outline-none focus:border-[#D4AF37]"
                />
                <div className="flex justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={() => setIsAddingPage(false)}
                    className="px-2.5 py-1 text-[11px] text-slate-400 hover:text-white"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="px-3 py-1 rounded bg-[#D4AF37] text-slate-950 font-bold text-[11px]"
                  >
                    Create
                  </button>
                </div>
              </form>
            )}

            <div className="space-y-1.5">
              {currentProject.pages.map(page => {
                const isActive = page.id === activePageId;
                return (
                  <div
                    key={page.id}
                    onClick={() => switchPage(page.id)}
                    className={`px-3 py-2.5 rounded-lg border text-xs font-medium cursor-pointer transition-all flex items-center justify-between group ${
                      isActive
                        ? 'border-[#D4AF37] bg-[#D4AF37]/10 text-white font-semibold'
                        : 'border-white/5 bg-white/[0.02] text-slate-300 hover:bg-white/[0.05]'
                    }`}
                  >
                    <div className="flex items-center gap-2 truncate">
                      <FileText className={`w-3.5 h-3.5 ${isActive ? 'text-[#D4AF37]' : 'text-slate-500'}`} />
                      <span className="truncate">{page.title}</span>
                      {page.isHomePage && (
                        <span className="text-[9px] font-mono uppercase bg-white/10 text-slate-400 px-1.5 py-0.2 rounded">
                          Home
                        </span>
                      )}
                    </div>
                    {!page.isHomePage && currentProject.pages.length > 1 && (
                      <button
                        onClick={e => {
                          e.stopPropagation();
                          deletePage(page.id);
                        }}
                        className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-rose-400 transition-opacity"
                        title="Delete page"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* TAB 2: COMPONENTS / BLOCKS */}
        {activeTab === 'components' && (
          <div className="space-y-4">
            <div>
              <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                Add Component Section
              </span>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Click any block to insert it onto the active page.
              </p>
            </div>

            <div className="space-y-2">
              {COMPONENT_ITEMS.map(comp => (
                <div
                  key={comp.type}
                  onClick={() => addSection(comp.type)}
                  className="p-3 rounded-lg border border-white/5 bg-white/[0.02] hover:bg-white/[0.06] hover:border-[#D4AF37]/40 cursor-pointer transition-all flex items-start gap-3 group"
                >
                  <div className="w-7 h-7 rounded-md bg-white/5 flex items-center justify-center text-sm font-bold text-[#D4AF37] group-hover:bg-[#D4AF37]/20 transition-colors shrink-0">
                    {comp.icon}
                  </div>
                  <div>
                    <div className="text-xs font-bold text-slate-200 group-hover:text-white flex items-center gap-1.5">
                      {comp.title}
                      <Plus className="w-3 h-3 text-[#D4AF37] opacity-0 group-hover:opacity-100 transition-opacity" />
                    </div>
                    <div className="text-[11px] text-slate-400 leading-snug mt-0.5">{comp.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: THEME & TOKENS */}
        {activeTab === 'theme' && (
          <div className="space-y-5">
            <div>
              <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">
                Color Palette Presets
              </label>
              <div className="space-y-2">
                {Object.entries(PALETTE_MAP).map(([key, pal]) => (
                  <div
                    key={key}
                    onClick={() => handleApplyPalette(key)}
                    className="p-2.5 rounded-lg border border-white/10 bg-white/[0.02] hover:border-white/30 cursor-pointer transition-all flex items-center justify-between"
                  >
                    <div className="flex items-center gap-2">
                      <div className="flex -space-x-1">
                        <div className="w-4 h-4 rounded-full border border-black/50" style={{ backgroundColor: pal.background }} />
                        <div className="w-4 h-4 rounded-full border border-black/50" style={{ backgroundColor: pal.surface }} />
                        <div className="w-4 h-4 rounded-full border border-black/50" style={{ backgroundColor: pal.accent }} />
                      </div>
                      <span className="text-xs text-slate-200 capitalize">{key.replace('-', ' ')}</span>
                    </div>
                    <span className="text-[10px] text-slate-500 font-mono">Apply</span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">
                Typography Pairing
              </label>
              <div className="space-y-1.5">
                {FONT_OPTIONS.map((f, i) => (
                  <div
                    key={i}
                    onClick={() => {
                      updateCurrentProject(prev => ({
                        ...prev,
                        settings: {
                          ...prev.settings,
                          theme: {
                            ...prev.settings.theme,
                            fontFamily: f.id,
                            displayFont: f.display
                          }
                        }
                      }));
                      showToast(`Updated typography to ${f.name}`, 'info');
                    }}
                    className="p-2.5 rounded-lg border border-white/10 bg-white/[0.02] hover:border-[#D4AF37]/50 cursor-pointer text-xs text-slate-200"
                  >
                    {f.name}
                  </div>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-300 uppercase tracking-wider mb-2">
                Border Radius
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {(['none', 'sm', 'md', 'lg'] as const).map(rad => (
                  <button
                    key={rad}
                    onClick={() => {
                      updateCurrentProject(prev => ({
                        ...prev,
                        settings: {
                          ...prev.settings,
                          theme: { ...prev.settings.theme, radius: rad }
                        }
                      }));
                    }}
                    className={`py-1.5 text-xs font-mono uppercase rounded border ${
                      currentProject.settings.theme.radius === rad
                        ? 'border-[#D4AF37] bg-[#D4AF37]/20 text-white'
                        : 'border-white/10 bg-white/[0.02] text-slate-400 hover:text-white'
                    }`}
                  >
                    {rad}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: NAVIGATION */}
        {activeTab === 'navigation' && (
          <div className="space-y-4">
            <div>
              <span className="text-xs font-bold text-slate-300 uppercase tracking-wider">
                Header Navigation Links
              </span>
              <p className="text-[11px] text-slate-400 mt-0.5">
                Configure primary navigation links visible across the website header.
              </p>
            </div>

            {(() => {
              const navSection = activePage?.sections.find(s => s.type === 'navigation');
              if (!navSection) {
                return (
                  <div className="text-xs text-slate-500 p-3 bg-white/[0.02] rounded-lg">
                    No navigation section present on current page.
                  </div>
                );
              }

              const links = navSection.content?.links || [];

              return (
                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Brand Wordmark</label>
                    <input
                      type="text"
                      value={navSection.content?.brandName || currentProject.name}
                      onChange={e => {
                        const newName = e.target.value;
                        updateCurrentProject(prev => {
                          const updatedPages = prev.pages.map(page => ({
                            ...page,
                            sections: page.sections.map(s => {
                              if (s.type === 'navigation') {
                                return { ...s, content: { ...s.content, brandName: newName } };
                              }
                              return s;
                            })
                          }));
                          return { ...prev, pages: updatedPages };
                        });
                      }}
                      className="w-full px-3 py-1.5 text-xs rounded bg-white/5 border border-white/10 text-white focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400 mb-1">Header CTA Button</label>
                    <input
                      type="text"
                      value={navSection.content?.ctaLabel || 'Contact'}
                      onChange={e => {
                        const val = e.target.value;
                        updateCurrentProject(prev => {
                          const updatedPages = prev.pages.map(page => ({
                            ...page,
                            sections: page.sections.map(s => {
                              if (s.type === 'navigation') {
                                return { ...s, content: { ...s.content, ctaLabel: val } };
                              }
                              return s;
                            })
                          }));
                          return { ...prev, pages: updatedPages };
                        });
                      }}
                      className="w-full px-3 py-1.5 text-xs rounded bg-white/5 border border-white/10 text-white focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>

                  <div className="space-y-1.5 pt-2">
                    <span className="text-[11px] font-semibold text-slate-300">Active Links:</span>
                    {links.map((link: any, idx: number) => (
                      <div key={idx} className="flex items-center gap-1.5 p-2 rounded bg-white/[0.03] border border-white/5">
                        <input
                          type="text"
                          value={link.label}
                          onChange={e => {
                            const newLinks = [...links];
                            newLinks[idx] = { ...newLinks[idx], label: e.target.value };
                            updateCurrentProject(prev => {
                              const updatedPages = prev.pages.map(page => ({
                                ...page,
                                sections: page.sections.map(s => {
                                  if (s.type === 'navigation') {
                                    return { ...s, content: { ...s.content, links: newLinks } };
                                  }
                                  return s;
                                })
                              }));
                              return { ...prev, pages: updatedPages };
                            });
                          }}
                          className="flex-1 px-2 py-1 text-xs rounded bg-white/5 border border-white/10 text-white focus:outline-none"
                        />
                        <button
                          onClick={() => {
                            const newLinks = links.filter((_: any, i: number) => i !== idx);
                            updateCurrentProject(prev => {
                              const updatedPages = prev.pages.map(page => ({
                                ...page,
                                sections: page.sections.map(s => {
                                  if (s.type === 'navigation') {
                                    return { ...s, content: { ...s.content, links: newLinks } };
                                  }
                                  return s;
                                })
                              }));
                              return { ...prev, pages: updatedPages };
                            });
                          }}
                          className="p-1 text-slate-400 hover:text-rose-400"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    ))}
                    <button
                      onClick={() => {
                        const newLinks = [...links, { label: `Link ${links.length + 1}`, href: `#link${links.length + 1}` }];
                        updateCurrentProject(prev => {
                          const updatedPages = prev.pages.map(page => ({
                            ...page,
                            sections: page.sections.map(s => {
                              if (s.type === 'navigation') {
                                return { ...s, content: { ...s.content, links: newLinks } };
                              }
                              return s;
                            })
                          }));
                          return { ...prev, pages: updatedPages };
                        });
                      }}
                      className="w-full py-1.5 border border-dashed border-white/20 hover:border-white/40 text-xs text-slate-400 hover:text-white rounded flex items-center justify-center gap-1 transition-colors mt-2"
                    >
                      <Plus className="w-3.5 h-3.5" /> Add Navigation Link
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>
        )}
      </div>
    </aside>
  );
};
