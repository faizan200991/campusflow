/**
 * Public catalog service — sanitized storefront reads.
 *
 * Returns ONLY published-campaign data. No customer data, payment info,
 * administrative fields or draft campaigns ever leave this module.
 */

import { getAdminContext } from '../lib/firebase/admin.js'
import { errors } from '../lib/api/middleware.js'

const MAX_LIST = 50

export interface PublicCampaign {
  organizationId: string
  organizationName: string
  organizationSlug: string
  university: string | null
  campaignId: string
  slug: string
  title: string
  description: string | null
  category: string | null
  startsAt: number | null
  endsAt: number | null
  collectionInfo: string | null
  imageUrl: string | null
  /** Lowest variant price in sen across campaign products, for card display. */
  startingPriceSen: number | null
}

export interface PublicProduct {
  productId: string
  name: string
  description: string | null
  imageUrl: string | null
  customizable: boolean
  variants: Array<{
    variantId: string
    name: string
    priceSen: number
    availableQuantity: number | null
  }>
}

interface CampaignDoc {
  title?: string
  description?: string | null
  slug?: string
  status?: string
  category?: string | null
  startsAt?: number | null
  endsAt?: number | null
  collectionInfo?: string | null
  imageUrl?: string | null
  createdAt?: number
}

/** Campaign is orderable right now (published + within window). */
export function campaignOrderable(campaign: CampaignDoc, now = Date.now()): boolean {
  if (campaign.status !== 'published') return false
  if (campaign.startsAt && now < campaign.startsAt) return false
  if (campaign.endsAt && now > campaign.endsAt) return false
  return true
}

function toPublicCampaign(
  campaignId: string,
  campaign: CampaignDoc,
  org: { id: string; name: string; slug: string; university: string | null },
): PublicCampaign {
  return {
    organizationId: org.id,
    organizationName: org.name,
    organizationSlug: org.slug,
    university: org.university,
    campaignId,
    slug: campaign.slug ?? campaignId,
    title: campaign.title ?? 'Campaign',
    description: campaign.description ?? null,
    category: campaign.category ?? null,
    startsAt: campaign.startsAt ?? null,
    endsAt: campaign.endsAt ?? null,
    collectionInfo: campaign.collectionInfo ?? null,
    imageUrl: campaign.imageUrl ?? null,
    startingPriceSen: null, // filled by listCampaigns when products are included
  }
}

/** List published campaigns with sanitized org info; optional filters. */
export async function listCampaigns(filters: {
  search?: string
  university?: string
  category?: string
  limit?: number
}): Promise<PublicCampaign[]> {
  const { firestore } = getAdminContext()
  const limit = Math.min(Math.max(filters.limit ?? 24, 1), MAX_LIST)

  const orgsSnapshot = await firestore.collection('organizations').limit(200).get()
  const orgs = new Map<string, { id: string; name: string; slug: string; university: string | null }>()
  for (const doc of orgsSnapshot.docs) {
    const data = doc.data() as { name?: string; slug?: string; university?: string | null; isDemo?: boolean; isShowcase?: boolean }
    // Judge workspaces and runtime demo sessions never appear in genuine public
    // discovery. The labeled showcase orgs (isShowcase) ARE public.
    if (data.isDemo && !data.isShowcase) continue
    orgs.set(doc.id, {
      id: doc.id,
      name: data.name ?? 'Organization',
      slug: data.slug ?? doc.id,
      university: data.university ?? null,
    })
  }

  const results: PublicCampaign[] = []
  const search = filters.search?.trim().toLowerCase()

  for (const [orgId, org] of orgs) {
    const campaignsSnapshot = await firestore
      .collection(`organizations/${orgId}/campaigns`)
      .where('status', '==', 'published')
      .limit(MAX_LIST)
      .get()
    for (const doc of campaignsSnapshot.docs) {
      const campaign = doc.data() as CampaignDoc
      if (search && !`${campaign.title ?? ''} ${org.name}`.toLowerCase().includes(search)) continue
      if (filters.university && (org.university ?? '') !== filters.university) continue
      if (filters.category && (campaign.category ?? '') !== filters.category) continue
      results.push(toPublicCampaign(doc.id, campaign, org))
    }
    if (results.length >= limit) break
  }

  // Starting prices (bounded: only for listed campaigns).
  await fillStartingPrices(results, Math.min(results.length, limit))
  // Sort: soonest-closing first, nulls last.
  results.sort((a, b) => (a.endsAt ?? Number.MAX_SAFE_INTEGER) - (b.endsAt ?? Number.MAX_SAFE_INTEGER))
  return results.slice(0, limit)
}

