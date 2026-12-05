/**
 * Local API development server.
 *
 * Vite alone cannot execute Vercel serverless handlers, so this lightweight
 * Node HTTP server mounts the same handler modules (/api/*) locally with a
 * tiny VercelRequest/VercelResponse adapter. Used only for development and
 * integration tests — production runs the real functions on Vercel.
 *
 * Usage: npm run api:dev   (port 3001; Vite proxies /api → this server)
 */

import http from 'node:http'
import path from 'node:path'
import { pathToFileURL } from 'node:url'

const PORT = Number(process.env.PORT || 3001)

type Handler = (req: unknown, res: unknown) => Promise<void>

interface RouteEntry {
  pattern: RegExp
  modulePath: string
}

const routes: RouteEntry[] = [
  { pattern: /^\/api\/health$/, modulePath: '../api/health.ts' },
  { pattern: /^\/api\/auth\/context$/, modulePath: '../api/auth/context.ts' },
  { pattern: /^\/api\/catalog\/?$/, modulePath: '../api/catalog/index.ts' },
  { pattern: /^\/api\/admin\/?$/, modulePath: '../api/admin/index.ts' },
  { pattern: /^\/api\/admin\/catalog\/?$/, modulePath: '../api/admin/catalog.ts' },
  { pattern: /^\/api\/admin\/fulfillment\/?$/, modulePath: '../api/admin/fulfillment.ts' },
  { pattern: /^\/api\/admin\/collection\/?$/, modulePath: '../api/admin/collection.ts' },
  { pattern: /^\/api\/demo\/?$/, modulePath: '../api/demo/index.ts' },
  { pattern: /^\/api\/intelligence\/?$/, modulePath: '../api/intelligence/index.ts' },
  { pattern: /^\/api\/intelligence\/import\/?$/, modulePath: '../api/intelligence/import.ts' },
  { pattern: /^\/api\/admin\/inventory-adjust$/, modulePath: '../api/admin/inventory-adjust.ts' },
  { pattern: /^\/api\/orders\/track\/[A-Za-z0-9_-]+$/, modulePath: '../api/orders/track.ts' },
  { pattern: /^\/api\/campaigns\/?$/, modulePath: '../api/campaigns/index.ts' },
  { pattern: /^\/api\/products\/?$/, modulePath: '../api/products/index.ts' },
  { pattern: /^\/api\/orders\/?$/, modulePath: '../api/orders/index.ts' },
]

function toVercelLike(
  nodeReq: http.IncomingMessage,
  body: unknown,
): Record<string, unknown> {
  return {
    method: nodeReq.method,
    headers: nodeReq.headers,
    url: nodeReq.url,
    body,
    query: {},
  }
}

function toVercelResponse(
  nodeRes: http.ServerResponse,
): Record<string, unknown> {
  const headers: Record<string, string> = {}
  return {
    status(code: number) {
      nodeRes.statusCode = code
      return this
    },
    setHeader(name: string, value: string) {
      headers[name] = value
      nodeRes.setHeader(name, value)
      return this
    },
    json(payload: unknown) {
      nodeRes.setHeader('Content-Type', 'application/json')
      nodeRes.end(JSON.stringify(payload))
    },
  }
}

const server = http.createServer(async (nodeReq, nodeRes) => {
  const url = nodeReq.url ?? '/'
  const route = routes.find((candidate) => candidate.pattern.test(url.split('?')[0] ?? ''))

  if (!route) {
    // Health check + unknown route handling (never intercepted by SPA).
    if (url.startsWith('/api/')) {
      nodeRes.statusCode = 404
      nodeRes.setHeader('Content-Type', 'application/json')
      nodeRes.end(JSON.stringify({ ok: false, error: { code: 'not_found', message: 'Unknown API route.' } }))
      return
    }
    nodeRes.statusCode = 404
    nodeRes.end('Not found')
    return
  }

  const chunks: Buffer[] = []
  for await (const chunk of nodeReq) chunks.push(chunk as Buffer)
  let body: unknown = undefined
  if (chunks.length > 0) {
    try {
      body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    } catch {
      body = undefined
    }
  }

  try {
    const moduleUrl = pathToFileURL(path.resolve(import.meta.dirname ?? '.', route.modulePath)).href
    const mod = (await import(moduleUrl)) as { default: Handler }
    await mod.default(toVercelLike(nodeReq, body), toVercelResponse(nodeRes))
  } catch (error) {
    console.error('[api:dev] handler error:', error)
    if (!nodeRes.writableEnded) {
      nodeRes.statusCode = 500
      nodeRes.setHeader('Content-Type', 'application/json')
      nodeRes.end(
        JSON.stringify({
          ok: false,
          error: { code: 'internal', message: 'Unexpected server error.' },
        }),
      )
    }
  }
})

server.listen(PORT, () => {
  console.log(`[api:dev] CampusFlow local API listening on http://localhost:${PORT}`)
})
