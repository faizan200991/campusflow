# CampusFlow — Database Seeding

## What the seed creates (fictional, clearly labeled demo data)

`npm run seed` (requires the emulators — the script refuses to run against anything else):

- **Organization:** Campus Entrepreneurship Society — Demo (slug `ces-demo`, "Demo University")
- **Demo admin user (emulator only):** `demo-admin@campusflow.example` / `Demo-Password-123!`
- **Campaign:** Campus Food Fundraiser — Demo (slug `campus-food-fundraiser-demo`, published)
- **Products** (all with variants and seeded inventory, prices in integer sen):
  - Nasi Lemak — Regular 500 sen (40), Extra Rendang 700 sen (25)
  - Chicken Rice — Regular 600 sen (30)
  - Iced Chocolate — Regular 450 sen (50), Large 600 sen (35)
  - Fried Noodles — Regular 550 sen (45)

All records are fictional. No real personal information is ever seeded.

## Safety rules

- The seed script **hard-fails** unless `FIRESTORE_EMULATOR_HOST` is set — production can
  never be seeded automatically.
- Idempotent by slugs: re-running refreshes nothing that already exists.
- The judge sandbox (Phase 07) will use per-session isolated demo organizations, separate
  from this development seed.

## Provisioning the first owner

`npm run provision-owner -- --org-name "..." --org-slug "..." --uid <auth-uid>` (see
`docs/FIREBASE_SETUP.md` §5). Creates the organization if needed and writes the membership
document with `grantedBy: "provision-owner script"`. No hardcoded production credentials exist
anywhere in the repository.

## Emulator data lifecycle

Emulator data is ephemeral (cleared on restart). To persist between sessions, start with
`firebase emulators:exec --import ./emulator-data` / `--export-on-exit` (optional, not
configured by default).
