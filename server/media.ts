/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import fs from 'fs';
import path from 'path';
import { GoogleGenAI } from '@google/genai';
import type { MediaItem, MediaAspectRatio, ImageStylePreset, MediaSource, GenerateImageRequest } from '../src/types/schema.ts';
import { db } from './db.ts';

let MEDIA_DIR = path.resolve(process.cwd(), 'server', 'data', 'media');

// Ensure media directory exists (gracefully fall back to /tmp on read-only container filesystems)
try {
  if (!fs.existsSync(MEDIA_DIR)) {
    fs.mkdirSync(MEDIA_DIR, { recursive: true });
  }
} catch {
  try {
    MEDIA_DIR = path.join('/tmp', 'nexora-media');
    if (!fs.existsSync(MEDIA_DIR)) {
      fs.mkdirSync(MEDIA_DIR, { recursive: true });
    }
  } catch {
    // Non-fatal in serverless/container environments
  }
}

// Initialize server-side Gemini AI Client with User-Agent header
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
    console.warn('Failed to initialize GoogleGenAI for media studio:', err);
  }
}

/**
 * Curated catalog of high-resolution sample assets for Demonstration Mode,
 * categorized by industry, aspect ratio, and style.
 * These are clearly labeled as sample demonstration assets.
 */
export const SAMPLE_MEDIA_CATALOG: Array<{
  id: string;
  title: string;
  prompt: string;
  industry: string;
  style: ImageStylePreset;
  aspectRatio: MediaAspectRatio;
  url: string;
  altText: string;
}> = [
  // Fashion Boutique
  {
    id: 'sample-fashion-hero',
    title: 'Haute Couture Editorial Lookbook',
    prompt: 'Editorial luxury fashion photoshoot, model in tailored cashmere drape, minimalist studio, sculptural lighting',
    industry: 'Fashion Boutique',
    style: 'photorealistic',
    aspectRatio: '16:9',
    url: 'https://images.unsplash.com/photo-1490481651871-ab68de25d43d?auto=format&fit=crop&w=1400&q=80',
    altText: 'Bespoke high-fashion autumn coat collection in dramatic studio lighting'
  },
  {
    id: 'sample-fashion-portrait',
    title: 'Silk & Tailoring Portrait',
    prompt: 'Close up portrait of model wearing architectural silk garment, champagne gold tones, soft shadow',
    industry: 'Fashion Boutique',
    style: 'cinematic',
    aspectRatio: '9:16',
    url: 'https://images.unsplash.com/photo-1515886657613-9f3515b0c78f?auto=format&fit=crop&w=1000&q=80',
    altText: 'High fashion portrait showcasing delicate silk textures'
  },
  {
    id: 'sample-fashion-sq',
    title: 'Leathercraft Handbag Showcase',
    prompt: 'Handcrafted luxury Italian leather handbag placed on travertine marble pedestal',
    industry: 'Fashion Boutique',
    style: 'minimalist',
    aspectRatio: '1:1',
    url: 'https://images.unsplash.com/photo-1584917865442-de89df76afd3?auto=format&fit=crop&w=800&q=80',
    altText: 'Artisanal leather handbag on textured stone pedestal'
  },

  // Technology & Innovation
  {
    id: 'sample-tech-hero',
    title: 'Quantum Neural Interface',
    prompt: 'Futuristic holographic server matrix, obsidian glass panels, deep violet and cyan light rays, volumetric fog',
    industry: 'Technology Company',
    style: '3d-render',
    aspectRatio: '16:9',
    url: 'https://images.unsplash.com/photo-1518770660439-4636190af475?auto=format&fit=crop&w=1400&q=80',
    altText: 'Futuristic glowing circuit architecture and optical computing nodes'
  },
  {
    id: 'sample-tech-sq',
    title: 'Precision Microprocessor Node',
    prompt: 'Macro view of silicon photonic microchip with gold traces, dark obsidian surface',
    industry: 'Technology Company',
    style: 'photorealistic',
    aspectRatio: '1:1',
    url: 'https://images.unsplash.com/photo-1550751827-4bd374c3f58b?auto=format&fit=crop&w=800&q=80',
    altText: 'Silicon semiconductor processor illuminated in violet ambient light'
  },
  {
    id: 'sample-tech-portrait',
    title: 'Cyber Security Operations Center',
    prompt: 'Clean modern control interface displaying encrypted network telemetry in deep blue glass',
    industry: 'Technology Company',
    style: 'cinematic',
    aspectRatio: '9:16',
    url: 'https://images.unsplash.com/photo-1526374965328-7f61d4dc18c5?auto=format&fit=crop&w=1000&q=80',
    altText: 'Data streams and encrypted telemetry visualization'
  },

  // Restaurant & Dining
  {
    id: 'sample-restaurant-hero',
    title: 'Michelin Gastronomy Plating',
    prompt: 'Michelin star fine dining dish with microgreens and edible gold leaf, dark slate plate, moody candlelight',
    industry: 'Restaurant & Dining',
    style: 'photorealistic',
    aspectRatio: '16:9',
    url: 'https://images.unsplash.com/photo-1504674900247-0877df9cc836?auto=format&fit=crop&w=1400&q=80',
    altText: 'Artisanal gourmet culinary plating with delicate herbs and ember sauce'
  },
  {
    id: 'sample-restaurant-sq',
    title: 'Craft Espresso & Pastry',
    prompt: 'Velvety espresso with rosetta latte art alongside flaky laminated pastry on warm ceramic table',
    industry: 'Restaurant & Dining',
    style: 'minimalist',
    aspectRatio: '1:1',
    url: 'https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=800&q=80',
    altText: 'Pour-over coffee and fresh pastry on rustic ceramic plate'
  },

  // Beauty & Wellness
  {
    id: 'sample-beauty-hero',
    title: 'Organic Botanical Skincare Serum',
    prompt: 'Luxury frosted glass serum droplet bottle surrounded by dewy botanical ferns and pure water ripples',
    industry: 'Beauty Brand',
    style: 'photorealistic',
    aspectRatio: '16:9',
    url: 'https://images.unsplash.com/photo-1556228720-195a672e8a03?auto=format&fit=crop&w=1400&q=80',
    altText: 'Amber botanical elixir dropper bottle reflecting clean morning light'
  },
  {
    id: 'sample-beauty-sq',
    title: 'Rose Quartz Facial Elixir',
    prompt: 'Minimalist cosmetic container sitting on carved pink quartz stone with water caustics',
    industry: 'Beauty Brand',
    style: 'minimalist',
    aspectRatio: '1:1',
    url: 'https://images.unsplash.com/photo-1522337360788-8b13dee7a37e?auto=format&fit=crop&w=800&q=80',
    altText: 'Luxury facial cleansing balm and rose quartz roller'
  },

  // Real Estate & Architecture
  {
    id: 'sample-realestate-hero',
    title: 'Nordic Glass Villa Overlook',
    prompt: 'Architectural modern cantilevered villa overlooking misty pine forest at dusk, warm interior glow',
    industry: 'Real Estate',
    style: 'cinematic',
    aspectRatio: '16:9',
    url: 'https://images.unsplash.com/photo-1600585154340-be6161a56a0c?auto=format&fit=crop&w=1400&q=80',
    altText: 'Modern architectural luxury villa with floor-to-ceiling glass panoramic views'
  },
  {
    id: 'sample-realestate-sq',
    title: 'Minimalist Interior Living Space',
    prompt: 'Sunlit living room with bouclé sofa, Japanese oak slatted wall, and fiddle leaf fig tree',
    industry: 'Real Estate',
    style: 'minimalist',
    aspectRatio: '1:1',
    url: 'https://images.unsplash.com/photo-1618221195710-dd6b41faaea6?auto=format&fit=crop&w=800&q=80',
    altText: 'Sunlit contemporary interior with sculpted furniture and natural materials'
  },

  // Personal Portfolio & Creative
  {
    id: 'sample-portfolio-hero',
    title: 'Creative Design Studio Desk',
    prompt: 'Minimalist industrial designer desk with matte black drawing tablet, brass stationery, and warm desk lamp',
    industry: 'Personal Portfolio',
    style: 'cinematic',
    aspectRatio: '16:9',
    url: 'https://images.unsplash.com/photo-1507238691740-187a5b1d37b8?auto=format&fit=crop&w=1400&q=80',
    altText: 'Design workstation with sketching monitor and architectural layout plans'
  },
  {
    id: 'sample-portfolio-sq',
    title: 'Creative Director Portrait',
    prompt: 'Professional portrait of architect in charcoal linen shirt against neutral concrete backdrop',
    industry: 'Personal Portfolio',
    style: 'photorealistic',
    aspectRatio: '1:1',
    url: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=800&q=80',
    altText: 'Thoughtful portrait of studio director in natural daylight'
  },

  // Travel Agency & Hospitality
  {
    id: 'sample-travel-hero',
    title: 'Amalfi Coast Twilight Lagoon',
    prompt: 'Clifftop Italian villa overlooking sapphire Mediterranean sea at sunset, terracotta rooftops and cypress trees',
    industry: 'Travel Agency',
    style: 'cinematic',
    aspectRatio: '16:9',
    url: 'https://images.unsplash.com/photo-1533105079780-92b9be482077?auto=format&fit=crop&w=1400&q=80',
    altText: 'Panoramic coastal view of sun-drenched Mediterranean cliffs and tranquil sea'
  },
  {
    id: 'sample-travel-sq',
    title: 'Alpine Chalet Sanctuary',
    prompt: 'Snow-capped Swiss mountain view seen from steaming cedar hot tub on wooden balcony',
    industry: 'Travel Agency',
    style: 'photorealistic',
    aspectRatio: '1:1',
    url: 'https://images.unsplash.com/photo-1502784444187-359ac186c5bb?auto=format&fit=crop&w=800&q=80',
    altText: 'Snow-covered mountain peaks bathed in golden alpine dawn'
  },

  // Online Education & Learning
  {
    id: 'sample-education-hero',
    title: 'Modern Collaborative Academy',
    prompt: 'Sunlit university library with tiered amphitheater seating, students collaborating with holographic displays',
    industry: 'Online Education',
    style: 'illustration',
    aspectRatio: '16:9',
    url: 'https://images.unsplash.com/photo-1524178232363-1fb2b075b655?auto=format&fit=crop&w=1400&q=80',
    altText: 'Students interacting in modern bright learning lecture hall'
  },

  // Digital Product & SaaS
  {
    id: 'sample-saas-hero',
    title: 'Spatial UI Dashboard Render',
    prompt: 'Floating 3D translucent glass UI cards showing real-time metrics, glowing lavender borders, dark background',
    industry: 'Digital Product',
    style: '3d-render',
    aspectRatio: '16:9',
    url: 'https://images.unsplash.com/photo-1551288049-bebda4e38f71?auto=format&fit=crop&w=1400&q=80',
    altText: 'Futuristic data visualization and analytics dashboard with glowing metrics'
  },

  // Nonprofit & Community
  {
    id: 'sample-nonprofit-hero',
    title: 'Rainforest Conservation Canopy',
    prompt: 'Aerial sunrise view of lush emerald rainforest canopy shrouded in morning mist, golden sunbeams',
    industry: 'Nonprofit Organization',
    style: 'cinematic',
    aspectRatio: '16:9',
    url: 'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=1400&q=80',
    altText: 'Lush green forest canopy bathed in radiant sunrise rays'
  }
];

