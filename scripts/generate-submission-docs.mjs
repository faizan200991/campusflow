/**
 * Submission document generator — DOCX files with embedded live screenshots.
 * Generates: Project Description, Executive Summary, Technical Documentation
 * (System Architecture, ILMU AI Integration, Testing & Validation, Deployment
 * Guide), and Real-User Testing Report / Consent Feedback TEMPLATES.
 */
import {
  Document, Packer, Paragraph, TextRun, HeadingLevel, ImageRun, AlignmentType,
  LevelFormat, convertInchesToTwip,
} from 'docx'
import fs from 'node:fs'
import path from 'node:path'

const SHOTS = 'screenshots'
const img = (name, width = 6.2) => {
  const file = path.join(SHOTS, name + '.png')
  if (!fs.existsSync(file)) {
    console.warn('missing screenshot:', name)
    return new Paragraph({ children: [new TextRun({ text: `[screenshot ${name} not captured]`, italics: true })] })
  }
  return new Paragraph({
    alignment: AlignmentType.CENTER,
    spacing: { before: 200, after: 100 },
    children: [new ImageRun({ data: fs.readFileSync(file), transformation: { width: width * 96, height: width * 96 * 0.625 } })],
  })
}
const caption = (text) => new Paragraph({
  alignment: AlignmentType.CENTER,
  spacing: { after: 300 },
  children: [new TextRun({ text, italics: true, size: 18, color: '666666' })],
})
const H1 = (t) => new Paragraph({ spacing: { before: 400, after: 200 }, children: [new TextRun({ text: t, ...H1RUN })] })
const H2 = (t) => new Paragraph({ spacing: { before: 300, after: 150 }, children: [new TextRun({ text: t, ...H2RUN })] })
const P = (t, opts = {}) => new Paragraph({ spacing: { after: 150 }, children: [new TextRun({ text: t, size: 22, ...opts })] })
const B = (t) => new Paragraph({ text: t, bullet: { level: 0 }, spacing: { after: 80 }, children: [new TextRun({ text: t, size: 22 })] })
const TITLE = (t, sub) => new Paragraph({
  alignment: AlignmentType.CENTER, spacing: { before: 2000, after: 300 },
  children: [new TextRun({ text: t, size: 56, bold: true })],
})
const SUB = (t) => new Paragraph({
  alignment: AlignmentType.CENTER, spacing: { after: 200 },
  children: [new TextRun({ text: t, size: 26, color: '047857', bold: true })],
})
const META = (t) => new Paragraph({
  alignment: AlignmentType.CENTER, spacing: { after: 100 },
  children: [new TextRun({ text: t, size: 20, color: '888888' })],
})

const H1RUN = { size: 36, bold: true, color: '064e3b' }
const H2RUN = { size: 28, bold: true, color: '047857' }

async function save(doc, name) {
  try {
    const document = new Document({ sections: doc.sections })
    const buffer = await Packer.toBuffer(document)
    fs.writeFileSync(name, buffer)
    console.log('written:', name)
  } catch (error) {
    console.error('FAILED:', name, '-', error instanceof Error ? error.message.slice(0, 150) : error)
    throw error
  }
}

const COVER_META = [
  META('ILMUcode: Jom Bina Hackathon — YTL AI Labs'),
  META('https://campusflow-ten-gules.vercel.app'),
  META('github.com/faizan200991/campusflow'),
  META('December 2026'),
]

