import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import {
  BarChart3,
  Boxes,
  ClipboardList,
  CreditCard,
  LayoutDashboard,
  Megaphone,
  Package,
  ScanLine,
  Settings,
  ShoppingCart,
  Sparkles,
  Store,
} from 'lucide-react'
import { cn } from '@/utils/cn'
import { Logo } from '@/components/shared/Logo'
import { OrganizationSwitcher } from '@/components/shared/OrganizationSwitcher'
import { UserMenu } from '@/components/shared/UserMenu'
import { Breadcrumbs } from '@/components/shared/Breadcrumbs'

interface NavItem {
  to: string
  label: string
  icon: typeof LayoutDashboard
}

const workspaceItems: NavItem[] = [
  { to: '/admin/overview', label: 'Overview', icon: LayoutDashboard },
  { to: '/admin/campaigns', label: 'Campaigns', icon: Megaphone },
  { to: '/admin/products', label: 'Products', icon: Package },
  { to: '/admin/orders', label: 'Orders', icon: ShoppingCart },
]

const operationsItems: NavItem[] = [
  { to: '/admin/inventory', label: 'Inventory', icon: Boxes },
  { to: '/admin/payments', label: 'Payments', icon: CreditCard },
  { to: '/admin/fulfillment', label: 'Fulfillment', icon: ClipboardList },
  { to: '/admin/collection', label: 'Collection', icon: ScanLine },
]

const intelligenceItems: NavItem[] = [
  { to: '/admin/intelligence', label: 'Order Intelligence', icon: Sparkles },
  { to: '/admin/analytics', label: 'Analytics', icon: BarChart3 },
  { to: '/admin/settings', label: 'Settings', icon: Settings },
]

function NavSection({ heading, items, onNavigate }: { heading: string; items: NavItem[]; onNavigate?: () => void }) {
  return (
    <div className="mt-6 first:mt-0">
      <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
        {heading}
      </p>
      <ul className="space-y-0.5">
        {items.map((item) => (
          <li key={item.to}>
            <NavLink
              to={item.to}
              onClick={onNavigate}
              className={({ isActive }) =>
                cn(
                  'flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors',
                  isActive
                    ? 'bg-sidebar-700 text-white'
                    : 'text-slate-300 hover:bg-sidebar-700/60 hover:text-white',
                )
              }
            >
              <item.icon className="h-4 w-4 shrink-0" aria-hidden />
              <span className="truncate">{item.label}</span>
            </NavLink>
          </li>
        ))}
      </ul>
    </div>
  )
}

/**
 * ERP application shell: fixed collapsible sidebar, responsive top navigation,
 * organization context, breadcrumbs and user menu.
 */
export function AdminLayout() {
  const location = useLocation()
  const adminTitle =
    [...workspaceItems, ...operationsItems, ...intelligenceItems].find(
      (item) => item.to === location.pathname,
    )?.label ?? 'Workspace'

  return (
    <div className="flex min-h-screen bg-slate-50">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-sidebar-900 lg:flex">
        <div className="flex h-14 items-center border-b border-sidebar-700 px-4">
          <Logo variant="dark" />
        </div>
        <div className="px-3 pt-4">
          <OrganizationSwitcher />
        </div>
        <nav className="sidebar-scroll flex-1 overflow-y-auto px-3 pb-4" aria-label="Admin navigation">
          <NavSection heading="Workspace" items={workspaceItems} />
          <NavSection heading="Operations" items={operationsItems} />
          <NavSection heading="Intelligence" items={intelligenceItems} />
        </nav>
        <div className="border-t border-sidebar-700 px-4 py-3">
          <LinkToStorefront />
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        {/* Top navigation */}
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4">
          <div className="flex min-w-0 items-center gap-3">
            <Breadcrumbs rootLabel="Admin" />
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden text-sm font-medium text-slate-700 sm:block">{adminTitle}</span>
            <UserMenu />
          </div>
        </header>

        {/* Mobile sidebar (below lg) rendered under the header */}
        <div className="border-b border-sidebar-800 bg-sidebar-900 px-3 py-4 lg:hidden">
          <OrganizationSwitcher />
          <nav className="mt-3" aria-label="Admin navigation (mobile)">
            <NavSection heading="Workspace" items={workspaceItems} />
            <NavSection heading="Operations" items={operationsItems} />
            <NavSection heading="Intelligence" items={intelligenceItems} />
          </nav>
        </div>

        <main className="flex-1 p-4 lg:p-6">
          <Outlet />
        </main>
      </div>
    </div>
  )
}

function LinkToStorefront() {
  return (
    <Link
      to="/"
      className="flex items-center gap-2 text-sm font-medium text-slate-300 transition-colors hover:text-white"
    >
      <Store className="h-4 w-4" aria-hidden />
      View storefront
    </Link>
  )
}
