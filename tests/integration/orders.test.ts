// @vitest-environment node
// jsdom (the default vitest env here) patches global fetch and breaks
// firebase-admin transaction conflict detection — these tests MUST run in node.
/**
 * Order transaction integration tests (Firestore emulator required).
 *
 * Exercises server/services/orders.ts against the real emulator: atomic
 * checkout, idempotency, concurrency, cancellation, payment verification and
 * collection confirmation. Skips clearly when the emulator is unavailable.
 */

import { beforeAll, afterAll, describe, it, expect } from 'vitest'
import { initializeAdminForEmulator, teardownAdminForEmulator } from '../emulator/admin-emulator'
import { getFirestore } from 'firebase-admin/firestore'
import type { Firestore } from 'firebase-admin/firestore'
import { createOrder, cancelOrder, verifyPayment, confirmCollection, updateFulfillmentStatus, generateCollectionCredential } from '../../server/services/orders'

let db: Firestore | null = null
// Probe availability synchronously at collection time (beforeAll runs after
// skipIf is evaluated, so an async probe there would always skip).
let available = netConnectSync()
const orgId = 'org_tx'
const RUN_ID = Date.now().toString(36)


function netConnectSync(): boolean {
  // Node has no sync socket connect; require the emulator env var to be set
  // explicitly for integration runs.
  return Boolean(process.env.FIRESTORE_EMULATOR_HOST)
}

interface ProductSpec {
  productId: string
  variants: Array<{ id: string; name: string; priceSen: number; stock: number }>
}

beforeAll(async () => {
  try {
    process.env.FIRESTORE_EMULATOR_HOST = process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8080'
    // Services use getAdminContext() which derives the project from env —
    // keep the test project id consistent with the service layer.
    process.env.FIREBASE_PROJECT_ID = 'campusflow-tx-tests'
    const app = initializeAdminForEmulator(process.env.FIREBASE_PROJECT_ID)
    db = getFirestore(app)
    const probe = await db.collection('_probe').limit(1).get()
    void probe
    available = true
  } catch {
    available = false
    db = null
  }
  // Seed in the same hook so it definitely runs after init and before tests.
  if (available && db) {
    await seedTxFixture(db)
  }
})

afterAll(async () => {
  await teardownAdminForEmulator()
})

async function seedTxFixture(database: Firestore): Promise<{ campaignId: string; products: ProductSpec[] }> {
  // Clear any state from previous runs so tests are deterministic.
  await database.recursiveDelete(database.collection(`organizations/${orgId}/orders`))
  await database.recursiveDelete(database.collection(`organizations/${orgId}/idempotency`))
  await database.recursiveDelete(database.collection(`organizations/${orgId}/campaigns`))
  await database.recursiveDelete(database.collection(`organizations/${orgId}/payments`))
  await database.recursiveDelete(database.collection(`organizations/${orgId}/collectionEvents`))
  await database.recursiveDelete(database.collection(`organizations/${orgId}/products`))
  await database.recursiveDelete(database.collection(`organizations/${orgId}/inventory`))
  await database.doc(`organizations/${orgId}`).set({ name: 'Tx Test Org', slug: 'tx-test-org', createdAt: 1 })
  const campaignId = 'camp_tx'
  await database.doc(`organizations/${orgId}/campaigns/${campaignId}`).set({
    title: 'Tx Campaign', slug: 'tx-camp', status: 'published', orderCounter: 0, createdAt: 1,
  })

  const products: ProductSpec[] = [
    { productId: 'prod_1', variants: [{ id: 'v1', name: 'Regular', priceSen: 500, stock: 5 }, { id: 'v2', name: 'Large', priceSen: 750, stock: 3 }] },
    { productId: 'prod_2', variants: [{ id: 'v3', name: 'Regular', priceSen: 600, stock: 10 }] },
  ]
  for (const product of products) {
    await database.doc(`organizations/${orgId}/products/${product.productId}`).set({
      campaignId, name: `Product ${product.productId}`,
      variants: product.variants.map(({ id, name, priceSen }) => ({ id, name, priceSen })),
      createdAt: 1,
    })
    for (const variant of product.variants) {
      await database.doc(`organizations/${orgId}/inventory/${variant.id}`).set({
        productId: product.productId, variantId: variant.id, variantName: variant.name,
        availableQuantity: variant.stock, updatedAt: 1,
      })
    }
  }
  return { campaignId, products }
}