// ── 1. Project Description ─────────────────────────────────────────────────
const projectDescription = {
  sections: [{
    children: [
      TITLE('CampusFlow'), SUB('Intelligent Campus Commerce & Operations'), ...COVER_META,
      H1('1. Project Description'),
      H2('The Problem'),
      P('University clubs, societies and student entrepreneurs across Malaysian universities run temporary sales campaigns — food fundraisers, merchandise drops, event tickets, handmade goods. Orders are collected through WhatsApp groups and direct messages, which causes: duplicate order numbering; missed or overlooked messages; incorrect quantities and customizations; manual stock counts; unverified payments; inefficient preparation and packing; and no consolidated sales record.'),
      H2('The Solution'),
      P('CampusFlow is a centralized, real-time campus commerce platform with two sides sharing one authoritative Firebase database:'),
      B('A mobile-first student storefront — browse published campaigns, choose variants and customizations, check out as a guest (anonymous authentication, no account needed), receive a live tracking page and a collection QR code.'),
      B('A full administrative ERP — 11 role-gated modules: Overview dashboard with live KPIs and charts, Campaigns, Products, Orders, Inventory (atomic adjustments with audit trail), Payments (cash/transfer/QR verification), Fulfillment (aggregated preparation quantities and batch operations), Collection (camera QR scanning + manual entry), Order Intelligence (ILMU AI), Analytics, and Settings.'),
      H2('Key Differentiators'),
      B('Transactional integrity: every order is created in a Firestore transaction — server-side prices, atomic stock reservation, unique references, idempotent retries.'),
      B('Order Intelligence (flagship): ILMU AI (ilmu-mini-v3.3) extracts structured orders from messy multilingual WhatsApp messages; duplicates, amendments and ambiguity are flagged; nothing imports without explicit administrator approval and prices always come from the database.'),
      B('Honest empty states and labeled fictional data — no fabricated metrics anywhere.'),
      H1('2. Screenshots — Desktop (1440px)'),
      img('desktop-01-home'), caption('Public homepage — hero, search, live showcase campaigns'),
      img('desktop-02-campaigns'), caption('Campaign directory with search and filters'),
      img('desktop-03-storefront'), caption('Campaign storefront — products, variants, stock'),
      img('desktop-erp-02-overview'), caption('Admin ERP — Overview dashboard with live KPIs and order-volume chart'),
      img('desktop-erp-04-orders'), caption('Admin ERP — Orders table (30/page, filters, CSV export)'),
      img('desktop-erp-06-analytics'), caption('Admin ERP — Analytics (trends, demand rankings, campaign comparison)'),
      H1('3. Screenshots — Mobile (390px)'),
      img('mobile-01-home', 3.2), caption('Homepage at 390px — mobile-first'),
      img('mobile-02-campaigns', 3.2), caption('Campaign directory at 390px'),
      img('mobile-erp-01-overview', 3.2), caption('ERP Overview at 390px'),
      H1('4. Technology'),
      P('React 18, Vite 5, TypeScript (strict), Tailwind CSS, React Router, Zod, Firebase (Authentication + Cloud Firestore + Admin SDK), Vercel serverless (single API gateway), ILMU API, Playwright, Recharts.'),
    ],
  }],
}

// ── 2. Executive Summary ───────────────────────────────────────────────────
const executiveSummary = {
  sections: [{
    children: [
      TITLE('CampusFlow'), SUB('Executive Summary'), ...COVER_META,
      H1('One-line pitch'),
      P('CampusFlow replaces WhatsApp-group order chaos for Malaysian university clubs with a transaction-safe ordering platform, a live operations ERP, and AI-powered migration of existing WhatsApp orders.'),
      H1('What it does'),
      P('Students order from club campaigns without creating an account: browse, customize, pay on collection, track in real time, and show a QR code at handover. Club administrators manage the full lifecycle — publishing campaigns, stock, payment verification, fulfillment, and collection — from a professional ERP where every metric is computed from real records.'),
      H1('The flagship: Order Intelligence'),
      P('Clubs keep receiving orders in WhatsApp. CampusFlow lets an administrator paste those messages; ILMU AI (ilmu-mini-v3.3) extracts customers, products, quantities and customizations — flagging duplicates, amendments and ambiguous references — and after explicit human review the approved rows are imported through the same transactional checkout logic used by the storefront. Prices always come from the database; the AI never writes directly.'),
      H1('Architecture in brief'),
      P('React SPA (code-split, 34 KB gzipped initial bundle) + Firebase Auth/Firestore (default-deny multi-tenant rules) + a single consolidated Vercel serverless API gateway (Hobby-plan compatible) that calls the ILMU API server-side only. Anonymous auth for guests, email/password for staff, role-based access control enforced in both Firestore rules and the API middleware.'),
      H1('Engineering quality'),
      B('51 unit tests, 8 security-rules tests, 22 service-integration tests, 9 browser E2E tests — all passing.'),
      B('Zero lint errors, strict TypeScript, reproducible npm ci.'),
      B('Live ILMU inference verified against the production endpoint.'),
      B('Secrets never committed; demo sessions isolated; production deployment live on Vercel.'),
      H1('Deployment'),
      P('Live at https://campusflow-ten-gules.vercel.app — Vercel + Firebase (campusflow-web). Railway backup configuration committed. Full deployment guide in docs/VERCEL_DEPLOYMENT.md.'),
      H1('Honest scope'),
      P('All demonstration data is fictional and labeled. No user testimonials or adoption statistics are claimed — a consented real-user pilot procedure is documented and ready (docs/REAL_USER_PILOT.md).'),
    ],
  }],
}

