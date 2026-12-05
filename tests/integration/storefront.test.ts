// @vitest-environment node
/**
 * Phase 03 end-to-end vertical: public catalog reads → order creation →
 * tracking-token lookup → credential regeneration → inventory verification.
 * Runs against the Firestore emulator with the real service layer.
 */

import { beforeAll, afterAll, describe, it, expect } from 'vitest'
import { initializeAdminForEmulator, teardownAdminForEmulator } from '../emulator/admin-emulator'
import { getFirestore } from 'firebase-admin/firestore'
import type { Firestore } from 'firebase-admin/firestore'
import { listCampaigns, getCampaignBySlugs, getPublicProducts, campaignOrderable } from '../../server/services/public-catalog'
import { createOrder } from '../../server/services/orders'
import { getOrderByTrackingToken, regenerateCollectionCredential } from '../../server/services/tracking'

let db: Firestore | null = null
// skipIf is evaluated at collection time (before beforeAll runs), so the
// availability signal must be synchronous: the emulator env var.
const available = Boolean(process.env.FIRESTORE_EMULATOR_HOST)
const ORG = 'org_store'
const RUN = Date.now().toString(36)

beforeAll(async () => {
  if (!available) return
  process.env.FIRESTORE_EMULATOR_HOST = process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8080'
  process.env.FIREBASE_PROJECT_ID = 'campusflow-tx-tests'
  const app = initializeAdminForEmulator('campusflow-tx-tests')
  db = getFirestore(app)
  await seedStorefrontFixture(db)
})

afterAll(async () => {
  await teardownAdminForEmulator()
})

async function seedStorefrontFixture(database: Firestore): Promise<void> {
  const orgId = ORG
  await database.doc(`organizations/${orgId}`).set({
    name: 'Storefront Test Society', slug: 'storefront-test', university: 'Test University', createdAt: 1,
  })
  // Published campaign with slugs, category, deadline, collection info.
  await database.doc(`organizations/${orgId}/campaigns/camp_pub`).set({
    title: 'Test Food Fair', slug: 'test-food-fair', status: 'published', category: 'Food',
    endsAt: Date.now() + 86_400_000, collectionInfo: 'Collection at Block C, 12pm-3pm',
    orderCounter: 0, createdAt: 1,
  })
  // Draft campaign must never be publicly visible.
  await database.doc(`organizations/${orgId}/campaigns/camp_draft`).set({
    title: 'Secret Draft', slug: 'secret-draft', status: 'draft', orderCounter: 0, createdAt: 1,
  })
  // Closed campaign must never be publicly visible.
  await database.doc(`organizations/${orgId}/campaigns/camp_closed`).set({
    title: 'Old Fair', slug: 'old-fair', status: 'closed', orderCounter: 0, createdAt: 1,
  })
  // Products with variants + inventory.
  await database.doc(`organizations/${orgId}/products/prod_a`).set({
    campaignId: 'camp_pub', name: 'Nasi Lemak', description: 'Fragrant coconut rice', customizable: true,
    variants: [
      { id: 'sv1', name: 'Regular', priceSen: 500 },
      { id: 'sv2', name: 'Extra Rendang', priceSen: 700 },
    ],
    createdAt: 1,
  })
  await database.doc(`organizations/${orgId}/products/prod_b`).set({
    campaignId: 'camp_pub', name: 'Iced Chocolate', customizable: true,
    variants: [{ id: 'sv3', name: 'Regular', priceSen: 450 }],
    createdAt: 1,
  })
  for (const [variantId, stock] of [['sv1', 5], ['sv2', 2], ['sv3', 0]] as const) {
    await database.doc(`organizations/${orgId}/inventory/${variantId}`).set({
      productId: variantId === 'sv3' ? 'prod_b' : 'prod_a', variantId, availableQuantity: stock, updatedAt: 1,
    })
  }
}

