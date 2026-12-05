# CampusFlow — Test Results (Phase 02)

All results below are from actual executed commands on the development machine
(Windows, Node 24). Nothing is fabricated; anything not executed is labeled as such.

## Unit tests (`npm test`, no emulator needed)

**35 passed / 18 skipped / 0 failed** (7 files) — 2026-12-05.

| Suite | Result |
|---|---|
| `tests/money.test.ts` | ✅ 6 passed — sen formatting, parsing, totals |
| `tests/schemas.test.ts` | ✅ 8 passed — checkout/campaign/product/order validation |
| `tests/status-roles.test.ts` | ✅ 7 passed — status transition matrix, role permissions |
| `tests/config-security.test.ts` | ✅ 6 passed — service-account parsing, env validation, API schemas |
| `tests/routes.test.tsx` | ✅ 5 passed — public layout, config-required state, 404 |
| `tests/rules/*` (no emulator) | ⏭️ 8 skipped — honest skip (emulator env var absent) |
| `tests/integration/*` (no emulator) | ⏭️ 10 skipped — honest skip |

## Firestore security rules tests (`npm run test:rules`, emulator required)

**8 passed / 0 failed** — executed against the Firebase Auth+Firestore emulators
(`FIRESTORE_EMULATOR_HOST=127.0.0.1:8080`):

1. ✅ Public reads published campaigns only; drafts denied
2. ✅ Unauthenticated users cannot list orders
3. ✅ Customer reads only own order; another customer denied
4. ✅ Unauthenticated reads of product docs denied
5. ✅ Staff reads inventory; inventory writes denied
6. ✅ Self-role-grant denied (create + update)
7. ✅ Cross-organization access denied (Org B owner vs Org A data)
8. ✅ Customers cannot modify prices, payment status or inventory

## Order transaction integration tests (`npm run test:integration`, emulator required)

**10 passed / 0 failed** — executed against the Firestore emulator via the real
service layer (`server/services/orders.ts`):

1. ✅ Valid order creation with server-side price recalculation (1600 sen) and inventory decrement
2. ✅ Invalid product / campaign rejection
3. ✅ Closed-campaign rejection
4. ✅ Server-side total recalculation verified
5. ✅ Insufficient-stock rejection leaves inventory unchanged (atomicity)
6. ✅ Idempotent checkout retry returns the same order, decrements stock once
7. ✅ Concurrent checkout against limited stock — no oversell, loser properly rejected
8. ✅ Cancellation releases stock once; duplicate cancellation rejected
9. ✅ Duplicate payment verification rejected; collection before payment rejected
10. ✅ Collection with valid credential succeeds; duplicates and wrong credentials rejected;
    invalid fulfillment transitions rejected (pending→ready etc.)

### Important environment finding

Vitest's default jsdom environment patches `global.fetch`, which breaks firebase-admin's
transaction conflict detection (concurrent transactions both commit — an oversell).
Both emulator suites therefore run with `// @vitest-environment node`. With the node
environment, Firestore transaction concurrency behaves correctly. This is documented in
the test files and here.

## Test count reconciliation (Part A, Phase 04)

The Phase 03 session report stated "26 emulator tests" - that was an error. The actual,
reconciled breakdown (verified by running `npx vitest run tests/rules tests/integration`):

| Suite | Tests |
|---|---|
| Firestore security rules (tests/rules/) | 8 |
| Order-transaction integration (tests/integration/orders.test.ts) | 10 |
| Storefront vertical integration (tests/integration/storefront.test.ts) | 4 |
| **Total emulator tests** | **22** |

These are **service-level integration tests** executed against the Firebase emulators via
the real service layer - they are NOT browser-driven end-to-end tests. No browser-automated
test existed as of Phase 03; browser verification was manual DOM inspection (disclosed).
Phase 04 adds 3 more service-level integration tests (tests/integration/admin.test.ts),
bringing the emulator total to **25**.

## Phase 03 additions

**Unit tests:** 42 passed / 22 skipped (`npm test`) — includes cart logic suite
(merging, cross-campaign rejection, clamping, persistence validation, integer-sen totals)
and updated route tests for the real storefront pages.

**Storefront vertical e2e (`tests/integration/storefront.test.ts`, emulator):** 4 passed —
- published-only catalog listing with sanitized fields (no orderCounter/credential hashes)
- slug resolution; draft and closed campaigns rejected
- products with live stock (sold-out surfaced)
- full checkout → tracking → credential-rotation vertical with inventory verification,
  idempotent-retry stock invariance, customization preservation, and unauthorized
  tracking/regeneration rejection