// ── 3. System Architecture ─────────────────────────────────────────────────
const systemArchitecture = {
  sections: [{
    children: [
      TITLE('CampusFlow — System Architecture'), ...COVER_META,
      H1('High-level topology'),
      P('Three tiers: a React SPA on Vercel\'s CDN; a single consolidated Node.js serverless API gateway; and Firebase (Authentication + Cloud Firestore) as the authoritative data store. The ILMU API is called exclusively server-side.'),
      P('Browser (React SPA, code-split)  →  Vercel serverless API gateway (/api/*, single function routing 16 endpoint patterns)  →  Firebase Auth + Cloud Firestore (multi-tenant, default-deny rules)  |  ILMU API (server-side only, anonymized input).'),
      H1('Frontend'),
      B('React 18 + TypeScript strict + Tailwind CSS; path-aliased feature modules (storefront, admin, auth, demo).'),
      B('Route-level code splitting: initial bundle 34 KB gzipped; Recharts and QR libraries load on navigation.'),
      B('State: React Context (auth session, cart, organization); 20s authenticated polling for ERP freshness (documented — not push).'),
      H1('API Gateway'),
      B('One Vercel function (Hobby 12-function limit) routing 16 endpoint patterns to handlers in server/handlers with shared middleware: Firebase ID-token verification, membership lookup, role permission checks (owner > manager > staff), Zod validation, rate limiting, structured JSON errors (config errors surfaced, stack traces hidden).'),
      B('Native ESM: all relative imports carry explicit .js extensions; verified with a per-file ESM transpile reproducing @vercel/node behavior.'),
      H1('Data layer'),
      B('Organization-scoped Firestore: organizations/{orgId}/{members, campaigns, products, inventory, orders, payments, collectionEvents, importSessions, auditEvents, idempotency} + users + trackingTokens + demoSessions + aiUsageCounters.'),
      B('Monetary values are integer Malaysian sen everywhere; timestamps server-controlled; displayed in Asia/Kuala_Lumpur.'),
      B('Order creation is one Firestore transaction: idempotency claim, campaign eligibility, authoritative prices, stock sufficiency, then writes (inventory decrement, reference counter, immutable price snapshots, tracking-token index).'),
      H1('Security model'),
      B('Default-deny Firestore rules; membership documents are never client-writable (no self-role-grant).'),
      B('Orders are private: access requires the secret tracking token (timing-safe comparison) or matching customerUid; public reads cover only published campaigns/products.'),
      B('Collection credentials stored as SHA-256 hashes; recovery rotates the hash via transaction and requires the tracking token.'),
      B('Anonymous sessions cannot access ERP endpoints; demo organizations are demo-org-prefixed with dedicated users and session TTLs.'),
      img('desktop-erp-02-overview'), caption('ERP Overview — data served by the gateway from Firestore'),
      H1('Deployment'),
      B('Vercel: static SPA + one serverless function; rewrites keep /api/* off the SPA fallback. Railway backup committed (railway.json + railway-server.mjs).'),
    ],
  }],
}

