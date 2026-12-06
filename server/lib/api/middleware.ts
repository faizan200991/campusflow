/**
 * Trusted API infrastructure: identity verification, membership authorization,
 * request validation, structured responses and abuse prevention.
 *
 * The server NEVER trusts client-supplied roles, prices, organization claims
 * or authorization assertions — everything derives from the verified Firebase
 * ID token and Firestore membership documents.
 */

import type { VercelRequest, VercelResponse } from '@vercel/node'
import { z, type ZodTypeAny } from 'zod'
import { getAdminContext } from '../firebase/admin.js'
import { roleHasPermission, type Permission, type StaffRole } from '../../../shared/auth/roles.js'

// ── Structured responses ────────────────────────────────────────────────────

export interface ApiRequestBody<T> {
  ok: true
  data: T
  requestId: string
}

export interface ApiErrorBody {
  ok: false
  error: { code: string; message: string }
  requestId: string
}

export type ApiResponseBody<T> = ApiRequestBody<T> | ApiErrorBody

export class HttpError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message)
    this.name = 'HttpError'
  }
}

export const errors = {
  badRequest: (message = 'Invalid request.') => new HttpError(400, 'bad_request', message),
  unauthorized: (message = 'Authentication required.') => new HttpError(401, 'unauthorized', message),
  forbidden: (message = 'Permission denied.') => new HttpError(403, 'forbidden', message),
  notFound: (message = 'Resource not found.') => new HttpError(404, 'not_found', message),
  conflict: (message = 'Conflict.') => new HttpError(409, 'conflict', message),
  rateLimited: (message = 'Too many requests. Please try again later.') =>
    new HttpError(429, 'rate_limited', message),
  internal: (message = 'Unexpected server error.') => new HttpError(500, 'internal', message),
}

function requestId(): string {
  return `req_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`
}

export function sendSuccess<T>(res: VercelResponse, data: T, reqId: string, status = 200): void {
  const body: ApiResponseBody<T> = { ok: true, data, requestId: reqId }
  res.status(status).json(body)
}

/** Maps errors to responses; internal errors never leak stack traces in production. */
export function sendError(res: VercelResponse, error: unknown, reqId: string): void {
  const isProd = process.env.NODE_ENV === 'production' || process.env.VERCEL === '1'
  let status = 500
  let code = 'internal'
  let message = 'Unexpected server error.'

  if (error instanceof HttpError) {
    status = error.status
    code = error.code
    message = error.message
  } else if (error instanceof z.ZodError) {
    status = 400
    code = 'validation_error'
    message = error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; ')
  } else if (error instanceof Error) {
    // Configuration errors (missing/malformed env vars, bad service-account
    // JSON) are safe to surface: they contain no credential values, and
    // operators need the specifics to fix a deployment remotely.
    if (error.message.includes('FIREBASE_') || error.message.includes('ILMU_') || error.message.includes('SERVICE_ACCOUNT')) {
      code = 'config_error'
      message = error.message
    } else if (!isProd) {
      code = 'internal'
      message = error.message
    }
  }
  // Non-HttpError in production → generic message; log server-side only.
  // Never log request URLs: tracking links and other bearer credentials must
  // not end up in logs.
  if (!(error instanceof HttpError) && !(error instanceof z.ZodError)) {
    console.error(`[${reqId}]`, error instanceof Error ? error.message : error)
  }

  const body: ApiErrorBody = { ok: false, error: { code, message }, requestId: reqId }
  res.status(status).json(body)
}

// ── Request limits & method validation ──────────────────────────────────────

const MAX_BODY_BYTES = 64 * 1024

export function assertMethod(req: VercelRequest, allowed: Array<'GET' | 'POST' | 'DELETE'>): void {
  const method = (req.method ?? '').toUpperCase()
  if (!allowed.includes(method as 'GET' | 'POST' | 'DELETE')) {
    throw new HttpError(405, 'method_not_allowed', `Method ${method} is not allowed.`)
  }
}

export function assertBodySize(req: VercelRequest): void {
  const header = req.headers['content-length']
  if (header && Number(header) > MAX_BODY_BYTES) {
    throw errors.badRequest('Request body too large.')
  }
}

