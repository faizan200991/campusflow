# CampusFlow — AI Integration (Order Intelligence)

> Phase 01 defines the architecture only. **No live AI calls are implemented yet.**

## Purpose

Order Intelligence migrates unstructured WhatsApp group orders — English, Bahasa
Malaysia and Manglish — into structured, reviewable order data.

## Capabilities (Phase 06)

- Identify customers using anonymized aliases (never raw phone numbers in review UI)
- Extract products, quantities and customizations
- Detect repeated numbering, potential duplicates and order amendments
- Flag ambiguous entries for human attention
- Match extracted items against the campaign product catalogue
- Present a reviewable extraction table; **orders are created only after admin approval**

## ILMU API

- Documentation: https://docs.ilmu.ai/docs/getting-started/overview
- Base URL: `https://api.ilmu.ai/v1`
- Initial model: `ilmu-mini-v3.3` (configurable via `ILMU_MODEL` env var)
- Auth via `ILMU_API_KEY` — **server-side only**, injected in Vercel serverless functions

## Architecture

`server/lib/ai/provider.ts` defines:

```ts
interface AiProvider {
  readonly name: string
  extractOrders(request: ExtractOrdersRequest): Promise<ExtractedOrderLine[]>
}
```

Two implementations (Phase 06):

1. **`IlmuAiProvider`** — calls ILMU with the campaign catalogue and raw messages.
2. **Deterministic fallback parser** — rule-based extraction (regex + catalogue fuzzy
   matching) used when the ILMU runtime API is unavailable. The app must remain
   fully operational without ILMU access; the fallback feeds the same review table
   with lower-confidence results.

Selection is server-side configuration; the browser only ever receives extraction
results for the review table.

## Data Flow

```
Admin uploads pastes WhatsApp messages
  → POST /api/intelligence/extract (creates ImportSession, status=parsing)
  → provider.extractOrders() → extractedLines[] (status=review)
  → Admin reviews/edits/approves in the review table
  → POST /api/intelligence/approve (creates orders via the same atomic
     transaction as normal checkout; status=approved)
```

## Safety Rules

- Every extracted line carries a confidence level and flags
  (`possible_duplicate` / `ambiguous` / `repeated_numbering` / `amendment`).
- No order is created without explicit admin approval.
- Raw customer identifiers are alias-anonymized before display.
- Extraction results never bypass checkout validation (`checkoutSchema`).