// ── 4. ILMU AI Integration ─────────────────────────────────────────────────
const ilmuIntegration = {
  sections: [{
    children: [
      TITLE('CampusFlow — ILMU AI Integration'), ...COVER_META,
      H1('Overview'),
      P('Order Intelligence is CampusFlow\'s flagship feature: it migrates fragmented WhatsApp orders into structured, reviewable data. Live inference uses the ILMU API (base URL https://api.ilmu.ai/v1, model ilmu-mini-v3.3) through the OpenAI-compatible chat-completions interface — verified live against the production endpoint.'),
      H1('Pipeline'),
      B('1. Input — administrator selects a campaign and pastes WhatsApp messages (bounded at 20,000 characters).'),
      B('2. Anonymization — phone numbers and emails are stripped server-side before anything leaves the premises; messages are treated strictly as data (prompt-injection framing in the system prompt).'),
      B('3. Extraction — ILMU returns strict JSON: customer aliases, matched products, quantities, customizations, confidence levels and flags. Zod-style validation drops malformed rows, fractional/overflow quantities and unknown flags.'),
      B('4. Review — an editable table flags duplicates, repeated list numbers, amendments and ambiguous references; uncertain rows start unapproved; quantities and product names are correctable.'),
      B('5. Import — approved rows flow through the same transactional checkout path as the storefront: authoritative Firestore prices, atomic inventory reservation, unique references, hashed collection credentials. Row-level idempotency keys prevent double imports.'),
      H1('Deterministic fallback'),
      P('When ILMU is unavailable (missing key, timeout, API failure), a rule-based parser handles English, Bahasa Malaysia and Manglish: number words (dua, tiga), pattern-based quantities (2x, x2), fuzzy product matching ("choc drink" → Iced Chocolate), duplicate-number preservation, amendment and reference detection. It never invents products or quantities, and its output is always labeled "Local rule-based parser" — never as ILMU output.'),
      H1('Cost and abuse controls'),
      B('Persistent Firestore counters: demo sessions are capped at 3 live extractions (aiUsageCounters/demo:{sessionId}); the fallback engages automatically with a clear notice.'),
      B('DEMO_DISABLE_LIVE_AI=true forces the fallback for all demo sessions while real administrators keep live inference.'),
      B('Rate limiting per IP; single bounded attempt then fallback; no raw messages logged or persisted.'),
      H1('Live verification'),
      P('Verified 2026-12-05 against the production ILMU endpoint with the hackathon sample messages: customers preserved across duplicate list numbers, amendment and ambiguity flags correct, quantities and customizations extracted, no invented data. The response source field ("ilmu" vs "fallback") always identifies the true origin.'),
    ],
  }],
}

// ── 5. Testing & Validation ────────────────────────────────────────────────
const testingValidation = {
  sections: [{
    children: [
      TITLE('CampusFlow — Testing & Validation Report'), ...COVER_META,
      H1('Summary'),
      P('90 automated tests across four tiers, all passing, plus live ILMU verification and a production smoke test. Every claim maps to a defined verification tier.'),
      H1('Results by tier'),
      B('Unit (Vitest): 51/51 — money math (integer sen), status transitions, role permissions, schemas, cart logic, config parsing, AI response validation, intelligence parser.'),
      B('Firestore security rules (emulator): 8/8 — public reads limited to published campaigns; orders private; no self-role-grant; cross-organization denial; inventory/pricing write denial.'),
      B('Service integration (emulator): 22/22 — atomic checkout with server-side price recalculation, idempotent retries, concurrent-checkout oversell prevention, cancellation/restock, payment and collection transitions, catalog sanitization, fulfillment aggregation, collection desk, analytics scoping, intelligence import vertical.'),
      B('Browser E2E (Playwright/Chromium): 9/9 — storefront rendering, campaign filters, empty states, auth gating, demo sandbox, 360px overflow checks, and a full business-flow scenario (demo provisioning → storefront order → confirmation with reference).'),
      B('Live ILMU inference: verified 2026-12-05 with the production endpoint and sample messages.'),
      H1('Verification tier definitions'),
      B('Unit — pure logic, no I/O.'),
      B('Service integration — real service layer against Firestore emulators.'),
      B('Security rules — rules file evaluated by the emulator.'),
      B('Browser E2E — Playwright driving real Chromium against the dev/deployed stack.'),
      B('Live cloud — against the real Firebase project (admin smoke test performed; full checklist in docs/PRODUCTION_READINESS.md).'),
      H1('Bugs found by tests (and fixed)'),
      B('Read-after-write ordering violation in the checkout transaction (caught by integration tests).'),
      B('jsdom fetch patch defeating transaction conflict detection (emulator suites moved to node environment).'),
      B('107px horizontal overflow at 360px (caught by browser test).'),
      B('Native ESM ERR_MODULE_NOT_FOUND in the Vercel function runtime (caught by production smoke test).'),
      H1('Commands'),
      P('npm test (unit) · npm run test:rules · npm run test:integration · npx playwright test · npm run lint · npx tsc -b --force · npm run build.'),
    ],
  }],
}

