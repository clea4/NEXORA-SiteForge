/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GoogleGenAI } from '@google/genai';
import {
  PALETTE_MAP,
  type Project,
  type Section,
  type AssistantProposal,
  type AssistantChangeOp,
  type SEOAuditReport,
  type SEOHeadingAnalysis,
  type SEOImageAltSuggestion,
  type SEOInternalLinkSuggestion,
  type SEOChecklistItem,
  type ChatbotConfig,
  type InquiryCategory,
  type ContentStudioType,
  type ContentStudioItem,
  type WebsiteHealthReport,
  type HealthIssue,
  type SmartFormConfig
} from '../src/types/schema.ts';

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
    console.warn('Phase 6 GoogleGenAI initialization warning:', err);
  }
}

// Color lookup dictionary for natural-language assistant commands
const NAMED_COLOR_THEMES: Record<
  string,
  { background: string; surface: string; primary: string; secondary: string; accent: string; text: string; muted: string; label: string }
> = {
  lavender: {
    label: 'Royal Lavender & Velvet Plum',
    background: '#140F2D',
    surface: '#211A44',
    primary: '#E9D5FF',
    secondary: '#C084FC',
    accent: '#F3E5AB',
    text: '#FAF5FF',
    muted: '#B6A9D4'
  },
  emerald: {
    label: 'Emerald Sanctuary & Gold',
    ...PALETTE_MAP['emerald-sanctuary']
  },
  luxury: {
    label: 'Obsidian & Champagne Gold Reserve',
    background: '#06070B',
    surface: '#10131E',
    primary: '#F5EFE6',
    secondary: '#D4AF37',
    accent: '#D4AF37',
    text: '#F9FAFB',
    muted: '#9CA3AF'
  },
  midnight: {
    label: 'Midnight Gold Standard',
    ...PALETTE_MAP['midnight-gold']
  },
  cyan: {
    label: 'Cyber Cyan & Indigo',
    ...PALETTE_MAP['cyber-cyan']
  },
  linen: {
    label: 'Warm Linen & Amber',
    ...PALETTE_MAP['warm-linen']
  },
  navy: {
    label: 'Executive Deep Navy',
    background: '#071126',
    surface: '#0F2042',
    primary: '#93C5FD',
    secondary: '#3B82F6',
    accent: '#FBBF24',
    text: '#F8FAFC',
    muted: '#94A3B8'
  },
  rose: {
    label: 'Velvet Rose & Blush',
    background: '#1C0D18',
    surface: '#2D1627',
    primary: '#FBCFE8',
    secondary: '#F472B6',
    accent: '#FDE68A',
    text: '#FFF1F2',
    muted: '#D6A6BE'
  }
};

/**
 * 1. AI WEBSITE ASSISTANT
 * Parses natural-language instructions, generates a safe structured proposal
 * and returns a preview clone of the project without mutating the database until approved.
 */
