import {
  withApi,
  assertMethod,
  requireIdentity,
  requirePermission,
  sendSuccess,
  checkRateLimit,
  clientKey,
  errors,
} from '../../server/lib/api/middleware'
import {
  createOrder,
  cancelOrder,
  verifyPayment,
  confirmCollection,
  updateFulfillmentStatus,
} from '../../server/services/orders'
import {
  createOrderRequestSchema,
  cancelOrderRequestSchema,
  verifyPaymentRequestSchema,
  confirmCollectionRequestSchema,
  updateFulfillmentRequestSchema,
} from '@shared/schemas/api'

/**
 * POST /api/orders — atomic checkout (customer-facing, anonymous allowed).
 * Auth: any verified Firebase session (anonymous or email).
 * Idempotency: (uid, idempotencyKey) scoped, enforced inside the transaction.
 */
export default withApi(async (req, res, reqId) => {
  assertMethod(req, ['POST'])
  checkRateLimit(clientKey(req, 'orders'), 20, 60_000)
  const identity = await requireIdentity(req)
  const body = req.body as Record<string, unknown>
  const intent = typeof body.intent === 'string' ? body.intent : 'create'

  switch (intent) {
    case 'create': {
      const parsed = createOrderRequestSchema.parse(req.body)
      const result = await createOrder({
        organizationId: parsed.organizationId,
        campaignId: parsed.campaignId,
        customerUid: identity.uid,
        customerName: parsed.customerName,
        customerContact: parsed.customerContact,
        items: parsed.items,
        idempotencyKey: parsed.idempotencyKey,
      })
      // Anonymous customers receive their collection credential at creation
      // time only; it is never stored in plaintext.
      await sendSuccess(res, result, reqId, 201)
      return
    }

    case 'cancel': {
      const parsed = cancelOrderRequestSchema.parse(req.body)
      // Customer cancels own pending order OR staff cancels via order:write.
      try {
        await requirePermission(identity.uid, parsed.organizationId, 'order:write')
        await cancelOrder(parsed.organizationId, parsed.orderId, identity.uid, false)
      } catch (error) {
        // Not staff → allow customer self-cancellation (own order, pending only).
        if ((error as { status?: number }).status !== 403) throw error
        await cancelOrder(parsed.organizationId, parsed.orderId, identity.uid, true)
      }
      await sendSuccess(res, { canceled: true }, reqId)
      return
    }

    case 'verify-payment': {
      const parsed = verifyPaymentRequestSchema.parse(req.body)
      await requirePermission(identity.uid, parsed.organizationId, 'payment:verify')
      await verifyPayment(parsed.organizationId, parsed.orderId, identity.uid, parsed.method)
      await sendSuccess(res, { verified: true }, reqId)
      return
    }

    case 'confirm-collection': {
      const parsed = confirmCollectionRequestSchema.parse(req.body)
      await requirePermission(identity.uid, parsed.organizationId, 'collection:confirm')
      await confirmCollection(
        parsed.organizationId,
        parsed.orderId,
        identity.uid,
        parsed.collectionCredential,
      )
      await sendSuccess(res, { collected: true }, reqId)
      return
    }

    case 'update-fulfillment': {
      const parsed = updateFulfillmentRequestSchema.parse(req.body)
      await requirePermission(identity.uid, parsed.organizationId, 'order:write')
      await updateFulfillmentStatus(parsed.organizationId, parsed.orderId, parsed.to, identity.uid)
      await sendSuccess(res, { updated: true }, reqId)
      return
    }

    default:
      throw errors.badRequest(`Unknown intent: ${intent}`)
  }
})
