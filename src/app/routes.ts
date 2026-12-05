export type RouteGroup = 'public' | 'admin' | 'demo' | 'system'

export interface RouteMeta {
  path: string
  title: string
  group: RouteGroup
  /** Human-readable scope of what will be built here (shown on placeholders). */
  plannedFor: string
  status: 'placeholder' | 'implemented'
}

export const routes = {
  home: { path: '/', title: 'Home', group: 'public', plannedFor: 'Phase 03 — campaign discovery & landing', status: 'placeholder' },
  campaigns: { path: '/campaigns', title: 'Campaigns', group: 'public', plannedFor: 'Phase 03 — published campaign listing', status: 'placeholder' },
  shop: { path: '/shop/:organizationSlug/:campaignSlug', title: 'Shop', group: 'public', plannedFor: 'Phase 03 — storefront, cart & checkout', status: 'placeholder' },
  checkout: { path: '/checkout', title: 'Checkout', group: 'public', plannedFor: 'Phase 03 — guest checkout', status: 'placeholder' },
  orderTracking: { path: '/order/:trackingToken', title: 'Order Tracking', group: 'public', plannedFor: 'Phase 05 — order status & collection QR', status: 'placeholder' },
  login: { path: '/login', title: 'Sign In', group: 'public', plannedFor: 'Phase 02 — Firebase authentication', status: 'placeholder' },

  adminOverview: { path: '/admin/overview', title: 'Overview', group: 'admin', plannedFor: 'Phase 04 — operational KPIs', status: 'placeholder' },
  adminCampaigns: { path: '/admin/campaigns', title: 'Campaigns', group: 'admin', plannedFor: 'Phase 04 — campaign management', status: 'placeholder' },
  adminProducts: { path: '/admin/products', title: 'Products', group: 'admin', plannedFor: 'Phase 04 — product & variant management', status: 'placeholder' },
  adminOrders: { path: '/admin/orders', title: 'Orders', group: 'admin', plannedFor: 'Phase 04 — order operations', status: 'placeholder' },
  adminInventory: { path: '/admin/inventory', title: 'Inventory', group: 'admin', plannedFor: 'Phase 04 — stock management', status: 'placeholder' },
  adminPayments: { path: '/admin/payments', title: 'Payments', group: 'admin', plannedFor: 'Phase 04 — payment verification', status: 'placeholder' },
  adminFulfillment: { path: '/admin/fulfillment', title: 'Fulfillment', group: 'admin', plannedFor: 'Phase 05 — preparation workflow', status: 'placeholder' },
  adminCollection: { path: '/admin/collection', title: 'Collection', group: 'admin', plannedFor: 'Phase 05 — QR collection desk', status: 'placeholder' },
  adminIntelligence: { path: '/admin/intelligence', title: 'Order Intelligence', group: 'admin', plannedFor: 'Phase 06 — ILMU-powered WhatsApp order extraction', status: 'placeholder' },
  adminAnalytics: { path: '/admin/analytics', title: 'Analytics', group: 'admin', plannedFor: 'Phase 05 — sales analytics', status: 'placeholder' },
  adminSettings: { path: '/admin/settings', title: 'Settings', group: 'admin', plannedFor: 'Phase 04 — organization settings & members', status: 'placeholder' },

  demoHome: { path: '/demo', title: 'Demo', group: 'demo', plannedFor: 'Phase 07 — judge demonstration environment', status: 'placeholder' },
  demoStorefront: { path: '/demo/storefront', title: 'Demo Storefront', group: 'demo', plannedFor: 'Phase 07 — isolated demo campaign', status: 'placeholder' },
  demoAdmin: { path: '/demo/admin', title: 'Demo Admin', group: 'demo', plannedFor: 'Phase 07 — isolated demo workspace', status: 'placeholder' },

  notFound: { path: '*', title: 'Page Not Found', group: 'system', plannedFor: '—', status: 'placeholder' },
} satisfies Record<string, RouteMeta>
