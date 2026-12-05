# CampusFlow — Third-Party Credits

All dependencies are permissively licensed. Versions are pinned in `package.json`.

## Runtime Dependencies

| Package | License | Use |
|---|---|---|
| react, react-dom | MIT | UI framework |
| react-router-dom | MIT | Client routing |
| zod | MIT | Validation schemas (shared client/server) |
| react-hook-form | MIT | Form state (used from Phase 03) |
| firebase | Apache-2.0 | Firebase client SDK (Auth, Firestore) |
| firebase-admin | Apache-2.0 | Trusted server operations (ID-token verification, transactions) — server only |
| lucide-react | ISC | Icon set |

## Development Dependencies

| Package | License | Use |
|---|---|---|
| vite, @vitejs/plugin-react | MIT | Build tooling |
| typescript, typescript-eslint | Apache-2.0 / MIT | Type checking & lint rules |
| eslint, @eslint/js, globals, eslint-plugin-react-hooks, eslint-plugin-react-refresh | MIT | Linting |
| tailwindcss, postcss, autoprefixer | MIT | Styling pipeline |
| vitest, jsdom, @testing-library/react, @testing-library/dom | MIT | Unit/render testing |
| @types/react, @types/react-dom, @types/node | MIT | Type definitions |
| @rollup/wasm-node | MIT | WASM fallback for environments where the rollup native binary is blocked (see below) |
| @vercel/node, tsx, firebase-tools | Apache-2.0 / MIT | Serverless types, TS runner, emulator CLI (dev) |
| @firebase/rules-unit-testing | Apache-2.0 | Firestore security-rules testing against the emulator |

## Special Note — Rollup WASM Fallback

On some Windows machines, an Application Control policy blocks loading
`rollup.win32-x64-msvc.node` (`ERR_DLOPEN_FAILED`), which breaks Vite/Vitest.
`scripts/patch-rollup-wasm.mjs` (run automatically via `postinstall`) detects this
and swaps rollup's loader for the WASM variant from `@rollup/wasm-node`. On
unaffected machines the script is a no-op. This is a local tooling workaround only;
it does not alter application behavior.

## Phase 07+08 Notes

- @playwright/test (Apache-2.0): browser E2E testing (Chromium).
- html5-qrcode remains the only camera/QR scanning dependency.

## Phase 05+06 Notes

- html5-qrcode (Apache-2.0): camera-based QR scanning in the Collection desk.
- No AI SDK was added; the ILMU integration uses the standard fetch API against the
  OpenAI-compatible chat-completions endpoint.

## Phase 04 Notes

- qrcode (MIT): client-side QR generation for collection codes and campaign sharing.
- recharts (MIT): dashboard charts.
- No admin UI component library was added; ERP tables/forms use the existing primitives.

## Phase 03 Notes

- No new runtime dependencies were introduced in Phase 03; cart state uses React Context,
  QR display uses a text representation of the collection code (real rasterization
  planned with Phase 05 — no library added yet to keep dependencies minimal).

## Design References

- Layout/UX conventions follow common enterprise ERP patterns (grouped sidebar,
  breadcrumbs, data tables) and shadcn/ui component API conventions
  (https://ui.shadcn.com) — no ERP codebase was copied into this repository.
- Icons: Lucide (https://lucide.dev).
