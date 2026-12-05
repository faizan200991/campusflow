import { useEffect, useMemo, useState } from 'react'
import { roleHasPermission, type Permission, type StaffRole } from '@shared/auth/roles'
import { useAuth } from './AuthProvider'
import { useAuthContext } from './useAuthContext'

export interface MembershipView {
  organizationId: string
  organizationName: string
  organizationSlug: string
  university: string | null
  role: StaffRole
}

export interface OrganizationSession {
  memberships: MembershipView[]
  activeOrganization: MembershipView | null
  setActiveOrganizationId: (organizationId: string) => void
  hasPermission: (permission: Permission) => boolean
  activeRole: StaffRole | null
}

const STORAGE_KEY = 'campusflow.activeOrganizationId'

/**
 * Organization session context derived from the verified server auth context.
 * The preferred organization is persisted locally but re-validated against
 * server-side memberships on every session load — a stale local ID that is no
 * longer authorized falls back to null (access-denied state).
 */
export function useOrganizationSession(): OrganizationSession & {
  loading: boolean
  error: string | null
  errorCode: string | null
  configured: boolean
  authReady: boolean
  user: ReturnType<typeof useAuth>['user']
  signOutUser: () => Promise<void>
} {
  const { user, authReady, configured, signOutUser } = useAuth()
  const { context, loading, error, errorCode } = useAuthContext()
  const [preferredId, setPreferredId] = useState<string | null>(() => {
    try {
      return window.localStorage.getItem(STORAGE_KEY)
    } catch {
      return null
    }
  })

  const memberships = useMemo<MembershipView[]>(
    () => (context ? (context.memberships as MembershipView[]) : []),
    [context],
  )

  const activeOrganization = useMemo(() => {
    if (preferredId) {
      const match = memberships.find((membership) => membership.organizationId === preferredId)
      if (match) return match
    }
    // Auto-select when the user has exactly one membership.
    if (!preferredId && memberships.length === 1) return memberships[0] ?? null
    return null
  }, [memberships, preferredId])

  useEffect(() => {
    try {
      if (activeOrganization) {
        window.localStorage.setItem(STORAGE_KEY, activeOrganization.organizationId)
      } else if (preferredId && memberships.length > 0) {
        // Stale/unauthorized selection — clear it.
        window.localStorage.removeItem(STORAGE_KEY)
      }
    } catch {
      // localStorage unavailable; session-only selection is fine.
    }
  }, [activeOrganization, preferredId, memberships.length])

  return {
    memberships,
    activeOrganization,
    activeRole: activeOrganization?.role ?? null,
    setActiveOrganizationId: setPreferredId,
    hasPermission: (permission) =>
      activeOrganization ? roleHasPermission(activeOrganization.role, permission) : false,
    loading: authReady ? loading : true,
    error,
    errorCode,
    configured,
    authReady,
    user,
    signOutUser,
  }
}
