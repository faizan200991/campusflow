/**
 * Railway backup server — serves the built SPA (dist/) and the same API
 * gateway from ONE Node process. Used only if Vercel is unavailable;
 * Vercel remains the preferred deployment (see docs/VERCEL_DEPLOYMENT.md).
 *
 * Requires: npm run build first (dist/ exists), and the standard server env vars.
 */
import http from 'node:http'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import gateway from './api/gateway.ts'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DIST = path.join(__dirname, 'dist')
const PORT = Number(process.env.PORT || 8080)

const MIME: Record<string, string> = {
  '.html': 'text/html',
  '.js': 'application/javascript',
  '.css': 'text/css',
  '.json': 'application/json',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
}

const server = http.createServer(async (req, res) => {
  const url = req.url ?? '/'

  // API routes → the same gateway used on Vercel.
  if (url.startsWith('/api/')) {
    // Adapt the Node req/res to the minimal surface gateway handlers use.
    const chunks: Buffer[] = []
    for await (const chunk of req) chunks.push(chunk as Buffer)
    let body: unknown
    if (chunks.length > 0) {
      try { body = JSON.parse(Buffer.concat(chunks).toString('utf8')) } catch { body = undefined }
    }
    const query: Record<string, string> = {}
    const qs = url.split('?')[1]
    if (qs) for (const [k, v] of new URLSearchParams(qs).entries()) query[k] = v

    const vercelLike = {
      method: req.method,
      headers: req.headers,
      url,
      body,
      query,
    }
    const resLike = {
      statusCode: 200,
      headersSent: false,
      status(code: number) { this.statusCode = code; res.statusCode = code; return this },
      setHeader(name: string, value: string) { res.setHeader(name, value); return this },
      json(payload: unknown) {
        res.setHeader('Content-Type', 'application/json')
        res.end(JSON.stringify(payload))
      },
    }
    try {
      await gateway(vercelLike as never, resLike as never)
    } catch (error) {
      if (!res.headersSent) {
        res.statusCode = 500
        res.setHeader('Content-Type', 'application/json')
        res.end(JSON.stringify({ ok: false, error: { code: 'internal', message: 'Unexpected server error.' } }))
      }
    }
    return
  }

  // SPA static files with fallback routing.
  let filePath = path.join(DIST, url.split('?')[0] ?? 'index.html')
  if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
    filePath = path.join(DIST, 'index.html') // SPA fallback
  }
  const ext = path.extname(filePath)
  res.setHeader('Content-Type', MIME[ext] ?? 'application/octet-stream')
  fs.createReadStream(filePath).pipe(res)
})

server.listen(PORT, () => {
  console.log(`[railway] CampusFlow serving on :${PORT}`)
})
