import { z } from 'zod'

// ── Shared primitives ───────────────────────────────────────────────────────

/** Amounts must be non-negative integers in sen. */
export const amountSenSchema = z
  .number()
  .int('Amounts must be whole numbers of sen')
  .nonnegative('Amounts cannot be negative')

export const slugSchema = z
  .string()
  .min(1)
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, 'Use lowercase letters, numbers and hyphens')

export const isoDateString = z.string().datetime({ offset: true })

// ── Organizations & users ───────────────────────────────────────────────────

export const userRoleSchema = z.enum(['owner', 'admin', 'treasurer', 'volunteer'])

export const organizationSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(120),
  slug: slugSchema,
  university: z.string().max(160).optional(),
  createdAt: z.number().int().positive(),
})

// ── Campaigns & products ────────────────────────────────────────────────────

export const campaignStatusSchema = z.enum(['draft', 'published', 'closed', 'archived'])

export const campaignSchema = z.object({
  id: z.string().min(1),
  organizationId: z.string().min(1),
  slug: slugSchema,
  title: z.string().min(1).max(160),
  description: z.string().max(2000).optional(),
  status: campaignStatusSchema,
  startsAt: z.number().int().positive().optional(),
  endsAt: z.number().int().positive().optional(),
  createdAt: z.number().int().positive(),
})

export const productVariantSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(120),
  priceSen: amountSenSchema,
})

export const productSchema = z.object({
  id: z.string().min(1),
  organizationId: z.string().min(1),
  campaignId: z.string().min(1),
  name: z.string().min(1).max(160),
  description: z.string().max(2000).optional(),
  variants: z.array(productVariantSchema).min(1, 'A product needs at least one variant'),
  customizable: z.boolean().optional(),
  createdAt: z.number().int().positive(),
})

// ── Orders & checkout ───────────────────────────────────────────────────────

export const checkoutItemSchema = z.object({
  productId: z.string().min(1),
  variantId: z.string().min(1),
  quantity: z.number().int().positive().max(99),
  customization: z.string().max(300).optional(),
})

export const checkoutSchema = z.object({
  campaignId: z.string().min(1),
  customerName: z.string().min(1).max(120),
  customerContact: z.string().min(5).max(60),
  items: z.array(checkoutItemSchema).min(1, 'Add at least one item').max(50),
})

export const paymentStatusSchema = z.enum([
  'unpaid',
  'pending_verification',
  'paid',
  'refunded',
  'failed',
])

export const fulfillmentStatusSchema = z.enum([
  'awaiting_preparation',
  'preparing',
  'ready_for_collection',
  'collected',
  'cancelled',
])

export const orderSchema = z.object({
  id: z.string().min(1),
  reference: z.string().min(1).max(40),
  organizationId: z.string().min(1),
  campaignId: z.string().min(1),
  trackingToken: z.string().min(20),
  customerName: z.string().min(1).max(120),
  customerContact: z.string().min(5).max(60),
  items: z
    .array(
      z.object({
        productId: z.string().min(1),
        variantId: z.string().min(1),
        productName: z.string().min(1),
        variantName: z.string().min(1),
        quantity: z.number().int().positive(),
        lineTotalSen: amountSenSchema,
        customization: z.string().max(300).optional(),
      }),
    )
    .min(1),
  totalSen: amountSenSchema,
  paymentStatus: paymentStatusSchema,
  fulfillmentStatus: fulfillmentStatusSchema,
  collectedAt: z.number().int().positive().optional(),
  createdAt: z.number().int().positive(),
})

// ── Order Intelligence review payload ───────────────────────────────────────

export const extractedOrderLineSchema = z.object({
  customerAlias: z.string().min(1).max(80),
  rawMessage: z.string().max(2000),
  matchedProductId: z.string().optional(),
  matchedVariantId: z.string().optional(),
  productName: z.string().max(160).optional(),
  quantity: z.number().int().positive().optional(),
  customization: z.string().max(300).optional(),
  confidence: z.enum(['high', 'medium', 'low']),
  flags: z.array(
    z.enum(['possible_duplicate', 'ambiguous', 'repeated_numbering', 'amendment']),
  ),
})

export type CheckoutInput = z.infer<typeof checkoutSchema>
export type CheckoutItem = z.infer<typeof checkoutItemSchema>
export type ExtractedOrderLineInput = z.infer<typeof extractedOrderLineSchema>
