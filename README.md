# CampusFlow

**Intelligent Campus Commerce & Operations** — the ordering platform that replaces
WhatsApp-group order chaos for university clubs, societies and student entrepreneurs
with a real-time storefront, an administrative ERP, reliable inventory and payments,
and ILMU-powered Order Intelligence.

Built for the ILMUcode: Jom Bina Hackathon by YTL AI Labs.

## The Problem

University clubs run temporary sales campaigns — food fundraisers, merch drops,
event tickets — and collect orders through WhatsApp groups. That means duplicate
order numbers, missed messages, wrong quantities, manual stock counts, unverified
payments, and no consolidated record of anything.

## The Solution

A centralized, real-time platform with two sides sharing one authoritative database:

- **Students** browse campaigns, pick variants and customizations, and check out as
  guests — no account needed. They get a live tracking page and a collection QR code.
- **Club administrators** get a full ERP: campaigns, products, orders, inventory,
  payments, fulfillment, QR collection, analytics and AI-assisted order migration —
  all role-gated and backed by atomic Firestore transactions.

## Screenshots

**Student storefront**

| | |
|---|---|
| ![Homepage](docs/screenshots/home.png) | ![Campaigns](docs/screenshots/campaigns.png) |
| *Homepage with live campaigns* | *Campaign directory* |
| ![Storefront](docs/screenshots/storefront.png) | ![Product customization](docs/screenshots/product.png) |
| *Campaign storefront* | *Variants and customizations* |
| ![Confirmation](docs/screenshots/confirmation.png) | |
| *Order confirmation with QR* | |

**Administrator ERP** *(showcase demo data)*

| | |
|---|---|
| ![ERP Overview](docs/screenshots/erp-1.png) | ![ERP Orders](docs/screenshots/erp-2.png) |
| *Overview dashboard with live KPIs* | *Orders management* |
| ![ERP Fulfillment](docs/screenshots/erp-3.png) | ![ERP Analytics](docs/screenshots/erp-4.png) |
| *Fulfillment workspace* | *Analytics* |

**Mobile (390px)**

| | | |
|---|---|---|
| ![Mobile home](docs/screenshots/mobile-home.png) | ![Mobile storefront](docs/screenshots/mobile-storefront.png) | ![Mobile tracking](docs/screenshots/mobile-tracking.png) |
| *Homepage* | *Storefront* | *Order tracking* |

## System Flow

```
STUDENT SIDE                                ADMIN SIDE (ERP)
────────────────                            ────────────────
Home / Campaigns (public discovery)         Sign in (Firebase Auth, role-gated)
  → Campaign storefront                     → Overview dashboard (live KPIs, charts)
    → Product + variant + customization     → Campaigns (create, edit, publish, share)
    → Cart (persistent, one campaign)       → Products (variants, prices, stock)
    → Guest checkout (anonymous auth)       → Orders (filters, detail drawer, CSV)
  → Order confirmed (reference + QR)        → Payments (verify cash/transfer/QR)
  → Track order (token-authorized)          → Fulfillment (aggregated prep, batch ops)
    → timeline + collection code            → Collection (scan QR / enter code → confirm)
                                            → Inventory (atomic adjustments + audit)
        ┌──────────────────────────────────→ Analytics (trends, rankings, export)
        │  every action updates BOTH sides ← Settings (org profile, memberships)
        │
        └── Order Intelligence (flagship)
            Paste messy WhatsApp orders → ILMU (ilmu-mini-v3.3) or deterministic
            fallback extracts structured rows → review table (duplicates,
            amendments, ambiguity flagged) → admin approves → transactional
            import through the same checkout logic
```

Both sides read and write the same Firestore documents: a student checkout appears
instantly in the ERP; an admin payment verification updates the student's tracking
page; a cancellation restores inventory exactly once.

## Main Features

- **Guest ordering** with anonymous authentication — no accounts for students
- **Transaction-safe checkout** — server-side prices, atomic stock reservation,
  unique references, idempotent retries
