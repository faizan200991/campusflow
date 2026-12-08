import { lazy, Suspense, useState } from 'react'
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
import { PageLoading } from '@/components/ui/Loading'
import { TrackLookupPage } from '@/features/storefront/TrackLookupPage'

// Heavy routes are lazy-loaded: the initial bundle only contains the
// storefront shell; ERP modules (Recharts, QR libs) load on navigation.
const CheckoutPage = lazy(() =>
  import('@/features/storefront/CheckoutPage').then((m) => ({ default: m.CheckoutPage })).catch(onChunkError))
const OrderConfirmationView = lazy(() =>
  import('@/features/storefront/CheckoutPage').then((m) => ({ default: m.OrderConfirmationView })).catch(onChunkError))
const OrderTrackingPage = lazy(() =>
  import('@/features/storefront/OrderTrackingPage').then((m) => ({ default: m.OrderTrackingPage })).catch(onChunkError))
const OverviewPage = lazy(() =>
  import('@/features/admin/OverviewPage').then((m) => ({ default: m.OverviewPage })).catch(onChunkError))
const AdminCampaignsPage = lazy(() =>
  import('@/features/admin/AdminCampaignsPage').then((m) => ({ default: m.AdminCampaignsPage })).catch(onChunkError))
const AdminProductsPage = lazy(() =>
  import('@/features/admin/AdminProductsPage').then((m) => ({ default: m.AdminProductsPage })).catch(onChunkError))
const AdminOrdersPage = lazy(() =>
  import('@/features/admin/AdminOrdersPage').then((m) => ({ default: m.AdminOrdersPage })).catch(onChunkError))
const AdminFulfillmentPage = lazy(() =>
  import('@/features/admin/AdminFulfillmentPage').then((m) => ({ default: m.AdminFulfillmentPage })).catch(onChunkError))
const AdminCollectionPage = lazy(() =>
  import('@/features/admin/AdminCollectionPage').then((m) => ({ default: m.AdminCollectionPage })).catch(onChunkError))
const AdminAnalyticsPage = lazy(() =>
  import('@/features/admin/AdminAnalyticsPage').then((m) => ({ default: m.AdminAnalyticsPage })).catch(onChunkError))
const AdminIntelligencePage = lazy(() =>
  import('@/features/admin/AdminIntelligencePage').then((m) => ({ default: m.AdminIntelligencePage })).catch(onChunkError))
const AdminPaymentsPage = lazy(() =>
  import('@/features/admin/AdminOpsPages').then((m) => ({ default: m.AdminPaymentsPage })).catch(onChunkError))
const AdminSettingsPage = lazy(() =>
  import('@/features/admin/AdminOpsPages').then((m) => ({ default: m.AdminSettingsPage })).catch(onChunkError))
const DemoPage = lazy(() =>
  import('@/features/demo/DemoPages').then((m) => ({ default: m.DemoPage })).catch(onChunkError))
const DemoAdminPage = lazy(() =>
  import('@/features/demo/DemoPages').then((m) => ({ default: m.DemoAdminPage })).catch(onChunkError))

import type { CheckoutResult } from '@/features/storefront/CheckoutPage'

/** Route-level suspense boundary. */
function Lazy({ children }: { children: React.ReactNode }) {
  return <Suspense fallback={<PageLoading />}>{children}</Suspense>
}

export default function App() {
  const [checkoutResult, setCheckoutResult] = useState<CheckoutResult | null>(null)

  return (
    <Routes>
      <Route element={<PublicLayout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/campaigns" element={<CampaignsPage />} />
        <Route path="/shop/:organizationSlug/:campaignSlug" element={<ShopPage />} />
        <Route
          path="/checkout"
          element={
            <Lazy>
              {checkoutResult ? (
                <OrderConfirmationView result={checkoutResult} />
              ) : (
                <CheckoutPage onSuccess={setCheckoutResult} />
              )}
            </Lazy>
          }
        />
        <Route path="/checkout/success" element={<Navigate to="/" replace />} />
        <Route path="/order/track" element={<TrackLookupPage />} />
        <Route
          path="/order/:trackingToken"
          element={
            <Lazy>
              <OrderTrackingPage />
            </Lazy>
          }
        />
        <Route path="/login" element={<LoginPage />} />
      </Route>

      <Route
        path="/admin"
        element={
          <ProtectedRoute>
            <AdminLayout />
          </ProtectedRoute>
        }
      >
        <Route index element={<Navigate to="/admin/overview" replace />} />
        <Route path="overview" element={<Lazy><OverviewPage /></Lazy>} />
        <Route path="campaigns" element={<Lazy><AdminCampaignsPage /></Lazy>} />
        <Route path="products" element={<Lazy><AdminProductsPage /></Lazy>} />
        <Route path="orders" element={<Lazy><AdminOrdersPage /></Lazy>} />
        <Route path="inventory" element={<Lazy><AdminProductsPage inventoryMode /></Lazy>} />
        <Route path="payments" element={<Lazy><AdminPaymentsPage /></Lazy>} />
        <Route path="fulfillment" element={<Lazy><AdminFulfillmentPage /></Lazy>} />
        <Route path="collection" element={<Lazy><AdminCollectionPage /></Lazy>} />
        <Route path="intelligence" element={<Lazy><AdminIntelligencePage /></Lazy>} />
        <Route path="analytics" element={<Lazy><AdminAnalyticsPage /></Lazy>} />
        <Route path="settings" element={<Lazy><AdminSettingsPage /></Lazy>} />
      </Route>

      <Route path="/demo" element={<Lazy><DemoPage /></Lazy>} />
      <Route path="/demo/admin" element={<Lazy><DemoAdminPage /></Lazy>} />

      <Route path="*" element={<PlaceholderPage route={routes.notFound} />} />
    </Routes>
  )
}
