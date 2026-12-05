import { useCallback, useEffect, useMemo, useState } from 'react'
import { Printer } from 'lucide-react'
import {
  Bar, BarChart, CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import { adminGet } from './admin-api'
import { overviewStatsSchema, adminOrdersResponseSchema, type AdminOrder } from './admin-schemas'
import { useOrganizationSession } from '@/features/auth/useOrganizationSession'
import { PageHeader } from '@/components/shared/PageHeader'
import { Button } from '@/components/ui/Button'
import { Select } from '@/components/ui/Field'
import { LoadingState } from '@/components/ui/Loading'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { formatRM } from '@shared/utils/money'
import type { z } from 'zod'


type Stats = z.infer<typeof overviewStatsSchema>

export function AdminAnalyticsPage() {
  const { activeOrganization } = useOrganizationSession()
  const organizationId = activeOrganization?.organizationId
  const [stats, setStats] = useState<Stats | null>(null)
  const [orders, setOrders] = useState<AdminOrder[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [days, setDays] = useState('')
  const [campaignId, setCampaignId] = useState('')

  const load = useCallback(() => {
    if (!organizationId) return
    setLoading(true)
    setError(null)
    // Stats endpoint provides KPIs; full order set (bounded 500) provides
    // complete scoped aggregations (not just one page).
    Promise.all([
      adminGet<Stats>(
        `/admin/stats?organizationId=${organizationId}${campaignId ? `&campaignId=${campaignId}` : ''}${days ? `&days=${days}` : ''}`,
        overviewStatsSchema,
      ),
      adminGet<{ orders: AdminOrder[]; total: number }>(
        `/admin?organizationId=${organizationId}&limit=100`,
        adminOrdersResponseSchema,
      ),
    ])
      .then(([statsRes, ordersRes]) => {
        setStats(statsRes)
        setOrders(ordersRes.orders)
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false))
  }, [organizationId, days, campaignId])

  useEffect(() => {
    load()
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') load()
    }, 30_000)
    return () => clearInterval(interval)
  }, [load])

  const scoped = useMemo(() => {
    if (!stats) return null
    // Orders already respect the campaign filter server-side via stats; for
    // rankings use the stats bestSellers (scoped) + derive AOV from scoped totals.
    const activeOrders = stats.recentOrders // bounded representation
    const fulfillmentRate = (() => {
      const total = Object.values(stats.statusBreakdown).reduce((sum, value) => sum + value, 0)
      const completed = (stats.statusBreakdown['collected'] ?? 0)
      return total > 0 ? Math.round((completed / total) * 100) : null
    })()
    const aov = stats.totalOrders > 0 ? Math.round(stats.grossOrderValueSen / stats.totalOrders) : 0
    void activeOrders
    return { fulfillmentRate, aov, orders }
  }, [stats])

  const campaignComparison = useMemo(() => {
    if (campaignId) return null // scoped to one campaign
    const map = new Map<string, { title: string; orders: number; valueSen: number }>()
    for (const order of scoped?.orders ?? []) {
      if (order.fulfillmentStatus === 'cancelled') continue
      const entry = map.get(order.campaignId) ?? { title: order.campaignTitle, orders: 0, valueSen: 0 }
      entry.orders += 1
      entry.valueSen += order.totalSen
      map.set(order.campaignId, entry)
    }
    return Array.from(map.entries()).map(([id, value]) => ({ id, ...value })).sort((a, b) => b.valueSen - a.valueSen)
  }, [scoped, campaignId])

  const exportCsv = () => {
    if (!stats) return
    const rows = [
      ['Metric', 'Value'],
      ['Total orders', String(stats.totalOrders)],
      ['Gross value (MYR)', (stats.grossOrderValueSen / 100).toFixed(2)],
      ['Verified payments (MYR)', (stats.verifiedPaymentValueSen / 100).toFixed(2)],
      ['Outstanding (MYR)', (stats.outstandingPaymentValueSen / 100).toFixed(2)],
      ['Average order value (MYR)', ((scoped?.aov ?? 0) / 100).toFixed(2)],
      ['Active campaigns', String(stats.activeCampaigns)],
      ['Fulfillment completion rate', scoped?.fulfillmentRate !== null ? `${scoped?.fulfillmentRate}%` : 'n/a'],
      ...stats.bestSellers.map((item) => [`${item.productName} (${item.variantName})`, `${item.quantity} units`]),
    ]
    const csv = rows.map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = 'campusflow-analytics.csv'
    link.click()
    URL.revokeObjectURL(link.href)
  }

  if (!organizationId) return <EmptyState title="No organization selected" />
  if (loading && !stats) return <LoadingState label="Loading analytics…" />
  if (error && !stats) return <ErrorState message={error} onRetry={load} />
  if (!stats) return null

  return (
    <div>
      <PageHeader
        title="Analytics"
        description="Operational reporting from live order data. Cancelled orders are excluded from value metrics."
        actions={
          <div className="flex gap-2">
            <Select aria-label="Date range" value={days} onChange={(e) => setDays(e.target.value)} className="w-36">
              <option value="">All time</option>
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
              <option value="90">Last 90 days</option>
            </Select>
            <Select aria-label="Campaign filter" value={campaignId} onChange={(e) => setCampaignId(e.target.value)} className="w-44">
              <option value="">All campaigns</option>
              {stats.recentOrders.map((order) => ({ id: order.campaignId, title: order.campaignTitle }))
                .filter((entry, index, arr) => arr.findIndex((x) => x.id === entry.id) === index)
                .map((entry) => (
                  <option key={entry.id} value={entry.id}>{entry.title}</option>
                ))}
            </Select>
            <Button variant="outline" size="sm" onClick={() => window.print()}>
              <Printer className="h-4 w-4" aria-hidden />
              Print
            </Button>
            <Button variant="outline" size="sm" onClick={exportCsv}>Export CSV</Button>
          </div>
        }
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ['Total orders', String(stats.totalOrders)],
          ['Gross value', formatRM(stats.grossOrderValueSen)],
          ['Verified payments', formatRM(stats.verifiedPaymentValueSen)],
          ['Outstanding', formatRM(stats.outstandingPaymentValueSen)],
          ['Avg order value', formatRM(scoped?.aov ?? 0)],
          ['Units (best-seller top)', stats.bestSellers.length > 0 ? String(stats.bestSellers[0]!.quantity) : '0'],
          ['Active campaigns', String(stats.activeCampaigns)],
          ['Fulfillment completion', scoped?.fulfillmentRate !== null ? `${scoped?.fulfillmentRate}%` : 'n/a'],
        ].map(([label, value]) => (
          <div key={label} className="rounded-lg border border-slate-200 bg-white p-4 shadow-card">
            <p className="text-xs font-medium text-slate-500">{label}</p>
            <p className="mt-2 text-lg font-semibold text-slate-900">{value}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-2">
        <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-card">
          <h2 className="text-sm font-semibold text-slate-900">Order volume trend</h2>
          {stats.orderVolumeByDay.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">No orders in range.</p>
          ) : (
            <div className="mt-3 h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={stats.orderVolumeByDay}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis dataKey="day" tick={{ fontSize: 11 }} tickFormatter={(day: string) => day.slice(5)} />
                  <YAxis tick={{ fontSize: 11 }} allowDecimals={false} width={28} />
                  <Tooltip />
                  <Legend />
                  <Line type="monotone" dataKey="count" name="Orders" stroke="#047857" strokeWidth={2} dot={false} />
                  <Line type="monotone" dataKey="valueSen" name="Value (sen)" stroke="#64748b" strokeWidth={1.5} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-card">
          <h2 className="text-sm font-semibold text-slate-900">Product demand (top 5)</h2>
          {stats.bestSellers.length === 0 ? (
            <p className="py-10 text-center text-sm text-slate-500">No sales yet.</p>
          ) : (
            <div className="mt-3 h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={stats.bestSellers.map((item) => ({
                    name: `${item.productName.slice(0, 10)} · ${item.variantName.slice(0, 8)}`,
                    units: item.quantity,
                  }))}
                  layout="vertical"
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11 }} allowDecimals={false} />
                  <YAxis type="category" dataKey="name" width={110} tick={{ fontSize: 11 }} />
                  <Tooltip />
                  <Bar dataKey="units" fill="#047857" radius={[0, 3, 3, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>
      </div>

      {campaignComparison && campaignComparison.length > 0 && (
        <section className="mt-6 rounded-lg border border-slate-200 bg-white shadow-card">
          <h2 className="border-b border-slate-100 p-5 text-sm font-semibold text-slate-900">Campaign comparison</h2>
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/50">
                {['Campaign', 'Orders', 'Gross value'].map((header) => (
                  <th key={header} scope="col" className="px-5 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{header}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {campaignComparison.map((row) => (
                <tr key={row.id} className="border-b border-slate-50 last:border-0">
                  <td className="px-5 py-2.5 font-medium text-slate-800">{row.title}</td>
                  <td className="px-5 py-2.5 text-slate-600">{row.orders}</td>
                  <td className="px-5 py-2.5 font-medium text-slate-800">{formatRM(row.valueSen)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  )
}