// ── 6. Deployment Guide ────────────────────────────────────────────────────
const deploymentGuide = {
  sections: [{
    children: [
      TITLE('CampusFlow — Deployment Guide'), ...COVER_META,
      H1('Stack'),
      P('Vercel (SPA + single consolidated serverless API function) and Firebase project campusflow-web (Authentication + Firestore). A Railway backup configuration is committed.'),
      H1('Environment variables (Vercel → Settings → Environment Variables)'),
      B('VITE_FIREBASE_API_KEY / AUTH_DOMAIN / PROJECT_ID=campusflow-web / STORAGE_BUCKET / MESSAGING_SENDER_ID / APP_ID — client Firebase config.'),
      B('FIREBASE_PROJECT_ID=campusflow-web and FIREBASE_SERVICE_ACCOUNT_JSON (full service-account JSON on one line) — server-only Admin SDK credentials.'),
      B('ILMU_API_KEY, ILMU_API_BASE_URL=https://api.ilmu.ai/v1, ILMU_MODEL=ilmu-mini-v3.3 — Order Intelligence.'),
      B('DEMO_DISABLE_LIVE_AI=true — force demo sessions onto the labeled fallback (cost control).'),
      H1('Firebase console steps'),
      B('Authentication → enable Email/Password and Anonymous providers.'),
      B('Authentication → Settings → Authorized domains → add the Vercel domain.'),
      B('Firestore → create database; deploy rules and indexes:'),
      P('firebase deploy --only firestore:rules,firestore:indexes --project campusflow-web'),
      H1('Provision the first administrator'),
      P('With FIREBASE_PROJECT_ID and FIREBASE_SERVICE_ACCOUNT_PATH set (in .env.local or the environment):'),
      P('npx tsx --tsconfig tsconfig.app.json scripts/provision-owner.ts -- --org-name "Your Club" --org-slug your-club --university "Your University" --email admin@example.com'),
      H1('Seed the showcase dataset (optional, judges see a populated ERP)'),
      P('npx tsx --tsconfig tsconfig.app.json scripts/seed-showcase.ts -- --confirm-production --service-account "path\\to\\serviceAccount.json"'),
      H1('Smoke test after deploy'),
      B('/api/health returns {"ok":true,...} as JSON (not SPA HTML).'),
      B('Homepage shows campaigns or the honest empty state; /login works; guest checkout creates an order; /admin is role-gated; /demo provisions an isolated workspace.'),
      H1('Runtime notes'),
      B('Functions are native ESM — all relative imports carry explicit .js extensions.'),
      B('Single gateway function: Hobby-plan compatible; /api/* rewrites precede the SPA fallback so API responses are always JSON.'),
      B('npm ci is reproducible (.npmrc legacy-peer-deps committed).'),
    ],
  }],
}

