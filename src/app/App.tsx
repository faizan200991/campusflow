import { useState } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { PublicLayout } from '@/components/layouts/PublicLayout'
import { AdminLayout } from '@/components/layouts/AdminLayout'
import { routes } from '@/app/routes'
import { PlaceholderPage } from '@/components/shared/PlaceholderPage'
import { ProtectedRoute } from '@/features/auth/ProtectedRoute'
import { LoginPage } from '@/features/auth/LoginPage'
import { HomePage } from '@/features/storefront/HomePage'
import { CampaignsPage } from '@/features/storefront/CampaignsPage'
import { ShopPage } from '@/features/storefront/ShopPage'
import { CheckoutPage, OrderConfirmationView, type CheckoutResult } from '@/features/storefront/CheckoutPage'
import { OrderTrackingPage } from '@/features/storefront/OrderTrackingPage'

/**
 * Route map. Admin pages remain Phase 01/02 placeholders; the public
 * storefront (Phase 03) is implemented end-to-end.
 */
export default function App() {
  const [checkoutResult, setCheckoutResult] = useState<CheckoutResult | null>(null)

  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/campaigns" element={<CampaignsPage />} />
        <Route
          path="/shop/:organizationSlug/:campaignSlug"
          element={<ShopPage />}
        />
        <Route
          path="/checkout"
          element={
            checkoutResult ? (
              <OrderConfirmationView result={checkoutResult} />
            ) : (
              <CheckoutPage onSuccess={setCheckoutResult} />
            )
          }
        />
        {/* Confirmation route variant after refresh: redirect to tracking-less home */}
        <Route path="/checkout/success" element={<Navigate to="/" replace />} />
        <Route path="/order/track" element={<PlaceholderPage route={{ ...routes.orderTracking, title: 'Track an Order', plannedFor: 'Paste your tracking link below', status: 'placeholder' }} />} />
        <Route path="/order/:trackingToken" element={<OrderTrackingPage />} />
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
