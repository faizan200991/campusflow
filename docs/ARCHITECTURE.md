# CampusFlow — Architecture

## Overview

CampusFlow is a single-page React application with a Node.js serverless API layer,
deployed on Vercel, backed by Firebase (Authentication + Cloud Firestore), and
integrated with the ILMU API strictly server-side.

```
Browser (React SPA)
  ├── Public storefront (guest ordering, anonymous auth in Phase 03)
  ├── Admin ERP shell (session-gated from Phase 02)
  └── Demo environment (isolated data, Phase 07)
        │
        ▼
Vercel serverless API (/api/*)   ← trusted operations, Admin SDK, ILMU keys
        │
        ▼
Cloud Firestore (multi-tenant, security rules) + Firebase Auth
```

## Repository Structure

```
api/                 Vercel serverless functions (health endpoint in Phase 01)
server/
  lib/env.ts         Admin/env validation boundary (server-only)
  lib/ai/            AI provider abstraction + ILMU provider contract (Phase 06)
shared/
  types/domain.ts    Domain types used by client AND server
  schemas/index.ts   Zod validation schemas (single source of truth)
  utils/money.ts     Integer-sen money utilities
src/
  app/               Router, route metadata
  components/ui/     Design-system primitives (Button, Card, Dialog, DataTable…)
  components/shared/ App-level shared components (Logo, Breadcrumbs, PageHeader…)
  components/layouts/ PublicLayout, AdminLayout (ERP shell)
  features/          Feature modules (populated from Phase 02 onward)
  hooks/  lib/  services/  types/  utils/  styles/
tests/               Vitest unit tests (schemas, money, route rendering)
scripts/             Maintenance scripts (rollup WASM patch)
docs/                Project documentation
```

## Key Decisions

| Decision | Rationale |
|---|---|
| **Shared domain contracts in `shared/`** | One source of truth for types and Zod schemas; prevents logic duplication between frontend and server. |
| **Integer sen everywhere** | Avoids floating-point monetary errors; see `shared/utils/money.ts`. |
| **Server-only secrets** | `ILMU_API_KEY`, Admin SDK credentials never carry the `VITE_` prefix; client Firebase config is public-by-design and restricted by Firestore rules. |
| **Hand-rolled UI primitives** | shadcn-compatible API surface (Button, Card, Dialog, DataTable, StatusBadge, form fields) without Radix dependency weight in Phase 01; can migrate to Radix-backed shadcn/ui later if complexity demands. |
| **Firebase boundary modules** | `src/lib/firebase/client.ts` returns `null` config when env is absent, so the app runs without live credentials in Phase 01. |
| **AI provider abstraction** | `server/lib/ai/provider.ts` defines the `AiProvider` interface so ILMU and the deterministic fallback parser are interchangeable in Phase 06. |
| **Path aliases** | `@/*` → `src/*`, `@shared/*` → `shared/*` in tsconfig + vite/vitest config. |
| **Vercel rewrites order** | `/api/(.*)` is rewritten first; the SPA catch-all `/index.html` never intercepts API routes. |
| **Route metadata registry** | `src/app/routes.ts` records each route's planned phase and status, powering honest placeholders. |

## Route Groups

- **Public:** `/`, `/campaigns`, `/shop/:organizationSlug/:campaignSlug`, `/checkout`,
  `/order/:trackingToken`, `/login` — wrapped in `PublicLayout` (mobile-first).
- **Admin:** `/admin/*` — wrapped in `AdminLayout` (grouped ERP sidebar: Workspace /
  Operations / Intelligence, breadcrumbs, org switcher, user menu).
- **Demo:** `/demo`, `/demo/storefront`, `/demo/admin` — isolated judge environment (Phase 07).
- **Protection:** `ProtectedRoute` (Phase 02) gates all `/admin/*` routes: Firebase
  config check → auth-ready wait → unauthenticated redirect to `/login` with a sanitized
  internal return path → membership check → permission check.

## Firestore Multi-Tenancy (implemented in Phase 02)

Every business document lives under `organizations/{orgId}/…`; security rules authorize
via the `members/{uid}` document role. All client writes to memberships, pricing,
inventory and order statuses are denied — sensitive mutations run through trusted API
services using Firestore transactions (all reads precede all writes). See
`docs/DATA_MODEL.md`, `docs/SECURITY.md` and `docs/PERMISSIONS_MATRIX.md`.

## Trusted Backend (Phase 02)

`api/*` Vercel functions share `server/lib/api/middleware.ts`: Firebase ID-token
verification, membership/permission checks, Zod validation, structured responses,
rate limiting, body-size limits. Domain logic lives in `server/services/` (auth,
catalog, orders). Local development runs the same handlers via
`server/dev-server.ts` (`npm run api:dev`, proxied by Vite); `/api` is never
intercepted by the SPA fallback.

## ILMU Integration (Phase 06)

Base URL `https://api.ilmu.ai/v1`, model configurable via `ILMU_MODEL`
(default `ilmu-mini-v3.3`). All calls happen inside `/api/*` functions; the browser
never sees the key. The app must remain fully operational without ILMU access.
