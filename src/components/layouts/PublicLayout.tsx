import { useState } from 'react'
import { NavLink, Outlet, Link } from 'react-router-dom'
import { LayoutGrid, Store, ShoppingCart, ScanLine } from 'lucide-react'
import { cn } from '@/utils/cn'
import { Logo } from '@/components/shared/Logo'
import { CartDrawer } from '@/features/storefront/CartDrawer'

const navLinks = [
  { to: '/', label: 'Home', end: true },
  { to: '/campaigns', label: 'Campaigns' },
]

/**
 * Customer-facing layout. Mobile-first; the storefront itself arrives in
 * Phase 03 and mounts inside this layout.
 */
export function PublicLayout() {
  const [cartOpen, setCartOpen] = useState(false)
  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-2 px-3 sm:px-4">
          <Link to="/" aria-label="CampusFlow home">
            <Logo />
          </Link>
          <nav className="flex items-center gap-1" aria-label="Main navigation">
            {navLinks.map((link) => (
              <NavLink
                key={link.to}
                to={link.to}
                end={link.end}
                className={({ isActive }) =>
                  cn(
                    'rounded-md px-3 py-2 text-sm font-medium transition-colors',
                    isActive
                      ? 'bg-slate-100 text-slate-900'
                      : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900',
                  )
                }
              >
                {link.label}
              </NavLink>
            ))}
            <Link
              to="/order/track"
              className="hidden items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 hover:text-slate-900 sm:flex"
            >
              <ScanLine className="h-4 w-4" aria-hidden />
              Track
            </Link>
            {/* Admin link hidden below lg to prevent mobile nav overflow */}
            <CartButton onOpen={() => setCartOpen(true)} />
            <NavLink
              to="/admin/overview"
              className={({ isActive }) =>
                cn(
                  'ml-2 hidden items-center gap-1.5 rounded-md px-3 py-2 text-sm font-medium transition-colors lg:flex',
                  isActive
                    ? 'bg-brand-50 text-brand-800'
                    : 'text-brand-700 hover:bg-brand-50',
                )
              }
            >
              <LayoutGrid className="h-4 w-4" aria-hidden />
              Admin
            </NavLink>
          </nav>
        </div>
      </header>

      <CartDrawer open={cartOpen} onClose={() => setCartOpen(false)} />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
        <Outlet />
      </main>

      <footer className="border-t border-slate-200 bg-slate-50">
        <div className="mx-auto flex max-w-6xl flex-col gap-2 px-4 py-6 text-sm text-slate-500 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-center gap-2">
            <Store className="h-4 w-4 text-brand-700" aria-hidden />
            CampusFlow — Intelligent Campus Commerce &amp; Operations
          </p>
          <p>Built for the ILMUcode: Jom Bina Hackathon by YTL AI Labs.</p>
        </div>
      </footer>
    </div>
  )
}

import { useCart } from '@/features/storefront/CartProvider'

function CartButton({ onOpen }: { onOpen: () => void }) {
  const { itemCount } = useCart()
  return (
    <button
      type="button"
      onClick={onOpen}
      className="relative flex items-center gap-1.5 rounded-md px-2 py-2 text-sm font-medium text-slate-600 transition-colors hover:bg-slate-50 hover:text-slate-900 sm:px-3"
      aria-label={`Open cart, ${itemCount} item${itemCount === 1 ? '' : 's'}`}
    >
      <ShoppingCart className="h-4 w-4" aria-hidden />
      <span className="hidden sm:inline">Cart</span>
      {itemCount > 0 && (
        <span className="absolute -right-1 -top-1 flex h-5 min-w-5 items-center justify-center rounded-full bg-brand-700 px-1 text-[10px] font-semibold text-white">
          {itemCount}
        </span>
      )}
    </button>
  )
}
