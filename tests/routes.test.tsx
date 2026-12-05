import { describe, expect, it } from 'vitest'
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import App from '@/app/App'

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  )
}

describe('route rendering', () => {
  it('renders the public home layout', () => {
    renderAt('/')
    expect(screen.getByText('CampusFlow')).toBeDefined()
    expect(screen.getByRole('link', { name: 'Campaigns' })).toBeDefined()
    expect(screen.getByText(/Under construction/i)).toBeDefined()
  })

  it('renders the admin ERP shell with grouped sidebar', () => {
    renderAt('/admin/overview')
    // Sidebar headings render twice (desktop + mobile sidebar)
    expect(screen.getAllByText('Workspace').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Operations').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Intelligence').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Order Intelligence').length).toBeGreaterThan(0)
    expect(screen.getByText('View storefront')).toBeDefined()
  })

  it('routes unknown paths to the not-found placeholder', () => {
    renderAt('/does-not-exist')
    expect(screen.getByText('Page Not Found')).toBeDefined()
  })

  it('marks placeholder routes as under construction, not complete features', () => {
    renderAt('/admin/intelligence')
    expect(screen.getByText(/Under construction — Phase 01 placeholder/i)).toBeDefined()
    expect(screen.getByText(/Phase 06/i)).toBeDefined()
  })
})
