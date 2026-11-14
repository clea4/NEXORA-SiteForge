/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Project } from '../types/schema.ts';

export const STARTER_TEMPLATES: Project[] = [
  // 1. Fashion Boutique
  {
    id: 'tpl-fashion-01',
    userId: 'system',
    name: 'Maison Aethel',
    slug: 'maison-aethel',
    description: 'Minimalist high-fashion atelier celebrating sculpted linen, raw silk silhouettes, and artisanal tailoring.',
    industry: 'Fashion Boutique',
    thumbnail: 'fashion',
    status: 'draft',
    createdAt: '2026-10-01T10:00:00Z',
    updatedAt: '2026-10-25T14:30:00Z',
    settings: {
      theme: {
        fontFamily: 'Plus Jakarta Sans',
        displayFont: 'Outfit',
        mode: 'dark',
        radius: 'none',
        colors: {
          primary: '#E2D9D2',
          secondary: '#C4B5A5',
          accent: '#D4AF37',
          background: '#0B0D13',
          surface: '#141824',
          text: '#F8F9FC',
          muted: '#8F99AC'
        }
      },
      seo: {
        title: 'Maison Aethel | High-Fashion Atelier',
        description: 'Sculptural silhouettes and sustainable luxury garments crafted in limited bespoke editions.',
        keywords: 'luxury fashion, atelier, bespoke clothing, minimal couture'
      }
    },
    pages: [
      {
        id: 'p-fashion-home',
        title: 'Home',
        slug: 'home',
        path: '/',
        isHomePage: true,
        metaDescription: 'Welcome to Maison Aethel couture collection.',
        sections: [
          {
            id: 's-fashion-nav',
            type: 'navigation',
            name: 'Navigation Bar',
            variant: 'minimal',
            styles: { paddingY: 'compact', background: '#0B0D13', textColor: '#F8F9FC' },
            content: {
              brandName: 'MAISON AETHEL',
              links: [
                { label: 'Collections', href: '#collections' },
                { label: 'Philosophy', href: '#philosophy' },
                { label: 'Atelier', href: '#atelier' },
                { label: 'Private Fitting', href: '#contact' }
              ],
              ctaLabel: 'Book Consultation',
              ctaHref: '#contact'
            }
          },
          {
            id: 's-fashion-hero',
            type: 'hero',
            name: 'Editorial Hero',
            variant: 'split',
            styles: { paddingY: 'spacious', background: '#0B0D13', alignment: 'left' },
            content: {
              kicker: 'Autumn / Winter Collection 2026',
              title: 'Silence in Sculptural Form.',
              subtitle: 'Hand-woven raw silks and architectural drape designed for the discerning human figure.',
              primaryCta: 'Explore Collection',
              secondaryCta: 'View Lookbook',
              badge: 'Numbered Atelier Editions',
              accentNote: 'Crafted in Lyon & Milan'
            }
          },
          {
            id: 's-fashion-features',
            type: 'features',
            name: 'Craftsmanship Values',
            variant: 'cards',
            styles: { paddingY: 'normal', background: '#141824' },
            content: {
              heading: 'Purity of Origin & Craft',
              subheading: 'Each garment requires 38 hours of master tailoring using zero synthetic blends.',
              items: [
                { title: 'Cruelty-Free Wild Silk', desc: 'Sourced from cooperative mulberry groves in northern Lombardy.' },
                { title: 'Single-Needle French Seams', desc: 'Finished with bespoke horn buttons carved in Vienna.' },
                { title: 'Lifetime Care & Alteration', desc: 'Every piece includes complimentary seasonal fitting adjustments.' }
              ]
            }
          },
          {
            id: 's-fashion-showcase',
            type: 'showcase',
            name: 'Featured Garments',
            variant: 'grid-3',
            styles: { paddingY: 'normal', background: '#0B0D13' },
            content: {
              heading: 'Selected Works',
              subheading: 'Series 04 — Monolithic Neutrality',
              items: [
                { title: 'The Monolith Trench Coat', tag: 'Double-face Cashmere', price: '$2,850' },
                { title: 'Column Drapery Gown', tag: 'Mulberry Raw Silk', price: '$1,920' },
                { title: 'Architectural Pleated Trouser', tag: 'Heavy Wool Twill', price: '$840' }
              ]
            }
          },
          {
            id: 's-fashion-cta',
            type: 'cta',
            name: 'Private Appointment',
            variant: 'banner',
            styles: { paddingY: 'normal', background: '#141824', alignment: 'center' },
            content: {
              title: 'Experience the Atelier in Person',
              subtitle: 'Reserve an intimate bespoke session with our creative directors in Paris or New York.',
              buttonText: 'Request Private Invitation',
              disclaimer: 'Strictly limited to 4 clients per day.'
            }
          },
          {
            id: 's-fashion-footer',
            type: 'footer',
            name: 'Footer',
            variant: 'simple',
            styles: { paddingY: 'compact', background: '#0B0D13' },
            content: {
              brandText: 'MAISON AETHEL ATELIER',
              tagline: 'Quiet couture for deliberate living.',
              copyright: '© 2026 Maison Aethel. All rights reserved.',
              links: ['Terms of Haute Couture', 'Privacy Policy', 'Press Archive']
            }
          }
        ]
      }
    ]
  },

  // 2. Beauty Brand
  {
    id: 'tpl-beauty-02',
    userId: 'system',
    name: 'Lumière Botanica',
    slug: 'lumiere-botanica',
    description: 'High-potency bio-fermented skincare formulated with alpine botanicals and peptide complexes.',
    industry: 'Beauty Brand',
    thumbnail: 'beauty',
    status: 'draft',
    createdAt: '2026-10-02T11:00:00Z',
    updatedAt: '2026-10-24T16:00:00Z',
    settings: {
      theme: {
        fontFamily: 'Plus Jakarta Sans',
        displayFont: 'Outfit',
        mode: 'dark',
        radius: 'md',
        colors: {
          primary: '#A78BFA',
          secondary: '#F472B6',
          accent: '#F3E5AB',
          background: '#0D0E1C',
          surface: '#181A32',
          text: '#F8F9FC',
          muted: '#94A3B8'
        }
      },
      seo: {
        title: 'Lumière Botanica | Bio-Fermented Cellular Skincare',
        description: 'Clinically proven cellular rejuvenation through regenerative alpine botanical actives.',
        keywords: 'organic skincare, bio-fermented serum, peptide elixir, clean luxury beauty'
      }
    },
    pages: [
      {
        id: 'p-beauty-home',
        title: 'Home',
        slug: 'home',
        path: '/',
        isHomePage: true,
        sections: [
          {
            id: 's-beauty-nav',
            type: 'navigation',
            name: 'Nav',
            variant: 'clean',
            styles: { paddingY: 'compact', background: '#0D0E1C' },
            content: {
              brandName: 'LUMIÈRE BOTANICA',
              links: [
                { label: 'Elixirs', href: '#products' },
                { label: 'Cellular Science', href: '#science' },
                { label: 'Clinical Results', href: '#results' },
                { label: 'Stockists', href: '#contact' }
              ],
              ctaLabel: 'Shop The Ritual',
              ctaHref: '#products'
            }
          },
          {
            id: 's-beauty-hero',
            type: 'hero',
            name: 'Radiance Hero',
            variant: 'centered',
            styles: { paddingY: 'spacious', background: '#0D0E1C', alignment: 'center' },
            content: {
              kicker: 'Clinical Bio-Fermentation Science',
              title: 'Cellular Renewal Powered by Alpine Flora.',
              subtitle: 'Micro-filtered botanicals paired with biomimetic copper peptides for luminous, resilient skin.',
              primaryCta: 'Discover The Botanical Matrix',
              secondaryCta: 'Read 28-Day Clinical Trial',
              badge: '98.4% Natural Cellular Bio-Availability'
            }
          },
          {
            id: 's-beauty-stats',
            type: 'stats',
            name: 'Clinical Efficacy',
            variant: '3-col',
            styles: { paddingY: 'normal', background: '#181A32' },
            content: {
              items: [
                { value: '+74%', label: 'Epidermal hydration retention in 24 hours' },
                { value: '-42%', label: 'Reduction in oxidative cellular stress' },
                { value: '100%', label: 'Glass recyclable apothecary packaging' }
              ]
            }
          },
          {
            id: 's-beauty-showcase',
            type: 'showcase',
            name: 'The Essential Ritual',
            variant: 'grid-3',
            styles: { paddingY: 'normal', background: '#0D0E1C' },
            content: {
              heading: 'The Three-Tier Daily Ritual',
              subheading: 'Engineered to work synergistically without skin barrier fatigue.',
              items: [
                { title: 'Botanical Ferment Essence', tag: 'Step 01 · Hydration Prep', price: '$88' },
                { title: 'Copper Peptide Concentré', tag: 'Step 02 · Deep Repair', price: '$145' },
                { title: 'Alpine Lipid Barrier Balm', tag: 'Step 03 · Moisture Seal', price: '$110' }
              ]
            }
          },
          {
            id: 's-beauty-testimonials',
            type: 'testimonials',
            name: 'Dermatologist Reviews',
            variant: 'quote',
            styles: { paddingY: 'normal', background: '#181A32' },
            content: {
              quote: 'Lumière Botanica has accomplished what pharmaceutical creams rarely do: genuine structural barrier reinforcement with zero irritation.',
              author: 'Dr. Clara von Berg, MD',
              role: 'Director of Dermatological Research, Zurich Skin Institute'
            }
          },
          {
            id: 's-beauty-footer',
            type: 'footer',
            name: 'Footer',
            variant: 'standard',
            styles: { paddingY: 'compact', background: '#0D0E1C' },
            content: {
              brandText: 'LUMIÈRE BOTANICA LABS',
              tagline: 'Clean cellular cosmetics certified in Switzerland.',
              copyright: '© 2026 Lumière Botanica Labs AG.',
              links: ['Ingredients Glossary', 'Sustainability Mandate', 'Contact Concierge']
            }
          }
        ]
      }
    ]
  },

  // 3. Restaurant & Dining
  {
    id: 'tpl-dining-03',
    userId: 'system',
    name: 'Osteria Vetro',
    slug: 'osteria-vetro',
    description: 'Moody, contemporary Italian dining rooted in open-hearth cooking and biodynamic cellar curation.',
    industry: 'Restaurant & Dining',
    thumbnail: 'restaurant',
    status: 'draft',
    createdAt: '2026-10-03T12:00:00Z',
    updatedAt: '2026-10-23T19:00:00Z',
    settings: {
      theme: {
        fontFamily: 'Plus Jakarta Sans',
        displayFont: 'Outfit',
        mode: 'dark',
        radius: 'sm',
        colors: {
          primary: '#E0A96D',
          secondary: '#C27664',
          accent: '#D4AF37',
          background: '#0B0A0E',
          surface: '#1A1820',
          text: '#FDFBF7',
          muted: '#9E9AA6'
        }
      },
      seo: {
        title: 'Osteria Vetro | Open-Hearth Italian Dining',
        description: 'Handmade pastas, embers-roasted heritage meats, and natural wines in an intimate dark dining room.',
        keywords: 'osteria, fine dining, handmade pasta, wood fired, natural wine'
      }
    },
    pages: [
      {
        id: 'p-dining-home',
        title: 'Home',
        slug: 'home',
        path: '/',
        isHomePage: true,
        sections: [
          {
            id: 's-dining-nav',
            type: 'navigation',
            name: 'Nav',
            variant: 'classic',
            styles: { paddingY: 'compact', background: '#0B0A0E' },
            content: {
              brandName: 'OSTERIA VETRO',
              links: [
                { label: 'Seasonal Menu', href: '#menu' },
                { label: 'Wine Cellar', href: '#cellar' },
                { label: 'Private Room', href: '#private' },
                { label: 'Hours & Location', href: '#visit' }
              ],
              ctaLabel: 'Reserve Table',
              ctaHref: '#reserve'
            }
          },
          {
            id: 's-dining-hero',
            type: 'hero',
            name: 'Hearth Hero',
            variant: 'split',
            styles: { paddingY: 'spacious', background: '#0B0A0E', alignment: 'left' },
            content: {
              kicker: 'Open Hearth · Wood Fire · Heritage Grains',
              title: 'Flavors Forged in Embers & Memory.',
              subtitle: 'An uncompromising tribute to Northern Italian regional culinary craft, illuminated by candlelight.',
              primaryCta: 'Reserve an Evening Table',
              secondaryCta: 'View Autumn Degustation',
              badge: 'Michelin Selected 2026'
            }
          },
          {
            id: 's-dining-features',
            type: 'features',
            name: 'Culinary Pillars',
            variant: 'cards',
            styles: { paddingY: 'normal', background: '#1A1820' },
            content: {
              heading: 'The Three Traditions',
              subheading: 'We honor regional heritage while pushing modern fermentation and firecraft.',
              items: [
                { title: 'Flour Milled Daily', desc: 'Ancient heirloom emmer and durum grains ground on stone daily at 6 AM.' },
                { title: 'Oak & Applewood Hearth', desc: 'Every primal cut and game dish is seared over glowing organic hardwood.' },
                { title: '600-Bottle Natural Cellar', desc: 'Low-intervention vintages curated directly with family estates in Piedmont and Sicily.' }
              ]
            }
          },
          {
            id: 's-dining-showcase',
            type: 'showcase',
            name: 'Tasting Menu Highlights',
            variant: 'list',
            styles: { paddingY: 'normal', background: '#0B0A0E' },
            content: {
              heading: 'Current Degustation',
              subheading: 'Seven Courses · $185 per guest',
              items: [
                { title: 'Tortelli di Zucca Bruciata', tag: 'Burnt butter, crispy sage, 36-month Parmigiano-Reggiano', price: 'Primi' },
                { title: 'Anatra al Fuoco di Legna', tag: 'Aged mallard duck, black mission fig, balsamic reduction', price: 'Secondi' },
                { title: 'Tartufo Bianco di Alba Tajarin', tag: 'Hand-cut 40-egg yolk pasta, shaved white truffle', price: 'Capolavoro' }
              ]
            }
          },
          {
            id: 's-dining-cta',
            type: 'cta',
            name: 'Reservation Banner',
            variant: 'banner',
            styles: { paddingY: 'normal', background: '#1A1820', alignment: 'center' },
            content: {
              title: 'Join Us Around the Hearth',
              subtitle: 'Reservations open 30 days in advance at midnight. Walk-ins welcomed at the marble bar.',
              buttonText: 'Check Live Table Availability',
              disclaimer: 'Please notify us of dietary allergies 48 hours prior.'
            }
          },
          {
            id: 's-dining-footer',
            type: 'footer',
            name: 'Footer',
            variant: 'simple',
            styles: { paddingY: 'compact', background: '#0B0A0E' },
            content: {
              brandText: 'OSTERIA VETRO',
              tagline: '42 Crosby Street, Soho · New York, NY',
              copyright: '© 2026 Osteria Vetro Hospitality LLC.',
              links: ['Private Events', 'Press & Inquiries', 'Career Opportunities']
            }
          }
        ]
      }
    ]
  },

  // 4. Personal Portfolio
  {
    id: 'tpl-portfolio-04',
    userId: 'system',
    name: 'Elena Rostova',
    slug: 'elena-rostova',
    description: 'Senior architectural & spatial designer creating monolithic cultural buildings and tactile interior worlds.',
    industry: 'Personal Portfolio',
    thumbnail: 'portfolio',
    status: 'draft',
    createdAt: '2026-10-04T09:00:00Z',
    updatedAt: '2026-10-25T11:00:00Z',
    settings: {
      theme: {
        fontFamily: 'Plus Jakarta Sans',
        displayFont: 'Outfit',
        mode: 'dark',
        radius: 'none',
        colors: {
          primary: '#E2E8F0',
          secondary: '#94A3B8',
          accent: '#C084FC',
          background: '#090B10',
          surface: '#131722',
          text: '#F8FAFC',
          muted: '#8492A6'
        }
      },
      seo: {
        title: 'Elena Rostova | Spatial Architect & Designer',
        description: 'Portfolio of built architecture, museum pavilions, and acoustic spatial installations.',
        keywords: 'architecture, spatial design, museum pavilion, interior architect, design portfolio'
      }
    },
    pages: [
      {
        id: 'p-portfolio-home',
        title: 'Home',
        slug: 'home',
        path: '/',
        isHomePage: true,
        sections: [
          {
            id: 's-port-nav',
            type: 'navigation',
            name: 'Nav',
            variant: 'clean',
            styles: { paddingY: 'compact', background: '#090B10' },
            content: {
              brandName: 'ELENA ROSTOVA',
              links: [
                { label: 'Selected Architecture', href: '#works' },
                { label: 'Exhibitions', href: '#exhibitions' },
                { label: 'Monographs', href: '#monographs' },
                { label: 'Studio', href: '#about' }
              ],
              ctaLabel: 'Initiate Commission',
              ctaHref: '#contact'
            }
          },
          {
            id: 's-port-hero',
            type: 'hero',
            name: 'Architect Hero',
            variant: 'split',
            styles: { paddingY: 'spacious', background: '#090B10', alignment: 'left' },
            content: {
              kicker: 'Practicing in Basel & London · Studio Est. 2018',
              title: 'Buildings Born from Light, Stone, and Silence.',
              subtitle: 'Designing monolithic cultural museums, civic libraries, and tactile residential retreats across Europe and Japan.',
              primaryCta: 'Review Built Works',
              secondaryCta: 'Download Monograph PDF',
              badge: 'RIBA International Award Honoree'
            }
          },
          {
            id: 's-port-showcase',
            type: 'showcase',
            name: 'Selected Projects',
            variant: 'grid-3',
            styles: { paddingY: 'normal', background: '#131722' },
            content: {
              heading: 'Built Architecture 2021–2026',
              subheading: 'Each project is rooted in geology, acoustic resonance, and local materials.',
              items: [
                { title: 'The Solitary Pavilion', tag: 'Civic Cultural Space · Kyoto, Japan', price: 'Completed 2025' },
                { title: 'Valais Alpine Archive', tag: 'Subterranean Museum · Valais, Switzerland', price: 'Completed 2024' },
                { title: 'Onyx Monolith Residence', tag: 'Private Estate · Cornwall, UK', price: 'Completed 2023' }
              ]
            }
          },
          {
            id: 's-port-features',
            type: 'features',
            name: 'Studio Principles',
            variant: 'cards',
            styles: { paddingY: 'normal', background: '#090B10' },
            content: {
              heading: 'Spatial Philosophy',
              subheading: 'Architecture should outlive fashion and settle gently into time.',
              items: [
                { title: 'Material Permanence', desc: 'Employing rammed earth, volcanic basalt, untreated timber, and hand-cast glass.' },
                { title: 'Chamber Acoustics', desc: 'Crafting spaces where silence feels tactile and human voices achieve natural warmth.' },
                { title: 'Passive Bioclimatics', desc: 'Thermal mass insulation and natural ventilation conduits reducing HVAC reliance by 80%.' }
              ]
            }
          },
          {
            id: 's-port-cta',
            type: 'cta',
            name: 'Commission Banner',
            variant: 'banner',
            styles: { paddingY: 'normal', background: '#131722', alignment: 'center' },
            content: {
              title: 'Commissioning New Works for 2027',
              subtitle: 'Accepting two civic or institutional projects and select residential commissions annually.',
              buttonText: 'Submit Project Inquiry',
              disclaimer: 'Basel: +41 61 289 4000 · London Studio: +44 20 7946 0992'
            }
          },
          {
            id: 's-port-footer',
            type: 'footer',
            name: 'Footer',
            variant: 'simple',
            styles: { paddingY: 'compact', background: '#090B10' },
            content: {
              brandText: 'ELENA ROSTOVA ARCHITECTS',
              tagline: 'Architecture · Spatial Research · Materiality',
              copyright: '© 2026 Studio Elena Rostova. Registered Architect SBA / RIBA.',
              links: ['Press Kit', 'Monograph Volume I', 'Direct Email']
            }
          }
        ]
      }
    ]
  },

  // 5. Online Education
  {
    id: 'tpl-education-05',
    userId: 'system',
    name: 'QuantAcademy',
    slug: 'quant-academy',
    description: 'Premier interactive learning platform for algorithmic finance, statistical arbitrage, and deep learning models.',
    industry: 'Online Education',
    thumbnail: 'education',
    status: 'draft',
    createdAt: '2026-10-05T14:00:00Z',
    updatedAt: '2026-10-22T10:00:00Z',
    settings: {
      theme: {
        fontFamily: 'Plus Jakarta Sans',
        displayFont: 'Outfit',
        mode: 'dark',
        radius: 'md',
        colors: {
          primary: '#60A5FA',
          secondary: '#818CF8',
          accent: '#34D399',
          background: '#080D1A',
          surface: '#111A30',
          text: '#F8FAFC',
          muted: '#8EA2C6'
        }
      },
      seo: {
        title: 'QuantAcademy | Quantitative Finance & ML Mastery',
        description: 'Interactive browser notebooks, backtesting engines, and cohort curriculum led by veteran prop traders.',
        keywords: 'quantitative finance, algorithmic trading, python finance, machine learning models, quant course'
      }
    },
    pages: [
      {
        id: 'p-edu-home',
        title: 'Home',
        slug: 'home',
        path: '/',
        isHomePage: true,
        sections: [
          {
            id: 's-edu-nav',
            type: 'navigation',
            name: 'Nav',
            variant: 'clean',
            styles: { paddingY: 'compact', background: '#080D1A' },
            content: {
              brandName: 'QUANTACADEMY',
              links: [
                { label: 'Curriculum', href: '#curriculum' },
                { label: 'Interactive Sandbox', href: '#sandbox' },
                { label: 'Alumni Placement', href: '#alumni' },
                { label: 'Tuition', href: '#pricing' }
              ],
              ctaLabel: 'Apply for Cohort 12',
              ctaHref: '#apply'
            }
          },
          {
            id: 's-edu-hero',
            type: 'hero',
            name: 'Cohort Hero',
            variant: 'centered',
            styles: { paddingY: 'spacious', background: '#080D1A', alignment: 'center' },
            content: {
              kicker: 'Next 12-Week Intensive Begins November 15',
              title: 'Master Algorithmic Trading with Production Math.',
              subtitle: 'Learn statistical arbitrage, market microstructure, and deep reinforcement learning from senior quantitative researchers.',
              primaryCta: 'Review Curriculum & Syllabi',
              secondaryCta: 'Test Interactive Code Lab',
              badge: '91% Graduate Placement Rate in Top Prop Firms'
            }
          },
          {
            id: 's-edu-stats',
            type: 'stats',
            name: 'Platform Numbers',
            variant: '3-col',
            styles: { paddingY: 'normal', background: '#111A30' },
            content: {
              items: [
                { value: '4,200+', label: 'Engineers & mathematicians certified' },
                { value: '$185K', label: 'Median starting base compensation' },
                { value: '250+', label: 'Real-market backtesting data feeds' }
              ]
            }
          },
          {
            id: 's-edu-pricing',
            type: 'pricing',
            name: 'Enrollment Tiers',
            variant: 'cards',
            styles: { paddingY: 'normal', background: '#080D1A' },
            content: {
              heading: 'Transparent Tuition',
              subheading: 'Self-paced mastery or mentor-led cohort with simulated trading capital.',
              items: [
                {
                  tier: 'Self-Paced Lab',
                  price: '$890',
                  cadence: 'one-time',
                  desc: 'Complete video archive, 120 Jupyter notebooks, and lifetime sandbox access.',
                  features: ['All 8 Core Modules', 'Interactive Backtesting Sandbox', 'Discord Community Access', 'Certificate of Completion']
                },
                {
                  tier: 'Fellowship Cohort',
                  price: '$2,400',
                  cadence: 'one-time',
                  desc: 'Weekly live code reviews, portfolio defense with Citadel & Jane Street alumni, and interview prep.',
                  badge: 'Most Popular',
                  features: ['1-on-1 Mentor Pairing', 'Prop Firm Interview Simulator', 'Live Trading Room Access', 'Direct Recruiter Introductions']
                }
              ]
            }
          },
          {
            id: 's-edu-footer',
            type: 'footer',
            name: 'Footer',
            variant: 'simple',
            styles: { paddingY: 'compact', background: '#080D1A' },
            content: {
              brandText: 'QUANTACADEMY TECHNOLOGIES',
              tagline: 'Rigorous engineering for financial markets.',
              copyright: '© 2026 QuantAcademy Ltd.',
              links: ['Syllabus Download', 'Enterprise Training', 'Terms & Refund Policy']
            }
          }
        ]
      }
    ]
  },

  // 6. Technology Company
  {
    id: 'tpl-tech-06',
    userId: 'system',
    name: 'Aetheris AI',
    slug: 'aetheris-ai',
    description: 'Neural infrastructure and decentralized edge compute orchestrating sovereign intelligence pipelines.',
    industry: 'Technology Company',
    thumbnail: 'tech',
    status: 'draft',
    createdAt: '2026-10-06T10:00:00Z',
    updatedAt: '2026-10-25T13:00:00Z',
    settings: {
      theme: {
        fontFamily: 'Plus Jakarta Sans',
        displayFont: 'Outfit',
        mode: 'dark',
        radius: 'md',
        colors: {
          primary: '#8B5CF6',
          secondary: '#3B82F6',
          accent: '#E5C378',
          background: '#070913',
          surface: '#10152B',
          text: '#F8F9FC',
          muted: '#8E99AF'
        }
      },
      seo: {
        title: 'Aetheris AI | Decentralized Neural Inference Engine',
        description: 'Deploy sub-millisecond LLM inference across hybrid clusters with cryptographic data privacy.',
        keywords: 'neural inference, decentralized compute, edge AI, model orchestration, private LLM'
      }
    },
    pages: [
      {
        id: 'p-tech-home',
        title: 'Home',
        slug: 'home',
        path: '/',
        isHomePage: true,
        sections: [
          {
            id: 's-tech-nav',
            type: 'navigation',
            name: 'Nav',
            variant: 'tech',
            styles: { paddingY: 'compact', background: '#070913' },
            content: {
              brandName: 'AETHERIS // AI',
              links: [
                { label: 'Infrastructure', href: '#infra' },
                { label: 'Benchmarks', href: '#benchmarks' },
                { label: 'Security & Enclaves', href: '#security' },
                { label: 'Documentation', href: '#docs' }
              ],
              ctaLabel: 'Request Cluster Access',
              ctaHref: '#access'
            }
          },
          {
            id: 's-tech-hero',
            type: 'hero',
            name: 'Core Hero',
            variant: 'split',
            styles: { paddingY: 'spacious', background: '#070913', alignment: 'left' },
            content: {
              kicker: 'Aetheris Engine v4.2 Release',
              title: 'Sub-Millisecond Neural Compute at Planetary Scale.',
              subtitle: 'Zero cold-start container spin-up, hardware-isolated secure enclaves, and autonomous model quantization.',
              primaryCta: 'Deploy First Cluster',
              secondaryCta: 'Read Whitepaper',
              badge: '99.999% SLA Guaranteed In SLA Tier'
            }
          },
          {
            id: 's-tech-features',
            type: 'features',
            name: 'Architecture Capabilities',
            variant: 'grid-3',
            styles: { paddingY: 'normal', background: '#10152B' },
            content: {
              heading: 'Built for High-Throughput Inference',
              subheading: 'Replace brittle GPU cluster orchestration with an autonomous, self-healing substrate.',
              items: [
                { title: 'Sub-5ms First Token Latency', desc: 'Predictive speculative decoding pipelines delivering human-instant text and audio tokens.' },
                { title: 'Hardware Secure Enclaves', desc: 'Zero data leakage with AMD SEV-SNP and NVIDIA H100 confidential computing integration.' },
                { title: 'Dynamic Multi-Model Routing', desc: 'Auto-fallback between fast reasoning models and deep verification engines on load spikes.' }
              ]
            }
          },
          {
            id: 's-tech-stats',
            type: 'stats',
            name: 'Global Mesh Statistics',
            variant: '3-col',
            styles: { paddingY: 'normal', background: '#070913' },
            content: {
              items: [
                { value: '4.8B', label: 'Tokens generated per hour across nodes' },
                { value: '62ms', label: 'Global 99th percentile end-to-end latency' },
                { value: '48', label: 'Autonomous low-latency edge regions' }
              ]
            }
          },
          {
            id: 's-tech-footer',
            type: 'footer',
            name: 'Footer',
            variant: 'simple',
            styles: { paddingY: 'compact', background: '#070913' },
            content: {
              brandText: 'AETHERIS TECHNOLOGIES INC.',
              tagline: 'Sovereign intelligence infrastructure.',
              copyright: '© 2026 Aetheris Technologies. SOC-2 Type II Certified.',
              links: ['Network Status', 'GitHub Repository', 'Compliance & GDPR']
            }
          }
        ]
      }
    ]
  },

  // 7. Real Estate
  {
    id: 'tpl-realestate-07',
    userId: 'system',
    name: 'Vanguard Estates',
    slug: 'vanguard-estates',
    description: 'Premier architectural broker representing iconic modernist estates, coastal sanctuaries, and private islands.',
    industry: 'Real Estate',
    thumbnail: 'realestate',
    status: 'draft',
    createdAt: '2026-10-07T11:00:00Z',
    updatedAt: '2026-10-21T15:00:00Z',
    settings: {
      theme: {
        fontFamily: 'Plus Jakarta Sans',
        displayFont: 'Outfit',
        mode: 'dark',
        radius: 'sm',
        colors: {
          primary: '#CBD5E1',
          secondary: '#94A3B8',
          accent: '#EAB308',
          background: '#0A0D14',
          surface: '#131926',
          text: '#F8FAFC',
          muted: '#8C98AC'
        }
      },
      seo: {
        title: 'Vanguard Estates | Private Architectural Properties',
        description: 'Discreet acquisition and sales of world-class architectural homes and historical estates.',
        keywords: 'luxury real estate, architectural homes, modern villas, private estates'
      }
    },
    pages: [
      {
        id: 'p-re-home',
        title: 'Home',
        slug: 'home',
        path: '/',
        isHomePage: true,
        sections: [
          {
            id: 's-re-nav',
            type: 'navigation',
            name: 'Nav',
            variant: 'clean',
            styles: { paddingY: 'compact', background: '#0A0D14' },
            content: {
              brandName: 'VANGUARD ESTATES',
              links: [
                { label: 'Active Residences', href: '#properties' },
                { label: 'Architectural Heritage', href: '#heritage' },
                { label: 'Private Off-Market', href: '#private' },
                { label: 'Advisory Team', href: '#advisory' }
              ],
              ctaLabel: 'Schedule Private Viewing',
              ctaHref: '#contact'
            }
          },
          {
            id: 's-re-hero',
            type: 'hero',
            name: 'Estates Hero',
            variant: 'split',
            styles: { paddingY: 'spacious', background: '#0A0D14', alignment: 'left' },
            content: {
              kicker: 'Global Architectural Brokerage · Geneva · Los Angeles · Tokyo',
              title: 'Rare Architectural Sanctuaries of Singular Distinction.',
              subtitle: 'We curate private acquisitions of the world’s most significant residential masterpieces with complete discretion.',
              primaryCta: 'View Curated Portfolios',
              secondaryCta: 'Request Private Vault Access',
              badge: '$1.4B in Closed Private Transactions in 2025'
            }
          },
          {
            id: 's-re-showcase',
            type: 'showcase',
            name: 'Featured Residences',
            variant: 'grid-3',
            styles: { paddingY: 'normal', background: '#131926' },
            content: {
              heading: 'Current Residences on Offer',
              subheading: 'Each property embodies exceptional architectural provenance and geographic rarity.',
              items: [
                { title: 'The Bel-Air Cantilever Villa', tag: '8 Beds · 11 Baths · 14,200 sq ft', price: '$34,500,000' },
                { title: 'Villa Solaria on Lake Como', tag: 'Historic 1928 Waterfront Estate · Private Dock', price: '€28,000,000' },
                { title: 'The Kyoto Cedar Sanctuary', tag: 'Contemporary Japanese Pavilion · 3 Acres', price: '¥3,200,000,000' }
              ]
            }
          },
          {
            id: 's-re-cta',
            type: 'cta',
            name: 'Discretion Banner',
            variant: 'banner',
            styles: { paddingY: 'normal', background: '#0A0D14', alignment: 'center' },
            content: {
              title: 'Looking for Unlisted Off-Market Acquisitions?',
              subtitle: 'Over 60% of our ultra-prime property transactions occur quietly off-market without public listing.',
              buttonText: 'Consult with Our Managing Partners',
              disclaimer: 'Verified proof of funds required prior to deed disclosure.'
            }
          },
          {
            id: 's-re-footer',
            type: 'footer',
            name: 'Footer',
            variant: 'simple',
            styles: { paddingY: 'compact', background: '#0A0D14' },
            content: {
              brandText: 'VANGUARD ESTATES GLOBAL',
              tagline: 'Mastery in architectural property advisory.',
              copyright: '© 2026 Vanguard Estates Inc. Equal Housing Opportunity.',
              links: ['Discreet Valuation', 'Global Offices', 'Buyer Protection Protocol']
            }
          }
        ]
      }
    ]
  },

  // 8. Digital Product Businesses
  {
    id: 'tpl-digital-08',
    userId: 'system',
    name: 'FlowCraft Studio',
    slug: 'flowcraft-studio',
    description: 'Battle-tested Figma UI design systems, icon libraries, and high-velocity frontend component starter kits.',
    industry: 'Digital Product',
    thumbnail: 'digital',
    status: 'draft',
    createdAt: '2026-10-08T13:00:00Z',
    updatedAt: '2026-10-24T12:00:00Z',
    settings: {
      theme: {
        fontFamily: 'Plus Jakarta Sans',
        displayFont: 'Outfit',
        mode: 'dark',
        radius: 'md',
        colors: {
          primary: '#38BDF8',
          secondary: '#818CF8',
          accent: '#FDE047',
          background: '#090B14',
          surface: '#12162A',
          text: '#F8FAFC',
          muted: '#8E99AF'
        }
      },
      seo: {
        title: 'FlowCraft Studio | Production Design Systems & Kits',
        description: 'Empowering product founders to launch world-class SaaS apps 10x faster with accessible Figma and React kits.',
        keywords: 'figma design system, react component library, saas ui kit, tailwind components'
      }
    },
    pages: [
      {
        id: 'p-dp-home',
        title: 'Home',
        slug: 'home',
        path: '/',
        isHomePage: true,
        sections: [
          {
            id: 's-dp-nav',
            type: 'navigation',
            name: 'Nav',
            variant: 'clean',
            styles: { paddingY: 'compact', background: '#090B14' },
            content: {
              brandName: 'FLOWCRAFT // STUDIO',
              links: [
                { label: 'Kits & Kits', href: '#kits' },
                { label: 'Interactive Sandbox', href: '#sandbox' },
                { label: 'Changelog', href: '#changelog' },
                { label: 'License Terms', href: '#license' }
              ],
              ctaLabel: 'Download Starter Free',
              ctaHref: '#download'
            }
          },
          {
            id: 's-dp-hero',
            type: 'hero',
            name: 'Product Hero',
            variant: 'centered',
            styles: { paddingY: 'spacious', background: '#090B14', alignment: 'center' },
            content: {
              kicker: 'Trusted by 14,000+ Designers and Indie Hackers',
              title: 'Design Systems Engineered for Real Ships.',
              subtitle: '1,400+ meticulously tuned Figma variables, auto-layout 5.0 components, and synchronized React Tailwind source code.',
              primaryCta: 'Get The All-Access Pass',
              secondaryCta: 'Preview in Figma Live',
              badge: 'Rated 4.96/5 by Product Hunt & Twitter Makers'
            }
          },
          {
            id: 's-dp-pricing',
            type: 'pricing',
            name: 'Bundle Pricing',
            variant: 'cards',
            styles: { paddingY: 'normal', background: '#12162A' },
            content: {
              heading: 'Simple Lifetime Licensing',
              subheading: 'Pay once, use on unlimited commercial and client projects forever.',
              items: [
                {
                  tier: 'Solo Maker',
                  price: '$129',
                  cadence: 'lifetime',
                  desc: 'Full Figma library, 60+ pre-built SaaS templates, and lifetime component updates.',
                  features: ['1,400+ Components', 'Figma Tokens & Variables Sync', 'Lifetime Free Updates', 'Single Developer License']
                },
                {
                  tier: 'Studio Team',
                  price: '$299',
                  cadence: 'lifetime',
                  desc: 'Everything in Solo plus React + Tailwind source repositories and team license.',
                  badge: 'Best Value',
                  features: ['Unlimited Team Members', 'React 19 & Tailwind v4 Source', 'Private GitHub Repo Access', 'Priority Support Channel']
                }
              ]
            }
          },
          {
            id: 's-dp-footer',
            type: 'footer',
            name: 'Footer',
            variant: 'simple',
            styles: { paddingY: 'compact', background: '#090B14' },
            content: {
              brandText: 'FLOWCRAFT DIGITAL SYSTEMS',
              tagline: 'High velocity design artifacts.',
              copyright: '© 2026 FlowCraft Studio. Built for creators.',
              links: ['Documentation', 'Affiliate Program', 'Terms of Use']
            }
          }
        ]
      }
    ]
  },

  // 9. Nonprofit Organization
  {
    id: 'tpl-nonprofit-09',
    userId: 'system',
    name: 'Verdant Horizon',
    slug: 'verdant-horizon',
    description: 'International ecological foundation restoring rainforest biodiversity corridors and indigenous sovereignty.',
    industry: 'Nonprofit Organization',
    thumbnail: 'nonprofit',
    status: 'draft',
    createdAt: '2026-10-09T08:00:00Z',
    updatedAt: '2026-10-23T11:00:00Z',
    settings: {
      theme: {
        fontFamily: 'Plus Jakarta Sans',
        displayFont: 'Outfit',
        mode: 'dark',
        radius: 'md',
        colors: {
          primary: '#34D399',
          secondary: '#10B981',
          accent: '#FDE68A',
          background: '#070E0B',
          surface: '#101F18',
          text: '#F3FBF7',
          muted: '#8AA294'
        }
      },
      seo: {
        title: 'Verdant Horizon | Biodiversity & Reforestation Alliance',
        description: 'Protecting 4 million acres of primary Amazonian canopy through indigenous guardianship and transparent satellite monitoring.',
        keywords: 'conservation, reforestation, biodiversity, climate action, environmental nonprofit'
      }
    },
    pages: [
      {
        id: 'p-np-home',
        title: 'Home',
        slug: 'home',
        path: '/',
        isHomePage: true,
        sections: [
          {
            id: 's-np-nav',
            type: 'navigation',
            name: 'Nav',
            variant: 'clean',
            styles: { paddingY: 'compact', background: '#070E0B' },
            content: {
              brandName: 'VERDANT HORIZON',
              links: [
                { label: 'Canopy Corridors', href: '#corridors' },
                { label: 'Satellite Transparency', href: '#satellite' },
                { label: 'Indigenous Guardians', href: '#guardians' },
                { label: 'Financial Audit', href: '#impact' }
              ],
              ctaLabel: 'Plant 100 Trees Today',
              ctaHref: '#donate'
            }
          },
          {
            id: 's-np-hero',
            type: 'hero',
            name: 'Forest Hero',
            variant: 'split',
            styles: { paddingY: 'spacious', background: '#070E0B', alignment: 'left' },
            content: {
              kicker: 'Independent 501(c)(3) Global Alliance',
              title: 'Restoring Earth’s Ancient Living Canopy.',
              subtitle: 'We empower indigenous guardians with satellite telemetry, legal deed protection, and direct endowment grants.',
              primaryCta: 'Donate to Guardianship Fund',
              secondaryCta: 'Explore Live Forest Telemetry',
              badge: '94 Cents of Every Dollar Deployed Directly to Field Operations'
            }
          },
          {
            id: 's-np-stats',
            type: 'stats',
            name: 'Impact Counter',
            variant: '3-col',
            styles: { paddingY: 'normal', background: '#101F18' },
            content: {
              items: [
                { value: '3,840,000', label: 'Acres of primary forest under permanent legal trust' },
                { value: '18,200', label: 'Indigenous rangers trained in drone aerial monitoring' },
                { value: '100%', label: 'Audited annual reports with public ledger verifiability' }
              ]
            }
          },
          {
            id: 's-np-footer',
            type: 'footer',
            name: 'Footer',
            variant: 'simple',
            styles: { paddingY: 'compact', background: '#070E0B' },
            content: {
              brandText: 'VERDANT HORIZON FOUNDATION',
              tagline: 'Defending living systems for seven generations forward.',
              copyright: '© 2026 Verdant Horizon Alliance. All gifts tax-deductible.',
              links: ['Charity Navigator 4-Star Audit', 'Whistleblower Hotline', 'Privacy & Transparency']
            }
          }
        ]
      }
    ]
  },

  // 10. Travel Agency
  {
    id: 'tpl-travel-10',
    userId: 'system',
    name: 'Odyssey Private Expeditions',
    slug: 'odyssey-expeditions',
    description: 'Bespoke polar expeditions, remote desert traverses, and chartered deep-ocean scientific voyages.',
    industry: 'Travel Agency',
    thumbnail: 'travel',
    status: 'draft',
    createdAt: '2026-10-10T15:00:00Z',
    updatedAt: '2026-10-25T17:00:00Z',
    settings: {
      theme: {
        fontFamily: 'Plus Jakarta Sans',
        displayFont: 'Outfit',
        mode: 'dark',
        radius: 'none',
        colors: {
          primary: '#38BDF8',
          secondary: '#60A5FA',
          accent: '#F3E5AB',
          background: '#080E18',
          surface: '#111D30',
          text: '#F8FAFC',
          muted: '#8AA0C0'
        }
      },
      seo: {
        title: 'Odyssey | Bespoke Ultra-Luxury Remote Expeditions',
        description: 'Small-ship polar voyages, private helicopter expeditions to Bhutan, and secluded African wilderness camps.',
        keywords: 'luxury travel, bespoke expeditions, antarctica expedition, private safari, luxury charter'
      }
    },
    pages: [
      {
        id: 'p-tr-home',
        title: 'Home',
        slug: 'home',
        path: '/',
        isHomePage: true,
        sections: [
          {
            id: 's-tr-nav',
            type: 'navigation',
            name: 'Nav',
            variant: 'clean',
            styles: { paddingY: 'compact', background: '#080E18' },
            content: {
              brandName: 'ODYSSEY EXPEDITIONS',
              links: [
                { label: 'Polar Journeys', href: '#polar' },
                { label: 'Desert Traverses', href: '#desert' },
                { label: 'Vessel Fleet', href: '#fleet' },
                { label: 'Private Charter', href: '#charter' }
              ],
              ctaLabel: 'Consult Expedition Planner',
              ctaHref: '#inquire'
            }
          },
          {
            id: 's-tr-hero',
            type: 'hero',
            name: 'Odyssey Hero',
            variant: 'split',
            styles: { paddingY: 'spacious', background: '#080E18', alignment: 'left' },
            content: {
              kicker: 'Curated Voyages for Deliberate Explorers',
              title: 'Beyond the Edges of the Known World.',
              subtitle: 'Custom polar sailing expeditions, luxury desert sanctuaries, and naturalist-led private charters across seven continents.',
              primaryCta: 'Explore 2027 Calendar',
              secondaryCta: 'Order Leatherbound Atlas',
              badge: 'Exclusive Maximum of 12 Guests Per Expedition'
            }
          },
          {
            id: 's-tr-showcase',
            type: 'showcase',
            name: 'Upcoming Expeditions',
            variant: 'grid-3',
            styles: { paddingY: 'normal', background: '#111D30' },
            content: {
              heading: 'Featured Itineraries 2027',
              subheading: 'Each journey includes full scientific staff, private aviation, and luxury wilderness encampments.',
              items: [
                { title: 'The Weddell Sea Deep Polar Pass', tag: '18 Days · Antarctica via Superyacht Icebreaker', price: 'From $42,000' },
                { title: 'Empty Quarter Starlight Caravan', tag: '9 Days · Oman & Rub al Khali Luxury Mobile Camp', price: 'From $19,500' },
                { title: 'Kamchatka Volcano Heli-Traverse', tag: '12 Days · Pristine Wild Rivers & Hot Springs', price: 'From $27,000' }
              ]
            }
          },
          {
            id: 's-tr-footer',
            type: 'footer',
            name: 'Footer',
            variant: 'simple',
            styles: { paddingY: 'compact', background: '#080E18' },
            content: {
              brandText: 'ODYSSEY PRIVATE EXPEDITIONS LTD',
              tagline: 'Untamed landscapes navigated with utmost refinement.',
              copyright: '© 2026 Odyssey Expeditions. Licensed ATOL & IATA Member.',
              links: ['Conservation Pledge', 'Expedition Vessels', 'Concierge Booking Desk']
            }
          }
        ]
      }
    ]
  }
];

