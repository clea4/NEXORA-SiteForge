/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { useApp } from '../context/AppContext.tsx';
import { Logo } from '../components/brand/Logo.tsx';
import { STARTER_TEMPLATES, SUBSCRIPTION_TIERS } from '../data/templates.ts';
import { AudienceSlug } from '../types/schema.ts';
import {
  Sparkles,
  ArrowRight,
  Check,
  Eye,
  Play,
  Building2,
  ShoppingBag,
  Video,
  Briefcase,
  Compass,
  Layers,
  CheckCircle2,
  AlertCircle,
  HelpCircle
} from 'lucide-react';

interface AudienceConfig {
  slug: AudienceSlug;
  label: string;
  kicker: string;
  headline: string;
  subheadline: string;
  recommendedTierId: string;
  samplePrompt: string;
  templateIds: string[];
  valuePoints: {
    title: string;
    description: string;
  }[];
  workflowSteps: string[];
}

export const AUDIENCE_PAGES: Record<AudienceSlug, AudienceConfig> = {
  'small-businesses': {
    slug: 'small-businesses',
    label: 'Small Businesses',
    kicker: 'Nexora for Local & Regional Enterprises',
    headline: 'Turn Local Reputation Into High-Trust Digital Presence.',
    subheadline:
      'Small businesses use NEXORA SiteForge™ to generate service breakdowns, appointment inquiry sections, location maps, and mobile-optimized landing pages without hiring an expensive agency.',
    recommendedTierId: 'business',
    samplePrompt:
      'A modern architectural landscaping & outdoor living firm in Austin offering bespoke stone patios and xeriscape design',
    templateIds: ['tpl-restaurant-03', 'tpl-realestate-05', 'tpl-medical-09'],
    valuePoints: [
      {
        title: 'Instant Service & Location Architecture',
        description:
          'Generate clear service menus, hours of operation, customer testimonials, and direct contact forms tailored to your local market.'
      },
      {
        title: 'Mobile-First for On-the-Go Customers',
        description:
          'Over 70% of local searches happen on mobile devices. Preview and fine-tune your site across 375px Mobile, 768px Tablet, and 1200px Desktop viewports.'
      },
      {
        title: 'Zero Vendor Lock-In',
        description:
          'Save your project to your secure workspace or export clean standalone HTML5 & Tailwind CSS to host anywhere.'
      }
    ],
    workflowSteps: [
      'Describe your business services and city in plain English',
      'Generate a multi-section layout with industry-matched visuals',
      'Customize contact details, service pricing, and testimonials',
      'Export production-ready HTML/CSS or save to your account'
    ]
  },
  'online-stores': {
    slug: 'online-stores',
    label: 'Online Stores',
    kicker: 'Nexora for Retail & Boutique Commerce',
    headline: 'Editorial Storefronts That Elevate Every Product.',
    subheadline:
      'Craft high-converting product showcases, seasonal lookbooks, and luxury brand storytelling with AI-generated studio visuals and customizable pricing grids.',
    recommendedTierId: 'business',
    samplePrompt:
      'An artisanal botanical skincare apothecary featuring cold-pressed facial oils, refills, and clinical ingredient transparency',
    templateIds: ['tpl-fashion-01', 'tpl-beauty-02', 'tpl-digital-08'],
    valuePoints: [
      {
        title: 'Curated Product & Collection Grids',
        description:
          'Showcase flagship products with structured pricing tags, edition notes, and high-contrast call-to-action buttons.'
      },
      {
        title: 'AI Media Studio for Product Imagery',
        description:
          'Generate bespoke hero banners and editorial lifestyle backgrounds in 16:9, 1:1, or 9:16 aspect ratios.'
      },
      {
        title: 'Sub-Second Static Performance',
        description:
          'Export lightweight, dependency-free HTML storefronts that load rapidly on mobile connections.'
      }
    ],
    workflowSteps: [
      'Select an e-commerce starter template or enter your brand concept',
      'Generate custom product photography in the AI Media Studio',
      'Edit collection titles, prices, and brand story sections live',
      'Download standalone code or manage versions in your dashboard'
    ]
  },
  'content-creators': {
    slug: 'content-creators',
    label: 'Content Creators',
    kicker: 'Nexora for Creators, Podcasters & Educators',
    headline: 'Own Your Audience Beyond Algorithm Feeds.',
    subheadline:
      'Build a central home for your video series, newsletter sponsorships, digital courses, and media kit—designed in your signature aesthetic.',
    recommendedTierId: 'creator',
    samplePrompt:
      'A flagship creator hub and cohort academy for a cinematography educator teaching lighting and color grading',
    templateIds: ['tpl-education-10', 'tpl-digital-08', 'tpl-fashion-01'],
    valuePoints: [
      {
        title: 'Sponsorship & Media Kit Ready',
        description:
          'Present audience reach stats, brand partnership case studies, and direct booking inquiries in an executive layout.'
      },
      {
        title: 'Course & Digital Product Showcases',
        description:
          'Highlight curriculum modules, community tiers, and student outcomes with structured pricing tables.'
      },
      {
        title: 'Rapid Iteration for New Drops',
        description:
          'Duplicate existing projects in one click to spin up dedicated landing pages for new launches or cohorts.'
      }
    ],
    workflowSteps: [
      'Describe your channel niche, audience, and flagship offering',
      'Pick a high-impact dark or editorial color palette',
      'Add stats, featured episodes, or course tiers in the visual editor',
      'Publish or export your creator hub'
    ]
  },
  freelancers: {
    slug: 'freelancers',
    label: 'Freelancers',
    kicker: 'Nexora for Independent Specialists & Consultants',
    headline: 'Command Premium Rates With an Authority Website.',
    subheadline:
      'Present your expertise, transparent retainer packages, client testimonials, and availability so prospects arrive pre-sold before the discovery call.',
    recommendedTierId: 'creator',
    samplePrompt:
      'Independent principal security architect and cloud advisor helping fintech startups pass compliance audits',
    templateIds: ['tpl-law-07', 'tpl-tech-06', 'tpl-portfolio-04'],
    valuePoints: [
      {
        title: 'Productized Service Packages',
        description:
          'Use built-in pricing and feature matrices to turn hourly consulting into clear, high-value monthly retainers.'
      },
      {
        title: 'Verified Proof & Testimonials',
        description:
          'Structure client quotes, measurable ROI metrics, and FAQ sections that overcome buyer objections.'
      },
      {
        title: 'Update in Seconds Between Projects',
        description:
          'Debounced autosave and section regeneration let you refresh your positioning whenever you pivot or add case studies.'
      }
    ],
    workflowSteps: [
      'Enter your consulting specialty and target client profile',
      'Generate a structured site with Services, Proof, Pricing, and FAQ',
      'Refine your bio and retainer tiers in the live canvas',
      'Export clean HTML/CSS to deploy on your personal domain'
    ]
  },
  portfolios: {
    slug: 'portfolios',
    label: 'Portfolios',
    kicker: 'Nexora for Architects, Designers & Visual Artists',
    headline: 'Museum-Grade Framing for Your Finest Work.',
    subheadline:
      'Designed with disciplined typography, generous whitespace, and zero visual clutter so your architectural works, photography, or industrial designs take center stage.',
    recommendedTierId: 'creator',
    samplePrompt:
      'Monograph portfolio for a spatial architect designing brutalist concrete and warm cedar residences in Kyoto',
    templateIds: ['tpl-portfolio-04', 'tpl-fashion-01', 'tpl-realestate-05'],
    valuePoints: [
      {
        title: 'Architectural Typography & Grid Discipline',
        description:
          'Pair expressive display fonts with balanced spacing and dark/light surface modes.'
      },
      {
        title: 'High-Resolution Media Library',
        description:
          'Upload your own project photography or generate conceptual renders with custom aspect ratio framing.'
      },
      {
        title: 'Multi-Page Project Monographs',
        description:
          'Create dedicated pages for Selected Works, Studio Philosophy, Exhibitions, and Private Inquiries.'
      }
    ],
    workflowSteps: [
      'Choose the Kengo Spatial Studio template or describe your aesthetic',
      'Upload or generate high-resolution visual assets in Media Studio',
      'Adjust section padding, alignment, and color tokens',
      'Preview across desktop, tablet, and mobile viewports'
    ]
  },
  agencies: {
    slug: 'agencies',
    label: 'Agencies',
    kicker: 'Nexora for Design Studios & Growth Agencies',
    headline: 'Deliver Client Websites 10x Faster With Structured AI.',
    subheadline:
      'Prototype, customize, and export production-ready client websites from a unified multi-project workspace with audit logs and high-volume AI generation quotas.',
    recommendedTierId: 'agency',
    samplePrompt:
      'Full-service brand strategy and digital product studio building flagship web experiences for Series B technology companies',
    templateIds: ['tpl-tech-06', 'tpl-law-07', 'tpl-realestate-05'],
    valuePoints: [
      {
        title: 'High-Volume Multi-Client Workspace',
        description:
          'Manage dozens of client drafts, duplicate proven layouts across verticals, and filter by Draft, Published, or Archived status.'
      },
      {
        title: 'Clean Code Hand-Off (HTML5 + Tailwind ZIP)',
        description:
          'Export self-contained static bundles ready for client hosting on Vercel, Netlify, Cloudflare Pages, or internal servers.'
      },
      {
        title: 'Security & Activity Audit Trail',
        description:
          'Every project creation, section edit, and export is recorded in the workspace audit log.'
      }
    ],
    workflowSteps: [
      'Generate client concepts live during discovery calls',
      'Customize brand palettes, typography, and multi-page structure',
      'Replace placeholder visuals with custom AI or client photography',
      'Export clean standalone ZIP packages for immediate deployment'
    ]
  }
};

