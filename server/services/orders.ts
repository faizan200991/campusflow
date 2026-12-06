/**
 * Order service — transaction-safe order creation, cancellation, payment
 * verification and collection confirmation.
 *
 * Stock model: DECREMENT-ON-ORDER (inventory.availableQuantity is decremented
 * inside the creation transaction; cancellation restores it inside its own
 * transaction, guarded by a fulfillment transition to prevent double release).
 *
 * All monetary math uses integer sen and authoritative DB prices.
 */

import { getAdminContext } from '../lib/firebase/admin.js'
import { errors } from '../lib/api/middleware.js'
import type { CreateOrderRequest } from './editing-inputs.js'
import {
  isValidFulfillmentTransition,
  isValidPaymentTransition,
  type FulfillmentStatus,
  type PaymentStatus,
} from '../../shared/domain/status.js'
import { computeLineTotalSen, computeOrderTotalSen } from '../../shared/utils/money.js'
import { createHash, randomBytes } from 'node:crypto'

type OrderItemInput = CreateOrderRequest['items'][number]

interface CreateOrderParams {
  organizationId: string
  campaignId: string
  customerUid: string
  customerName: string
  customerContact?: string
  items: OrderItemInput[]
  idempotencyKey: string
  /** Dedicated provenance (Phase 06): never overloaded onto customerContact. */
  importSessionId?: string
  importedByAdminUid?: string
}

interface OrderResult {
  orderId: string
  reference: string
  trackingToken: string
  /** Plaintext collection credential — returned ONCE at creation, never stored. */
  collectionCredential: string
  totalSen: number
  paymentStatus: PaymentStatus
  fulfillmentStatus: FulfillmentStatus
}

/** Deterministic pseudo-reference counter per campaign within a day window. */
function nextReference(campaignSlug: string, sequence: number): string {
  return `CF-${campaignSlug.toUpperCase().slice(0, 8)}-${String(sequence).padStart(4, '0')}`
}

function generateTrackingToken(): string {
  return randomBytes(24).toString('base64url')
}

function hashCredential(value: string): string {
  return createHash('sha256').update(value).digest('hex')
}

export function generateCollectionCredential(): string {
  return randomBytes(12).toString('base64url')
}