export async function proposeAssistantChanges(
  project: Project,
  instruction: string
): Promise<AssistantProposal> {
  const cleanInstruction = instruction.trim();
  const lower = cleanInstruction.toLowerCase();
  const previewProject: Project = JSON.parse(JSON.stringify(project));
  const operations: AssistantChangeOp[] = [];
  let modeUsed: 'ai' | 'deterministic' = 'deterministic';

  // Ensure at least one page exists
  if (!previewProject.pages || previewProject.pages.length === 0) {
    previewProject.pages = [
      {
        id: `page-${Date.now()}`,
        title: 'Home',
        slug: 'home',
        path: '/',
        isHomePage: true,
        metaDescription: previewProject.description,
        sections: []
      }
    ];
  }

  const homePage = previewProject.pages.find(p => p.isHomePage) || previewProject.pages[0];

  // Try AI enrichment for copywriting if Gemini is configured
  let aiCopyHint: {
    heroTitle?: string;
    heroSubtitle?: string;
    heroKicker?: string;
    aboutHeading?: string;
    aboutSubheading?: string;
    testimonialQuote?: string;
    testimonialAuthor?: string;
    testimonialRole?: string;
    contactHeading?: string;
    contactSubheading?: string;
  } | null = null;

  if (aiClient && apiKey) {
    try {
      const response = await aiClient.models.generateContent({
        model: 'gemini-3.8-flash',
        contents: `You are the NEXORA SiteForge™ AI Website Assistant.
Website Name: "${project.name}"
Industry: "${project.industry}"
Description: "${project.description}"
Customer Instruction: "${cleanInstruction}"

Provide tailored copywriting enhancements in JSON matching:
{
  "heroKicker": "REFINED KICKER",
  "heroTitle": "Compelling headline aligned with instruction",
  "heroSubtitle": "2-sentence persuasive subtitle",
  "aboutHeading": "Rewritten About section heading",
  "aboutSubheading": "Detailed story and mission statement for the About page",
  "testimonialQuote": "Specific client endorsement quote",
  "testimonialAuthor": "Client Name",
  "testimonialRole": "Executive Role & Company",
  "contactHeading": "Contact section heading",
  "contactSubheading": "Welcoming contact subheading"
}`,
        config: {
          responseMimeType: 'application/json',
          temperature: 0.65
        }
      });
      const text = response.text?.trim();
      if (text) {
        aiCopyHint = JSON.parse(text);
        modeUsed = 'ai';
      }
    } catch (err) {
      console.warn('Assistant AI enrichment fallback to deterministic rules:', err);
    }
  }

  // Rule A: Background / Color / Palette changes (e.g. "Change my website's background to lavender")
  const matchedColorKey = Object.keys(NAMED_COLOR_THEMES).find(k => lower.includes(k));
  const hexMatch = cleanInstruction.match(/#[0-9a-fA-F]{6}/);

  if (
    lower.includes('background') ||
    lower.includes('color') ||
    lower.includes('palette') ||
    lower.includes('theme') ||
    matchedColorKey ||
    hexMatch
  ) {
    const oldBg = previewProject.settings.theme.colors.background;
    if (matchedColorKey) {
      const themePreset = NAMED_COLOR_THEMES[matchedColorKey];
      previewProject.settings.theme.colors = {
        background: themePreset.background,
        surface: themePreset.surface,
        primary: themePreset.primary,
        secondary: themePreset.secondary,
        accent: themePreset.accent,
        text: themePreset.text,
        muted: themePreset.muted
      };
      previewProject.pages.forEach(page => {
        page.sections.forEach((sec, idx) => {
          sec.styles = {
            ...sec.styles,
            background: idx % 2 === 0 ? themePreset.background : themePreset.surface,
            textColor: themePreset.text,
            accentColor: themePreset.accent
          };
        });
      });
      operations.push({
        opType: 'update_theme',
        description: `Apply ${themePreset.label} palette across website background & surfaces`,
        beforeSummary: `Background ${oldBg}`,
        afterSummary: `Background ${themePreset.background}, Surface ${themePreset.surface}, Accent ${themePreset.accent}`,
        payload: { colors: previewProject.settings.theme.colors }
      });
    } else if (hexMatch) {
      const customHex = hexMatch[0];
      previewProject.settings.theme.colors.background = customHex;
      previewProject.pages.forEach(page => {
        page.sections.forEach((sec, idx) => {
          if (idx % 2 === 0) sec.styles.background = customHex;
        });
      });
      operations.push({
        opType: 'update_theme',
        description: `Update website background color to ${customHex}`,
        beforeSummary: `Background ${oldBg}`,
        afterSummary: `Background ${customHex}`,
        payload: { background: customHex }
      });
    } else if (lower.includes('background') || lower.includes('color')) {
      const themePreset = NAMED_COLOR_THEMES.lavender;
      previewProject.settings.theme.colors = {
        ...previewProject.settings.theme.colors,
        background: themePreset.background,
        surface: themePreset.surface,
        accent: themePreset.accent
      };
      previewProject.pages.forEach(page => {
        page.sections.forEach((sec, idx) => {
          sec.styles.background = idx % 2 === 0 ? themePreset.background : themePreset.surface;
        });
      });
      operations.push({
        opType: 'update_theme',
        description: `Update website background to ${themePreset.label}`,
        beforeSummary: `Background ${oldBg}`,
        afterSummary: `Background ${themePreset.background}, Surface ${themePreset.surface}`,
        payload: { colors: previewProject.settings.theme.colors }
      });
    }
  }

  // Rule B: Add a testimonials section
  if (lower.includes('testimonial') || lower.includes('review') || lower.includes('social proof')) {
    const newSec: Section = {
      id: `sec-assist-test-${Date.now()}`,
      type: 'testimonials',
      name: 'Client Testimonials',
      variant: 'quote',
      styles: {
        paddingY: 'spacious',
        background: previewProject.settings.theme.colors.surface,
        textColor: previewProject.settings.theme.colors.text,
        accentColor: previewProject.settings.theme.colors.accent,
        alignment: 'center'
      },
      content: {
        quote:
          aiCopyHint?.testimonialQuote ||
          `${project.name} delivered an extraordinary transformation for our organization. Their precision, responsiveness, and domain mastery set the gold standard in ${project.industry}.`,
        author: aiCopyHint?.testimonialAuthor || 'Victoria Sterling',
        role: aiCopyHint?.testimonialRole || 'Managing Director, Sterling & Associates'
      }
    };

    const footerIdx = homePage.sections.findIndex(s => s.type === 'footer');
    if (footerIdx >= 0) {
      homePage.sections.splice(footerIdx, 0, newSec);
    } else {
      homePage.sections.push(newSec);
    }

    operations.push({
      opType: 'add_section',
      targetPageSlug: homePage.slug,
      targetSectionId: newSec.id,
      sectionType: 'testimonials',
      description: `Insert a Client Testimonials section on "${homePage.title}"`,
      beforeSummary: `${homePage.sections.length - 1} sections on ${homePage.title}`,
      afterSummary: `Added "${newSec.name}" featuring endorsement by ${newSec.content.author}`,
      payload: { section: newSec }
    });
  }

  // Rule C: Add a contact section
  if (lower.includes('contact') || lower.includes('inquiry') || lower.includes('get in touch')) {
    const newContact: Section = {
      id: `sec-assist-contact-${Date.now()}`,
      type: 'contact',
      name: 'Smart Contact & Inquiry Section',
      variant: 'split',
      styles: {
        paddingY: 'spacious',
        background: previewProject.settings.theme.colors.surface,
        textColor: previewProject.settings.theme.colors.text,
        accentColor: previewProject.settings.theme.colors.accent
      },
      content: {
        heading: aiCopyHint?.contactHeading || `Connect With ${project.name}`,
        subheading:
          aiCopyHint?.contactSubheading ||
          'Send our specialist team a direct inquiry below. Every message is categorized and routed immediately.',
        email: `concierge@${project.slug || 'nexoraforge'}.com`,
        phone: '+1 (800) 555-0199',
        address: '450 Lexington Avenue, Suite 1900, New York, NY',
        buttonText: 'Send Verified Inquiry'
      }
    };

    const footerIdx = homePage.sections.findIndex(s => s.type === 'footer');
    if (footerIdx >= 0) {
      homePage.sections.splice(footerIdx, 0, newContact);
    } else {
      homePage.sections.push(newContact);
    }

    operations.push({
      opType: 'add_section',
      targetPageSlug: homePage.slug,
      targetSectionId: newContact.id,
      sectionType: 'contact',
      description: `Add an interactive Contact & Inquiry section to "${homePage.title}"`,
      beforeSummary: 'No dedicated contact form section on active page',
      afterSummary: `Added "${newContact.name}" with Smart Form integration`,
      payload: { section: newContact }
    });
  }

  // Rule D: Make homepage look more luxurious / elevated / editorial
  if (
    lower.includes('luxur') ||
    lower.includes('elegant') ||
    lower.includes('premium') ||
    lower.includes('sophisticated') ||
    lower.includes('high-end')
  ) {
    const luxTheme = NAMED_COLOR_THEMES.luxury;
    const prevFont = previewProject.settings.theme.displayFont;
    previewProject.settings.theme.displayFont = 'Cormorant Garamond';
    previewProject.settings.theme.colors = {
      ...previewProject.settings.theme.colors,
      background: luxTheme.background,
      surface: luxTheme.surface,
      accent: '#D4AF37',
      primary: '#F5EFE6'
    };

    const heroSec = homePage.sections.find(s => s.type === 'hero');
    const oldHeroTitle = heroSec?.content?.title || project.name;
    if (heroSec) {
      heroSec.styles.paddingY = 'spacious';
      heroSec.content = {
        ...heroSec.content,
        kicker: aiCopyHint?.heroKicker || `BESPOKE EXCELLENCE · ${project.industry.toUpperCase()}`,
        title: aiCopyHint?.heroTitle || `The Sovereign Standard of ${project.name}.`,
        subtitle:
          aiCopyHint?.heroSubtitle ||
          `Curated for discerning clientele who require uncompromising artistry, private concierge attention, and enduring distinction.`,
        primaryCta: 'Request Private Consultation',
        badge: 'Private Reserve Edition'
      };
    }

    homePage.sections.forEach((sec, idx) => {
      sec.styles.paddingY = sec.type === 'navigation' || sec.type === 'footer' ? 'compact' : 'spacious';
      sec.styles.background = idx % 2 === 0 ? luxTheme.background : luxTheme.surface;
      sec.styles.accentColor = '#D4AF37';
    });

    operations.push({
      opType: 'update_theme',
      targetPageSlug: homePage.slug,
      description: 'Elevate homepage with luxury Obsidian & Champagne Gold palette, spacious rhythm, and bespoke editorial copy',
      beforeSummary: `Display font: ${prevFont}, Hero: "${oldHeroTitle}"`,
      afterSummary: `Display font: Cormorant Garamond, Obsidian & Gold theme, spacious section rhythm, and Private Reserve hero copy`,
      payload: {
        displayFont: 'Cormorant Garamond',
        colors: previewProject.settings.theme.colors
      }
    });
  }

  // Rule E: Rewrite About page (or About section)
  if (lower.includes('about') || lower.includes('rewrite') || lower.includes('story')) {
    let aboutPage = previewProject.pages.find(
      p => p.slug.includes('about') || p.title.toLowerCase().includes('about')
    );

    if (aboutPage) {
      const heroOrFirst = aboutPage.sections.find(s => s.type === 'hero' || s.type === 'features');
      const prevTitle = heroOrFirst?.content?.title || heroOrFirst?.content?.heading || aboutPage.title;
      if (heroOrFirst) {
        if (heroOrFirst.type === 'hero') {
          heroOrFirst.content = {
            ...heroOrFirst.content,
            kicker: `OUR HERITAGE & PHILOSOPHY`,
            title: aiCopyHint?.aboutHeading || `The Story Behind ${project.name}`,
            subtitle:
              aiCopyHint?.aboutSubheading ||
              `Founded with a singular vision to elevate ${project.industry}, ${project.name} combines rigorous craftsmanship with forward-looking innovation to deliver lasting client impact.`
          };
        } else {
          heroOrFirst.content = {
            ...heroOrFirst.content,
            heading: aiCopyHint?.aboutHeading || `The Story Behind ${project.name}`,
            subheading:
              aiCopyHint?.aboutSubheading ||
              `Founded with a singular vision to elevate ${project.industry}, ${project.name} combines rigorous craftsmanship with forward-looking innovation.`
          };
        }
      }
      operations.push({
        opType: 'rewrite_page',
        targetPageSlug: aboutPage.slug,
        description: `Rewrite "${aboutPage.title}" page narrative and mission copy`,
        beforeSummary: `Previous heading: "${prevTitle}"`,
        afterSummary: `Updated narrative: "${aiCopyHint?.aboutHeading || `The Story Behind ${project.name}`}"`,
        payload: { pageSlug: aboutPage.slug }
      });
    } else {
      // Update or add an About/Story features section on the homepage
      const featSec = homePage.sections.find(s => s.type === 'features');
      if (featSec) {
        const beforeHeading = featSec.content.heading || 'Features';
        featSec.name = `About ${project.name}`;
        featSec.content = {
          ...featSec.content,
          heading: aiCopyHint?.aboutHeading || `Our Story & Commitment at ${project.name}`,
          subheading:
            aiCopyHint?.aboutSubheading ||
            `Every initiative we undertake in ${project.industry} is guided by transparency, mastery, and measurable client outcomes.`,
          items: [
            {
              title: 'Our Founding Mission',
              desc: `To set an uncompromising benchmark in ${project.industry} through thoughtful design and reliable execution.`
            },
            {
              title: 'Client-First Stewardship',
              desc: 'We partner closely with every client from initial blueprint through long-term growth.'
            },
            {
              title: 'Proven Track Record',
              desc: 'Trusted by discerning leaders for consistent quality and clarity.'
            }
          ]
        };
        operations.push({
          opType: 'rewrite_page',
          targetPageSlug: homePage.slug,
          targetSectionId: featSec.id,
          description: `Rewrite About & Mission section on "${homePage.title}"`,
          beforeSummary: `Heading: "${beforeHeading}"`,
          afterSummary: `Heading: "${featSec.content.heading}" with updated 3-pillar story`,
          payload: { sectionId: featSec.id, content: featSec.content }
        });
      }
    }
  }

  // Rule F: Improve mobile layout / responsive spacing
  if (lower.includes('mobile') || lower.includes('responsive') || lower.includes('layout') || lower.includes('spacing')) {
    previewProject.pages.forEach(page => {
      page.sections.forEach(sec => {
        sec.styles = {
          ...sec.styles,
          paddingY: sec.type === 'navigation' || sec.type === 'footer' ? 'compact' : 'normal',
          containerWidth: 'standard',
          alignment: sec.type === 'hero' || sec.type === 'cta' ? 'center' : sec.styles.alignment || 'left'
        };
        if (sec.type === 'hero' && sec.content.title && sec.content.title.length > 75) {
          sec.content.title = sec.content.title.slice(0, 72).trim() + '.';
        }
      });
    });

    operations.push({
      opType: 'optimize_mobile',
      targetPageSlug: homePage.slug,
      description: 'Optimize mobile viewport rhythm, container widths, touch-friendly CTA alignment, and headline wrapping',
      beforeSummary: 'Mixed section container widths and uncalibrated mobile padding',
      afterSummary: 'Balanced mobile vertical rhythm, centered hero/CTA tap targets, and responsive typography lengths',
      payload: { mobileOptimized: true }
    });
  }

  // Fallback if instruction didn't match a specific rule above: apply intelligent hero & copy refinement
  if (operations.length === 0) {
    const heroSec = homePage.sections.find(s => s.type === 'hero') || homePage.sections[0];
    if (heroSec) {
      const oldTitle = heroSec.content.title || heroSec.name;
      heroSec.content = {
        ...heroSec.content,
        kicker: aiCopyHint?.heroKicker || heroSec.content.kicker || `${project.industry.toUpperCase()}`,
        title: aiCopyHint?.heroTitle || `${project.name} — ${cleanInstruction.slice(0, 48)}`,
        subtitle:
          aiCopyHint?.heroSubtitle ||
          heroSec.content.subtitle ||
          `Tailored update applied for: "${cleanInstruction}".`
      };
      operations.push({
        opType: 'update_section',
        targetPageSlug: homePage.slug,
        targetSectionId: heroSec.id,
        description: `Update primary section content based on instruction: "${cleanInstruction}"`,
        beforeSummary: `Previous headline: "${oldTitle}"`,
        afterSummary: `Updated headline: "${heroSec.content.title}"`,
        payload: { sectionId: heroSec.id, content: heroSec.content }
      });
    }
  }

  previewProject.updatedAt = new Date().toISOString();

  return {
    id: `prop-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    projectId: project.id,
    instruction: cleanInstruction,
    summary: `Proposed ${operations.length} structured change${operations.length === 1 ? '' : 's'} for "${project.name}"`,
    reasoning: `Analyzed instruction ("${cleanInstruction}") and prepared non-destructive schema updates ready for preview and approval.`,
    operations,
    previewProject,
    modeUsed,
    createdAt: new Date().toISOString()
  };
}

/**
 * 2. AI SEO ASSISTANT
 * Inspects project pages, headings, images, and links to produce a factual SEO audit
 * and sitemap XML without promising search rankings or guaranteed traffic.
 */
export async function runProjectSeoAudit(
  project: Project,
  baseUrl: string = 'https://nexoraforge.io'
): Promise<SEOAuditReport> {
  const pages = project.pages || [];
  const headingAnalysis: SEOHeadingAnalysis[] = [];
  const imageAltSuggestions: SEOImageAltSuggestion[] = [];
  const internalLinkSuggestions: SEOInternalLinkSuggestion[] = [];
  const missingMetadataWarnings: string[] = [];
  const contentImprovements: string[] = [];

  if (!project.settings?.seo?.title || project.settings.seo.title.trim().length < 10) {
    missingMetadataWarnings.push('Project SEO title is missing or shorter than 10 characters.');
  }
  if (!project.settings?.seo?.description || project.settings.seo.description.trim().length < 40) {
    missingMetadataWarnings.push('Project meta description is missing or shorter than 40 characters (recommended: 120–155 chars).');
  }
  if (!project.settings?.seo?.keywords || project.settings.seo.keywords.trim().length < 5) {
    missingMetadataWarnings.push('Target SEO keywords list is sparse or unconfigured.');
  }

  pages.forEach(page => {
    const heroSections = page.sections.filter(s => s.type === 'hero');
    const contentSections = page.sections.filter(s => s.type !== 'navigation' && s.type !== 'footer' && s.type !== 'hero');

    const h1Count = heroSections.length;
    const h2Count = contentSections.length;

    let status: 'optimal' | 'warning' = 'optimal';
    let recommendation = `Page "${page.title}" has a clean single H1 hero and ${h2Count} supporting H2 section headings.`;

    if (h1Count === 0) {
      status = 'warning';
      recommendation = `Page "${page.title}" has no Hero (H1) section. Add a primary Hero section with a clear H1 headline.`;
    } else if (h1Count > 1) {
      status = 'warning';
      recommendation = `Page "${page.title}" has ${h1Count} Hero (H1) sections. Consolidate to a single H1 per page for semantic clarity.`;
    }

    headingAnalysis.push({
      pageTitle: page.title,
      pageSlug: page.slug,
      h1Count,
      h2Count,
      status,
      recommendation
    });

    if (!page.metaDescription || page.metaDescription.trim().length < 25) {
      missingMetadataWarnings.push(`Page "${page.title}" (${page.path}) has a short or missing meta description.`);
    }

    // Check images for alt text
    page.sections.forEach(sec => {
      const c = sec.content || {};
      if (c.imageUrl) {
        const currentAlt = (c.imageAlt || '').trim();
        if (!currentAlt || currentAlt.length < 5) {
          imageAltSuggestions.push({
            sectionId: sec.id,
            sectionName: `${page.title} → ${sec.name}`,
            imageUrl: c.imageUrl,
            currentAlt: currentAlt || '(Missing alt text)',
            suggestedAlt: `${project.name} - ${sec.content.title || sec.content.heading || sec.name} (${project.industry})`
          });
        }
      }
      if (Array.isArray(c.items)) {
        c.items.forEach((item: any, idx: number) => {
          if (item.imageUrl && (!item.imageAlt || item.imageAlt.trim().length < 5)) {
            imageAltSuggestions.push({
              sectionId: sec.id,
              sectionName: `${page.title} → ${sec.name} #${idx + 1}`,
              imageUrl: item.imageUrl,
              currentAlt: item.imageAlt || '(Missing alt text)',
              suggestedAlt: `${project.name} ${item.title || 'Featured Item'} in ${project.industry}`
            });
          }
        });
      }
    });
  });

  // Internal linking suggestions across pages
  if (pages.length > 1) {
    const home = pages[0];
    pages.slice(1).forEach(subPage => {
      internalLinkSuggestions.push({
        fromPage: home.title,
        toPage: subPage.title,
        suggestedAnchorText: `Explore ${project.name} ${subPage.title}`,
        reason: `Connecting "${home.title}" to "${subPage.title}" (${subPage.path}) helps visitors and crawlers discover deeper content.`
      });
    });
  } else {
    internalLinkSuggestions.push({
      fromPage: pages[0]?.title || 'Home',
      toPage: '#contact',
      suggestedAnchorText: `Request a Consultation with ${project.name}`,
      reason: 'Anchor links from feature cards to your Contact section improve visitor conversion flow.'
    });
  }

  let suggestedTitle = `${project.name} | ${project.industry} Solutions & Official Website`;
  let suggestedMetaDescription = `${project.name} delivers trusted ${project.industry.toLowerCase()} solutions. ${project.description.slice(0, 95)}`.slice(0, 155);
  let suggestedKeywords = `${project.name.toLowerCase()}, ${project.industry.toLowerCase()}, bespoke ${project.industry.toLowerCase()} services, official website`;
  let modeUsed: 'ai' | 'deterministic' = 'deterministic';

  if (aiClient && apiKey) {
    try {
      const response = await aiClient.models.generateContent({
        model: 'gemini-3.8-flash',
        contents: `Generate factual SEO metadata recommendations for this website:
Name: "${project.name}"
Industry: "${project.industry}"
Description: "${project.description}"
Pages: ${pages.map(p => p.title).join(', ')}

Return JSON:
{
  "suggestedTitle": "50-60 char page title",
  "suggestedMetaDescription": "130-155 char compelling meta description",
  "suggestedKeywords": "comma-separated relevant keywords",
  "contentImprovements": ["3 specific, practical content improvement tips for this business"]
}`,
        config: {
          responseMimeType: 'application/json',
          temperature: 0.5
        }
      });
      const text = response.text?.trim();
      if (text) {
        const parsed = JSON.parse(text);
        if (parsed.suggestedTitle) suggestedTitle = parsed.suggestedTitle;
        if (parsed.suggestedMetaDescription) suggestedMetaDescription = parsed.suggestedMetaDescription;
        if (parsed.suggestedKeywords) suggestedKeywords = parsed.suggestedKeywords;
        if (Array.isArray(parsed.contentImprovements) && parsed.contentImprovements.length > 0) {
          contentImprovements.push(...parsed.contentImprovements);
        }
        modeUsed = 'ai';
      }
    } catch (err) {
      console.warn('SEO Audit AI suggestion fallback:', err);
    }
  }

  if (contentImprovements.length === 0) {
    contentImprovements.push(
      `Include specific ${project.industry} service terms in your primary Hero subtitle so visitors immediately understand your core offering.`,
      `Add an FAQ or Testimonials section to answer common buyer questions directly on your landing page.`,
      `Ensure every showcase card and hero visual includes descriptive alt text for screen readers and image indexing.`
    );
  }

  const checklist: SEOChecklistItem[] = [
    {
      id: 'chk-title',
      label: 'Descriptive Page Title (10–60 characters)',
      passed: Boolean(project.settings?.seo?.title && project.settings.seo.title.length >= 10),
      explanation: 'Page titles appear in browser tabs and search result headlines.'
    },
    {
      id: 'chk-meta',
      label: 'Meta Description Configured (40–160 characters)',
      passed: Boolean(project.settings?.seo?.description && project.settings.seo.description.length >= 40),
      explanation: 'Summarizes your page content for search snippets and social shares.'
    },
    {
      id: 'chk-h1',
      label: 'Single Primary H1 Hero Heading Per Page',
      passed: headingAnalysis.every(h => h.status === 'optimal'),
      explanation: 'Clear heading hierarchy helps assistive technologies and search crawlers understand page structure.'
    },
    {
      id: 'chk-alt',
      label: 'Descriptive Alt Text on All Visual Assets',
      passed: imageAltSuggestions.length === 0,
      explanation: 'Alt text improves web accessibility and describes visuals when images cannot load.'
    },
    {
      id: 'chk-mobile',
      label: 'Responsive Viewport Configuration',
      passed: true,
      explanation: 'NEXORA SiteForge templates include responsive desktop, tablet, and mobile breakpoints.'
    }
  ];

  const passedCount = checklist.filter(c => c.passed).length;
  const overallScore = Math.max(45, Math.min(100, Math.round((passedCount / checklist.length) * 100)));

  const cleanBase = baseUrl.replace(/\/$/, '');
  const lastMod = new Date().toISOString().split('T')[0];
  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${pages
  .map(
    p => `  <url>
    <loc>${cleanBase}/sites/${project.slug}${p.isHomePage ? '' : p.path}</loc>
    <lastmod>${lastMod}</lastmod>
    <changefreq>weekly</changefreq>
    <priority>${p.isHomePage ? '1.0' : '0.8'}</priority>
  </url>`
  )
  .join('\n')}
