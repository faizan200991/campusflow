/**
 * Fulfillment preparation service — aggregates live orders into packing
 * summaries. Cancelled orders are excluded from all active totals.
 */

import { getAdminContext } from '../lib/firebase/admin.js'
import type { AdminOrder } from './admin.js'

export interface PreparationLine {
  productName: string
  variantName: string
  customization: string | null
  totalQuantity: number
  orderCount: number
}

export interface PreparationSummary {
  campaignId: string
  campaignTitle: string
  counts: { pending: number; confirmed: number; preparing: number; ready: number; collected: number; cancelled: number }
  activeOrders: AdminOrder[]
  lines: PreparationLine[]
  paidActive: number
  unpaidActive: number
}

export async function getPreparationSummary(
  organizationId: string,
  campaignId?: string,
): Promise<PreparationSummary> {
  const { firestore } = getAdminContext()
  const snapshot = await firestore
    .collection(`organizations/${organizationId}/orders`)
    .orderBy('createdAt', 'desc')
    .limit(500)
    .get()

  const counts = { pending: 0, confirmed: 0, preparing: 0, ready: 0, collected: 0, cancelled: 0 }
  const activeOrders: AdminOrder[] = []
  const lineMap = new Map<string, PreparationLine>()
  const campaignTitles = new Map<string, string>()
  let paidActive = 0
  let unpaidActive = 0

  for (const doc of snapshot.docs) {
    const data = doc.data() as {
      reference?: string
      campaignId?: string
      customerName?: string
      items?: AdminOrder['items']
      totalSen?: number
      paymentStatus?: string
      fulfillmentStatus?: string
      createdAt?: number
    }
    if (campaignId && data.campaignId !== campaignId) continue
    const status = (data.fulfillmentStatus ?? 'pending') as keyof typeof counts
    counts[status] = (counts[status] ?? 0) + 1

    if (status === 'cancelled' || status === 'collected') continue
    // Active for preparation: pending/confirmed/preparing/ready
    const isAdminOrder = data.items !== undefined
    if (!isAdminOrder) continue
    const order: AdminOrder = {
      id: doc.id,
      reference: data.reference ?? doc.id,
      campaignId: data.campaignId ?? '',
      campaignTitle: campaignTitles.get(data.campaignId ?? '') ?? '',
      customerName: data.customerName ?? 'Customer',
      itemCount: (data.items ?? []).reduce((sum, item) => sum + item.quantity, 0),
      totalSen: data.totalSen ?? 0,
      paymentStatus: (data.paymentStatus ?? 'unpaid') as AdminOrder['paymentStatus'],
      fulfillmentStatus: status as AdminOrder['fulfillmentStatus'],
      createdAt: data.createdAt ?? 0,
      items: data.items ?? [],
    }
    activeOrders.push(order)
    if (order.paymentStatus === 'paid') paidActive += 1
    else unpaidActive += 1

    for (const item of order.items) {
      const key = `${item.productName}||${item.variantName}||${item.customization ?? ''}`
      const line = lineMap.get(key) ?? {
        productName: item.productName,
        variantName: item.variantName,
        customization: item.customization ?? null,
        totalQuantity: 0,
        orderCount: 0,
      }
      line.totalQuantity += item.quantity
      line.orderCount += 1
      lineMap.set(key, line)
    }
  }

  // Campaign title for the filter target.
  if (campaignId) {
    const snap = await firestore.doc(`organizations/${organizationId}/campaigns/${campaignId}`).get()
    campaignTitles.set(campaignId, (snap.data() as { title?: string } | undefined)?.title ?? 'Campaign')
  }

  return {
    campaignId: campaignId ?? '',
    campaignTitle: campaignId ? (campaignTitles.get(campaignId) ?? 'Campaign') : 'All campaigns',
    counts,
    activeOrders: activeOrders.sort((a, b) => a.fulfillmentStatus.localeCompare(b.fulfillmentStatus) || a.createdAt - b.createdAt),
    lines: Array.from(lineMap.values()).sort(
      (a, b) => b.totalQuantity - a.totalQuantity || a.productName.localeCompare(b.productName),
    ),
    paidActive,
    unpaidActive,
  }
}
