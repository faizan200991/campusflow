# CampusFlow — Project Specification

**CampusFlow — Intelligent Campus Commerce & Operations**
Built for the ILMUcode: Jom Bina Hackathon organized by YTL AI Labs.

## Problem

University clubs, societies and student entrepreneurs in Malaysian universities run temporary
sales campaigns (food, drinks, merchandise, handicrafts, fundraising products, event tickets)
and typically collect orders over WhatsApp groups and direct messages. This causes:

- Duplicate order numbering and missing or overlooked orders
- Scattered customer messages and incorrect quantities/customizations
- Manual inventory calculation and payment verification
- Inefficient preparation/packing and collection confusion
- No centralized sales records or analytics

## Solution

A centralized, real-time campus commerce platform with:

1. A public, mobile-first student ordering experience (guest checkout, no account required).
2. A professional administrative ERP for clubs and vendors.
3. Multi-organization data isolation (AIU, USM, IIUM, UUM and other institutions — no implied endorsement).
4. Reliable inventory and payment management with atomic stock reservation.
5. ILMU-powered "Order Intelligence" that migrates WhatsApp orders into structured, reviewable data.
6. Preparation and QR-based collection workflows.
7. Operational analytics and an isolated judge demonstration environment.

## Target Users

- **Primary:** club administrators, society committee members, student entrepreneurs, campus vendors.
- **Secondary:** university students (customers), campaign volunteers, treasurers and operational staff.

## Competition Weighting

| Criterion | Weight |
|---|---|
| Working product | 40% |
| Real-world usefulness | 30% |
| Creativity | 20% |
| Demo and presentation | 10% |

Priorities: functional reliability, real-world usability, data integrity, security and
measurable operational improvements. No fabricated testimonials, adoption statistics or
test results.

## Development Phases

1. **Phase 01 — Architecture and foundation** ✅ (see `docs/IMPLEMENTATION_STATUS.md`)
2. Phase 02 — Firebase authentication, Firestore security, trusted backend operations
3. Phase 03 — Public storefront, shopping cart, checkout
4. Phase 04 — Admin campaign, product, order, inventory and payment operations
5. Phase 05 — Fulfillment, collection, analytics
6. Phase 06 — ILMU Order Intelligence integration
7. Phase 07 — Interactive judge demonstration environment
8. Phase 08 — UI/UX refinement and accessibility
9. Phase 09 — End-to-end testing, deployment, real-user pilot preparation

## Technology Stack

React 18 · Vite 5 · TypeScript (strict) · Tailwind CSS 3 · React Router 6 · React Hook Form ·
Zod 3 · Lucide React · Firebase Authentication + Cloud Firestore + Firebase Admin SDK ·
Node.js serverless API (Vercel) · ILMU API (server-side only) · Vitest · Playwright (Phase 09).

See `docs/ARCHITECTURE.md` for structure decisions and `docs/THIRD_PARTY_CREDITS.md`
for dependency attribution.