/**
 * Finds the closest matching sample image from the curated catalog.
 */
export function findMatchingSample(
  industry: string = 'General',
  aspectRatio: MediaAspectRatio = '16:9',
  style?: string
): typeof SAMPLE_MEDIA_CATALOG[0] {
  const normInd = industry.toLowerCase();
  
  // Try matching both industry and aspect ratio
  const indMatch = SAMPLE_MEDIA_CATALOG.find(
    s => s.industry.toLowerCase().includes(normInd) && s.aspectRatio === aspectRatio
  );
  if (indMatch) return indMatch;

  // Try matching industry only
  const fallbackInd = SAMPLE_MEDIA_CATALOG.find(
    s => s.industry.toLowerCase().includes(normInd)
  );
  if (fallbackInd) return fallbackInd;

  // Try matching aspect ratio
  const aspectMatch = SAMPLE_MEDIA_CATALOG.find(
    s => s.aspectRatio === aspectRatio
  );
  if (aspectMatch) return aspectMatch;

  return SAMPLE_MEDIA_CATALOG[0];
}

/**
 * Generates an image using Google GenAI (gemini-3.1-flash-lite-image)
 * with robust error handling and seamless fallback to curated demonstration samples.
 */
export async function generateImageAI(
  req: GenerateImageRequest,
  userId: string = 'usr-default-01'
): Promise<MediaItem> {
  const { prompt, style = 'photorealistic', aspectRatio = '16:9', projectId, sectionType, industry, mode } = req;
  const now = new Date().toISOString();
  const mediaId = `img-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;

  // Enriched prompt incorporating style and composition
  const stylePromptMap: Record<ImageStylePreset, string> = {
    photorealistic: 'Ultra-photorealistic commercial photography, 8k resolution, cinematic lighting, sharp depth of field, pristine composition, natural textures',
    cinematic: 'Cinematic wide film still, 35mm Panavision lens, moody atmospheric lighting, film grain, evocative color grading, high drama',
    illustration: 'Sophisticated modern editorial vector illustration, elegant line work, balanced color harmony, artistic flair, clean geometry',
    '3d-render': 'Architectural 3D render, octane render style, glass caustics, soft shadows, volumetric raytracing, luxury aesthetic',
    minimalist: 'Minimalist clean aesthetic, generous negative space, soft ambient studio daylight, elegant muted tones, uncluttered composition'
  };

  const styleContext = stylePromptMap[style] || stylePromptMap.photorealistic;
  const fullPrompt = `${prompt.trim()}. Style: ${styleContext}. High fidelity, professional SaaS website asset.`;

  // Check if we should execute real AI generation or demo mode
  const canUseAI = !!aiClient && apiKey && mode !== 'demo';

  if (canUseAI) {
    try {
      console.log(`[MediaStudio] Calling gemini-3.1-flash-lite-image for prompt: "${prompt.slice(0, 40)}..." (${aspectRatio})`);
      
      const response = await aiClient!.models.generateContent({
        model: 'gemini-3.1-flash-lite-image',
        contents: {
          parts: [{ text: fullPrompt }]
        },
        config: {
          imageConfig: {
            aspectRatio: aspectRatio as any
          }
        }
      });

      // Scan response parts for generated image data
      let base64Data: string | null = null;
      let mimeType = 'image/png';

      for (const part of response.candidates?.[0]?.content?.parts ?? []) {
        if (part.inlineData?.data) {
          base64Data = part.inlineData.data;
          mimeType = part.inlineData.mimeType || 'image/png';
          break;
        }
      }

      if (base64Data) {
        const ext = mimeType.includes('jpeg') || mimeType.includes('jpg') ? 'jpg' : mimeType.includes('webp') ? 'webp' : 'png';
        const filename = `${mediaId}.${ext}`;
        const filePath = path.join(MEDIA_DIR, filename);

        // Write binary buffer to persistent local storage
        const buffer = Buffer.from(base64Data, 'base64');
        fs.writeFileSync(filePath, buffer);

        const mediaItem: MediaItem = {
          id: mediaId,
          userId,
          projectId,
          url: `/api/media/file/${filename}`,
          filename,
          mimeType,
          size: buffer.length,
          prompt,
          style,
          aspectRatio,
          source: 'ai-generated',
          altText: `${prompt} (${style})`,
          createdAt: now,
          sectionType
        };

        db.createMedia(mediaItem);
        return mediaItem;
      }
    } catch (err: any) {
      console.warn('[MediaStudio] Gemini image generation encountered an issue, falling back to curated sample mode:', err?.message || err);
    }
  }

  // Demonstration Mode fallback:
  // Return a context-matched sample asset clearly marked with source: 'sample'
  const sample = findMatchingSample(industry || prompt, aspectRatio, style);
  const mediaItem: MediaItem = {
    id: mediaId,
    userId,
    projectId,
    url: sample.url,
    filename: `${mediaId}.jpg`,
    mimeType: 'image/jpeg',
    size: 245000,
    prompt: prompt || sample.prompt,
    style: (sample.style as ImageStylePreset) || style,
    aspectRatio: sample.aspectRatio,
    source: 'sample',
    altText: `[Sample Asset] ${sample.altText}`,
    createdAt: now,
    sectionType
  };

  db.createMedia(mediaItem);
  return mediaItem;
}

/**
 * Validates and saves an uploaded user image.
 */
export async function saveUploadedMedia(
  userId: string,
  projectId: string | undefined,
  base64Data: string,
  filename: string,
  mimeType: string,
  altText: string = ''
): Promise<MediaItem> {
  // 1. Validate MIME type
  const allowedTypes = ['image/png', 'image/jpeg', 'image/webp', 'image/svg+xml', 'image/gif'];
  if (!allowedTypes.includes(mimeType.toLowerCase())) {
    throw new Error(`Unsupported file type: ${mimeType}. Please upload PNG, JPG, WEBP, or SVG.`);
  }

  // 2. Decode & validate size (Max 10MB)
  const cleanBase64 = base64Data.replace(/^data:image\/[a-z+]+;base64,/, '');
  const buffer = Buffer.from(cleanBase64, 'base64');
  const MAX_SIZE = 10 * 1024 * 1024; // 10MB
  if (buffer.length > MAX_SIZE) {
    throw new Error('Image exceeds maximum permitted file size of 10MB.');
  }

  const mediaId = `upload-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
  const ext = mimeType.includes('png')
    ? 'png'
    : mimeType.includes('webp')
    ? 'webp'
    : mimeType.includes('svg')
    ? 'svg'
    : 'jpg';
  const diskFilename = `${mediaId}.${ext}`;
  const filePath = path.join(MEDIA_DIR, diskFilename);

  fs.writeFileSync(filePath, buffer);

  const mediaItem: MediaItem = {
    id: mediaId,
    userId,
    projectId,
    url: `/api/media/file/${diskFilename}`,
    filename: diskFilename,
    mimeType,
    size: buffer.length,
    aspectRatio: '16:9',
    source: 'uploaded',
    altText: altText || filename || 'User uploaded image',
    createdAt: new Date().toISOString()
  };

  db.createMedia(mediaItem);
  return mediaItem;
}

