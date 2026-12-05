# CampusFlow — Release Checklist

## Pre-submission (local, complete)

- [x] 51 unit tests passing (`npm test`)
- [x] 30 emulator tests passing (8 rules + 22 integration)
- [x] 9 Playwright browser E2E tests passing (`npx playwright test`)
- [x] ESLint 0 errors; TypeScript strict clean; production build succeeds
- [x] `npm ci` reproducible (with `.npmrc` legacy-peer-deps)
- [x] API consolidated to 1 serverless function (Vercel Hobby compatible)
- [x] Git secret audit clean (no keys in any commit)
- [x] Live ILMU inference verified (ilmu-mini-v3.3)

## Deploy day (owner actions, in order)

1. **Firebase console** (project `campusflow-web`):
   - Authentication → enable Email/Password + Anonymous
   - Firestore Database → Create database (production mode)
   - Authentication → Settings → Authorized domains → add Vercel domain after step 2
2. **Deploy rules + indexes**:
   ```bash
   firebase deploy --only firestore:rules,firestore:indexes --project campusflow-web
   ```
3. **Push to GitHub** (see commands below) — then import into Vercel and set env vars
   per `docs/VERCEL_DEPLOYMENT.md` §2 (client `VITE_FIREBASE_*`, server
   `FIREBASE_PROJECT_ID` + `FIREBASE_SERVICE_ACCOUNT_JSON`, optional ILMU vars).
4. **Verify deployed app**: `/api/health` → JSON (not SPA HTML); sign in; guest checkout;
   `/admin/*` gating; `/demo` launch works end-to-end.
5. **Provision the first real organization** (`scripts/provision-owner.ts`) and change
   the demo-admin password if the demo was run against production.
6. **Record the demo video** (≤2 min) following `docs/JUDGE_TESTING_GUIDE.md`.
7. **Pilot**: follow `docs/REAL_USER_PILOT.md` consent + measurement template.

## Hosting decision (Vercel vs Railway)

| Aspect | Vercel (preferred) | Railway (backup) |
|---|---|---|
| Config in repo | vercel.json ready | railway.json + Nixpacks ready |
| Function count limit | Hobby: 12 — we deploy **1** (gateway) | N/A (single Node service) |
| Cost | Hobby free tier | Trial/Developer plan; check current pricing |
| Firebase Admin SDK | Works in serverless functions | Works in the Node process |
| Risk | Serverless cold starts | Long-running process (always-on) |
| Rollback | Instant per-deployment | Redeploy previous commit |

Railway configuration is committed (`railway.json`, `railway-server.mjs`) so switching
is a push-button change if Vercel limits or eligibility become a problem.
