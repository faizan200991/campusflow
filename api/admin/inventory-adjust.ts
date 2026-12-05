import {
  withApi,
  assertMethod,
  requireIdentity,
  requirePermission,
  sendSuccess,
  readJsonBody,
} from '../../server/lib/api/middleware'
import { adjustInventory } from '../../server/services/admin'
import { z } from 'zod'

/**
 * POST /api/admin/inventory-adjust — atomic stock adjustment with audit record.
 * Auth: inventory:write (owner/manager).
 */
export default withApi(async (req, res, reqId) => {
  assertMethod(req, ['POST'])
  const identity = await requireIdentity(req)
  const body = await readJsonBody(
    req,
    z.object({
      organizationId: z.string().min(1),
      variantId: z.string().min(1),
      delta: z.number().int(),
      reason: z.string().min(1).max(200),
    }),
  )
  await requirePermission(identity.uid, body.organizationId, 'inventory:write')
  const newQuantity = await adjustInventory(
    body.organizationId,
    body.variantId,
    body.delta,
    body.reason,
    identity.uid,
  )
  await sendSuccess(res, { variantId: body.variantId, availableQuantity: newQuantity }, reqId)
})
