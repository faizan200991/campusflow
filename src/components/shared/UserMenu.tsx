import { useState } from 'react'
import { CircleUserRound, LogOut } from 'lucide-react'
import { useOrganizationSession } from '@/features/auth/useOrganizationSession'
import { Button } from '@/components/ui/Button'

/** Session menu: shows the signed-in identity and provides sign-out. */
export function UserMenu() {
  const { user, signOutUser, activeOrganization } = useOrganizationSession()
  const [signingOut, setSigningOut] = useState(false)

  if (!user) {
    return (
      <button
        type="button"
        onClick={() => window.location.assign('/login')}
        className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-slate-600 transition-colors hover:bg-slate-100"
        aria-label="Sign in"
      >
        <CircleUserRound className="h-5 w-5" aria-hidden />
        <span className="hidden sm:inline">Sign in</span>
      </button>
    )
  }

  return (
    <div className="flex items-center gap-2">
      <span
        className="hidden max-w-[180px] truncate text-xs text-slate-500 sm:block"
        title={`${user.email ?? 'Anonymous'} · ${activeOrganization?.organizationName ?? 'no organization'}`}
      >
        {user.email ?? 'Anonymous session'}
      </span>
      <Button
        variant="ghost"
        size="sm"
        loading={signingOut}
        onClick={async () => {
          setSigningOut(true)
          await signOutUser()
          window.location.assign('/')
        }}
      >
        <LogOut className="h-4 w-4" aria-hidden />
        <span className="hidden sm:inline">Sign out</span>
      </Button>
    </div>
  )
}
