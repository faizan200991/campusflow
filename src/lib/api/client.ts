/**
 * Browser API client for the trusted backend.
 * Attaches a fresh Firebase ID token to every request; the server verifies it.
 */

import type { z } from 'zod'

export class ApiError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

interface ApiSuccess<T> {
  ok: true
  data: T
  requestId: string
}

interface ApiFailure {
  ok: false
  error: { code: string; message: string }
  requestId: string
}

export type ApiResponse<T> = ApiSuccess<T> | ApiFailure

export async function apiRequest<TSchema extends z.ZodTypeAny>(
  path: string,
  options: { method?: 'GET' | 'POST'; body?: unknown; getToken: () => Promise<string> },
  responseSchema: TSchema,
): Promise<z.infer<TSchema>> {
  let response: Response
  try {
    const token = await options.getToken()
    response = await fetch(path, {
      method: options.method ?? 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    })
  } catch {
    // Network failure / server unreachable - distinct from a data or auth problem.
    throw new ApiError(0, 'server_unreachable', 'Cannot reach the CampusFlow server. Check your connection or try again later.')
  }

  const payload = (await response.json().catch(() => null)) as ApiResponse<unknown> | null
  if (!payload) {
    // Non-JSON response (e.g. HTML error page) - a server-side outage, not the
    // user's fault. Must NOT be presented as "access denied".
    throw new ApiError(
      response.status,
      response.status >= 500 ? 'server_error' : 'invalid_response',
      response.status >= 500
        ? 'The CampusFlow server is having a problem (HTTP ' + response.status + '). Please try again later.'
        : 'The server returned an unexpected response. Please try again later.',
    )
  }

  if (!payload.ok) {
    throw new ApiError(response.status, payload.error.code, payload.error.message)
  }

  const parsed = responseSchema.safeParse(payload.data)
  if (!parsed.success) {
    throw new ApiError(500, 'invalid_response', 'The server response did not match the expected shape.')
  }
  return parsed.data
}
