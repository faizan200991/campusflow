# CampusFlow — Data Model (Firestore)

> Phase 01 defines the contracts. Firestore collections are created in Phase 02.
> All money is stored as **integer Malaysian sen** (RM 1 = 100 sen).
> Timestamps are server-generated (`serverTimestamp`); display timezone is **Asia/Kuala_Lumpur**.

## Collections

| Collection | Key fields | Notes |
|---|---|---|
| `organizations` | `name`, `slug`, `university?`, `createdAt` | One per club/vendor. Slug is URL-safe, unique. |
| `organizations/{orgId}/memberships` | `userId`, `role` (`owner`/`admin`/`treasurer`/`volunteer`), `createdAt` | Authorization backbone for rules. Subcollection. |
| `users` | `displayName`, `email`, `defaultOrganizationId?` | Public-ish profile docs keyed by Firebase Auth UID. |
| `campaigns` | `organizationId`, `slug`, `title`, `status` (`draft`/`published`/`closed`/`archived`), `startsAt?`, `endsAt?`, `createdAt` | Only `published` campaigns are publicly readable. |
| `products` | `organizationId`, `campaignId`, `name`, `variants[]` (`id`, `name`, `priceSen`), `customizable?` | Variants are embedded (bounded array, ≤ ~20). |
| `inventory` | `productId`, `variantId`, `availableQuantity`, `updatedAt` | Per org. Reserved units exist only inside active transactions. |
| `orders` | `reference`, `organizationId`, `campaignId`, `trackingToken`, `customerName`, `customerContact`, `items[]`, `totalSen`, `paymentStatus`, `fulfillmentStatus`, `collectedAt?`, `createdAt` | `id` is the Firestore auto-ID; `reference` is the human-readable number (e.g. `CF-AIU-0142`) generated inside the creation transaction. `trackingToken` is a random ≥20-char opaque token. |
| `payments` | `orderId`, `method` (`cash`/`transfer`/`qr`), `amountSen`, `status`, `verifiedByUserId?`, `verifiedAt?` | Verification writes happen via trusted API only. |
| `collectionRecords` | `orderId`, `collectedBy`, `collectedAt` | Written by the QR collection desk; uniqueness prevents double-collection. |
| `importSessions` | `organizationId`, `campaignId`, `status` (`parsing`/`review`/`approved`/`discarded`), `extractedLines[]` | Order Intelligence working documents. |
| `auditEvents` | `organizationId`, `actorUserId`, `action`, `targetType`, `targetId`, `createdAt` | Append-only; write-only from trusted API. |
| `demoSessions` | `organizationId`, `judgeToken`, `expiresAt` | Isolated per-judge demo orgs (Phase 07). |

## Ordering & Lifecycle Rules

### Order creation (atomic transaction — Phase 03)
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
