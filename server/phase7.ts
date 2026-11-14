/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GoogleGenAI } from '@google/genai';
import {
  PALETTE_MAP,
  type Project,
  type Page,
  type ThemeColors,
  type StoreProduct,
  type ProductCollection,
  type StoreOrder,
  type BusinessAssistantTaskType,
  type BusinessAssistantProposal,
  type BusinessAssistantAction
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
    console.warn('Phase 7 GoogleGenAI initialization warning:', err);
  }
}

/**
 * 1. AI E-COMMERCE WEBSITE BUILDER
 * Generates a complete 7-page online store layout (Homepage, Product Catalog,
 * Product Detail Page, Collection Pages, Shopping Cart & Checkout, Contact Page,
 * and Shipping & Returns Information Pages) along with clearly labeled sample products.
 */
export async function generateEcommerceStoreBlueprint(params: {
  prompt: string;
  storeName?: string;
  industry?: string;
  colorPalette?: string;
  userId: string;
  mode?: 'ai' | 'demo';
}): Promise<{
  project: Project;
  sampleCollections: Partial<ProductCollection>[];
  sampleProducts: Partial<StoreProduct>[];
  shippingPolicy: string;
  returnPolicy: string;
  modeUsed: 'ai' | 'deterministic';
}> {
  const cleanPrompt = params.prompt.trim() || 'Create a luxury candle store with a midnight-blue and gold theme, product collections, shopping cart, and customer checkout.';
  const lower = cleanPrompt.toLowerCase();

  // Derive palette from prompt
  let paletteKey = params.colorPalette || 'midnight-gold';
  if (lower.includes('lavender') || lower.includes('violet')) paletteKey = 'violet-lavender';
  else if (lower.includes('emerald') || lower.includes('green') || lower.includes('botanical')) paletteKey = 'emerald-sanctuary';
  else if (lower.includes('cyan') || lower.includes('tech')) paletteKey = 'cyber-cyan';
  else if (lower.includes('linen') || lower.includes('warm') || lower.includes('amber')) paletteKey = 'warm-linen';

  const palette: ThemeColors = PALETTE_MAP[paletteKey] || PALETTE_MAP['midnight-gold'];

  // Derive default store name & industry
  let storeName = params.storeName?.trim() || '';
  let industry = params.industry?.trim() || 'Luxury E-Commerce & Artisan Goods';
  if (!storeName) {
    if (lower.includes('candle')) {
      storeName = 'Maison Nocturne Candle Atelier';
      industry = 'Luxury Home Fragrance & Candles';
    } else if (lower.includes('skincare') || lower.includes('beauty')) {
      storeName = 'Lumière Botanica Apothecary';
      industry = 'Artisan Skincare & Beauty';
    } else if (lower.includes('jewelry') || lower.includes('watch')) {
      storeName = 'Aurelia Fine Horology & Jewels';
      industry = 'Fine Jewelry & Timepieces';
    } else {
      const words = cleanPrompt
        .replace(/create|build|make|an?|online|store|website|with|for/gi, '')
        .trim()
        .split(/\s+/)
        .slice(0, 3);
      storeName =
        words.map(w => w.charAt(0).toUpperCase() + w.slice(1).toLowerCase()).join(' ') ||
        'Nexora Atelier Store';
    }
  }

  let heroTitle = `Handcrafted Elegance at ${storeName}.`;
  let heroSubtitle = `Explore small-batch collections, signature vessels, and curated rituals crafted for discerning homes.`;
  let shippingPolicy = `Orders are dispatched within 24–48 business hours via climate-controlled insured courier. Complimentary shipping on orders over $150.`;
  let returnPolicy = `Unused items in original sealed packaging may be returned or exchanged within 30 days of delivery.`;
  let modeUsed: 'ai' | 'deterministic' = 'deterministic';

  let sampleCollections: Partial<ProductCollection>[] = [
    {
      name: 'Signature Midnight Reserve',
      description: 'Flagship small-batch creations poured in obsidian glass vessels with 24k gold leaf accents.',
      imageUrl: 'https://images.unsplash.com/photo-1603006905003-be475563bc59?auto=format&fit=crop&w=900&q=80',
      featured: true
    },
    {
      name: 'Botanical & Santal Editions',
      description: 'Rare woods, cold-pressed citrus oils, and wild-harvested botanicals.',
      imageUrl: 'https://images.unsplash.com/photo-1602874801007-bd458bb1b8b6?auto=format&fit=crop&w=900&q=80',
      featured: true
    },
    {
      name: 'Atelier Ritual Accessories',
      description: 'Solid brass wick trimmers, snuffers, and presentation gift boxes.',
      imageUrl: 'https://images.unsplash.com/photo-1572726729207-a78d6feb18d7?auto=format&fit=crop&w=900&q=80',
      featured: true
    }
  ];

  let sampleProducts: Partial<StoreProduct>[] = [
    {
      name: 'Nocturne Oud & Smoked Amber Candle (Sample)',
      category: 'Signature Midnight Reserve',
      description: 'Hand-poured artisan soy-beeswax candle with notes of aged oud, Madagascar vanilla bean, and golden labdanum.',
      priceCents: 6800,
      compareAtPriceCents: 7800,
      sku: 'NC-OUD-220',
      stockQuantity: 25,
      images: ['https://images.unsplash.com/photo-1603006905003-be475563bc59?auto=format&fit=crop&w=900&q=80'],
      variants: [
        { id: 'v-oud-std', name: 'Classic 220g (55 hr burn)', sku: 'NC-OUD-220', priceCents: 6800, stockQuantity: 18 },
        { id: 'v-oud-lux', name: 'Grand Salon 600g (110 hr burn)', sku: 'NC-OUD-600', priceCents: 12800, stockQuantity: 7 }
      ],
      isSampleData: true
    },
    {
      name: 'Velvet Santal & Calabrian Bergamot (Sample)',
      category: 'Botanical & Santal Editions',
      description: 'Creamy Australian sandalwood balanced with crisp bergamot peel and roasted cardamom.',
      priceCents: 6400,
      sku: 'NC-SAN-220',
      stockQuantity: 20,
      images: ['https://images.unsplash.com/photo-1602874801007-bd458bb1b8b6?auto=format&fit=crop&w=900&q=80'],
      variants: [
        { id: 'v-san-std', name: 'Classic 220g', sku: 'NC-SAN-220', priceCents: 6400, stockQuantity: 20 }
      ],
      isSampleData: true
    },
    {
      name: 'Gilded Brass Wick Trimmer & Snuffer Duo (Sample)',
      category: 'Atelier Ritual Accessories',
      description: 'Heirloom-grade solid brass candle care set engineered for clean, soot-free burns.',
      priceCents: 4400,
      sku: 'NC-ACC-01',
      stockQuantity: 32,
      images: ['https://images.unsplash.com/photo-1572726729207-a78d6feb18d7?auto=format&fit=crop&w=900&q=80'],
      variants: [],
      isSampleData: true
    }
  ];

  // Optional Gemini 3.8 Flash enrichment
  if (params.mode !== 'demo' && aiClient && apiKey) {
    try {
      const response = await aiClient.models.generateContent({
        model: 'gemini-3.8-flash',
        contents: `You are the NEXORA SiteForge™ E-Commerce Architect.
Customer Prompt: "${cleanPrompt}"
Generate structured store branding and 3 sample products (explicitly marked as sample items) in JSON:
{
  "storeName": "Refined Brand Name",
  "industry": "Store Category",
  "heroTitle": "Compelling store hero headline",
  "heroSubtitle": "2-sentence brand value proposition",
  "shippingPolicy": "Clear shipping policy summary",
  "returnPolicy": "Clear returns and exchanges policy summary",
  "collections": [
    {"name": "Collection 1", "description": "Short description"},
    {"name": "Collection 2", "description": "Short description"}
  ],
  "products": [
    {"name": "Product 1 (Sample)", "category": "Collection 1", "description": "Detailed description", "priceCents": 6800, "sku": "SKU-001"},
    {"name": "Product 2 (Sample)", "category": "Collection 1", "description": "Detailed description", "priceCents": 5400, "sku": "SKU-002"},
    {"name": "Product 3 (Sample)", "category": "Collection 2", "description": "Detailed description", "priceCents": 4200, "sku": "SKU-003"}
  ]
}`,
        config: {
          responseMimeType: 'application/json',
          temperature: 0.65
        }
      });
      const text = response.text?.trim();
      if (text) {
        const parsed = JSON.parse(text);
        if (parsed.storeName) storeName = parsed.storeName;
        if (parsed.industry) industry = parsed.industry;
        if (parsed.heroTitle) heroTitle = parsed.heroTitle;
        if (parsed.heroSubtitle) heroSubtitle = parsed.heroSubtitle;
        if (parsed.shippingPolicy) shippingPolicy = parsed.shippingPolicy;
        if (parsed.returnPolicy) returnPolicy = parsed.returnPolicy;
        if (Array.isArray(parsed.collections) && parsed.collections.length >= 2) {
          sampleCollections = parsed.collections.map((c: any, idx: number) => ({
            name: c.name,
            description: c.description,
            imageUrl: sampleCollections[idx % sampleCollections.length].imageUrl,
            featured: true
          }));
        }
        if (Array.isArray(parsed.products) && parsed.products.length >= 2) {
          sampleProducts = parsed.products.map((p: any, idx: number) => ({
            name: String(p.name).includes('(Sample)') ? p.name : `${p.name} (Sample)`,
            category: p.category || 'Featured',
            description: p.description || '',
            priceCents: Number(p.priceCents) || 5800,
            sku: p.sku || `SKU-00${idx + 1}`,
            stockQuantity: 20,
            images: [sampleProducts[idx % sampleProducts.length].images![0]],
            variants: [
              {
                id: `var-ai-${idx}`,
                name: 'Standard Edition',
                sku: p.sku || `SKU-00${idx + 1}`,
                priceCents: Number(p.priceCents) || 5800,
                stockQuantity: 20
              }
            ],
            isSampleData: true
          }));
        }
        modeUsed = 'ai';
      }
    } catch (err) {
      console.warn('E-Commerce AI generation fallback to deterministic blueprint:', err);
    }
  }

  const now = new Date().toISOString();
  const projectId = `prj-store-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`;
  const slug = storeName.toLowerCase().replace(/[^a-z0-9]+/g, '-');

  const navSection = (pageIdx: number) => ({
    id: `sec-${projectId}-${pageIdx}-nav`,
    type: 'navigation' as const,
    name: 'Store Navigation Bar',
    variant: 'clean',
    styles: { paddingY: 'compact' as const, background: palette.background, textColor: palette.text },
    content: {
      brandName: storeName.toUpperCase(),
      links: [
        { label: 'Catalog', href: '#catalog' },
        { label: 'Collections', href: '#collections' },
        { label: 'Shipping & Returns', href: '#shipping-returns' },
        { label: 'Contact', href: '#contact' }
      ],
      ctaLabel: 'Cart & Checkout',
      ctaHref: '#cart'
    }
  });

  const footerSection = (pageIdx: number) => ({
    id: `sec-${projectId}-${pageIdx}-foot`,
    type: 'footer' as const,
    name: 'Store Footer',
    variant: 'simple',
    styles: { paddingY: 'compact' as const, background: palette.background },
    content: {
      brandText: storeName.toUpperCase(),
      tagline: `${industry} · Powered by NEXORA SiteForge™ Commerce`,
      copyright: `© 2026 ${storeName}. All rights reserved.`,
      links: ['Shipping & Returns', 'Privacy Policy', 'Terms of Sale', 'Customer Support']
    }
  });

  // Build all 7 required Online Store pages
  const pages: Page[] = [
    // 1. Store Homepage
    {
      id: `page-${projectId}-home`,
      title: 'Home',
      slug: 'home',
      path: '/',
      isHomePage: true,
      metaDescription: `${storeName} official online store — ${heroSubtitle}`,
      sections: [
        navSection(0),
        {
          id: `sec-${projectId}-0-hero`,
          type: 'hero',
          name: 'Store Hero Banner',
          variant: 'split',
          styles: { paddingY: 'spacious', background: palette.background, alignment: 'left' },
          content: {
            kicker: `${industry.toUpperCase()} · ONLINE BOUTIQUE`,
            title: heroTitle,
            subtitle: heroSubtitle,
            primaryCta: 'Shop Signature Catalog',
            secondaryCta: 'Explore Collections',
            badge: 'Insured Climate-Controlled Delivery',
            imageUrl: 'https://images.unsplash.com/photo-1603006905003-be475563bc59?auto=format&fit=crop&w=1000&q=80',
            imageAlt: `${storeName} Hero Collection`
          }
        },
        {
          id: `sec-${projectId}-0-collections`,
          type: 'collections_grid',
          name: 'Curated Product Collections',
          variant: 'grid-3',
          styles: { paddingY: 'normal', background: palette.surface },
          content: {
            heading: 'Explore Our Curated Collections',
            subheading: 'Organized by scent profile, vessel craftsmanship, and seasonal availability.',
            items: sampleCollections
          }
        },
        {
          id: `sec-${projectId}-0-catalog`,
          type: 'ecommerce_catalog',
          name: 'Featured Store Catalog',
          variant: 'grid-3',
          styles: { paddingY: 'normal', background: palette.background },
          content: {
            heading: 'Signature Creations & Best Sellers',
            subheading: 'Select any item to view variants, check live stock, or add directly to your shopping bag.'
          }
        },
        {
          id: `sec-${projectId}-0-cart`,
          type: 'shopping_cart',
          name: 'Interactive Shopping Cart & Checkout',
          variant: 'split',
          styles: { paddingY: 'normal', background: palette.surface },
          content: {
            heading: 'Your Shopping Bag & Checkout',
            subheading: 'Server-side price verification, shipping calculation, and discount code validation.'
          }
        },
        {
          id: `sec-${projectId}-0-shipping`,
          type: 'shipping_returns',
          name: 'Shipping & Returns Policy',
          variant: 'cards',
          styles: { paddingY: 'normal', background: palette.background },
          content: {
            heading: 'Shipping, Returns & Atelier Guarantee',
            shippingPolicy,
            returnPolicy
          }
        },
        {
          id: `sec-${projectId}-0-contact`,
          type: 'contact',
          name: 'Customer Concierge & Inquiries',
          variant: 'split',
          styles: { paddingY: 'normal', background: palette.surface },
          content: {
            heading: `Contact ${storeName} Concierge`,
            subheading: 'Questions about wholesale, bespoke orders, or an existing shipment? Message us below.',
            email: `concierge@${slug}.com`
          }
        },
        footerSection(0)
      ]
    },
    // 2. Product Catalog Page
    {
      id: `page-${projectId}-catalog`,
      title: 'Product Catalog',
      slug: 'catalog',
      path: '/catalog',
      isHomePage: false,
      metaDescription: `Browse the complete ${storeName} product catalog.`,
      sections: [
        navSection(1),
        {
          id: `sec-${projectId}-1-catalog`,
          type: 'ecommerce_catalog',
          name: 'Complete Product Catalog',
          variant: 'grid-3',
          styles: { paddingY: 'spacious', background: palette.background },
          content: {
            heading: `${storeName} — Complete Catalog`,
            subheading: 'Filter by collection, inspect variant pricing, and add items to your cart.'
          }
        },
        footerSection(1)
      ]
    },
    // 3. Product Detail Page
    {
      id: `page-${projectId}-product`,
      title: 'Product Details',
      slug: 'product-details',
      path: '/product-details',
      isHomePage: false,
      metaDescription: `Detailed specifications, variants, and stock availability for ${storeName} creations.`,
      sections: [
        navSection(2),
        {
          id: `sec-${projectId}-2-detail`,
          type: 'product_detail',
          name: 'Product Detail Showcase',
          variant: 'split',
          styles: { paddingY: 'spacious', background: palette.background },
          content: {
            heading: 'Signature Product Spotlight',
            subheading: 'Full specifications, variant selector, stock indicator, and instant Add-to-Bag.'
          }
        },
        footerSection(2)
      ]
    },
    // 4. Collection Pages
    {
      id: `page-${projectId}-collections`,
      title: 'Collections',
      slug: 'collections',
      path: '/collections',
      isHomePage: false,
      metaDescription: `Explore ${storeName} curated product collections.`,
      sections: [
        navSection(3),
        {
          id: `sec-${projectId}-3-cols`,
          type: 'collections_grid',
          name: 'All Store Collections',
          variant: 'grid-3',
          styles: { paddingY: 'spacious', background: palette.surface },
          content: {
            heading: `${storeName} Collections`,
            subheading: 'Each collection is crafted in limited numbered batches.',
            items: sampleCollections
          }
        },
        footerSection(3)
      ]
    },
    // 5. Shopping Cart & Checkout Page
    {
      id: `page-${projectId}-cart`,
      title: 'Shopping Cart',
      slug: 'cart',
      path: '/cart',
      isHomePage: false,
      metaDescription: `Review your ${storeName} shopping cart and complete checkout.`,
      sections: [
        navSection(4),
        {
          id: `sec-${projectId}-4-cart`,
          type: 'shopping_cart',
          name: 'Shopping Cart & Secure Checkout',
          variant: 'split',
          styles: { paddingY: 'spacious', background: palette.background },
          content: {
            heading: 'Shopping Bag & Checkout',
            subheading: 'Update quantities, apply promo codes (e.g. LUXURY10), and complete your order.'
          }
        },
        footerSection(4)
      ]
    },
    // 6. Shipping & Returns Information Page
    {
      id: `page-${projectId}-shipping`,
      title: 'Shipping & Returns',
      slug: 'shipping-returns',
      path: '/shipping-returns',
      isHomePage: false,
      metaDescription: `Shipping rates, delivery timelines, and return policies for ${storeName}.`,
      sections: [
        navSection(5),
        {
          id: `sec-${projectId}-5-ship`,
          type: 'shipping_returns',
          name: 'Shipping & Returns Policy Details',
          variant: 'cards',
          styles: { paddingY: 'spacious', background: palette.background },
          content: {
            heading: 'Shipping, Returns & Exchanges',
            shippingPolicy,
            returnPolicy
          }
        },
        footerSection(5)
      ]
    },
    // 7. Contact Page
    {
      id: `page-${projectId}-contact`,
      title: 'Contact',
      slug: 'contact',
      path: '/contact',
      isHomePage: false,
      metaDescription: `Contact ${storeName} customer support and concierge.`,
      sections: [
        navSection(6),
        {
          id: `sec-${projectId}-6-contact`,
          type: 'contact',
          name: 'Customer Support & Wholesale Inquiries',
          variant: 'split',
          styles: { paddingY: 'spacious', background: palette.surface },
          content: {
            heading: `Get in Touch with ${storeName}`,
            subheading: 'Our client concierge responds within one business day.',
            email: `concierge@${slug}.com`
          }
        },
        footerSection(6)
      ]
    }
  ];

  const project: Project = {
    id: projectId,
    userId: params.userId,
    name: storeName,
    slug,
    description: cleanPrompt,
    industry,
    thumbnail: 'fashion',
    status: 'draft',
    createdAt: now,
    updatedAt: now,
    settings: {
      theme: {
        fontFamily: 'Plus Jakarta Sans',
        displayFont: 'Cormorant Garamond',
        mode: 'dark',
        radius: 'md',
        colors: palette
      },
      seo: {
        title: `${storeName} | ${industry} Online Store`,
        description: heroSubtitle,
        keywords: `${storeName}, ${industry}, online store, luxury commerce`
      }
    },
    pages
  };

  return {
    project,
    sampleCollections,
    sampleProducts,
    shippingPolicy,
    returnPolicy,
    modeUsed
  };
}