**Phase 02 suites re-run after Phase 03 changes:** 8/8 rules, 10/10 transactions still
passing (26/26 with the storefront suite — 22 total file count includes skips).

## Production build (`npm run build`)

✅ `tsc -b` clean; Vite build succeeds (~190 kB JS gzip ~60 kB, ~18 kB CSS).
No server-only credentials in the client bundle (Admin SDK lives exclusively under
`server/` and `api/`, never imported by `src/`).

## Phase 04 additions

**Unit tests:** 42 passed / 25 skipped (`npm test`) - 67 total discovered.
**Emulator suites:** 25/25 passed - 8 rules + 10 transactions + 4 storefront + 3 ERP
services (order listing with campaign titles and totals, dashboard KPI financial
definitions, atomic inventory adjustment with audit trail and negative/reason guards).
**Build:** pass; **TypeScript:** clean; **Lint:** 0 errors.
**Real QR generation:** implemented with the `qrcode` library (client-side, no external
service); regeneration produces a NEW QR (new credential), old credentials fail the hash
comparison (covered by the credential-rotation integration test).

## Phase 05+06 additions

**Unit tests:** 51 passed / 30 skipped (`npm test`) - 81 total discovered.
Includes 9 intelligence-parser tests (sample extraction, duplicate numbering, amendments,
ambiguous references, fuzzy product matching, BM quantity words, no-invention guarantees,
AI JSON contract validation).

**Emulator suites:** 30/30 passed - 8 rules + 22 service-level integration:
- fulfillment aggregation (cancelled exclusion, customization consolidation 2+3=5, paid/unpaid split)
- collection desk (preview by credential, paid-order confirmation, duplicate rejection,
  invalid codes, history)
- analytics scoping (org-wide KPIs, financial definitions, days filter)
- intelligence vertical (parse - resolve - transactional import - ERP reflection - row
  idempotency - insufficient stock - unmatched product - prep transitions)

**ILMU live inference: VERIFIED (2026-12-05).** With `ILMU_API_KEY` configured in the
git-ignored `.env.local`, the real `ilmu-mini-v3.3` chat-completions endpoint was exercised
using the spec's sample WhatsApp messages (direct curl connectivity check + live extraction
through `extractOrders`). Results: source correctly labeled `ilmu`; customer names preserved;
quantities and customizations extracted ("extra sambal", "kurang ais"); duplicate list
numbers kept as distinct customers; Customer B's amendment flagged; "same as C" left
ambiguous with no invented data. The fallback parser remains fully tested and is used
automatically when the key is absent or the API fails.

## Phase 07+08 additions

**Browser E2E (Playwright, real Chromium):** 6 passed / 0 failed (`npx playwright test`,
against the dev stack with emulator env). Covers: home page discovery + demo entry,
campaigns filters, empty-cart checkout state, unauthenticated admin redirect, demo page
content, and a 360px no-horizontal-overflow check. The overflow check **caught a real
bug** (107px header overflow at 360px) - fixed by collapsing Track/Admin nav items on
small screens; re-verified at 0px overflow.

**Unit tests:** 51 passed / 30 skipped (`npm test`) - 81 discovered.
**Emulator suites:** 30/30 passed (8 rules + 22 service integration).
**Production build:** pass; **TypeScript strict:** clean; **Lint:** 0 errors.
**ILMU live inference:** verified (ilmu-mini-v3.3, 2026-12-05).

Verification tiers used throughout: service-integration (emulator), security-rules
(emulator), browser E2E (Playwright), DOM inspection (manual), live cloud (not yet).

## Live-cloud (real `campusflow-web` project) verification

**NOT executed.** No live-cloud read/write, authentication or rules deployment has been
tested against the real project — the project owner has not authorized live testing, and
no service-account credentials are configured. Everything above is emulator-verified.
Remaining live-cloud checklist:

1. Enable Email/Password + Anonymous providers (console step, owner action).
2. `firebase deploy --only firestore:rules` (owner action).
3. Sign in via the deployed app; verify `/api/auth/context` returns memberships.
4. Run `scripts/provision-owner.ts` against the live project with an authorized UID.
5. Place one test order end-to-end.
