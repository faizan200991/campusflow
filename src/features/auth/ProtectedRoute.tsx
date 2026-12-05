import { Link, Navigate, useLocation } from 'react-router-dom'
import type { ReactNode } from 'react'
import { ServerCrash, ShieldAlert } from 'lucide-react'
import { useAuth } from '@/features/auth/AuthProvider'
import { useOrganizationSession } from '@/features/auth/useOrganizationSession'
import { LoadingState } from '@/components/ui/Loading'
import type { Permission } from '@shared/auth/roles'

/** Server outage state - visually and semantically distinct from access denial. */
function ServerErrorState({ message }: { message: string }) {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 px-4 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-100">
        <ServerCrash className="h-6 w-6 text-red-700" aria-hidden />
      </div>
      <h1 className="text-xl font-semibold text-slate-900">Server problem</h1>
      <p className="max-w-sm text-sm text-slate-600">{message}</p>
      <button
        type="button"
        onClick={() => window.location.reload()}
        className="text-sm font-medium text-brand-700 hover:text-brand-800"
      >
        Try again
      </button>
    </div>
  )
}

function AccessDenied({ message }: { message: string }) {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 px-4 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-red-100">
        <ShieldAlert className="h-6 w-6 text-red-700" aria-hidden />
      </div>
      <h1 className="text-xl font-semibold text-slate-900">Access denied</h1>
      <p className="max-w-sm text-sm text-slate-600">{message}</p>
      <Link to="/" className="text-sm font-medium text-brand-700 hover:text-brand-800">
        Back to home
      </Link>
    </div>
  )
}

export function ConfigRequired() {
  return (
    <div className="mx-auto max-w-xl py-16 text-center">
      <h1 className="text-xl font-semibold text-slate-900">Firebase configuration required</h1>
      <p className="mt-2 text-sm text-slate-600">
        CampusFlow is missing its Firebase environment configuration. Copy{' '}
        <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">.env.example</code> to{' '}
        <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">.env.local</code>, fill in the{' '}
        <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">VITE_FIREBASE_*</code> values
        and restart the dev server. See{' '}
        <span className="font-medium">docs/FIREBASE_SETUP.md</span> for exact instructions.
      </p>
    </div>
  )
}

interface ProtectedRouteProps {
  children: ReactNode
  permission?: Permission
}

/**
 * Route guard. Resolution order:
 * 1. Firebase config check (configuration-required state, not an error page).
 * 2. Auth initialization must complete BEFORE evaluating access (no redirect loops).
 * 3. Unauthenticated → redirect to /login with a sanitized internal return path.
 * 4. Authenticated but no verified membership → access denied.
 * 5. Membership present but missing the required permission → access denied.
 */
export function ProtectedRoute({ children, permission }: ProtectedRouteProps) {
  const { authReady, configured, user } = useAuth()
  const session = useOrganizationSession()
  const location = useLocation()

  if (!configured) return <ConfigRequired />
  if (!authReady || session.loading) return <LoadingState label="Checking your session…" />

  if (!user) {
    const returnTo = `${location.pathname}${location.search}`
    // Open-redirect guard: only plain internal paths survive.
    const safeReturn =
      returnTo.startsWith('/') && !returnTo.startsWith('//') && !returnTo.includes('..')
        ? returnTo
        : undefined
    const target = safeReturn ? `/login?return=${encodeURIComponent(safeReturn)}` : '/login'
    return <Navigate to={target} replace />
  }

  // Server failures must never read as "access denied" - the user may wrongly
  // believe their account lacks permission when the backend is down.
  if (session.error) {
    return <ServerErrorState message={session.error} />
  }

  if (!session.activeOrganization) {
    return (
      <AccessDenied
        message="Your account is not a member of any organization. Ask an organization owner to provision your membership through the trusted administrative process (see docs/FIREBASE_SETUP.md)."
      />
    )
  }

  if (permission && !session.hasPermission(permission)) {
    return (
      <AccessDenied
        message={`Your role (${session.activeRole}) does not include the permission required for this area.`}
      />
    )
  }

  return <>{children}</>
}
