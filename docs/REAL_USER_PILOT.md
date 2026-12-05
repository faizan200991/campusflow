# CampusFlow — Real-User Pilot Plan

> This document proposes a testing procedure and consent requirements. **No pilot has
> been run yet**; no adoption or satisfaction numbers exist anywhere in this repository.

## Club administrator onboarding (concise)

1. Send us the administrator's email — we create the Auth account and provision the
   organization with the owner role (`scripts/provision-owner.ts`).
2. The administrator signs in at `/login`, sets the organization profile in Settings.
3. Campaigns → New campaign (title, slug, deadline, collection info) → add products
   with variants, prices and stock → Publish.
4. Copy the public link (or Share → WhatsApp) and post it in the club group.
5. Orders appear live in Orders; verify payments there; Fulfillment aggregates
   quantities for packing; Collection verifies codes at handover; Analytics tracks it all.

## Pilot measurement template (fill with REAL recorded values only)

| Item | Value (record during pilot) |
|---|---|
| Club / university | |
| Previous ordering method (WhatsApp/Forms/…) | |
| Campaign duration | |
| Genuine orders received | |
| Total items ordered | |
| Manual consolidation time before (minutes) | |
| Time using CampusFlow (minutes) | |
| Missing/incorrect orders observed | |
| Stock mismatches or checkout conflicts | |
| Administrator feedback (quotes with consent) | |
| Buyer feedback (quotes with consent) | |
| Limitations encountered | |

## Goal

Validate that one real club can publish a campaign and collect real orders through
CampusFlow with the committee's manual payment/collection workflow, before scaling to
more organizations.

## Prerequisites (owner actions)

1. Live Firebase configuration (see `docs/FIREBASE_SETUP.md`): service-account env vars,
   Email/Password + Anonymous providers enabled, security rules deployed.
2. Provision the pilot organization + owner: `npm run provision-owner`.
3. The committee creates the campaign, products, variants and stock through the admin
   UI (Phase 04) or the trusted provisioning script.

## Proposed scope (one campaign, one club, 1–2 weeks)

- 10–30 real student orders for a small food/merchandise campaign.
- Payment on collection only (no gateway).
- Committee uses the existing trusted API flows for verification (full admin UI lands
  in Phase 04; interim operations may use the API/scripts).

## Measurement plan (real numbers only, recorded as they happen)

- Orders created / cancelled / collected counts from Firestore.
- Stock mismatches or checkout conflicts encountered.
- Time from order placement to collection (from timestamps).
- Qualitative feedback from the committee and buyers (recorded notes).

Nothing gets published as a "result" without the actual recorded data.

## Consent & privacy requirements

1. **Participant information sheet** (short form): what CampusFlow is, what data is
   collected (name, optional contact, order items), who runs it (the club), how long
   order data is kept.
2. **Explicit consent** before first use: a checkbox or written acknowledgement on the
   campaign page or ordering form, stating that order details are visible to the
   organizing committee.
3. **Minimal data:** never collect IC numbers, bank/card details, matric numbers or any
   sensitive personal data. Name for collection + optional contact only.
4. **Data deletion:** the club deletes or archives order documents within an agreed
   period (e.g. 30 days after campaign close) using a trusted script.
5. **Test data separation:** any demonstration/judge data stays in emulator or demo
   sessions, never mixed with pilot data.
6. Students under 18 require guardian consent per the institution's policy.

## Exit criteria

- Zero lost orders or inventory mismatches during the pilot.
- Committee confirms the collection workflow is faster than their WhatsApp baseline
  (their own assessment, recorded as feedback).
- No unresolved security or privacy incidents.

Only then proceed to onboarding further organizations.
