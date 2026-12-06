/**
 * CampusFlow 2-minute demo video — shot list / script document (DOCX).
 * Structured for a single continuous screen recording with timestamps,
 * narration lines, and on-screen actions.
 */
import {
  Document, Packer, Paragraph, TextRun, AlignmentType, Table, TableRow, TableCell,
  WidthType, BorderStyle,
} from 'docx'
import fs from 'node:fs'

const H1 = (t) => new Paragraph({ spacing: { before: 360, after: 200 }, children: [new TextRun({ text: t, size: 32, bold: true, color: '064e3b' })] })
const P = (t) => new Paragraph({ spacing: { after: 140 }, children: [new TextRun({ text: t, size: 22 })] })
const B = (t) => new Paragraph({ bullet: { level: 0 }, spacing: { after: 80 }, children: [new TextRun({ text: t, size: 22 })] })
const TITLE = (t) => new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 1800, after: 300 }, children: [new TextRun({ text: t, size: 56, bold: true })] })
const SUB = (t) => new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 200 }, children: [new TextRun({ text: t, size: 26, bold: true, color: '047857' })] })
const META = (t) => new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 100 }, children: [new TextRun({ text: t, size: 20, color: '888888' })] })

const CELL = (t, opts = {}) => new TableCell({
  width: { size: opts.w ?? 20, type: WidthType.PERCENTAGE },
  margins: { top: 100, bottom: 100, left: 120, right: 120 },
  children: [new Paragraph({ children: [new TextRun({ text: t, size: 20, bold: opts.bold ?? false })] })],
})

function shotRow(time, scene, action, narration) {
  return new TableRow({
    children: [
      CELL(time, { bold: true, w: 10 }),
      CELL(scene, { w: 22 }),
      CELL(action, { w: 34 }),
      CELL(narration, { w: 34 }),
    ],
  })
}

function shotTable() {
  const border = { style: BorderStyle.SINGLE, size: 4, color: 'CCCCCC' }
  const header = new TableRow({
    tableHeader: true,
    children: [
      CELL('Time', { bold: true, w: 10 }),
      CELL('Scene', { bold: true, w: 22 }),
      CELL('On-screen action', { bold: true, w: 34 }),
      CELL('Narration (voice-over)', { bold: true, w: 34 }),
    ],
  })
  const rows = [
    shotRow(
      '0:00–0:15',
      'The problem (WhatsApp)',
      'Show a real (anonymized) WhatsApp group screenshot — dozens of messages, duplicated numbers, "change mine to 2", no totals. Freeze-frame.',
      '"Every campus club runs sales campaigns like this. Orders scattered across a WhatsApp group — and somebody still counts them by hand."',
    ),
    shotRow(
      '0:15–0:25',
      'CampusFlow homepage',
      'Open https://campusflow-ten-gules.vercel.app — hero, live showcase campaigns with images. Brief scroll.',
      '"CampusFlow turns that chaos into one ordered flow — for students and for the clubs selling to them."',
    ),
    shotRow(
      '0:25–0:50',
      'Student orders (mobile or desktop)',
      'Open a showcase campaign → product card → pick variant, add customization ("extra sambal") → add to cart → guest checkout with just a name → confirmation page with order reference + collection QR.',
      '"Students browse campaigns, pick variants and customizations, and check out as guests — no account needed. They get an order reference and a collection QR code instantly."',
    ),
    shotRow(
      '0:50–1:10',
      'ERP sees it live',
      'Switch to the admin ERP (already signed in): Overview dashboard — the new order is in Recent orders; KPIs updated. Open Orders → the new row → payment verification (cash) → mark confirmed.',
      '"The moment the order is placed, the club\'s ERP shows it — payment verified with one click, stock already reserved atomically."',
    ),
    shotRow(
      '1:10–1:25',
      'Fulfillment + Collection',
      'Fulfillment page — consolidated quantities ("5× Nasi Lemak, extra sambal") → batch advance to ready. Collection desk — enter the customer\'s code → preview → confirm collection.',
      '"Fulfillment aggregates every order into one preparation list. At handover, the collection QR is scanned or typed — duplicated collection is impossible."',
    ),
    shotRow(
      '1:25–1:45',
      'Order Intelligence (flagship)',
      'Order Intelligence page → click "Use sample WhatsApp text" → Extract (live ILMU, ilmu-mini-v3.3) → review table showing flagged duplicates, amendment, ambiguous rows → approve clean rows → Import → success summary.',
      '"And for clubs with existing WhatsApp orders, ILMU AI reads the chaos and extracts structured orders. Ambiguous ones are flagged — nothing imports without human approval."',
    ),
    shotRow(
      '1:45–1:55',
      'Analytics close',
      'Analytics page — order-volume trend, product demand, campaign comparison. Quick zoom-out to the homepage.',
      '"Every step feeds live analytics — so clubs finally know what sold, what\'s owed, and what to prepare."',
    ),
    shotRow(
      '1:55–2:00',
      'End card',
      'Logo + "CampusFlow — Intelligent Campus Commerce & Operations" + URL.',
      '"CampusFlow. Order without the chaos."',
    ),
  ]
  return new Table({
    width: { size: 100, type: WidthType.PERCENTAGE },
    borders: {
      top: { style: border, size: 4, color: 'CCCCCC' },
      bottom: { style: border, size: 4, color: 'CCCCCC' },
      left: { style: border, size: 4, color: 'CCCCCC' },
      right: { style: border, size: 4, color: 'CCCCCC' },
      insideHorizontal: { style: border, size: 4, color: 'EEEEEE' },
      insideVertical: { style: border, size: 4, color: 'EEEEEE' },
    },
    rows: [header, ...rows],
  })
}

const doc = new Document({
  sections: [{
    children: [
      TITLE('CampusFlow — 2-Minute Demo Video Script'),
      SUB('Shot-by-shot recording plan'),
      META('Total duration: 2:00 · One continuous screen recording · Pre-warm the site 5 minutes before recording (open 2–3 pages to avoid cold starts)'),
      H1('Before recording — checklist'),
      B('Sign in as the owner (zikrullahk96@gmail.com) in one browser tab; keep the storefront in the same tab\'s history for quick switching.'),
      B('Ensure at least one showcase campaign with food products is published (has variants + stock).'),
      B('Close notifications (Windows Focus Assist), set browser zoom to 100%, use a clean profile without bookmarks bar clutter.'),
      B('Have the WhatsApp-group screenshot ready as an image to show at 0:00.'),
      B('Optional: record narration separately or live; script below matches the on-screen timing exactly.'),
      H1('Shot list'),
      shotTable(),
      H1('Recording tips'),
      B('Record at 1920×1080, 30fps. Use OBS or the Xbox Game Bar (Win+G).'),
      B('Move the cursor deliberately — every click should be visible and pause briefly before and after.'),
      B('Keep each page loaded BEFORE speaking its narration line; never narrate over a loading spinner.'),
      B('If a cold start delays a page, cut it in editing — the script timestamps are targets, not strict.'),
      H1('Data integrity note'),
      P('All campaigns, orders and customers shown are the fictional, clearly labeled showcase/demo dataset. The WhatsApp screenshot at 0:00 must be anonymized (no real phone numbers or names). No real payments occur during the demo.'),
    ],
  }],
})

Packer.toBuffer(doc).then((buffer) => {
  fs.writeFileSync('CampusFlow_Demo_Video_Script.docx', buffer)
  console.log('written: CampusFlow_Demo_Video_Script.docx')
})
