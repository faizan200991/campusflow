import {
  withApi,
  assertMethod,
  requireIdentity,
  requirePermission,
  sendSuccess,
  checkRateLimit,
  clientKey,
} from '../../server/lib/api/middleware'
import { createProduct, updateProductAvailability } from '../../server/services/catalog'
import { createProductRequestSchema } from '@shared/schemas/api'
import { z } from 'zod'

/**
 * POST /api/products — create a product (seeds inventory per variant).
 * Auth: product:write permission.
 */
export default withApi(async (req, res, reqId) => {
  assertMethod(req, ['POST'])
  checkRateLimit(clientKey(req, 'products'), 60, 60_000)
  const identity = await requireIdentity(req)
  const body = req.body as Record<string, unknown>

  if (typeof body.intent === 'string' && body.intent === 'availability') {
    const parsed = z
      .object({
        organizationId: z.string().min(1),
        variantId: z.string().min(1),
        availableQuantity: z.number().int().nonnegative().max(100000),
      })
      .parse(req.body)
    await requirePermission(identity.uid, parsed.organizationId, 'inventory:write')
    await updateProductAvailability(parsed.organizationId, parsed.variantId, parsed.availableQuantity)
    await sendSuccess(res, { variantId: parsed.variantId }, reqId)
    return
  }

  const parsed = createProductRequestSchema.parse(req.body)
  await requirePermission(identity.uid, parsed.organizationId, 'product:write')
  const result = await createProduct({
    organizationId: parsed.organizationId,
    campaignId: parsed.campaignId,
    name: parsed.name,
    description: parsed.description,
    customizable: parsed.customizable,
    variants: parsed.variants,
    actorUid: identity.uid,
  })
  await sendSuccess(res, result, reqId, 201)
})
