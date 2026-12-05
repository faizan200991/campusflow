import { useCallback, useEffect, useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { z } from 'zod'
import { adminGet, adminPost, AdminApiError } from './admin-api'
import { adminOrdersResponseSchema, type AdminOrder } from './admin-schemas'
import { useOrganizationSession } from '@/features/auth/useOrganizationSession'
import { PageHeader } from '@/components/shared/PageHeader'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { Input, Select } from '@/components/ui/Field'
import { LoadingState } from '@/components/ui/Loading'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { formatRM } from '@shared/utils/money'
import { isValidFulfillmentTransition, isValidPaymentTransition } from '@shared/domain/status'

const PAGE_SIZE = 30

function downloadCsv(filename: string, rows: string[][]): void {
  const csv = rows.map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(',')).join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = filename
  link.click()
  URL.revokeObjectURL(link.href)
}

export function AdminOrdersPage() {
  const { activeOrganization } = useOrganizationSession()
  const organizationId = activeOrganization?.organizationId
  const [orders, setOrders] = useState<AdminOrder[]>([])
  const [total, setTotal] = useState(0)
  const [page, setPage] = useState(0)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [paymentFilter, setPaymentFilter] = useState('')
  const [fulfillmentFilter, setFulfillmentFilter] = useState('')
  const [detail, setDetail] = useState<AdminOrder | null>(null)
  const [actionError, setActionError] = useState<string | null>(null)
  const [cancelTarget, setCancelTarget] = useState<AdminOrder | null>(null)
  const [payMethod, setPayMethod] = useState<'cash' | 'transfer' | 'qr'>('cash')

  const load = useCallback(() => {
    if (!organizationId) return
    setLoading(true)
    setError(null)
    const params = new URLSearchParams({ organizationId, limit: String(PAGE_SIZE), offset: String(page * PAGE_SIZE) })
    if (search) params.set('search', search)
    if (paymentFilter) params.set('paymentStatus', paymentFilter)
    if (fulfillmentFilter) params.set('fulfillmentStatus', fulfillmentFilter)
    adminGet<{ orders: AdminOrder[]; total: number }>(`/admin?${params.toString()}`, adminOrdersResponseSchema)
      .then((data) => {
        setOrders(data.orders)
        setTotal(data.total)
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false))
  }, [organizationId, page, search, paymentFilter, fulfillmentFilter])

  useEffect(() => {
    load()
    // Polling every 20s for live updates (documented interval; not push-based).
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') load()
    }, 20_000)
    return () => clearInterval(interval)
  }, [load])

  const act = async (order: AdminOrder, body: Record<string, unknown>) => {
    if (!organizationId) return
    setActionError(null)
    try {
      await adminPost('/orders', { organizationId, orderId: order.id, ...body }, z.object({}).passthrough())
      setDetail(null)
      load()
    } catch (err) {
      setActionError(err instanceof AdminApiError ? err.message : 'Action failed.')
    }
  }

  const availableTransitions = (order: AdminOrder) => {
    const steps: Array<{ to: AdminOrder['fulfillmentStatus']; label: string }> = [
      { to: 'confirmed', label: 'Confirm' },
      { to: 'preparing', label: 'Start preparing' },
      { to: 'ready', label: 'Mark ready' },
    ]
    return steps.filter((step) => isValidFulfillmentTransition(order.fulfillmentStatus, step.to))
  }

  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const pageNumbers = useMemo(
    () => Array.from({ length: pages }, (_, index) => index).filter(
      (index) => index === 0 || index === pages - 1 || Math.abs(index - page) <= 1,
    ),
    [pages, page],
  )

  if (!organizationId) return <EmptyState title="No organization selected" />
  if (loading && orders.length === 0) return <LoadingState label="Loading orders…" />

  return (
    <div>
      <PageHeader
        title="Orders"
        description={`${total} order${total === 1 ? '' : 's'} — refreshes every 20 seconds.`}
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={() =>
              downloadCsv('campusflow-orders.csv', [
                ['Reference', 'Customer', 'Campaign', 'Items', 'Total (MYR)', 'Payment', 'Fulfillment', 'Created'],
                ...orders.map((order) => [
                  order.reference,
                  order.customerName,
                  order.campaignTitle,
                  String(order.itemCount),
                  (order.totalSen / 100).toFixed(2),
                  order.paymentStatus,
                  order.fulfillmentStatus,
                  new Date(order.createdAt).toISOString(),
                ]),
              ])
            }
          >
            Export CSV
          </Button>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" aria-hidden />
          <Input
            type="search"
            placeholder="Reference or customer…"
            value={search}
            onChange={(event) => { setSearch(event.target.value); setPage(0) }}
            className="w-60 pl-8"
            aria-label="Search orders"
          />
        </div>
        <Select value={paymentFilter} onChange={(e) => { setPaymentFilter(e.target.value); setPage(0) }} className="w-44" aria-label="Payment status filter">
          <option value="">All payments</option>
          <option value="unpaid">Unpaid</option>
          <option value="paid">Paid</option>
        </Select>
        <Select value={fulfillmentFilter} onChange={(e) => { setFulfillmentFilter(e.target.value); setPage(0) }} className="w-48" aria-label="Fulfillment status filter">
          <option value="">All fulfillment</option>
          {['pending', 'confirmed', 'preparing', 'ready', 'collected', 'cancelled'].map((status) => (
            <option key={status} value={status}>{status.replace('_', ' ')}</option>
          ))}
        </Select>
      </div>

      {error && orders.length === 0 ? (
        <ErrorState message={error} onRetry={load} />
      ) : orders.length === 0 ? (
        <EmptyState title="No orders found" message="Orders appear here as customers check out." />
      ) : (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-card md:block">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50">
                  {['Reference', 'Customer', 'Campaign', 'Items', 'Total', 'Payment', 'Fulfillment', 'Placed'].map((header) => (
                    <th key={header} scope="col" className="px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500">{header}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {orders.map((order) => (
                  <tr
                    key={order.id}
                    className="cursor-pointer border-b border-slate-100 last:border-0 hover:bg-slate-50"
                    onClick={() => setDetail(order)}
                  >
                    <td className="px-4 py-3 font-medium text-slate-900">{order.reference}</td>
                    <td className="px-4 py-3 text-slate-600">{order.customerName}</td>
                    <td className="max-w-[160px] truncate px-4 py-3 text-slate-600">{order.campaignTitle}</td>
                    <td className="px-4 py-3 text-slate-600">{order.itemCount}</td>
                    <td className="px-4 py-3 font-medium text-slate-800">{formatRM(order.totalSen)}</td>
                    <td className="px-4 py-3">
                      <StatusBadge tone={order.paymentStatus === 'paid' ? 'success' : order.paymentStatus === 'refunded' ? 'info' : 'warning'}>
                        {order.paymentStatus.replace('_', ' ')}
                      </StatusBadge>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge tone={order.fulfillmentStatus === 'collected' ? 'success' : order.fulfillmentStatus === 'cancelled' ? 'danger' : 'neutral'}>
                        {order.fulfillmentStatus.replace('_', ' ')}
                      </StatusBadge>
                    </td>
                    <td className="px-4 py-3 text-slate-500">
                      {new Intl.DateTimeFormat('en-MY', { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Kuala_Lumpur' }).format(new Date(order.createdAt))}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <ul className="space-y-2 md:hidden">
            {orders.map((order) => (
              <li key={order.id}>
                <button
                  type="button"
                  onClick={() => setDetail(order)}
                  className="w-full rounded-lg border border-slate-200 bg-white p-4 text-left shadow-card"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-slate-900">{order.reference}</span>
                    <span className="font-semibold text-slate-800">{formatRM(order.totalSen)}</span>
                  </div>
                  <p className="mt-1 text-sm text-slate-500">{order.customerName} · {order.itemCount} items</p>
                  <div className="mt-2 flex gap-2">
                    <StatusBadge tone={order.paymentStatus === 'paid' ? 'success' : 'warning'}>{order.paymentStatus}</StatusBadge>
                    <StatusBadge tone="neutral">{order.fulfillmentStatus.replace('_', ' ')}</StatusBadge>
                  </div>
                </button>
              </li>
            ))}
          </ul>

          {pages > 1 && (
            <nav className="mt-4 flex items-center justify-center gap-1" aria-label="Pagination">
              {pageNumbers.map((index, position) => (
                <span key={index} className="flex items-center">
                  {position > 0 && index - pageNumbers[position - 1]! > 1 && <span className="px-1 text-slate-400">…</span>}
                  <Button size="sm" variant={index === page ? 'primary' : 'ghost'} onClick={() => setPage(index)} aria-current={index === page ? 'page' : undefined}>
                    {index + 1}
                  </Button>
                </span>
              ))}
            </nav>
          )}
        </>
      )}

      {/* Detail drawer */}
      <Dialog
        open={Boolean(detail)}
        onClose={() => { setDetail(null); setActionError(null) }}
        title={detail?.reference ?? ''}
        description={detail ? `${detail.customerName} · ${detail.campaignTitle}` : undefined}
        className="max-w-xl"
      >
        {detail && (
          <div className="space-y-4">
            <ul className="divide-y divide-slate-100 text-sm">
              {detail.items.map((item, index) => (
                <li key={index} className="flex items-start justify-between gap-3 py-2">
                  <div>
                    <p className="font-medium text-slate-800">{item.productName} ({item.variantName}) × {item.quantity}</p>
                    {item.customization && <p className="text-xs text-slate-500">Request: {item.customization}</p>}
                  </div>
                  <span className="text-slate-700">{formatRM(item.lineTotalSen)}</span>
                </li>
              ))}
            </ul>
            <div className="flex items-center justify-between border-t border-slate-100 pt-2 font-semibold text-slate-900">
              <span>Total</span>
              <span>{formatRM(detail.totalSen)}</span>
            </div>
            <div className="flex gap-2">
              <StatusBadge tone={detail.paymentStatus === 'paid' ? 'success' : 'warning'}>Payment: {detail.paymentStatus}</StatusBadge>
              <StatusBadge tone="neutral">Fulfillment: {detail.fulfillmentStatus.replace('_', ' ')}</StatusBadge>
            </div>
            {actionError && <p className="text-sm font-medium text-red-600">{actionError}</p>}
            <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-3">
              {availableTransitions(detail).map((step) => (
                <Button key={step.to} size="sm" variant="outline" onClick={() => act(detail, { intent: 'update-fulfillment', to: step.to })}>
                  {step.label}
                </Button>
              ))}
              {isValidPaymentTransition(detail.paymentStatus, 'paid') && (
                <Select
                  aria-label="Payment method"
                  value={payMethod}
                  onChange={(e) => setPayMethod(e.target.value as 'cash' | 'transfer' | 'qr')}
                  className="w-32"
                >
                  <option value="cash">Cash</option>
                  <option value="transfer">Transfer</option>
                  <option value="qr">QR</option>
                </Select>
              )}
              {isValidPaymentTransition(detail.paymentStatus, 'paid') && (
                <Button size="sm" onClick={() => act(detail, { intent: 'verify-payment', method: payMethod })}>
                  Verify payment
                </Button>
              )}
              {isValidFulfillmentTransition(detail.fulfillmentStatus, 'cancelled') && (
                <Button size="sm" variant="destructive" onClick={() => setCancelTarget(detail)}>
                  Cancel order
                </Button>
              )}
            </div>
            <p className="text-xs text-slate-400">
              Collection is confirmed only through the QR/code verification desk (Phase 05).
            </p>
          </div>
        )}
      </Dialog>

      {/* Cancellation confirmation */}
      <Dialog
        open={Boolean(cancelTarget)}
        onClose={() => setCancelTarget(null)}
        title="Cancel this order?"
        description={cancelTarget ? `${cancelTarget.reference} — stock will be restored exactly once.` : undefined}
        footer={
          <div className="flex w-full justify-end gap-2">
            <Button variant="outline" onClick={() => setCancelTarget(null)}>Keep order</Button>
            <Button
              variant="destructive"
              onClick={async () => {
                if (cancelTarget) await act(cancelTarget, { intent: 'cancel' })
                setCancelTarget(null)
              }}
            >
              Cancel order
            </Button>
          </div>
        }
      >
        <p className="text-sm text-slate-600">
          This restores reserved inventory and excludes the order value from gross/outstanding
          payment metrics. The action cannot be undone.
        </p>
      </Dialog>
    </div>
  )
}
