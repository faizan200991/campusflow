import { z } from 'zod'
import { withApi, assertMethod, sendSuccess, readJsonBody, checkRateLimit, clientKey, errors } from '../../server/lib/api/middleware'
import { provisionDemoSession } from '../../server/services/demo'
import { getAdminContext } from '../../server/lib/firebase/admin'

/**
 * POST   /api/demo          — provision an isolated demo session (judge entry).
 * DELETE /api/demo          — clean up the judge's own session (token required).
 * GET    /api/demo?sessionId=&judgeToken= — validate a returning judge's session.
 * No authentication: this is the public judge entry point, rate-limited and bounded.
 */
export default withApi(async (req, res, reqId) => {
  assertMethod(req, ['POST', 'DELETE', 'GET'])
  checkRateLimit(clientKey(req, 'demo'), 5, 60_000)

  if (req.method === 'GET') {
    const query = z.object({ sessionId: z.string().min(1), judgeToken: z.string().min(10) }).parse(req.query ?? {})
    const { firestore } = getAdminContext()
    const snapshot = await firestore.doc(`demoSessions/${query.sessionId}`).get()
    if (!snapshot.exists) throw errors.notFound('Demo session not found or expired.')
    const data = snapshot.data() as {
      judgeTokenHash?: string
      organizationId?: string
      organizationSlug?: string
      adminEmail?: string
      adminPassword?: string
      expiresAt?: number
      status?: string
    }
    if (data.judgeTokenHash !== query.judgeToken || data.status !== 'active' || (data.expiresAt ?? 0) < Date.now()) {
      throw errors.notFound('Demo session not found or expired.')
    }
    await sendSuccess(res, {
      sessionId: query.sessionId,
      organizationId: data.organizationId,
      organizationSlug: data.organizationSlug,
      adminEmail: data.adminEmail,
      adminPassword: data.adminPassword,
      expiresAt: data.expiresAt,
    }, reqId)
    return
  }

  if (req.method === 'DELETE') {
    const body = await readJsonBody(req, z.object({ sessionId: z.string().min(1), judgeToken: z.string().min(10) }))
    const { firestore, auth } = getAdminContext()
    const sessionRef = firestore.doc(`demoSessions/${body.sessionId}`)
    const snapshot = await sessionRef.get()
    if (!snapshot.exists) throw errors.notFound('Demo session not found.')
    const data = snapshot.data() as { judgeTokenHash?: string; organizationId?: string; adminUid?: string }
    if (data.judgeTokenHash !== body.judgeToken) throw errors.forbidden('Invalid demo session token.')
    if (data.organizationId) {
      await firestore.recursiveDelete(firestore.doc(`organizations/${data.organizationId}`))
    }
    if (data.adminUid) {
      try { await auth.deleteUser(data.adminUid) } catch { /* already gone */ }
    }
    await sessionRef.delete()
    await sendSuccess(res, { deleted: true }, reqId)
    return
  }

  const result = await provisionDemoSession()
  await sendSuccess(res, result, reqId, 201)
})
