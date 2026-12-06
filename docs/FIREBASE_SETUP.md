# CampusFlow — Firebase Setup

Exact setup instructions for the project owner. Project in use: **`campusflow-web`**.

## 1. Client (browser) configuration

Copy `.env.example` → `.env.local` and fill in the six `VITE_FIREBASE_*` values from
Firebase console → Project settings → General → Your apps → Web app config:

```
VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=campusflow-web.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=campusflow-web
VITE_FIREBASE_STORAGE_BUCKET=campusflow-web.firebasestorage.app
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...
```

Restart `npm run dev` after changing `.env.local`.

## 2. Enable authentication providers

Firebase console → Authentication → Sign-in method:

1. **Email/Password** — enable (administrator sign-in).
2. **Anonymous** — enable (guest student ordering).

## 3. Server (trusted backend) configuration

Provide **one** of (server-only, never `VITE_`-prefixed, never committed):

```
FIREBASE_PROJECT_ID=campusflow-web
# Option A — inline JSON (recommended for Vercel; paste the whole service-account JSON):
FIREBASE_SERVICE_ACCOUNT_JSON={"project_id":"campusflow-web", ...}
# Option B — local file path (file must stay outside Git; put it in ./secrets/):
FIREBASE_SERVICE_ACCOUNT_PATH=./secrets/serviceAccount.json
```

Generate the service account: Firebase console → Project settings → Service accounts →
Generate new private key. Store it outside the repository; `.gitignore` already excludes
`secrets/` and `serviceAccount*.json`.

## 4. Local emulators

Requirements: Java (JDK 11+) — verified available on this machine. Firebase CLI is not
installed globally; use `npx firebase-tools` (installed as a dev dependency).

```bash
npm run emulators        # Auth :9099, Firestore :8080, UI http://localhost:4000
```

Then in a second terminal, point everything at the emulators:

```bash
# Bash (Git Bash):
export FIRESTORE_EMULATOR_HOST=127.0.0.1:8080
export FIREBASE_AUTH_EMULATOR_HOST=127.0.0.1:9099
export VITE_USE_FIREBASE_EMULATORS=true
npm run seed             # seeds fictional demo data + demo admin user
npm run api:dev          # local API on :3001
npm run dev              # frontend on :5173 (proxies /api → :3001)
```

Never set `VITE_USE_FIREBASE_EMULATORS=true` in production — the client ignores it in
production builds by design.

### Authorized domains (required for production sign-in)

Firebase console → Authentication → Settings → Authorized domains → add your Vercel
domain (e.g. `campusflow-ten-gules.vercel.app`). Without this the console warns and
admin sign-in from the deployed site fails.

### Firestore indexes

The members collection-group lookup needs no composite index (Firestore resolves
single-field collection-group queries automatically; deploying one returns HTTP 400
"not necessary"). The service layer falls back to a bounded direct scan if the
collection-group query ever fails. `firestore.indexes.json` is intentionally empty.

## 5. Provision the first organization owner

```bash
# Against the emulator (dev):
export FIRESTORE_EMULATOR_HOST=127.0.0.1:8080
npx tsx --tsconfig tsconfig.app.json scripts/provision-owner.ts -- \
  --org-name "My Society" --org-slug my-society --university "Example University" \
  --email admin@example.com --password "Ch0ose-a-strong-password"

# Against the live project (requires service-account env vars and explicit intent):
FIREBASE_PROJECT_ID=campusflow-web FIREBASE_SERVICE_ACCOUNT_PATH=./secrets/serviceAccount.json \
  npx tsx --tsconfig tsconfig.app.json scripts/provision-owner.ts -- \
  --org-name "My Society" --org-slug my-society --uid <existing-auth-uid>
```

The script is idempotent by org slug. Never run it against production without
explicit authorization.

## 6. Deploying (future phases)

Set `FIREBASE_PROJECT_ID` and `FIREBASE_SERVICE_ACCOUNT_JSON` as Vercel environment
variables. Client `VITE_FIREBASE_*` variables must also be set for production builds.
Do **not** set `VITE_USE_FIREBASE_EMULATORS` in production.

## What is verified vs not

See `docs/TEST_RESULTS.md` for the tested/not-tested matrix.
