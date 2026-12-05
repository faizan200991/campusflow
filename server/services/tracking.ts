/**
 * Order tracking service — token-authorized customer reads.
 *
 * A tracking token is a cryptographically random opaque string stored on the
 * order. The customer presents it (from their confirmation page / link);
 * access requires EITHER the matching tracking token OR a verified session
 * whose UID matches order.customerUid. References never grant access.
 */

import { getAdminContext } from '../lib/firebase/admin.js'
import { errors } from '../lib/api/middleware.js'
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto'

export interface TrackedOrder {
  reference: string
  organizationName: string
  campaignTitle: string
  items: Array<{
    productName: string
    variantName: string
    quantity: number
    lineTotalSen: number
    customization?: string
  }>
  totalSen: number
  paymentStatus: 'unpaid' | 'paid' | 'refunded'
  fulfillmentStatus: 'pending' | 'confirmed' | 'preparing' | 'ready' | 'collected' | 'cancelled'
  createdAt: number
  collectedAt: number | null
  /** Only returned to the token holder (customer), never to staff listings. */
  collectionCredential: string | null
}

function safeEqual(a: string, b: string): boolean {
  const bufferA = Buffer.from(a)
  const bufferB = Buffer.from(b)
  return bufferA.length === bufferB.length && timingSafeEqual(bufferA, bufferB)
}

/** Look up an order by tracking token. Fails with 404 on any mismatch. */
export async function getOrderByTrackingToken(trackingToken: string): Promise<{
  order: TrackedOrder
  organizationId: string
  orderId: string
}> {
  const { firestore } = getAdminContext()
  // Token index doc avoids a cross-org collectionGroup scan and keeps the
  // mapping opaque. tokens/{token} → { organizationId, orderId }.
  const tokenDoc = await firestore.doc(`trackingTokens/${trackingToken}`).get()
  if (!tokenDoc.exists) throw errors.notFound('Order not found.')
  const mapping = tokenDoc.data() as { organizationId?: string; orderId?: string }
  if (!mapping.organizationId || !mapping.orderId) throw errors.notFound('Order not found.')

  const orderSnap = await firestore
    .doc(`organizations/${mapping.organizationId}/orders/${mapping.orderId}`)
    .get()
  if (!orderSnap.exists) throw errors.notFound('Order not found.')
  const order = orderSnap.data() as {
    reference: string
    trackingToken?: string
    customerName?: string
    items?: Array<{ productName: string; variantName: string; quantity: number; lineTotalSen: number; customization?: string }>
    totalSen: number
    paymentStatus: 'unpaid' | 'paid' | 'refunded'
    fulfillmentStatus: 'pending' | 'confirmed' | 'preparing' | 'ready' | 'collected' | 'cancelled'
    createdAt: number
    collectedAt: number | null
    collectionCredentialHash?: string
  }
  // Defense in depth: the token itself must also match the stored one.
  if (!order.trackingToken || !safeEqual(order.trackingToken, trackingToken)) {
    throw errors.notFound('Order not found.')
  }

  const orgSnap = await firestore.doc(`organizations/${mapping.organizationId}`).get()
  const org = orgSnap.data() as { name?: string } | undefined
  const campaignSnap = await firestore
    .doc(`organizations/${mapping.organizationId}/campaigns/${(orderSnap.data() as { campaignId?: string }).campaignId ?? ''}`)
    .get()
  const campaign = campaignSnap.data() as { title?: string; collectionInfo?: string | null } | undefined

  return {
    organizationId: mapping.organizationId,
    orderId: mapping.orderId,
    order: {
      reference: order.reference,
      organizationName: org?.name ?? 'Organization',
      campaignTitle: campaign?.title ?? 'Campaign',
      items: order.items ?? [],
      totalSen: order.totalSen,
      paymentStatus: order.paymentStatus,
      fulfillmentStatus: order.fulfillmentStatus,
      createdAt: order.createdAt,
      collectedAt: order.collectedAt,
      collectionCredential: null,
    },
  }
}

/**
 * Regenerate the collection credential for an order, presented with a valid
 * tracking token (the customer's proof of identity). The new plaintext is
 * returned ONCE; only its hash persists. Rate limiting handled by the route.
 */
export async function regenerateCollectionCredential(
  organizationId: string,
  orderId: string,
  trackingToken: string,
): Promise<string> {
  const { firestore } = getAdminContext()
  const orderRef = firestore.doc(`organizations/${organizationId}/orders/${orderId}`)
  const credential = randomBytes(12).toString('base64url')
  const hash = createHash('sha256').update(credential).digest('hex')

  await firestore.runTransaction(async (tx) => {
    const snapshot = await tx.get(orderRef)
    if (!snapshot.exists) throw errors.notFound('Order not found.')
    const order = snapshot.data() as { trackingToken?: string; fulfillmentStatus: string; collectedAt?: number | null }
    // Only the token holder may regenerate; collected/cancelled orders cannot.
    if (!order.trackingToken || !safeEqual(order.trackingToken, trackingToken)) {
      throw errors.forbidden('Invalid tracking token.')
    }
    if (order.fulfillmentStatus === 'collected' || order.fulfillmentStatus === 'cancelled') {
      throw errors.conflict('A collection credential is no longer needed for this order.')
    }
    tx.update(orderRef, { collectionCredentialHash: hash, credentialRotatedAt: Date.now() })
  })
  return credential
}
