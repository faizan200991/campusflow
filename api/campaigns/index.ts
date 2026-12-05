import {
  withApi,
  assertMethod,
  requireIdentity,
  requirePermission,
  sendSuccess,
  checkRateLimit,
  clientKey,
} from '../../server/lib/api/middleware'
import { createCampaign, setCampaignStatus } from '../../server/services/catalog'
import { createCampaignRequestSchema, campaignActionRequestSchema } from '@shared/schemas/api'

/**
 * POST /api/campaigns — create a draft campaign.
 * Auth: Firebase ID token + campaign:write permission.
 */
export default withApi(async (req, res, reqId) => {
  assertMethod(req, ['POST'])
  checkRateLimit(clientKey(req, 'campaigns'), 30, 60_000)
  const identity = await requireIdentity(req)
  const body = req.body as { intent?: string }

  if (body?.intent === 'action') {
    const parsed = campaignActionRequestSchema.parse(req.body)
    await requirePermission(identity.uid, parsed.organizationId, 'campaign:write')
    await setCampaignStatus(parsed.organizationId, parsed.campaignId, parsed.action, identity.uid)
    await sendSuccess(res, { campaignId: parsed.campaignId }, reqId)
    return
  }

  const parsed = createCampaignRequestSchema.parse(req.body)
  await requirePermission(identity.uid, parsed.organizationId, 'campaign:write')
  const result = await createCampaign({
    organizationId: parsed.organizationId,
    title: parsed.title,
    description: parsed.description,
    slug: parsed.slug,
    startsAt: parsed.startsAt,
    endsAt: parsed.endsAt,
    category: parsed.category,
    collectionInfo: parsed.collectionInfo,
    actorUid: identity.uid,
  })
  await sendSuccess(res, result, reqId, 201)
})
