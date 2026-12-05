import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '@/app/App'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { CartProvider } from '@/features/storefront/CartProvider'

// Route tests run without Firebase: simulate a project without credentials so
// auth resolves immediately (no network, no emulator dependency).
vi.mock('@/lib/firebase/client', () => ({
  firebaseClientConfig: null,
  isFirebaseConfigured: false,
  useEmulator: false,
  getFirebaseAuth: () => null,
  getFirebaseFirestore: () => null,
}))

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <AuthProvider>
        <CartProvider>
          <App />
        </CartProvider>
      </AuthProvider>
    </MemoryRouter>,
  )
}

describe('route rendering', () => {
  it('renders the public home layout with campaign discovery', () => {
    renderAt('/')
    expect(screen.getByText('CampusFlow')).toBeDefined()
    expect(screen.getByRole('link', { name: 'Campaigns' })).toBeDefined()
    expect(screen.getByText(/Order from campus campaigns/i)).toBeDefined()
    expect(screen.getByRole('searchbox')).toBeDefined()
  })

  it('shows a configuration-required state for protected routes without Firebase credentials', () => {
    renderAt('/admin/overview')
    // No credentials (mocked) → explicit config-required state, never a fake
    // admin shell and never silent mock data.
    expect(screen.queryByText('Workspace')).toBeNull()
    expect(screen.getByText('Firebase configuration required')).toBeDefined()
  })

  it('routes unknown paths to the not-found placeholder', () => {
    renderAt('/does-not-exist')
    expect(screen.getByText('Page Not Found')).toBeDefined()
  })

  it('shows the configuration state instead of admin content on deep admin routes', () => {
    renderAt('/admin/intelligence')
    expect(screen.getByText('Firebase configuration required')).toBeDefined()
    expect(screen.queryByText(/Under construction — Phase 01 placeholder/i)).toBeNull()
  })
})