- **Live ERP** — 11 modules, 20s polling, real records (no hardcoded metrics)
- **QR collection** — hashed credentials, scan-or-enter, duplicate rejection
- **Order Intelligence** — live ILMU extraction + review-before-import
- **Interactive judge demo** — isolated per-session workspaces at `/demo`

## Verified Test Results (actual, by tier)

| Tier | Result |
|---|---|
| Unit (Vitest) | 51/51 |
| Security rules (emulator) | 8/8 |
| Service integration (emulator) | 22/22 |
| Browser E2E (Playwright/Chromium) | 9/9 |
| Live ILMU inference | verified (ilmu-mini-v3.3) |
| Live production cloud | pending owner's final smoke test |

## Tech Stack

React 18 · Vite 5 · TypeScript (strict) · Tailwind CSS · React Router 6 · Zod ·
Firebase (Auth + Firestore + Admin SDK) · Vercel serverless (single API gateway) ·
ILMU API (server-side) · Playwright · Recharts.

## Setup

```bash
npm ci            # reproducible install
npm run dev       # development server (with a local API proxy)
```

Copy `.env.example` → `.env.local` and fill in the values — exact steps in
`docs/FIREBASE_SETUP.md`. To run with emulators and seeded demo data, see the same
document §4.

## Deployment

- **Vercel (preferred)**: `docs/VERCEL_DEPLOYMENT.md` — full env var list and steps.
  The API deploys as a single gateway function (Hobby-plan compatible).
- **Railway (backup)**: `railway.json` + `railway-server.mjs` committed — one service
  serves the SPA and the same API.

## Administrator Access

The public site is student-facing only — there is no admin link in the public
navigation. Administrators navigate directly to **`/login`** (or `/admin`, which
redirects to login) and sign in with their provisioned account. Access is granted
only through the trusted provisioning process (`docs/FIREBASE_SETUP.md` §5) — never
by public registration.

## Judge Demo

Open **`/demo`** → "Launch demo workspace" → an isolated, session-scoped ERP +
storefront with fictional labeled data. Walkthrough: `docs/JUDGE_TESTING_GUIDE.md`.

## Documentation

| Document | Contents |
|---|---|
| `docs/PROJECT_SPECIFICATION.md` | problem, users, phases |
| `docs/ARCHITECTURE.md` | structure and key decisions |
| `docs/DATA_MODEL.md` | Firestore collections, lifecycle, indexes |
| `docs/SECURITY.md` | multi-tenant isolation, secrets, privacy |
| `docs/API_REFERENCE.md` | all endpoints, request/response formats |
| `docs/PERMISSIONS_MATRIX.md` | roles and enforcement points |
| `docs/DESIGN_SYSTEM.md` | tokens and component inventory |
| `docs/CHECKOUT_FLOW.md` | the transactional order flow diagram |
| `docs/AI_INTEGRATION.md` | Order Intelligence design |
| `docs/JUDGE_TESTING_GUIDE.md` | 10-minute judge walkthrough |
| `docs/DEMO_ARCHITECTURE.md` | sandbox isolation details |
| `docs/DATABASE_SEEDING.md` | emulator + production showcase seeding |
| `docs/VERCEL_DEPLOYMENT.md` | deployment steps + Railway backup |
| `docs/PRODUCTION_READINESS.md` | verified-vs-pending matrix |
| `docs/RELEASE_CHECKLIST.md` | deploy-day order |
| `docs/REAL_USER_PILOT.md` | pilot procedure + measurement template |
| `docs/TEST_RESULTS.md` | actual results by tier |
| `docs/KNOWN_LIMITATIONS.md` | what is incomplete and why |
| `docs/THIRD_PARTY_CREDITS.md` | dependency attribution |
| `AGENTS.md` | constraints for future development sessions |

## Integrity

No fabricated testimonials, adoption statistics or impact claims appear anywhere in
this repository. Demo data is fictional and labeled. Unimplemented features are never
presented as complete.
