/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { Section, Project } from '../../types/schema.ts';
import { ChevronUp, ChevronDown, Copy, Trash2, Settings, Plus, Sparkles, Loader2, Image as ImageIcon, ShoppingBag, Calendar, ShieldCheck, Truck, Tag } from 'lucide-react';
import { useApp } from '../../context/AppContext.tsx';

interface CanvasSectionProps {
  section: Section;
  project: Project;
  isSelected: boolean;
  isFirst: boolean;
  isLast: boolean;
  isRegenerating?: boolean;
  onSelect: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onRegenerate?: () => void;
  onUpdateContent: (field: string, val: any) => void;
  onAddSectionBelow: () => void;
}

export const CanvasSection: React.FC<CanvasSectionProps> = ({
  section,
  project,
  isSelected,
  isFirst,
  isLast,
  isRegenerating = false,
  onSelect,
  onMoveUp,
  onMoveDown,
  onDuplicate,
  onDelete,
  onRegenerate,
  onUpdateContent,
  onAddSectionBelow
}) => {
  const { openMediaStudio, regenerateSectionImage, showToast, openPhase7Modal } = useApp();
  const [contactName, setContactName] = React.useState('');
  const [contactEmail, setContactEmail] = React.useState('');
  const [contactTopic, setContactTopic] = React.useState('Sales & Pricing');
  const [contactMessage, setContactMessage] = React.useState('');
  const [isSubmittingContact, setIsSubmittingContact] = React.useState(false);
  const [contactSuccessNote, setContactSuccessNote] = React.useState<string | null>(null);
  const [selectedVariantIdx, setSelectedVariantIdx] = React.useState(0);
  const [bookingServiceId, setBookingServiceId] = React.useState('srv-1');
  const [bookingDate, setBookingDate] = React.useState('2026-11-04');
  const [bookingTime, setBookingTime] = React.useState('10:00');
  const [bookingCustomerName, setBookingCustomerName] = React.useState('');
  const [bookingCustomerEmail, setBookingCustomerEmail] = React.useState('');
  const [bookingStatusNote, setBookingStatusNote] = React.useState<{ ok: boolean; text: string } | null>(null);
  const [isBookingSubmitting, setIsBookingSubmitting] = React.useState(false);
  const c = section.content || {};
  const bg = section.styles?.background || project.settings.theme.colors.background;
  const textCol = section.styles?.textColor || project.settings.theme.colors.text;
  const accent = section.styles?.accentColor || project.settings.theme.colors.accent;
  const muted = project.settings.theme.colors.muted;

  const renderContent = () => {
    switch (section.type) {
      case 'navigation':
        return (
          <header className="px-6 py-4 border-b border-white/10 flex items-center justify-between gap-6">
            <div
              contentEditable
              suppressContentEditableWarning
              onBlur={e => onUpdateContent('brandName', e.currentTarget.textContent)}
              className="text-base font-bold tracking-tight outline-none cursor-text hover:bg-white/5 rounded px-1"
              style={{ color: textCol }}
            >
              {c.brandName || project.name}
            </div>
            <nav className="hidden md:flex items-center gap-6 text-xs">
              {(c.links || []).map((l: any, idx: number) => (
                <span
                  key={idx}
                  className="hover:opacity-100 opacity-70 transition-opacity whitespace-nowrap cursor-pointer"
                  style={{ color: muted }}
                >
                  {l.label}
                </span>
              ))}
            </nav>
            <div>
              <span
                contentEditable
                suppressContentEditableWarning
                onBlur={e => onUpdateContent('ctaLabel', e.currentTarget.textContent)}
                className="px-3.5 py-1.5 text-xs font-bold rounded-lg shadow-sm whitespace-nowrap outline-none cursor-text"
                style={{ backgroundColor: accent, color: '#080B16' }}
              >
                {c.ctaLabel || 'Contact'}
              </span>
            </div>
          </header>
        );

      case 'hero': {
        const hasHeroImage = Boolean(c.imageUrl);
        return (
          <div className="py-16 md:py-24 px-6 md:px-12 max-w-6xl mx-auto">
            <div className={`grid ${hasHeroImage ? 'grid-cols-1 lg:grid-cols-12 gap-10 items-center' : 'grid-cols-1 max-w-4xl'} ${
              !hasHeroImage && section.styles?.alignment === 'center' ? 'mx-auto text-center' : 'text-left'
            }`}>
              <div className={hasHeroImage ? 'lg:col-span-7' : ''}>
                {c.kicker && (
                  <div
                    contentEditable
                    suppressContentEditableWarning
                    onBlur={e => onUpdateContent('kicker', e.currentTarget.textContent)}
                    className="text-xs font-semibold tracking-wider uppercase mb-3 outline-none cursor-text hover:bg-white/5 rounded px-1 inline-block"
                    style={{ color: accent }}
                  >
                    {c.kicker}
                  </div>
                )}
                <h1
                  contentEditable
                  suppressContentEditableWarning
                  onBlur={e => onUpdateContent('title', e.currentTarget.textContent)}
                  className="text-3xl md:text-5xl font-extrabold tracking-tight mb-5 leading-tight outline-none cursor-text hover:bg-white/5 rounded px-1"
                  style={{ color: textCol }}
                >
                  {c.title}
                </h1>
                <p
                  contentEditable
                  suppressContentEditableWarning
                  onBlur={e => onUpdateContent('subtitle', e.currentTarget.textContent)}
                  className="text-base md:text-lg mb-8 leading-relaxed outline-none cursor-text hover:bg-white/5 rounded px-1 max-w-2xl"
                  style={{ color: muted }}
                >
                  {c.subtitle}
                </p>
                <div className={`flex flex-wrap items-center gap-3.5 ${!hasHeroImage && section.styles?.alignment === 'center' ? 'justify-center' : ''}`}>
                  {c.primaryCta && (
                    <span
                      contentEditable
                      suppressContentEditableWarning
                      onBlur={e => onUpdateContent('primaryCta', e.currentTarget.textContent)}
                      className="px-5 py-2.5 rounded-lg font-bold text-xs shadow-md outline-none cursor-text"
                      style={{ backgroundColor: accent, color: '#080B16' }}
                    >
                      {c.primaryCta}
                    </span>
                  )}
                  {c.secondaryCta && (
                    <span
                      contentEditable
                      suppressContentEditableWarning
                      onBlur={e => onUpdateContent('secondaryCta', e.currentTarget.textContent)}
                      className="px-5 py-2.5 rounded-lg font-medium text-xs border border-white/20 hover:bg-white/5 transition-colors outline-none cursor-text"
                      style={{ color: textCol }}
                    >
                      {c.secondaryCta}
                    </span>
                  )}
                </div>
                {c.badge && (
                  <div
                    contentEditable
                    suppressContentEditableWarning
                    onBlur={e => onUpdateContent('badge', e.currentTarget.textContent)}
                    className="mt-6 text-xs font-mono opacity-80 outline-none cursor-text"
                    style={{ color: muted }}
                  >
                    ✦ {c.badge}
                  </div>
                )}
              </div>

              {hasHeroImage && (
                <div className="lg:col-span-5 relative group/img">
                  <div className="relative rounded-2xl overflow-hidden border border-white/15 bg-black/40 shadow-2xl aspect-[4/3]">
                    <img
                      src={c.imageUrl}
                      alt={c.imageAlt || c.title || 'Hero Visual'}
                      className="w-full h-full object-cover group-hover/img:scale-105 transition-transform duration-500"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/20 to-transparent opacity-0 group-hover/img:opacity-100 transition-opacity flex items-end p-4 gap-2">
                      <button
                        onClick={e => {
                          e.stopPropagation();
                          openMediaStudio({ sectionId: section.id, field: 'imageUrl' });
                        }}
                        className="px-3 py-1.5 rounded-lg bg-[#0D1226]/90 border border-[#D4AF37]/60 text-[#F3E5AB] text-[11px] font-bold shadow-lg hover:bg-[#D4AF37] hover:text-black transition-all flex items-center gap-1.5 backdrop-blur-sm"
                      >
                        <ImageIcon className="w-3.5 h-3.5 text-[#D4AF37] group-hover:text-black" />
                        Replace Image
                      </button>
                      <button
                        onClick={e => {
                          e.stopPropagation();
                          regenerateSectionImage(section.id);
                        }}
                        className="px-3 py-1.5 rounded-lg bg-black/80 border border-white/20 text-white text-[11px] font-semibold hover:border-[#D4AF37] hover:text-[#F3E5AB] transition-colors flex items-center gap-1.5 backdrop-blur-sm"
                        title="AI Regenerate Visual"
                      >
                        <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
                        Regenerate
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        );
      }

      case 'features':
        return (
          <div className="py-16 px-6 md:px-12 max-w-6xl mx-auto">
            <div className="mb-10">
              <h2
                contentEditable
                suppressContentEditableWarning
                onBlur={e => onUpdateContent('heading', e.currentTarget.textContent)}
                className="text-2xl md:text-3xl font-bold tracking-tight mb-2 outline-none cursor-text hover:bg-white/5 rounded px-1"
                style={{ color: textCol }}
              >
                {c.heading}
              </h2>
              <p
                contentEditable
                suppressContentEditableWarning
                onBlur={e => onUpdateContent('subheading', e.currentTarget.textContent)}
                className="text-sm max-w-xl outline-none cursor-text hover:bg-white/5 rounded px-1"
                style={{ color: muted }}
              >
                {c.subheading}
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {(c.items || []).map((item: any, idx: number) => (
                <div key={idx} className="p-6 rounded-xl border border-white/10 bg-white/[0.02]">
                  <div
                    className="w-7 h-7 rounded-md flex items-center justify-center font-bold text-xs mb-3 font-mono"
                    style={{ backgroundColor: `${accent}20`, color: accent }}
                  >
                    0{idx + 1}
                  </div>
                  <h3
                    contentEditable
                    suppressContentEditableWarning
                    onBlur={e => {
                      const newItems = [...(c.items || [])];
                      newItems[idx] = { ...newItems[idx], title: e.currentTarget.textContent };
                      onUpdateContent('items', newItems);
                    }}
                    className="text-base font-semibold mb-2 outline-none cursor-text hover:bg-white/5 rounded"
                    style={{ color: textCol }}
                  >
                    {item.title}
                  </h3>
                  <p
                    contentEditable
                    suppressContentEditableWarning
                    onBlur={e => {
                      const newItems = [...(c.items || [])];
                      newItems[idx] = { ...newItems[idx], desc: e.currentTarget.textContent };
                      onUpdateContent('items', newItems);
                    }}
                    className="text-xs leading-relaxed outline-none cursor-text hover:bg-white/5 rounded"
                    style={{ color: muted }}
                  >
                    {item.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        );

      case 'showcase':
        return (
          <div className="py-16 px-6 md:px-12 max-w-6xl mx-auto">
            <div className="mb-10">
              <h2
                contentEditable
                suppressContentEditableWarning
                onBlur={e => onUpdateContent('heading', e.currentTarget.textContent)}
                className="text-2xl md:text-3xl font-bold tracking-tight mb-2 outline-none cursor-text hover:bg-white/5 rounded px-1"
                style={{ color: textCol }}
              >
                {c.heading}
              </h2>
              <p
                contentEditable
                suppressContentEditableWarning
                onBlur={e => onUpdateContent('subheading', e.currentTarget.textContent)}
                className="text-sm max-w-xl outline-none cursor-text hover:bg-white/5 rounded px-1"
                style={{ color: muted }}
              >
                {c.subheading}
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {(c.items || []).map((item: any, idx: number) => (
                <div key={idx} className="rounded-xl border border-white/10 bg-white/[0.03] overflow-hidden flex flex-col justify-between group/card">
                  {item.imageUrl && (
                    <div className="relative aspect-[16/10] overflow-hidden bg-black/40 border-b border-white/10 group/img">
                      <img
                        src={item.imageUrl}
                        alt={item.title || 'Showcase'}
                        className="w-full h-full object-cover group-hover/card:scale-105 transition-transform duration-500"
                      />
                      <div className="absolute inset-0 bg-black/60 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center gap-2 p-2 backdrop-blur-[2px]">
                        <button
                          onClick={e => {
                            e.stopPropagation();
                            openMediaStudio({ sectionId: section.id, field: 'imageUrl', itemIndex: idx });
                          }}
                          className="px-2.5 py-1 rounded bg-[#0D1226]/90 border border-[#D4AF37]/60 text-white text-[11px] font-bold shadow hover:bg-[#D4AF37] hover:text-black transition-colors flex items-center gap-1"
                        >
                          <ImageIcon className="w-3 h-3 text-[#D4AF37]" />
                          Replace
                        </button>
                      </div>
                    </div>
                  )}
                  <div className="p-6 flex-1 flex flex-col justify-between">
                    <div>
                      <span className="text-[11px] uppercase tracking-wider font-mono font-medium" style={{ color: accent }}>
                        {item.tag}
                      </span>
                      <h3 className="text-lg font-bold mt-2 mb-2" style={{ color: textCol }}>
                        {item.title}
                      </h3>
                      {item.desc && (
                        <p className="text-xs mb-4 line-clamp-2" style={{ color: muted }}>
                          {item.desc}
                        </p>
                      )}
                    </div>
                    <div className="pt-4 border-t border-white/10 flex items-center justify-between text-xs">
                      <span className="font-semibold" style={{ color: textCol }}>
                        {item.price}
                      </span>
                      <span className="text-[11px] opacity-70" style={{ color: muted }}>
                        Learn More →
                      </span>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );

      case 'stats':
        return (
          <div className="py-12 px-6 md:px-12 max-w-5xl mx-auto">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-8 text-center">
              {(c.items || []).map((item: any, idx: number) => (
                <div key={idx} className="p-4">
                  <div
                    contentEditable
                    suppressContentEditableWarning
                    onBlur={e => {
                      const newItems = [...(c.items || [])];
                      newItems[idx] = { ...newItems[idx], value: e.currentTarget.textContent };
                      onUpdateContent('items', newItems);
                    }}
                    className="text-3xl md:text-4xl font-extrabold tracking-tight mb-2 font-mono outline-none cursor-text"
                    style={{ color: textCol }}
                  >
                    {item.value}
                  </div>
                  <div
                    contentEditable
                    suppressContentEditableWarning
                    onBlur={e => {
                      const newItems = [...(c.items || [])];
                      newItems[idx] = { ...newItems[idx], label: e.currentTarget.textContent };
                      onUpdateContent('items', newItems);
                    }}
                    className="text-xs leading-normal outline-none cursor-text"
                    style={{ color: muted }}
                  >
                    {item.label}
                  </div>
                </div>
              ))}
            </div>
          </div>
        );

      case 'testimonials':
        return (
          <div className="py-16 px-6 md:px-12 max-w-4xl mx-auto text-center">
            <blockquote
              contentEditable
              suppressContentEditableWarning
              onBlur={e => onUpdateContent('quote', e.currentTarget.textContent)}
              className="text-xl md:text-2xl font-medium tracking-tight leading-relaxed mb-6 outline-none cursor-text hover:bg-white/5 rounded px-2"
              style={{ color: textCol }}
            >
              “{c.quote}”
            </blockquote>
            <div
              contentEditable
              suppressContentEditableWarning
              onBlur={e => onUpdateContent('author', e.currentTarget.textContent)}
              className="font-semibold text-sm outline-none cursor-text"
              style={{ color: accent }}
            >
              {c.author}
            </div>
            <div
              contentEditable
              suppressContentEditableWarning
              onBlur={e => onUpdateContent('role', e.currentTarget.textContent)}
              className="text-xs mt-1 outline-none cursor-text"
              style={{ color: muted }}
            >
              {c.role}
            </div>
          </div>
        );

      case 'pricing':
        return (
          <div className="py-16 px-6 md:px-12 max-w-5xl mx-auto">
            <div className="text-center mb-12">
              <h2 className="text-2xl md:text-3xl font-bold tracking-tight mb-2" style={{ color: textCol }}>
                {c.heading || 'Investment & Plans'}
              </h2>
              <p className="text-xs md:text-sm" style={{ color: muted }}>
                {c.subheading}
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-3xl mx-auto">
              {(c.items || []).map((item: any, idx: number) => (
                <div
                  key={idx}
                  className={`p-6 rounded-xl border ${
                    item.badge ? 'border-amber-400/40 bg-white/[0.04]' : 'border-white/10 bg-white/[0.02]'
                  } relative flex flex-col justify-between`}
                >
                  <div>
                    {item.badge && (
                      <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-400 text-slate-950 inline-block mb-3">
                        {item.badge}
                      </span>
                    )}
                    <h3 className="text-lg font-bold" style={{ color: textCol }}>
                      {item.tier}
                    </h3>
                    <div className="mt-3 mb-2 flex items-baseline gap-1">
                      <span className="text-3xl font-extrabold tracking-tight font-mono" style={{ color: textCol }}>
                        {item.price}
                      </span>
                      <span className="text-xs" style={{ color: muted }}>
                        / {item.cadence || 'mo'}
                      </span>
                    </div>
                    <p className="text-xs mb-5" style={{ color: muted }}>
                      {item.desc}
                    </p>
                    <ul className="space-y-2 mb-6 text-xs" style={{ color: textCol }}>
                      {(item.features || []).map((f: string, fIdx: number) => (
                        <li key={fIdx} className="flex items-center gap-2">
                          <span style={{ color: accent }}>✓</span> {f}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <button
                    className="w-full py-2.5 rounded-lg font-semibold text-xs transition-colors"
                    style={{ backgroundColor: accent, color: '#080B16' }}
                  >
                    Select Plan
                  </button>
                </div>
              ))}
            </div>
          </div>
        );

      case 'cta':
        return (
          <div className="py-16 px-6 md:px-12 max-w-4xl mx-auto text-center">
            <div className="p-8 md:p-12 rounded-2xl border border-white/10 bg-gradient-to-tr from-white/[0.03] to-white/[0.01]">
              <h2
                contentEditable
                suppressContentEditableWarning
                onBlur={e => onUpdateContent('title', e.currentTarget.textContent)}
                className="text-2xl md:text-4xl font-extrabold tracking-tight mb-3 outline-none cursor-text hover:bg-white/5 rounded"
                style={{ color: textCol }}
              >
                {c.title}
              </h2>
              <p
                contentEditable
                suppressContentEditableWarning
                onBlur={e => onUpdateContent('subtitle', e.currentTarget.textContent)}
                className="text-sm max-w-xl mx-auto mb-6 outline-none cursor-text hover:bg-white/5 rounded"
                style={{ color: muted }}
              >
                {c.subtitle}
              </p>
              <span
                contentEditable
                suppressContentEditableWarning
                onBlur={e => onUpdateContent('buttonText', e.currentTarget.textContent)}
                className="inline-block px-7 py-3 font-bold text-xs rounded-lg shadow-lg outline-none cursor-text"
                style={{ backgroundColor: accent, color: '#080B16' }}
              >
                {c.buttonText || 'Take Action'}
              </span>
              {c.disclaimer && (
                <div
                  contentEditable
                  suppressContentEditableWarning
                  onBlur={e => onUpdateContent('disclaimer', e.currentTarget.textContent)}
                  className="mt-4 text-[11px] opacity-70 outline-none cursor-text"
                  style={{ color: muted }}
                >
                  {c.disclaimer}
                </div>
              )}
            </div>
          </div>
        );

      case 'contact':
        return (
          <div id="contact" className="py-16 px-6 md:px-12 max-w-5xl mx-auto">
            <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-start">
              <div className="md:col-span-5 space-y-4">
                <h2
                  contentEditable
                  suppressContentEditableWarning
                  onBlur={e => onUpdateContent('heading', e.currentTarget.textContent)}
                  className="text-2xl md:text-3xl font-extrabold tracking-tight outline-none cursor-text hover:bg-white/5 rounded"
                  style={{ color: textCol }}
                >
                  {c.heading || `Connect With ${project.name}`}
                </h2>
                <p
                  contentEditable
                  suppressContentEditableWarning
                  onBlur={e => onUpdateContent('subheading', e.currentTarget.textContent)}
                  className="text-xs md:text-sm leading-relaxed outline-none cursor-text hover:bg-white/5 rounded"
                  style={{ color: muted }}
                >
                  {c.subheading || 'Our team reviews every inquiry and responds within one business day.'}
                </p>
                <div className="pt-2 space-y-2 text-xs" style={{ color: muted }}>
                  <div>
                    <strong style={{ color: textCol }}>Direct Email:</strong>{' '}
                    <span>{c.email || `concierge@${project.slug || 'nexoraforge'}.io`}</span>
                  </div>
                  {c.address && (
                    <div>
                      <strong style={{ color: textCol }}>Location:</strong> <span>{c.address}</span>
                    </div>
                  )}
                </div>
              </div>

              <form
                onClick={e => e.stopPropagation()}
                onSubmit={async e => {
                  e.preventDefault();
                  setIsSubmittingContact(true);
                  setContactSuccessNote(null);
                  try {
                    const token = localStorage.getItem('nexora_session_token');
                    const isLocalPreview = !token || project.id.startsWith('demo-sandbox-') || project.id.startsWith('template-');
                    if (isLocalPreview) {
                      setContactSuccessNote(`Preview inquiry recorded locally for ${contactName || 'Visitor'} (${contactTopic}). Save project to a registered account to persist leads.`);
                      setContactName('');
                      setContactEmail('');
                      setContactMessage('');
                      showToast('Smart Contact Form preview confirmed!', 'success');
                      return;
                    }
                    const res = await fetch(`/api/projects/${project.id}/forms/submit`, {
                      method: 'POST',
                      headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${token}`,
                        'x-session-token': token
                      },
                      body: JSON.stringify({
                        data: {
                          fullName: contactName,
                          email: contactEmail,
                          inquiryType: contactTopic,
                          message: contactMessage
                        }
                      })
                    });
                    const data = await res.json();
                    if (res.ok && data.confirmed) {
                      setContactSuccessNote(
                        data.message || `Inquiry stored (${data.submission?.id}) and routed to ${data.submission?.category}.`
                      );
                      setContactName('');
                      setContactEmail('');
                      setContactMessage('');
                      showToast('Smart Contact Form inquiry confirmed by backend!', 'success');
                    } else {
                      showToast(data.error || 'Could not submit inquiry.', 'error');
                    }
                  } catch {
                    showToast('Network error submitting inquiry.', 'error');
                  } finally {
                    setIsSubmittingContact(false);
                  }
                }}
                className="md:col-span-7 p-6 rounded-2xl border border-white/10 bg-black/30 space-y-3.5"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold mb-1" style={{ color: textCol }}>
                      Full Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={contactName}
                      onChange={e => setContactName(e.target.value)}
                      placeholder="Your name"
                      className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1" style={{ color: textCol }}>
                      Email Address *
                    </label>
                    <input
                      type="email"
                      required
                      value={contactEmail}
                      onChange={e => setContactEmail(e.target.value)}
                      placeholder="you@company.com"
                      className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1" style={{ color: textCol }}>
                    Inquiry Category
                  </label>
                  <select
                    value={contactTopic}
                    onChange={e => setContactTopic(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                  >
                    <option value="Sales & Pricing">Sales & Pricing</option>
                    <option value="Customer Support">Customer Support</option>
                    <option value="Booking / Consultation">Booking / Consultation</option>
                    <option value="Partnership">Partnership</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold mb-1" style={{ color: textCol }}>
                    Message *
                  </label>
                  <textarea
                    rows={3}
                    required
                    value={contactMessage}
                    onChange={e => setContactMessage(e.target.value)}
                    placeholder="How can our team assist you?"
                    className="w-full px-3 py-2 rounded-lg bg-black/50 border border-white/15 text-xs text-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isSubmittingContact}
                  className="w-full py-2.5 rounded-lg font-extrabold text-xs transition-opacity disabled:opacity-50"
                  style={{ backgroundColor: accent, color: '#080B16' }}
                >
                  {isSubmittingContact ? 'Confirming Storage...' : c.buttonText || 'Send Verified Inquiry'}
                </button>
                {contactSuccessNote && (
                  <div className="p-2.5 rounded-lg bg-emerald-500/15 border border-emerald-500/30 text-[11px] text-emerald-200">
                    ✓ {contactSuccessNote}
                  </div>
                )}
              </form>
            </div>
          </div>
        );

      case 'footer':
        return (
          <footer className="py-10 px-6 md:px-12 border-t border-white/10" style={{ color: muted }}>
            <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-4 text-xs">
              <div>
                <div className="font-bold text-sm tracking-tight mb-1" style={{ color: textCol }}>
                  {c.brandText || project.name}
                </div>
                <div>{c.tagline}</div>
              </div>
              <div>{c.copyright || `© 2026 ${project.name}. All rights reserved.`}</div>
              <div className="flex items-center gap-4">
                {(c.links || []).map((l: string, idx: number) => (
                  <span key={idx} className="hover:underline cursor-pointer">
                    {l}
                  </span>
                ))}
              </div>
            </div>
          </footer>
        );

      case 'ecommerce_catalog':
        return (
          <div className="py-16 px-6 md:px-12 max-w-6xl mx-auto">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-10">
              <div>
                <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-white/5 border border-white/10 text-[10px] font-mono uppercase tracking-widest mb-2" style={{ color: accent }}>
                  <ShoppingBag className="w-3 h-3" /> Verified Storefront Catalog
                </div>
                <h2
                  contentEditable
                  suppressContentEditableWarning
                  onBlur={e => onUpdateContent('heading', e.currentTarget.textContent)}
                  className="text-2xl md:text-3xl font-bold outline-none"
                  style={{ color: textCol }}
                >
                  {c.heading || `${project.name} Online Store`}
                </h2>
                <p
                  contentEditable
                  suppressContentEditableWarning
                  onBlur={e => onUpdateContent('subheading', e.currentTarget.textContent)}
                  className="text-sm mt-1 outline-none"
                  style={{ color: muted }}
                >
                  {c.subheading || 'Browse products with live stock validation and Test-Mode Sandbox Checkout.'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={e => {
                    e.stopPropagation();
                    openPhase7Modal('products');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-semibold text-white transition-all"
                >
                  Manage Inventory
                </button>
                <button
                  type="button"
                  onClick={e => {
                    e.stopPropagation();
                    openPhase7Modal('cart-checkout');
                  }}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-extrabold transition-all"
                  style={{ backgroundColor: accent, color: '#080B16' }}
                >
                  Open Live Cart & Checkout
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {(c.items || []).map((item: any, idx: number) => (
                <div key={idx} className="rounded-xl border border-white/10 bg-white/[0.03] overflow-hidden flex flex-col justify-between group/card">
                  <div>
                    <div className="relative h-52 bg-black/40 overflow-hidden">
                      {item.imageUrl ? (
                        <img src={item.imageUrl} alt={item.title} className="w-full h-full object-cover group-hover/card:scale-105 transition-transform duration-300" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-xs text-slate-500">Product Image</div>
                      )}
                      <span className="absolute top-2.5 left-2.5 px-2 py-0.5 rounded bg-black/80 border border-white/15 text-[10px] font-mono text-amber-300">
                        {item.tag || 'Sample Item'}
                      </span>
                      <button
                        type="button"
                        onClick={e => {
                          e.stopPropagation();
                          openMediaStudio({ sectionId: section.id, field: 'imageUrl', itemIndex: idx });
                        }}
                        className="absolute bottom-2 right-2 px-2 py-1 rounded bg-black/80 text-[10px] text-white opacity-0 group-hover/card:opacity-100 transition-opacity flex items-center gap-1"
                      >
                        <ImageIcon className="w-3 h-3" /> Replace Photo
                      </button>
                    </div>
                    <div className="p-5">
                      <h3 className="text-base font-bold" style={{ color: textCol }}>
                        {item.title}
                      </h3>
                      <div className="text-sm font-mono font-bold mt-1" style={{ color: accent }}>
                        {item.price || '$68.00'}
                      </div>
                    </div>
                  </div>
                  <div className="px-5 pb-5">
                    <button
                      type="button"
                      onClick={e => {
                        e.stopPropagation();
                        openPhase7Modal('cart-checkout');
                      }}
                      className="w-full py-2 rounded-lg text-xs font-extrabold transition-opacity hover:opacity-90"
                      style={{ backgroundColor: accent, color: '#080B16' }}
                    >
                      Add to Cart · Checkout
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );

      case 'product_detail':
        return (
          <div className="py-16 px-6 md:px-12 max-w-6xl mx-auto">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center rounded-2xl border border-white/10 bg-white/[0.02] p-6 md:p-10">
              <div className="lg:col-span-6 relative rounded-xl overflow-hidden bg-black/40 border border-white/10 h-80 md:h-96">
                {c.imageUrl ? (
                  <img src={c.imageUrl} alt={c.title} className="w-full h-full object-cover" />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs text-slate-500">Product Detail Photography</div>
                )}
                <button
                  type="button"
                  onClick={e => {
                    e.stopPropagation();
                    openMediaStudio({ sectionId: section.id, field: 'imageUrl' });
                  }}
                  className="absolute bottom-3 right-3 px-3 py-1.5 rounded-lg bg-black/80 border border-white/20 text-xs text-white flex items-center gap-1.5"
                >
                  <ImageIcon className="w-3.5 h-3.5 text-[#D4AF37]" /> Replace Product Image
                </button>
              </div>
              <div className="lg:col-span-6 space-y-4">
                <div className="flex items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded bg-amber-500/15 border border-amber-500/30 text-[10px] font-mono text-amber-300">
                    {c.availability || 'In Stock (Sample Inventory)'}
                  </span>
                  <span className="text-[11px] font-mono text-slate-400">SKU: {c.sku || 'SF-SMPL-001'}</span>
                </div>
                <h2
                  contentEditable
                  suppressContentEditableWarning
                  onBlur={e => onUpdateContent('title', e.currentTarget.textContent)}
                  className="text-2xl md:text-3xl font-bold outline-none"
                  style={{ color: textCol }}
                >
                  {c.title || 'Signature Reserve Vessel (Sample)'}
                </h2>
                <div className="text-xl font-mono font-bold" style={{ color: accent }}>
                  {c.price || '$68.00'}
                </div>
                <p
                  contentEditable
                  suppressContentEditableWarning
                  onBlur={e => onUpdateContent('description', e.currentTarget.textContent)}
                  className="text-sm leading-relaxed outline-none"
                  style={{ color: muted }}
                >
                  {c.description || 'Crafted in small batches with sustainable botanical ingredients and presented in a reusable vessel.'}
                </p>

                {Array.isArray(c.variants) && c.variants.length > 0 && (
                  <div>
                    <label className="block text-[11px] font-mono uppercase tracking-wider mb-2" style={{ color: muted }}>
                      Select Option / Variant
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {c.variants.map((v: string, i: number) => (
                        <button
                          key={i}
                          type="button"
                          onClick={e => {
                            e.stopPropagation();
                            setSelectedVariantIdx(i);
                          }}
                          className={`px-3 py-1.5 rounded-lg text-xs font-semibold border transition-all ${
                            selectedVariantIdx === i
                              ? 'border-[#D4AF37] bg-[#D4AF37]/15 text-white'
                              : 'border-white/15 bg-black/30 text-slate-300'
                          }`}
                        >
                          {v}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div className="pt-3 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={e => {
                      e.stopPropagation();
                      openPhase7Modal('cart-checkout');
                    }}
                    className="px-6 py-3 rounded-xl font-extrabold text-xs transition-all"
                    style={{ backgroundColor: accent, color: '#080B16' }}
                  >
                    Add to Shopping Cart
                  </button>
                  <button
                    type="button"
                    onClick={e => {
                      e.stopPropagation();
                      openPhase7Modal('products');
                    }}
                    className="px-4 py-3 rounded-xl border border-white/15 bg-white/5 text-xs font-semibold text-white hover:bg-white/10"
                  >
                    Edit Product & Variants
                  </button>
                </div>
              </div>
            </div>
          </div>
        );

      case 'collections_grid':
        return (
          <div className="py-16 px-6 md:px-12 max-w-6xl mx-auto">
            <div className="text-center max-w-2xl mx-auto mb-10">
              <h2
                contentEditable
                suppressContentEditableWarning
                onBlur={e => onUpdateContent('heading', e.currentTarget.textContent)}
                className="text-2xl md:text-3xl font-bold outline-none"
                style={{ color: textCol }}
              >
                {c.heading || 'Curated Store Collections'}
              </h2>
              <p
                contentEditable
                suppressContentEditableWarning
                onBlur={e => onUpdateContent('subheading', e.currentTarget.textContent)}
                className="text-sm mt-2 outline-none"
                style={{ color: muted }}
              >
                {c.subheading || 'Explore products organized by seasonal theme and signature series.'}
              </p>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {(c.items || []).map((col: any, idx: number) => (
                <div key={idx} className="rounded-xl border border-white/10 bg-white/[0.03] overflow-hidden">
                  {col.imageUrl && (
                    <div className="h-44 bg-black/40 overflow-hidden">
                      <img src={col.imageUrl} alt={col.title} className="w-full h-full object-cover" />
                    </div>
                  )}
                  <div className="p-5">
                    <span className="text-[10px] font-mono uppercase tracking-widest" style={{ color: accent }}>
                      {col.tag || 'Collection'}
                    </span>
                    <h3 className="text-lg font-bold mt-1" style={{ color: textCol }}>
                      {col.title}
                    </h3>
                    <p className="text-xs mt-1.5 leading-relaxed" style={{ color: muted }}>
                      {col.desc}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        );

      case 'shopping_cart':
        return (
          <div className="py-16 px-6 md:px-12 max-w-5xl mx-auto">
            <div className="rounded-2xl border border-white/15 bg-black/40 p-6 md:p-8">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-white/10">
                <div>
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-widest text-amber-300">
                    <ShieldCheck className="w-3.5 h-3.5" /> Server-Verified Cart & Checkout
                  </span>
                  <h2 className="text-2xl font-bold mt-1" style={{ color: textCol }}>
                    {c.heading || 'Shopping Cart & Customer Checkout'}
                  </h2>
                  <p className="text-xs mt-1" style={{ color: muted }}>
                    {c.subheading || 'Supports live quantity updates, shipping rules, discount codes (LUXURY10), and idempotent order creation.'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={e => {
                    e.stopPropagation();
                    openPhase7Modal('cart-checkout');
                  }}
                  className="px-5 py-2.5 rounded-xl font-extrabold text-xs whitespace-nowrap"
                  style={{ backgroundColor: accent, color: '#080B16' }}
                >
                  Launch Interactive Checkout
                </button>
              </div>
              <div className="mt-5 p-4 rounded-xl bg-amber-500/10 border border-amber-500/25 text-xs text-amber-200 flex items-start gap-3">
                <Tag className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                <div>
                  <div className="font-bold">Payment Separation & Sandbox Safeguard</div>
                  <div className="text-[11px] text-amber-200/80 mt-0.5">
                    {c.paymentNotice ||
                      'NEXORA SiteForge platform subscription billing is strictly separated from Merchant Customer Checkout. Until a verified Stripe Connect account is linked, orders process in Test-Mode Sandbox Checkout.'}
                  </div>
                </div>
              </div>
            </div>
          </div>
        );

      case 'shipping_returns':
        return (
          <div className="py-16 px-6 md:px-12 max-w-5xl mx-auto">
            <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-widest mb-2" style={{ color: accent }}>
              <Truck className="w-4 h-4" /> Store Policies & Fulfillment
            </div>
            <h2
              contentEditable
              suppressContentEditableWarning
              onBlur={e => onUpdateContent('heading', e.currentTarget.textContent)}
              className="text-2xl md:text-3xl font-bold mb-6 outline-none"
              style={{ color: textCol }}
            >
              {c.heading || 'Shipping & Returns Information'}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
              <div className="p-5 rounded-xl border border-white/10 bg-white/[0.03]">
                <h3 className="text-sm font-bold mb-2" style={{ color: textCol }}>
                  Shipping & Dispatch Policy
                </h3>
                <p
                  contentEditable
                  suppressContentEditableWarning
                  onBlur={e => onUpdateContent('shippingPolicy', e.currentTarget.textContent)}
                  className="text-xs leading-relaxed outline-none"
                  style={{ color: muted }}
                >
                  {c.shippingPolicy || 'Complimentary insured ground shipping on qualifying orders. Standard dispatch within 1–2 business days.'}
                </p>
              </div>
              <div className="p-5 rounded-xl border border-white/10 bg-white/[0.03]">
                <h3 className="text-sm font-bold mb-2" style={{ color: textCol }}>
                  Returns & Exchanges Policy
                </h3>
                <p
                  contentEditable
                  suppressContentEditableWarning
                  onBlur={e => onUpdateContent('returnsPolicy', e.currentTarget.textContent)}
                  className="text-xs leading-relaxed outline-none"
                  style={{ color: muted }}
                >
                  {c.returnsPolicy || 'Unused items in original packaging are eligible for return or exchange within 30 days of delivery.'}
                </p>
              </div>
            </div>
          </div>
        );

      case 'appointment_booking':
        return (
          <div className="py-16 px-6 md:px-12 max-w-5xl mx-auto">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 rounded-2xl border border-white/15 bg-black/40 p-6 md:p-8">
              <div className="lg:col-span-5 space-y-3">
                <div className="inline-flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-widest" style={{ color: accent }}>
                  <Calendar className="w-3.5 h-3.5" /> Live Appointment Scheduler
                </div>
                <h2
                  contentEditable
                  suppressContentEditableWarning
                  onBlur={e => onUpdateContent('heading', e.currentTarget.textContent)}
                  className="text-2xl font-bold outline-none"
                  style={{ color: textCol }}
                >
                  {c.heading || 'Book a Service Appointment'}
                </h2>
                <p className="text-xs leading-relaxed" style={{ color: muted }}>
                  {c.subheading || 'Select a service, date, and time. Server-side availability validation prevents double bookings automatically.'}
                </p>
                <div className="p-3 rounded-xl bg-white/5 border border-white/10 text-[11px] space-y-1" style={{ color: muted }}>
                  <div>
                    <strong className="text-white">Timezone:</strong> {c.timezone || 'America/New_York'}
                  </div>
                  <div>
                    <strong className="text-white">Hours:</strong> Mon–Fri 09:00–17:00, Sat 10:00–15:00
                  </div>
                  <div>
                    <strong className="text-white">Cancellation Policy:</strong> {c.cancellationPolicy || '24 hours notice required.'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={e => {
                    e.stopPropagation();
                    openPhase7Modal('booking');
                  }}
                  className="px-4 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-white border border-white/15"
                >
                  Configure Services & Calendar
                </button>
              </div>

              <form
                onClick={e => e.stopPropagation()}
                onSubmit={async e => {
                  e.preventDefault();
                  if (!bookingCustomerName.trim() || !bookingCustomerEmail.trim()) return;
                  setIsBookingSubmitting(true);
                  setBookingStatusNote(null);
                  try {
                    const token = localStorage.getItem('nexora_session_token');
                    const isLocalPreview = !token || project.id.startsWith('demo-sandbox-') || project.id.startsWith('template-');
                    if (isLocalPreview) {
                      setBookingStatusNote({
                        ok: true,
                        text: `Preview appointment confirmed for ${bookingDate} at ${bookingTime}. Save project to persist calendar bookings.`
                      });
                      showToast('Preview appointment confirmed!', 'success');
                      return;
                    }
                    const res = await fetch(`/api/projects/${project.id}/booking/appointments`, {
                      method: 'POST',
                      headers: {
                        'Content-Type': 'application/json',
                        Authorization: `Bearer ${token}`,
                        'x-session-token': token
                      },
                      body: JSON.stringify({
                        serviceId: bookingServiceId,
                        date: bookingDate,
                        startTime: bookingTime,
                        customerName: bookingCustomerName,
                        customerEmail: bookingCustomerEmail
                      })
                    });
                    const data = await res.json();
                    if (!res.ok) {
                      setBookingStatusNote({ ok: false, text: data.error || 'Time slot conflict detected.' });
                      showToast(data.error || 'Double-booking prevented', 'error');
                    } else {
                      setBookingStatusNote({ ok: true, text: data.message || 'Appointment confirmed!' });
                      showToast('Appointment booked and added to calendar', 'success');
                    }
                  } catch {
                    setBookingStatusNote({ ok: false, text: 'Network error while booking appointment.' });
                  } finally {
                    setIsBookingSubmitting(false);
                  }
                }}
                className="lg:col-span-7 space-y-3 bg-white/[0.02] p-5 rounded-xl border border-white/10"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-semibold mb-1" style={{ color: textCol }}>
                      Service
                    </label>
                    <select
                      value={bookingServiceId}
                      onChange={e => setBookingServiceId(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-lg bg-black/60 border border-white/15 text-xs text-white"
                    >
                      <option value="srv-1">Private Consultation (45m · $85)</option>
                      <option value="srv-2">Bespoke Design Session (90m · $195)</option>
                      <option value="srv-3">Express Follow-Up (30m · $45)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1" style={{ color: textCol }}>
                      Date (Mon–Sat)
                    </label>
                    <input
                      type="date"
                      value={bookingDate}
                      onChange={e => setBookingDate(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-lg bg-black/60 border border-white/15 text-xs text-white"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-semibold mb-1" style={{ color: textCol }}>
                      Start Time
                    </label>
                    <input
                      type="time"
                      value={bookingTime}
                      onChange={e => setBookingTime(e.target.value)}
                      className="w-full px-2.5 py-2 rounded-lg bg-black/60 border border-white/15 text-xs text-white"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="text"
                    required
                    value={bookingCustomerName}
                    onChange={e => setBookingCustomerName(e.target.value)}
                    placeholder="Client Full Name *"
                    className="w-full px-3 py-2 rounded-lg bg-black/60 border border-white/15 text-xs text-white"
                  />
                  <input
                    type="email"
                    required
                    value={bookingCustomerEmail}
                    onChange={e => setBookingCustomerEmail(e.target.value)}
                    placeholder="Client Email Address *"
                    className="w-full px-3 py-2 rounded-lg bg-black/60 border border-white/15 text-xs text-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={isBookingSubmitting}
                  className="w-full py-2.5 rounded-lg font-extrabold text-xs transition-opacity disabled:opacity-50"
                  style={{ backgroundColor: accent, color: '#080B16' }}
                >
                  {isBookingSubmitting ? 'Checking Slot Availability...' : 'Confirm Appointment Slot'}
                </button>
                {bookingStatusNote && (
                  <div
                    className={`p-2.5 rounded-lg border text-[11px] ${
                      bookingStatusNote.ok
                        ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-200'
                        : 'bg-rose-500/15 border-rose-500/30 text-rose-200'
                    }`}
                  >
                    {bookingStatusNote.text}
                  </div>
                )}
              </form>
            </div>
          </div>
        );

      default:
        return (
          <div className="p-8 text-center text-xs text-slate-400">
            Section: {section.name} ({section.type})
          </div>
        );
    }
  };

  return (
    <div
      onClick={e => {
        e.stopPropagation();
        onSelect();
      }}
      className={`relative group transition-all duration-200 border-b border-white/5 ${
        isSelected ? 'ring-2 ring-[#D4AF37] ring-offset-2 ring-offset-[#080B16] z-20' : 'hover:ring-1 hover:ring-white/20'
      }`}
      style={{ backgroundColor: bg }}
    >
      {/* Floating Action Bar */}
      <div
        className={`absolute top-2 right-2 z-30 flex items-center gap-1 p-1 rounded-lg bg-black/85 backdrop-blur-md border border-white/15 shadow-xl transition-opacity ${
          isSelected ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
        }`}
      >
        <span className="text-[10px] font-mono text-slate-300 px-2 uppercase">{section.type}</span>
        <div className="w-[1px] h-3 bg-white/20" />
        <button
          onClick={e => {
            e.stopPropagation();
            onMoveUp();
          }}
          disabled={isFirst}
          title="Move section up"
          className="p-1 rounded text-slate-300 hover:text-white hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed"
        >
          <ChevronUp className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={e => {
            e.stopPropagation();
            onMoveDown();
          }}
          disabled={isLast}
          title="Move section down"
          className="p-1 rounded text-slate-300 hover:text-white hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed"
        >
          <ChevronDown className="w-3.5 h-3.5" />
        </button>
        {onRegenerate && (
          <button
            onClick={e => {
              e.stopPropagation();
              onRegenerate();
            }}
            title="Regenerate section content with AI"
            className="p-1 rounded text-[#F3E5AB] hover:bg-[#D4AF37]/20 flex items-center gap-1 text-[10px] font-semibold"
          >
            <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span className="hidden sm:inline">Regenerate</span>
          </button>
        )}
        <button
          onClick={e => {
            e.stopPropagation();
            onDuplicate();
          }}
          title="Duplicate section"
          className="p-1 rounded text-slate-300 hover:text-white hover:bg-white/10"
        >
          <Copy className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={e => {
            e.stopPropagation();
            onSelect();
          }}
          title="Open section properties"
          className="p-1 rounded text-[#D4AF37] hover:bg-[#D4AF37]/20"
        >
          <Settings className="w-3.5 h-3.5" />
        </button>
        <button
          onClick={e => {
            e.stopPropagation();
            onDelete();
          }}
          title="Delete section"
          className="p-1 rounded text-rose-400 hover:text-rose-300 hover:bg-rose-500/20"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>

      {/* Loading Overlay during section regeneration */}
      {isRegenerating && (
        <div className="absolute inset-0 bg-black/70 backdrop-blur-sm z-30 flex items-center justify-center gap-3 text-xs font-mono text-[#F3E5AB] select-none">
          <Loader2 className="w-5 h-5 animate-spin text-[#D4AF37]" />
          <span>Regenerating {section.type} content...</span>
        </div>
      )}

      {/* Rendered Live Component */}
      {renderContent()}

      {/* Quick Add Section Button on Section Boundary */}
      <div className="absolute -bottom-3 left-1/2 -translate-x-1/2 z-20 opacity-0 group-hover:opacity-100 transition-opacity">
        <button
          onClick={e => {
            e.stopPropagation();
            onAddSectionBelow();
          }}
          className="px-2.5 py-0.5 rounded-full bg-[#111827] border border-[#D4AF37]/50 text-[10px] font-semibold text-[#F3E5AB] shadow-lg flex items-center gap-1 hover:bg-[#1E293B] hover:scale-105 transition-all"
        >
          <Plus className="w-3 h-3 text-[#D4AF37]" /> Add Section
        </button>
      </div>
    </div>
  );
};
