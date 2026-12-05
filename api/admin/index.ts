import {
  withApi,
  assertMethod,
  requireIdentity,
  requirePermission,
  sendSuccess,
  errors,
} from '../../server/lib/api/middleware'
import { listOrders, getOverviewStats } from '../../server/services/admin'
import { z } from 'zod'

/**
 * GET /api/admin/orders?campaignId=&paymentStatus=&fulfillmentStatus=&search=&limit=&offset=
 * GET /api/admin/stats?campaignId=
 * Auth: order:read (ERP staff roles only; anonymous rejected).
 */
export default withApi(async (req, res, reqId) => {
  assertMethod(req, ['GET'])
  const identity = await requireIdentity(req)

  const url = req.url ?? ''
  if (url.includes('/api/admin/stats')) {
    const query = z.object({ campaignId: z.string().max(80).optional(), days: z.coerce.number().int().min(1).max(365).optional() }).parse(req.query ?? {})
    if (!identity.email) throw errors.forbidden('Administrative data requires a staff account.')
    // Membership is checked inside requirePermission against the org of the stats
    // request; stats span the whole org, so we need an orgId — the client sends it.
    const orgSchema = z.object({ organizationId: z.string().min(1) })
    const org = orgSchema.parse(req.query ?? {})
    await requirePermission(identity.uid, org.organizationId, 'order:read')
    const stats = await getOverviewStats(org.organizationId, query.campaignId, query.days)
    await sendSuccess(res, stats, reqId)
    return
  }

  const query = z
    .object({
      organizationId: z.string().min(1),
      campaignId: z.string().max(80).optional(),
      paymentStatus: z.enum(['unpaid', 'paid', 'refunded']).optional(),
      fulfillmentStatus: z
        .enum(['pending', 'confirmed', 'preparing', 'ready', 'collected', 'cancelled'])
        .optional(),
      search: z.string().max(120).optional(),
      limit: z.coerce.number().int().min(1).max(100).optional(),
      offset: z.coerce.number().int().min(0).optional(),
    })
    .parse(req.query ?? {})
  await requirePermission(identity.uid, query.organizationId, 'order:read')
  const result = await listOrders(query.organizationId, query)
  await sendSuccess(res, result, reqId)
})
