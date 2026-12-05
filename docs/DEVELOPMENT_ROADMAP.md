# CampusFlow — Development Roadmap

## Phase 01 — Architecture and foundation ✅ (this phase)

- Vite + React 18 + TypeScript (strict) project
- Tailwind design tokens + UI primitive library
- Public layout + ERP admin shell (grouped sidebar, breadcrumbs, org switcher)
- Full route map with honest placeholders
- Shared domain types, Zod schemas, integer-sen money utilities
- Firebase client/server boundaries with env validation (no live creds required)
- Vercel config (SPA rewrite excluding `/api`), Firestore rules baseline
- ESLint, Vitest, production build — all passing
- Documentation set

## Phase 02 — Authentication, Firestore security, trusted backend

- Firebase Auth (email/password + anonymous for guest orders)
- Role-based membership model and full security rules
- Firestore composite indexes; Admin SDK in serverless functions
- Route guards for `/admin/*`; real OrganizationSwitcher/UserMenu

## Phase 03 — Storefront, cart, checkout

- Campaign discovery and product pages; variants and customization
- Cart with stock awareness; atomic checkout transaction
- Order confirmation with reference + tracking link

## Phase 04 — Admin operations

- Campaign and product CRUD; inventory management
- Order table operations (TanStack Table), payment verification
- Overview KPIs, organization settings and members

## Phase 05 — Fulfillment, collection, analytics

- Preparation pipeline (status workflow)
- QR collection desk with duplicate prevention
- Public order tracking page; sales analytics (Recharts)

## Phase 06 — ILMU Order Intelligence

- ILMU API integration via `AiProvider`; deterministic fallback parser
- WhatsApp message extraction → review table → admin approval → order creation
- Duplicate/amendment/ambiguity detection

## Phase 07 — Judge demonstration environment

- Isolated per-session demo orgs, seeded data, guided flow
- Judge journey: order → admin view → payment → fulfillment → collection → KPIs

## Phase 08 — UI/UX refinement and accessibility

- Audit against the design system; keyboard/a11y pass; polish empty/loading/error states

## Phase 09 — E2E testing, deployment, pilot preparation

- Playwright end-to-end suites; production deployment; pilot checklist
