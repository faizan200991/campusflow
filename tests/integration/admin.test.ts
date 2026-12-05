// @vitest-environment node
/**
 * Phase 04 integrated verification: ERP read services and inventory adjustments
 * against the emulator, exercising the same code paths the ERP UI uses.
 */

import { beforeAll, afterAll, describe, it, expect } from 'vitest'
import { initializeAdminForEmulator, teardownAdminForEmulator } from '../emulator/admin-emulator'
import { getFirestore } from 'firebase-admin/firestore'
import type { Firestore } from 'firebase-admin/firestore'
import { listOrders, getOverviewStats, adjustInventory } from '../../server/services/admin'
import { createOrder } from '../../server/services/orders'

let db: Firestore | null = null
const available = Boolean(process.env.FIRESTORE_EMULATOR_HOST)
const ORG = 'org_admin'
const RUN = Date.now().toString(36)

beforeAll(async () => {
  if (!available) return
  process.env.FIRESTORE_EMULATOR_HOST = process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8080'
  process.env.FIREBASE_PROJECT_ID = 'campusflow-tx-tests'
  const app = initializeAdminForEmulator('campusflow-tx-tests')
  db = getFirestore(app)
  // Clear state from previous runs so exact-count assertions are deterministic.
  await db.recursiveDelete(db.collection(`organizations/${ORG}/orders`))
  await db.recursiveDelete(db.collection(`organizations/${ORG}/inventoryAdjustments`))
  await db.recursiveDelete(db.collection(`organizations/${ORG}/idempotency`))
  await db.recursiveDelete(db.collection('trackingTokens'))
  // Fixture: org, published campaign, product/variant, stock, one order.
  await db.doc(`organizations/${ORG}`).set({ name: 'Admin Test Org', slug: 'admin-test-org', university: 'Test U', createdAt: 1 })
  await db.doc(`organizations/${ORG}/campaigns/camp_admin`).set({
    title: 'Admin Fair', slug: 'admin-fair', status: 'published', category: 'Food',
    endsAt: Date.now() + 86_400_000, orderCounter: 0, createdAt: 1,
  })
  await db.doc(`organizations/${ORG}/products/prod_x`).set({
    campaignId: 'camp_admin', name: 'Keropok Lekor', customizable: false,
    variants: [{ id: 'av1', name: 'Pack of 5', priceSen: 800 }],
    createdAt: 1,
  })
  await db.doc(`organizations/${ORG}/inventory/av1`).set({
    productId: 'prod_x', variantId: 'av1', variantName: 'Pack of 5', availableQuantity: 10, updatedAt: 1,
  })
  await createOrder({
    organizationId: ORG, campaignId: 'camp_admin', customerUid: 'anon_admin_e2e', customerName: 'Pilot Buyer',
    items: [{ productId: 'prod_x', variantId: 'av1', quantity: 3 }],
    idempotencyKey: `admin-e2e-${RUN}`,
  })
})

afterAll(async () => {
  await teardownAdminForEmulator()
})

describe('ERP services (emulator)', () => {
  it.skipIf(!available)('lists orders with campaign titles, totals and item details', async () => {
    const result = await listOrders(ORG, {})
    expect(result.total).toBeGreaterThanOrEqual(1)
    const order = result.orders.find((candidate) => candidate.reference.startsWith('CF-ADMIN-'))
    expect(order).toBeDefined()
    expect(order!.campaignTitle).toBe('Admin Fair')
    expect(order!.totalSen).toBe(2400) // 3 × 800, server-calculated
    expect(order!.items[0]!.productName).toBe('Keropok Lekor')
  })

  it.skipIf(!available)('computes dashboard KPIs with correct financial definitions', async () => {
    const stats = await getOverviewStats(ORG)
    expect(stats.activeCampaigns).toBe(1)
    expect(stats.totalOrders).toBeGreaterThanOrEqual(1)
    // Unpaid, non-cancelled order → gross == outstanding == 2400, verified == 0.
    expect(stats.grossOrderValueSen).toBe(2400)
    expect(stats.outstandingPaymentValueSen).toBe(2400)
    expect(stats.verifiedPaymentValueSen).toBe(0)
    expect(stats.awaitingPreparation).toBeGreaterThanOrEqual(1)
    expect(stats.bestSellers[0]!.quantity).toBe(3)
  })

  it.skipIf(!available)('adjusts stock atomically, records the audit trail, and blocks invalid adjustments', async () => {
    const database = db!
    const afterAdd = await adjustInventory(ORG, 'av1', 5, 'Restock delivery', 'staff_a')
    expect(afterAdd).toBe(12) // 7 after the order, +5
    const afterSub = await adjustInventory(ORG, 'av1', -2, 'Damaged stock', 'staff_a')
    expect(afterSub).toBe(10)

    const audit = await database.collection(`organizations/${ORG}/inventoryAdjustments`).get()
    expect(audit.size).toBe(2)
    const records = audit.docs.map((doc) => doc.data() as { delta: number; reason: string; previousQuantity: number; newQuantity: number })
    expect(records.find((r) => r.delta === 5)?.reason).toBe('Restock delivery')
    expect(records.find((r) => r.delta === -2)?.previousQuantity).toBe(12)

    await expect(adjustInventory(ORG, 'av1', -999, 'Oversell attempt', 'staff_a')).rejects.toThrow(/negative/)
    await expect(adjustInventory(ORG, 'av1', 1, '', 'staff_a')).rejects.toThrow(/reason/)
    await expect(adjustInventory(ORG, 'missing-variant', 1, 'test', 'staff_a')).rejects.toThrow()
  })
})
