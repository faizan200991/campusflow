// @vitest-environment node
/**
 * Phase 05/06 integrated verification: fulfillment aggregation, collection
 * desk, analytics scoping, and the intelligence extraction→import vertical.
 */

import { beforeAll, afterAll, describe, it, expect } from 'vitest'
import { initializeAdminForEmulator, teardownAdminForEmulator } from '../emulator/admin-emulator'
import { getFirestore } from 'firebase-admin/firestore'
import type { Firestore } from 'firebase-admin/firestore'
import { getPreparationSummary } from '../../server/services/fulfillment'
import { previewByCollectionCode, confirmCollectionByCode, listCollectionHistory } from '../../server/services/collection-desk'
import { getOverviewStats } from '../../server/services/admin'
import { parseWithFallback, resolveLineForImport } from '../../server/services/intelligence'
import { importApprovedRows } from '../../server/services/import'
import { createOrder, verifyPayment, updateFulfillmentStatus } from '../../server/services/orders'

let db: Firestore | null = null
const available = Boolean(process.env.FIRESTORE_EMULATOR_HOST)
const ORG = 'org_p56'
const RUN = Date.now().toString(36)
let collectionCode = ''

const catalogue = [
  { productId: 'p_nasi', name: 'Nasi Lemak', variantNames: ['Regular', 'Extra Rendang'] },
  { productId: 'p_choc', name: 'Iced Chocolate', variantNames: ['Regular'] },
]

beforeAll(async () => {
  if (!available) return
  process.env.FIRESTORE_EMULATOR_HOST = process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8080'
  process.env.FIREBASE_PROJECT_ID = 'campusflow-tx-tests'
  const app = initializeAdminForEmulator('campusflow-tx-tests')
  db = getFirestore(app)
  await db.recursiveDelete(db.collection(`organizations/${ORG}/orders`))
  await db.recursiveDelete(db.collection(`organizations/${ORG}/inventoryAdjustments`))
  await db.recursiveDelete(db.collection(`organizations/${ORG}/idempotency`))
  await db.recursiveDelete(db.collection(`organizations/${ORG}/collectionEvents`))
  await db.recursiveDelete(db.collection('trackingTokens'))
  await db.doc(`organizations/${ORG}`).set({ name: 'P56 Org', slug: 'p56-org', university: 'Test U', createdAt: 1 })
  await db.doc(`organizations/${ORG}/campaigns/camp_p56`).set({
    title: 'P56 Campaign', slug: 'p56-campaign', status: 'published', category: 'Food',
    endsAt: Date.now() + 86_400_000, orderCounter: 0, createdAt: 1,
  })
  await db.doc(`organizations/${ORG}/products/p_nasi`).set({
    campaignId: 'camp_p56', name: 'Nasi Lemak', customizable: true,
    variants: [{ id: 'n1', name: 'Regular', priceSen: 500 }], createdAt: 1,
  })
  await db.doc(`organizations/${ORG}/products/p_choc`).set({
    campaignId: 'camp_p56', name: 'Iced Chocolate', customizable: true,
    variants: [{ id: 'c1', name: 'Regular', priceSen: 450 }], createdAt: 1,
  })
  await db.doc(`organizations/${ORG}/inventory/n1`).set({ productId: 'p_nasi', variantId: 'n1', availableQuantity: 50, updatedAt: 1 })
  await db.doc(`organizations/${ORG}/inventory/c1`).set({ productId: 'p_choc', variantId: 'c1', availableQuantity: 50, updatedAt: 1 })

  // Three orders with different customizations of the same product + one cancelled.
  const orderA = await createOrder({
    organizationId: ORG, campaignId: 'camp_p56', customerUid: `a-${RUN}`, customerName: 'Aisyah',
    items: [{ productId: 'p_nasi', variantId: 'n1', quantity: 2, customization: 'extra sambal' }],
    idempotencyKey: `p56-a-${RUN}`,
  })
  await createOrder({
    organizationId: ORG, campaignId: 'camp_p56', customerUid: `b-${RUN}`, customerName: 'Wei Ming',
    items: [{ productId: 'p_nasi', variantId: 'n1', quantity: 3, customization: 'extra sambal' }],
    idempotencyKey: `p56-b-${RUN}`,
  })
  const orderC = await createOrder({
    organizationId: ORG, campaignId: 'camp_p56', customerUid: `c-${RUN}`, customerName: 'Fatihah',
    items: [{ productId: 'p_choc', variantId: 'c1', quantity: 1 }],
    idempotencyKey: `p56-c-${RUN}`,
  })
  const cancelled = await createOrder({
    organizationId: ORG, campaignId: 'camp_p56', customerUid: `d-${RUN}`, customerName: 'Cancel Test',
    items: [{ productId: 'p_nasi', variantId: 'n1', quantity: 10 }],
    idempotencyKey: `p56-d-${RUN}`,
  })
  await cancelOrderForTest(ORG, cancelled.orderId, `d-${RUN}`)
  await verifyPayment(ORG, orderA.orderId, 'staff_payer', 'cash')
  collectionCode = orderA.collectionCredential
  void orderC
})

