# CampusFlow

**Intelligent Campus Commerce & Operations** — a centralized platform that replaces
WhatsApp-group order chaos for university clubs, societies and student entrepreneurs
with a real-time storefront, an administrative ERP, reliable inventory/payments,
and ILMU-powered Order Intelligence.

Built for the ILMUcode: Jom Bina Hackathon by YTL AI Labs.

## Status

**Phase 09 (Release readiness) complete — ready for deployment.** All 11 ERP modules functional. Current capabilities:

- Administrator authentication (email/password, reset, sessions) + anonymous guest identity
- Multi-organization membership model with role-based access control (owner/manager/staff)
- Protected admin routes, functional organization switcher and user menu
- Default-deny multi-tenant Firestore security rules (emulator-tested)
- Trusted serverless API: atomic checkout with server-side pricing, inventory
  reservation, payment verification, QR collection credentials, idempotency
- Firebase emulators + seed/provisioning scripts; local API dev server
- Public storefront: campaign discovery, WhatsApp-shareable shop pages, product
  variants/customizations, persistent cart, guest checkout, order confirmation,
  token-authorized order tracking with scannable QR collection codes
- Administrative ERP: overview dashboard with real KPIs and charts, campaign
  management with publish/WhatsApp sharing, product/variant management, order
  operations (filters, detail drawer, valid status transitions, CSV export),
  inventory adjustments with audit trail, payment queues, settings
- Fulfillment workspace: consolidated preparation quantities, batch status
  advances with per-order failure reporting, printable packing lists
- Collection desk: camera QR scanning + manual entry, preview-then-confirm,
  duplicate rejection, history
- Analytics: org-wide scoped aggregations, trends, demand rankings, campaign
  comparison, CSV/print
- Order Intelligence: ILMU-powered (ilmu-mini-v3.3, live-verified) or deterministic
  fallback WhatsApp extraction with a 5-stage review workflow and secure transactional import
- Interactive judge demo: isolated per-session workspaces with fictional labeled campaigns,
  real storefront + ERP walkthrough, self-service cleanup (/demo)
- ERP editing: campaigns, products (variants/prices/active) and organization profile
  are editable from the admin UI with role enforcement and snapshot preservation
- AI usage controls: persistent server-side extraction counters, demo-session live-AI
  quota (3/session) with clearly labeled fallback, DEMO_DISABLE_LIVE_AI config
- Single-function API gateway (Vercel Hobby compatible) + full Railway backup config
- 90 tests: 51 unit + 30 emulator (8 rules, 22 integration) + 9 browser E2E (Playwright)

See `docs/FIREBASE_SETUP.md` for exact configuration steps, `docs/STOREFRONT_USER_GUIDE.md`
for the student ordering flow, and `docs/TEST_RESULTS.md` for the verified-vs-unverified matrix.

Feature pages render clearly labeled placeholders — see
`docs/IMPLEMENTATION_STATUS.md` for exactly what is and isn't built.

## Tech Stack

React 18 · Vite 5 · TypeScript (strict) · Tailwind CSS · React Router 6 · Zod ·
Firebase (Auth + Firestore + Admin SDK) · Vercel serverless API · ILMU API
(server-side only) · Vitest · Lucide icons.

## Getting Started

```bash
npm ci            # reproducible install (.npmrc applies a rollup WASM patch only if the OS blocks the native binary)
npm run dev       # start development server
```

**Deployment:** see `docs/VERCEL_DEPLOYMENT.md` (preferred) and the committed
`railway.json` backup. Judge demo: `docs/JUDGE_TESTING_GUIDE.md`.

Copy `.env.example` → `.env.local` and fill in the Firebase credentials — exact steps in
`docs/FIREBASE_SETUP.md`.

### Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Vite dev server |
| `npm run build` | Type-check + production build |
| `npm run preview` | Serve the production build locally |
| `npm run lint` | ESLint |
| `npm run typecheck` | TypeScript project check |
| `npm test` | Unit tests (no emulator needed) |
| `npm run test:rules` | Firestore security rules tests (emulator required) |
| `npm run test:integration` | Order-transaction integration tests (emulator required) |
| `npm run emulators` | Start Firebase Auth+Firestore emulators |
| `npm run api:dev` | Local API server (:3001; Vite proxies /api) |
| `npm run seed` | Seed fictional demo data (emulator only) |
| `npm run provision-owner` | Trusted first-owner provisioning |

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
