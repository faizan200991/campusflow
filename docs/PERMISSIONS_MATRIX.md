# CampusFlow — Permissions Matrix

Roles: **owner** > **manager** > **staff** (organization staff roles) and
**customer** (any authenticated session without a staff membership, including anonymous).

| Permission | owner | manager | staff | customer |
|---|---|---|---|---|
| `org:manage` (settings, memberships) | ✅ | — | — | — |
| `campaign:read` (drafts/private) | ✅ | ✅ | ✅ | published only |
| `campaign:write` (create/update/publish/close) | ✅ | ✅ | — | — |
| `product:read` | ✅ | ✅ | ✅ | published only |
| `product:write` | ✅ | ✅ | — | — |
| `order:read` | ✅ | ✅ | ✅ | own orders only |
| `order:write` (status transitions) | ✅ | ✅ | ✅ | own pending orders: cancel |
| `inventory:read` | ✅ | ✅ | ✅ | — |
| `inventory:write` | ✅ | ✅ | — | — |
| `payment:read` | ✅ | ✅ | — | — |
| `payment:verify` | ✅ | ✅ | — | — |
| `collection:confirm` | ✅ | ✅ | ✅ | — |
| `analytics:read` | ✅ | ✅ | — | — |
| `intelligence:use` (Phase 06) | ✅ | ✅ | — | — |

## Enforcement points

1. **Firestore security rules** (`firestore.rules`) — client-side access control.
   Membership docs are never client-writable, so role self-promotion is impossible.
2. **Trusted API middleware** (`server/lib/api/middleware.ts`) — every endpoint verifies
   the Firebase ID token, loads the membership doc from Firestore, and checks the
   permission via `roleHasPermission()` before executing.
3. **Hidden sidebar items are never an enforcement mechanism.**

## Granting roles

Only through trusted operations (`scripts/provision-owner.ts` or Admin SDK). The
membership document records `grantedBy`. Clients cannot create or modify membership
documents (rules: `allow write: if false`).

## Customers

- Anonymous sessions can create orders through `/api/orders` and read **only** their own
  order documents (rule: `resource.data.customerUid == request.auth.uid`).
- A human-readable order reference does **not** grant access — lookup requires the
  session's UID to match the order's `customerUid`.
- Anonymous sessions are explicitly rejected from ERP endpoints (`assertNotAnonymous`).
