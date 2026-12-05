import { z } from 'zod'
import {
  withApi,
  assertMethod,
  requireIdentity,
  requirePermission,
  sendSuccess,
  readJsonBody,
  errors,
} from '../../server/lib/api/middleware'
import { getPreparationSummary } from '../../server/services/fulfillment'
import { updateFulfillmentStatus } from '../../server/services/orders'

/**
 * GET  /api/admin/fulfillment?organizationId=&campaignId=   → preparation summary
 * POST /api/admin/fulfillment  { organizationId, updates: [{ orderId, to }] }
 *      → batch fulfillment updates; reports per-order failures individually.
 * Auth: order:write. Collection transitions are rejected here — collection
 * must go through credential verification.
 */
export default withApi(async (req, res, reqId) => {
  assertMethod(req, ['GET', 'POST'])
  const identity = await requireIdentity(req)

  if (req.method === 'GET') {
    const query = z
      .object({ organizationId: z.string().min(1), campaignId: z.string().max(80).optional() })
      .parse(req.query ?? {})
    await requirePermission(identity.uid, query.organizationId, 'order:read')
    const summary = await getPreparationSummary(query.organizationId, query.campaignId)
    await sendSuccess(res, summary, reqId)
    return
  }

  const body = await readJsonBody(
    req,
    z.object({
      organizationId: z.string().min(1),
      updates: z
        .array(
          z.object({
            orderId: z.string().min(1),
            to: z.enum(['pending', 'confirmed', 'preparing', 'ready', 'collected', 'cancelled']),
          }),
        )
        .min(1)
        .max(100),
    }),
  )
  await requirePermission(identity.uid, body.organizationId, 'order:write')

  const results = await Promise.all(
    body.updates.map(async (update) => {
      try {
        // Collection is excluded from generic batch transitions.
        if (update.to === 'collected') {
          throw errors.badRequest('Collection must be confirmed through credential verification.')
        }
        await updateFulfillmentStatus(body.organizationId, update.orderId, update.to, identity.uid)
        return { orderId: update.orderId, ok: true as const }
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Update failed.'
        return { orderId: update.orderId, ok: false as const, error: message }
      }
    }),
  )
  await sendSuccess(res, { results }, reqId)
})
