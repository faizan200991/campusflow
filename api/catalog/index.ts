import { withApi, assertMethod, sendSuccess, checkRateLimit, clientKey, } from '../../server/lib/api/middleware'
import { listCampaigns, getCampaignBySlugs, getPublicProducts } from '../../server/services/public-catalog'
import { z } from 'zod'

/**
 * GET /api/catalog — public, sanitized storefront reads.
 *   ?search=&university=&category=&limit=      → published campaign list
 *   ?organizationSlug=&campaignSlug=           → one published campaign
 *   ?organizationSlug=&campaignSlug=&products=1 → its products + stock
 * No authentication (public data only). Rate limited.
 */
export default withApi(async (req, res, reqId) => {
  assertMethod(req, ['GET'])
  checkRateLimit(clientKey(req, 'catalog'), 120, 60_000)
  const querySchema = z.object({
    search: z.string().max(120).optional(),
    university: z.string().max(160).optional(),
    category: z.string().max(80).optional(),
    limit: z.coerce.number().int().min(1).max(50).optional(),
    organizationSlug: z.string().max(80).optional(),
    campaignSlug: z.string().max(80).optional(),
    products: z.string().optional(),
  })
  const query = querySchema.parse(req.query ?? {})

  if (query.organizationSlug && query.campaignSlug) {
    const campaign = await getCampaignBySlugs(query.organizationSlug, query.campaignSlug)
    const products = query.products === '1' || query.products === 'true'
      ? await getPublicProducts(campaign.organizationId, campaign.campaignId)
      : undefined
    await sendSuccess(res, { campaign, products: products ?? null }, reqId)
    return
  }

  const campaigns = await listCampaigns({
    search: query.search,
    university: query.university,
    category: query.category,
    limit: query.limit,
  })
  if (campaigns.length === 0 && query.search) {
    // Not an error — empty result set is valid.
    await sendSuccess(res, { campaigns: [] }, reqId)
    return
  }
  await sendSuccess(res, { campaigns }, reqId)
})