</urlset>`;

  return {
    projectId: project.id,
    generatedAt: new Date().toISOString(),
    overallScore,
    suggestedTitle,
    suggestedMetaDescription,
    suggestedKeywords,
    headingAnalysis,
    imageAltSuggestions,
    internalLinkSuggestions,
    missingMetadataWarnings,
    contentImprovements,
    checklist,
    sitemapXml,
    modeUsed,
    disclaimer:
      'Advisory Notice: SEO scores and suggestions evaluate technical metadata completeness, heading hierarchy, and accessibility best practices. They do not guarantee search engine rankings or specific organic traffic volumes.'
  };
}

/**
 * 3. AI CHATBOT BUILDER (STRICTLY GROUNDED IN OWNER KNOWLEDGE BASE)
 * Never invents policies, prices, or product availability.
 */
export async function generateGroundedChatbotReply(
  config: ChatbotConfig,
  visitorQuestion: string
): Promise<{ reply: string; usedFallback: boolean; modeUsed: 'ai' | 'deterministic' }> {
  const question = visitorQuestion.trim();
  const qLower = question.toLowerCase();

  // 1. Check direct FAQ matches first
  for (const faq of config.faqs || []) {
    const faqQ = faq.question.toLowerCase();
    const keywords = faqQ.split(/\W+/).filter(w => w.length > 3);
    const matchCount = keywords.filter(kw => qLower.includes(kw)).length;
    if (qLower.includes(faqQ) || (keywords.length > 0 && matchCount >= Math.ceil(keywords.length * 0.5))) {
      return {
        reply: faq.answer,
        usedFallback: false,
        modeUsed: 'deterministic'
      };
    }
  }

  // 2. Guardrail: Detect questions asking for unverified policies, refunds, discounts, or inventory not in knowledge base
  const fullContext = `${config.businessInfo}\n${config.knowledgeBase}\n${(config.faqs || [])
    .map(f => `${f.question}: ${f.answer}`)
    .join('\n')}`.toLowerCase();

  const sensitiveTerms = ['refund', 'return policy', 'discount code', 'coupon', 'stock', 'inventory', 'warranty', 'legal', 'lawsuit'];
  for (const term of sensitiveTerms) {
    if (qLower.includes(term) && !fullContext.includes(term)) {
      return {
        reply: config.fallbackMessage,
        usedFallback: true,
        modeUsed: 'deterministic'
      };
    }
  }

  // 3. Use Gemini with strict grounding system instruction if configured
  if (aiClient && apiKey) {
    try {
      const prompt = `You are "${config.botName}", an automated customer support chatbot.
