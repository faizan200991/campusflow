import { z } from 'zod'
import {
  withApi,
  assertMethod,
  requireIdentity,
  requirePermission,
  sendSuccess,
  readJsonBody,
  checkRateLimit,
  clientKey,
} from '../../server/lib/api/middleware'
import { importApprovedRows } from '../../server/services/import'

/**
 * POST /api/intelligence/import — import approved extraction rows.
 * Auth: intelligence:use + order:write (owner/manager). Row-level idempotency
 * keys scoped to (admin, session, row). Reports per-row failures honestly.
 */
export default withApi(async (req, res, reqId) => {
  assertMethod(req, ['POST'])
  checkRateLimit(clientKey(req, 'intelligence-import'), 5, 60_000)
  const identity = await requireIdentity(req)
  const body = await readJsonBody(
    req,
    z.object({
      organizationId: z.string().min(1),
      campaignId: z.string().min(1),
      importSessionId: z.string().min(1),
      rows: z
        .array(
          z.object({
            rowKey: z.string().min(1).max(64),
            customerAlias: z.string().min(1).max(80),
            productName: z.string().min(1).max(160),
            variantName: z.string().max(120).optional(),
            quantity: z.number().int().min(1).max(99),
            customization: z.string().max(300).optional(),
          }),
        )
        .min(1)
        .max(50),
    }),
  )
  await requirePermission(identity.uid, body.organizationId, 'intelligence:use')

  const result = await importApprovedRows(
    body.organizationId,
    body.campaignId,
    body.importSessionId,
    identity.uid,
    body.rows,
  )
  await sendSuccess(res, result, reqId)
})