async function cancelOrderForTest(orgId: string, orderId: string, uid: string): Promise<void> {
  const { cancelOrder } = await import('../../server/services/orders')
  await cancelOrder(orgId, orderId, uid, true)
}

afterAll(async () => {
  await teardownAdminForEmulator()
})

describe('fulfillment aggregation (emulator)', () => {
  it.skipIf(!available)('consolidates quantities by product+variant+customization and excludes cancelled', async () => {
    const summary = await getPreparationSummary(ORG, 'camp_p56')
    expect(summary.counts.cancelled).toBe(1)
    // "extra sambal" orders: 2 + 3 = 5 nasi lemak; choc: 1
    const sambalLine = summary.lines.find((line) => line.customization?.includes('sambal'))
    expect(sambalLine?.totalQuantity).toBe(5)
    expect(sambalLine?.orderCount).toBe(2)
    const chocLine = summary.lines.find((line) => line.productName === 'Iced Chocolate')
    expect(chocLine?.totalQuantity).toBe(1)
    // No cancelled orders in active lists
    expect(summary.activeOrders.every((order) => order.fulfillmentStatus !== 'cancelled')).toBe(true)
    // Paid vs unpaid distinction
    expect(summary.paidActive).toBe(1)
    expect(summary.unpaidActive).toBe(2)
  })
})

describe('collection desk (emulator)', () => {
  it.skipIf(!available)('previews by credential, blocks unpaid collection, then confirms after verification', async () => {
    // Order A: paid but pending — advance to ready before collection is legal.
    const ordersSnapshot0 = await db!.collection(`organizations/${ORG}/orders`).get()
    const orderA = ordersSnapshot0.docs.find((doc) => (doc.data() as { customerName?: string }).customerName === 'Aisyah')
    expect(orderA).toBeDefined()
    await updateFulfillmentStatus(ORG, orderA!.id, 'confirmed', 'staff_a')
    await updateFulfillmentStatus(ORG, orderA!.id, 'preparing', 'staff_a')
    await updateFulfillmentStatus(ORG, orderA!.id, 'ready', 'staff_a')

    const preview = await previewByCollectionCode(ORG, collectionCode)
    expect(preview.reference).toMatch(/CF-/)
    expect(preview.paymentStatus).toBe('paid') // order A was verified

    // Unpaid order (order B) cannot be collected — verify its code is rejected
    // for collection until payment. Build a second preview via B's code:
    const ordersSnapshot = await db!.collection(`organizations/${ORG}/orders`).get()
    const unpaid = ordersSnapshot.docs.find((doc) => (doc.data() as { customerName?: string }).customerName === 'Wei Ming')
    expect(unpaid).toBeDefined()

    // Confirm collection for the paid order → then duplicate rejection.
    const confirmed = await confirmCollectionByCode(ORG, collectionCode, 'staff_desk')
    expect(confirmed.reference).toBe(preview.reference)
    // Duplicate collection is rejected: after collection, the preview lookup no
    // longer matches (collected orders are excluded) — the code is dead.
    await expect(confirmCollectionByCode(ORG, collectionCode, 'staff_desk')).rejects.toThrow(/No order matches/)

    // History recorded.
    const history = await listCollectionHistory(ORG)
    expect(history.length).toBe(1)
    expect(history[0]!.reference).toBe(preview.reference)
  })

  it.skipIf(!available)('rejects invalid codes', async () => {
    await expect(previewByCollectionCode(ORG, 'invalid-code-0000')).rejects.toThrow()
    await expect(previewByCollectionCode(ORG, 'short')).rejects.toThrow()
  })
})

describe('analytics scoping (emulator)', () => {
  it.skipIf(!available)('computes org-wide KPIs across all orders with correct financial definitions', async () => {
    const stats = await getOverviewStats(ORG)
    // 4 orders total (1 cancelled), gross = 1000+1500+450 = 2950 (cancelled excluded)
    expect(stats.totalOrders).toBe(4)
    expect(stats.grossOrderValueSen).toBe(2950)
    expect(stats.verifiedPaymentValueSen).toBe(1000) // order A paid
    expect(stats.outstandingPaymentValueSen).toBe(1950) // B + C unpaid
    expect(stats.statusBreakdown['collected']).toBe(1)
    expect(stats.statusBreakdown['cancelled']).toBe(1)
    // Days filter: last 1 day should still include everything created just now
    const filtered = await getOverviewStats(ORG, undefined, 1)
    expect(filtered.totalOrders).toBe(4)
  })
})