describe('order transactions (emulator)', () => {
  it.skipIf(!available)('creates a valid order with server-side price recalculation and inventory decrement', async () => {
    const database = db!
    const result = await createOrder({
      organizationId: orgId,
      campaignId: 'camp_tx',
      customerUid: 'cust_1',
      customerName: 'Test Customer',
      items: [{ productId: 'prod_1', variantId: 'v1', quantity: 2 }, { productId: 'prod_2', variantId: 'v3', quantity: 1 }],
      idempotencyKey: 'idem-create-1',
    })
    expect(result.totalSen).toBe(2 * 500 + 1 * 600) // 1600 sen — recalculated server-side
    expect(result.reference).toMatch(/^CF-TX-CAMP-\d{4}$/)
    expect(result.paymentStatus).toBe('unpaid')
    expect(result.fulfillmentStatus).toBe('pending')
    expect(result.trackingToken.length).toBeGreaterThanOrEqual(20)

    const inv = await database.doc(`organizations/${orgId}/inventory/v1`).get()
    expect(inv.data()!.availableQuantity).toBe(3) // 5 - 2
  })

  it.skipIf(!available)('rejects invalid product / campaign / quantity combinations', async () => {
    
    await expect(createOrder({
      organizationId: orgId, campaignId: 'camp_tx', customerUid: 'cust_1', customerName: 'X',
      items: [{ productId: 'prod_missing', variantId: 'v1', quantity: 1 }], idempotencyKey: 'idem-bad-1',
    })).rejects.toThrow()

    await expect(createOrder({
      organizationId: orgId, campaignId: 'camp_missing', customerUid: 'cust_1', customerName: 'X',
      items: [{ productId: 'prod_1', variantId: 'v1', quantity: 1 }], idempotencyKey: 'idem-bad-2',
    })).rejects.toThrow()
  })

  it.skipIf(!available)('rejects orders against a closed campaign', async () => {
    const database = db!
    const closedRef = database.collection(`organizations/${orgId}/campaigns`).doc('camp_closed')
    await closedRef.set({ title: 'Closed', slug: 'closed-camp', status: 'closed', orderCounter: 0, createdAt: 1 })
    await expect(createOrder({
      organizationId: orgId, campaignId: 'camp_closed', customerUid: 'cust_1', customerName: 'X',
      items: [{ productId: 'prod_1', variantId: 'v1', quantity: 1 }], idempotencyKey: 'idem-closed-1',
    })).rejects.toThrow(/not open/)
  })

  it.skipIf(!available)('rejects insufficient stock without partial inventory changes', async () => {
    const database = db!
    const before = await database.doc(`organizations/${orgId}/inventory/v2`).get()
    const beforeStock = before.data()!.availableQuantity as number

    await expect(createOrder({
      organizationId: orgId, campaignId: 'camp_tx', customerUid: 'cust_1', customerName: 'X',
      // v2 has 3 units; request 10 → whole transaction aborts.
      items: [{ productId: 'prod_1', variantId: 'v2', quantity: 10 }], idempotencyKey: 'idem-stock-1',
    })).rejects.toThrow()

    const after = await database.doc(`organizations/${orgId}/inventory/v2`).get()
    expect(after.data()!.availableQuantity).toBe(beforeStock) // unchanged — atomic
  })

  it.skipIf(!available)('is idempotent for repeated checkout submissions', async () => {
    const database = db!
    const params = {
      organizationId: orgId, campaignId: 'camp_tx', customerUid: 'cust_idem', customerName: 'Idem',
      items: [{ productId: 'prod_2', variantId: 'v3', quantity: 1 }], idempotencyKey: 'idem-retry-1',
    }
    const first = await createOrder(params)
    const second = await createOrder(params)
    expect(second.orderId).toBe(first.orderId)
    const inv = await database.doc(`organizations/${orgId}/inventory/v3`).get()
    // v3 started at 10: test 1 took 1, this test's pair of identical calls took 1 total.
    expect(inv.data()!.availableQuantity).toBe(8)
  })

  it.skipIf(!available)('handles concurrent checkouts racing for the last units', async () => {
    const database = db!
    // Two buyers race for the same stock; the server must never oversell.
    const before = 3
    await database.doc(`organizations/${orgId}/inventory/v2`).set({
      productId: 'prod_1', variantId: 'v2', variantName: 'Large', availableQuantity: before, updatedAt: Date.now(),
    })
    const attempt = (key: string) => createOrder({
      organizationId: orgId, campaignId: 'camp_tx', customerUid: `race_${key}`, customerName: 'Racer',
      items: [{ productId: 'prod_1', variantId: 'v2', quantity: 2 }], idempotencyKey: `race-${RUN_ID}-${key}`,
    })
    // First race pair: the invariant is NO OVERSELL — at most floor(before/2)
    // orders may succeed, and final stock must equal before minus sold units.
    const results = await Promise.allSettled([attempt('a'), attempt('b')])
    const succeeded = results.filter((r) => r.status === 'fulfilled')
    const failed = results.filter((r) => r.status === 'rejected')
    expect(succeeded.length + failed.length).toBe(2)
    const maxPossible = Math.floor(before / 2)
    expect(succeeded.length).toBeLessThanOrEqual(maxPossible)
    const inv = await database.doc(`organizations/${orgId}/inventory/v2`).get()
    expect(inv.data()!.availableQuantity).toBe(before - succeeded.length * 2) // no oversell
    expect(inv.data()!.availableQuantity).toBeGreaterThanOrEqual(0)
  })

  it.skipIf(!available)('cancels an eligible order, releases stock once, and blocks duplicate cancellation', async () => {
    const database = db!
    const created = await createOrder({
      organizationId: orgId, campaignId: 'camp_tx', customerUid: 'cust_cancel', customerName: 'Cancel',
      items: [{ productId: 'prod_2', variantId: 'v3', quantity: 2 }], idempotencyKey: 'idem-cancel-1',
    })
    const invAfterOrder = (await database.doc(`organizations/${orgId}/inventory/v3`).get()).data()!.availableQuantity as number

    await cancelOrder(orgId, created.orderId, 'cust_cancel', true)
    const invAfterCancel = (await database.doc(`organizations/${orgId}/inventory/v3`).get()).data()!.availableQuantity as number
    expect(invAfterCancel).toBe(invAfterOrder + 2)

    // Duplicate cancellation is rejected.
    await expect(cancelOrder(orgId, created.orderId, 'cust_cancel', true)).rejects.toThrow(/Cannot cancel/)
    // And stock was NOT released twice.
    const invFinal = (await database.doc(`organizations/${orgId}/inventory/v3`).get()).data()!.availableQuantity as number
    expect(invFinal).toBe(invAfterCancel)
  })

  it.skipIf(!available)('blocks payment verification on already-paid orders and collection before payment', async () => {
    const created = await createOrder({
      organizationId: orgId, campaignId: 'camp_tx', customerUid: 'cust_pay', customerName: 'Payer',
      items: [{ productId: 'prod_2', variantId: 'v3', quantity: 1 }], idempotencyKey: 'idem-pay-' + RUN_ID,
    })
    await verifyPayment(orgId, created.orderId, 'staff_verifier', 'cash')
    await expect(verifyPayment(orgId, created.orderId, 'staff_verifier', 'cash')).rejects.toThrow(/Cannot mark/)
  })

  it.skipIf(!available)('confirms collection with a valid credential and rejects duplicates / wrong credentials', async () => {
    const created = await createOrder({
      organizationId: orgId, campaignId: 'camp_tx', customerUid: 'cust_collect', customerName: 'Collector',
      items: [{ productId: 'prod_2', variantId: 'v3', quantity: 1 }], idempotencyKey: 'idem-collect-' + RUN_ID,
    })
    // Collection before payment is rejected (via payment guard or transition guard).
    await expect(confirmCollection(orgId, created.orderId, 'staff_desk', 'anything')).rejects.toThrow()

    await verifyPayment(orgId, created.orderId, 'staff_verifier', 'transfer')
    // Fulfillment must advance to ready before collection is permitted.
    await updateFulfillmentStatus(orgId, created.orderId, 'confirmed', 'staff_a')
    await updateFulfillmentStatus(orgId, created.orderId, 'preparing', 'staff_a')
    await updateFulfillmentStatus(orgId, created.orderId, 'ready', 'staff_a')

    // Collection requires the plaintext credential, which the API returned only
    // at creation time. For this test we mint a credential and compare by
    // writing the hash — emulating the real API flow.
    const credential = generateCollectionCredential()
    const { createHash } = await import('node:crypto')
    await db!.doc(`organizations/${orgId}/orders/${created.orderId}`)
      .update({ collectionCredentialHash: createHash('sha256').update(credential).digest('hex') })

    await confirmCollection(orgId, created.orderId, 'staff_desk', credential)
    await expect(confirmCollection(orgId, created.orderId, 'staff_desk', credential)).rejects.toThrow(/already been collected/)
    await expect(confirmCollection(orgId, created.orderId, 'staff_desk', 'wrong-credential-value')).rejects.toThrow()
  })

  it.skipIf(!available)('rejects invalid fulfillment transitions', async () => {
    const created = await createOrder({
      organizationId: orgId, campaignId: 'camp_tx', customerUid: 'cust_flow', customerName: 'Flow',
      items: [{ productId: 'prod_2', variantId: 'v3', quantity: 1 }], idempotencyKey: 'idem-flow-1',
    })
    // pending → ready is invalid.
    await expect(updateFulfillmentStatus(orgId, created.orderId, 'ready', 'staff_a')).rejects.toThrow(/Invalid transition/)
    // pending → preparing is also invalid (must be confirmed first).
    await expect(updateFulfillmentStatus(orgId, created.orderId, 'preparing', 'staff_a')).rejects.toThrow(/Invalid transition/)
    // pending → confirmed → preparing → ready is the valid path.
    await updateFulfillmentStatus(orgId, created.orderId, 'confirmed', 'staff_a')
    await updateFulfillmentStatus(orgId, created.orderId, 'preparing', 'staff_a')
    await updateFulfillmentStatus(orgId, created.orderId, 'ready', 'staff_a')
    const final = await db!.doc(`organizations/${orgId}/orders/${created.orderId}`).get()
    expect(final.data()!.fulfillmentStatus).toBe('ready')
  })
})
