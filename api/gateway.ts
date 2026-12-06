/**
 * Consolidated API gateway (Vercel Hobby function-count compatible).
 *
 * Vercel Hobby limits directly deployed functions to 12; CampusFlow had 15
 * separate functions. This single catch-all routes every /api/* path to the
 * original handlers, preserving endpoint contracts, auth middleware and
 * security behavior — while the count of deployed functions drops to 1 for
 * the API (plus the static SPA).
 *
 * Routing table (paths relative to /api):
 *   GET  /health
 *   GET  /auth/context
 *   GET  /catalog
 *   GET|POST /admin            (orders list + stats)
 *   GET  /admin/catalog
 *   GET|POST /admin/fulfillment
 *   GET|POST /admin/collection
 *   POST /admin/inventory-adjust
 *   POST /campaigns
 *   POST /products
 *   POST /orders
 *   GET  /orders/track/:token
 *   POST|GET|DELETE /demo
 *   POST /intelligence
 *   POST /intelligence/import
 */

import type { VercelRequest, VercelResponse } from '@vercel/node'

type Handler = (req: VercelRequest, res: VercelResponse) => Promise<void>

// Static imports keep the bundle analyzable; handlers are the original modules.
import healthHandler from '../server/handlers/health.js'
import authContextHandler from '../server/handlers/auth-context.js'
import catalogHandler from '../server/handlers/catalog.js'
import adminHandler from '../server/handlers/admin.js'
import adminCatalogHandler from '../server/handlers/admin-catalog.js'
import adminFulfillmentHandler from '../server/handlers/admin-fulfillment.js'
import adminCollectionHandler from '../server/handlers/admin-collection.js'
import adminInventoryAdjustHandler from '../server/handlers/admin-inventory-adjust.js'
import adminEditHandler from '../server/handlers/admin-edit.js'
import campaignsHandler from '../server/handlers/campaigns.js'
import productsHandler from '../server/handlers/products.js'
import ordersHandler from '../server/handlers/orders.js'
import ordersTrackHandler from '../server/handlers/orders-track.js'
import demoHandler from '../server/handlers/demo.js'
import intelligenceHandler from '../server/handlers/intelligence.js'
import intelligenceImportHandler from '../server/handlers/intelligence-import.js'

interface Route {
  pattern: RegExp
  methods: Array<'GET' | 'POST' | 'DELETE'>
  handler: Handler
}

const routes: Route[] = [
  { pattern: /^\/health$/, methods: ['GET'], handler: healthHandler },
  { pattern: /^\/auth\/context$/, methods: ['GET'], handler: authContextHandler },
  { pattern: /^\/catalog$/, methods: ['GET'], handler: catalogHandler },
  { pattern: /^\/admin$/, methods: ['GET'], handler: adminHandler },
  { pattern: /^\/admin\/stats$/, methods: ['GET'], handler: adminHandler },
  { pattern: /^\/admin\/catalog$/, methods: ['GET'], handler: adminCatalogHandler },
  { pattern: /^\/admin\/fulfillment$/, methods: ['GET', 'POST'], handler: adminFulfillmentHandler },
  { pattern: /^\/admin\/collection$/, methods: ['GET', 'POST'], handler: adminCollectionHandler },
  { pattern: /^\/admin\/inventory-adjust$/, methods: ['POST'], handler: adminInventoryAdjustHandler },
  { pattern: /^\/admin\/edit$/, methods: ['POST'], handler: adminEditHandler },
  { pattern: /^\/campaigns$/, methods: ['POST'], handler: campaignsHandler },
  { pattern: /^\/products$/, methods: ['POST'], handler: productsHandler },
  { pattern: /^\/orders$/, methods: ['POST'], handler: ordersHandler },
  { pattern: /^\/orders\/track\/[A-Za-z0-9_-]+$/, methods: ['GET', 'POST'], handler: ordersTrackHandler },
  { pattern: /^\/demo$/, methods: ['POST', 'GET', 'DELETE'], handler: demoHandler },
  { pattern: /^\/intelligence$/, methods: ['POST'], handler: intelligenceHandler },
  { pattern: /^\/intelligence\/import$/, methods: ['POST'], handler: intelligenceImportHandler },
]

export default async function gateway(req: VercelRequest, res: VercelResponse): Promise<void> {
  // Strip the /api prefix and query string for matching.
  const path = (req.url ?? '/').replace(/^\/api/, '').split('?')[0] ?? '/'
  const method = (req.method ?? '').toUpperCase() as 'GET' | 'POST' | 'DELETE'

  const route = routes.find((candidate) => candidate.pattern.test(path))
  if (!route) {
    res.status(404).json({ ok: false, error: { code: 'not_found', message: 'Unknown API route.' } })
    return
  }
  if (!route.methods.includes(method)) {
    res.status(405).json({ ok: false, error: { code: 'method_not_allowed', message: `Method ${method} is not allowed.` } })
    return
  }
  await route.handler(req, res)
}