export async function createOrder(params: CreateOrderParams): Promise<OrderResult> {
  const { firestore } = getAdminContext()
  const org = params.organizationId
  const campaignRef = firestore.doc(`organizations/${org}/campaigns/${params.campaignId}`)
  const idempotencyRef = firestore.doc(`organizations/${org}/idempotency/${params.customerUid}:${params.idempotencyKey}`)

  // Idempotency probe outside the transaction (fast path for retries).
  const existing = await idempotencyRef.get()
  if (existing.exists) {
    const data = existing.data() as { orderId?: string }
    if (data.orderId) {
      const orderSnap = await firestore.doc(`organizations/${org}/orders/${data.orderId}`).get()
      if (orderSnap.exists) {
        const order = orderSnap.data() as {
          reference: string
          trackingToken: string
          totalSen: number
          paymentStatus: PaymentStatus
          fulfillmentStatus: FulfillmentStatus
        }
        return {
          orderId: data.orderId,
          reference: order.reference,
          trackingToken: order.trackingToken,
          collectionCredential: '',
          totalSen: order.totalSen,
          paymentStatus: order.paymentStatus,
          fulfillmentStatus: order.fulfillmentStatus,
        }
      }
    }
    throw errors.conflict('This checkout submission is already being processed.')
  }

  const result = await firestore.runTransaction(async (tx: FirebaseFirestore.Transaction) => {
    // 1. Idempotency claim (transaction-verified).
    const idempotencyClaim = await tx.get(idempotencyRef)
    if (idempotencyClaim.exists) {
      const data = idempotencyClaim.data() as { orderId?: string }
      if (!data.orderId) {
        throw errors.conflict('This checkout submission is already being processed.')
      }
      const orderSnap = await tx.get(firestore.doc(`organizations/${org}/orders/${data.orderId}`))
      if (orderSnap.exists) {
        const order = orderSnap.data() as {
          reference: string
          trackingToken: string
          totalSen: number
          paymentStatus: PaymentStatus
          fulfillmentStatus: FulfillmentStatus
        }
        return {
          orderId: data.orderId,
          reference: order.reference,
          trackingToken: order.trackingToken,
          collectionCredential: '',
          totalSen: order.totalSen,
          paymentStatus: order.paymentStatus,
          fulfillmentStatus: order.fulfillmentStatus,
          duplicate: true as const,
        }
      }
    }

    // 2. Campaign verification.
    const campaignSnap = await tx.get(campaignRef)
    if (!campaignSnap.exists) throw errors.notFound('Campaign not found.')
    const campaign = campaignSnap.data() as {
      status?: string
      slug?: string
      startsAt?: number | null
      endsAt?: number | null
      orderCounter?: number
    }
    if (campaign.status !== 'published') {
      throw errors.badRequest('This campaign is not open for orders.')
    }
    const now = Date.now()
    if (campaign.startsAt && now < campaign.startsAt) {
      throw errors.badRequest('This campaign has not opened yet.')
    }
    if (campaign.endsAt && now > campaign.endsAt) {
      throw errors.badRequest('This campaign has closed.')
    }

    // 3. Products, authoritative prices, inventory — ALL reads happen before
    // ANY writes (Firestore transaction constraint); writes are applied after.
    const lineTotals: number[] = []
    const itemSnapshots: Array<{
      productId: string
      variantId: string
      productName: string
      variantName: string
      quantity: number
      unitPriceSen: number
      lineTotalSen: number
      customization?: string
    }> = []
    /** Inventory decrements deferred until all reads complete. */
    const inventoryDecrefs: Array<{ ref: ReturnType<typeof firestore.doc>; from: number; by: number }> = []

    for (const item of params.items) {
      const productRef = firestore.doc(`organizations/${org}/products/${item.productId}`)
      const productSnap = await tx.get(productRef)
      if (!productSnap.exists) throw errors.badRequest('One of the products is unavailable.')
      const product = productSnap.data() as {
        campaignId?: string
        name?: string
        variants?: Array<{ id: string; name: string; priceSen: number }>
      }
      if (product.campaignId !== params.campaignId) {
        throw errors.badRequest('One of the products does not belong to this campaign.')
      }
      const variant = product.variants?.find((candidate) => candidate.id === item.variantId)
      if (!variant) throw errors.badRequest('One of the selected variants is unavailable.')

      const inventoryRef = firestore.doc(`organizations/${org}/inventory/${item.variantId}`)
      const inventorySnap = await tx.get(inventoryRef)
      if (!inventorySnap.exists) throw errors.badRequest('Stock information is unavailable.')
      const inventory = inventorySnap.data() as { availableQuantity?: number }
      const available = inventory.availableQuantity
      if (typeof available !== 'number' || available < item.quantity) {
        throw errors.conflict('Insufficient stock for one or more items.')
      }

      // Defer the decrement — writes must wait until every read is done.
      inventoryDecrefs.push({ ref: inventoryRef, from: available, by: item.quantity })

      const lineTotal = computeLineTotalSen(variant.priceSen, item.quantity)
      lineTotals.push(lineTotal)
      itemSnapshots.push({
        productId: item.productId,
        variantId: item.variantId,
        productName: product.name ?? 'Product',
        variantName: variant.name,
        quantity: item.quantity,
        unitPriceSen: variant.priceSen,
        lineTotalSen: lineTotal,
        ...(item.customization ? { customization: item.customization } : {}),
      })
    }

    // 4. Human-readable reference + tracking token + collection credential.
    const counter = (campaign.orderCounter ?? 0) + 1
    const reference = nextReference(campaign.slug ?? 'camp', counter)
    const trackingToken = generateTrackingToken()
    const collectionCredential = generateCollectionCredential()
    const collectionCredentialHash = hashCredential(collectionCredential)

    // ── Writes (all reads are complete) ─────────────────────────────────────
    for (const decrement of inventoryDecrefs) {
      tx.update(decrement.ref, {
        availableQuantity: decrement.from - decrement.by,
        updatedAt: Date.now(),
      })
    }
    tx.update(campaignRef, { orderCounter: counter })

    // 5. Persist the order atomically (immutable product/price snapshots).
    const orderRef = firestore.collection(`organizations/${org}/orders`).doc()
    const totalSen = computeOrderTotalSen(lineTotals)
    tx.set(orderRef, {
      reference,
      campaignId: params.campaignId,
      customerUid: params.customerUid,
      customerName: params.customerName,
      customerContact: params.customerContact ?? null,
      importSessionId: params.importSessionId ?? null,
      importedByAdminUid: params.importedByAdminUid ?? null,
      items: itemSnapshots,
      totalSen,
      paymentStatus: 'unpaid' satisfies PaymentStatus,
      fulfillmentStatus: 'pending' satisfies FulfillmentStatus,
      trackingToken,
      collectionCredentialHash,
      collectedAt: null,
      cancelledAt: null,
      stockReleased: false,
      createdAt: Date.now(),
    })

    // 6. Idempotency record scoped to (uid, key).
    tx.set(idempotencyRef, { orderId: orderRef.id, createdAt: Date.now() })

    // 7. Tracking-token index for token-authorized public order tracking.
    // The mapping doc itself contains no customer data; resolving it requires
    // the secret token, and tracking.ts re-verifies the token against the order.
    tx.set(firestore.doc(`trackingTokens/${trackingToken}`), {
      organizationId: org,
      orderId: orderRef.id,
      createdAt: Date.now(),
    })

    return {
      orderId: orderRef.id,
      reference,
      trackingToken,
      collectionCredential,
      totalSen,
      paymentStatus: 'unpaid' as PaymentStatus,
      fulfillmentStatus: 'pending' as FulfillmentStatus,
      duplicate: false as const,
    }
  })

  // The plaintext collection credential is returned to the caller ONLY at
  // creation time and never stored; only its SHA-256 hash persists. For an
  // idempotent retry (duplicate), the credential is NOT re-exposed — the
  // customer regenerates it through the tracking-token flow instead.
  return {
    orderId: result.orderId,
    reference: result.reference,
    trackingToken: result.trackingToken,
    collectionCredential: result.duplicate ? '' : result.collectionCredential,
    totalSen: result.totalSen,
    paymentStatus: result.paymentStatus,
    fulfillmentStatus: result.fulfillmentStatus,
  }
}

