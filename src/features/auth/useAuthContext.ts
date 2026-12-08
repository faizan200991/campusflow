import { useCallback, useEffect, useState } from 'react'
import { apiRequest } from '@/lib/api/client'
import { authContextResponseSchema, type AuthContext } from '@shared/schemas/api'
import { useAuth } from './AuthProvider'

/**
 * Fetches the verified server-side auth context: Firebase UID plus
 * memberships provisioned through trusted operations (never client claims).
 */
export function useAuthContext(): {
  context: AuthContext | null
  loading: boolean
  error: string | null
  errorCode: string | null
  refresh: () => void
} {
  const { user, configured } = useAuth()
  const [context, setContext] = useState<AuthContext | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [errorCode, setErrorCode] = useState<string | null>(null)
  const [refreshKey, setRefreshKey] = useState(0)

  const refresh = useCallback(() => setRefreshKey((key) => key + 1), [])

  useEffect(() => {
    if (!user || !configured) {
      setContext(null)
      setError(null)
      setErrorCode(null)
      return
    }
    let cancelled = false
    setLoading(true)
    // A fresh signed-in user must not inherit the pre-login error state
    // (e.g. the 401 raised while on the login page before authentication).
    setError(null)
    setErrorCode(null)

    apiRequest(
      '/api/auth/context',
      { method: 'GET', getToken: () => user.getIdToken() },
      authContextResponseSchema,
    )
      .then((data) => {
        if (!cancelled) setContext(data)
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setContext(null)
          setError(err instanceof Error ? err.message : 'Failed to load account context.')
          setErrorCode((err as { code?: string })?.code ?? 'unknown')
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [user, configured, refreshKey])

  return { context, loading, error, errorCode, refresh }
}
