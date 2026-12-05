# AGENTS.md — CampusFlow Development Conventions

Essential constraints for any future ILMUcode session working on this repository.

## Project

CampusFlow — Intelligent Campus Commerce & Operations. ILMUcode: Jom Bina Hackathon
(YTL AI Labs). Full context: `docs/PROJECT_SPECIFICATION.md`; current state:
`docs/IMPLEMENTATION_STATUS.md`.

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
