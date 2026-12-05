# CampusFlow — Implementation Status

Last updated: Phase 02 completion (2026-12-05).

## ✅ Completed (Phase 01)

- Vite + React 18 + TypeScript strict project; installs and builds cleanly
- Tailwind design tokens + UI primitive library
- Public layout + ERP admin shell (grouped sidebar, breadcrumbs, org switcher)
- Full route map with honest placeholders
- Shared domain types, Zod schemas, integer-sen money utilities
- Firebase client/server boundaries with env validation
- Vercel config, Firestore rules baseline, ESLint/Vitest/build passing

## ✅ Completed (Phase 02)

- **Firebase Authentication (emulator-verified):** email/password admin sign-in,
  sign-out, password reset, persistent sessions, friendly error mapping
- **Anonymous authentication** designed for guest ordering (provider enables via console;
  verified through rules tests and service contracts)
- **Auth infrastructure:** AuthProvider, useAuth, useAuthContext (server-verified),
  useOrganizationSession, ProtectedRoute with sanitized return-path redirect
  (open-redirect guarded), permission-based access-denied states
- **Functional OrganizationSwitcher** (server-verified memberships, localStorage
  preference with re-validation) and real UserMenu with sign-out
- **Firebase Admin SDK** (server-only): single init, escaped-newline private key
  handling, emulator support, project-id cross-validation
- **Trusted API middleware:** token verification, membership/permission checks,
  Zod body validation, structured responses, request limits, rate limiting,
  safe error mapping (no stack traces in production)
- **Firestore security rules (multi-tenant, default-deny):** published-campaign-only
  public reads, member-scoped data, no client writes to memberships/pricing/inventory/
  order statuses, demo isolation hooks — 8 emulator rules tests passing
- **Trusted backend services:** campaigns, products+inventory, orders (atomic
  transactions with server-side pricing, immutable snapshots, stock reservation),
  payment verification, collection confirmation (SHA-256 credential), fulfillment
  transitions
- **API endpoints:** `/api/health`, `/api/auth/context`, `/api/campaigns`,
  `/api/products`, `/api/orders` (create/cancel/verify-payment/update-fulfillment/
  confirm-collection)
- **Local API dev server** (`npm run api:dev`) + Vite proxy (Vercel handlers can't run
  under plain Vite); `/api` never intercepted by the SPA fallback
- **Idempotency:** (uid, key)-scoped records written transactionally with the order
- **Status model:** explicit fulfillment (pending→confirmed→preparing→ready→collected,
  cancel from pending/confirmed) and payment (unpaid→paid, refund defined but NOT
  implemented) lifecycles with transition enforcement
- **Seeding & provisioning:** emulator-only seed script (refuses non-emulator), trusted
  provision-owner script (no hardcoded credentials)
- **Tests:** 35 unit + 8 rules + 10 transaction-integration — all passing (see
  `docs/TEST_RESULTS.md`); discovered & fixed a real read-after-write transaction bug
  and a jsdom-fetch concurrency hazard in the process
- **Docs:** FIREBASE_SETUP, API_REFERENCE, PERMISSIONS_MATRIX, DATABASE_SEEDING,
  TEST_RESULTS + updates to AGENTS/README/ARCHITECTURE/DATA_MODEL/SECURITY

## ✅ Completed (Phase 03)

- **Public catalog backend:** `GET /api/catalog` — sanitized published-campaign list
  (search/university/category/limit filters, bounded), campaign-by-slugs resolution
  (drafts/closed 404), products with live stock. No customer/payment/admin fields exposed.
- **HomePage:** campaign discovery search + active campaign grid + tracking/admin access;
  honest empty/error states (no fictional data substitution).
- **CampaignsPage:** search, university + category filters, closing-date sorting,
  show-closed toggle, responsive cards.
- **ShopPage** (`/shop/:organizationSlug/:campaignSlug`): WhatsApp-shareable storefront
  with org identity, deadline (MYT), collection info, product cards (sold-out states),
  product dialog (variant select, quantity selector, validated customization, dynamic
  estimated price), closed/not-open/sold-out handling, shareable direct URLs.
- **Cart:** CartProvider with localStorage persistence, structural validation on restore,
  quantity clamping, integer-sen totals, one-campaign-per-checkout restriction with
  explicit replace-or-keep choice; CartDrawer in the public header with live item count.
- **Checkout:** guest anonymous auth (reuse existing session safely), minimal data
  (name + optional contact), validated form, stable idempotency key for retries of the
  same attempt (rotated only for deliberate new attempts), conflict (stock/price-change)
  messaging, cart preserved on failure and cleared only after backend confirmation.
- **Order confirmation:** persisted-order-only success, copyable reference, items with
  customizations, total, collection code shown once, tracking-link handoff.
- **Order tracking** (`/order/:trackingToken`): token-authorized (reference alone never
  grants access), fulfillment timeline, separate payment status, 20s polling of real
  backend state, secure credential regeneration (SHA-256 rotation) for lost codes.
- **Backend additions:** tracking-token index written atomically with the order;
  plaintext credential returned once at creation (gap found & fixed: previously only the
  hash was returned, which would have locked guests out of their collection code).
- **Tests:** cart logic (7), public-catalog + checkout→tracking vertical e2e (4,
  emulator-verified: catalog sanitization, draft/closed exclusion, customization
  preservation, idempotent retry stock check, credential rotation, unauthorized tracking).
  42 unit + 26 emulator tests passing; build succeeds.

## 🔧 Planned (later phases — NOT implemented)
- Phase 04: admin campaign/product/order/inventory/payment UI
- Phase 05: fulfillment pipeline UI, QR collection desk, tracking page, analytics
- Phase 06: ILMU Order Intelligence (live integration + fallback parser)
- Phase 07: judge demo environment
- Phase 08: accessibility/UX refinement
- Phase 09: Playwright E2E, deployment

## ⚠️ Unresolved / Known Limitations

- **Live-cloud verification not performed** (owner authorization pending). All auth,
  rules and transaction behavior is emulator-verified only. Checklist in
  `docs/TEST_RESULTS.md`.
- Windows Application Control rollup WASM patch remains (postinstall, no-op elsewhere).
- Vitest jsdom+firebase-admin fetch conflict documented; emulator suites run in node env.
- Refund flow is defined in the status model but deliberately NOT implemented
  (no payment gateway integration in Phase 02); `paid → refunded` transition exists for
  future manual handling only.
- Login page requires the owner to enable Email/Password + Anonymous providers in the
  Firebase console (`docs/FIREBASE_SETUP.md` §2).
- No responsive device testing yet beyond CSS breakpoints and DOM checks.
