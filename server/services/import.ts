import { getAdminContext } from '../lib/firebase/admin.js'
/**
 * Intelligence import — creates orders from approved extraction rows via the
 * SAME transactional path as checkout (inventory, references, credentials).
 *
 * Ownership model: imported orders are owned by the organization (not an
 * anonymous customer). `customerUid` records the importing administrator and
 * `customerContact` carries the import-session provenance. The collection
 * credential is returned to the importing administrator's UI, not to a
 * customer session.
 */

import { createOrder } from './orders.js'
import { resolveLineForImport } from './intelligence.js'

export interface ImportRow {
  /** Row-level idempotency key (stable per import session). */
  rowKey: string
  customerAlias: string
  productName: string
  variantName?: string
  quantity: number
  customization?: string
}

export interface ImportResult {
  results: Array<{
    rowKey: string
    ok: boolean
    orderId?: string
    reference?: string
    trackingToken?: string
    collectionCredential?: string
    error?: string
  }>
  imported: number
  failed: number
}

/** Detects a previously imported row (same session+rowKey) → idempotent metadata. */
async function findExistingImport(
  organizationId: string,
  importSessionId: string,
  rowKey: string,
): Promise<{ orderId: string; reference: string } | null> {
  const { firestore } = getAdminContext()
  const snapshot = await firestore
    .collection(`organizations/${organizationId}/orders`)
    .where('importSessionId', '==', importSessionId)
    .limit(100)
    .get()
  for (const doc of snapshot.docs) {
    const data = doc.data() as { idempotencyKey?: string; reference?: string }
    if (data.idempotencyKey?.endsWith(`-${rowKey}`)) {
      return { orderId: doc.id, reference: data.reference ?? doc.id }
    }
  }
  return null
}

export async function importApprovedRows(
  organizationId: string,
  campaignId: string,
  importSessionId: string,
  administratorUid: string,
  rows: ImportRow[],
): Promise<ImportResult> {
  const results: ImportResult['results'] = []
  let imported = 0
  let failed = 0

  for (const row of rows) {
    try {
      // Duplicate-import detection: same session+row already imported.
      const existing = await findExistingImport(organizationId, importSessionId, row.rowKey)
      if (existing) {
        results.push({
          rowKey: row.rowKey,
          ok: true,
          orderId: existing.orderId,
          reference: existing.reference,
          collectionCredential: '',
        })
        imported += 1
        continue
      }
      const resolved = await resolveLineForImport(organizationId, campaignId, row.productName, row.variantName)
      if (!resolved) {
        results.push({ rowKey: row.rowKey, ok: false, error: `No product/variant matched "${row.productName}${row.variantName ? ` (${row.variantName})` : ''}".` })
        failed += 1
        continue
      }
      const result = await createOrder({
        organizationId,
        campaignId,
        customerUid: `admin:${administratorUid}`,
        customerName: row.customerAlias,
        importSessionId,
        importedByAdminUid: administratorUid,
        items: [
          {
            productId: resolved.productId,
            variantId: resolved.variantId,
            quantity: row.quantity,
            customization: row.customization,
          },
        ],
        idempotencyKey: `import-${importSessionId}-${row.rowKey}`.slice(0, 64),
      })
      results.push({
        rowKey: row.rowKey,
        ok: true,
        orderId: result.orderId,
        reference: result.reference,
        trackingToken: result.trackingToken,
        collectionCredential: result.collectionCredential,
      })
      imported += 1
    } catch (error) {
      failed += 1
      results.push({
        rowKey: row.rowKey,
        ok: false,
        error: error instanceof Error ? error.message : 'Import failed.',
      })
    }
  }

  return { results, imported, failed }
}
