/**
 * Zod schemas for trusted API request payloads.
 * The server never trusts prices, roles or status values from the browser.
 */

import { z } from 'zod'

// ── Auth / identity ─────────────────────────────────────────────────────────

export const authContextResponseSchema = z.object({
  uid: z.string().min(1),
  email: z.string().email().nullable(),
  isAnonymous: z.boolean(),
  memberships: z.array(
    z.object({
      organizationId: z.string().min(1),
      organizationName: z.string().min(1),
      organizationSlug: z.string().min(1),
      university: z.string().nullable(),
      role: z.enum(['owner', 'manager', 'staff']),
    }),
  ),
})
export type AuthContext = z.infer<typeof authContextResponseSchema>

export const organizationResponseSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  slug: z.string().min(1),
  university: z.string().nullable(),
  createdAt: z.number(),
})

// ── Public catalog (storefront) ─────────────────────────────────────────────

export const publicVariantSchema = z.object({
  variantId: z.string().min(1),
  name: z.string().min(1),
  priceSen: z.number().int().nonnegative(),
  availableQuantity: z.number().int().nonnegative().nullable(),
})

export const publicProductSchema = z.object({
  productId: z.string().min(1),
  name: z.string().min(1),
  description: z.string().nullable(),
  imageUrl: z.string().nullable(),
  customizable: z.boolean(),
  variants: z.array(publicVariantSchema).min(1),
})
export type PublicProduct = z.infer<typeof publicProductSchema>

export const publicCampaignSchema = z.object({
  organizationId: z.string().min(1),
  organizationName: z.string().min(1),
  organizationSlug: z.string().min(1),
  university: z.string().nullable(),
  campaignId: z.string().min(1),
  slug: z.string().min(1),
  title: z.string().min(1),
  description: z.string().nullable(),
  category: z.string().nullable(),
  startsAt: z.number().nullable(),
  endsAt: z.number().nullable(),
  collectionInfo: z.string().nullable(),
  imageUrl: z.string().nullable(),
  startingPriceSen: z.number().int().nonnegative().nullable(),
})
export type PublicCampaign = z.infer<typeof publicCampaignSchema>

export const catalogDetailResponseSchema = z.object({
  campaign: publicCampaignSchema,
  products: z.array(publicProductSchema).nullable(),
})

export const catalogListResponseSchema = z.object({
  campaigns: z.array(publicCampaignSchema),
})

// ── Intelligence import (admin-approved rows) ──────────────────────────────

export const importRowsRequestSchema = z.object({
  organizationId: z.string().min(1),
  campaignId: z.string().min(1),
  importSessionId: z.string().min(1),
  rows: z
    .array(
      z.object({
        rowKey: z.string().min(1).max(64),
        customerAlias: z.string().min(1).max(80),
        productName: z.string().min(1).max(160),
        variantName: z.string().max(120).optional(),
        quantity: z.number().int().min(1).max(99),
        customization: z.string().max(300).optional(),
      }),
    )
    .min(1)
    .max(50),
})

// ── Order tracking (token-authorized) ───────────────────────────────────────

export const trackedOrderSchema = z.object({
  reference: z.string().min(1),
  organizationName: z.string().min(1),
  campaignTitle: z.string().min(1),
  items: z.array(
    z.object({
      productName: z.string(),
      variantName: z.string(),
      quantity: z.number().int().positive(),
      lineTotalSen: z.number().int().nonnegative(),
      customization: z.string().optional(),
    }),
  ),
  totalSen: z.number().int().nonnegative(),
  paymentStatus: z.enum(['unpaid', 'paid', 'refunded']),
  fulfillmentStatus: z.enum(['pending', 'confirmed', 'preparing', 'ready', 'collected', 'cancelled']),
  createdAt: z.number(),
  collectedAt: z.number().nullable(),
  collectionCredential: z.string().nullable(),
})
export type TrackedOrder = z.infer<typeof trackedOrderSchema>

export const trackResponseSchema = z.object({ order: trackedOrderSchema })
export const regenerateCredentialResponseSchema = z.object({
  collectionCredential: z.string().min(1),
})

// ── Order creation (checkout) ───────────────────────────────────────────────

export const createOrderRequestSchema = z.object({
  organizationId: z.string().min(1),
  campaignId: z.string().min(1),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        variantId: z.string().min(1),
        quantity: z.number().int().positive().max(99),
        customization: z.string().max(300).optional(),
      }),
    )
    .min(1)
    .max(50),
  customerName: z.string().min(1).max(80),
  /** Optional contact for collection coordination; never required to be a phone number. */
  customerContact: z.string().max(60).optional(),
  /** Client-generated idempotency key (UUID); server scopes it to the UID. */
  idempotencyKey: z.string().min(8).max(64),
})
export type CreateOrderRequest = z.infer<typeof createOrderRequestSchema>

export const createOrderResponseSchema = z.object({
  orderId: z.string(),
  reference: z.string(),
  trackingToken: z.string(),
  totalSen: z.number().int().nonnegative(),
  paymentStatus: z.enum(['unpaid', 'paid', 'refunded']),
  fulfillmentStatus: z.enum(['pending', 'confirmed', 'preparing', 'ready', 'collected', 'cancelled']),
})
export type CreateOrderResponse = z.infer<typeof createOrderResponseSchema>

export const cancelOrderRequestSchema = z.object({
  organizationId: z.string().min(1),
  orderId: z.string().min(1),
})

export const verifyPaymentRequestSchema = z.object({
  organizationId: z.string().min(1),
  orderId: z.string().min(1),
  method: z.enum(['cash', 'transfer', 'qr']),
})

export const confirmCollectionRequestSchema = z.object({
  organizationId: z.string().min(1),
  orderId: z.string().min(1),
  /** Value presented on the customer's collection QR; server compares to the stored hash. */
  collectionCredential: z.string().min(10).max(80),
})

export const updateFulfillmentRequestSchema = z.object({
  organizationId: z.string().min(1),
  orderId: z.string().min(1),
  to: z.enum(['pending', 'confirmed', 'preparing', 'ready', 'collected', 'cancelled']),
})

// ── Campaigns / products (trusted API writes) ───────────────────────────────

export const createCampaignRequestSchema = z.object({
  organizationId: z.string().min(1),
  title: z.string().min(1).max(160),
  description: z.string().max(2000).optional(),
  slug: z
    .string()
    .min(1)
    .max(80)
    .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/),
  startsAt: z.number().int().positive().optional(),
  endsAt: z.number().int().positive().optional(),
  /** Campaign cover image URL (licensed remote asset). */
  imageUrl: z.string().url().max(500).optional(),
  /** Public storefront category (e.g. Food, Merchandise) — display only. */
  category: z.string().max(80).optional(),
  /** Collection instructions shown publicly (location/time). */
  collectionInfo: z.string().max(200).optional(),
})

export const campaignActionRequestSchema = z.object({
  organizationId: z.string().min(1),
  campaignId: z.string().min(1),
  action: z.enum(['publish', 'close']),
})

export const createProductRequestSchema = z.object({
  organizationId: z.string().min(1),
  campaignId: z.string().min(1),
  name: z.string().min(1).max(160),
  description: z.string().max(2000).optional(),
  customizable: z.boolean().optional(),
  variants: z
    .array(
      z.object({
        name: z.string().min(1).max(120),
        priceSen: z.number().int().nonnegative(),
        availableQuantity: z.number().int().nonnegative().max(100000),
      }),
    )
    .min(1)
    .max(20),
})
