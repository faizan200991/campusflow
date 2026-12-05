import { z } from 'zod'
import {
  withApi,
  assertMethod,
  requireIdentity,
  requirePermission,
  sendSuccess,
  readJsonBody,
  checkRateLimit,
  clientKey,
} from '../lib/api/middleware.js'
import { getAdminContext } from '../lib/firebase/admin.js'
import { extractOrders } from '../services/intelligence.js'

const MAX_INPUT_CHARS = 20_000

/**
 * POST /api/intelligence — extract structured orders from pasted WhatsApp text.
 * Auth: intelligence:use (owner/manager). Rate limited. Input anonymized before
 * any external call; no raw messages are logged or persisted.
 */
export default withApi(async (req, res, reqId) => {
  assertMethod(req, ['POST'])
  checkRateLimit(clientKey(req, 'intelligence'), 10, 60_000)
  const identity = await requireIdentity(req)
  const body = await readJsonBody(
    req,
    z.object({
      organizationId: z.string().min(1),
      campaignId: z.string().min(1),
      messages: z.string().min(1).max(MAX_INPUT_CHARS),
    }),
  )
  await requirePermission(identity.uid, body.organizationId, 'intelligence:use')

  const { firestore } = getAdminContext()
  // Validate campaign context and build the catalogue from the LIVE products.
  const campaignSnap = await firestore.doc(`organizations/${body.organizationId}/campaigns/${body.campaignId}`).get()
  if (!campaignSnap.exists) {
    throw Object.assign(new Error('Campaign not found.'), { status: 404, code: 'not_found' })
  }
  const productsSnapshot = await firestore
    .collection(`organizations/${body.organizationId}/products`)
    .where('campaignId', '==', body.campaignId)
    .limit(100)
    .get()
  const catalogue = productsSnapshot.docs.map((doc) => {
    const data = doc.data() as { name?: string; variants?: Array<{ name: string }>; customizable?: boolean }
    return {
      productId: doc.id,
      name: data.name ?? '',
      variantNames: (data.variants ?? []).map((variant) => variant.name),
      customizable: data.customizable ?? false,
    }
  })

  // Demo-session context: the campaign's organization belongs to a demo org.
  const orgSnap = await firestore.doc(`organizations/${body.organizationId}`).get()
  const orgData = orgSnap.data() as { isDemo?: boolean; demoSessionId?: string } | undefined
  const result = await extractOrders(
    { messages: body.messages, catalogue },
    process.env,
    {
      isDemoSession: Boolean(orgData?.isDemo),
      demoSessionId: orgData?.demoSessionId,
    },
  )
  // Persist an import session (no raw messages — only extraction metadata).
  const sessionRef = firestore.collection(`organizations/${body.organizationId}/importSessions`).doc()
  await sessionRef.set({
    campaignId: body.campaignId,
    status: 'review',
    source: result.source,
    model: result.model ?? null,
    lineCount: result.lines.length,
    createdBy: identity.uid,
    createdAt: Date.now(),
  })

  await sendSuccess(res, { sessionId: sessionRef.id, source: result.source, model: result.model ?? null, notice: result.notice ?? null, lines: result.lines }, reqId)
})