STRICT RULES:
1. You may ONLY answer using facts explicitly stated in the AUTHORIZED BUSINESS INFORMATION below.
2. NEVER invent prices, policies, refund terms, discounts, hours, or product availability.
3. If the visitor's question cannot be answered strictly from the AUTHORIZED BUSINESS INFORMATION, you MUST set "usedFallback": true and return the exact fallback message: "${config.fallbackMessage}"

AUTHORIZED BUSINESS INFORMATION:
Business Overview: ${config.businessInfo}
Knowledge Base:
${config.knowledgeBase}
Authorized FAQs:
${(config.faqs || []).map(f => `Q: ${f.question}\nA: ${f.answer}`).join('\n\n')}

Visitor Question: "${question}"

Return JSON:
{
  "reply": "Your concise, helpful response strictly grounded in the authorized info, or the exact fallback message",
  "usedFallback": false
}`;
      const response = await aiClient.models.generateContent({
        model: 'gemini-3.8-flash',
        contents: prompt,
        config: {
          responseMimeType: 'application/json',
          temperature: 0.15
        }
      });
      const text = response.text?.trim();
      if (text) {
        const parsed = JSON.parse(text);
        if (parsed.reply) {
          return {
            reply: parsed.usedFallback ? config.fallbackMessage : parsed.reply,
            usedFallback: Boolean(parsed.usedFallback),
            modeUsed: 'ai'
          };
        }
      }
    } catch (err) {
      console.warn('Chatbot AI fallback:', err);
    }
  }

  // 4. Deterministic keyword grounding check
  if (qLower.includes('hello') || qLower.includes('hi') || qLower.includes('hey')) {
    return {
      reply: `${config.welcomeMessage} (${config.businessInfo})`,
      usedFallback: false,
      modeUsed: 'deterministic'
    };
  }

  if (
    qLower.includes('what do you do') ||
    qLower.includes('about') ||
    qLower.includes('service') ||
    qLower.includes('business') ||
    qLower.includes('offer')
  ) {
    return {
      reply: `${config.businessInfo} ${config.faqs?.[0]?.answer || ''}`.trim(),
      usedFallback: false,
      modeUsed: 'deterministic'
    };
  }

  if (qLower.includes('contact') || qLower.includes('email') || qLower.includes('reach') || qLower.includes('support')) {
    const contactFaq = (config.faqs || []).find(f => f.question.toLowerCase().includes('contact'));
    return {
      reply:
        contactFaq?.answer ||
        'Please use our website Smart Contact Form to send your details directly to our team.',
      usedFallback: false,
      modeUsed: 'deterministic'
    };
  }

  // Safe fallback when information is unavailable
  return {
    reply: config.fallbackMessage,
    usedFallback: true,
    modeUsed: 'deterministic'
  };
}

/**
 * 4. SMART CONTACT FORMS: INQUIRY CATEGORIZATION & SPAM CHECK
 */
export function classifyFormSubmission(
  data: Record<string, string>,
  spamProtectionEnabled: boolean
): { category: InquiryCategory; isSpam: boolean } {
  const combined = Object.values(data).join(' ').toLowerCase();

  // Honeypot or spam signature check
  if (spamProtectionEnabled) {
    if (
      data._honeypot ||
      combined.includes('viagra') ||
      combined.includes('crypto giveaway') ||
      combined.includes('casino bonus') ||
      (combined.match(/https?:\/\//g) || []).length > 3
    ) {
      return { category: 'Spam Blocked', isSpam: true };
    }
  }

  const topic = (data.inquiryType || '').toLowerCase();
  if (topic.includes('sales') || topic.includes('pricing') || combined.includes('quote') || combined.includes('price') || combined.includes('buy')) {
    return { category: 'Sales Inquiry', isSpam: false };
  }
  if (topic.includes('support') || combined.includes('help') || combined.includes('issue') || combined.includes('broken')) {
    return { category: 'Customer Support', isSpam: false };
  }
  if (topic.includes('partner') || combined.includes('collaborat') || combined.includes('sponsor') || combined.includes('agency')) {
    return { category: 'Partnership', isSpam: false };
  }
  if (topic.includes('booking') || topic.includes('consult') || combined.includes('schedule') || combined.includes('appointment')) {
    return { category: 'Booking Request', isSpam: false };
  }

  return { category: 'General Inquiry', isSpam: false };
}

/**
 * 5. AI CONTENT STUDIO
 * Generates drafts for blog articles, product descriptions, landing copy, FAQs,
 * email campaigns, social media captions, and website announcements.
 */
export async function generateContentStudioItemDraft(params: {
  userId: string;
  projectId?: string;
  projectName?: string;
  industry?: string;
  type: ContentStudioType;
  topic: string;
  tone: string;
  length: 'short' | 'medium' | 'long';
  targetAudience: string;
}): Promise<ContentStudioItem> {
  const siteName = params.projectName || 'Our Brand';
  const industry = params.industry || 'Professional Services';
  const topic = params.topic.trim() || `${siteName} Key Insights`;
  const tone = params.tone || 'Professional & Authoritative';
  const length = params.length || 'medium';
  const targetAudience = params.targetAudience || 'Discerning clients and decision-makers';

  let title = `${topic} — ${siteName}`;
  let body = '';
  let modeUsed: 'ai' | 'deterministic' = 'deterministic';

  if (aiClient && apiKey) {
    try {
      const response = await aiClient.models.generateContent({
        model: 'gemini-3.8-flash',
        contents: `You are the NEXORA SiteForge™ AI Content Studio writer.
