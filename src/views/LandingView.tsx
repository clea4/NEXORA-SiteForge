/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useApp } from '../context/AppContext.tsx';
import { Logo } from '../components/brand/Logo.tsx';
import { STARTER_TEMPLATES, SUBSCRIPTION_TIERS } from '../data/templates.ts';
import {
  Sparkles,
  ArrowRight,
  Layout,
  Check,
  ChevronDown,
  Eye,
  Sliders,
  Code2,
  ShieldCheck,
  Smartphone,
  Zap,
  Mail,
  Send,
  Play,
  HelpCircle,
  Compass,
  CheckCircle2,
  AlertCircle
} from 'lucide-react';
import { AudienceSlug } from '../types/schema.ts';

const FAQ_ITEMS = [
  {
    q: 'How does NEXORA SiteForge generate editable websites rather than just mockups?',
    a: 'SiteForge integrates server-side Gemini 3.8 models to compile structured JSON component trees. Instead of hallucinated code or static raster screenshots, it constructs safe, responsive layout matrices with editable text tokens, customizable Tailwind properties, and validated components.'
  },
  {
    q: 'Can I export clean standalone HTML/CSS without dependencies?',
    a: 'Yes. With one click, SiteForge generates a production-ready package containing semantic HTML5 pages, CDN-linked Tailwind styles, and instructions. You can drop it directly into Vercel, Netlify, Cloudflare Pages, or GitHub Pages.'
  },
  {
    q: 'How does per-user project isolation work?',
    a: 'The full-stack Express backend enforces cryptographic user authentication and strict project ownership. Requests to modify or retrieve a project verify the active user ID, preventing cross-user data leakage.'
  },
  {
    q: 'Are the templates fully responsive across mobile, tablet, and desktop?',
    a: 'All 10 starter templates and AI-forged websites adhere to strict mobile-first fluid grids. The editor includes real-time viewport simulation (Desktop 1200px, Tablet 768px, and Mobile 375px) so you can review and adjust live.'
  },
  {
    q: 'Can I connect a custom domain to my published websites?',
    a: 'Creator, Business, and Agency tiers support custom domain verification. In this sandbox version, you can simulate DNS record configuration and preview how your brand domain maps to your forged pages.'
  }
];