export async function cancelOrder(
  organizationId: string,
  orderId: string,
  actorUid: string,
  isOwnerOrCustomer: boolean,
): Promise<void> {
  const { firestore } = getAdminContext()
  const orderRef = firestore.doc(`organizations/${organizationId}/orders/${orderId}`)

  await firestore.runTransaction(async (tx: FirebaseFirestore.Transaction) => {
    const snapshot = await tx.get(orderRef)
    if (!snapshot.exists) throw errors.notFound('Order not found.')
    const order = snapshot.data() as {
      customerUid: string
      fulfillmentStatus: FulfillmentStatus
      stockReleased: boolean
      items: Array<{ variantId: string; quantity: number }>
    }

    if (isOwnerOrCustomer && order.customerUid !== actorUid) {
      throw errors.forbidden('You can only cancel your own order.')
    }
    if (!isValidFulfillmentTransition(order.fulfillmentStatus, 'cancelled')) {
      throw errors.conflict(`Cannot cancel an order in status: ${order.fulfillmentStatus}`)
    }

    // Release stock exactly once (reads first, then writes).
    const restocks: Array<{ ref: ReturnType<typeof firestore.doc>; from: number; by: number }> = []
    if (!order.stockReleased) {
      for (const item of order.items) {
        const inventoryRef = firestore.doc(`organizations/${organizationId}/inventory/${item.variantId}`)
        const inventorySnap = await tx.get(inventoryRef)
        if (inventorySnap.exists) {
          const inventory = inventorySnap.data() as { availableQuantity?: number }
          restocks.push({ ref: inventoryRef, from: inventory.availableQuantity ?? 0, by: item.quantity })
        }
      }
    }
    for (const restock of restocks) {
      tx.update(restock.ref, {
        availableQuantity: restock.from + restock.by,
        updatedAt: Date.now(),
      })
    }

    tx.update(orderRef, {
      fulfillmentStatus: 'cancelled' satisfies FulfillmentStatus,
      cancelledAt: Date.now(),
      stockReleased: true,
      cancelledBy: actorUid,
    })
  })
}

