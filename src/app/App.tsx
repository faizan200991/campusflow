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
import { OverviewPage } from '@/features/admin/OverviewPage'
import { AdminCampaignsPage } from '@/features/admin/AdminCampaignsPage'
import { AdminProductsPage } from '@/features/admin/AdminProductsPage'
import { AdminOrdersPage } from '@/features/admin/AdminOrdersPage'
import { AdminPaymentsPage, AdminSettingsPage } from '@/features/admin/AdminOpsPages'
import { AdminFulfillmentPage } from '@/features/admin/AdminFulfillmentPage'
import { AdminCollectionPage } from '@/features/admin/AdminCollectionPage'
import { AdminAnalyticsPage } from '@/features/admin/AdminAnalyticsPage'
import { AdminIntelligencePage } from '@/features/admin/AdminIntelligencePage'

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
        <Route path="overview" element={<OverviewPage />} />
        <Route path="campaigns" element={<AdminCampaignsPage />} />
        <Route path="products" element={<AdminProductsPage />} />
        <Route path="orders" element={<AdminOrdersPage />} />
        <Route path="inventory" element={<AdminProductsPage inventoryMode />} />
        <Route path="payments" element={<AdminPaymentsPage />} />
        <Route path="fulfillment" element={<AdminFulfillmentPage />} />
        <Route path="collection" element={<AdminCollectionPage />} />
        <Route path="intelligence" element={<AdminIntelligencePage />} />
        <Route path="analytics" element={<AdminAnalyticsPage />} />
        <Route path="settings" element={<AdminSettingsPage />} />
      </Route>

      <Route path="/demo" element={<PlaceholderPage route={routes.demoHome} />} />
      <Route path="/demo/storefront" element={<PlaceholderPage route={routes.demoStorefront} />} />
      <Route path="/demo/admin" element={<PlaceholderPage route={routes.demoAdmin} />} />

      <Route path="*" element={<PlaceholderPage route={routes.notFound} />} />
    </Routes>
  )
}
