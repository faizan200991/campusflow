# AGENTS.md — CampusFlow Development Conventions

Essential constraints for any future ILMUcode session working on this repository.

## Project

CampusFlow — Intelligent Campus Commerce & Operations. ILMUcode: Jom Bina Hackathon
(YTL AI Labs). Full context: `docs/PROJECT_SPECIFICATION.md`; current state:
`docs/IMPLEMENTATION_STATUS.md`.

## Phase 09 Additions

- ALL /api/* endpoints route through `api/gateway.ts` (single Vercel function; the
  15 legacy per-route files were moved to `server/handlers/`). To add an endpoint:
  create the handler in `server/handlers/`, import + register it in the gateway's
  route table, and add it to dev-server via the gateway (it routes automatically).
- Demo sessions: live ILMU quota is a persistent Firestore counter
  (`aiUsageCounters/demo:{sessionId}`, max 3) — never rely on in-memory limits alone.
  `DEMO_DISABLE_LIVE_AI=true` forces the labeled fallback for demos.
- `.npmrc` (legacy-peer-deps=true) is committed — `npm ci` must be reproducible.

## Phase 07+08 Additions

- Demo organizations are `demo-org-*` prefixed with `isDemo: true`; demo admins have no
  other memberships. Judge tokens (base64url) own sessions; sessions expire (4h TTL).
- Import provenance lives in dedicated order fields (`importSessionId`, `importedByAdminUid`)
  - never overload customerContact.
- Playwright tests live in `tests/e2e/` (excluded from tsc projects); run via
  `npx playwright test` with emulators up. New UI must pass the 360px overflow check.
- Docs tiers: service-integration / security-rules / browser E2E / DOM inspection /
  live cloud - never conflate them.

## Phase 05+06 Additions

- Fulfillment/collection/analytics aggregations must be org-wide scoped; never derive
  KPIs from a single paginated page. Cancelled orders are excluded from all value metrics.
- Collection ONLY via collection-desk preview-then-confirm (credential hash match);
  batch fulfillment updates reject `collected` transitions.
- Order Intelligence: pasted WhatsApp text is untrusted data (prompt-injection framed);
  anonymize contacts server-side before any external call; AI output never sets prices,
  never writes directly - import goes through the same transactional order service with
  row-level idempotency keys. Never label fallback parser output as ILMU AI output.
- Live ILMU inference verified 2026-12-05 (ilmu-mini-v3.3); key lives ONLY in git-ignored .env.local.

## Phase 04 Additions

- ERP pages poll /api/admin* every 20s - document polling as polling, never "realtime push".
- Financial definitions: gross/outstanding EXCLUDE cancelled orders; verified is not bank-
  settled; never display profit (no cost data exists).
- Inventory adjustments must go through adjustInventory (atomic + audit trail + reason).
- Order status changes only via valid transitions (shared/domain/status.ts); collection is
  NEVER set through the generic fulfillment update - it uses credential verification.
- Test counts: report exact per-suite numbers; service-level integration is not browser e2e.

## Phase 03 Additions

- Public catalog reads go through `server/services/public-catalog.ts` — never expose
  drafts, customer data, payment info or admin fields; keep responses bounded.
- Order access is tracking-token-based (timing-safe compare, `trackingTokens` index);
  a readable reference NEVER grants access. Collection credentials: plaintext shown once,
  only SHA-256 stored; recovery = hash rotation via `regenerateCollectionCredential`.
- Cart restricts checkout to one campaign/organization; never mix org inventory.
- Frontend pricing is display-only; the backend transaction is always authoritative.

## Phase 02 Additions

- Roles are owner/manager/staff (customers are sessions without staff membership);
  permissions via `shared/auth/roles.ts` — always check with `roleHasPermission`.
- Status lifecycles live in `shared/domain/status.ts` — never hardcode transitions.
- Emulator suites (tests/rules, tests/integration) MUST keep `// @vitest-environment node`
  (jsdom's fetch patch breaks firebase-admin transaction conflict detection).
- The seed script refuses to run without FIRESTORE_EMULATOR_HOST; never relax that guard.
- API handlers must go through `withApi` + `requirePermission`; never trust client claims.
- Update `docs/TEST_RESULTS.md` with real results only.

## Hard Rules

1. **One phase at a time.** Follow `docs/DEVELOPMENT_ROADMAP.md`. Do not implement
   future phases unless explicitly instructed.
2. **Never expose secrets in the browser.** ILMU API keys and Firebase Admin
   credentials are server-only (no `VITE_` prefix). `.env*` files (except
   `.env.example`) are never committed.
3. **Money is integer sen everywhere.** Use `shared/utils/money.ts`; never floats.
4. **Single source of truth for contracts.** Domain types in
   `shared/types/domain.ts`, validation in `shared/schemas/index.ts`. Never
   duplicate business logic between frontend modules.
5. **Honest placeholders.** Routes/features that don't exist must render
   `PlaceholderPage`-style "under construction" labeling via `src/app/routes.ts`
   metadata. Never present unfinished work as complete. Never fabricate data,
   testimonials or results.
6. **No copy-pasted ERP codebases.** Components are authored in this repo.
7. **Default-deny Firestore.** All access is organization-scoped via memberships
   (Phase 02 rules). Nothing publicly readable except published campaigns/products.
8. **Unique order identity.** Internal Firestore ID + human-readable `reference`,
   both assigned inside the creation transaction. Stock reservation/cancellation is
   atomic. Payment and fulfillment statuses are independent fields.
9. **Demo isolation.** Judge demo data lives in isolated, labeled, session-scoped
   demo organizations. Never mix with real data.

## Stack (do not swap without approval)

React 18, Vite 5, TypeScript strict, Tailwind 3, React Router 6, React Hook Form,
Zod, Lucide React, Firebase (Auth/Firestore/Admin SDK), Vercel serverless,
Vitest, Playwright (Phase 09). No Python, Docker, Kubernetes, microservices,
additional databases.

## Code Conventions

- Path aliases: `@/*` → `src/*`, `@shared/*` → `shared/*`.
- TypeScript strict: `noUncheckedIndexedAccess`, `noUnusedLocals/Parameters` — keep them passing.
- Lint must stay clean: `npm run lint`; type-check: `npm run typecheck`.
- Components live in `src/components/ui` (generic) or `src/components/shared`
  (app-level); feature code in `src/features/<module>`.
- New routes: add to `src/app/routes.ts` metadata, then wire in `src/app/App.tsx`.
- Server-side code: `api/` (Vercel functions) + `server/` (libs). Vercel rewrites
  keep `/api/*` out of the SPA fallback — preserve that order in `vercel.json`.
- Update `docs/IMPLEMENTATION_STATUS.md` and relevant docs after each phase.

## Environment Quirk

`scripts/patch-rollup-wasm.mjs` runs on `postinstall`: if the OS (Application
Control) blocks rollup's native binary, it swaps in the WASM loader from
`@rollup/wasm-node`. On healthy machines it is a no-op. Do not remove it without
understanding `docs/THIRD_PARTY_CREDITS.md`.

## Verification Before Finishing a Phase

Run and report real outputs: `npm run lint`, `npm run typecheck`, `npm test`,
`npm run build`, and start `npm run dev` to smoke-test. Fix failures; never
silently ignore them.