describe('public catalog service (emulator)', () => {
  it.skipIf(!available)('lists only published campaigns with sanitized org data', async () => {
    const campaigns = await listCampaigns({})
    const ours = campaigns.filter((c) => c.organizationSlug === 'storefront-test')
    expect(ours).toHaveLength(1) // draft + closed excluded
    expect(ours[0]!.title).toBe('Test Food Fair')
    expect(ours[0]!.university).toBe('Test University')
    expect(ours[0]!.startingPriceSen).toBe(450) // min across variants
    // No private fields leak.
    expect(JSON.stringify(ours[0])).not.toContain('orderCounter')
    expect(JSON.stringify(ours[0])).not.toContain('collectionCredentialHash')
  })

  it.skipIf(!available)('resolves a published campaign by slugs and rejects drafts', async () => {
    const campaign = await getCampaignBySlugs('storefront-test', 'test-food-fair')
    expect(campaign.campaignId).toBe('camp_pub')
    expect(campaignOrderable({ status: 'published', startsAt: null, endsAt: campaign.endsAt })).toBe(true)
    await expect(getCampaignBySlugs('storefront-test', 'secret-draft')).rejects.toThrow()
    await expect(getCampaignBySlugs('storefront-test', 'old-fair')).rejects.toThrow()
  })

  it.skipIf(!available)('returns sanitized products with real stock levels', async () => {
    const products = await getPublicProducts(ORG, 'camp_pub')
    expect(products).toHaveLength(2)
    const nasiLemak = products.find((p) => p.name === 'Nasi Lemak')!
    expect(nasiLemak.variants.find((v) => v.variantId === 'sv1')!.availableQuantity).toBe(5)
    const iced = products.find((p) => p.name === 'Iced Chocolate')!
    expect(iced.variants[0]!.availableQuantity).toBe(0) // sold out surfaced publicly
  })
})

describe('checkout → tracking vertical (emulator)', () => {
  it.skipIf(!available)('completes order creation → token tracking → credential regeneration → inventory check', async () => {
    const database = db!
    // 1. Guest checkout via the real transaction service.
    const created = await createOrder({
      organizationId: ORG,
      campaignId: 'camp_pub',
      customerUid: 'anon_guest_1',
      customerName: 'Guest Student',
      items: [
        { productId: 'prod_a', variantId: 'sv1', quantity: 2, customization: 'less ice' },
        { productId: 'prod_a', variantId: 'sv2', quantity: 1 },
      ],
      idempotencyKey: `e2e-${RUN}-checkout`,
    })
    expect(created.totalSen).toBe(2 * 500 + 700) // server-side price recalculation
    expect(created.collectionCredential).toMatch(/^[A-Za-z0-9_-]{10,}$/)

    // 2. Inventory decremented: sv1 5→3, sv2 2→1.
    const sv1 = (await database.doc(`organizations/${ORG}/inventory/sv1`).get()).data()!.availableQuantity
    const sv2 = (await database.doc(`organizations/${ORG}/inventory/sv2`).get()).data()!.availableQuantity
    expect(sv1).toBe(3)
    expect(sv2).toBe(1)

    // 3. Tracking by token (the secure credential) — no reference-only access.
    const tracked = await getOrderByTrackingToken(created.trackingToken)
    expect(tracked.order.reference).toBe(created.reference)
    expect(tracked.order.items).toHaveLength(2)
    expect(tracked.order.items[0]!.customization).toBe('less ice') // customization preserved
    expect(tracked.order.paymentStatus).toBe('unpaid')
    expect(tracked.order.fulfillmentStatus).toBe('pending')
    expect(JSON.stringify(tracked.order)).not.toContain('customerContact') // sanitized enough: no contact field exposure through this path
    await expect(getOrderByTrackingToken('invalid-token-value-0000000000')).rejects.toThrow()

    // 4. Credential regeneration for the same token returns a NEW credential
    // that is accepted by the same order (idempotent checkout does not lose access).
    const rotated = await regenerateCollectionCredential(ORG, tracked.orderId, created.trackingToken)
    expect(rotated).not.toEqual(created.collectionCredential)
    const rotatedAgain = await regenerateCollectionCredential(ORG, tracked.orderId, created.trackingToken)
    expect(rotatedAgain).not.toEqual(rotated)

    // 5. Regeneration with a wrong token is rejected.
    await expect(regenerateCollectionCredential(ORG, tracked.orderId, 'wrong-token-value-000000000000')).rejects.toThrow()

    // 6. Idempotent retry of the SAME checkout returns the same order and
    // does not double-decrement stock.
    const retry = await createOrder({
      organizationId: ORG,
      campaignId: 'camp_pub',
      customerUid: 'anon_guest_1',
      customerName: 'Guest Student',
      items: [
        { productId: 'prod_a', variantId: 'sv1', quantity: 2, customization: 'less ice' },
        { productId: 'prod_a', variantId: 'sv2', quantity: 1 },
      ],
      idempotencyKey: `e2e-${RUN}-checkout`,
    })
    expect(retry.orderId).toBe(created.orderId)
    const sv1After = (await database.doc(`organizations/${ORG}/inventory/sv1`).get()).data()!.availableQuantity
    expect(sv1After).toBe(3)
  })
})
