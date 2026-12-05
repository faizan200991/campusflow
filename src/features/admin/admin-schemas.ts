/** ERP list/query response schemas (client-side validation of admin reads). */

import { z } from 'zod'

export const adminOrderSchema = z.object({
  id: z.string(),
  reference: z.string(),
  campaignId: z.string(),
  campaignTitle: z.string(),
  customerName: z.string(),
  itemCount: z.number().int(),
  totalSen: z.number().int(),
  paymentStatus: z.enum(['unpaid', 'paid', 'refunded']),
  fulfillmentStatus: z.enum(['pending', 'confirmed', 'preparing', 'ready', 'collected', 'cancelled']),
  createdAt: z.number(),
  items: z.array(
    z.object({
      productName: z.string(),
      variantName: z.string(),
      quantity: z.number().int(),
      unitPriceSen: z.number().int(),
      lineTotalSen: z.number().int(),
      customization: z.string().optional(),
    }),
  ),
})
export type AdminOrder = z.infer<typeof adminOrderSchema>

export const adminOrdersResponseSchema = z.object({
  orders: z.array(adminOrderSchema),
  total: z.number().int(),
})

export const overviewStatsSchema = z.object({
  activeCampaigns: z.number().int(),
  totalOrders: z.number().int(),
  grossOrderValueSen: z.number().int(),
  verifiedPaymentValueSen: z.number().int(),
  outstandingPaymentValueSen: z.number().int(),
  awaitingPreparation: z.number().int(),
  readyForCollection: z.number().int(),
  lowStockVariants: z.number().int(),
  statusBreakdown: z.record(z.string(), z.number()),
  orderVolumeByDay: z.array(z.object({ day: z.string(), count: z.number(), valueSen: z.number() })),
  bestSellers: z.array(
    z.object({ productName: z.string(), variantName: z.string(), quantity: z.number() }),
  ),
  recentOrders: z.array(adminOrderSchema),
})
export type OverviewStats = z.infer<typeof overviewStatsSchema>

export const adminInventorySchema = z.object({
  variantId: z.string(),
  productId: z.string(),
  productName: z.string(),
  variantName: z.string(),
  campaignId: z.string().nullable(),
  availableQuantity: z.number().int(),
  updatedAt: z.number(),
})
export type AdminInventory = z.infer<typeof adminInventorySchema>

export const adminCampaignShape = z.object({
  id: z.string(),
  title: z.string(),
  slug: z.string(),
  description: z.string().nullable(),
  status: z.enum(['draft', 'published', 'closed', 'archived']),
  category: z.string().nullable(),
  startsAt: z.number().nullable(),
  endsAt: z.number().nullable(),
  collectionInfo: z.string().nullable(),
  createdAt: z.number(),
})
export type AdminCampaign = z.infer<typeof adminCampaignShape>

export const adminProductSchema = z.object({
  id: z.string(),
  campaignId: z.string(),
  name: z.string(),
  description: z.string().nullable(),
  customizable: z.boolean(),
  variants: z.array(
    z.object({ id: z.string(), name: z.string(), priceSen: z.number().int() }),
  ),
})
export type AdminProduct = z.infer<typeof adminProductSchema>
