import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  AlertTriangle,
  BadgeDollarSign,
  ClipboardList,
  PackageCheck,
  ShoppingBag,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { adminGet } from './admin-api'
import { overviewStatsSchema, type OverviewStats } from './admin-schemas'
import { useOrganizationSession } from '@/features/auth/useOrganizationSession'
import { PageHeader } from '@/components/shared/PageHeader'
import { LoadingState } from '@/components/ui/Loading'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { Select } from '@/components/ui/Field'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { formatRM } from '@shared/utils/money'

function KpiCard({ icon: Icon, label, value, tone }: { icon: typeof Activity; label: string; value: string; tone?: 'warning' }) {
  return (
    <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-card">
      <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
        <Icon className={`h-4 w-4 ${tone === 'warning' ? 'text-amber-600' : 'text-brand-700'}`} aria-hidden />
        {label}
      </div>
      <p className="mt-2 text-xl font-semibold tracking-tight text-slate-900">{value}</p>
    </div>
  )
}

export function OverviewPage() {
  const { activeOrganization } = useOrganizationSession()
  const organizationId = activeOrganization?.organizationId
  const [stats, setStats] = useState<OverviewStats | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [campaignFilter, setCampaignFilter] = useState('')
  const [dateRange, setDateRange] = useState('')

  const load = useCallback(() => {
    if (!organizationId) return
    setLoading(true)
    setError(null)
    const daysParam = dateRange ? `&days=${dateRange}` : ''
    adminGet<OverviewStats>(
      `/admin/stats?organizationId=${organizationId}${campaignFilter ? `&campaignId=${campaignFilter}` : ''}${daysParam}`,
      overviewStatsSchema,
    )
      .then(setStats)
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false))
  }, [organizationId, campaignFilter, dateRange])

  useEffect(() => {
    load()
    // Polling every 20s (documented refresh interval — not push-based).
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') load()
    }, 20_000)
    return () => clearInterval(interval)
  }, [load])

  if (!organizationId) return <EmptyState title="No organization selected" />
  if (loading && !stats) return <LoadingState label="Loading dashboard…" />
  if (error && !stats) return <ErrorState message={error} onRetry={load} />
  if (!stats) return null

  return (
    <div>
      <PageHeader
        title="Overview"
        description="Live operational metrics for your organization."
        actions={
          <div className="flex gap-2">
          <Select
            aria-label="Date range"
            value={dateRange}
            onChange={(event) => setDateRange(event.target.value)}
            className="w-36"
          >
            <option value="">All time</option>
            <option value="7">Last 7 days</option>
            <option value="30">Last 30 days</option>
            <option value="90">Last 90 days</option>
          </Select>
          <Select
            aria-label="Filter by campaign"
            value={campaignFilter}
            onChange={(event) => setCampaignFilter(event.target.value)}
            className="w-56"
          >
            <option value="">All campaigns</option>
            {/* Campaign options come from recent orders' titles as a lightweight source */}
            {Array.from(new Set(stats.recentOrders.map((order) => order.campaignId))).map((id) => {
              const title = stats.recentOrders.find((order) => order.campaignId === id)?.campaignTitle ?? id
              return <option key={id} value={id}>{title}</option>
            })}
          </Select>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <KpiCard icon={Activity} label="Active campaigns" value={String(stats.activeCampaigns)} />
        <KpiCard icon={ShoppingBag} label="Total orders" value={String(stats.totalOrders)} />
        <KpiCard
          icon={BadgeDollarSign}
          label="Gross order value (excl. cancelled)"
          value={formatRM(stats.grossOrderValueSen)}
        />
        <KpiCard
          icon={BadgeDollarSign}
          label="Verified payments"
          value={formatRM(stats.verifiedPaymentValueSen)}
        />
        <KpiCard
          icon={BadgeDollarSign}
          label="Outstanding payments"
          value={formatRM(stats.outstandingPaymentValueSen)}
        />
        <KpiCard icon={ClipboardList} label="Awaiting preparation" value={String(stats.awaitingPreparation)} />
        <KpiCard icon={PackageCheck} label="Ready for collection" value={String(stats.readyForCollection)} />
        <KpiCard icon={AlertTriangle} label="Low-stock variants" value={String(stats.lowStockVariants)} tone="warning" />
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-card">
          <h2 className="text-sm font-semibold text-slate-900">Order volume (last 14 days)</h2>
          {stats.orderVolumeByDay.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">No orders yet.</p>
          ) : (
            <div className="mt-3 h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.orderVolumeByDay}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="day" tick={{ fontSize: 11 }} tickFormatter={(day: string) => day.slice(5)} />
                  <YAxis tick={{ fontSize: 11 }} allowDecimals={false} width={28} />
                  <Tooltip
                    formatter={(value) => [String(value), 'orders']}
                    labelFormatter={(day) => String(day)}
                  />
                  <Bar dataKey="count" fill="#047857" radius={[3, 3, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-card">
          <h2 className="text-sm font-semibold text-slate-900">Fulfillment breakdown</h2>
          <ul className="mt-3 space-y-2">
            {Object.entries(stats.statusBreakdown).length === 0 ? (
              <li className="py-8 text-center text-sm text-slate-500">No orders yet.</li>
            ) : (
              Object.entries(stats.statusBreakdown).map(([status, count]) => (
                <li key={status} className="flex items-center justify-between text-sm">
                  <StatusBadge
                    tone={
                      status === 'collected' ? 'success' : status === 'cancelled' ? 'danger' : status === 'ready' ? 'info' : 'neutral'
                    }
                  >
                    {status.replace('_', ' ')}
                  </StatusBadge>
                  <span className="font-medium text-slate-700">{count}</span>
                </li>
              ))
            )}
          </ul>
          {stats.bestSellers.length > 0 && (
            <>
              <h3 className="mt-5 text-sm font-semibold text-slate-900">Best-selling items</h3>
              <ul className="mt-2 space-y-1.5 text-sm text-slate-600">
                {stats.bestSellers.map((item, index) => (
                  <li key={index} className="flex justify-between">
                    <span className="truncate">{item.productName} · {item.variantName}</span>
                    <span className="font-medium text-slate-800">{item.quantity} sold</span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      </div>

      <section className="mt-6 rounded-lg border border-slate-200 bg-white shadow-card">
        <div className="flex items-center justify-between border-b border-slate-100 p-5">
          <h2 className="text-sm font-semibold text-slate-900">Recent orders</h2>
          <Link to="/admin/orders" className="text-sm font-medium text-brand-700 hover:text-brand-800">
            View all
          </Link>
        </div>
        {stats.recentOrders.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">No orders yet — share a campaign link to get started.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {stats.recentOrders.map((order) => (
              <li key={order.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                <div className="min-w-0">
                  <span className="font-medium text-slate-900">{order.reference}</span>
                  <span className="ml-2 text-slate-500">{order.customerName}</span>
                </div>
                <div className="flex items-center gap-2">
                  <StatusBadge tone={order.paymentStatus === 'paid' ? 'success' : 'warning'}>
                    {order.paymentStatus}
                  </StatusBadge>
                  <span className="w-20 text-right font-medium text-slate-700">{formatRM(order.totalSen)}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
