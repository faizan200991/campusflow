import { useCallback, useEffect, useMemo, useState } from 'react'
import { Printer, Search } from 'lucide-react'
import { z } from 'zod'
import { adminGet, adminPost, AdminApiError } from './admin-api'
import { useOrganizationSession } from '@/features/auth/useOrganizationSession'
import { PageHeader } from '@/components/shared/PageHeader'
import { Button } from '@/components/ui/Button'
import { Input, Select } from '@/components/ui/Field'
import { LoadingState } from '@/components/ui/Loading'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { formatRM } from '@shared/utils/money'

const summarySchema = z.object({
  campaignId: z.string(),
  campaignTitle: z.string(),
  counts: z.object({
    pending: z.number(), confirmed: z.number(), preparing: z.number(),
    ready: z.number(), collected: z.number(), cancelled: z.number(),
  }),
  activeOrders: z.array(
    z.object({
      id: z.string(),
      reference: z.string(),
      customerName: z.string(),
      itemCount: z.number(),
      totalSen: z.number(),
      paymentStatus: z.string(),
      fulfillmentStatus: z.string(),
      items: z.array(
        z.object({
          productName: z.string(),
          variantName: z.string(),
          quantity: z.number(),
          customization: z.string().optional(),
          lineTotalSen: z.number(),
        }),
      ),
    }),
  ),
  lines: z.array(
    z.object({
      productName: z.string(),
      variantName: z.string(),
      customization: z.string().nullable(),
      totalQuantity: z.number(),
      orderCount: z.number(),
    }),
  ),
  paidActive: z.number(),
  unpaidActive: z.number(),
})
type Summary = z.infer<typeof summarySchema>

