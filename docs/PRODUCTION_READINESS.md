# CampusFlow — Production Readiness

Status assessment per area. **This is an honest checklist, not a claim of production
readiness where verification is missing.**

## ✅ Ready

| Area | Evidence |
|---|---|
| Transactional checkout (prices, stock, references) | 22 service-level integration tests (emulator) |
| Firestore security rules (multi-tenant, default-deny) | 8 rules tests (emulator) |
| Fulfillment / collection / analytics / intelligence services | emulator-tested (30/30) |
| Live ILMU extraction (`ilmu-mini-v3.3`) | verified with real API + spec sample |
| Browser E2E (Playwright, Chromium) | 6 passing tests incl. mobile overflow check |
| Lint / strict TypeScript / production build | all clean |
| Secret hygiene | `.env.local`, service accounts git-ignored; only placeholders committed |

## ⚠️ Requires action before real users

1. **Live Firebase verification** — auth sign-in, rules enforcement and checkout have
   never been exercised against the real `campusflow-web` project. Follow
   `docs/FIREBASE_SETUP.md` §"Live-cloud checklist" and `docs/VERCEL_DEPLOYMENT.md` §6.
2. **Rules deployment** — `firebase deploy --only firestore:rules` must be run (emulator
   tests validate the rules file but the live project still has the default).
3. **Anonymous-auth rate exposure** — guest checkout relies on anonymous auth; enable
   Firebase Auth's built-in protections and consider a Cloud Function-side abuse guard
   before an open pilot.
4. **Real-user pilot** — consent procedure in `docs/REAL_USER_PILOT.md` must be followed
   (no pilot has been run).

## 🔶 Known limitations (functional, documented)

See `docs/KNOWN_LIMITATIONS.md` for the full list. Highlights: campaign/product editing
is create+publish (full edit UI pending), demo sandbox requires emulator or a demo
project, no payment gateway (cash on collection by design).

## Verification tiers used in this repository (definitions)

| Tier | Meaning |
|---|---|
| **Service integration** | Real service layer against Firestore emulators (`tests/integration/*`) |
| **Security rules** | Rules file evaluated by the emulator (`tests/rules/*`) |
| **Browser E2E** | Playwright driving real Chromium against the dev stack (`tests/e2e/*`) |
| **DOM inspection** | Manual in-app browser snapshots (no automation) — used in early phases |
| **Live cloud** | Against the real `campusflow-web` project — **not yet performed** |

Every claim in this repository maps to one of these tiers; nothing is inflated.
