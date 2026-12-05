# CampusFlow — API Reference

Base path: `/api` (Vercel serverless in production; local dev server on `:3001` via
`npm run api:dev` and the Vite proxy during development).

All responses use one envelope:

```jsonc
// success
{ "ok": true, "data": { ... }, "requestId": "req_..." }
// failure
{ "ok": false, "error": { "code": "forbidden", "message": "..." }, "requestId": "req_..." }
```

Status codes: 400 invalid/validation, 401 missing/invalid token, 403 permission denied,
404 not found, 405 wrong method, 409 conflict (duplicate/stock/status), 429 rate limited,
500 internal (stack traces never exposed in production).

Authentication: every endpoint except `/api/health` requires `Authorization: Bearer <Firebase ID token>`.
The server verifies the token with the Admin SDK and derives identity from it — client-supplied
roles, prices and organization claims are never trusted.

## Endpoints

### GET /api/catalog (Phase 03, public, no auth)
Sanitized storefront reads. Rate limited (120/min/IP). Query parameters validated, responses bounded (≤50 campaigns, ≤100 products).

| Query | Returns |
|---|---|
| (none) / `search` / `university` / `category` / `limit` | `{ campaigns: [...] }` — published only, sorted by soonest closing |
| `organizationSlug` + `campaignSlug` | `{ campaign }` — published only; drafts/closed 404 |
| `organizationSlug` + `campaignSlug` + `products=1` | `{ campaign, products }` — variants + live `availableQuantity` |

Excluded from all responses: customer data, payments, admin fields (`orderCounter`, hashes), draft campaigns, private org data.

### GET /api/orders/track/:trackingToken (Phase 03, token-authorized)
Order tracking by the **secret tracking token** (≥20 chars). The readable reference never grants access. Rate limited (30/min/IP) against brute force. Returns sanitized order: reference, items, totals, payment/fulfillment status — no customer contact fields.

### POST /api/orders/track/:trackingToken `{ "intent": "regenerate-credential" }`
Secure collection-credential recovery for the token holder. Returns a NEW plaintext credential once; only its hash is stored. Rejected for collected/cancelled orders. (Phase 03)

### GET /api/admin/fulfillment / POST /api/admin/fulfillment (Phase 05)
Preparation summary (consolidated quantities by product+variant+customization, cancelled
excluded, paid/unpaid split) and batch fulfillment updates (per-order success/failure
results; `collected` transitions rejected). Auth: order:read / order:write.

### GET+POST /api/admin/collection (Phase 05)
Collection desk: `intent: 'preview'` verifies a presented collection code against stored
hashes (preview only - nothing is collected), `intent: 'confirm'` performs the atomic
collection. GET returns recent collection history. Auth: collection:confirm. Rate limited.

### POST /api/intelligence (Phase 06)
WhatsApp text \> structured extraction rows. Auth: intelligence:use (owner/manager).
Input anonymized server-side (phone/email stripped) before any external call; messages
treated as untrusted data; bounded input (20k chars), 10/min rate limit. Uses ILMU when
`ILMU_API_KEY` is configured, otherwise the deterministic fallback parser - the response
`source` field (`ilmu` | `fallback`) always identifies the true origin. Creates an
importSession (no raw messages persisted).

### POST /api/intelligence/import (Phase 06)
Import approved rows through the transactional order service (real prices from Firestore,
inventory reservation, references, credentials). Row-level idempotency keys scoped to
(admin, session, row). Per-row success/failure results. Auth: intelligence:use.

### POST/GET/DELETE /api/demo (Phase 07)
Judge sandbox: POST provisions an isolated demo workspace (rate-limited, bounded);
GET validates/resumes a judge token session; DELETE cleans up (recursive demo-org
deletion + auth user removal, token-required). No authentication - public judge entry.

### GET /api/health
Unauthenticated liveness probe. → `{ ok: true, service: "campusflow-api", phase: "..." }`

