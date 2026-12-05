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
