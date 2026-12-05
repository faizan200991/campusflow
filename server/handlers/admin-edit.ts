import { z } from 'zod'
import { withApi, assertMethod, requireIdentity, requirePermission, sendSuccess } from '../lib/api/middleware.js'
import { updateCampaignSchema, updateProductSchema, updateCampaign, updateProduct, updateOrganization } from '../services/editing.js'

/**
 * POST /api/admin/edit — campaign, product and organization edits.
 * intent: 'campaign' (campaign:write) | 'product' (product:write) | 'organization' (org:manage).
 * Edits never touch historical order snapshots; public storefront reads live data directly.
 */
export default withApi(async (req, res, reqId) => {
  assertMethod(req, ['POST'])
  const identity = await requireIdentity(req)
  const intent = (req.body as { intent?: string })?.intent

  if (intent === 'campaign') {
    const input = updateCampaignSchema.parse(req.body)
    await requirePermission(identity.uid, input.organizationId, 'campaign:write')
    await updateCampaign(identity.uid, input)
    await sendSuccess(res, { updated: true, kind: 'campaign' }, reqId)
    return
  }
  if (intent === 'product') {
    const input = updateProductSchema.parse(req.body)
    await requirePermission(identity.uid, input.organizationId, 'product:write')
    await updateProduct(identity.uid, input)
    await sendSuccess(res, { updated: true, kind: 'product' }, reqId)
    return
  }
  if (intent === 'organization') {
    const input = z
      .object({
        organizationId: z.string().min(1),
        name: z.string().min(1).max(120).optional(),
        university: z.string().max(160).optional(),
        description: z.string().max(2000).optional(),
      })
      .parse(req.body)
    await requirePermission(identity.uid, input.organizationId, 'org:manage')
    await updateOrganization(identity.uid, input.organizationId, {
      name: input.name,
      university: input.university,
      description: input.description,
    })
    await sendSuccess(res, { updated: true, kind: 'organization' }, reqId)
    return
  }
  throw Object.assign(new Error('Unknown edit intent.'), { status: 400, code: 'bad_request' })
})