/**
 * 7. AI BUSINESS ASSISTANT
 * Generates merchant advisory proposals and structured actions (requiring explicit
 * merchant approval before changing prices, publishing products, or updating catalog data).
 */
export async function generateBusinessAssistantProposal(params: {
  project: Project;
  userId: string;
  taskType: BusinessAssistantTaskType;
  products: StoreProduct[];
  collections: ProductCollection[];
  orders: StoreOrder[];
  customInstruction?: string;
}): Promise<BusinessAssistantProposal> {
  const { project, userId, taskType, products, collections, orders } = params;
  const proposedActions: BusinessAssistantAction[] = [];
  let title = '';
  let summary = '';
  let contentBody = '';
  let modeUsed: 'ai' | 'deterministic' = 'deterministic';

  const firstProduct = products[0];

  switch (taskType) {
    case 'product_description': {
      title = `Enhanced Luxury Copywriting for "${firstProduct?.name || project.name}"`;
      summary = 'Generated conversion-focused product narrative and SEO metadata. Requires merchant approval before updating catalog.';
      const refinedDesc = firstProduct
        ? `${firstProduct.name.replace(' (Sample)', '')} is meticulously crafted in small numbered batches for discerning collectors. Engineered with pure botanical extracts and presented in a signature architectural vessel, it delivers an unforgettable sensory ritual.`
        : `Signature offering crafted by ${project.name}.`;

      contentBody = `### Proposed Product Copy Update\n**Target Product:** ${firstProduct?.name || 'Primary Catalog Item'}\n\n**New Description:**\n${refinedDesc}\n\n**SEO Title:** ${firstProduct?.name.replace(' (Sample)', '')} | ${project.name}\n**SEO Description:** Discover ${firstProduct?.name.replace(' (Sample)', '')} handcrafted by ${project.name}.`;

      if (firstProduct) {
        proposedActions.push({
          actionType: 'update_product_description',
          targetId: firstProduct.id,
          description: `Update description & SEO metadata for "${firstProduct.name}"`,
          requiresMerchantApproval: true,
          payload: {
            description: refinedDesc,
            seoTitle: `${firstProduct.name.replace(' (Sample)', '')} | ${project.name}`,
            seoDescription: refinedDesc.slice(0, 150)
          }
        });
      }
      break;
    }

    case 'organize_collections': {
      title = `Recommended Seasonal Gift & Collector Collection for ${project.name}`;
      summary = 'Proposes creating a dedicated "Collector Gift Sets & Editions" collection to group high-margin items.';
      contentBody = `### Collection Architecture Recommendation\nCurrently, your store has **${collections.length}** active collection(s) across **${products.length}** product(s).\n\n**Proposed New Collection:**\n- **Name:** Collector Gift Sets & Private Editions\n- **Purpose:** Group multi-item bundles and seasonal releases to increase average order value.`;
      proposedActions.push({
        actionType: 'create_collection',
        description: 'Create new collection: "Collector Gift Sets & Private Editions"',
        requiresMerchantApproval: true,
        payload: {
          name: 'Collector Gift Sets & Private Editions',
          description: 'Curated multi-piece gift sets and limited seasonal releases.'
        }
      });
      break;
    }

    case 'promo_campaign': {
      title = `VIP Seasonal Launch & Promo Campaign Draft (${project.name})`;
      summary = 'Drafted promotional email and social announcement highlighting code LUXURY10. No emails are sent without merchant action.';
      contentBody = `### Promotional Campaign Draft (Awaiting Merchant Approval)\n**Subject:** Private Invitation: Explore the New Reserve Collection at ${project.name}\n\n**Body:**\nDear Valued Client,\n\nWe invite you to experience our newest small-batch creations at **${project.name}**. Enjoy **10% off** orders over $50 with code **LUXURY10** at checkout.\n\n*Note: NEXORA SiteForge never contacts customers automatically—copy or approve this draft when ready.*`;
      proposedActions.push({
        actionType: 'advisory_report',
        description: 'Save approved promotional campaign to store marketing records',
        requiresMerchantApproval: true,
        payload: { campaignCode: 'LUXURY10' }
      });
      break;
    }

    case 'store_seo': {
      title = `E-Commerce Storefront SEO Optimization for ${project.name}`;
      summary = 'Proposes rich commercial search title and meta description for your store homepage.';
      const newSeoTitle = `${project.name} | Official Online Boutique & Curated Collections`;
      const newSeoDesc = `Shop ${project.name} online. Explore ${products.length} handcrafted creations with insured delivery and seamless checkout.`;
      contentBody = `### Proposed Storefront SEO Metadata\n- **New SEO Title:** ${newSeoTitle}\n- **New Meta Description:** ${newSeoDesc}`;
      proposedActions.push({
        actionType: 'update_store_seo',
        description: `Update store SEO title to "${newSeoTitle}"`,
        requiresMerchantApproval: true,
        payload: {
          seoTitle: newSeoTitle,
          seoDescription: newSeoDesc
        }
      });
      break;
    }

    case 'missing_product_info': {
      const missingSku = products.filter(p => !p.sku || p.sku.trim().length < 3);
      const shortDesc = products.filter(p => !p.description || p.description.trim().length < 40);
      const noVariants = products.filter(p => !p.variants || p.variants.length === 0);
      const draftProds = products.filter(p => p.status === 'draft');

      title = `Catalog Completeness Audit (${products.length} Products Scanned)`;
      summary = `Identified ${shortDesc.length} short description(s), ${noVariants.length} product(s) without size/style variants, and ${draftProds.length} unpublished draft product(s).`;
      contentBody = `### Missing Product Information Report\n- **Products Scanned:** ${products.length}\n- **Missing or Short Descriptions (<40 chars):** ${shortDesc.length}\n- **Missing SKU Codes:** ${missingSku.length}\n- **Products Without Variants:** ${noVariants.length} (${noVariants.map(p => p.name).join(', ') || 'None'})\n- **Draft Products Awaiting Publish Approval:** ${draftProds.length}`;

      if (draftProds[0]) {
        proposedActions.push({
          actionType: 'publish_product',
          targetId: draftProds[0].id,
          description: `Approve and publish draft product "${draftProds[0].name}"`,
          requiresMerchantApproval: true,
          payload: { status: 'active' }
        });
      }
      break;
    }

    case 'sales_summary': {
      const liveOrders = orders.filter(o => o.paymentMode === 'stripe_connect_live' && o.paymentStatus === 'paid_verified');
      const sandboxOrders = orders.filter(o => o.paymentMode === 'sandbox_test_mode');
      const verifiedRevenueCents = liveOrders.reduce((s, o) => s + o.totalCents, 0);
      const sandboxVolumeCents = sandboxOrders.reduce((s, o) => s + o.totalCents, 0);

      title = `Merchant Sales & Order Performance Summary`;
      summary = `Verified Live Revenue: $${(verifiedRevenueCents / 100).toFixed(2)} (${liveOrders.length} live orders) | Sandbox Test Volume: $${(sandboxVolumeCents / 100).toFixed(2)} (${sandboxOrders.length} test orders).`;
      contentBody = `### Authentic Sales Performance Summary\n- **Verified Live Earnings (Stripe Connect):** **$${(verifiedRevenueCents / 100).toFixed(2)}** across **${liveOrders.length}** verified order(s)\n- **Test-Mode Sandbox Checkout Volume (Non-Financial):** **$${(sandboxVolumeCents / 100).toFixed(2)}** across **${sandboxOrders.length}** test order(s)\n\n*Compliance Note: Test-mode checkouts are strictly segregated from verified live earnings so simulated transactions are never reported as real revenue.*`;
      break;
    }

    case 'inventory_improvements':
    default: {
      const lowStock = products.filter(p => p.stockQuantity <= 10);
      title = `Inventory Health & Restock Recommendations`;
      summary = `Scanned ${products.length} SKUs. ${lowStock.length} item(s) have 10 or fewer units in stock.`;
      contentBody = `### Inventory & Pricing Optimization Report\n- **Total Active SKUs:** ${products.length}\n- **Total Units in Stock:** ${products.reduce((s, p) => s + p.stockQuantity, 0)}\n- **Low-Stock Watchlist (≤10 units):** ${lowStock.map(p => `${p.name} (${p.stockQuantity} left)`).join(', ') || 'All products well-stocked (>10 units)'}\n\n**Recommendation:** Maintain a safety buffer of at least 15 units on flagship items and offer a 2-piece collector bundle.`;
      break;
    }
  }

  // Optional Gemini 3.8 Flash enhancement for narrative body
  if (aiClient && apiKey && (taskType === 'product_description' || taskType === 'promo_campaign')) {
    try {
      const response = await aiClient.models.generateContent({
        model: 'gemini-3.8-flash',
        contents: `You are the NEXORA SiteForge™ AI Business Assistant for merchant "${project.name}" (${project.industry}).
Task: "${taskType}"
Current Summary: "${summary}"
Write a concise, executive markdown recommendation (under 140 words) for the merchant:`,
        config: { temperature: 0.6 }
      });
      const aiText = response.text?.trim();
      if (aiText) {
        contentBody = aiText;
        modeUsed = 'ai';
      }
    } catch {
      // Keep deterministic contentBody
    }
  }

  return {
    id: `bizprop-${Date.now()}-${Math.random().toString(36).substring(2, 6)}`,
    projectId: project.id,
    userId,
    taskType,
    title,
    summary,
    contentBody,
    proposedActions,
    status: 'pending_approval',
    modeUsed,
    createdAt: new Date().toISOString()
  };
}