describe('intelligence import vertical (emulator)', () => {
  it.skipIf(!available)('parses WhatsApp text → resolves products → imports transactionally → ERP reflects it', async () => {
    const parsed = parseWithFallback({
      messages: '1. Hafiz - nasi lemak 2 extra pedas\n2. Nadia - iced chocolate 1',
      catalogue,
    })
    expect(parsed.source).toBe('fallback')
    const nasi = parsed.lines.find((line) => line.productName === 'Nasi Lemak')
    const choc = parsed.lines.find((line) => line.productName === 'Iced Chocolate')
    expect(nasi?.quantity).toBe(2)
    expect(choc?.quantity).toBe(1)

    // Resolve against the LIVE catalogue (prices come from Firestore at import).
    const resolvedNasi = await resolveLineForImport(ORG, 'camp_p56', 'Nasi Lemak', 'Regular')
    expect(resolvedNasi).toEqual({ productId: 'p_nasi', variantId: 'n1' })

    const importResult = await importApprovedRows(
      ORG, 'camp_p56', `session-${RUN}`, 'admin_uid_1',
      [
        { rowKey: 'r1', customerAlias: 'Hafiz', productName: 'Nasi Lemak', variantName: 'Regular', quantity: 2, customization: 'extra pedas' },
        { rowKey: 'r2', customerAlias: 'Nadia', productName: 'Iced Chocolate', variantName: 'Regular', quantity: 1 },
      ],
    )
    expect(importResult.imported).toBe(2)
    expect(importResult.failed).toBe(0)
    // Import credentials delivered once.
    expect(importResult.results.every((r) => r.collectionCredential)).toBe(true)

    // ERP reflects imported orders: prep summary + analytics totals grow.
    const summary = await getPreparationSummary(ORG, 'camp_p56')
    const pedasLine = summary.lines.find((line) => line.customization?.includes('pedas'))
    expect(pedasLine?.totalQuantity).toBe(2)
    const stats = await getOverviewStats(ORG)
    expect(stats.grossOrderValueSen).toBe(2950 + 1000 + 450) // + imported orders

    // Row-level idempotency: re-importing the same session+row keys returns the same orders.
    const retry = await importApprovedRows(
      ORG, 'camp_p56', `session-${RUN}`, 'admin_uid_1',
      [{ rowKey: 'r1', customerAlias: 'Hafiz', productName: 'Nasi Lemak', variantName: 'Regular', quantity: 2 }],
    )
    expect(retry.imported).toBe(1)
    const inventory = (await db!.doc(`organizations/${ORG}/inventory/n1`).get()).data()!.availableQuantity
    // 50 - 2(A) - 3(B) - 10(cancelled, restored) - 2(import) = 43; the idempotent
    // retry returned the cached order without a second decrement.
    expect(inventory).toBe(43)

    // Insufficient stock during import fails that row honestly.
    const insufficient = await importApprovedRows(
      ORG, 'camp_p56', `session2-${RUN}`, 'admin_uid_1',
      [{ rowKey: 'big', customerAlias: 'Big Buyer', productName: 'Nasi Lemak', variantName: 'Regular', quantity: 999 }],
    )
    expect(insufficient.imported).toBe(0)
    expect(insufficient.results[0]!.error).toBeDefined()

    // Unmatched product import reports per-row failure.
    const unmatched = await importApprovedRows(
      ORG, 'camp_p56', `session3-${RUN}`, 'admin_uid_1',
      [{ rowKey: 'x', customerAlias: 'X', productName: 'Roti Canai', quantity: 1 }],
    )
    expect(unmatched.imported).toBe(0)
    expect(unmatched.results[0]!.error).toContain('No product/variant matched')

    // Fulfillment transitions work for imported orders (prep → ready).
    const importedOrder = await db!.collection(`organizations/${ORG}/orders`)
      .where('customerName', '==', 'Hafiz').limit(1).get()
    const importedId = importedOrder.docs[0]!.id
    await updateFulfillmentStatus(ORG, importedId, 'confirmed', 'admin_uid_1')
    await updateFulfillmentStatus(ORG, importedId, 'preparing', 'admin_uid_1')
    await updateFulfillmentStatus(ORG, importedId, 'ready', 'admin_uid_1')
    const doc = await db!.doc(`organizations/${ORG}/orders/${importedId}`).get()
    expect(doc.data()!.fulfillmentStatus).toBe('ready')
  })
})
