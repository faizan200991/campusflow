# CampusFlow — Vercel Deployment

Exact steps for GitHub + Vercel deployment of the `campusflow-web` Firebase project.

## 1. Push to GitHub

```bash
git remote add origin https://github.com/<your-org>/campusflow.git
git push -u origin main
```

Secrets are never in Git: `.env.local`, `secrets/`, and service-account JSON are
`.gitignore`d (verify with `git check-ignore .env.local`).

## 2. Create the Vercel project

1. Vercel dashboard → **Add New Project** → import the GitHub repository.
2. Framework preset: **Vite** (build `npm run build`, output `dist`).
3. Node.js version: **20.x or 22.x** (project requires Node ≥ 18; tested on Node 24 locally).

### Environment variables (Project Settings → Environment Variables)

| Variable | Value | Notes |
|---|---|---|
| `VITE_FIREBASE_API_KEY` | from Firebase console | Web app config |
| `VITE_FIREBASE_AUTH_DOMAIN` | `campusflow-web.firebaseapp.com` | |
| `VITE_FIREBASE_PROJECT_ID` | `campusflow-web` | |
| `VITE_FIREBASE_STORAGE_BUCKET` | `campusflow-web.firebasestorage.app` | |
| `VITE_FIREBASE_MESSAGING_SENDER_ID` | from console | |
| `VITE_FIREBASE_APP_ID` | from console | |
| `FIREBASE_PROJECT_ID` | `campusflow-web` | Server-only |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | full service-account JSON (one line) | Server-only; Project settings → Service accounts → Generate new private key |
| `ILMU_API_BASE_URL` | `https://api.ilmu.ai/v1` | Server-only, optional |
| `ILMU_API_KEY` | your ILMU key | Server-only; Order Intelligence falls back without it |
| `ILMU_MODEL` | `ilmu-mini-v3.3` | Server-only, optional |

**Do not set** `VITE_USE_FIREBASE_EMULATORS` in production (production builds ignore it,
but keep the config honest).

## 3. Enable Firebase Auth providers

Firebase console → Authentication → Sign-in method → enable **Email/Password** and
**Anonymous**. Add your Vercel domain under Authentication → Settings → Authorized domains.

## 4. Deploy Firestore security rules

```bash
firebase deploy --only firestore:rules,firestore:indexes --project campusflow-web
```

(The rules default-deny; the storefront's public reads of published campaigns are the
only unauthenticated exception.)

## 5. First-run provisioning

Provision the first real organization owner (requires the service-account env vars locally):

```bash
FIREBASE_PROJECT_ID=campusflow-web \
FIREBASE_SERVICE_ACCOUNT_PATH=./secrets/serviceAccount.json \
npx tsx --tsconfig tsconfig.app.json scripts/provision-owner.ts -- \
  --org-name "Your Society" --org-slug your-society \
  --university "Your University" --uid <existing-firebase-auth-uid>
```

## 6. Verify after deploy

1. `https://<app>.vercel.app/api/health` → `{ ok: true }` (serverless routing works)
2. `/` loads campaigns (or the honest empty state)
3. `/login` → administrator sign-in works
4. Guest checkout creates an order in Firestore
5. `/admin/*` is role-gated

## Routing notes

- `vercel.json` rewrites `/api/(.*)` to serverless functions **before** the SPA
  catch-all — API routes are never swallowed by the frontend router, including dynamic
  paths like `/api/orders/track/:token`.
- All `api/*.ts` files deploy as Vercel serverless functions (Node runtime).
- `postinstall` applies the Rollup WASM patch **only** when the native binary fails to
  load (some Windows machines); on Linux/Vercel it is a verified no-op.

## Railway backup configuration

A complete Railway setup is committed:

- `railway.json` — build (`npm ci && npm run build`) and start (`node railway-server.mjs`) commands
- `railway-server.mjs` — serves the built SPA from `dist/` **and** mounts the same API
  gateway (`server/handlers/*` via `api/gateway.ts` logic) on one Node process with
  SPA fallback, HTTPS (Railway terminates TLS), and the same environment variables.

Railway deployment steps:
1. Push to GitHub; create a Railway project from the repo.
2. Add the same environment variables as Vercel (see §2).
3. Add a Firebase authorized domain for the Railway domain.
4. Deploy — one service serves everything; no separate API project needed.

Function count note: Vercel Hobby caps directly deployed functions at 12; CampusFlow
deploys exactly **one** (`api/gateway.ts` routes all 16 endpoint patterns), so the
Hobby plan is sufficient. Verified against the repository (previously 15 functions —
consolidated in Phase 09).

## Known deployment caveats

- `npm install` locally on Windows may need `--legacy-peer-deps` for dev-tooling
  (`qrcode` type conflicts with the pinned firebase v11 peer range). Vercel's clean
  Linux install uses the committed lockfile. If Vercel's build hits peer-resolution
  errors, add `.npmrc` with `legacy-peer-deps=true` — this is documented rather than
  applied by default.
- Demo sandbox provisioning writes real Auth/Firestore documents; use it on a dedicated
  demo Firebase project if you do not want demo orgs in `campusflow-web`.
