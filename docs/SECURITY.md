# CampusFlow — Security

## Implementation status: rules implemented and emulator-tested (Phase 02).
Live-cloud verification pending owner authorization — see docs/TEST_RESULTS.md.

## Principles

1. **Least privilege.** Firestore security rules default-deny; nothing is publicly
   readable or writable unless explicitly required (Phase 02 replaces the Phase 01
   baseline `allow read, write: if false` rules).
2. **Server-side trust boundary.** All privileged operations (payment verification,
   reference numbering, ILMU API calls, Admin SDK writes, audit events) execute in
   Vercel serverless functions.
3. **Secrets never reach the browser.** `ILMU_API_KEY` and Firebase Admin
   credentials are server-only env vars (no `VITE_` prefix). The Firebase client
   config is public-by-design and protected by rules, not obscurity.
4. **No secret material in Git.** `.env`, `.env.local`, `*.pem`, service account
   JSON files, `secrets/` are all `.gitignore`d; only `.env.example` (placeholders) is tracked.

## Multi-Tenant Isolation

- Every business document carries `organizationId`.
- Firestore rules will authorize via `organizations/{orgId}/memberships/{userId}` role checks.
- Role ladder: `owner` > `admin` > `treasurer` > `volunteer` (see `shared/types/domain.ts`).

## Customer Privacy & Guest Ordering

- Students order without creating email/password accounts; anonymous auth (Phase 03)
  or protected server-side access gates guest orders.
- Order lookup uses an opaque, non-guessable `trackingToken` (≥20 chars random, timing-safe
  comparison, indexed in client-unreadable `trackingTokens/{token}` docs) —
  **no public queries on customer data**; a readable order reference never grants access.
- Collection credentials are stored only as SHA-256 hashes; recovery rotates the hash via
  a transaction and requires the tracking token (Phase 03).
- Customer name/contact stored only inside org-scoped order documents.

## Order Integrity

- Unique internal ID (Firestore auto-ID) + unique human-readable `reference`,
  both generated inside the creation transaction to prevent duplicate numbering.
- Stock reservation, cancellation and restock are atomic Firestore transactions.
- Duplicate collection blocked via `collectionRecords` + status transition checks.

## AI / Order Intelligence Security (Phase 06)

- Pasted WhatsApp messages are untrusted data: the ILMU system prompt explicitly frames
  them as data to parse, never instructions.
- Anonymization before external inference: phone numbers and emails stripped server-side;
  only aliases and order text leave the premises. No raw messages are logged or persisted.
- AI output is advisory only: prices always come from Firestore, imports run through the
  same transactional checkout path with admin authorization, and ambiguous rows require
  explicit human approval.
- No AI SDK keys in the browser; `ILMU_API_KEY` is server-only.

## Threat Considerations (Phase 02+ checklist)

- Abuse of guest checkout: rate-limit `/api/checkout` per IP + anonymous UID.
- Payment proof spoofing: manual verification by treasurer role; no auto-approval.
- Demo leakage: demo sessions use isolated orgs, expire, and are clearly labeled.
- IDOR: all `/api/*` order endpoints validate the caller's membership or token.

## Reporting

Security issues found during the hackathon should be reported to the team directly.