Create a ${length}-length "${params.type.replace('_', ' ')}" for "${siteName}" (${industry}).
Topic: "${topic}"
Writing Tone: "${tone}"
Target Audience: "${targetAudience}"

Return JSON:
{
  "title": "Compelling title or subject line",
  "body": "Well-structured markdown/plain text content ready for customer review and editing"
}`,
        config: {
          responseMimeType: 'application/json',
          temperature: 0.7
        }
      });
      const text = response.text?.trim();
      if (text) {
        const parsed = JSON.parse(text);
        if (parsed.title && parsed.body) {
          title = parsed.title;
          body = parsed.body;
          modeUsed = 'ai';
        }
      }
    } catch (err) {
      console.warn('Content Studio AI generation fallback:', err);
    }
  }

  if (!body) {
    switch (params.type) {
      case 'blog_article':
        title = `${topic}: A Strategic Guide by ${siteName}`;
        body = `# ${title}\n\n**Audience:** ${targetAudience} | **Tone:** ${tone}\n\n## Executive Summary\nIn today's evolving ${industry} landscape, organizations and individuals alike are re-evaluating how they approach ${topic.toLowerCase()}. At ${siteName}, our research and client engagements reveal that clarity, craftsmanship, and deliberate execution consistently outperform generic approaches.\n\n## Three Core Pillars to Consider\n1. **Foundational Quality:** Prioritize long-term structural integrity over short-term shortcuts.\n2. **Measured Personalization:** Tailor every touchpoint to the specific expectations of ${targetAudience.toLowerCase()}.\n3. **Transparent Benchmarks:** Track outcomes clearly and iterate with discipline.\n\n## Conclusion & Next Steps\nWhether you are initiating your first project or scaling an established practice, ${siteName} is ready to help you navigate ${topic.toLowerCase()} with confidence.`;
        break;
      case 'product_description':
        title = `${siteName} Signature Offering: ${topic}`;
        body = `### ${topic}\n**Designed for:** ${targetAudience}\n\nCrafted with uncompromising attention to detail, **${topic}** by ${siteName} sets a new benchmark in ${industry}.\n\n**Key Highlights:**\n- Engineered for reliability, elegance, and daily performance\n- Backed by ${siteName}'s dedicated client concierge\n- Tailored configurations available upon request\n\n*Inquire today for specifications and availability.*`;
        break;
      case 'landing_copy':
        title = `Landing Page Hero & Value Copy: ${topic}`;
        body = `[KICKER] ${industry.toUpperCase()} EXCELLENCE\n\n# Elevate Your Experience with ${topic}\n\n**Subtitle:** Purpose-built by ${siteName} for ${targetAudience.toLowerCase()} seeking measurable impact without complexity.\n\n**Primary CTA:** Schedule Your Private Consultation\n**Secondary CTA:** Explore Case Studies\n\n---\n### Why Choose ${siteName}?\n- **Bespoke Strategy:** Custom-fit roadmaps aligned with your goals.\n- **Rapid Turnaround:** Delivered on schedule with zero friction.`;
        break;
      case 'faq_set':
        title = `Frequently Asked Questions: ${topic}`;
        body = `**Q1: How does ${siteName} approach ${topic}?**\nA: We begin every engagement with a structured discovery session tailored to ${targetAudience.toLowerCase()}, ensuring every deliverable aligns with your exact requirements.\n\n**Q2: What is the typical timeline for getting started?**\nA: Most clients onboard within 48 hours of confirming their project scope with our team.\n\n**Q3: How can I request a custom proposal?**\nA: Submit an inquiry through our Smart Contact Form and a specialist will respond within one business day.`;
        break;
      case 'email_campaign':
        title = `Subject: Introducing ${topic} from ${siteName}`;
        body = `Subject: Introducing ${topic} — Tailored for ${targetAudience}\nPreview Text: Discover how ${siteName} is redefining ${industry.toLowerCase()}.\n\nHello [First Name],\n\nWe are pleased to share our latest initiative at ${siteName}: **${topic}**.\n\nDesigned specifically for ${targetAudience.toLowerCase()}, this release brings together our signature ${tone.toLowerCase()} standard with practical, high-impact results.\n\n[Explore ${topic} Now →]\n\nWarm regards,\nThe ${siteName} Team`;
        break;
      case 'social_caption':
        title = `Social Media Post: ${topic}`;
        body = `Setting a higher standard in ${industry}. ✨\n\nAt ${siteName}, we believe ${topic.toLowerCase()} should be effortless, transparent, and built to endure for ${targetAudience.toLowerCase()}.\n\nExplore our latest work via the link in bio.\n\n#${siteName.replace(/\W+/g, '')} #${industry.replace(/\W+/g, '')} #Excellence #Innovation`;
        break;
      case 'announcement':
      default:
        title = `Official Announcement: ${topic}`;
        body = `**FOR IMMEDIATE RELEASE — ${siteName.toUpperCase()}**\n\n${siteName} is proud to announce **${topic}**, expanding our commitment to serving ${targetAudience.toLowerCase()} across the ${industry} sector.\n\nVisit our website or contact our team directly to learn how this update benefits our clients and partners.`;
        break;
    }
  }

  const now = new Date().toISOString();
  return {
    id: `cnt-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    userId: params.userId,
    projectId: params.projectId,
    type: params.type,
    title,
    topic,
    tone,
    length,
    targetAudience,
    body,
    approvalStatus: 'draft',
    modeUsed,
    createdAt: now,
    updatedAt: now
  };
}

/**
 * 6. WEBSITE HEALTH MONITOR
 * Scans a project for broken internal links, missing images, empty buttons,
 * missing page titles, missing alt text, mobile layout issues, form integration status,
 * and basic performance metrics.
 */
export function scanWebsiteHealth(
  project: Project,
  smartForm?: SmartFormConfig
): WebsiteHealthReport {
  const issues: HealthIssue[] = [];
  const pages = project.pages || [];
  let totalChecks = 8;

  // 1. Check Project & Page Titles
  if (!project.settings?.seo?.title || project.settings.seo.title.trim().length < 5) {
    issues.push({
      id: 'hlth-seo-title',
      category: 'missing_title',
      severity: 'high',
      location: 'Project Settings → SEO Title',
      description: 'Website global SEO title is missing or shorter than 5 characters.',
      suggestedFix: `Set the SEO title to "${project.name} | ${project.industry}"`,
      autoFixable: true
    });
  }

  pages.forEach(page => {
    if (!page.title || !page.title.trim()) {
      issues.push({
        id: `hlth-page-title-${page.id}`,
        category: 'missing_title',
        severity: 'high',
        location: `Page (${page.path})`,
        description: 'Page is missing a display title.',
        suggestedFix: 'Assign a clear title such as "Home" or "Services".',
        autoFixable: true
      });
    }

    const validAnchors = new Set<string>([
      '#contact',
      '#services',
      '#about',
      '#features',
      '#showcase',
      '#pricing',
      '#testimonials',
      '#faq',
      '#top',
      '/'
    ]);
    page.sections.forEach(s => {
      validAnchors.add(`#${s.type}`);
      validAnchors.add(`#${s.id}`);
    });
    pages.forEach(p => {
      validAnchors.add(p.path);
      validAnchors.add(`#${p.slug}`);
    });

    // Check sections on page
    page.sections.forEach(sec => {
      const c = sec.content || {};

      // 2. Broken internal links check
      if (sec.type === 'navigation' && Array.isArray(c.links)) {
        c.links.forEach((lnk: any, idx: number) => {
          const href = (lnk.href || '').trim();
          if (!href || href === '#') {
            issues.push({
              id: `hlth-link-${sec.id}-${idx}`,
              category: 'broken_link',
              severity: 'medium',
              location: `${page.title} → ${sec.name} (Link "${lnk.label || idx + 1}")`,
              description: `Navigation link "${lnk.label || 'Untitled'}" points to an empty "#" anchor.`,
              suggestedFix: 'Point the link to a valid section anchor (e.g., #features, #contact) or page path.',
              autoFixable: true,
              sectionId: sec.id
            });
          }
        });
      }

      // 3. Missing images check
      if (sec.type === 'hero' && sec.variant === 'split' && !c.imageUrl) {
        issues.push({
          id: `hlth-img-${sec.id}`,
          category: 'missing_image',
          severity: 'medium',
          location: `${page.title} → ${sec.name}`,
          description: 'Split Hero section has no hero visual assigned.',
          suggestedFix: 'Open Media Studio or run Auto-Fix to assign a curated industry visual.',
          autoFixable: true,
          sectionId: sec.id
        });
      }

      // 4. Missing alt text check
      if (c.imageUrl && (!c.imageAlt || String(c.imageAlt).trim().length < 4)) {
        issues.push({
          id: `hlth-alt-${sec.id}`,
          category: 'missing_alt',
          severity: 'medium',
          location: `${page.title} → ${sec.name}`,
          description: 'Image is missing descriptive alt text for screen readers and SEO.',
          suggestedFix: `Add alt text describing "${project.name} ${sec.name}".`,
          autoFixable: true,
          sectionId: sec.id
        });
      }

      // 5. Empty buttons check
      if (sec.type === 'hero' && (!c.primaryCta || !String(c.primaryCta).trim())) {
        issues.push({
          id: `hlth-btn-${sec.id}`,
          category: 'empty_button',
          severity: 'high',
          location: `${page.title} → ${sec.name}`,
          description: 'Primary Call-to-Action button has empty label text.',
          suggestedFix: 'Set a clear action label such as "Get Started" or "Book Consultation".',
          autoFixable: true,
          sectionId: sec.id
        });
      }
      if (sec.type === 'cta' && (!c.buttonText || !String(c.buttonText).trim())) {
        issues.push({
          id: `hlth-btn-${sec.id}`,
          category: 'empty_button',
          severity: 'high',
          location: `${page.title} → ${sec.name}`,
          description: 'CTA Banner button has empty label text.',
          suggestedFix: 'Set button text to "Schedule a Consultation".',
          autoFixable: true,
          sectionId: sec.id
        });
      }

      // 6. Mobile layout check
      const titleText = String(c.title || c.heading || '');
      if (titleText.length > 90) {
        issues.push({
          id: `hlth-mob-${sec.id}`,
          category: 'mobile_layout',
          severity: 'low',
          location: `${page.title} → ${sec.name}`,
          description: `Headline is ${titleText.length} characters long, which may cause excessive vertical wrapping on 375px mobile viewports.`,
          suggestedFix: 'Shorten headline to under 75 characters for crisp mobile readability.',
          autoFixable: true,
          sectionId: sec.id
        });
      }
    });

    // 7. Performance check (excessive sections on a single page)
    if (page.sections.length > 10) {
      issues.push({
        id: `hlth-perf-${page.id}`,
        category: 'performance',
        severity: 'low',
        location: `Page "${page.title}"`,
        description: `Page contains ${page.sections.length} stacked sections, increasing DOM payload and scroll depth.`,
        suggestedFix: 'Consider splitting secondary content into dedicated sub-pages.',
        autoFixable: false
      });
    }
  });

  // 8. Form integration check
  if (smartForm && (!smartForm.enabled || !smartForm.destinationEmail)) {
    issues.push({
      id: 'hlth-form-cfg',
      category: 'form_integration',
      severity: 'medium',
      location: 'Smart Contact Forms',
      description: 'Smart Contact Form is disabled or missing a valid destination routing email.',
      suggestedFix: 'Enable Smart Contact Form and verify destination email in the Forms tab.',
      autoFixable: true
    });
  }

  const failedCategories = new Set(issues.map(i => i.category)).size;
  const passedChecks = Math.max(0, totalChecks - failedCategories);
  const penalty = issues.reduce(
    (sum, iss) => sum + (iss.severity === 'high' ? 14 : iss.severity === 'medium' ? 8 : 4),
    0
  );
  const overallScore = Math.max(35, Math.min(100, 100 - penalty));

  return {
    projectId: project.id,
    scannedAt: new Date().toISOString(),
    overallScore,
    totalChecks,
    passedChecks,
    issues,
    disclaimer:
      'Diagnostic Scope Notice: Website Health Monitor inspects internal links, image assets, alt attributes, button labels, mobile layout heuristics, and form bindings. It does not claim to perform penetration testing, full cybersecurity audits, or guarantee immunity against external network threats.'
  };
}

