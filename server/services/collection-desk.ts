/**
 * Collection desk service — verifies and confirms order collection.
 * Uses the existing hashed-credential + transactional confirmation logic.
 */

import { getAdminContext } from '../lib/firebase/admin.js'
import { confirmCollection } from './orders.js'
import { createHash, timingSafeEqual } from 'node:crypto'

export interface CollectionPreview {
  orderId: string
  reference: string
  customerName: string
  items: Array<{ productName: string; variantName: string; quantity: number; customization?: string }>
  paymentStatus: string
  fulfillmentStatus: string
  totalSen: number
}

/**
 * Look up an order by a presented collection code (from QR or manual entry).
 * Returns a PREVIEW only — nothing is marked collected until explicit
 * confirmation. Invalid codes return notFound (no information leak).
 */
export async function previewByCollectionCode(
  organizationId: string,
  presentedCode: string,
): Promise<CollectionPreview> {
  const { firestore } = getAdminContext()
  const normalized = presentedCode.trim()
  if (normalized.length < 10) throw Object.assign(new Error('Invalid collection code.'), { status: 404, code: 'not_found' })
  const presentedHash = createHash('sha256').update(normalized).digest()

  // Bounded scan over today's active orders for a matching credential hash.
  const snapshot = await firestore
    .collection(`organizations/${organizationId}/orders`)
    .where('fulfillmentStatus', 'in', ['pending', 'confirmed', 'preparing', 'ready'])
    .limit(200)
    .get()

  // Meaningful duplicate-collection message: check recently collected orders too.
  const collectedSnapshot = await firestore
    .collection(`organizations/${organizationId}/orders`)
    .where('fulfillmentStatus', '==', 'collected')
    .orderBy('collectedAt', 'desc')
    .limit(50)
    .get()
  for (const doc of collectedSnapshot.docs) {
    const data = doc.data() as { collectionCredentialHash?: string; reference?: string }
    if (!data.collectionCredentialHash) continue
    const storedHash = Buffer.from(data.collectionCredentialHash, 'hex')
    if (storedHash.length === presentedHash.length && timingSafeEqual(storedHash, presentedHash)) {
      throw Object.assign(
        new Error(`Order ${data.reference ?? ''} has already been collected.`),
        { status: 409, code: 'conflict' },
      )
    }
  }

  for (const doc of snapshot.docs) {
    const data = doc.data() as {
      collectionCredentialHash?: string
      reference?: string
      customerName?: string
      items?: CollectionPreview['items']
      paymentStatus?: string
      fulfillmentStatus?: string
      totalSen?: number
    }
    if (!data.collectionCredentialHash) continue
    const storedHash = Buffer.from(data.collectionCredentialHash, 'hex')
    if (storedHash.length === presentedHash.length && timingSafeEqual(storedHash, presentedHash)) {
      return {
        orderId: doc.id,
        reference: data.reference ?? doc.id,
        customerName: data.customerName ?? 'Customer',
        items: data.items ?? [],
        paymentStatus: data.paymentStatus ?? 'unpaid',
        fulfillmentStatus: data.fulfillmentStatus ?? 'pending',
        totalSen: data.totalSen ?? 0,
      }
    }
  }
  throw Object.assign(new Error('No order matches this collection code.'), { status: 404, code: 'not_found' })
}

/** Explicit confirmation — delegates to the existing atomic service. */
export async function confirmCollectionByCode(
  organizationId: string,
  presentedCode: string,
  collectorUid: string,
): Promise<{ reference: string }> {
  const preview = await previewByCollectionCode(organizationId, presentedCode)
  await confirmCollection(organizationId, preview.orderId, collectorUid, presentedCode.trim())
  return { reference: preview.reference }
}

/** Recent collection events for the history list. */
export async function listCollectionHistory(organizationId: string): Promise<
  Array<{ reference: string; collectedAt: number; collectedBy: string }>
> {
  const { firestore } = getAdminContext()
  const eventsSnapshot = await firestore
    .collection(`organizations/${organizationId}/collectionEvents`)
    .orderBy('collectedAt', 'desc')
    .limit(20)
    .get()
  const history: Array<{ reference: string; collectedAt: number; collectedBy: string }> = []
  for (const doc of eventsSnapshot.docs) {
    const data = doc.data() as { orderId?: string; collectedAt?: number; collectedBy?: string }
    let reference = data.orderId ?? ''
    if (data.orderId) {
      const orderSnap = await firestore.doc(`organizations/${organizationId}/orders/${data.orderId}`).get()
      reference = (orderSnap.data() as { reference?: string } | undefined)?.reference ?? data.orderId
    }
    history.push({ reference, collectedAt: data.collectedAt ?? 0, collectedBy: data.collectedBy ?? '' })
  }
  return history
}
