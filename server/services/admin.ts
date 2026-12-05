/**
 * Administrative read services — orders listing, dashboard stats, inventory.
 * All functions require the caller's membership to be checked by the API layer.
 */

import { getAdminContext } from '../lib/firebase/admin.js'
import { errors } from '../lib/api/middleware.js'
import { assertDemoSessionActive } from './demo.js'
import type { FulfillmentStatus, PaymentStatus } from '../../shared/domain/status.js'

export interface AdminOrder {
  id: string
  reference: string
  campaignId: string
  campaignTitle: string
  customerName: string
  itemCount: number
  totalSen: number
  paymentStatus: PaymentStatus
  fulfillmentStatus: FulfillmentStatus
  createdAt: number
  items: Array<{
    productId?: string
    variantId?: string
    productName: string
    variantName: string
    quantity: number
    unitPriceSen: number
    lineTotalSen: number
    customization?: string
  }>
}

export async function listOrders(
  organizationId: string,
  filters: { campaignId?: string; paymentStatus?: string; fulfillmentStatus?: string; search?: string; limit?: number; offset?: number },
): Promise<{ orders: AdminOrder[]; total: number }> {
  await assertDemoSessionActive(organizationId)
  const { firestore } = getAdminContext()
  const limit = Math.min(Math.max(filters.limit ?? 30, 1), 100)
  const offset = Math.max(filters.offset ?? 0, 0)

  let query = firestore
    .collection(`organizations/${organizationId}/orders`)
    .orderBy('createdAt', 'desc')
    .limit(limit + offset)
  if (filters.paymentStatus) query = query.where('paymentStatus', '==', filters.paymentStatus) as typeof query
  if (filters.fulfillmentStatus) query = query.where('fulfillmentStatus', '==', filters.fulfillmentStatus) as typeof query

  const snapshot = await query.get()
  const campaignTitles = new Map<string, string>()
  const allOrders: AdminOrder[] = []

  for (const doc of snapshot.docs) {
    const data = doc.data() as {
      reference?: string
      campaignId?: string
      customerName?: string
      items?: AdminOrder['items']
      totalSen?: number
      paymentStatus?: PaymentStatus
      fulfillmentStatus?: FulfillmentStatus
      createdAt?: number
    }
    if (filters.campaignId && data.campaignId !== filters.campaignId) continue
    const search = filters.search?.trim().toLowerCase()
    if (search && !`${data.reference ?? ''} ${data.customerName ?? ''}`.toLowerCase().includes(search)) continue
    allOrders.push({
      id: doc.id,
      reference: data.reference ?? doc.id,
      campaignId: data.campaignId ?? '',
      campaignTitle: '',
      customerName: data.customerName ?? 'Customer',
      itemCount: (data.items ?? []).reduce((sum, item) => sum + item.quantity, 0),
      totalSen: data.totalSen ?? 0,
      paymentStatus: data.paymentStatus ?? 'unpaid',
      fulfillmentStatus: data.fulfillmentStatus ?? 'pending',
      createdAt: data.createdAt ?? 0,
      items: data.items ?? [],
    })
  }

  // Campaign titles (bounded lookups).
  const campaignIds = Array.from(new Set(allOrders.map((order) => order.campaignId))).slice(0, 20)
  for (const campaignId of campaignIds) {
    const snap = await firestore.doc(`organizations/${organizationId}/campaigns/${campaignId}`).get()
    campaignTitles.set(campaignId, (snap.data() as { title?: string } | undefined)?.title ?? 'Campaign')
  }
  for (const order of allOrders) order.campaignTitle = campaignTitles.get(order.campaignId) ?? 'Campaign'

  const totalSnapshot = await firestore.collection(`organizations/${organizationId}/orders`).count().get()
  return {
    orders: allOrders.slice(offset, offset + limit),
    total: totalSnapshot.data().count,
  }
}

export interface OverviewStats {
  activeCampaigns: number
  totalOrders: number
  grossOrderValueSen: number
  verifiedPaymentValueSen: number
  outstandingPaymentValueSen: number
  awaitingPreparation: number
  readyForCollection: number
  lowStockVariants: number
  statusBreakdown: Record<string, number>
  orderVolumeByDay: Array<{ day: string; count: number; valueSen: number }>
  bestSellers: Array<{ productName: string; variantName: string; quantity: number }>
  recentOrders: AdminOrder[]
}

