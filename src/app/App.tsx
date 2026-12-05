import { Navigate, Route, Routes } from 'react-router-dom'
import { PublicLayout } from '@/components/layouts/PublicLayout'
import { AdminLayout } from '@/components/layouts/AdminLayout'
import { routes } from '@/app/routes'
import { PlaceholderPage } from '@/components/shared/PlaceholderPage'
import { ProtectedRoute } from '@/features/auth/ProtectedRoute'
import { LoginPage } from '@/features/auth/LoginPage'

/**
 * Phase 01 route map. Every admin/public feature page is a clearly labeled
 * development placeholder; real feature modules arrive in later phases.
 */
export default function App() {
  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<PlaceholderPage route={routes.home} />} />
        <Route path="/campaigns" element={<PlaceholderPage route={routes.campaigns} />} />
        <Route
          path="/shop/:organizationSlug/:campaignSlug"
          element={<PlaceholderPage route={routes.shop} />}
        />
        <Route path="/checkout" element={<PlaceholderPage route={routes.checkout} />} />
        <Route path="/order/:trackingToken" element={<PlaceholderPage route={routes.orderTracking} />} />
        <Route path="/login" element={<LoginPage />} />
      </Route>

      {/* Admin routes are wrapped by ProtectedRoute; the layout renders inside it. */}
      <Route
        path="/admin"
        element={
          <ProtectedRoute>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/admin/overview" replace />} />
        <Route path="overview" element={<PlaceholderPage route={routes.adminOverview} />} />
        <Route path="campaigns" element={<PlaceholderPage route={routes.adminCampaigns} />} />
        <Route path="products" element={<PlaceholderPage route={routes.adminProducts} />} />
        <Route path="orders" element={<PlaceholderPage route={routes.adminOrders} />} />
        <Route path="inventory" element={<PlaceholderPage route={routes.adminInventory} />} />
        <Route path="payments" element={<PlaceholderPage route={routes.adminPayments} />} />
        <Route path="fulfillment" element={<PlaceholderPage route={routes.adminFulfillment} />} />
        <Route path="collection" element={<PlaceholderPage route={routes.adminCollection} />} />
        <Route path="intelligence" element={<PlaceholderPage route={routes.adminIntelligence} />} />
        <Route path="analytics" element={<PlaceholderPage route={routes.adminAnalytics} />} />
        <Route path="settings" element={<PlaceholderPage route={routes.adminSettings} />} />
      </Route>

      <Route path="/demo" element={<PlaceholderPage route={routes.demoHome} />} />
      <Route path="/demo/storefront" element={<PlaceholderPage route={routes.demoStorefront} />} />
      <Route path="/demo/admin" element={<PlaceholderPage route={routes.demoAdmin} />} />

      <Route path="*" element={<PlaceholderPage route={routes.notFound} />} />
    </Routes>
  )
}
