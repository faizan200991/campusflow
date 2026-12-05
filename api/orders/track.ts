import {
  withApi,
  assertMethod,
  sendSuccess,
  checkRateLimit,
  clientKey,
  readJsonBody,
  errors,
} from '../../server/lib/api/middleware'
import { getOrderByTrackingToken, regenerateCollectionCredential } from '../../server/services/tracking'
import { z } from 'zod'

/**
 * GET /api/orders/track/:trackingToken — customer order tracking.
 * Access requires the secret tracking token (never just the readable reference).
 * Rate limited against token brute-force.
 */
export default withApi(async (req, res, reqId) => {
  // Tracking links are confidential bearer credentials: never cached, never leaked
  // via Referrer, no framing.
  res.setHeader('Cache-Control', 'no-store, max-age=0')
  res.setHeader('Referrer-Policy', 'no-referrer')
  res.setHeader('X-Frame-Options', 'DENY')
  assertMethod(req, ['GET', 'POST'])
  const token = req.url?.match(/track\/([A-Za-z0-9_-]+)/)?.[1] ?? req.query?.token
  const tokenSchema = z.string().min(20).max(80)
  const parsedToken = tokenSchema.safeParse(token)
  if (!parsedToken.success) throw errors.notFound('Order not found.')
  checkRateLimit(clientKey(req, 'track'), 30, 60_000)

  if (req.method === 'POST') {
    // Credential regeneration — requires the valid tracking token in the path.
    const body = await readJsonBody(req, z.object({ intent: z.literal('regenerate-credential') }))
    void body.intent
    const { organizationId, orderId } = await getOrderByTrackingToken(parsedToken.data)
    const credential = await regenerateCollectionCredential(organizationId, orderId, parsedToken.data)
    await sendSuccess(res, { collectionCredential: credential }, reqId)
    return
  }

  const { order } = await getOrderByTrackingToken(parsedToken.data)
  await sendSuccess(res, { order }, reqId)
})
