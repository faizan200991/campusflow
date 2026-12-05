# CampusFlow — Checkout Flow

End-to-end data flow for a guest order (implemented Phase 03, backend Phase 02).

```
Student (browser)                     Trusted backend                     Firestore
────────────────────                  ───────────────                     ─────────
1. Browse /catalog (public GET)  ──►  public-catalog service         ──►  reads published
   campaigns + products + stock       (sanitized projections)             campaigns/products/inventory

2. Cart in localStorage               —                                  —
   (non-sensitive only)

3. Confirm order:
   - anonymous signIn            ──►  Firebase Auth (anonymous)
   - POST /api/orders create     ──►  requireIdentity (ID token)  ──►
   with idempotencyKey                orders.ts createOrder:
                                      • idempotency claim (tx)
                                      • campaign published? window? (tx)
                                      • read products (authoritative
                                        prices, campaign match) (tx)
                                      • read inventory sufficiency (tx)
                                      • THEN writes: decrement stock,
                                        bump reference counter, persist
                                        order w/ price snapshots,
                                        idempotency doc, trackingTokens
                                        index  (ALL atomic)

4. Success response              ◄──  orderId, reference,
   (cart cleared ONLY now)            trackingToken,
                                      collectionCredential (shown ONCE)

5. Failure handling:
   - 409 conflict (stock/price)  → user reviews cart, retries with a NEW
                                    idempotency key (new attempt)
   - network failure             → cart preserved; retrying with the SAME
                                    key cannot double-order

6. Tracking                    ──►  GET /api/orders/track/:token ──►  trackingTokens lookup
   (secret token required)            + token re-verified on order       + order read
7. Lost collection code        ──►  POST regenerate-credential   ──►  rotate hash in tx
   (same token required)             (plaintext returned once)
```

## Security properties

- **Pricing authority:** the browser never sets prices; the transaction reads them from Firestore.
- **Atomicity:** stock decrement, reference generation and order persistence share one transaction; failures leave no partial changes.
- **Idempotency:** scoped to `(uid, idempotencyKey)`; retries of the same attempt return the original order; the UI keeps a stable key across automatic retries and rotates it only for deliberate new attempts.
- **Access control:** order details require the secret tracking token (≥20 chars, `base64url`, timing-safe comparison) — never just the readable reference. `trackingTokens/{token}` contains no customer data and is client-unreadable (rules deny all).
- **Credential handling:** the collection credential is generated once, shown once, stored hashed. Regeneration requires the tracking token and is rejected for collected/cancelled orders — so idempotent retries can never permanently lock a customer out.
- **No payment automation:** orders start `unpaid`; only `payment:verify` (owner/manager) transitions them.

## Known limitation

Anonymous guest sessions live in the browser's local storage. If a student clears their
browser data, the anonymous UID changes — but the **tracking token remains valid**, so
order access and credential recovery are unaffected (that is why tracking is token-based,
not session-based).
