/**
 * Admin catalog reads: campaigns and products for ERP modules.
 * Auth: campaign:read / product:read (staff roles).
 */

import { getAdminContext } from '../../server/lib/firebase/admin'
import { withApi, assertMethod, requireIdentity, requirePermission, sendSuccess } from '../../server/lib/api/middleware'

function mapCampaign(id: string, data: Record<string, unknown>) {
  return {
    id,
    title: data.title ?? '',
    slug: data.slug ?? id,
    description: data.description ?? null,
    status: data.status ?? 'draft',
    category: data.category ?? null,
    startsAt: data.startsAt ?? null,
    endsAt: data.endsAt ?? null,
    collectionInfo: data.collectionInfo ?? null,
    createdAt: data.createdAt ?? 0,
  }
}

export default withApi(async (req, res, reqId) => {
  assertMethod(req, ['GET'])
  const identity = await requireIdentity(req)
  const organizationId = String((req.query as Record<string, string>).organizationId ?? '')
  if (!organizationId) throw Object.assign(new Error('organizationId is required.'), { status: 400, code: 'bad_request' })
  await requirePermission(identity.uid, organizationId, 'campaign:read')

  const { firestore } = getAdminContext()
  const kind = String((req.query as Record<string, string>).kind ?? 'campaigns')

  if (kind === 'products') {
    const snapshot = await firestore.collection(`organizations/${organizationId}/products`).limit(200).get()
    const inventorySnapshot = await firestore.collection(`organizations/${organizationId}/inventory`).limit(300).get()
    const stock = new Map<string, number>()
    for (const doc of inventorySnapshot.docs) {
      const data = doc.data() as { variantId?: string; availableQuantity?: number }
      if (data.variantId) stock.set(data.variantId, data.availableQuantity ?? 0)
    }
    const products = snapshot.docs.map((doc) => {
      const data = doc.data() as Record<string, unknown>
      return {
        id: doc.id,
        campaignId: data.campaignId ?? '',
        name: data.name ?? '',
        description: data.description ?? null,
        customizable: Boolean(data.customizable),
        variants: ((data.variants as Array<{ id: string; name: string; priceSen: number }> | undefined) ?? []).map(
          (variant) => ({ ...variant, availableQuantity: stock.get(variant.id) ?? 0 }),
        ),
      }
    })
    await sendSuccess(res, { products }, reqId)
    return
  }

  // Default: campaigns (with product counts to gate publication).
  const campaignsSnapshot = await firestore.collection(`organizations/${organizationId}/campaigns`).limit(100).get()
  const productsSnapshot = await firestore.collection(`organizations/${organizationId}/products`).limit(300).get()
  const productCount = new Map<string, number>()
  for (const doc of productsSnapshot.docs) {
    const campaignId = (doc.data() as { campaignId?: string }).campaignId
    if (campaignId) productCount.set(campaignId, (productCount.get(campaignId) ?? 0) + 1)
  }
  const campaigns = campaignsSnapshot.docs.map((doc) => ({
    ...mapCampaign(doc.id, doc.data() as Record<string, unknown>),
    productCount: productCount.get(doc.id) ?? 0,
  }))
  await sendSuccess(res, { campaigns }, reqId)
})
