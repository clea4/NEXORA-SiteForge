/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useApp } from '../context/AppContext.tsx';
import { Logo } from '../components/brand/Logo.tsx';
import {
  BookOpen,
  Sparkles,
  Image as ImageIcon,
  CreditCard,
  Mail,
  Send,
  CheckCircle2,
  AlertCircle,
  ArrowLeft,
  Play,
  Compass
} from 'lucide-react';

type HelpTab = 'getting-started' | 'website-tutorial' | 'image-guide' | 'billing-faq' | 'contact-support';

export const HelpCenterView: React.FC = () => {
  const {
    setCurrentView,
    currentUser,
    setIsOnboardingOpen,
    launchInteractiveDemo,
    setIsPricingModalOpen,
    showToast
  } = useApp();

  const [activeTab, setActiveTab] = useState<HelpTab>('getting-started');

  // Support ticket state (backend confirmed)
  const [name, setName] = useState(currentUser?.name || '');
  const [email, setEmail] = useState(currentUser?.email || '');
  const [category, setCategory] = useState('Technical Support');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [ticketConfirmation, setTicketConfirmation] = useState<{
    id: string;
    createdAt: string;
    subject: string;
  } | null>(null);
  const [ticketError, setTicketError] = useState<string | null>(null);

  const handleSupportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setTicketError(null);
    setSubmitting(true);

    try {
      const res = await fetch('/api/support/tickets', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, category, subject, message })
      });
      const data = await res.json();
      if (!res.ok || !data.confirmed) {
        setTicketError(data.error || 'Could not submit support ticket.');
      } else {
        setTicketConfirmation({
          id: data.ticket.id,
          createdAt: data.ticket.createdAt,
          subject: data.ticket.subject
        });
        setSubject('');
        setMessage('');
        showToast(data.message, 'success');
      }
    } catch {
      setTicketError('Network error — support ticket could not be recorded.');
    } finally {
      setSubmitting(false);
    }
  };

  const navItems: { id: HelpTab; label: string; icon: React.ReactNode }[] = [
    { id: 'getting-started', label: 'Getting Started Guide', icon: <BookOpen className="w-4 h-4" /> },
    { id: 'website-tutorial', label: 'Website Generation Tutorial', icon: <Sparkles className="w-4 h-4" /> },
    { id: 'image-guide', label: 'Image Generation Guide', icon: <ImageIcon className="w-4 h-4" /> },
    { id: 'billing-faq', label: 'Subscription & Billing FAQs', icon: <CreditCard className="w-4 h-4" /> },
    { id: 'contact-support', label: 'Contact Support', icon: <Mail className="w-4 h-4" /> }
  ];

  return (
    <div className="min-h-screen bg-[#080B16] text-slate-100 flex flex-col font-sans">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-[#080B16]/90 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <div onClick={() => setCurrentView('landing')} className="cursor-pointer">
              <Logo size="md" />
            </div>
            <span className="text-slate-600 hidden sm:inline">|</span>
            <span className="text-xs font-mono uppercase tracking-wider text-[#D4AF37] hidden sm:inline">
              Customer Help Center
            </span>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsOnboardingOpen(true)}
              className="px-3.5 py-2 rounded-lg bg-white/10 hover:bg-white/15 text-xs font-semibold text-white flex items-center gap-1.5"
            >
              <Compass className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>Launch Onboarding Wizard</span>
            </button>
            <button
              onClick={() => setCurrentView('landing')}
              className="px-3.5 py-2 rounded-lg border border-white/15 text-xs font-semibold text-slate-300 hover:text-white flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Home</span>
            </button>
          </div>
        </div>
      </header>

      <div className="max-w-7xl mx-auto w-full px-6 py-12 grid grid-cols-1 lg:grid-cols-12 gap-8 flex-1">
        {/* Sidebar Navigation */}
        <aside className="lg:col-span-3 space-y-2">
          <div className="text-xs font-mono uppercase tracking-wider text-slate-400 px-3 mb-3">
            Documentation & Support
          </div>
          {navItems.map(item => (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`w-full px-4 py-3 rounded-xl text-xs font-semibold flex items-center gap-3 text-left transition-all ${
                activeTab === item.id
                  ? 'bg-[#D4AF37] text-slate-950 font-bold shadow'
                  : 'text-slate-300 hover:text-white hover:bg-white/5'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          ))}
        </aside>

        {/* Main Content Area */}
        <main className="lg:col-span-9 p-8 rounded-2xl bg-[#101528] border border-white/10 space-y-8">
          {activeTab === 'getting-started' && (
            <div className="space-y-6">
              <div>
                <div className="text-xs font-mono uppercase tracking-wider text-[#D4AF37] mb-1">
                  01. Getting Started Guide
                </div>
                <h1 className="text-2xl md:text-3xl font-bold text-white font-display">
                  Welcome to NEXORA SiteForge™
                </h1>
                <p className="text-sm text-slate-300 mt-2 leading-relaxed">
                  NEXORA SiteForge™ enables entrepreneurs, small businesses, creators, and agencies to build responsive websites without writing code.
                </p>
              </div>

              <div className="space-y-4">
                {[
                  {
                    step: '01. Create Your Account or Try the Demo',
                    desc: 'Click "Try SiteForge" on the homepage to explore the interactive sandbox immediately, or register an account with your email and password to unlock persistent project storage.'
                  },
                  {
                    step: '02. Choose Your Starting Path',
                    desc: 'Either enter a natural-language prompt in the AI Website Generator or choose one of the 10 multi-page Starter Templates across Fashion, Dining, Architecture, SaaS, Legal, Medical, and Education.'
                  },
                  {
                    step: '03. Customize in the Visual Editor',
                    desc: 'Use the Left Sidebar to manage pages and add sections, the Center Canvas to preview across Desktop (1200px), Tablet (768px), and Mobile (375px), and the Right Sidebar to edit text, buttons, and colors.'
                  },
                  {
                    step: '04. Autosave & Standalone Export',
                    desc: 'Changes automatically save after 2.5 seconds of inactivity. Click "Export" at any time to download a clean HTML5 + Tailwind CSS ZIP bundle.'
                  }
                ].map((item, idx) => (
                  <div key={idx} className="p-5 rounded-xl bg-black/30 border border-white/10 space-y-1.5">
                    <h3 className="text-sm font-bold text-white font-display">{item.step}</h3>
                    <p className="text-xs text-slate-300 leading-relaxed">{item.desc}</p>
                  </div>
                ))}
              </div>

              <div className="flex flex-wrap gap-3 pt-2">
                <button
                  onClick={() => setIsOnboardingOpen(true)}
                  className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-slate-950 font-bold text-xs"
                >
                  Open Interactive 6-Step Onboarding
                </button>
                <button
                  onClick={() => launchInteractiveDemo()}
                  className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white flex items-center gap-1.5"
                >
                  <Play className="w-3.5 h-3.5 text-[#D4AF37]" />
                  <span>Try Live Editor Demo</span>
                </button>
              </div>
            </div>
          )}

          {activeTab === 'website-tutorial' && (
            <div className="space-y-6">
              <div>
                <div className="text-xs font-mono uppercase tracking-wider text-[#D4AF37] mb-1">
                  02. Website Generation Tutorial
                </div>
                <h1 className="text-2xl md:text-3xl font-bold text-white font-display">
                  How to Generate High-Converting Websites With AI
                </h1>
              </div>

              <div className="space-y-4 text-xs text-slate-300 leading-relaxed">
                <div className="p-5 rounded-xl bg-black/30 border border-white/10 space-y-2">
                  <h3 className="text-sm font-bold text-white">Writing an Effective Prompt</h3>
                  <p>
                    Include three elements in your website description: (1) Your business type and location, (2) Your signature products or services, and (3) The desired mood or target clientele.
                  </p>
                  <div className="p-3 rounded-lg bg-white/5 text-[#F3E5AB] font-mono text-[11px]">
                    Example: "A boutique architectural lighting studio in Milan crafting hand-blown murano glass pendants for luxury hospitality interiors."
                  </div>
                </div>

                <div className="p-5 rounded-xl bg-black/30 border border-white/10 space-y-2">
                  <h3 className="text-sm font-bold text-white">Live Gemini AI Mode vs. Demonstration Mode</h3>
                  <p>
                    When <code className="text-[#F3E5AB]">GEMINI_API_KEY</code> is configured on the server, SiteForge invokes Gemini to synthesize custom copy, headlines, FAQs, and contextual images. When no API key is present, Demonstration Mode uses deterministic industry schemas so you can test the entire workflow at zero cost.
                  </p>
                </div>

                <div className="p-5 rounded-xl bg-black/30 border border-white/10 space-y-2">
                  <h3 className="text-sm font-bold text-white">Regenerating Individual Sections</h3>
                  <p>
                    Don't want to rebuild your entire site? Select any section on the canvas and click <strong>Regenerate Section</strong> to refresh just that block while keeping the rest of your page intact. Use <strong>Undo / Redo</strong> in the top toolbar to compare versions.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'image-guide' && (
            <div className="space-y-6">
              <div>
                <div className="text-xs font-mono uppercase tracking-wider text-[#D4AF37] mb-1">
                  03. Image Generation & Media Studio Guide
                </div>
                <h1 className="text-2xl md:text-3xl font-bold text-white font-display">
                  Creating & Managing Visual Assets
                </h1>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs text-slate-300">
                <div className="p-5 rounded-xl bg-black/30 border border-white/10 space-y-2">
                  <h3 className="text-sm font-bold text-white">Aspect Ratios & Style Presets</h3>
                  <p>
                    Open the <strong>AI Media Studio</strong> from the editor toolbar or click <strong>Replace Image</strong> on any Hero or Showcase card. Choose between Landscape (16:9), Square (1:1), or Portrait (9:16), and select styles including Photorealistic, Cinematic, 3D Render, Illustration, or Minimalist.
                  </p>
                </div>

                <div className="p-5 rounded-xl bg-black/30 border border-white/10 space-y-2">
                  <h3 className="text-sm font-bold text-white">Uploading Your Own Brand Assets</h3>
                  <p>
                    Switch to the <strong>Upload Image</strong> tab in Media Studio to upload PNG, JPG, WEBP, SVG, or GIF files (up to 8 MB). Uploaded images are validated on the server and isolated to your account.
                  </p>
                </div>

                <div className="p-5 rounded-xl bg-black/30 border border-white/10 space-y-2 md:col-span-2">
                  <h3 className="text-sm font-bold text-white">Accessibility Alt Text & Export</h3>
                  <p>
                    Every image supports custom descriptive <code>alt</code> text for screen readers and SEO. When you export your website as a ZIP bundle, all selected image URLs and alt attributes are preserved in the generated HTML5 markup.
                  </p>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'billing-faq' && (
            <div className="space-y-6">
              <div>
                <div className="text-xs font-mono uppercase tracking-wider text-[#D4AF37] mb-1">
                  04. Subscription & Billing FAQs
                </div>
                <h1 className="text-2xl md:text-3xl font-bold text-white font-display">
                  Plans, Quotas & Billing Transparency
                </h1>
              </div>

              <div className="space-y-4">
                {[
                  {
                    q: 'What are the current NEXORA SiteForge™ subscription plans and prices?',
                    a: 'Free Starter ($0/mo), Creator Pro ($19/mo monthly or $15/mo billed annually), Business Growth ($49/mo monthly or $39/mo billed annually), and Agency Studio ($129/mo monthly or $99/mo billed annually).'
                  },
                  {
                    q: 'Are live credit card charges currently active?',
                    a: 'No. Until production Stripe keys (STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET) are configured and explicitly approved by the platform owner, plan upgrades run in Sandbox Simulation Mode with zero financial charges.'
                  },
                  {
                    q: 'How are website project limits enforced?',
                    a: 'Project limits are enforced on the server when creating or duplicating projects. If your account reaches its tier quota, the server returns a 403 quota notification prompting you to archive unused drafts or upgrade your tier.'
                  },
                  {
                    q: 'How does the Referral Program work?',
                    a: 'Every registered user receives a unique referral code (e.g., NX-NAME-XXXX) in the Dashboard to track referral clicks and signups. Monetary rewards and discounts remain inactive until program terms are formally approved.'
                  }
                ].map((faq, i) => (
                  <div key={i} className="p-5 rounded-xl bg-black/30 border border-white/10 space-y-1.5">
                    <h3 className="text-sm font-bold text-white">{faq.q}</h3>
                    <p className="text-xs text-slate-300 leading-relaxed">{faq.a}</p>
                  </div>
                ))}
              </div>

              <button
                onClick={() => setIsPricingModalOpen(true)}
                className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white"
              >
                View Subscription Plans
              </button>
            </div>
          )}

          {activeTab === 'contact-support' && (
            <div className="space-y-6">
              <div>
                <div className="text-xs font-mono uppercase tracking-wider text-[#D4AF37] mb-1">
                  05. Contact Customer Support
                </div>
                <h1 className="text-2xl md:text-3xl font-bold text-white font-display">
                  Submit a Verified Support Ticket
                </h1>
                <p className="text-xs text-slate-400 mt-1">
                  Support requests are logged directly in the NEXORA SiteForge™ backend with a unique tracking ID.
                </p>
              </div>

              {ticketConfirmation ? (
                <div className="p-5 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 space-y-2">
                  <div className="flex items-center gap-2 font-bold text-emerald-300 text-sm">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>Support Ticket Confirmed: {ticketConfirmation.id}</span>
                  </div>
                  <p>
                    Subject: <strong>{ticketConfirmation.subject}</strong>
                  </p>
                  <p className="text-[11px] font-mono text-emerald-300/80">
                    Recorded at: {new Date(ticketConfirmation.createdAt).toLocaleString()}
                  </p>
                  <button
                    onClick={() => setTicketConfirmation(null)}
                    className="mt-2 px-4 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-200 font-semibold"
                  >
                    Submit Another Request
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSupportSubmit} className="space-y-4">
                  {ticketError && (
                    <div className="p-3 rounded-xl bg-rose-500/10 border border-rose-500/30 text-xs text-rose-300 flex items-center gap-2">
                      <AlertCircle className="w-4 h-4 shrink-0" />
                      <span>{ticketError}</span>
                    </div>
                  )}

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">Your Name</label>
                      <input
                        type="text"
                        required
                        value={name}
                        onChange={e => setName(e.target.value)}
                        placeholder="Alex Vance"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">Email Address</label>
                      <input
                        type="email"
                        required
                        value={email}
                        onChange={e => setEmail(e.target.value)}
                        placeholder="alex@studio.com"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">Category</label>
                      <select
                        value={category}
                        onChange={e => setCategory(e.target.value)}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                      >
                        <option value="Technical Support">Technical Support</option>
                        <option value="AI Website Generator">AI Website Generator</option>
                        <option value="Image & Media Studio">Image & Media Studio</option>
                        <option value="Account & Billing">Account & Billing</option>
                        <option value="Enterprise / Agency Inquiry">Enterprise / Agency Inquiry</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-300 mb-1">Subject</label>
                      <input
                        type="text"
                        required
                        value={subject}
                        onChange={e => setSubject(e.target.value)}
                        placeholder="Brief summary of your question"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300 mb-1">Message</label>
                    <textarea
                      rows={4}
                      required
                      value={message}
                      onChange={e => setMessage(e.target.value)}
                      placeholder="Describe how our team can help..."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-6 py-3 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-slate-950 font-bold text-xs flex items-center gap-2 disabled:opacity-50"
                  >
                    <Send className="w-3.5 h-3.5" />
                    <span>{submitting ? 'Submitting to Server...' : 'Submit Support Request'}</span>
                  </button>
                </form>
              )}
            </div>
          )}
        </main>
      </div>
    </div>
  );
};
