/**
 * Storefront API helpers — thin wrappers over the public catalog/tracking
 * endpoints using the shared response schemas. Catalog reads are public
 * (no auth); tracking uses the secret token as the credential.
 */

import {
  catalogDetailResponseSchema,
  catalogListResponseSchema,
  trackResponseSchema,
  regenerateCredentialResponseSchema,
  type PublicCampaign,
  type PublicProduct,
  type TrackedOrder,
} from '@shared/schemas/api'

const API_BASE = '/api'

async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
  })
  const payload = (await response.json().catch(() => null)) as
    | { ok: true; data: T }
    | { ok: false; error: { code: string; message: string } }
    | null
  if (!payload) {
    throw new Error('The server returned an unreadable response.')
  }
  if (!payload.ok) {
    const error = new Error(payload.error.message) as Error & { code?: string }
    error.code = payload.error.code
    throw error
  }
  return payload.data
}

export async function fetchCampaigns(filters?: {
  search?: string
  university?: string
  category?: string
  limit?: number
}): Promise<PublicCampaign[]> {
  const params = new URLSearchParams()
  if (filters?.search) params.set('search', filters.search)
  if (filters?.university) params.set('university', filters.university)
  if (filters?.category) params.set('category', filters.category)
  if (filters?.limit) params.set('limit', String(filters.limit))
  const data = await fetchJson<unknown>(
    `/catalog${params.size > 0 ? `?${params.toString()}` : ''}`,
  )
  const parsed = catalogListResponseSchema.parse(data)
  return parsed.campaigns
}

export async function fetchCampaignDetail(
  organizationSlug: string,
  campaignSlug: string,
): Promise<{ campaign: PublicCampaign; products: PublicProduct[] | null }> {
  const data = await fetchJson<unknown>(
    `/catalog?organizationSlug=${encodeURIComponent(organizationSlug)}&campaignSlug=${encodeURIComponent(campaignSlug)}&products=1`,
  )
  return catalogDetailResponseSchema.parse(data)
}

export async function fetchTrackedOrder(trackingToken: string): Promise<TrackedOrder> {
  const data = await fetchJson<unknown>(`/orders/track/${encodeURIComponent(trackingToken)}`)
  return trackResponseSchema.parse(data).order
}

export async function regenerateCollectionCredential(trackingToken: string): Promise<string> {
  const response = await fetch(`${API_BASE}/orders/track/${encodeURIComponent(trackingToken)}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ intent: 'regenerate-credential' }),
  })
  const payload = (await response.json().catch(() => null)) as
    | { ok: true; data: unknown }
    | { ok: false; error: { code: string; message: string } }
    | null
  if (!payload || !payload.ok) {
    const message = payload && !payload.ok ? payload.error.message : 'Request failed.'
    const error = new Error(message) as Error & { code?: string }
    if (payload && !payload.ok) error.code = payload.error.code
    throw error
  }
  return regenerateCredentialResponseSchema.parse(payload.data).collectionCredential
}

/** Checkout — posts the trusted create intent with the anonymous session token. */
export async function submitCheckout(
  body: unknown,
  getToken: () => Promise<string>,
): Promise<{ orderId: string; reference: string; trackingToken: string; collectionCredential: string }> {
  const token = await getToken()
  const response = await fetch(`${API_BASE}/orders`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(body),
  })
  const payload = (await response.json().catch(() => null)) as
    | { ok: true; data: Record<string, unknown> }
    | { ok: false; error: { code: string; message: string } }
    | null
  if (!payload || !payload.ok) {
    const message = payload && !payload.ok ? payload.error.message : 'Checkout failed.'
    const error = new Error(message) as Error & { code?: string }
    if (payload && !payload.ok) error.code = payload.error.code
    throw error
  }
  return {
    orderId: String(payload.data.orderId),
    reference: String(payload.data.reference),
    trackingToken: String(payload.data.trackingToken),
    collectionCredential: String(payload.data.collectionCredential ?? ''),
  }
}
