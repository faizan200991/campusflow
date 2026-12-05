/**
 * Admin ERP API client — authenticated with the admin's Firebase session.
 * All calls require ERP roles; the server re-verifies membership/permissions.
 */

import { getFirebaseAuth } from '@/lib/firebase/client'
import type { z } from 'zod'

export class AdminApiError extends Error {
  constructor(public readonly status: number, public readonly code: string, message: string) {
    super(message)
    this.name = 'AdminApiError'
  }
}

async function request<T>(path: string, init: RequestInit, responseSchema: z.ZodTypeAny): Promise<T> {
  const auth = getFirebaseAuth()
  const token = await auth?.currentUser?.getIdToken()
  const response = await fetch(`/api${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init.headers ?? {}),
    },
  })
  const payload = (await response.json().catch(() => null)) as
    | { ok: true; data: unknown }
    | { ok: false; error: { code: string; message: string } }
    | null
  if (!payload) throw new AdminApiError(response.status, 'invalid_response', 'Unreadable server response.')
  if (!payload.ok) throw new AdminApiError(response.status, payload.error.code, payload.error.message)
  const parsed = responseSchema.safeParse(payload.data)
  if (!parsed.success) throw new AdminApiError(500, 'invalid_response', 'Unexpected response shape.')
  return parsed.data as T
}

export const adminGet = <T>(path: string, schema: z.ZodTypeAny) => request<T>(path, { method: 'GET' }, schema)
export const adminPost = <T>(path: string, body: unknown, schema: z.ZodTypeAny) =>
  request<T>(path, { method: 'POST', body: JSON.stringify(body) }, schema)