/**
 * Auto-fixes structural health issues on a project (missing alt text, empty CTA labels,
 * missing SEO title, overly long mobile headlines, empty nav links).
 */
export function autoFixProjectHealthIssues(project: Project): {
  updatedProject: Project;
  fixedCount: number;
} {
  const clone: Project = JSON.parse(JSON.stringify(project));
  let fixedCount = 0;

  if (!clone.settings.seo.title || clone.settings.seo.title.trim().length < 5) {
    clone.settings.seo.title = `${clone.name} | ${clone.industry} Official Website`;
    fixedCount++;
  }
  if (!clone.settings.seo.description || clone.settings.seo.description.trim().length < 30) {
    clone.settings.seo.description = `${clone.name} provides premier ${clone.industry} solutions. ${clone.description}`.slice(0, 155);
    fixedCount++;
  }

  clone.pages.forEach(page => {
    if (!page.title || !page.title.trim()) {
      page.title = 'Home';
      fixedCount++;
    }
    page.sections.forEach(sec => {
      const c = sec.content || {};
      if (sec.type === 'navigation' && Array.isArray(c.links)) {
        c.links.forEach((lnk: any) => {
          if (!lnk.href || lnk.href === '#') {
            lnk.href = '#contact';
            fixedCount++;
          }
        });
      }
      if (c.imageUrl && (!c.imageAlt || String(c.imageAlt).trim().length < 4)) {
        c.imageAlt = `${clone.name} — ${sec.name} (${clone.industry})`;
        fixedCount++;
      }
      if (sec.type === 'hero' && (!c.primaryCta || !String(c.primaryCta).trim())) {
        c.primaryCta = 'Get Started';
        fixedCount++;
      }
      if (sec.type === 'cta' && (!c.buttonText || !String(c.buttonText).trim())) {
        c.buttonText = 'Schedule a Consultation';
        fixedCount++;
      }
      if (c.title && String(c.title).length > 90) {
        c.title = String(c.title).slice(0, 75).trim() + '.';
        fixedCount++;
      }
    });
  });

  clone.updatedAt = new Date().toISOString();
  return { updatedProject: clone, fixedCount };
}