/** Dashboard KPIs. Cancelled orders are EXCLUDED from gross/outstanding value. */
export async function getOverviewStats(organizationId: string, campaignId?: string, days?: number): Promise<OverviewStats> {
  const cutoff = days ? Date.now() - days * 86_400_000 : 0
  const { firestore } = getAdminContext()
  const now = Date.now()

  // Campaigns
  const campaignsSnapshot = await firestore.collection(`organizations/${organizationId}/campaigns`).get()
  let activeCampaigns = 0
  for (const doc of campaignsSnapshot.docs) {
    const c = doc.data() as { status?: string; startsAt?: number | null; endsAt?: number | null }
    if (c.status === 'published' && (!c.startsAt || now >= c.startsAt) && (!c.endsAt || now <= c.endsAt)) {
      activeCampaigns += 1
    }
  }

  // Orders (single bounded read; orgs are small during the hackathon phase).
  const ordersSnapshot = await firestore
    .collection(`organizations/${organizationId}/orders`)
    .orderBy('createdAt', 'desc')
    .limit(500)
    .get()

  const stats: OverviewStats = {
    activeCampaigns,
    totalOrders: 0,
    grossOrderValueSen: 0,
    verifiedPaymentValueSen: 0,
    outstandingPaymentValueSen: 0,
    awaitingPreparation: 0,
    readyForCollection: 0,
    lowStockVariants: 0,
    statusBreakdown: {},
    orderVolumeByDay: [],
    bestSellers: [],
    recentOrders: [],
  }

  const dayMap = new Map<string, { count: number; valueSen: number }>()
  const productMap = new Map<string, { productName: string; variantName: string; quantity: number }>()

  for (const doc of ordersSnapshot.docs) {
    const data = doc.data() as {
      campaignId?: string
      totalSen?: number
      paymentStatus?: PaymentStatus
      fulfillmentStatus?: FulfillmentStatus
      createdAt?: number
      items?: AdminOrder['items']
      reference?: string
      customerName?: string
    }
    if (campaignId && data.campaignId !== campaignId) continue
    if (cutoff && (data.createdAt ?? 0) < cutoff) continue
    stats.totalOrders += 1
    const cancelled = data.fulfillmentStatus === 'cancelled'
    if (!cancelled) {
      stats.grossOrderValueSen += data.totalSen ?? 0
      if (data.paymentStatus === 'paid') stats.verifiedPaymentValueSen += data.totalSen ?? 0
      else if (data.paymentStatus === 'unpaid') stats.outstandingPaymentValueSen += data.totalSen ?? 0
    }
    stats.statusBreakdown[data.fulfillmentStatus ?? 'pending'] =
      (stats.statusBreakdown[data.fulfillmentStatus ?? 'pending'] ?? 0) + 1
    if (data.fulfillmentStatus === 'pending' || data.fulfillmentStatus === 'confirmed') stats.awaitingPreparation += 1
    if (data.fulfillmentStatus === 'ready') stats.readyForCollection += 1

    const day = new Date(data.createdAt ?? 0).toISOString().slice(0, 10)
    const dayEntry = dayMap.get(day) ?? { count: 0, valueSen: 0 }
    dayEntry.count += 1
    if (!cancelled) dayEntry.valueSen += data.totalSen ?? 0
    dayMap.set(day, dayEntry)

    for (const item of data.items ?? []) {
      const key = `${item.productId ?? item.productName}:${item.variantId ?? item.variantName}`
      const entry = productMap.get(key) ?? { productName: item.productName, variantName: item.variantName, quantity: 0 }
      entry.quantity += item.quantity
      productMap.set(key, entry)
    }
  }

  stats.orderVolumeByDay = Array.from(dayMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .slice(-14)
    .map(([day, value]) => ({ day, ...value }))
  stats.bestSellers = Array.from(productMap.values()).sort((a, b) => b.quantity - a.quantity).slice(0, 5)

  // Low stock: any variant with 1–10 units available.
  const inventorySnapshot = await firestore.collection(`organizations/${organizationId}/inventory`).limit(300).get()
  for (const doc of inventorySnapshot.docs) {
    const data = doc.data() as { availableQuantity?: number }
    const quantity = data.availableQuantity ?? 0
    if (quantity > 0 && quantity <= 10) stats.lowStockVariants += 1
  }

  const recent = await listOrders(organizationId, { limit: 8, ...(campaignId ? { campaignId } : {}) })
  stats.recentOrders = recent.orders
  return stats
}

/** Stock adjustment with audit trail — positive or negative delta. */
export async function adjustInventory(
  organizationId: string,
  variantId: string,
  delta: number,
  reason: string,
  actorUid: string,
): Promise<number> {
  const { firestore } = getAdminContext()
  if (!Number.isInteger(delta) || delta === 0) throw errors.badRequest('Adjustment must be a non-zero integer.')
  if (!reason.trim()) throw errors.badRequest('An adjustment reason is required.')

  const inventoryRef = firestore.doc(`organizations/${organizationId}/inventory/${variantId}`)
  return firestore.runTransaction(async (tx) => {
    const snapshot = await tx.get(inventoryRef)
    if (!snapshot.exists) throw errors.notFound('Inventory record not found.')
    const data = snapshot.data() as { availableQuantity?: number; productId?: string }
    const current = data.availableQuantity ?? 0
    const next = current + delta
    if (next < 0) throw errors.badRequest('Adjustment would make availability negative.')
    tx.update(inventoryRef, { availableQuantity: next, updatedAt: Date.now() })
    tx.set(firestore.collection(`organizations/${organizationId}/inventoryAdjustments`).doc(), {
      variantId,
      productId: data.productId ?? null,
      delta,
      reason: reason.trim(),
      previousQuantity: current,
      newQuantity: next,
      adjustedBy: actorUid,
      createdAt: Date.now(),
    })
    return next
  })
}
