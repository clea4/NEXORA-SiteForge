/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useEffect } from 'react';
import { AppView, AudienceSlug } from '../../types/schema.ts';

interface SEOHeadProps {
  currentView: AppView;
  activeAudience: AudienceSlug;
  projectName?: string;
}

const AUDIENCE_SEO: Record<
  AudienceSlug,
  { title: string; description: string; serviceName: string }
> = {
  'small-businesses': {
    title: 'AI Website Builder for Small Businesses | NEXORA SiteForge™',
    description:
      'Launch a high-converting small business website with NEXORA SiteForge™. Generate local service pages, menus, booking layouts, and SEO-ready HTML in minutes.',
    serviceName: 'Small Business Website Creation Platform'
  },
  'online-stores': {
    title: 'AI Website Builder for Online Stores & Boutiques | NEXORA SiteForge™',
    description:
      'Forge luxury e-commerce showcases, lookbooks, and product galleries for online stores with AI layout generation and instant code export.',
    serviceName: 'Online Store & Boutique Website Builder'
  },
  'content-creators': {
    title: 'Website Builder for Content Creators & Personal Brands | NEXORA SiteForge™',
    description:
      'Build a flagship digital hub for your audience, media kit, newsletter, and creator sponsorships with NEXORA SiteForge™.',
    serviceName: 'Content Creator Website Platform'
  },
  freelancers: {
    title: 'AI Website Builder for Freelancers & Consultants | NEXORA SiteForge™',
    description:
      'Win high-ticket clients with an authoritative freelancer website featuring case studies, service packages, and client inquiry forms.',
    serviceName: 'Freelancer & Independent Consultant Website Builder'
  },
  portfolios: {
    title: 'Architectural & Creative Portfolio Website Builder | NEXORA SiteForge™',
    description:
      'Present photography, architecture, design, and creative monographs in museum-grade responsive layouts with custom AI imagery.',
    serviceName: 'Creative Portfolio Website Builder'
  },
  agencies: {
    title: 'Multi-Client AI Website Platform for Agencies | NEXORA SiteForge™',
    description:
      'Scale client delivery with unlimited website forging, white-label HTML/CSS ZIP exports, and multi-project workspace management.',
    serviceName: 'Digital Agency Website Production Suite'
  }
};

export const SEOHead: React.FC<SEOHeadProps> = ({
  currentView,
  activeAudience,
  projectName
}) => {
  useEffect(() => {
    let title = 'NEXORA SiteForge™ — AI Website Builder & Visual Design Studio';
    let description =
      'AI-powered website builder SaaS platform by Nexus Legacy Holdings LLC. Describe your idea to generate editable, responsive websites with instant HTML/CSS export.';

    if (currentView === 'solutions') {
      const seo = AUDIENCE_SEO[activeAudience] || AUDIENCE_SEO['small-businesses'];
      title = seo.title;
      description = seo.description;
    } else if (currentView === 'generator') {
      title = 'AI Website Generator & Live Demo Studio | NEXORA SiteForge™';
      description =
        'Describe your business or creative project to generate a complete, editable, responsive website in seconds using Gemini AI or Demonstration Mode.';
    } else if (currentView === 'help') {
      title = 'Customer Help Center, Tutorials & Billing FAQ | NEXORA SiteForge™';
      description =
        'Step-by-step tutorials for AI website generation, custom image creation, subscription plans, and direct customer support.';
    } else if (currentView === 'dashboard') {
      title = 'Customer Dashboard & Project Workspace | NEXORA SiteForge™';
      description =
        'Manage your websites, subscription quota, analytics, referrals, and account security in NEXORA SiteForge™.';
    } else if (currentView === 'editor') {
      title = `${projectName ? `${projectName} — ` : ''}Visual Website Editor | NEXORA SiteForge™`;
      description =
        'Customize typography, color palettes, responsive viewports, and AI-generated imagery in the NEXORA SiteForge™ visual editor.';
    } else if (currentView === 'preview') {
      title = `${projectName ? `${projectName} — ` : ''}Live Website Preview | NEXORA SiteForge™`;
      description = 'Interactive multi-device preview of your NEXORA SiteForge™ website project.';
    }

    document.title = title;

    const setMeta = (selector: string, content: string) => {
      const el = document.querySelector(selector);
      if (el) {
        el.setAttribute('content', content);
      }
    };

    setMeta('meta[name="description"]', description);
    setMeta('meta[property="og:title"]', title);
    setMeta('meta[property="og:description"]', description);
    setMeta('meta[name="twitter:title"]', title);
    setMeta('meta[name="twitter:description"]', description);

    // Update JSON-LD structured data dynamically
    const ldScript = document.getElementById('nexora-schema-ld');
    if (ldScript) {
      const origin = typeof window !== 'undefined' ? window.location.origin : 'https://nexorasiteforge.com';
      const structuredData = {
        '@context': 'https://schema.org',
        '@graph': [
          {
            '@type': 'SoftwareApplication',
            name: 'NEXORA SiteForge™',
            url: origin,
            applicationCategory: 'DesignApplication',
            operatingSystem: 'Web',
            description,
            creator: {
              '@type': 'Organization',
              name: 'Nexus Legacy Holdings LLC'
            },
            offers: {
              '@type': 'AggregateOffer',
              lowPrice: '0',
              highPrice: '129',
              priceCurrency: 'USD',
              offerCount: '4'
            }
          },
          {
            '@type': 'WebPage',
            name: title,
            description,
            url: typeof window !== 'undefined' ? window.location.href : origin
          }
        ]
      };
      ldScript.textContent = JSON.stringify(structuredData);
    }
  }, [currentView, activeAudience, projectName]);

  return null;
};