/**
 * Generates an automatic tailored image for a website section based on project metadata.
 */
export async function generateContextualSectionImage(
  sectionType: string,
  industry: string,
  siteName: string,
  style: ImageStylePreset = 'photorealistic',
  mode: 'ai' | 'demo' = 'demo'
): Promise<{ url: string; altText: string; aspectRatio: MediaAspectRatio }> {
  let prompt = '';
  let aspectRatio: MediaAspectRatio = '16:9';

  switch (sectionType) {
    case 'hero':
      prompt = `High-end hero banner visual for ${siteName}, a distinguished ${industry} brand. Sleek, inspiring presentation`;
      aspectRatio = '16:9';
      break;
    case 'showcase':
      prompt = `Showcase featured product or craftsmanship for ${industry}, elegant presentation, warm lighting`;
      aspectRatio = '1:1';
      break;
    case 'testimonials':
    case 'team':
      prompt = `Professional warm executive portrait for a ${industry} leader, confident expression, natural lighting`;
      aspectRatio = '1:1';
      break;
    default:
      prompt = `Modern brand architectural imagery for ${industry}`;
      aspectRatio = '16:9';
      break;
  }

  try {
    const item = await generateImageAI(
      {
        prompt,
        style,
        aspectRatio,
        sectionType,
        industry,
        mode
      },
      'system'
    );
    return {
      url: item.url,
      altText: item.altText,
      aspectRatio: item.aspectRatio
    };
  } catch (err) {
    const sample = findMatchingSample(industry, aspectRatio, style);
    return {
      url: sample.url,
      altText: `[Sample Asset] ${sample.altText}`,
      aspectRatio: sample.aspectRatio
    };
  }
}
