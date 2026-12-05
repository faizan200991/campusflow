# CampusFlow — Testing Strategy

## Layers

| Layer | Tool | Scope | Status |
|---|---|---|---|
| Unit (logic) | Vitest | money utilities, Zod schemas | ✅ Phase 01 |
| Unit (rendering) | Vitest + Testing Library | route rendering, layout shell | ✅ Phase 01 |
| Integration | Vitest | checkout transaction logic, status transitions | Phase 03–04 |
| E2E | Playwright | storefront → checkout → admin → collection | Phase 09 |

## Conventions

- Tests live in `tests/` and run with `npm test` (Vitest, jsdom environment).
- Path aliases (`@/`, `@shared/`) work in tests via `vite.config.ts`.
- Monetary logic is always tested with integer sen — never floats.
- Schemas are tested with both valid and invalid boundary cases
  (empty carts, fractional prices, malformed slugs, short tokens).
- Route tests assert honest placeholder labeling — placeholders must never read as
  completed features.

## Planned (Phase 09 E2E highlights)

- Guest order journey on a published campaign.
- Stock exhaustion behavior during concurrent checkout.
- Payment verification → fulfillment → QR collection → duplicate-collection rejection.
- Order Intelligence review-and-approve flow with ambiguous input.

## Known Environment Note

On machines where Windows Application Control blocks rollup's native `.node`
binary, `npm install` applies a WASM fallback automatically
(`scripts/patch-rollup-wasm.mjs`). Testing and builds work either way; see
`docs/THIRD_PARTY_CREDITS.md`.
