/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GoogleGenAI } from '@google/genai';
import {
  PALETTE_MAP,
  type AIGenerationParams,
  type Page,
  type Project,
  type Section,
  type ThemeColors
} from '../src/types/schema.ts';
import { findMatchingSample } from './media.ts';

// Server-side Gemini AI client instance with User-Agent header as required
const apiKey = process.env.GEMINI_API_KEY;
let aiClient: GoogleGenAI | null = null;

if (apiKey) {
  try {
    aiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build'
        }
      }
    });
  } catch (err) {
    console.warn('Failed to initialize GoogleGenAI client:', err);
  }
}

// Re-export PALETTE_MAP for server consumers
export { PALETTE_MAP };

/**
 * Generates an editable website project using server-side Gemini 3.8 Flash,
 * with strict schema validation and intelligent domain fallback.
 */
export async function generateWebsiteWithAI(
  params: AIGenerationParams,
  userId: string = 'usr-alex-1'
): Promise<Project> {
  // If freeform prompt provided and name is missing or generic, derive a clean name & industry
  if (params.prompt && (!params.name || params.name === 'Untitled' || params.name === 'New Website')) {
    const words = params.prompt.trim().split(/\s+/);
    params.name = words.slice(0, 3).map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ') || 'Aura Studio';
    if (!params.description) params.description = params.prompt;
  }

  params.name = params.name || 'Nexora Studio';
  params.industry = params.industry || 'Technology & Innovation';
  params.description = params.description || params.prompt || `A distinguished platform for ${params.name}`;
  params.style = params.style || 'futuristic-glass';
  params.colorPalette = params.colorPalette || 'midnight-gold';
  params.websiteType = params.websiteType || 'business';

  const chosenPalette = PALETTE_MAP[params.colorPalette] || PALETTE_MAP['midnight-gold'];
  const now = new Date().toISOString();
  const projectId = `prj-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
  const slug = (params.name || 'nexus-site').toLowerCase().replace(/[^a-z0-9]+/g, '-');

  // Demonstration mode bypass: generate instantly without external API
  if (params.mode === 'demo') {
    return generateDeterministicBlueprint(params, userId, chosenPalette, projectId, slug, now);
  }

  // Attempt server-side Gemini generation if client is available
  if (aiClient && apiKey) {
    try {
      const prompt = `
You are the master site-architect for NEXORA SiteForge™, a premier AI website-building SaaS.
Generate a structured JSON representation of a multi-page website based on these parameters:
- Business Name: "${params.name}"
- Description: "${params.description}"
- Industry: "${params.industry}"
- Design Style: "${params.style}"
- Target Pages: ${JSON.stringify(params.pages && params.pages.length ? params.pages : ['Home', 'About', 'Services', 'Contact'])}
- Website Type: "${params.websiteType}"

REQUIREMENTS:
1. Return ONLY valid JSON matching this structure:
{
  "tagline": "A crisp, memorable 1-line headline",
  "seoTitle": "Page title for search engines",
  "seoDescription": "Meta description 150 chars max",
  "pages": [
    {
      "title": "Home",
      "slug": "home",
      "isHomePage": true,
      "sections": [
        {
          "type": "navigation",
          "name": "Navigation Bar",
          "variant": "clean",
          "content": {
            "brandName": "${params.name.toUpperCase()}",
            "links": [{"label": "Services", "href": "#services"}, {"label": "About", "href": "#about"}, {"label": "Contact", "href": "#contact"}],
            "ctaLabel": "Get Started",
            "ctaHref": "#contact"
          }
        },
        {
          "type": "hero",
          "name": "Hero Section",
          "variant": "split",
          "content": {
            "kicker": "Kicker text here",
            "title": "Compelling main title",
            "subtitle": "Clear 2-sentence description of the value proposition",
            "primaryCta": "Main CTA Button",
            "secondaryCta": "Secondary Button",
            "badge": "Authentic proof badge"
          }
        },
        {
          "type": "features",
          "name": "Features & Value",
          "variant": "cards",
          "content": {
            "heading": "Clear section heading",
            "subheading": "Explanatory subhead",
            "items": [
              {"title": "Feature 1", "desc": "Concrete description"},
              {"title": "Feature 2", "desc": "Concrete description"},
              {"title": "Feature 3", "desc": "Concrete description"}
            ]
          }
        },
        {
          "type": "showcase",
          "name": "Showcase Gallery",
          "variant": "grid-3",
          "content": {
            "heading": "Featured Works or Offerings",
            "subheading": "Curated selection",
            "items": [
              {"title": "Offering 1", "tag": "Category 1", "price": "$120"},
              {"title": "Offering 2", "tag": "Category 2", "price": "$250"},
              {"title": "Offering 3", "tag": "Category 3", "price": "$480"}
            ]
          }
        },
        {
          "type": "testimonials",
          "name": "Client Proof",
          "variant": "quote",
          "content": {
            "quote": "Authentic, specific testimonial regarding tangible outcomes.",
            "author": "Dr. Sarah Lin",
            "role": "Principal Director, TechVanguard"
          }
        },
        {
          "type": "cta",
          "name": "Call to Action",
          "variant": "banner",
          "content": {
            "title": "Compelling closing invitation",
            "subtitle": "Low-friction next step for visitors",
            "buttonText": "Schedule Free Discovery",
            "disclaimer": "No obligation. Response within 24 hours."
          }
        },
        {
          "type": "footer",
          "name": "Footer",
          "variant": "simple",
          "content": {
            "brandText": "${params.name.toUpperCase()}",
            "tagline": "Built with precision and care.",
            "copyright": "© 2026 ${params.name}. All rights reserved.",
            "links": ["Privacy Policy", "Terms of Service", "Contact Us"]
          }
        }
      ]
    }
  ]
}

DO NOT wrap in markdown backticks if possible, or return raw JSON. Strictly avoid generic filler; tailor all text deeply to the user's business description.
`;

      const response = await aiClient.models.generateContent({
        model: 'gemini-3.8-flash',
        contents: prompt,
        config: {
          systemInstruction: 'You are an expert full-stack web designer and copywriter generating structured website blueprints.',
          responseMimeType: 'application/json',
          temperature: 0.7
        }
      });

      const rawJson = response.text?.trim() || '';
      if (rawJson) {
        const parsed = JSON.parse(rawJson);
        if (parsed.pages && Array.isArray(parsed.pages) && parsed.pages.length > 0) {
          // Validated successfully! Assemble structured project
          const generatedPages: Page[] = parsed.pages.map((p: any, pIndex: number) => ({
            id: `page-${Date.now()}-${pIndex}`,
            title: p.title || `Page ${pIndex + 1}`,
            slug: p.slug || `page-${pIndex + 1}`,
            path: pIndex === 0 ? '/' : `/${p.slug || `page-${pIndex + 1}`}`,
            isHomePage: pIndex === 0,
            metaDescription: p.metaDescription || parsed.seoDescription || params.description,
            sections: (p.sections || []).map((s: any, sIndex: number) => ({
              id: `sec-${Date.now()}-${pIndex}-${sIndex}`,
              type: s.type || 'features',
              name: s.name || 'Section',
              variant: s.variant || 'cards',
              content: s.content || {},
              styles: {
                paddingY: 'normal',
                background: sIndex % 2 === 0 ? chosenPalette.background : chosenPalette.surface,
                textColor: chosenPalette.text,
                accentColor: chosenPalette.accent,
                alignment: s.content?.alignment || (s.type === 'cta' || s.variant === 'centered' ? 'center' : 'left')
              }
            }))
          }));

          return {
            id: projectId,
            userId,
            name: params.name,
            slug,
            description: params.description,
            industry: params.industry,
            thumbnail: 'tech',
            status: 'draft',
            createdAt: now,
            updatedAt: now,
            settings: {
              theme: {
                fontFamily: 'Plus Jakarta Sans',
                displayFont: 'Outfit',
                mode: 'dark',
                radius: 'md',
                colors: chosenPalette
              },
              seo: {
                title: parsed.seoTitle || `${params.name} | ${parsed.tagline || 'Official Website'}`,
                description: parsed.seoDescription || params.description,
                keywords: `${params.name}, ${params.industry}, ${params.websiteType}`
              }
            },
            pages: generatedPages
          };
        }
      }
    } catch (aiErr) {
      console.warn('Gemini generation encountered an error; using intelligent domain synthesizer:', aiErr);
    }
  }

  // Fallback: Intelligent domain-specific synthesizer
  return generateDeterministicBlueprint(params, userId, chosenPalette, projectId, slug, now);
}

/**
 * High-quality fallback engine that synthesizes customized, production-grade
 * page schemas and copywriting tailored to the user's specific inputs.
 */
function generateDeterministicBlueprint(
  params: AIGenerationParams,
  userId: string,
  palette: ThemeColors,
  projectId: string,
  slug: string,
  now: string
): Project {
  const siteName = params.name || 'Nexora Project';
  const siteIndustry = params.industry || 'Technology & Innovation';
  const siteDescription = params.description || params.prompt || `A distinguished platform for ${siteName}.`;
  const desiredPages = params.pages && params.pages.length ? params.pages : ['Home', 'About', 'Services', 'Contact'];

  const pages: Page[] = desiredPages.map((pageName, pageIdx) => {
    const isHome = pageIdx === 0;
    const pageSlug = isHome ? 'home' : pageName.toLowerCase().replace(/[^a-z0-9]+/g, '-');
    const sections: Section[] = [];

    // 1. Navigation on all pages
    sections.push({
      id: `sec-${projectId}-${pageIdx}-nav`,
      type: 'navigation',
      name: 'Navigation Bar',
      variant: 'clean',
      styles: { paddingY: 'compact', background: palette.background, textColor: palette.text },
      content: {
        brandName: siteName.toUpperCase(),
        links: desiredPages.filter(p => p !== 'Home').map(p => ({
          label: p,
          href: `#${p.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`
        })),
        ctaLabel: 'Get Started',
        ctaHref: '#contact'
      }
    });

    const heroSample = findMatchingSample(siteIndustry, '16:9');
    const sqSample = findMatchingSample(siteIndustry, '1:1');

    if (isHome) {
      // Hero
      sections.push({
        id: `sec-${projectId}-${pageIdx}-hero`,
        type: 'hero',
        name: 'Hero Section',
        variant: 'split',
        styles: { paddingY: 'spacious', background: palette.background, alignment: 'left' },
        content: {
          kicker: `${siteIndustry.toUpperCase()} · FORGED WITH EXCELLENCE`,
          title: `Crafting the Future of ${siteName}.`,
          subtitle: siteDescription,
          primaryCta: 'Explore Offerings',
          secondaryCta: 'Learn Our Story',
          badge: 'Verified Quality Guarantee',
          accentNote: 'Designed for High Conversion',
          imageUrl: heroSample.url,
          imageAlt: `${siteName} ${siteIndustry} Hero Visual`,
          imageAspectRatio: '16:9',
          imageFit: 'cover'
        }
      });

      // Features / Pillars
      sections.push({
        id: `sec-${projectId}-${pageIdx}-feat`,
        type: 'features',
        name: 'Core Capabilities',
        variant: 'cards',
        styles: { paddingY: 'normal', background: palette.surface },
        content: {
          heading: `Why Discerning Clients Choose ${siteName}`,
          subheading: `Meticulously engineered solutions built for ${siteIndustry.toLowerCase()} excellence.`,
          items: [
            {
              title: 'Artisanal Precision',
              desc: `Every detail of ${siteName} is engineered to elevate standard industry benchmarks without compromise.`
            },
            {
              title: 'Tailored Client Experience',
              desc: 'Seamless collaboration and dedicated support designed around your exact needs and timeline.'
            },
            {
              title: 'Sustainable Longevity',
              desc: 'Built with proven frameworks and modern standards that endure well into the future.'
            }
          ]
        }
      });

      // Showcase / Services
      sections.push({
        id: `sec-${projectId}-${pageIdx}-show`,
        type: 'showcase',
        name: 'Selected Offerings',
        variant: 'grid-3',
        styles: { paddingY: 'normal', background: palette.background },
        content: {
          heading: 'Signature Works & Offerings',
          subheading: `Explore what makes ${siteName} singular in the ${siteIndustry} space.`,
          items: [
            { title: 'The Signature Series', tag: 'Core Collection', price: 'Inquire', imageUrl: sqSample.url, imageAlt: `${siteName} Signature Offering` },
            { title: 'Bespoke Custom Advisory', tag: 'Full Service', price: 'Custom', imageUrl: heroSample.url, imageAlt: `${siteName} Custom Advisory` },
            { title: 'The Heritage Package', tag: 'Limited Edition', price: 'Featured', imageUrl: sqSample.url, imageAlt: `${siteName} Heritage Edition` }
          ]
        }
      });

      // Testimonial
      sections.push({
        id: `sec-${projectId}-${pageIdx}-test`,
        type: 'testimonials',
        name: 'Client Endorsement',
        variant: 'quote',
        styles: { paddingY: 'normal', background: palette.surface },
        content: {
          quote: `${siteName} completely exceeded our expectations. The attention to detail and standard of execution are second to none in this field.`,
          author: 'Morgan Vance',
          role: 'Managing Partner, Sterling Global Group',
          avatarUrl: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80'
        }
      });

      // CTA Banner
      sections.push({
        id: `sec-${projectId}-${pageIdx}-cta`,
        type: 'cta',
        name: 'Closing CTA',
        variant: 'banner',
        styles: { paddingY: 'normal', background: palette.background, alignment: 'center' },
        content: {
          title: `Ready to Experience ${siteName}?`,
          subtitle: 'Reach out to our specialist team today for a tailored consultation and prompt proposal.',
          buttonText: 'Schedule a Consultation',
          disclaimer: 'Strictly confidential. No commitments required.'
        }
      });
    } else {
      // Sub-page hero
      sections.push({
        id: `sec-${projectId}-${pageIdx}-subhero`,
        type: 'hero',
        name: `${pageName} Header`,
        variant: 'centered',
        styles: { paddingY: 'normal', background: palette.background, alignment: 'center' },
        content: {
          kicker: siteName.toUpperCase(),
          title: pageName,
          subtitle: `Discover how ${siteName} approaches ${pageName.toLowerCase()} with rigor, creativity, and discipline.`,
          primaryCta: 'Contact Our Team',
          badge: 'Standard of Excellence',
          imageUrl: heroSample.url,
          imageAlt: `${siteName} ${pageName} Overview`,
          imageAspectRatio: '16:9'
        }
      });

      // Sub-page features
      sections.push({
        id: `sec-${projectId}-${pageIdx}-subfeat`,
        type: 'features',
        name: `${pageName} Details`,
        variant: 'cards',
        styles: { paddingY: 'normal', background: palette.surface },
        content: {
          heading: `Key Insights on Our ${pageName}`,
          subheading: `Everything you need to know about ${siteName}'s approach.`,
          items: [
            { title: 'Transparent Process', desc: 'Step-by-step clarity from initial discovery to final delivery.' },
            { title: 'Verified Outcomes', desc: 'Measurable impact and benchmark metrics validated by third-party standards.' },
            { title: 'Dedicated Specialists', desc: 'Direct access to senior personnel with deep domain expertise.' }
          ]
        }
      });
    }

    // Footer on all pages
    sections.push({
      id: `sec-${projectId}-${pageIdx}-foot`,
      type: 'footer',
      name: 'Footer',
      variant: 'simple',
      styles: { paddingY: 'compact', background: palette.background },
      content: {
        brandText: siteName.toUpperCase(),
        tagline: `Built with NEXORA SiteForge™ for ${siteIndustry}.`,
        copyright: `© 2026 ${siteName}. All rights reserved.`,
        links: ['Privacy Policy', 'Terms of Service', 'Inquiries']
      }
    });

    return {
      id: `page-${projectId}-${pageIdx}`,
      title: pageName,
      slug: pageSlug,
      path: isHome ? '/' : `/${pageSlug}`,
      isHomePage: isHome,
      metaDescription: `${pageName} page for ${siteName}.`,
      sections
    };
  });

  return {
    id: projectId,
    userId,
    name: siteName,
    slug,
    description: siteDescription,
    industry: siteIndustry,
    thumbnail: 'tech',
    status: 'draft',
    createdAt: now,
    updatedAt: now,
    settings: {
      theme: {
        fontFamily: 'Plus Jakarta Sans',
        displayFont: 'Outfit',
        mode: 'dark',
        radius: 'md',
        colors: palette
      },
      seo: {
        title: `${siteName} | Official Website`,
        description: siteDescription,
        keywords: `${siteName}, ${siteIndustry}, website`
      }
    },
    pages
  };
}