### GET /api/auth/context
Returns the verified identity and memberships. Anonymous sessions return empty memberships.
Auth: any signed-in session.
```jsonc
// data
{ "uid": "...", "email": null, "isAnonymous": false,
  "memberships": [ { "organizationId": "...", "organizationName": "...",
                     "organizationSlug": "...", "university": "...", "role": "owner" } ] }
```

### POST /api/campaigns
Create a draft campaign, or `{ "intent": "action" }` to publish/close.
Auth: `campaign:write`.
```jsonc
// create
{ "organizationId": "...", "title": "...", "slug": "my-campaign", "description": "...",
  "startsAt": 1700000000000, "endsAt": 1790000000000 }
// action
{ "intent": "action", "organizationId": "...", "campaignId": "...", "action": "publish" | "close" }
// → { "campaignId": "..." } (201 on create)
```
Transitions enforced: draft→published (publish), published→closed (close).

### POST /api/products
Create a product with variants (seeds inventory per variant), or
`{ "intent": "availability" }` to update stock.
Auth: `product:write` / `inventory:write` respectively.
```jsonc
{ "organizationId": "...", "campaignId": "...", "name": "Nasi Lemak", "customizable": true,
  "variants": [ { "name": "Regular", "priceSen": 500, "availableQuantity": 40 } ] }
// availability
{ "intent": "availability", "organizationId": "...", "variantId": "v_...", "availableQuantity": 25 }
// → { "productId": "..." } / { "variantId": "..." }
```

### POST /api/orders — the checkout endpoint
Auth: any verified session (anonymous allowed). Rate limit: 20/min per IP.
`intent` selects the operation:

```jsonc
// create (default) — atomic transaction, server-side price recalculation
{ "intent": "create", "organizationId": "...", "campaignId": "...",
  "customerName": "...", "customerContact": "optional",
  "items": [ { "productId": "...", "variantId": "...", "quantity": 2, "customization": "..." } ],
  "idempotencyKey": "client-generated-uuid" }
// → 201 { "orderId", "reference", "trackingToken", "totalSen",
//          "paymentStatus": "unpaid", "fulfillmentStatus": "pending" }
```
- Prices are read authoritatively from Firestore; the client never sets them.
- Stock is decremented inside the same transaction; insufficient stock → 409 and no
  partial changes.
- Idempotency is scoped to `(uid, idempotencyKey)`; retries return the original order.
- The collection credential is returned by creation only (not stored in plaintext —
  only its SHA-256 hash is persisted).

```jsonc
// cancel — customer cancels own pending/confirmed order, or staff via order:write
{ "intent": "cancel", "organizationId": "...", "orderId": "..." }
// verify-payment — owner/manager only; marks unpaid → paid
{ "intent": "verify-payment", "organizationId": "...", "orderId": "...", "method": "cash"|"transfer"|"qr" }
// update-fulfillment — staff+; valid transitions only (pending→confirmed→preparing→ready→collected;
//                      pending|confirmed→cancelled)
{ "intent": "update-fulfillment", "organizationId": "...", "orderId": "...", "to": "confirmed" }
// confirm-collection — staff+; requires paid + ready + matching credential; one-time only
{ "intent": "confirm-collection", "organizationId": "...", "orderId": "...",
  "collectionCredential": "..." }
```

## Error examples

| Scenario | Status | code |
|---|---|---|
| Missing/expired bearer token | 401 | `unauthorized` |
| Anonymous session calls ERP endpoint | 403 | `forbidden` |
| Staff attempts `payment:verify` | 403 | `forbidden` |
| Campaign not published / closed | 400 | `bad_request` |
| Variant unavailable | 400 | `bad_request` |
| Out of stock | 409 | `conflict` |
| Repeated checkout with same idempotency key (in-flight) | 409 | `conflict` |
| Invalid status transition | 409 | `conflict` |
| Collection credential mismatch / already collected | 400 / 409 | `bad_request` / `conflict` |

## Not implemented in Phase 02

Public storefront projections endpoints, order listing/pagination endpoints, and all
Phase 03+ UI flows. Order tracking by token will arrive with the Phase 03/05 public pages.