async function fillStartingPrices(campaigns: PublicCampaign[], count: number): Promise<void> {
  if (count === 0) return
  const { firestore } = getAdminContext()
  const byOrg = new Map<string, PublicCampaign[]>()
  for (const campaign of campaigns.slice(0, count)) {
    const list = byOrg.get(campaign.organizationId) ?? []
    list.push(campaign)
    byOrg.set(campaign.organizationId, list)
  }
  for (const [orgId, list] of byOrg) {
    const productsSnapshot = await firestore
      .collection(`organizations/${orgId}/products`)
      .limit(200)
      .get()
    const minByCampaign = new Map<string, number>()
    for (const doc of productsSnapshot.docs) {
      const product = doc.data() as { campaignId?: string; variants?: Array<{ priceSen: number }> }
      if (!product.campaignId) continue
      for (const variant of product.variants ?? []) {
        const current = minByCampaign.get(product.campaignId)
        if (current === undefined || variant.priceSen < current) {
          minByCampaign.set(product.campaignId, variant.priceSen)
        }
      }
    }
    for (const campaign of list) {
      campaign.startingPriceSen = minByCampaign.get(campaign.campaignId) ?? null
    }
  }
}

/** Resolve a campaign by org slug + campaign slug. Only published campaigns resolve. */
export async function getCampaignBySlugs(
  organizationSlug: string,
  campaignSlug: string,
): Promise<PublicCampaign> {
  const { firestore } = getAdminContext()
  const orgsSnapshot = await firestore
    .collection('organizations')
    .where('slug', '==', organizationSlug)
    .limit(1)
    .get()
  const orgDoc = orgsSnapshot.docs[0]
  if (!orgDoc) throw errors.notFound('Campaign not found.')
  const orgData = orgDoc.data() as { name?: string; slug?: string; university?: string | null }
  const org = {
    id: orgDoc.id,
    name: orgData.name ?? 'Organization',
    slug: orgData.slug ?? organizationSlug,
    university: orgData.university ?? null,
  }

  const campaignsSnapshot = await firestore
    .collection(`organizations/${orgDoc.id}/campaigns`)
    .where('slug', '==', campaignSlug)
    .limit(1)
    .get()
  const campaignDoc = campaignsSnapshot.docs[0]
  if (!campaignDoc) throw errors.notFound('Campaign not found.')
  const campaign = campaignDoc.data() as CampaignDoc
  // Drafts, closed and archived campaigns are never publicly resolvable.
  if (campaign.status !== 'published') throw errors.notFound('Campaign not found.')
  return toPublicCampaign(campaignDoc.id, campaign, org)
}

/** Sanitized products for a published campaign. */
export async function getPublicProducts(
  organizationId: string,
  campaignId: string,
): Promise<PublicProduct[]> {
  const { firestore } = getAdminContext()
  // Guard: campaign must be published for public product reads.
  const campaignSnap = await firestore.doc(`organizations/${organizationId}/campaigns/${campaignId}`).get()
  if (!campaignSnap.exists || (campaignSnap.data() as CampaignDoc).status !== 'published') {
    throw errors.notFound('Campaign not found.')
  }

  const productsSnapshot = await firestore
    .collection(`organizations/${organizationId}/products`)
    .where('campaignId', '==', campaignId)
    .limit(100)
    .get()

  const variantIds: string[] = []
  const products: PublicProduct[] = []
  for (const doc of productsSnapshot.docs) {
    const data = doc.data() as {
      name?: string
      description?: string | null
      imageUrl?: string | null
      customizable?: boolean
      active?: boolean
      variants?: Array<{ id: string; name: string; priceSen: number }>
    }
    if (data.active === false) continue // deactivated products are hidden
    const variants = (data.variants ?? []).map((variant) => {
      variantIds.push(variant.id)
      return {
        variantId: variant.id,
        name: variant.name,
        priceSen: variant.priceSen,
        availableQuantity: null as number | null,
      }
    })
    products.push({
      productId: doc.id,
      name: data.name ?? 'Product',
      description: data.description ?? null,
      imageUrl: data.imageUrl ?? null,
      customizable: data.customizable ?? false,
      variants,
    })
  }

  // Attach stock levels (inventory docs keyed by variantId).
  const inventorySnapshot = await firestore
    .collection(`organizations/${organizationId}/inventory`)
    .limit(300)
    .get()
  const stock = new Map<string, number>()
  for (const doc of inventorySnapshot.docs) {
    const data = doc.data() as { variantId?: string; availableQuantity?: number }
    if (data.variantId) stock.set(data.variantId, data.availableQuantity ?? 0)
  }
  for (const product of products) {
    for (const variant of product.variants) {
      variant.availableQuantity = stock.get(variant.variantId) ?? 0
    }
  }
  return products
}