/**
 * Regenerates an individual section using Gemini AI or demonstration variation engine.
 */
export async function regenerateSectionAI(params: {
  sectionType: string;
  industry?: string;
  prompt?: string;
  currentContent?: Record<string, any>;
  mode?: 'ai' | 'demo';
}): Promise<Record<string, any>> {
  if (params.mode !== 'demo' && aiClient && apiKey) {
    try {
      const aiPrompt = `You are an expert copywriter and UI architect for NEXORA SiteForge™.
Regenerate fresh, compelling content for a "${params.sectionType}" section.
Industry: "${params.industry || 'Technology & Creative'}"
User customization instruction: "${params.prompt || 'make it fresh, elegant, punchy and persuasive'}"
Current content reference: ${JSON.stringify(params.currentContent || {})}

Return ONLY a valid JSON object matching the section content fields:
${params.sectionType === 'hero' ? '{"kicker": "...", "title": "...", "subtitle": "...", "primaryCta": "...", "secondaryCta": "...", "badge": "..."}' :
  params.sectionType === 'features' ? '{"heading": "...", "subheading": "...", "items": [{"title": "...", "desc": "..."}]}' :
  params.sectionType === 'showcase' ? '{"heading": "...", "subheading": "...", "items": [{"title": "...", "tag": "...", "price": "..."}]}' :
  params.sectionType === 'testimonials' ? '{"quote": "...", "author": "...", "role": "..."}' :
  params.sectionType === 'stats' ? '{"items": [{"value": "...", "label": "..."}]}' :
  params.sectionType === 'pricing' ? '{"heading": "...", "subheading": "...", "items": [{"tier": "...", "price": "...", "desc": "...", "features": ["..."]}]}' :
  params.sectionType === 'cta' ? '{"title": "...", "subtitle": "...", "buttonText": "...", "disclaimer": "..."}' :
  '{"heading": "...", "subtitle": "..."}'}
Do not wrap in markdown backticks if possible, return raw JSON.`;

      const response = await aiClient.models.generateContent({
        model: 'gemini-3.8-flash',
        contents: aiPrompt,
        config: {
          systemInstruction: 'You are an elite web designer and conversion copywriter.',
          responseMimeType: 'application/json',
          temperature: 0.85
        }
      });

      const text = response.text?.trim() || '';
      if (text) {
        const parsed = JSON.parse(text);
        if (parsed && typeof parsed === 'object') {
          return { ...params.currentContent, ...parsed };
        }
      }
    } catch (err) {
      console.warn('Gemini section regeneration fallback:', err);
    }
  }

  // Demonstration mode: rich deterministic variation engine
  return generateDeterministicSectionVariation(params.sectionType, params.industry, params.prompt, params.currentContent);
}

