import { CircleUserRound } from 'lucide-react'

/**
 * User account menu placeholder. Real session identity arrives in Phase 02.
 */
export function UserMenu() {
  return (
    <button
      type="button"
      className="flex items-center gap-2 rounded-md px-2 py-1.5 text-sm text-slate-600 transition-colors hover:bg-slate-100"
      aria-label="Account (authentication arrives in Phase 02)"
      title="Authentication arrives in Phase 02"
    >
      <CircleUserRound className="h-5 w-5" aria-hidden />
      <span className="hidden sm:inline">Sign in</span>
    </button>
  )
}
