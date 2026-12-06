/**
 * Campaign and product services — trusted backend writes.
 * All reads used for pricing/validation re-read from Firestore (authoritative).
 */

import { getAdminContext } from '../lib/firebase/admin.js'
import { errors } from '../lib/api/middleware.js'
import type { CreateProductInput } from './editing-inputs.js'

import { randomBytes } from 'node:crypto'

export interface CreateCampaignParams {
  organizationId: string
  title: string
  description?: string
  slug: string
  startsAt?: number
  endsAt?: number
  category?: string
  collectionInfo?: string
  imageUrl?: string
  actorUid: string
}

export async function createCampaign(params: CreateCampaignParams): Promise<{ campaignId: string }> {
  const { firestore } = getAdminContext()
  const orgRef = firestore.doc(`organizations/${params.organizationId}`)
  const orgSnap = await orgRef.get()
  if (!orgSnap.exists) throw errors.notFound('Organization not found.')

  // Slug uniqueness within the organization.
  const slugQuery = await firestore
    .collection(`organizations/${params.organizationId}/campaigns`)
    .where('slug', '==', params.slug)
    .limit(1)
    .get()
  if (!slugQuery.empty) throw errors.conflict('A campaign with this slug already exists.')

  const ref = firestore.collection(`organizations/${params.organizationId}/campaigns`).doc()
  await ref.set({
    title: params.title,
    description: params.description ?? null,
    slug: params.slug,
    status: 'draft',
    startsAt: params.startsAt ?? null,
    endsAt: params.endsAt ?? null,
    category: params.category ?? null,
    collectionInfo: params.collectionInfo ?? null,
    imageUrl: params.imageUrl ?? null,
    orderCounter: 0,
    createdBy: params.actorUid,
    createdAt: Date.now(),
    updatedAt: Date.now(),
  })
  return { campaignId: ref.id }
}

export async function setCampaignStatus(
  organizationId: string,
  campaignId: string,
  action: 'publish' | 'close',
  actorUid: string,
): Promise<void> {
  const { firestore } = getAdminContext()
  const ref = firestore.doc(`organizations/${organizationId}/campaigns/${campaignId}`)
  const snap = await ref.get()
  if (!snap.exists) throw errors.notFound('Campaign not found.')
  const campaign = snap.data() as { status?: string }
  const allowed: Record<string, string> = {
    publish: 'draft',
    close: 'published',
  }
  const requiredStatus = allowed[action]
  if (campaign.status !== requiredStatus) {
    throw errors.conflict(`Cannot ${action} a campaign in status: ${campaign.status}`)
  }
  const nextStatus = action === 'publish' ? 'published' : 'closed'
  await ref.update({ status: nextStatus, updatedAt: Date.now(), updatedBy: actorUid })
}

export type CreateProductVariantInput = CreateProductInput['variants'][number]

export interface CreateProductParams extends Omit<CreateProductInput, 'variants' | 'actorUid'> {
  variants: CreateProductVariantInput[]
  actorUid: string
}

export async function createProduct(params: CreateProductParams): Promise<{ productId: string }> {
  const { firestore } = getAdminContext()
  const campaignRef = firestore.doc(`organizations/${params.organizationId}/campaigns/${params.campaignId}`)
  const campaignSnap = await campaignRef.get()
  if (!campaignSnap.exists) throw errors.notFound('Campaign not found.')

  const variantIds: string[] = []
  const variants = params.variants.map((variant) => {
    const id = `v_${randomBytes(4).toString('hex')}`
    variantIds.push(id)
    return { id, name: variant.name, priceSen: variant.priceSen }
  })

  const productRef = firestore.collection(`organizations/${params.organizationId}/products`).doc()
  await firestore.runTransaction(async (tx: FirebaseFirestore.Transaction) => {
    tx.set(productRef, {
      campaignId: params.campaignId,
      name: params.name,
      description: params.description ?? null,
      customizable: params.customizable ?? false,
      variants,
      createdBy: params.actorUid,
      createdAt: Date.now(),
      updatedAt: Date.now(),
    })
    // Seed inventory per variant.
    params.variants.forEach((variant, index) => {
      const variantId = variants[index]!.id
      tx.set(firestore.doc(`organizations/${params.organizationId}/inventory/${variantId}`), {
        productId: productRef.id,
        variantId,
        variantName: variant.name,
        availableQuantity: variant.availableQuantity,
        updatedAt: Date.now(),
      })
    })
  })

  return { productId: productRef.id }
}

export async function updateProductAvailability(
  organizationId: string,
  variantId: string,
  availableQuantity: number,
): Promise<void> {
  const { firestore } = getAdminContext()
  if (!Number.isInteger(availableQuantity) || availableQuantity < 0) {
    throw errors.badRequest('Availability must be a non-negative integer.')
  }
  const ref = firestore.doc(`organizations/${organizationId}/inventory/${variantId}`)
  const snap = await ref.get()
  if (!snap.exists) throw errors.notFound('Inventory record not found.')
  await ref.update({ availableQuantity, updatedAt: Date.now() })
}

/** Permission helper re-exported for API handlers. */
export { roleHasPermission } from '../../shared/auth/roles.js'
