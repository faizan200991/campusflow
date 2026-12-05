# CampusFlow

**Intelligent Campus Commerce & Operations** — a centralized platform that replaces
WhatsApp-group order chaos for university clubs, societies and student entrepreneurs
with a real-time storefront, an administrative ERP, reliable inventory/payments,
and ILMU-powered Order Intelligence.

Built for the ILMUcode: Jom Bina Hackathon by YTL AI Labs.

## Status

**Phase 01 (Architecture & Foundation) complete.** Current capabilities:

- Public storefront shell and admin ERP shell with full navigation
- Design system + reusable UI components
- Shared domain contracts (types, Zod schemas, integer-sen money utilities)
- Firebase integration boundaries with environment validation
- Lint, type-check, unit tests and production build all passing

Feature pages render clearly labeled placeholders — see
`docs/IMPLEMENTATION_STATUS.md` for exactly what is and isn't built.

## Tech Stack

React 18 · Vite 5 · TypeScript (strict) · Tailwind CSS · React Router 6 · Zod ·
Firebase (Auth + Firestore + Admin SDK) · Vercel serverless API · ILMU API
(server-side only) · Vitest · Lucide icons.

## Getting Started

```bash
npm install       # applies a rollup WASM patch only if the OS blocks the native binary
npm run dev       # start development server
```

Copy `.env.example` → `.env.local` and fill in Firebase/ILMU credentials when
starting Phase 02. The Phase 01 app runs without any credentials.

### Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Vite dev server |
| `npm run build` | Type-check + production build |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript project check |
| `npm test` | Vitest unit tests |

## Project Layout

See `docs/ARCHITECTURE.md` for the full structure and decisions. Highlights:

- `src/` — React application (layouts, features, UI components, app shell)
- `shared/` — domain types, Zod schemas, money utilities (client + server)
- `api/` — Vercel serverless functions (never expose secrets to the browser)
- `server/` — server-side boundaries (env validation, AI provider abstraction)
- `docs/` — specification, architecture, data model, security, roadmap, status
- `AGENTS.md` — constraints and conventions for future development sessions

## Documentation Index

- `docs/PROJECT_SPECIFICATION.md` — problem, users, phases
- `docs/ARCHITECTURE.md` — structure and key decisions
- `docs/DATA_MODEL.md` — Firestore collections, lifecycle, indexes
- `docs/SECURITY.md` — multi-tenant isolation, secrets, privacy
- `docs/DESIGN_SYSTEM.md` — tokens and component inventory
- `docs/DEVELOPMENT_ROADMAP.md` — Phase 01–09 plan
- `docs/TESTING_STRATEGY.md` — test layers and conventions
- `docs/AI_INTEGRATION.md` — Order Intelligence design (Phase 06)
- `docs/HACKATHON_COMPLIANCE.md` — competition requirements mapping
- `docs/THIRD_PARTY_CREDITS.md` — dependency attribution
- `docs/IMPLEMENTATION_STATUS.md` — completed vs planned vs unresolved

## Integrity

This repository contains no fabricated testimonials, adoption statistics or impact
claims. Unimplemented features are never presented as complete. All monetary logic
uses integer Malaysian sen.
