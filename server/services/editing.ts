/**
 * Campaign/product editing services (Phase 09).
 * Edits never mutate historical order snapshots — orders store their own copies.
 */

import { getAdminContext } from '../lib/firebase/admin.js'
import { errors } from '../lib/api/middleware.js'
import { z } from 'zod'

export const updateCampaignSchema = z.object({
  organizationId: z.string().min(1),
  campaignId: z.string().min(1),
  title: z.string().min(1).max(160).optional(),
  description: z.string().max(2000).optional(),
  category: z.string().max(80).optional(),
  startsAt: z.number().int().positive().nullable().optional(),
  endsAt: z.number().int().positive().nullable().optional(),
  collectionInfo: z.string().max(200).nullable().optional(),
  paymentInfo: z.string().max(200).nullable().optional(),
})

export async function updateCampaign(
  actorUid: string,
  input: z.infer<typeof updateCampaignSchema>,
): Promise<void> {
  const { firestore } = getAdminContext()
  const ref = firestore.doc(`organizations/${input.organizationId}/campaigns/${input.campaignId}`)
  const snap = await ref.get()
  if (!snap.exists) throw errors.notFound('Campaign not found.')

  const updates: Record<string, unknown> = { updatedAt: Date.now(), updatedBy: actorUid }
  if (input.title !== undefined) updates.title = input.title.trim()
  if (input.description !== undefined) updates.description = input.description.trim() || null
  if (input.category !== undefined) updates.category = input.category.trim() || null
  if (input.startsAt !== undefined) updates.startsAt = input.startsAt
  if (input.endsAt !== undefined) updates.endsAt = input.endsAt
  if (input.collectionInfo !== undefined) updates.collectionInfo = input.collectionInfo?.trim() || null
  if (input.paymentInfo !== undefined) updates.paymentInfo = input.paymentInfo?.trim() || null

  // Consistency guard: opening must precede closing when both present.
  const next = { ...(snap.data() as { startsAt?: number | null; endsAt?: number | null }), ...updates } as { startsAt?: number | null; endsAt?: number | null }
  if (next.startsAt && next.endsAt && next.startsAt > next.endsAt) {
    throw errors.badRequest('Opening time must be before the order deadline.')
  }
  await ref.update(updates)
}

export const updateProductSchema = z.object({
  organizationId: z.string().min(1),
  productId: z.string().min(1),
  name: z.string().min(1).max(160).optional(),
  description: z.string().max(2000).nullable().optional(),
  customizable: z.boolean().optional(),
  active: z.boolean().optional(),
  variants: z
    .array(
      z.object({
        id: z.string().min(1),
        name: z.string().min(1).max(120),
        priceSen: z.number().int().nonnegative(),
      }),
    )
    .max(20)
    .optional(),
})

export async function updateProduct(
  actorUid: string,
  input: z.infer<typeof updateProductSchema>,
): Promise<void> {
  const { firestore } = getAdminContext()
  const ref = firestore.doc(`organizations/${input.organizationId}/products/${input.productId}`)
  const snap = await ref.get()
  if (!snap.exists) throw errors.notFound('Product not found.')

  const updates: Record<string, unknown> = { updatedAt: Date.now(), updatedBy: actorUid }
  if (input.name !== undefined) updates.name = input.name.trim()
  if (input.description !== undefined) updates.description = input.description?.trim() || null
  if (input.customizable !== undefined) updates.customizable = input.customizable
  if (input.active !== undefined) updates.active = input.active
  if (input.variants !== undefined) {
    // Reject duplicate variant names.
    const names = input.variants.map((variant) => variant.name.toLowerCase())
    if (new Set(names).size !== names.length) {
      throw errors.badRequest('Variant names must be unique.')
    }
    updates.variants = input.variants
  }
  await ref.update(updates)
}

export async function updateOrganization(
  actorUid: string,
  organizationId: string,
  updates: { name?: string; university?: string; description?: string },
): Promise<void> {
  const { firestore } = getAdminContext()
  const ref = firestore.doc(`organizations/${organizationId}`)
  const snap = await ref.get()
  if (!snap.exists) throw errors.notFound('Organization not found.')
  const patch: Record<string, unknown> = { updatedAt: Date.now(), updatedBy: actorUid }
  if (updates.name !== undefined) patch.name = updates.name.trim().slice(0, 120)
  if (updates.university !== undefined) patch.university = updates.university.trim().slice(0, 160) || null
  if (updates.description !== undefined) patch.description = updates.description.trim().slice(0, 2000) || null
  await ref.update(patch)
}