function generateDeterministicSectionVariation(
  sectionType: string,
  industry: string = 'General',
  userInstruction: string = '',
  currentContent: Record<string, any> = {}
): Record<string, any> {
  const seed = Date.now() % 3;

  switch (sectionType) {
    case 'hero':
      const heroVariations = [
        {
          kicker: 'NEW STANDARD FOR 2026',
          title: `Redefining ${industry} with Unrivaled Precision.`,
          subtitle: 'Engineered for deliberate thinkers, modern creators, and enterprise leaders who demand flawless aesthetic delivery.',
          primaryCta: 'Explore Offerings',
          secondaryCta: 'Review Our Blueprint',
          badge: 'Verified Excellence Standard'
        },
        {
          kicker: 'ARCHITECTURAL INNOVATION',
          title: `Forging the Benchmark in ${industry}.`,
          subtitle: 'Merging tactile craftsmanship with high-throughput velocity to elevate human and organizational potential.',
          primaryCta: 'Get Started Today',
          secondaryCta: 'Schedule Private Consultation',
          badge: 'Top Rated in Industry Reviews'
        },
        {
          kicker: 'NEXT GENERATION LEADERSHIP',
          title: `The Future of ${industry} Begins Here.`,
          subtitle: 'Experience an uncompromising commitment to quality, sustainability, and transformative results.',
          primaryCta: 'Initiate Discovery',
          secondaryCta: 'View Case Studies',
          badge: '100% Client Satisfaction Guaranteed'
        }
      ];
      return { ...currentContent, ...heroVariations[seed] };

    case 'features':
      const featureVariations = [
        {
          heading: `Engineered Capabilities for ${industry}`,
          subheading: 'Proven pillars that distinguish our practice from legacy competitors.',
          items: [
            { title: 'Sub-Second Velocity', desc: 'Accelerated execution without sacrificing structural integrity.' },
            { title: 'Bespoke Craftsmanship', desc: 'Every detail tailored precisely to your exact operational requirements.' },
            { title: 'Enduring Longevity', desc: 'Frameworks built to withstand shifting market cycles effortlessly.' }
          ]
        },
        {
          heading: 'Core Advantages & Outcomes',
          subheading: 'Tangible metrics delivered through systematic execution and discipline.',
          items: [
            { title: 'Predictable Impact', desc: 'Validated performance metrics tracked transparently in real time.' },
            { title: 'Zero Friction Workflow', desc: 'Eliminate bottlenecks and collaborate smoothly with dedicated specialists.' },
            { title: 'Sovereign Security', desc: 'Enterprise-grade safeguards ensuring total privacy and reliability.' }
          ]
        },
        {
          heading: 'The Three Cornerstones',
          subheading: 'Our foundational philosophy shaping every deliverable we forge.',
          items: [
            { title: 'Rigor in Research', desc: 'Deep domain analysis informing every strategic decision from day one.' },
            { title: 'Refined Aesthetic Taste', desc: 'Sensory elegance and clarity that leaves an indelible brand impression.' },
            { title: 'Uncompromising Support', desc: '24/7 dedicated advisory guiding you through every milestone.' }
          ]
        }
      ];
      return { ...currentContent, ...featureVariations[seed] };

    case 'showcase':
      const showcaseVariations = [
        {
          heading: 'Featured Collection & Works',
          subheading: 'A curated selection demonstrating mastery of form and function.',
          items: [
            { title: 'Series Alpha Masterwork', tag: 'Limited Edition', price: 'Featured' },
            { title: 'Bespoke Studio Edition', tag: 'Client Commission', price: 'Inquire' },
            { title: 'Enterprise Blueprint Suite', tag: 'Global Scale', price: 'Tier 1' }
          ]
        },
        {
          heading: 'Signature Deliverables',
          subheading: 'Milestones engineered for maximum distinction and commercial reach.',
          items: [
            { title: 'The Monolith Package', tag: 'Core Standard', price: '$2,400' },
            { title: 'The Atelier Retainer', tag: 'Full Advisory', price: '$5,800' },
            { title: 'Custom Institutional Build', tag: 'Bespoke', price: 'Custom' }
          ]
        }
      ];
      return { ...currentContent, ...showcaseVariations[seed % showcaseVariations.length] };

    case 'stats':
      const statsVariations = [
        {
          items: [
            { value: '99.98%', label: 'Delivery precision and reliability' },
            { value: '4.95 / 5', label: 'Average client satisfaction score' },
            { value: '< 24 Hours', label: 'Turnaround for primary milestones' }
          ]
        },
        {
          items: [
            { value: '$42M+', label: 'Client value generated in 2026' },
            { value: '18,500+', label: 'Active members & subscribers' },
            { value: '100%', label: 'Clean code & independent ownership' }
          ]
        }
      ];
      return { ...currentContent, ...statsVariations[seed % statsVariations.length] };

    case 'testimonials':
      const testVariations = [
        {
          quote: 'The level of craftsmanship and speed completely transformed how our business is perceived. They set a new benchmark.',
          author: 'Camilla Valois',
          role: 'Creative Director, Valois & Co.'
        },
        {
          quote: 'Working with this team yielded an immediate 3x increase in qualified inquiries. The attention to detail is remarkable.',
          author: 'David Sterling',
          role: 'Managing Partner, Sterling Global Ventures'
        },
        {
          quote: 'A rare fusion of artistic elegance and relentless engineering discipline. We could not recommend them higher.',
          author: 'Dr. Aris Thorne',
          role: 'Founder, Cognitive Systems Lab'
        }
      ];
      return { ...currentContent, ...testVariations[seed] };

    case 'cta':
      const ctaVariations = [
        {
          title: 'Ready to Elevate Your Digital Presence?',
          subtitle: 'Join discerning creators and enterprises forging with Nexora. Zero commitments required.',
          buttonText: 'Claim Your Strategy Call',
          disclaimer: 'Strictly limited onboarding slots available each month.'
        },
        {
          title: 'Begin Your Transformation Today.',
          subtitle: 'Tell us your vision and let our specialists forge an experience that outlasts the ordinary.',
          buttonText: 'Start Your Project Now',
          disclaimer: 'Guaranteed response within one business day.'
        }
      ];
      return { ...currentContent, ...ctaVariations[seed % ctaVariations.length] };

    default:
      return currentContent;
  }
}

