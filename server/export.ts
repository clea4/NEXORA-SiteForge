/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'fs';
import path from 'path';
import type { Project, Page, Section } from '../src/types/schema.ts';

const MEDIA_DIR = path.resolve(process.cwd(), 'server', 'data', 'media');

/**
 * Escapes unsafe HTML characters to prevent XSS.
 */
function escapeHtml(str: string): string {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

/**
 * Renders a single section into semantic, responsive HTML with Tailwind classes,
 * properly supporting high-fidelity images with responsive aspect ratios.
 */
function renderSectionHtml(section: Section, project: Project, urlRewriter?: (url: string) => string): string {
  const c = section.content || {};
  const bg = section.styles?.background || project.settings.theme.colors.background;
  const textCol = section.styles?.textColor || project.settings.theme.colors.text;
  const accent = section.styles?.accentColor || project.settings.theme.colors.accent;
  const muted = project.settings.theme.colors.muted;

  const rewrite = (url?: string) => (url ? (urlRewriter ? urlRewriter(url) : url) : '');

  switch (section.type) {
    case 'navigation':
      return `
    <header class="sticky top-0 z-50 backdrop-blur-md border-b border-white/10" style="background-color: ${bg}ee; color: ${textCol};">
      <div class="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
        <a href="/" class="text-lg font-bold tracking-tight whitespace-nowrap flex items-center gap-2" style="color: ${textCol};">
          <span style="color: ${accent}">✦</span>
          ${escapeHtml(c.brandName || project.name)}
        </a>
        <nav class="hidden md:flex items-center gap-6 text-sm">
          ${(c.links || []).map((l: any) => `
            <a href="${escapeHtml(l.href)}" class="hover:opacity-100 opacity-70 transition-opacity whitespace-nowrap" style="color: ${muted};">${escapeHtml(l.label)}</a>
          `).join('')}
        </nav>
        <div>
          <a href="${escapeHtml(c.ctaHref || '#contact')}" class="px-4 py-2 text-xs font-semibold rounded-lg shadow-sm whitespace-nowrap transition-transform hover:scale-105" style="background-color: ${accent}; color: #080B16;">${escapeHtml(c.ctaLabel || 'Contact')}</a>
        </div>
      </div>
    </header>`;

    case 'hero': {
      const heroImg = rewrite(c.imageUrl);
      return `
    <section class="py-20 md:py-28 px-6 border-b border-white/5" style="background-color: ${bg}; color: ${textCol};">
      <div class="max-w-6xl mx-auto ${heroImg ? 'grid grid-cols-1 lg:grid-cols-2 gap-12 items-center' : ''} ${section.styles?.alignment === 'center' && !heroImg ? 'text-center' : 'text-left'}">
        <div>
          ${c.kicker ? `<div class="text-xs font-semibold tracking-wider uppercase mb-4" style="color: ${accent};">${escapeHtml(c.kicker)}</div>` : ''}
          <h1 class="text-4xl md:text-5xl lg:text-6xl font-extrabold tracking-tight mb-6 leading-tight" style="color: ${textCol};">${escapeHtml(c.title || '')}</h1>
          <p class="text-base md:text-lg max-w-2xl ${section.styles?.alignment === 'center' && !heroImg ? 'mx-auto' : ''} mb-8 leading-relaxed opacity-90" style="color: ${muted};">${escapeHtml(c.subtitle || '')}</p>
          <div class="flex flex-wrap items-center gap-4 ${section.styles?.alignment === 'center' && !heroImg ? 'justify-center' : ''}">
            ${c.primaryCta ? `<a href="#contact" class="px-6 py-3 font-semibold rounded-lg shadow-lg transition-transform hover:scale-105" style="background-color: ${accent}; color: #080B16;">${escapeHtml(c.primaryCta)}</a>` : ''}
            ${c.secondaryCta ? `<a href="#explore" class="px-6 py-3 font-semibold rounded-lg border border-white/20 hover:bg-white/5 transition-colors" style="color: ${textCol};">${escapeHtml(c.secondaryCta)}</a>` : ''}
          </div>
          ${c.badge ? `<div class="mt-8 text-xs font-medium opacity-80" style="color: ${muted};">✦ ${escapeHtml(c.badge)}</div>` : ''}
        </div>
        ${heroImg ? `
        <div class="relative group">
          <div class="absolute -inset-1 rounded-2xl bg-gradient-to-r from-purple-500/20 to-amber-500/20 blur-xl opacity-50"></div>
          <div class="relative rounded-2xl overflow-hidden border border-white/10 shadow-2xl bg-[#0B0F23]">
            <img src="${escapeHtml(heroImg)}" alt="${escapeHtml(c.imageAlt || c.title || 'Hero Featured Visual')}" class="w-full h-auto object-cover max-h-[460px] aspect-[16/9] transition-transform duration-500 hover:scale-105" loading="lazy" />
          </div>
        </div>` : ''}
      </div>
    </section>`;
    }

    case 'features':
      return `
    <section class="py-20 px-6 border-b border-white/5" style="background-color: ${bg}; color: ${textCol};">
      <div class="max-w-6xl mx-auto">
        <div class="mb-12">
          <h2 class="text-3xl font-bold tracking-tight mb-3" style="color: ${textCol};">${escapeHtml(c.heading || '')}</h2>
          <p class="text-base max-w-xl" style="color: ${muted};">${escapeHtml(c.subheading || '')}</p>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-3 gap-8">
          ${(c.items || []).map((item: any, idx: number) => `
            <div class="p-6 rounded-xl border border-white/10 bg-white/[0.02] hover:bg-white/[0.04] transition-all flex flex-col justify-between">
              <div>
                <div class="w-8 h-8 rounded-lg flex items-center justify-center font-bold text-xs mb-4" style="background-color: ${accent}22; color: ${accent};">0${idx + 1}</div>
                <h3 class="text-lg font-semibold mb-2" style="color: ${textCol};">${escapeHtml(item.title || '')}</h3>
                <p class="text-sm leading-relaxed" style="color: ${muted};">${escapeHtml(item.desc || '')}</p>
              </div>
            </div>
          `).join('')}
        </div>
      </div>
    </section>`;

    case 'showcase':
      return `
    <section class="py-20 px-6 border-b border-white/5" style="background-color: ${bg}; color: ${textCol};">
      <div class="max-w-6xl mx-auto">
        <div class="mb-12">
          <h2 class="text-3xl font-bold tracking-tight mb-3" style="color: ${textCol};">${escapeHtml(c.heading || '')}</h2>
          <p class="text-base max-w-xl" style="color: ${muted};">${escapeHtml(c.subheading || '')}</p>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
          ${(c.items || []).map((item: any) => {
            const itemImg = rewrite(item.imageUrl);
            return `
            <div class="p-5 rounded-xl border border-white/10 bg-white/[0.03] flex flex-col justify-between overflow-hidden group hover:border-white/20 transition-all">
              ${itemImg ? `
              <div class="w-full aspect-square rounded-lg overflow-hidden mb-4 border border-white/10 bg-[#080B16]">
                <img src="${escapeHtml(itemImg)}" alt="${escapeHtml(item.imageAlt || item.title || 'Showcase Image')}" class="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105" loading="lazy" />
              </div>` : ''}
              <div>
                <span class="text-xs uppercase tracking-wider font-mono font-medium" style="color: ${accent};">${escapeHtml(item.tag || '')}</span>
                <h3 class="text-lg font-bold mt-1.5 mb-3" style="color: ${textCol};">${escapeHtml(item.title || '')}</h3>
              </div>
              <div class="pt-4 border-t border-white/10 flex items-center justify-between">
                <span class="font-bold text-sm font-mono" style="color: ${textCol};">${escapeHtml(item.price || '')}</span>
                <span class="text-xs opacity-70" style="color: ${muted};">Details →</span>
              </div>
            </div>`;
          }).join('')}
        </div>
      </div>
    </section>`;

    case 'testimonials': {
      const avatarImg = rewrite(c.avatarUrl || c.authorImage);
      return `
    <section class="py-20 px-6 border-b border-white/5" style="background-color: ${bg}; color: ${textCol};">
      <div class="max-w-4xl mx-auto text-center">
        ${avatarImg ? `
        <div class="w-16 h-16 rounded-full overflow-hidden mx-auto mb-6 border-2 border-[#D4AF37]/40 shadow-lg">
          <img src="${escapeHtml(avatarImg)}" alt="${escapeHtml(c.author || 'Client testimonial')}" class="w-full h-full object-cover" />
        </div>` : ''}
        <blockquote class="text-2xl md:text-3xl font-medium tracking-tight leading-snug mb-8" style="color: ${textCol};">
          “${escapeHtml(c.quote || '')}”
        </blockquote>
        <div class="font-semibold text-base" style="color: ${accent};">${escapeHtml(c.author || '')}</div>
        <div class="text-sm mt-1" style="color: ${muted};">${escapeHtml(c.role || '')}</div>
      </div>
    </section>`;
    }

    case 'pricing':
      return `
    <section class="py-20 px-6 border-b border-white/5" style="background-color: ${bg}; color: ${textCol};">
      <div class="max-w-5xl mx-auto">
        <div class="text-center mb-16">
          <h2 class="text-3xl font-bold tracking-tight mb-3" style="color: ${textCol};">${escapeHtml(c.heading || 'Pricing')}</h2>
          <p class="text-base" style="color: ${muted};">${escapeHtml(c.subheading || '')}</p>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-8 max-w-3xl mx-auto">
          ${(c.items || []).map((item: any) => `
            <div class="p-8 rounded-2xl border ${item.badge ? 'border-amber-400/40 bg-white/[0.04]' : 'border-white/10 bg-white/[0.02]'} relative flex flex-col justify-between">
              ${item.badge ? `<span class="absolute top-4 right-4 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-amber-400 text-slate-950">${escapeHtml(item.badge)}</span>` : ''}
              <div>
                <h3 class="text-xl font-bold" style="color: ${textCol};">${escapeHtml(item.tier || '')}</h3>
                <div class="mt-4 mb-2 flex items-baseline gap-1">
                  <span class="text-4xl font-extrabold tracking-tight font-mono" style="color: ${textCol};">${escapeHtml(item.price || '')}</span>
                  <span class="text-xs" style="color: ${muted};">/ ${escapeHtml(item.cadence || 'mo')}</span>
                </div>
                <p class="text-xs mb-6" style="color: ${muted};">${escapeHtml(item.desc || '')}</p>
                <ul class="space-y-2.5 mb-8 text-xs" style="color: ${textCol};">
                  ${(item.features || []).map((f: string) => `
                    <li class="flex items-center gap-2">
                      <span style="color: ${accent};">✓</span> ${escapeHtml(f)}
                    </li>
                  `).join('')}
                </ul>
              </div>
              <button class="w-full py-2.5 rounded-lg font-semibold text-xs transition-colors" style="background-color: ${accent}; color: #080B16;">Select Plan</button>
            </div>
          `).join('')}
        </div>
      </div>
    </section>`;

    case 'cta':
      return `
    <section class="py-20 px-6 border-b border-white/5" style="background-color: ${bg}; color: ${textCol};">
      <div class="max-w-4xl mx-auto text-center p-10 md:p-14 rounded-2xl border border-white/10" style="background: linear-gradient(135deg, ${accent}15, rgba(255,255,255,0.02));">
        <h2 class="text-3xl md:text-4xl font-extrabold tracking-tight mb-4" style="color: ${textCol};">${escapeHtml(c.title || '')}</h2>
        <p class="text-base max-w-xl mx-auto mb-8 opacity-90" style="color: ${muted};">${escapeHtml(c.subtitle || '')}</p>
        <a href="#contact" class="inline-block px-8 py-3.5 font-bold rounded-lg shadow-lg hover:scale-105 transition-transform" style="background-color: ${accent}; color: #080B16;">${escapeHtml(c.buttonText || 'Get Started')}</a>
        ${c.disclaimer ? `<div class="mt-4 text-xs opacity-70" style="color: ${muted};">${escapeHtml(c.disclaimer)}</div>` : ''}
      </div>
    </section>`;

    case 'footer':
      return `
    <footer class="py-12 px-6" style="background-color: ${bg}; color: ${muted};">
      <div class="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6 text-xs">
        <div>
          <div class="font-bold text-sm tracking-tight mb-1" style="color: ${textCol};">${escapeHtml(c.brandText || project.name)}</div>
          <div>${escapeHtml(c.tagline || '')}</div>
        </div>
        <div>${escapeHtml(c.copyright || `© 2026 ${project.name}. All rights reserved.`)}</div>
        <div class="flex items-center gap-4">
          ${(c.links || []).map((l: string) => `<a href="#" class="hover:underline">${escapeHtml(l)}</a>`).join('')}
        </div>
      </div>
    </footer>`;

    default:
      return '';
  }
}

/**
 * Builds complete standalone HTML document for a given page.
 */
export function generatePageHtml(
  page: Page,
  project: Project,
  urlRewriter?: (url: string) => string
): string {
  const renderedSections = page.sections.map(s => renderSectionHtml(s, project, urlRewriter)).join('\n');
  const seo = project.settings.seo;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(page.title)} | ${escapeHtml(seo.title || project.name)}</title>
  <meta name="description" content="${escapeHtml(page.metaDescription || seo.description || project.description)}">
  <meta property="og:title" content="${escapeHtml(seo.title || project.name)}">
  <meta property="og:description" content="${escapeHtml(seo.description || project.description)}">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&family=Outfit:wght@400;500;600;700;800&display=swap" rel="stylesheet">
  <script src="https://cdn.tailwindcss.com"></script>
  <style>
    body {
      font-family: 'Plus Jakarta Sans', system-ui, -apple-system, sans-serif;
      background-color: ${project.settings.theme.colors.background};
      color: ${project.settings.theme.colors.text};
      margin: 0;
      padding: 0;
    }
    h1, h2, h3 {
      font-family: 'Outfit', system-ui, -apple-system, sans-serif;
    }
  </style>
</head>
<body class="antialiased min-h-screen">
  ${renderedSections}
</body>
</html>`;
}

/**
 * Generates an export bundle containing all page HTML files, documentation,
 * project JSON, and packaged actual image files under ./assets/images/.
 */
export function createExportBundle(project: Project): Record<string, string> {
  const files: Record<string, string> = {};
  const mediaMap = new Map<string, string>(); // Original URL -> Relative export path

  // Helper to extract and bundle local disk images
  const registerImage = (url?: string): string => {
    if (!url) return '';
    if (mediaMap.has(url)) return mediaMap.get(url)!;

    // Check if it is a local media upload/generated file
    if (url.startsWith('/api/media/file/')) {
      const filename = url.replace('/api/media/file/', '');
      const localDiskPath = path.join(MEDIA_DIR, filename);

      if (fs.existsSync(localDiskPath)) {
        try {
          const buffer = fs.readFileSync(localDiskPath);
          const exportPath = `assets/images/${filename}`;
          files[exportPath] = buffer.toString('base64');
          const relUrl = `./assets/images/${filename}`;
          mediaMap.set(url, relUrl);
          return relUrl;
        } catch (err) {
          console.warn('Failed to bundle local media file:', err);
        }
      }
    } else if (url.startsWith('data:image/')) {
      // Data URI
      const matches = url.match(/^data:image\/([a-z+]+);base64,(.+)$/);
      if (matches) {
        const ext = matches[1] === 'jpeg' ? 'jpg' : matches[1];
        const filename = `img-${Date.now()}-${mediaMap.size + 1}.${ext}`;
        const exportPath = `assets/images/${filename}`;
        files[exportPath] = matches[2]; // base64
        const relUrl = `./assets/images/${filename}`;
        mediaMap.set(url, relUrl);
        return relUrl;
      }
    }

    // External hosted URL: retain original reliable reference
    return url;
  };

  // Pre-scan all project pages and sections to register images
  project.pages.forEach(p => {
    p.sections.forEach(s => {
      const c = s.content || {};
      if (c.imageUrl) registerImage(c.imageUrl);
      if (c.avatarUrl) registerImage(c.avatarUrl);
      if (c.authorImage) registerImage(c.authorImage);
      if (Array.isArray(c.items)) {
        c.items.forEach((item: any) => {
          if (item?.imageUrl) registerImage(item.imageUrl);
        });
      }
    });
  });

  // 1. If project has multi-file React + TypeScript + Tailwind source files, include the full runnable codebase
  if (project.files && Array.isArray(project.files) && project.files.length > 0) {
    project.files.forEach(file => {
      const cleanPath = file.path.replace(/^\/+/, '');
      files[cleanPath] = file.content;
    });
    // Also include static HTML snapshots under static-preview/ for zero-build previewing
    project.pages.forEach(page => {
      const filename = page.isHomePage ? 'static-preview/index.html' : `static-preview/${page.slug}.html`;
      files[filename] = generatePageHtml(page, project, (url) => registerImage(url));
    });
  } else {
    // Legacy section-only project: render standalone HTML pages at root
    project.pages.forEach(page => {
      const filename = page.isHomePage ? 'index.html' : `${page.slug}.html`;
      files[filename] = generatePageHtml(page, project, (url) => registerImage(url));
    });
  }

  // 2. Blueprint JSON for re-importing
  files['nexora-blueprint.json'] = JSON.stringify(project, null, 2);

  // 3. Deployment instructions (if not already provided by project.files)
  if (!files['README.md']) {
    files['README.md'] = `# ${project.name}
Generated with **NEXORA SiteForge™** (Nexora Technology Ecosystem).
Platform ownership: **Nexus Legacy Holdings LLC**.

## Assets & Images
All project image assets are self-contained inside the \`assets/images/\` folder.
Exported HTML references these images using local relative links (\`./assets/images/...\`).

## Quick Deployment Instructions

### Option 1: Vercel (Recommended)
1. Install Vercel CLI: \`npm i -g vercel\`
2. In this folder, run: \`vercel\`
3. Follow the terminal prompts. Your site will be live on a global CDN with SSL in 30 seconds.

### Option 2: Netlify
1. Go to [https://app.netlify.com/drop](https://app.netlify.com/drop)
2. Drag and drop this entire unzipped folder directly onto the browser window.
3. Your website is immediately published with custom domain support.

### Option 3: GitHub Pages
1. Create a repository on GitHub.
2. Push these files to the \`main\` branch.
3. In repository settings under **Pages**, select \`Deploy from branch: main\` and click Save.

### Option 4: Custom Hosting / Apache / Nginx
Upload all files in this directory to your \`public_html\` or \`/var/www/html\` root.

---
Built with pride using **NEXORA SiteForge™**.
`;
  }

  return files;
}