export const SolutionsView: React.FC = () => {
  const {
    activeAudience,
    navigateToAudience,
    setCurrentView,
    setGeneratorPrompt,
    launchInteractiveDemo,
    setIsPricingModalOpen,
    setIsAuthModalOpen,
    setIsOnboardingOpen,
    currentUser,
    setPreviewTemplate,
    setIsTemplatePreviewOpen,
    trackAnalyticsEvent,
    showToast
  } = useApp();

  const config = AUDIENCE_PAGES[activeAudience] || AUDIENCE_PAGES['small-businesses'];
  const matchingTemplates = STARTER_TEMPLATES.filter(t => config.templateIds.includes(t.id));
  const recommendedTier =
    SUBSCRIPTION_TIERS.find(t => t.id === config.recommendedTierId) || SUBSCRIPTION_TIERS[1];

  // Waitlist form state (backend-verified)
  const [waitlistEmail, setWaitlistEmail] = useState('');
  const [waitlistName, setWaitlistName] = useState('');
  const [consentChecked, setConsentChecked] = useState(false);
  const [waitlistLoading, setWaitlistLoading] = useState(false);
  const [waitlistConfirmation, setWaitlistConfirmation] = useState<{
    email: string;
    timestamp: string;
    id: string;
  } | null>(null);
  const [waitlistError, setWaitlistError] = useState<string | null>(null);

  const handleTryAudienceGenerator = () => {
    setGeneratorPrompt(config.samplePrompt);
    trackAnalyticsEvent('demo_used', `/solutions/${config.slug}`, { action: 'try_prompt' });
    setCurrentView('generator');
  };

  const handleWaitlistSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setWaitlistError(null);

    if (!consentChecked) {
      setWaitlistError('Please check the consent box to confirm your signup.');
      return;
    }

    setWaitlistLoading(true);
    try {
      const res = await fetch('/api/waitlist', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: waitlistEmail,
          name: waitlistName,
          audienceSegment: config.label,
          consentAccepted: consentChecked
        })
      });
      const data = await res.json();
      if (!res.ok || !data.confirmed) {
        setWaitlistError(data.error || 'Could not confirm waitlist registration.');
      } else {
        setWaitlistConfirmation({
          email: data.entry.email,
          timestamp: data.entry.consentTimestamp,
          id: data.entry.id
        });
        setWaitlistEmail('');
        setWaitlistName('');
        showToast(data.message, 'success');
      }
    } catch (err: any) {
      setWaitlistError('Backend connection error — email was not submitted.');
    } finally {
      setWaitlistLoading(false);
    }
  };

  const audienceTabs: { slug: AudienceSlug; label: string; icon: React.ReactNode }[] = [
    { slug: 'small-businesses', label: 'Small Businesses', icon: <Building2 className="w-3.5 h-3.5" /> },
    { slug: 'online-stores', label: 'Online Stores', icon: <ShoppingBag className="w-3.5 h-3.5" /> },
    { slug: 'content-creators', label: 'Content Creators', icon: <Video className="w-3.5 h-3.5" /> },
    { slug: 'freelancers', label: 'Freelancers', icon: <Briefcase className="w-3.5 h-3.5" /> },
    { slug: 'portfolios', label: 'Portfolios', icon: <Compass className="w-3.5 h-3.5" /> },
    { slug: 'agencies', label: 'Agencies', icon: <Layers className="w-3.5 h-3.5" /> }
  ];

  return (
    <div className="min-h-screen bg-[#080B16] text-slate-100 flex flex-col font-sans">
      {/* Top Bar */}
      <header className="sticky top-0 z-50 bg-[#080B16]/90 backdrop-blur-md border-b border-white/10">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-6">
          <div onClick={() => setCurrentView('landing')} className="cursor-pointer">
            <Logo size="md" />
          </div>

          <nav className="hidden lg:flex items-center gap-6 text-xs font-semibold text-slate-300">
            <button onClick={() => setCurrentView('landing')} className="hover:text-white transition-colors">
              Home
            </button>
            <button
              onClick={() => setCurrentView('generator')}
              className="text-[#F3E5AB] hover:text-white transition-colors flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>AI Generator</span>
            </button>
            <button onClick={() => setIsPricingModalOpen(true)} className="hover:text-white transition-colors">
              Pricing
            </button>
            <button
              onClick={() => setCurrentView('help')}
              className="hover:text-white transition-colors flex items-center gap-1"
            >
              <HelpCircle className="w-3.5 h-3.5 text-slate-400" />
              <span>Help Center</span>
            </button>
          </nav>

          <div className="flex items-center gap-3">
            <button
              onClick={() => launchInteractiveDemo(config.templateIds[0])}
              className="px-3.5 py-2 rounded-lg text-xs font-semibold text-[#F3E5AB] border border-[#D4AF37]/30 bg-[#D4AF37]/10 hover:bg-[#D4AF37]/20 transition-colors flex items-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5 text-[#D4AF37]" />
              <span>Try SiteForge</span>
            </button>
            {currentUser ? (
              <button
                onClick={() => setCurrentView('dashboard')}
                className="px-4 py-2 rounded-lg bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-slate-950 font-bold text-xs"
              >
                Dashboard
              </button>
            ) : (
              <button
                onClick={() => setIsAuthModalOpen(true)}
                className="px-4 py-2 rounded-lg bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-slate-950 font-bold text-xs"
              >
                Sign In
              </button>
            )}
          </div>
        </div>

        {/* Audience Selector Sub-Bar */}
        <div className="border-t border-white/5 bg-[#0A0E1C]">
          <div className="max-w-7xl mx-auto px-6 py-2.5 flex items-center gap-2 overflow-x-auto no-scrollbar">
            <span className="text-[11px] font-mono uppercase tracking-wider text-slate-400 mr-2 shrink-0">
              Solutions For:
            </span>
            {audienceTabs.map(tab => {
              const active = tab.slug === activeAudience;
              return (
                <button
                  key={tab.slug}
                  onClick={() => navigateToAudience(tab.slug)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 transition-all shrink-0 ${
                    active
                      ? 'bg-[#D4AF37] text-slate-950 font-bold shadow'
                      : 'text-slate-300 hover:text-white hover:bg-white/5'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="py-20 px-6 border-b border-white/5 relative overflow-hidden">
        <div className="max-w-5xl mx-auto text-center space-y-6">
          <div className="text-xs font-mono uppercase tracking-widest text-[#D4AF37]">
            {config.kicker}
          </div>
          <h1 className="text-4xl md:text-6xl font-extrabold text-white font-display tracking-tight leading-tight">
            {config.headline}
          </h1>
          <p className="text-base md:text-lg text-slate-300 max-w-3xl mx-auto leading-relaxed">
            {config.subheadline}
          </p>

          <div className="pt-4 flex flex-wrap items-center justify-center gap-4">
            <button
              onClick={handleTryAudienceGenerator}
              className="px-6 py-3.5 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-slate-950 font-bold text-sm shadow-lg hover:brightness-110 transition-all flex items-center gap-2"
            >
              <Sparkles className="w-4 h-4" />
              <span>Generate a {config.label} Website</span>
              <ArrowRight className="w-4 h-4" />
            </button>

            <button
              onClick={() => launchInteractiveDemo(config.templateIds[0])}
              className="px-6 py-3.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-semibold text-sm transition-all flex items-center gap-2"
            >
              <Play className="w-4 h-4 text-[#D4AF37]" />
              <span>Explore Interactive Demo</span>
            </button>

            <button
              onClick={() => setIsOnboardingOpen(true)}
              className="px-5 py-3.5 rounded-xl border border-white/10 hover:border-white/25 text-slate-300 hover:text-white text-sm font-medium transition-all"
            >
              Start Guided Onboarding
            </button>
          </div>
        </div>
      </section>

      {/* Value Propositions */}
      <section className="py-20 px-6 max-w-7xl mx-auto w-full border-b border-white/5">
        <div className="mb-12">
          <div className="text-xs font-mono uppercase tracking-wider text-[#D4AF37] mb-2">
            Tailored Capabilities
          </div>
          <h2 className="text-2xl md:text-4xl font-bold text-white font-display">
            How NEXORA SiteForge™ Serves {config.label}
          </h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
          {config.valuePoints.map((vp, idx) => (
            <div
              key={idx}
              className="p-6 rounded-2xl bg-[#101528] border border-white/10 space-y-3"
            >
              <div className="text-xs font-mono text-[#D4AF37]">0{idx + 1}.</div>
              <h3 className="text-lg font-bold text-white font-display">{vp.title}</h3>
              <p className="text-sm text-slate-300 leading-relaxed">{vp.description}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Matching Starter Templates */}
      <section className="py-20 px-6 max-w-7xl mx-auto w-full border-b border-white/5">
        <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-4">
          <div>
            <div className="text-xs font-mono uppercase tracking-wider text-[#D4AF37] mb-2">
              Production-Ready Layouts
            </div>
            <h2 className="text-2xl md:text-4xl font-bold text-white font-display">
              Curated Starter Templates for {config.label}
            </h2>
          </div>
          <p className="text-xs text-slate-400 max-w-md">
            Inspect any template in the live multi-viewport preview or open it directly in the interactive editor.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {matchingTemplates.map(tpl => (
            <div
              key={tpl.id}
              className="rounded-2xl border border-white/10 bg-[#0D1222] overflow-hidden flex flex-col justify-between"
            >
              <div className="p-6 space-y-3">
                <div className="text-xs text-slate-400">
                  <span>{tpl.industry}</span>
                  <span className="mx-2">·</span>
                  <span>{tpl.pages.length} Pages</span>
                </div>
                <h3 className="text-xl font-bold text-white font-display">{tpl.name}</h3>
                <p className="text-xs text-slate-300 leading-relaxed">{tpl.description}</p>
              </div>

              <div className="p-6 pt-0 flex items-center gap-3">
                <button
                  onClick={() => {
                    setPreviewTemplate(tpl);
                    setIsTemplatePreviewOpen(true);
                  }}
                  className="flex-1 py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-semibold text-white flex items-center justify-center gap-1.5 transition-colors"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Preview</span>
                </button>
                <button
                  onClick={() => launchInteractiveDemo(tpl.id)}
                  className="flex-1 py-2.5 px-3 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-slate-950 text-xs font-bold flex items-center justify-center gap-1.5 transition-all"
                >
                  <Play className="w-3.5 h-3.5" />
                  <span>Try in Editor</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Recommended Plan & Link to Existing Pricing */}
      <section className="py-20 px-6 max-w-7xl mx-auto w-full border-b border-white/5">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7 space-y-5">
            <div className="text-xs font-mono uppercase tracking-wider text-[#D4AF37]">
              Workflow & Pricing Alignment
            </div>
            <h2 className="text-2xl md:text-4xl font-bold text-white font-display">
              From Concept to Live Export in 4 Steps
            </h2>
            <div className="space-y-3 pt-2">
              {config.workflowSteps.map((step, i) => (
                <div key={i} className="flex items-start gap-3 text-sm text-slate-200">
                  <span className="font-mono text-xs text-[#D4AF37] mt-0.5">0{i + 1}.</span>
                  <span>{step}</span>
                </div>
              ))}
            </div>
            <div className="pt-4 flex flex-wrap items-center gap-4">
              <button
                onClick={() => {
                  trackAnalyticsEvent('pricing_visit', `/solutions/${config.slug}`);
                  setIsPricingModalOpen(true);
                }}
                className="px-5 py-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-white transition-all"
              >
                Compare All Subscription Plans
              </button>
              <button
                onClick={() => {
                  setCurrentView('landing');
                  setTimeout(() => {
                    document.getElementById('pricing')?.scrollIntoView({ behavior: 'smooth' });
                  }, 100);
                }}
                className="text-xs font-semibold text-[#F3E5AB] hover:underline"
              >
                View Full Pricing Table on Homepage →
              </button>
            </div>
          </div>

          <div className="lg:col-span-5 p-8 rounded-2xl border border-[#D4AF37]/40 bg-[#101528] space-y-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono uppercase tracking-wider text-[#D4AF37]">
                Recommended for {config.label}
              </span>
              <span className="text-xs text-slate-400 font-mono">Existing Plan Preserved</span>
            </div>
            <h3 className="text-2xl font-bold text-white font-display">{recommendedTier.name}</h3>
            <div className="flex items-baseline gap-1">
              <span className="text-4xl font-extrabold text-white font-mono">
                ${recommendedTier.priceAnnual}
              </span>
              <span className="text-xs text-slate-400 font-mono">
                / mo (billed annually · ${recommendedTier.priceMonthly}/mo monthly)
              </span>
            </div>
            <p className="text-xs text-slate-300 leading-relaxed">{recommendedTier.description}</p>
            <div className="space-y-2 text-xs text-slate-200">
              {recommendedTier.features.map((f, i) => (
                <div key={i} className="flex items-start gap-2">
                  <Check className="w-3.5 h-3.5 text-[#D4AF37] shrink-0 mt-0.5" />
                  <span>{f}</span>
                </div>
              ))}
            </div>
            <button
              onClick={() => setIsPricingModalOpen(true)}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-slate-950 font-bold text-xs hover:brightness-110 transition-all"
            >
              View {recommendedTier.name} Plan Details
            </button>
          </div>
        </div>
      </section>

      {/* Backend-Confirmed Email Waitlist Section */}
      <section className="py-20 px-6 max-w-3xl mx-auto w-full">
        <div className="p-8 rounded-2xl border border-white/10 bg-[#101528] space-y-5">
          <div className="space-y-1">
            <div className="text-xs font-mono uppercase tracking-wider text-[#D4AF37]">
              Priority Feature Rollout & Waitlist
            </div>
            <h3 className="text-xl font-bold text-white font-display">
              Get Early Access to New {config.label} Templates & Custom Domain Automation
            </h3>
            <p className="text-xs text-slate-400">
              Your consent and signup timestamp are verified and stored securely on the backend before confirmation.
            </p>
          </div>

          {waitlistConfirmation ? (
            <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-xs text-emerald-200 space-y-1">
              <div className="flex items-center gap-2 font-bold text-emerald-300">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>Backend Confirmation Received (ID: {waitlistConfirmation.id})</span>
              </div>
              <p>
                Email <span className="font-mono">{waitlistConfirmation.email}</span> recorded with explicit consent at{' '}
                <span className="font-mono">{new Date(waitlistConfirmation.timestamp).toLocaleString()}</span>.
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
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
                  placeholder="you@company.com"
                  className="px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 text-xs text-white focus:outline-none focus:border-[#D4AF37]"
                />
              </div>
              <label className="flex items-start gap-2.5 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={consentChecked}
                  onChange={e => setConsentChecked(e.target.checked)}
                  className="mt-0.5 rounded border-white/20"
                />
                <span>
                  I consent to NEXORA SiteForge™ (Nexus Legacy Holdings LLC) storing my email address and consent timestamp to send product launch notifications.
                </span>
              </label>
              <button
                type="submit"
                disabled={waitlistLoading}
                className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-[#D4AF37] to-[#F3E5AB] text-slate-950 font-bold text-xs disabled:opacity-50"
              >
                {waitlistLoading ? 'Verifying with Server...' : 'Join Verified Waitlist'}
              </button>
            </form>
          )}
        </div>
      </section>
    </div>
  );
};
