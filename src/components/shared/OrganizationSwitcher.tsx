import { Building2, ChevronDown } from 'lucide-react'

/**
 * Organization context switcher. Phase 01 renders a static placeholder; the
 * real membership-driven switcher lands with Phase 02 authentication.
 */
export function OrganizationSwitcher() {
  return (
    <button
      type="button"
      className="flex w-full items-center gap-2 rounded-md border border-sidebar-700 bg-sidebar-800 px-3 py-2 text-left text-sm text-slate-200 transition-colors hover:bg-sidebar-700"
      aria-label="Switch organization (coming in Phase 02)"
      title="Organization switching arrives with Phase 02 authentication"
    >
      <Building2 className="h-4 w-4 shrink-0 text-brand-400" aria-hidden />
      <span className="min-w-0 flex-1 truncate font-medium">No organization</span>
      <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
    </button>
  )
}