export const LandingView: React.FC = () => {
  const {
    setCurrentView,
    setGeneratorPrompt,
    setIsAIModalOpen,
    setIsNewProjectModalOpen,
    setIsPricingModalOpen,
    setIsAuthModalOpen,
    openAuthModal,
    logout,
    setIsOnboardingOpen,
    navigateToAudience,
    launchInteractiveDemo,
    currentUser,
    setPreviewTemplate,
    setIsTemplatePreviewOpen,
    createProjectFromTemplate,
    openProject,
    showToast
  } = useApp();

  // Mini live demo state in hero
  const [demoPrompt, setDemoPrompt] = useState('An artisanal perfumery in Grasse crafting rare botanical extractions');
  const [demoIndustry, setDemoIndustry] = useState('Beauty Brand');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('annual');

  // Contact form state (connected to /api/support/tickets)
  const [contactForm, setContactForm] = useState({ name: '', email: '', message: '' });
  const [contactSubmitted, setContactSubmitted] = useState(false);

  // Verified Email Waitlist state (connected to /api/waitlist)
  const [waitlistEmail, setWaitlistEmail] = useState('');
  const [waitlistName, setWaitlistName] = useState('');
  const [waitlistSegment, setWaitlistSegment] = useState('Small Businesses');
  const [waitlistConsent, setWaitlistConsent] = useState(false);
  const [waitlistSubmitting, setWaitlistSubmitting] = useState(false);
  const [waitlistConfirmed, setWaitlistConfirmed] = useState<{
    id: string;
    email: string;
    timestamp: string;
  } | null>(null);
  const [waitlistError, setWaitlistError] = useState<string | null>(null);

  const categories = ['All', 'Fashion & Beauty', 'Dining & Hospitality', 'Architecture & Portfolio', 'Technology & SaaS', 'Real Estate'];

  const filteredTemplates = STARTER_TEMPLATES.filter(tpl => {
    if (selectedCategory === 'All') return true;
    if (selectedCategory === 'Fashion & Beauty') return tpl.industry.includes('Fashion') || tpl.industry.includes('Beauty');
    if (selectedCategory === 'Dining & Hospitality') return tpl.industry.includes('Dining') || tpl.industry.includes('Restaurant');
    if (selectedCategory === 'Architecture & Portfolio') return tpl.industry.includes('Portfolio');
    if (selectedCategory === 'Technology & SaaS') return tpl.industry.includes('Technology') || tpl.industry.includes('Digital') || tpl.industry.includes('Education');
    if (selectedCategory === 'Real Estate') return tpl.industry.includes('Real Estate');
    return true;
  });

  const handleLaunchHeroForge = () => {
    if (demoPrompt.trim()) {
      setGeneratorPrompt(demoPrompt.trim());
    }
    setCurrentView('generator');
  };

  const handleWaitlistSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setWaitlistError(null);
    if (!waitlistConsent) {
      setWaitlistError('Please check the consent box to confirm waitlist registration.');
      return;
    }

    setWaitlistSubmitting(true);
    try {
      const res = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: waitlistEmail,
          name: waitlistName,
          audienceSegment: waitlistSegment,
          consentAccepted: waitlistConsent
        })
      });
      const data = await res.json();
      if (!res.ok || !data.confirmed) {
        setWaitlistError(data.error || 'Waitlist signup could not be verified by the server.');
      } else {
        setWaitlistConfirmed({
          id: data.entry.id,
          email: data.entry.email,
          timestamp: data.entry.consentTimestamp
        });
        setWaitlistEmail('');
        setWaitlistName('');
        showToast(data.message, 'success');
      }
    } catch {
      setWaitlistError('Backend connection error — email was not submitted.');
    } finally {
      setWaitlistSubmitting(false);
    }
  };

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (contactForm.email.trim() && contactForm.message.trim()) {
      try {
        const res = await fetch('/api/support/tickets', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: contactForm.name || 'Website Visitor',
            email: contactForm.email,
            category: 'Concierge Inquiry',
            subject: 'Homepage Concierge Inquiry',
            message: contactForm.message
          })
        });
        if (res.ok) {
          setContactSubmitted(true);
          showToast('Inquiry verified and logged with our concierge team.', 'success');
          setTimeout(() => {
            setContactSubmitted(false);
            setContactForm({ name: '', email: '', message: '' });
          }, 3000);
        } else {
          showToast('Please check your email and message fields.', 'error');
        }
      } catch {
        showToast('Network error submitting inquiry.', 'error');
      }
    }
  };

  return (
    <div className="min-h-screen bg-[#080B16] text-slate-100 flex flex-col font-sans">
      {/* 3-ZONE TOP BAR CONTRACT */}
      <header className="sticky top-0 z-50 bg-[#080B16]/90 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Brand Wordmark */}
          <div onClick={() => setCurrentView('landing')} className="cursor-pointer">
            <Logo size="md" />
          </div>

          {/* Zone 2: Navigation Links */}
          <nav className="hidden md:flex items-center gap-6 text-xs font-semibold text-slate-300">
            <button
              onClick={() => setCurrentView('generator')}
              className="text-[#F3E5AB] hover:text-white transition-colors flex items-center gap-1.5 font-bold"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>AI Generator</span>
            </button>
            <button
              onClick={() => navigateToAudience('small-businesses')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Solutions
            </button>
            <a href="#templates" className="hover:text-white transition-colors whitespace-nowrap shrink-0">Templates</a>
            <a href="#pricing" className="hover:text-white transition-colors whitespace-nowrap shrink-0">Pricing</a>
            <button
              onClick={() => setCurrentView('help')}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0 flex items-center gap-1"
            >
              <HelpCircle className="w-3.5 h-3.5 text-slate-400" />
              <span>Help Center</span>
            </button>
            <a href="#waitlist" className="hover:text-white transition-colors whitespace-nowrap shrink-0">Waitlist</a>
          </nav>

          {/* Zone 3: Primary Actions */}
          <div className="flex items-center gap-3 shrink-0">
            <button
              onClick={() => launchInteractiveDemo()}
              className="px-3 py-1.5 text-xs font-semibold text-[#F3E5AB] border border-[#D4AF37]/30 bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 rounded-lg transition-colors whitespace-nowrap flex items-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>Try SiteForge</span>
            </button>
            {currentUser ? (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setCurrentView('dashboard')}
                  className="px-4 py-2 rounded-lg bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-slate-950 font-bold text-xs shadow-md hover:brightness-110 transition-all whitespace-nowrap shrink-0 flex items-center gap-2"
                >
                  <span className="w-2 h-2 rounded-full bg-emerald-700 animate-pulse" />
                  <span>Dashboard ({currentUser.name})</span>
                </button>
                <button
                  onClick={logout}
                  className="px-2.5 py-2 rounded-lg border border-white/15 bg-white/5 hover:bg-rose-500/20 text-xs font-semibold text-slate-300 hover:text-rose-200 transition-colors"
                >
                  Log Out
                </button>
              </div>
            ) : (
              <>
                <button
                  onClick={() => openAuthModal('login')}
                  className="px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white transition-colors whitespace-nowrap hidden sm:inline"
                >
                  Sign In
                </button>
                <button
                  onClick={() => openAuthModal('register')}
                  className="px-4 py-2 rounded-lg bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-slate-950 font-bold text-xs shadow-md hover:brightness-110 transition-all whitespace-nowrap shrink-0"
                >
                  Create Account
                </button>
              </>
            )}
          </div>
        </div>
      </header>

      {/* 1. HERO SECTION */}
      <section className="relative pt-24 pb-20 md:pt-36 md:pb-32 px-6 overflow-hidden border-b border-white/5">
        {/* Glow backgrounds */}
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[700px] h-[350px] bg-gradient-to-r from-[#8B5CF6]/20 via-[#D4AF37]/15 to-transparent blur-[120px] pointer-events-none" />

        <div className="max-w-5xl mx-auto text-center relative z-10 space-y-6">
          <div className="inline-flex items-center gap-2 text-xs font-mono uppercase tracking-widest text-[#F3E5AB] bg-white/[0.04] border border-white/10 px-3 py-1 rounded-full">
            <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>AI-Powered Website Creation · Nexora Ecosystem</span>
          </div>

          <h1 className="text-4xl sm:text-6xl md:text-7xl font-extrabold tracking-tight text-white font-display leading-[1.08] max-w-4xl mx-auto">
            Imagine It. <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#F3E5AB] via-[#D4AF37] to-[#A78BFA]">Forge It.</span> Launch It.
          </h1>

          <p className="text-base sm:text-lg md:text-xl text-slate-300 max-w-2xl mx-auto leading-relaxed">
            Describe your ambition in plain natural language. NEXORA SiteForge™ compiles structured design tokens, multi-page schemas, and an interactive drag-and-drop canvas with zero coding required.
          </p>

          {/* Interactive Live AI Mini-Prompt Box */}
          <div className="max-w-2xl mx-auto mt-8 p-2 rounded-2xl border border-white/15 bg-black/60 shadow-2xl backdrop-blur-md flex flex-col sm:flex-row items-center gap-2">
            <div className="flex-1 flex items-center gap-2.5 px-3 py-1.5 w-full">
              <Sparkles className="w-4 h-4 text-[#D4AF37] shrink-0" />
              <input
                type="text"
                value={demoPrompt}
                onChange={e => setDemoPrompt(e.target.value)}
                placeholder="Describe your website idea..."
                className="w-full bg-transparent text-xs text-white placeholder-slate-500 focus:outline-none"
              />
            </div>
            <button
              onClick={handleLaunchHeroForge}
              className="w-full sm:w-auto px-6 py-3 rounded-xl bg-gradient-to-r from-[#D4AF37] via-[#8B5CF6] to-[#38BDF8] text-white font-extrabold text-xs flex items-center justify-center gap-2 shadow-lg hover:brightness-110 transition-all shrink-0"
            >
              <span>Forge Website</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Sample prompts */}
          <div className="flex flex-wrap items-center justify-center gap-2 text-xs text-slate-400 pt-2">
            <span className="text-slate-500">Try prompts:</span>
            {[
              'Create a luxury flower shop website with a homepage, product gallery, shopping cart interface, contact page, and elegant lavender-and-gold styling.',
              'Organic botanical skincare atelier in Zurich',
              'Sub-5ms neural cloud inference platform'
            ].map((p, i) => (
              <button
                key={i}
                onClick={() => setDemoPrompt(p)}
                className="hover:text-[#F3E5AB] transition-colors underline underline-offset-4 decoration-white/20"
              >
                "{p.length > 68 ? `${p.slice(0, 68)}...` : p}"
              </button>
            ))}
          </div>

          {/* Try SiteForge Interactive Demo & Guided Onboarding CTAs */}
          <div className="pt-4 flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={() => launchInteractiveDemo()}
              className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-white flex items-center gap-2 transition-all"
            >
              <Play className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>Try SiteForge Interactive Demo</span>
            </button>
            <button
              onClick={() => setIsOnboardingOpen(true)}
              className="px-5 py-2.5 rounded-xl bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 border border-[#D4AF37]/30 text-xs font-semibold text-[#F3E5AB] flex items-center gap-2 transition-all"
            >
              <Compass className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>Start 6-Step Guided Onboarding</span>
            </button>
          </div>

          {/* Adjacency proof metrics */}
          <div className="pt-12 grid grid-cols-2 md:grid-cols-4 gap-6 max-w-3xl mx-auto text-center border-t border-white/10 font-mono">
            <div>
              <div className="text-2xl md:text-3xl font-extrabold text-white tabular-nums">100%</div>
              <div className="text-[11px] text-slate-400 mt-1 font-sans">Editable Output</div>
            </div>
            <div>
              <div className="text-2xl md:text-3xl font-extrabold text-white tabular-nums">10</div>
              <div className="text-[11px] text-slate-400 mt-1 font-sans">Starter Templates</div>
            </div>
            <div>
              <div className="text-2xl md:text-3xl font-extrabold text-white tabular-nums">&lt; 30s</div>
              <div className="text-[11px] text-slate-400 mt-1 font-sans">Generation Velocity</div>
            </div>
            <div>
              <div className="text-2xl md:text-3xl font-extrabold text-white tabular-nums">Zero</div>
              <div className="text-[11px] text-slate-400 mt-1 font-sans">Code Dependencies</div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. PLATFORM FEATURES / CAPABILITIES (BENTO ARCHITECTURE) */}
      <section id="features" className="py-24 px-6 max-w-7xl mx-auto space-y-12 border-b border-white/5">
        <div className="max-w-2xl">
          <div className="text-xs uppercase font-mono tracking-wider text-[#D4AF37] mb-2">
            Next-Generation Architecture
          </div>
          <h2 className="text-3xl md:text-4xl font-extrabold text-white font-display tracking-tight">
            Engineered Beyond Generic Website Builders
          </h2>
          <p className="text-sm text-slate-400 mt-2 leading-relaxed">
            Most AI tools give you a screenshot or uneditable code snippet. Nexora SiteForge outputs a structured, responsive component blueprint with a full live editor.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-8 rounded-2xl border border-white/10 bg-white/[0.02] space-y-4">
            <div className="w-10 h-10 rounded-xl bg-violet-500/10 border border-violet-500/30 flex items-center justify-center text-violet-300">
              <Sparkles className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-bold text-white font-display">Server-Side Gemini 3.8 AI</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Domain-aware models generate authentic commercial copywriting, structured section arrays, and synchronized color tokens based on your business vision.
            </p>
          </div>

          <div className="p-8 rounded-2xl border border-white/10 bg-white/[0.02] space-y-4">
            <div className="w-10 h-10 rounded-xl bg-amber-500/10 border border-amber-500/30 flex items-center justify-center text-amber-300">
              <Sliders className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-bold text-white font-display">Live Drag & Drop Canvas</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Rearrange sections, toggle paddings, update headings inline, and customize color schemes with instant visual feedback and 20-step undo/redo.
            </p>
          </div>

          <div className="p-8 rounded-2xl border border-white/10 bg-white/[0.02] space-y-4">
            <div className="w-10 h-10 rounded-xl bg-sky-500/10 border border-sky-500/30 flex items-center justify-center text-sky-300">
              <Smartphone className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-bold text-white font-display">Instant Viewport Simulation</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Seamlessly switch between Desktop (1200px), Tablet (768px), and Mobile (375px) frames with real device bounds and flawless responsive behavior.
            </p>
          </div>

          <div className="p-8 rounded-2xl border border-white/10 bg-white/[0.02] space-y-4">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-300">
              <Code2 className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-bold text-white font-display">1-Click ZIP & HTML Export</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Download clean standalone HTML files with Tailwind CDN and JSON blueprints. Zero vendor lock-in; host on Vercel, Netlify, or any server.
            </p>
          </div>

          <div className="p-8 rounded-2xl border border-white/10 bg-white/[0.02] space-y-4">
            <div className="w-10 h-10 rounded-xl bg-rose-500/10 border border-rose-500/30 flex items-center justify-center text-rose-300">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-bold text-white font-display">Strict Schema Security</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Strict schema validation stops arbitrary AI code injection. Every section passes through a validated sanitizer and strict per-user database ownership.
            </p>
          </div>

          <div className="p-8 rounded-2xl border border-white/10 bg-white/[0.02] space-y-4">
            <div className="w-10 h-10 rounded-xl bg-yellow-500/10 border border-yellow-500/30 flex items-center justify-center text-yellow-300">
              <Zap className="w-5 h-5" />
            </div>
            <h3 className="text-lg font-bold text-white font-display">Continuous Autosave</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Every edit, text change, and section movement is automatically persisted to the secure backend store with timestamps and audit trail logs.
            </p>
          </div>
        </div>
      </section>

      {/* 3. INTERACTIVE TEMPLATE GALLERY */}
      <section id="templates" className="py-24 px-6 max-w-7xl mx-auto space-y-10 border-b border-white/5">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <div className="text-xs uppercase font-mono tracking-wider text-[#D4AF37] mb-2">
              Curated Starter Collection
            </div>
            <h2 className="text-3xl md:text-4xl font-extrabold text-white font-display tracking-tight">
              10 Industry-Specific Templates
            </h2>
            <p className="text-sm text-slate-400 mt-2 max-w-xl">
              From Parisian couture ateliers to quantitative finance academies, each starter template is loaded with multi-page structure, authentic copy, and mobile responsiveness.
            </p>
          </div>

          {/* Category Tabs */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-lg">
            {categories.map(cat => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-colors ${
                  selectedCategory === cat
                    ? 'bg-[#D4AF37] text-slate-950 shadow-sm'
                    : 'bg-white/5 text-slate-400 hover:text-white'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Gallery Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredTemplates.map(tpl => (
            <div
              key={tpl.id}
              className="rounded-2xl border border-white/10 bg-[#0B0F23] overflow-hidden hover:border-[#D4AF37]/50 transition-all flex flex-col justify-between group shadow-lg"
            >
              <div
                className="h-44 p-5 flex flex-col justify-between relative overflow-hidden"
                style={{ backgroundColor: tpl.settings.theme.colors.background }}
              >
                <div className="flex items-center justify-between z-10">
                  <span
                    className="text-[10px] font-mono uppercase tracking-wider font-bold px-2 py-0.5 rounded"
                    style={{
                      backgroundColor: `${tpl.settings.theme.colors.accent}20`,
                      color: tpl.settings.theme.colors.accent
                    }}
                  >
                    {tpl.industry}
                  </span>
                  <span className="text-[10px] font-mono text-slate-400 bg-black/50 px-2 py-0.5 rounded">
                    {tpl.pages.length} {tpl.pages.length === 1 ? 'Page' : 'Pages'}
                  </span>
                </div>

                <div className="my-auto z-10 text-center">
                  <h4
                    className="text-lg font-bold"
                    style={{ color: tpl.settings.theme.colors.text }}
                  >
                    {tpl.name}
                  </h4>
                  <p
                    className="text-[11px] line-clamp-1 max-w-[220px] mx-auto mt-0.5"
                    style={{ color: tpl.settings.theme.colors.muted }}
                  >
                    {tpl.description}
                  </p>
                </div>

                <div
                  className="absolute -right-6 -bottom-6 w-28 h-28 rounded-full blur-xl opacity-20 pointer-events-none"
                  style={{ backgroundColor: tpl.settings.theme.colors.accent }}
                />
              </div>

              <div className="p-5 bg-black/20 flex-1 flex flex-col justify-between space-y-4">
                <div>
                  <h4 className="text-base font-bold text-white font-display">{tpl.name}</h4>
                  <p className="text-xs text-slate-400 mt-1 line-clamp-2 leading-relaxed">
                    {tpl.description}
                  </p>
                </div>

                <div className="pt-3 border-t border-white/10 flex items-center justify-between gap-3">
                  <button
                    onClick={() => {
                      setPreviewTemplate(tpl);
                      setIsTemplatePreviewOpen(true);
                    }}
                    className="p-1.5 text-xs text-slate-300 hover:text-white flex items-center gap-1 font-medium"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Live Preview</span>
                  </button>
                  <button
                    onClick={async () => {
                      const cloned = await createProjectFromTemplate(tpl);
                      openProject(cloned, 'editor');
                    }}
                    className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-slate-950 font-bold text-xs shadow hover:brightness-110 transition-all"
                  >
                    Use Template
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* 4. PRICING SECTION */}
      <section id="pricing" className="py-24 px-6 max-w-7xl mx-auto space-y-12 border-b border-white/5">
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <div className="text-xs uppercase font-mono tracking-wider text-[#D4AF37]">
            Subscription Architecture
          </div>
          <h2 className="text-3xl md:text-5xl font-extrabold text-white font-display tracking-tight">
            Transparent Scaling for Every Stage
          </h2>
          <p className="text-sm text-slate-400">
            Start for free to test-drive the AI generator, or unlock unlimited code exports and custom domains.
          </p>

          <div className="pt-4 flex items-center justify-center">
            <div className="p-1 rounded-xl bg-black/50 border border-white/10 flex items-center text-xs font-medium">
              <button
                onClick={() => setBillingCycle('monthly')}
                className={`px-3.5 py-1.5 rounded-lg transition-colors ${
                  billingCycle === 'monthly' ? 'bg-white/15 text-white font-bold' : 'text-slate-400 hover:text-white'
                }`}
              >
                Monthly
              </button>
              <button
                onClick={() => setBillingCycle('annual')}
                className={`px-3.5 py-1.5 rounded-lg transition-colors flex items-center gap-1.5 ${
                  billingCycle === 'annual' ? 'bg-[#D4AF37] text-slate-950 font-bold shadow' : 'text-slate-400 hover:text-white'
                }`}
              >
                Annual <span className="text-[10px] bg-black/20 px-1 py-0.2 rounded font-mono">-20%</span>
              </button>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
          {SUBSCRIPTION_TIERS.map(tier => {
            const price = billingCycle === 'annual' ? tier.priceAnnual : tier.priceMonthly;
            return (
              <div
                key={tier.id}
                className={`p-6 rounded-2xl border flex flex-col justify-between relative transition-all ${
                  tier.badge
                    ? 'border-[#D4AF37] bg-[#D4AF37]/[0.05] shadow-xl'
                    : 'border-white/10 bg-white/[0.02]'
                }`}
              >
                {tier.badge && (
                  <span className="absolute -top-2.5 right-4 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-slate-950 font-mono shadow">
                    {tier.badge}
                  </span>
                )}

                <div>
                  <h3 className="text-base font-bold text-white font-display">{tier.name}</h3>
                  <div className="mt-4 mb-2 flex items-baseline gap-1">
                    <span className="text-4xl font-extrabold text-white tracking-tight font-mono">
                      ${price}
                    </span>
                    <span className="text-xs text-slate-400 font-mono">/ mo</span>
                  </div>
                  <p className="text-xs text-slate-400 leading-relaxed mb-6 min-h-[36px]">
                    {tier.description}
                  </p>

                  <div className="space-y-2.5 mb-8 text-xs text-slate-300">
                    {tier.features.map((feat, i) => (
                      <div key={i} className="flex items-start gap-2">
                        <Check className="w-3.5 h-3.5 text-[#D4AF37] shrink-0 mt-0.5" />
                        <span className="leading-tight">{feat}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <button
                  onClick={() => setIsPricingModalOpen(true)}
                  className={`w-full py-2.5 rounded-xl font-bold text-xs transition-all ${
                    tier.badge
                      ? 'bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-slate-950 hover:brightness-110 shadow'
                      : 'bg-white/10 hover:bg-white/15 text-white'
                  }`}
                >
                  Choose {tier.name}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* 5. FAQ ACCORDION */}
      <section id="faq" className="py-24 px-6 max-w-4xl mx-auto space-y-10 border-b border-white/5">
        <div className="text-center space-y-2">
          <div className="text-xs uppercase font-mono tracking-wider text-[#D4AF37]">
            Clarity & Technical Guidance
          </div>
          <h2 className="text-3xl font-extrabold text-white font-display tracking-tight">
            Frequently Asked Questions
          </h2>
        </div>

        <div className="space-y-3">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openFaqIdx === idx;
            return (
              <div
                key={idx}
                className="rounded-xl border border-white/10 bg-white/[0.02] overflow-hidden transition-all"
              >
                <button
                  onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                  className="w-full p-5 text-left flex items-center justify-between gap-4 font-semibold text-sm text-slate-200 hover:text-white"
                >
                  <span>{item.q}</span>
                  <ChevronDown className={`w-4 h-4 text-slate-400 transition-transform ${isOpen ? 'rotate-180 text-[#D4AF37]' : ''}`} />
                </button>
                {isOpen && (
                  <div className="px-5 pb-5 pt-1 text-xs text-slate-400 leading-relaxed border-t border-white/5">
                    {item.a}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </section>

      {/* 6. CONTACT SECTION */}
      <section id="contact" className="py-24 px-6 max-w-3xl mx-auto space-y-8">
        <div className="text-center space-y-2">
          <div className="text-xs uppercase font-mono tracking-wider text-[#D4AF37]">
            Direct Concierge Desk
          </div>
          <h2 className="text-3xl font-extrabold text-white font-display tracking-tight">
            Connect with the Nexora Architects
          </h2>
          <p className="text-xs text-slate-400">
            Have questions about enterprise deployment, custom domains, or automated API generation?
          </p>
        </div>

        <form onSubmit={handleContactSubmit} className="p-8 rounded-2xl border border-white/10 bg-[#0B0F23] shadow-2xl space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Your Name</label>
              <input
                type="text"
                required
                value={contactForm.name}
                onChange={e => setContactForm({ ...contactForm, name: e.target.value })}
                placeholder="Elena Rostova"
                className="w-full px-3 py-2 text-xs rounded-lg bg-black/40 border border-white/10 text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Your Email</label>
              <input
                type="email"
                required
                value={contactForm.email}
                onChange={e => setContactForm({ ...contactForm, email: e.target.value })}
                placeholder="elena@studio.com"
                className="w-full px-3 py-2 text-xs rounded-lg bg-black/40 border border-white/10 text-white focus:outline-none focus:border-[#D4AF37]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">Message or Inquiries</label>
            <textarea
              rows={4}
              required
              value={contactForm.message}
              onChange={e => setContactForm({ ...contactForm, message: e.target.value })}
              placeholder="Tell us about your organization or requested features..."
              className="w-full px-3 py-2 text-xs rounded-lg bg-black/40 border border-white/10 text-white focus:outline-none focus:border-[#D4AF37] resize-none"
            />
          </div>

          <button
            type="submit"
            className="w-full py-3 rounded-lg bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-slate-950 font-bold text-xs flex items-center justify-center gap-2 shadow hover:brightness-110 transition-all"
          >
            <Send className="w-3.5 h-3.5" />
            <span>Send Inquiries to Concierge</span>
          </button>
        </form>
      </section>

      {/* 7. SOLUTIONS BY CUSTOMER AUDIENCE (6 DEDICATED LANDING PAGES) */}
      <section id="solutions" className="py-20 px-6 max-w-7xl mx-auto w-full border-t border-white/5 space-y-10">
        <div className="text-center max-w-2xl mx-auto space-y-2">
          <div className="text-xs uppercase font-mono tracking-wider text-[#D4AF37]">
            Dedicated Industry Solutions
          </div>
          <h2 className="text-3xl font-extrabold text-white font-display tracking-tight">
            Built for Every Creator, Business & Agency
          </h2>
          <p className="text-xs text-slate-400">
            Explore dedicated workflows, matching starter templates, and plan recommendations for your sector.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[
            {
              slug: 'small-businesses' as AudienceSlug,
              title: 'Small Businesses',
              desc: 'Local service pages, location showcases, appointment inquiries, and mobile-first layouts.'
            },
            {
              slug: 'online-stores' as AudienceSlug,
              title: 'Online Stores',
              desc: 'Editorial product grids, seasonal lookbooks, and AI-generated studio product visuals.'
            },
            {
              slug: 'content-creators' as AudienceSlug,
              title: 'Content Creators',
              desc: 'Centralized audience hubs, sponsorship media kits, and digital course showcases.'
            },
            {
              slug: 'freelancers' as AudienceSlug,
              title: 'Freelancers',
              desc: 'Productized retainer packages, client proof matrices, and authority landing pages.'
            },
            {
              slug: 'portfolios' as AudienceSlug,
              title: 'Portfolios',
              desc: 'Museum-grade monographs for architects, photographers, and spatial designers.'
            },
            {
              slug: 'agencies' as AudienceSlug,
              title: 'Agencies',
              desc: 'High-volume multi-client workspaces with clean HTML/CSS ZIP hand-offs and audit logs.'
            }
          ].map(item => (
            <button
              key={item.slug}
              onClick={() => navigateToAudience(item.slug)}
              className="p-6 rounded-2xl border border-white/10 bg-[#0D1224] hover:border-[#D4AF37]/50 text-left space-y-2 transition-all group"
            >
              <div className="flex items-center justify-between">
                <h3 className="text-base font-bold text-white font-display group-hover:text-[#F3E5AB]">
                  {item.title}
                </h3>
                <ArrowRight className="w-4 h-4 text-slate-500 group-hover:text-[#D4AF37] transition-transform group-hover:translate-x-0.5" />
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">{item.desc}</p>
              <div className="text-[11px] font-semibold text-[#D4AF37] pt-1">
                Explore {item.title} Page →
              </div>
            </button>
          ))}
        </div>
      </section>

      {/* 8. VERIFIED EMAIL WAITLIST */}
      <section id="waitlist" className="py-20 px-6 max-w-3xl mx-auto w-full border-t border-white/5">
        <div className="p-8 rounded-2xl border border-white/10 bg-[#0B0F23] space-y-5">
          <div className="space-y-1">
            <div className="text-xs font-mono uppercase tracking-wider text-[#D4AF37]">
              Verified Product Waitlist
            </div>
            <h2 className="text-2xl font-bold text-white font-display">
              Join the NEXORA SiteForge™ Release List
            </h2>
            <p className="text-xs text-slate-400">
              Receive notifications when new industry templates and automated domain provisioning launch. Consent and signup timestamps are verified by the backend.
            </p>
          </div>

          {waitlistConfirmed ? (
            <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 space-y-1">
              <div className="flex items-center gap-2 font-bold text-emerald-300">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Waitlist Registration Confirmed by Server (ID: {waitlistConfirmed.id})</span>
              </div>
              <p>
                Registered <span className="font-mono">{waitlistConfirmed.email}</span> with explicit consent timestamp{' '}
                <span className="font-mono">{new Date(waitlistConfirmed.timestamp).toLocaleString()}</span>.
              </p>
            </div>
          ) : (
            <form onSubmit={handleWaitlistSubmit} className="space-y-4">
              {waitlistError && (
                <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{waitlistError}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={waitlistName}
                  onChange={e => setWaitlistName(e.target.value)}
                  placeholder="Your Name (optional)"
                  className="px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                />
                <input
                  type="email"
                  required
                  value={waitlistEmail}
                  onChange={e => setWaitlistEmail(e.target.value)}
                  placeholder="you@domain.com"
                  className="px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                />
                <select
                  value={waitlistSegment}
                  onChange={e => setWaitlistSegment(e.target.value)}
                  className="px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                >
                  <option value="Small Businesses">Small Businesses</option>
                  <option value="Online Stores">Online Stores</option>
                  <option value="Content Creators">Content Creators</option>
                  <option value="Freelancers">Freelancers</option>
                  <option value="Portfolios">Portfolios</option>
                  <option value="Agencies">Agencies</option>
                </select>
              </div>

              <label className="flex items-start gap-2.5 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={waitlistConsent}
                  onChange={e => setWaitlistConsent(e.target.checked)}
                  className="mt-0.5 rounded border-white/20"
                />
                <span>
                  I consent to NEXORA SiteForge™ (Nexus Legacy Holdings LLC) storing my email and consent timestamp to send product updates.
                </span>
              </label>

              <button
                type="submit"
                disabled={waitlistSubmitting}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-slate-950 font-bold text-xs disabled:opacity-50"
              >
                {waitlistSubmitting ? 'Confirming with Server...' : 'Join Waitlist'}
              </button>
            </form>
          )}
        </div>
      </section>

      {/* FOOTER */}
      <footer className="py-12 px-6 border-t border-white/10 bg-[#05070D]">
        <div className="max-w-7xl mx-auto space-y-8 text-xs text-slate-500">
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 text-slate-400">
            <div className="space-y-2">
              <div className="font-bold text-white uppercase font-mono text-[11px]">Platform</div>
              <div className="flex flex-col gap-1.5 items-start">
                <button onClick={() => setCurrentView('generator')} className="hover:text-white">AI Website Generator</button>
                <button onClick={() => launchInteractiveDemo()} className="hover:text-white">Interactive Demo</button>
                <button onClick={() => setIsOnboardingOpen(true)} className="hover:text-white">Guided Onboarding</button>
                <a href="#pricing" className="hover:text-white">Pricing Plans</a>
              </div>
            </div>

            <div className="space-y-2">
              <div className="font-bold text-white uppercase font-mono text-[11px]">Customer Solutions</div>
              <div className="flex flex-col gap-1.5 items-start">
                <button onClick={() => navigateToAudience('small-businesses')} className="hover:text-white">Small Businesses</button>
                <button onClick={() => navigateToAudience('online-stores')} className="hover:text-white">Online Stores</button>
                <button onClick={() => navigateToAudience('content-creators')} className="hover:text-white">Content Creators</button>
              </div>
            </div>

            <div className="space-y-2">
              <div className="font-bold text-white uppercase font-mono text-[11px]">Portfolios & Teams</div>
              <div className="flex flex-col gap-1.5 items-start">
                <button onClick={() => navigateToAudience('freelancers')} className="hover:text-white">Freelancers</button>
                <button onClick={() => navigateToAudience('portfolios')} className="hover:text-white">Creative Portfolios</button>
                <button onClick={() => navigateToAudience('agencies')} className="hover:text-white">Digital Agencies</button>
              </div>
            </div>

            <div className="space-y-2">
              <div className="font-bold text-white uppercase font-mono text-[11px]">Resources & SEO</div>
              <div className="flex flex-col gap-1.5 items-start">
                <button onClick={() => setCurrentView('help')} className="hover:text-white">Customer Help Center</button>
                <a href="/sitemap.xml" target="_blank" rel="noreferrer" className="hover:text-white">XML Sitemap</a>
                <a href="/robots.txt" target="_blank" rel="noreferrer" className="hover:text-white">Robots.txt</a>
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-white/5 flex flex-col md:flex-row items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <Logo size="sm" showSubtitle={false} />
              <span className="text-slate-600">|</span>
              <span>Part of the Nexora Technology Ecosystem</span>
            </div>

            <div>
              © 2026 NEXORA SiteForge™ · A Nexus Legacy Holdings LLC Company. All rights reserved.
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
};