export function AdminFulfillmentPage() {
  const { activeOrganization } = useOrganizationSession()
  const organizationId = activeOrganization?.organizationId
  const [summary, setSummary] = useState<Summary | null>(null)
  const [campaigns, setCampaigns] = useState<Array<{ id: string; title: string }>>([])
  const [campaignId, setCampaignId] = useState('')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [batchMessage, setBatchMessage] = useState<string | null>(null)

  const load = useCallback(() => {
    if (!organizationId) return
    setLoading(true)
    const campaignsSchema = z.object({
      campaigns: z.array(z.object({ id: z.string(), title: z.string() }).passthrough()),
    })
    Promise.all([
      adminGet<z.infer<typeof summarySchema>>(
        `/admin/fulfillment?organizationId=${organizationId}${campaignId ? `&campaignId=${campaignId}` : ''}`,
        summarySchema,
      ),
      adminGet<z.infer<typeof campaignsSchema>>(
        '/admin/catalog?organizationId=' + organizationId,
        campaignsSchema,
      ).then((data) => data.campaigns),
    ])
      .then(([summaryRes, campaignList]) => {
        setSummary(summaryRes)
        setCampaigns(campaignList)
        setBatchMessage(null)
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false))
  }, [organizationId, campaignId])

  useEffect(() => {
    load()
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') load()
    }, 20_000)
    return () => clearInterval(interval)
  }, [load])

  const batchAdvance = async (from: string, to: string) => {
    if (!summary || !organizationId) return
    const targets = summary.activeOrders.filter((order) => order.fulfillmentStatus === from)
    if (targets.length === 0) {
      setBatchMessage(`No orders in "${from}".`)
      return
    }
    try {
      const result = await adminPost<{ results: Array<{ orderId: string; ok: boolean; error?: string }> }>(
        '/admin/fulfillment',
        { organizationId, updates: targets.map((order) => ({ orderId: order.id, to })) },
        z.object({ results: z.array(z.object({ orderId: z.string(), ok: z.boolean(), error: z.string().optional() })) }),
      )
      const failed = result.results.filter((r) => !r.ok)
      setBatchMessage(
        failed.length === 0
          ? `${result.results.length} order(s) → ${to}.`
          : `${result.results.length - failed.length} succeeded, ${failed.length} failed: ${failed.map((f) => f.error).join('; ')}`,
      )
      load()
    } catch (err) {
      setBatchMessage(err instanceof AdminApiError ? err.message : 'Batch update failed.')
    }
  }

  const filteredOrders = useMemo(
    () =>
      summary?.activeOrders.filter((order) =>
        !search || `${order.reference} ${order.customerName}`.toLowerCase().includes(search.toLowerCase()),
      ) ?? [],
    [summary, search],
  )

  const printSheet = () => {
    window.print()
  }

  const exportCsv = () => {
    if (!summary) return
    const rows = [
      ['Product', 'Variant', 'Customization', 'Total Qty', 'Orders'],
      ...summary.lines.map((line) => [
        line.productName, line.variantName, line.customization ?? '', String(line.totalQuantity), String(line.orderCount),
      ]),
    ]
    const csv = rows.map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(',')).join('\n')
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = 'campusflow-preparation.csv'
    link.click()
    URL.revokeObjectURL(link.href)
  }

  if (!organizationId) return <EmptyState title="No organization selected" />
  if (loading && !summary) return <LoadingState label="Loading preparation summary…" />
  if (error && !summary) return <ErrorState message={error} onRetry={load} />
  if (!summary) return null

  return (
    <div>
      <PageHeader
        title="Fulfillment"
        description={`Preparation workspace — ${summary.campaignTitle}. Cancelled orders are excluded from all totals.`}
        actions={
          <div className="flex gap-2">
            <Button variant="outline" size="sm" onClick={exportCsv}>Export CSV</Button>
            <Button variant="outline" size="sm" onClick={printSheet}><Printer className="h-4 w-4" aria-hidden />Print</Button>
          </div>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <Select aria-label="Campaign" value={campaignId} onChange={(e) => setCampaignId(e.target.value)} className="w-56">
          <option value="">All campaigns</option>
          {campaigns.map((campaign) => (
            <option key={campaign.id} value={campaign.id}>{campaign.title}</option>
          ))}
        </Select>
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" aria-hidden />
          <Input type="search" placeholder="Reference or customer…" value={search} onChange={(e) => setSearch(e.target.value)} className="w-60 pl-8" aria-label="Search orders" />
        </div>
        <span className="text-sm text-slate-500">
          Paid: <strong className="text-emerald-700">{summary.paidActive}</strong> · Unpaid: <strong className="text-amber-700">{summary.unpaidActive}</strong>
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {(['pending', 'confirmed', 'preparing', 'ready'] as const).map((status) => (
          <div key={status} className="rounded-lg border border-slate-200 bg-white p-4 shadow-card">
            <p className="text-xs font-medium text-slate-500">{status.replace('_', ' ')}</p>
            <p className="mt-1 text-xl font-semibold text-slate-900">{summary.counts[status]}</p>
          </div>
        ))}
      </div>

      {batchMessage && (
        <div className="mt-4 rounded-md border border-slate-200 bg-slate-50 p-3 text-sm text-slate-700">{batchMessage}</div>
      )}

      {/* Batch actions */}
      <div className="mt-4 flex flex-wrap gap-2">
        <Button size="sm" variant="outline" onClick={() => batchAdvance('pending', 'confirmed')} disabled={summary.counts.pending === 0}>
          Confirm all pending ({summary.counts.pending})
        </Button>
        <Button size="sm" variant="outline" onClick={() => batchAdvance('confirmed', 'preparing')} disabled={summary.counts.confirmed === 0}>
          Prepare all confirmed ({summary.counts.confirmed})
        </Button>
        <Button size="sm" variant="outline" onClick={() => batchAdvance('preparing', 'ready')} disabled={summary.counts.preparing === 0}>
          Mark all prepared ({summary.counts.preparing})
        </Button>
      </div>

      {/* Consolidated quantities */}
      <section className="mt-6 rounded-lg border border-slate-200 bg-white shadow-card">
        <h2 className="border-b border-slate-100 p-5 text-sm font-semibold text-slate-900">Consolidated quantities</h2>
        {summary.lines.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">No active orders to prepare.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/50">
                  {['Product', 'Variant', 'Customization', 'Total qty', 'Orders'].map((header) => (
                    <th key={header} scope="col" className="px-5 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{header}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {summary.lines.map((line, index) => (
                  <tr key={index} className="border-b border-slate-50 last:border-0">
                    <td className="px-5 py-2.5 font-medium text-slate-800">{line.productName}</td>
                    <td className="px-5 py-2.5 text-slate-600">{line.variantName}</td>
                    <td className="px-5 py-2.5 text-slate-600">{line.customization ?? '—'}</td>
                    <td className="px-5 py-2.5 font-semibold text-slate-900">{line.totalQuantity}</td>
                    <td className="px-5 py-2.5 text-slate-500">{line.orderCount}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Individual packing lists */}
      <section className="mt-6 rounded-lg border border-slate-200 bg-white shadow-card">
        <h2 className="border-b border-slate-100 p-5 text-sm font-semibold text-slate-900">Packing lists</h2>
        {filteredOrders.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">No active orders.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {filteredOrders.map((order) => (
              <li key={order.id} className="px-5 py-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-medium text-slate-900">{order.reference}</span>
                    <span className="ml-2 text-sm text-slate-500">{order.customerName}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge tone={order.paymentStatus === 'paid' ? 'success' : 'warning'}>
                      {order.paymentStatus === 'paid' ? 'Paid' : 'Pay on collection'}
                    </StatusBadge>
                    <StatusBadge tone="neutral">{order.fulfillmentStatus.replace('_', ' ')}</StatusBadge>
                    <span className="text-sm font-medium text-slate-700">{formatRM(order.totalSen)}</span>
                  </div>
                </div>
                <ul className="mt-2 space-y-1 text-sm text-slate-600">
                  {order.items.map((item, index) => (
                    <li key={index}>
                      {item.quantity}× {item.productName} ({item.variantName})
                      {item.customization ? ` — ${item.customization}` : ''}
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