export async function readJsonBody<TSchema extends ZodTypeAny>(
  req: VercelRequest,
  schema: TSchema,
): Promise<z.infer<TSchema>> {
  assertBodySize(req)
  const raw = req.body
  const parsed = schema.safeParse(raw)
  if (!parsed.success) {
    throw new HttpError(
      400,
      'validation_error',
      parsed.error.issues.map((issue) => `${issue.path.join('.')}: ${issue.message}`).join('; '),
    )
  }
  return parsed.data
}

// ── Abuse prevention (in-memory, per instance) ──────────────────────────────

interface RateBucket {
  count: number
  resetAt: number
}

const rateBuckets = new Map<string, RateBucket>()

/** Sliding-window limiter keyed by client identity + route. Best-effort per instance. */
export function checkRateLimit(key: string, limit: number, windowMs: number): void {
  const now = Date.now()
  const bucket = rateBuckets.get(key)
  if (!bucket || bucket.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs })
    return
  }
  bucket.count += 1
  if (bucket.count > limit) {
    throw errors.rateLimited()
  }
}

export function clientKey(req: VercelRequest, suffix: string): string {
  const forwarded = req.headers['x-forwarded-for']
  const ip = typeof forwarded === 'string' ? forwarded.split(',')[0]?.trim() : 'unknown'
  return `${ip ?? 'unknown'}:${suffix}`
}

// ── Authentication & membership verification ────────────────────────────────

export interface VerifiedIdentity {
  uid: string
  email: string | null
  isAnonymous: boolean
}

export async function requireIdentity(req: VercelRequest): Promise<VerifiedIdentity> {
  const header = req.headers.authorization
  if (!header?.startsWith('Bearer ')) {
    throw errors.unauthorized('Missing bearer token.')
  }
  const token = header.slice('Bearer '.length).trim()
  if (!token) throw errors.unauthorized('Missing bearer token.')

  const { auth } = getAdminContext()
  try {
    const decoded = await auth.verifyIdToken(token)
    return {
      uid: decoded.uid,
      email: decoded.email ?? null,
      isAnonymous: decoded.firebase?.sign_in_provider === 'anonymous',
    }
  } catch {
    throw errors.unauthorized('Invalid or expired token.')
  }
}

export interface MembershipRef {
  organizationId: string
  role: StaffRole
}

/** Reads the membership doc for (uid, organizationId). Null when absent. */
export async function findMembership(
  uid: string,
  organizationId: string,
): Promise<MembershipRef | null> {
  const { firestore } = getAdminContext()
  const snapshot = await firestore
    .doc(`organizations/${organizationId}/members/${uid}`)
    .get()
  if (!snapshot.exists) return null
  const data = snapshot.data() as { role?: string }
  const role = data.role
  if (role !== 'owner' && role !== 'manager' && role !== 'staff') return null
  return { organizationId, role }
}

export async function requireMembership(
  uid: string,
  organizationId: string,
): Promise<MembershipRef> {
  const membership = await findMembership(uid, organizationId)
  if (!membership) {
    throw errors.forbidden('You are not a member of this organization.')
  }
  return membership
}

export async function requirePermission(
  uid: string,
  organizationId: string,
  permission: Permission,
): Promise<MembershipRef> {
  const membership = await requireMembership(uid, organizationId)
  if (!roleHasPermission(membership.role, permission)) {
    throw errors.forbidden(`Your role (${membership.role}) lacks permission: ${permission}`)
  }
  return membership
}

/** Customers (anonymous users) may never access ERP data. */
export function assertNotAnonymous(identity: VerifiedIdentity): void {
  if (identity.isAnonymous) {
    throw errors.forbidden('Anonymous sessions cannot access administrative data.')
  }
}

// ── Handler wrapper ─────────────────────────────────────────────────────────

export type ApiHandler = (req: VercelRequest, res: VercelResponse, reqId: string) => Promise<void>

export function withApi(handler: ApiHandler) {
  return async (req: VercelRequest, res: VercelResponse): Promise<void> => {
    const reqId = requestId()
    try {
      res.setHeader('X-Request-Id', reqId)
      await handler(req, res, reqId)
    } catch (error) {
      sendError(res, error, reqId)
    }
  }
}