export const SUBSCRIPTION_TIERS = [
  {
    id: 'free',
    name: 'Free Starter',
    priceMonthly: 0,
    priceAnnual: 0,
    description: 'Perfect for exploring the AI website builder and test-driving designs.',
    features: [
      '1 active published website',
      '3 AI site generation credits / month',
      'Full drag-and-drop structural editor',
      'Standard templates gallery access',
      'Nexora subdomain (name.nexorasites.com)',
      'Community forum support'
    ],
    limits: {
      websites: 1,
      aiCredits: 3,
      customDomains: 0,
      codeExport: false,
      analytics: false,
      prioritySupport: false
    }
  },
  {
    id: 'creator',
    name: 'Creator Pro',
    priceMonthly: 19,
    priceAnnual: 15,
    badge: 'Popular',
    description: 'For entrepreneurs, creators, and freelancers who need custom domains and clean code export.',
    features: [
      '5 active published websites',
      '50 AI site generation credits / month',
      'Full clean HTML/CSS/ZIP export',
      'Connect custom domain with SSL',
      'All 10 premium starter templates',
      'Remove Nexora branding badge',
      'Email support within 24 hours'
    ],
    limits: {
      websites: 5,
      aiCredits: 50,
      customDomains: 3,
      codeExport: true,
      analytics: true,
      prioritySupport: false
    }
  },
  {
    id: 'business',
    name: 'Business Growth',
    priceMonthly: 49,
    priceAnnual: 39,
    description: 'For growing businesses requiring multi-page sites, high-volume AI tuning, and analytics.',
    features: [
      '20 active published websites',
      '250 AI site generation credits / month',
      'Full clean HTML/CSS/ZIP export',
      'Unlimited custom domains',
      'SEO audit & schema auto-generator',
      'Form submissions database & webhooks',
      'Priority 4-hour technical support'
    ],
    limits: {
      websites: 20,
      aiCredits: 250,
      customDomains: 10,
      codeExport: true,
      analytics: true,
      prioritySupport: true
    }
  },
  {
    id: 'agency',
    name: 'Agency Studio',
    priceMonthly: 129,
    priceAnnual: 99,
    badge: 'Enterprise',
    description: 'For digital agencies, studios, and teams managing client portfolios at scale.',
    features: [
      'Unlimited published websites',
      '1,000 AI site generation credits / month',
      'Client white-label editor branding',
      'Team collaboration & audit logs',
      'Direct API access for automated generation',
      'Dedicated account engineer & SLAs'
    ],
    limits: {
      websites: 999,
      aiCredits: 1000,
      customDomains: 999,
      codeExport: true,
      analytics: true,
      prioritySupport: true
    }
  }
];

export const TEMPLATE_CATEGORY_PRESETS = [
  {
    id: 'business',
    name: 'Businesses',
    description: 'Corporate technology, advisory, enterprise SaaS & hospitality sites',
    samplePrompt: 'A cutting-edge neural computing infrastructure platform for autonomous enterprise workflows',
    templateId: 'tpl-tech-06'
  },
  {
    id: 'portfolio',
    name: 'Portfolios',
    description: 'Minimalist architecture, spatial design, and creative monographs',
    samplePrompt: 'Architectural portfolio for a spatial designer crafting monolithic stone pavilions',
    templateId: 'tpl-portfolio-04'
  },
  {
    id: 'store',
    name: 'Online Stores',
    description: 'High-fashion ateliers, botanical skincare rituals & luxury commerce',
    samplePrompt: 'Luxury botanical skincare apothecary featuring bio-fermented peptide elixirs',
    templateId: 'tpl-beauty-02'
  },
  {
    id: 'landing',
    name: 'Landing Pages',
    description: 'Digital software toolkits, product launches & foundation waitlists',
    samplePrompt: 'High-velocity design systems and React component toolkit for startup founders',
    templateId: 'tpl-digital-08'
  }
];
