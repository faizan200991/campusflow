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
import { previewByCollectionCode, confirmCollectionByCode, listCollectionHistory } from '../../server/services/collection-desk'

/**
 * POST /api/admin/collection  { intent: 'preview' | 'confirm', organizationId, code }
 * GET  /api/admin/collection?organizationId=  → recent collection history
 * Auth: collection:confirm. The code is the customer's collection credential;
 * previewing does NOT mark anything collected.
 */
export default withApi(async (req, res, reqId) => {
  assertMethod(req, ['GET', 'POST'])
  const identity = await requireIdentity(req)

  if (req.method === 'GET') {
    const query = z.object({ organizationId: z.string().min(1) }).parse(req.query ?? {})
    await requirePermission(identity.uid, query.organizationId, 'collection:confirm')
    const history = await listCollectionHistory(query.organizationId)
    await sendSuccess(res, { history }, reqId)
    return
  }

  const body = await readJsonBody(
    req,
    z.object({
      organizationId: z.string().min(1),
      intent: z.enum(['preview', 'confirm']),
      code: z.string().min(10).max(80),
    }),
  )
  checkRateLimit(clientKey(req, 'collection'), 30, 60_000)
  await requirePermission(identity.uid, body.organizationId, 'collection:confirm')

  if (body.intent === 'preview') {
    const preview = await previewByCollectionCode(body.organizationId, body.code)
    await sendSuccess(res, preview, reqId)
    return
  }
  const result = await confirmCollectionByCode(body.organizationId, body.code, identity.uid)
  await sendSuccess(res, { confirmed: true, reference: result.reference }, reqId)
})
