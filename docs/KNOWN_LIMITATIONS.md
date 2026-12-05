# CampusFlow — Known Limitations

Honest list of what is incomplete, unverified or deliberately out of scope. Last
updated: Phase 07+08.

## Functional gaps

1. **Campaign editing UI** — campaigns are create + publish/close; editing title,
   deadline or collection info after creation requires direct Firestore work or the
   trusted API with a new slug. The data model supports updates; the admin UI form is
   create-only. Product editing is likewise create-only (adjusting stock via Inventory
   is supported with an audit trail).
2. **QR scanning requires HTTPS or localhost** — camera access is browser-restricted;
   manual code entry is the documented fallback.
3. **Order Intelligence import scope** — one product row per imported order line
   (multi-item WhatsApp messages import as separate single-item orders per customer).
4. **Demo sandbox provisioning** — requires the Firebase emulator or a configured demo
   Firebase project; there is no static fallback demo (by design — no fake demos).
5. **Fulfillment batch actions** are campaign-scoped status advances; per-order
   reordering of the packing queue is not implemented.

## Verification gaps

6. **Live-cloud verification** — nothing has been exercised against the real
   `campusflow-web` project (auth, rules, checkout). All Firebase behavior is
   emulator-verified. Checklist: `docs/PRODUCTION_READINESS.md`.
7. **Browser E2E coverage** — 6 Playwright tests cover the storefront, auth gating,
   demo page and responsive overflow. Deeper flows (full checkout click-through with
   emulator auth, ERP actions, intelligence import in-browser) are service-integration
   tested but not yet browser-scripted.
8. **ILMU live-usage limits** — live inference verified; no per-day cost guard beyond
   per-IP rate limiting and input-size bounds. For the public judge demo on a live
   project, consider forcing `ILMU_API_KEY` off (fallback parser) to control costs.

## Deliberate scope exclusions

9. **No payment gateway** — cash on collection + manual verification by design.
10. **No refunds** — the `paid → refunded` transition exists in the status model but no
    refund operation is implemented.
11. **No comprehensive visual redesign** — the design system is consistent but Phase 08's
    premium polish is partially applied (typography, spacing, states); a full design
    audit remains open.
12. **Windows-only tooling quirk** — the rollup WASM postinstall patch (no-op on Linux/
    Vercel, verified) exists because Application Control on the development machine
    blocks rollup's native binary.

## Hackathon integrity notes

- No testimonials, adoption statistics, pilot results or impact numbers exist anywhere
  in this repository or its documentation — none have been collected.
- Demo data is fictional and labeled; real-user evidence must not be fabricated.
