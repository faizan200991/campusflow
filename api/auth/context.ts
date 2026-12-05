import {
  withApi,
  assertMethod,
  requireIdentity,
  sendSuccess,
} from '../../server/lib/api/middleware'
import { getAuthContext } from '../../server/services/auth'

/**
 * GET /api/auth/context
 * Returns the verified identity and organization memberships.
 * Auth: Firebase ID token required. Anonymous sessions get empty memberships.
 */
export default withApi(async (req, res, reqId) => {
  assertMethod(req, ['GET'])
  const identity = await requireIdentity(req)
  const context = await getAuthContext(identity.uid)
  await sendSuccess(res, context, reqId)
})
