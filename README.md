# NEXORA SiteForge™

**AI-Powered Website-Building SaaS Platform**  
*Part of the Nexora Technology Ecosystem*  
*Mission: "Imagine It. Forge It. Launch It."*

---

## Overview

NEXORA SiteForge™ is a production-grade SaaS application designed to empower individuals, entrepreneurs, creators, small businesses, and organizations to describe their vision and forge responsive, editable, production-ready websites without knowing how to code.

Unlike AI tools that only output static screenshots or uneditable raw code, SiteForge compiles validated, responsive component trees that you can customize in a live drag-and-drop editor and export as clean, standalone HTML packages with zero dependencies.

---

## System Architecture

```
┌────────────────────────────────────────────────────────────────────────┐
│                          NEXORA SiteForge™                             │
├──────────────────────────────────┬─────────────────────────────────────┤
│ Frontend (React 19 + TypeScript) │ Backend (Node.js + Express)         │
│ • Universal Design Constitution  │ • Server-side Gemini 3.8 Flash SDK  │
│ • 3-Zone Header Contract         │ • Cryptographic Per-User Auth       │
│ • Live Responsive Canvas (375px, │ • JSON Database Store & Sessions    │
│   768px, 1200px)                 │ • Strict Schema Validation & Filter │
│ • Direct Inline Text Editing     │ • Zero-eval Safe Export Engine      │
│ • Section Reordering & History   │ • Comprehensive Audit Trail Logs    │
│ • 10 Industry Starter Templates  │ • Rate Limiting & Denial Guard      │
└──────────────────────────────────┴─────────────────────────────────────┘
```

---

## Features

1. **Luxurious, Futuristic Interface**
   - Midnight navy (`#080B16`) and deep violet backgrounds.
   - Champagne-gold (`#D4AF37`) accents and lavender gradients.
   - Abstract constellation and architectural spark brand mark.
   - Zero-pill metadata discipline and balanced typography (`Plus Jakarta Sans` + `Outfit`).

2. **Server-Side AI Website Generator**
   - Natural language inputs: Business Name, Description, Industry, Design Style, Palette, and Target Pages.
   - Powered by `@google/genai` (Gemini 3.8 Flash) via server-side endpoints.
   - Deterministic domain fallback engine guaranteeing 100% reliability even if external APIs face quota restrictions.
   - Strict output schema validation: zero arbitrary AI script execution.

3. **Drag-and-Drop Responsive Editor**
   - **Left Sidebar**: Multi-page manager, 8 reusable validated component blocks, typography pairings, color palette swatches, and navigation links.
   - **Center Canvas**: Fluid responsive viewport frames for Desktop (`1200px`), Tablet (`768px`), and Mobile (`375px`). Direct inline text editing on all headings, paragraphs, and buttons.
   - **Floating Action Bar**: Move Up, Move Down, Duplicate, Settings, and Delete on every section.
   - **Right Sidebar**: Contextual properties panel for typography, alignment, vertical padding, and surface backgrounds.
   - **Undo & Redo**: 20-step history stack with keyboard shortcuts (`Ctrl+Z`, `Ctrl+Y`, `Ctrl+S`).
   - **Continuous Autosave**: Background synchronization with server persistence and audit logs.

4. **10 Polished Starter Templates**
   - **Fashion Boutique**: *Maison Aethel* (Parisian atelier couture)
   - **Beauty Brand**: *Lumière Botanica* (Bio-fermented cellular skincare)
   - **Restaurant & Dining**: *Osteria Vetro* (Open-hearth Italian dining)
   - **Personal Portfolio**: *Elena Rostova* (Architectural & spatial design)
   - **Online Education**: *QuantAcademy* (Quantitative finance & ML)
   - **Technology Company**: *Aetheris AI* (Neural edge inference platform)
   - **Real Estate**: *Vanguard Estates* (Prime architectural residences)
   - **Digital Product**: *FlowCraft Studio* (Production Figma & React kits)
   - **Nonprofit Organization**: *Verdant Horizon* (Canopy conservation alliance)
   - **Travel Agency**: *Odyssey Expeditions* (Bespoke polar & desert voyages)

5. **Customer Dashboard**
   - Project list with search, industry filtering, last edited timestamps, and thumbnail previews.
   - Project actions: Edit, Live Preview, Duplicate, Export ZIP, and Delete.
   - Deletion safety confirmation modal requiring explicit project name typing.
   - Account audit trail displaying security and workspace logs.
   - Demo role switcher (Free Starter, Creator Pro, Agency Admin).

6. **Publishing & Code Export**
   - Standalone semantic HTML5 page generation for all pages.
   - In-browser ZIP packaging via JSZip for 1-click download.
   - Ready to drop into Vercel, Netlify, Cloudflare Pages, or GitHub Pages.

---

## Status: Functional vs. Simulated

| Feature | Implementation Status | Notes |
| :--- | :--- | :--- |
| **AI Website Generation** | **Fully Functional** | Server-side Gemini 3.8 Flash SDK integration with strict schema validation + domain fallback |
| **Drag & Drop Editor** | **Fully Functional** | Live inline editing, reordering, duplicate, delete, undo/redo, responsive frame preview |
| **HTML / ZIP Export** | **Fully Functional** | In-browser JSZip generation, semantic standalone HTML5, download package |
| **Authentication & Auth** | **Fully Functional** | Per-user isolation, user switching, project access control |
| **Database Persistence** | **Fully Functional** | File-backed JSON store with audit logs and auto-persistence |
| **10 Starter Templates** | **Fully Functional** | Multi-page templates with full copy and styling |
| **Subscription Billing** | **Sandbox / Simulated** | Tier entitlement switching and quota tracking without charging credit cards |
| **Custom Domain DNS** | **Sandbox / Simulated** | Domain name verification workflow simulation |

---

## Environment Variables (`.env.example`)

```bash
# GEMINI_API_KEY: Injected by AI Studio runtime secrets
GEMINI_API_KEY="YOUR_GEMINI_API_KEY"

# APP_URL: Current service URL
APP_URL="https://ais-dev-qfhsykfjj6anxdzudzfode-867660253158.us-east1.run.app"

# PORT: Server listening port (default: 3000)
PORT=3000
```

---

## Running the Application

### 1. Development Mode
```bash
npm run dev
```
Starts the full-stack Express server on `http://localhost:3000` with Vite middleware mounted.

### 2. Automated Test Suite
```bash
npm run test
```
Executes the comprehensive system test suite covering:
- Database initialization
- All 10 industry starter templates
- Per-user project isolation & cross-user access denial
- Project CRUD (Create, Read, Update, Duplicate, Delete)
- Standalone HTML bundle generation & safety checks
- AI generator schema validation
- Audit logging verification

### 3. Production Build
```bash
npm run build
npm start
```

---

## Security & Best Practices

1. **Per-User Isolation**: Project operations explicitly verify `req.headers['x-user-id']`. Cross-user access returns `404/403` denied.
2. **Input Sanitization**: Section contents are escaped using `escapeHtml()` during HTML export to eliminate cross-site scripting risks.
3. **No Arbitrary Code Execution**: The AI generator returns validated JSON schemas. No unvetted executable code is injected into the client runtime.
4. **Rate Limiting**: Server-side rate limiter guards `/api/forge/generate` to prevent abuse.
5. **Audit Logs**: Project creations, saves, duplicates, deletions, and logins are logged with IP addresses and timestamps.
