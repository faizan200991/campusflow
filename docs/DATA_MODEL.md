# CampusFlow — Data Model (Firestore)

> Implemented in Phase 02 (organization-scoped subcollections). Roles: owner/manager/staff
> (see docs/PERMISSIONS_MATRIX.md). All rules and transaction behavior emulator-verified;
> see docs/TEST_RESULTS.md for live-cloud status.
> All money is stored as **integer Malaysian sen** (RM 1 = 100 sen).
> Timestamps are server-generated (`serverTimestamp`); display timezone is **Asia/Kuala_Lumpur**.

## Collections

| Collection | Key fields | Notes |
|---|---|---|
| `organizations` | `name`, `slug`, `university?`, `createdAt` | One per club/vendor. Slug is URL-safe, unique. |
| `organizations/{orgId}/members` | `uid`, `role` (`owner`/`manager`/`staff`), `grantedBy`, `createdAt` | Authorization backbone; NEVER client-writable (rules deny all writes). Provisioned by trusted scripts only. |
| `users` | `displayName`, `email`, `createdAt` | Profile docs keyed by Firebase Auth UID; self-create only, updates via trusted backend. |
| `campaigns` | `organizationId`, `slug`, `title`, `status` (`draft`/`published`/`closed`/`archived`), `startsAt?`, `endsAt?`, `createdAt` | Only `published` campaigns are publicly readable. |
| `products` | `organizationId`, `campaignId`, `name`, `variants[]` (`id`, `name`, `priceSen`), `customizable?` | Variants are embedded (bounded array, ≤ ~20). |
| `inventory` (org subcollection, keyed by variantId) | `productId`, `variantId`, `variantName`, `availableQuantity`, `updatedAt` | Stock model: DECREMENT-ON-ORDER inside the checkout transaction; restored on eligible cancellation (guarded by `stockReleased`). |
| `orders` | `reference`, `campaignId`, `customerUid`, `customerName`, `customerContact?`, `items[]` (immutable product/price snapshots), `totalSen`, `paymentStatus` (`unpaid`/`paid`/`refunded`), `fulfillmentStatus` (`pending`/`confirmed`/`preparing`/`ready`/`collected`/`cancelled`), `trackingToken`, `collectionCredentialHash` (SHA-256), `stockReleased`, `collectedAt?`, `cancelledAt?` | Created ONLY through the trusted atomic transaction; reference counter (`orderCounter` on the campaign) is transactional. Credential stored hashed — plaintext returned once at creation. |
| `payments` | `orderId`, `method`, `amountSen`, `status`, `verifiedBy`, `verifiedAt` | Created by `payment:verify` (owner/manager) through the trusted API. |
| `collectionEvents` | `orderId`, `collectedBy`, `collectedAt` | Written transactionally with the collected status; duplicate collection rejected. |
| `importSessions` | `organizationId`, `campaignId`, `status` (`parsing`/`review`/`approved`/`discarded`), `extractedLines[]` | Order Intelligence working documents. |
| `auditEvents` | `organizationId`, `actorUserId`, `action`, `targetType`, `targetId`, `createdAt` | Append-only, trusted-API writes (write path lands with later-phase UI). |
| `trackingTokens` | `organizationId`, `orderId`, `createdAt` | Opaque token→order mapping for token-authorized tracking (Phase 03). Contains no customer data; client reads/writes denied. |

## Ordering & Lifecycle Rules

### Order creation (atomic transaction — implemented in Phase 02)
1. Validate payload with `checkoutSchema`.
2. Inside one transaction: re-read campaign (must be `published`), decrement each
   `inventory.availableQuantity` (abort if insufficient), generate the next sequential
   `reference` per campaign, create the order doc with
   `paymentStatus: 'unpaid'`, `fulfillmentStatus: 'awaiting_preparation'`.
3. Cancellation/restock is also transactional.

### Status transitions
- **Payment:** `unpaid → pending_verification → paid` (also `→ failed`, `paid → refunded`).
  Verified only through the trusted API by `treasurer`+ roles.
- **Fulfillment:** `awaiting_preparation → preparing → ready_for_collection → collected`
  (also `awaiting_preparation|preparing → cancelled`).
- **Collection:** allowed only when `ready_for_collection` AND payment is
  `paid` (or campaign-authorized cash-on-collection); `collectionRecords` prevents duplicates.

Payment and fulfillment status are **independent fields** — e.g. an order can be
`paid` while still `preparing`.

## Indexes (Phase 02+)

Initial composite indexes anticipated:
- `orders`: `organizationId + createdAt desc`
- `orders`: `organizationId + fulfillmentStatus + createdAt desc`
- `orders`: `campaignId + reference desc`
- `campaigns`: `organizationId + status + createdAt desc`

See `firestore.indexes.json` (populated when queries land).

## Authorization Boundaries

- Public read: only `published` campaigns and their products. **Never** orders or customer data.
- Orders: readable only by org members and the customer holding the `trackingToken`
  (via trusted API lookup, not direct queries).
- Memberships/users: readable by same-org members; writable only via trusted API or self-profile.
- `auditEvents`, `payments` verification writes: trusted API (Admin SDK) only.
- Demo orgs: full isolation keyed by per-session `judgeToken`.