export async function verifyPayment(
  organizationId: string,
  orderId: string,
  verifierUid: string,
  method: 'cash' | 'transfer' | 'qr',
): Promise<void> {
  const { firestore } = getAdminContext()
  const orderRef = firestore.doc(`organizations/${organizationId}/orders/${orderId}`)

  await firestore.runTransaction(async (tx: FirebaseFirestore.Transaction) => {
    const snapshot = await tx.get(orderRef)
    if (!snapshot.exists) throw errors.notFound('Order not found.')
    const order = snapshot.data() as { paymentStatus: PaymentStatus; totalSen: number }
    if (!isValidPaymentTransition(order.paymentStatus, 'paid')) {
      throw errors.conflict(`Cannot mark a ${order.paymentStatus} order as paid.`)
    }
    tx.update(orderRef, {
      paymentStatus: 'paid' satisfies PaymentStatus,
      paidAt: Date.now(),
      paidVia: method,
      paidVerifiedBy: verifierUid,
    })
    tx.set(
      firestore.collection(`organizations/${organizationId}/payments`).doc(),
      {
        orderId,
        method,
        amountSen: order.totalSen,
        status: 'paid',
        verifiedBy: verifierUid,
        verifiedAt: Date.now(),
        createdAt: Date.now(),
      },
      {}
    )
  })
}

export async function confirmCollection(
  organizationId: string,
  orderId: string,
  collectorUid: string,
  presentedCredential: string,
): Promise<void> {
  const { firestore } = getAdminContext()
  const orderRef = firestore.doc(`organizations/${organizationId}/orders/${orderId}`)

  await firestore.runTransaction(async (tx: FirebaseFirestore.Transaction) => {
    const snapshot = await tx.get(orderRef)
    if (!snapshot.exists) throw errors.notFound('Order not found.')
    const order = snapshot.data() as {
      fulfillmentStatus: FulfillmentStatus
      paymentStatus: PaymentStatus
      collectionCredentialHash: string
      collectedAt: number | null
    }

    if (order.collectedAt) {
      throw errors.conflict('This order has already been collected.')
    }
    if (!isValidFulfillmentTransition(order.fulfillmentStatus, 'collected')) {
      throw errors.conflict(`Cannot collect an order in status: ${order.fulfillmentStatus}`)
    }
    if (order.paymentStatus !== 'paid') {
      throw errors.badRequest('Order payment must be verified before collection.')
    }
    const presentedHash = hashCredential(presentedCredential)
    if (presentedHash !== order.collectionCredentialHash) {
      throw errors.badRequest('Collection credential does not match.')
    }

    tx.update(orderRef, {
      fulfillmentStatus: 'collected' satisfies FulfillmentStatus,
      collectedAt: Date.now(),
      collectedBy: collectorUid,
    })
    tx.set(
      firestore.collection(`organizations/${organizationId}/collectionEvents`).doc(),
      {
        orderId,
        collectedBy: collectorUid,
        collectedAt: Date.now(),
      },
      {}
    )
  })
}

export async function updateFulfillmentStatus(
  organizationId: string,
  orderId: string,
  to: FulfillmentStatus,
  actorUid: string,
): Promise<void> {
  const { firestore } = getAdminContext()
  const orderRef = firestore.doc(`organizations/${organizationId}/orders/${orderId}`)

  await firestore.runTransaction(async (tx: FirebaseFirestore.Transaction) => {
    const snapshot = await tx.get(orderRef)
    if (!snapshot.exists) throw errors.notFound('Order not found.')
    const order = snapshot.data() as { fulfillmentStatus: FulfillmentStatus }
    if (!isValidFulfillmentTransition(order.fulfillmentStatus, to)) {
      throw errors.conflict(
        `Invalid transition: ${order.fulfillmentStatus} → ${to}.`,
      )
    }
    const update: Record<string, unknown> = {
      fulfillmentStatus: to,
      updatedAt: Date.now(),
      updatedBy: actorUid,
    }
    if (to === 'cancelled') update.cancelledAt = Date.now()
    if (to === 'collected') update.collectedAt = Date.now()
    tx.update(orderRef, update)
  })
}
