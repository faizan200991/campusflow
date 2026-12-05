# CampusFlow — Judge Testing Guide

How judges evaluate CampusFlow in under 10 minutes. Every action is real — nothing is
simulated.

## Launch

1. Open **`/demo`** and click **"Launch demo workspace"**.
2. A server-side provisioner creates (in seconds):
   - An isolated demo organization (clearly labeled, `demo-org-*`)
   - A dedicated demo administrator account for your browser session
   - Three fictional published campaigns: Campus Food Fundraiser, Student Merchandise
     Sale, Handmade Gift Campaign — with products, variants, prices and stock
   - One sample order so the ERP is not empty
3. You are signed in automatically. Your session expires after 4 hours; **End & delete
   data** removes everything immediately.

> The demo requires Firebase credentials on the deployment (emulator or demo project).
> Without them the launch button is disabled with guidance — no fake demo is shown.

## Suggested walkthrough

| Step | Where | What to do |
|---|---|---|
| 1 | Storefront (link on the demo landing) | Browse the demo campaigns as a student |
| 2 | Campaign page | Open a product, pick a variant, add a customization note, add to cart |
| 3 | Cart → Checkout | Guest checkout with a name only |
| 4 | Confirmation | Note the order reference + collection code (real QR) |
| 5 | **Admin ERP** (link on the demo landing) | Your order is already in Overview/Orders |
| 6 | Orders | Open the order → Verify payment (cash/transfer/QR) → Confirm |
| 7 | Fulfillment | See consolidated quantities → batch "Prepare" → "Mark ready" |
| 8 | Collection | Enter the collection code → preview → Confirm collection |
| 9 | Overview / Analytics | KPIs, charts and rankings updated live |
| 10 | Order Intelligence | Click "Use sample WhatsApp text" → Extract → review flags → approve → Import |
| 11 | Tracking (from a confirmation page) | Watch fulfillment status move in real time |

## What judges should look for

- **One authoritative data model**: ERP actions and student orders share Firestore.
- **Atomic integrity**: stock decrements inside checkout; cancellation restores exactly once.
- **Security**: role-gated ERP, token-based tracking, hashed collection credentials,
  default-deny Firestore rules.
- **Order Intelligence**: ILMU (`ilmu-mini-v3.3`) extracts messy WhatsApp orders; the
  review table flags duplicates/amendments/ambiguity; prices always come from Firestore,
  never the AI; ambiguous rows import only with explicit approval.

## Isolation guarantees

- Demo organizations are `demo-org-*` prefixed; your demo admin has membership in **only**
  that organization.
- No access to other judges' workspaces (unique session token per workspace).
- No access to real organizations.
- Demo analytics are isolated from any real-user data.
- Rate-limited provisioning; sessions expire; cleanup deletes the demo org and auth user.

See `docs/DEMO_ARCHITECTURE.md` for the implementation details.