// ── 7. Real-user testing report (TEMPLATE) ─────────────────────────────────
const testingReport = {
  sections: [{
    children: [
      TITLE('CampusFlow — Real-User Testing Report'), SUB('FILL-IN TEMPLATE — no pilot has been conducted yet'), ...COVER_META,
      P('This document is a template. CampusFlow has not yet run a real-user pilot; every field below must be filled with actual recorded values during the pilot, and no results may be claimed before then. The consent requirements and full procedure are in docs/REAL_USER_PILOT.md.'),
      H1('Pilot overview'),
      P('Club / organization: ____________________'),
      P('University: ____________________'),
      P('Campaign name and dates: ____________________'),
      P('Pilot period: ____________________'),
      P('Administrator(s): ____________________'),
      H1('Baseline (before CampusFlow)'),
      P('Previous ordering method (WhatsApp / Google Forms / other): ____________________'),
      P('Typical number of orders per campaign: ____________________'),
      P('Typical manual consolidation time (minutes): ____________________'),
      P('Common problems experienced: ____________________'),
      H1('Results (record during the pilot)'),
      P('Genuine orders received: ____________________'),
      P('Total items ordered: ____________________'),
      P('Time spent using CampusFlow (minutes): ____________________'),
      P('Missing or incorrect orders observed: ____________________'),
      P('Stock mismatches or checkout conflicts: ____________________'),
      P('Payment discrepancies: ____________________'),
      H1('User feedback'),
      P('Administrator feedback (quotes, with consent): ____________________'),
      P('Buyer feedback (quotes, with consent): ____________________'),
      P('Limitations encountered: ____________________'),
      H1('Consent record'),
      P('All participants received the participant information sheet and gave consent before use: ☐ Yes  ☐ No. Participants under 18 have guardian consent per institutional policy: ☐ Yes  ☐ No. Data deletion date agreed: ____________________'),
      H1('Integrity statement'),
      P('No values in this document may be invented. Demo transactions are never counted as real adoption. If the pilot does not run, this report states exactly that.'),
    ],
  }],
}

// ── 8. Consented user feedback (TEMPLATE) ──────────────────────────────────
const feedbackForm = {
  sections: [{
    children: [
      TITLE('CampusFlow — Consented User Feedback Form'), SUB('TEMPLATE — distribute to pilot participants'), ...COVER_META,
      P('Participant name (optional): ____________________'),
      P('Role: ☐ Club administrator  ☐ Student buyer'),
      P('Campaign ordered from: ____________________  Date: ____________________'),
      H1('Consent'),
      P('☐ I have read the participant information sheet and agree to participate.'),
      P('☐ I agree that my feedback (and any screenshots I approve) may be included in the CampusFlow hackathon submission.'),
      P('☐ I understand my order data is visible to the organizing committee and will be deleted by the agreed date.'),
      P('Signature / name: ____________________  Date: ____________________'),
      H1('Questions'),
      P('1. How did you place your order before CampusFlow? ____________________'),
      P('2. Was the ordering process easy to follow? (1–5): ____'),
      P('3. Did anything confuse you or break? ____________________'),
      P('4. Was the collection process (code / QR) smooth? (1–5): ____'),
      P('5. Compared to WhatsApp ordering, was this faster or slower? ____________________'),
      P('6. What should be improved? ____________________'),
      P('7. May we quote your feedback (attributed or anonymous)? ☐ attributed ☐ anonymous ☐ no'),
      H1('For organizers only'),
      P('Verified against actual order records: ☐. This form is stored with the pilot record and deleted per the agreed retention date.'),
    ],
  }],
}

async function main() {
  await save(projectDescription, 'CampusFlow_Project_Description.docx')
  await save(executiveSummary, 'CampusFlow_Executive_Summary.docx')
  await save(systemArchitecture, 'System_Architecture.docx')
  await save(ilmuIntegration, 'ILMU_AI_Integration.docx')
  await save(testingValidation, 'Testing_and_Validation_Report.docx')
  await save(deploymentGuide, 'Deployment_Guide.docx')
  await save(testingReport, 'Real_User_Testing_Report.docx')
  await save(feedbackForm, 'Consented_User_Feedback.docx')
  console.log('All documents generated.')
}

void main()
