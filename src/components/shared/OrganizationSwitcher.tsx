import { useState } from 'react'
import { Building2, Check, ChevronDown, Loader2 } from 'lucide-react'
import { useOrganizationSession } from '@/features/auth/useOrganizationSession'
import { cn } from '@/utils/cn'

/**
 * Functional organization switcher backed by verified server-side memberships.
 */
export function OrganizationSwitcher() {
  const { memberships, activeOrganization, setActiveOrganizationId, loading } =
    useOrganizationSession()
  const [open, setOpen] = useState(false)

  if (loading) {
    return (
      <div className="flex items-center gap-2 rounded-md border border-sidebar-700 bg-sidebar-800 px-3 py-2 text-sm text-slate-400">
        <Loader2 className="h-4 w-4 animate-spin" aria-hidden />
        Loading organizations…
      </div>
    )
  }

  if (memberships.length === 0) {
    return (
      <div className="rounded-md border border-sidebar-700 bg-sidebar-800 px-3 py-2 text-sm text-slate-400">
        No organization membership
      </div>
    )
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="flex w-full items-center gap-2 rounded-md border border-sidebar-700 bg-sidebar-800 px-3 py-2 text-left text-sm text-slate-200 transition-colors hover:bg-sidebar-700"
      >
        <Building2 className="h-4 w-4 shrink-0 text-brand-400" aria-hidden />
        <span className="min-w-0 flex-1 truncate font-medium">
          {activeOrganization?.organizationName ?? 'Select organization'}
        </span>
        <ChevronDown className="h-4 w-4 shrink-0 text-slate-400" aria-hidden />
      </button>
      {open && (
        <ul
          role="listbox"
          aria-label="Organizations"
          className="absolute z-30 mt-1 w-full rounded-md border border-slate-200 bg-white py-1 shadow-lg"
        >
          {memberships.map((membership) => (
            <li key={membership.organizationId} role="option" aria-selected={membership.organizationId === activeOrganization?.organizationId}>
              <button
                type="button"
                onClick={() => {
                  setActiveOrganizationId(membership.organizationId)
                  setOpen(false)
                }}
                className={cn(
                  'flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm',
                  membership.organizationId === activeOrganization?.organizationId
                    ? 'bg-brand-50 text-brand-900'
                    : 'text-slate-700 hover:bg-slate-50',
                )}
              >
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-medium">{membership.organizationName}</span>
                  <span className="block truncate text-xs text-slate-500">
                    {membership.university ?? 'Independent'} · {membership.role}
                  </span>
                </span>
                {membership.organizationId === activeOrganization?.organizationId && (
                  <Check className="h-4 w-4 shrink-0 text-brand-700" aria-hidden />
                )}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
