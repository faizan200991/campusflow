import { useEffect, useState } from 'react'
import { adminGet } from './admin-api'
import { adminOrdersResponseSchema, adminCampaignShape } from './admin-schemas'
import { useOrganizationSession } from '@/features/auth/useOrganizationSession'
import { PageHeader } from '@/components/shared/PageHeader'
import { LoadingState } from '@/components/ui/Loading'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { formatRM } from '@shared/utils/money'
import { z } from 'zod'

/** Payments queue: unpaid, non-cancelled orders awaiting verification. */
export function AdminPaymentsPage() {
  const { activeOrganization } = useOrganizationSession()
  const organizationId = activeOrganization?.organizationId
  const [unpaid, setUnpaid] = useState<{ totalSen: number; count: number; orders: Array<{ id: string; reference: string; customerName: string; totalSen: number }> }>({ totalSen: 0, count: 0, orders: [] })
  const [verified, setVerified] = useState<{ totalSen: number; count: number }>({ totalSen: 0, count: 0 })
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!organizationId) return
    setLoading(true)
    const campaignsSchema = z.object({ campaigns: z.array(adminCampaignShape.extend({ productCount: z.number() })) })
    const unpaidPromise = adminGet<z.infer<typeof adminOrdersResponseSchema>>(`/admin?organizationId=${organizationId}&paymentStatus=unpaid&limit=100`, adminOrdersResponseSchema)
    const paidPromise = adminGet<z.infer<typeof adminOrdersResponseSchema>>(`/admin?organizationId=${organizationId}&paymentStatus=paid&limit=100`, adminOrdersResponseSchema)
    const campaignsPromise = adminGet<z.infer<typeof campaignsSchema>>(`/admin/catalog?organizationId=${organizationId}`, campaignsSchema)
    Promise.all([unpaidPromise, paidPromise, campaignsPromise])
      .then(([unpaidRes, paidRes, campaignRes]) => {
        const activeIds = new Set(campaignRes.campaigns.filter((c) => c.status === 'published').map((c) => c.id))
        const unpaidOrders = unpaidRes.orders.filter((order) => order.fulfillmentStatus !== 'cancelled')
        setUnpaid({
          orders: unpaidOrders.slice(0, 20).map((order) => ({
            id: order.id,
            reference: order.reference,
            customerName: order.customerName,
            totalSen: order.totalSen,
          })),
          count: unpaidOrders.length,
          totalSen: unpaidOrders.reduce((sum, order) => sum + order.totalSen, 0),
        })
        setVerified({
          count: paidRes.orders.filter((order) => order.fulfillmentStatus !== 'cancelled' && activeIds.has(order.campaignId)).length,
          totalSen: paidRes.orders.filter((order) => order.fulfillmentStatus !== 'cancelled').reduce((sum, order) => sum + order.totalSen, 0),
        })
      })
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false))
  }, [organizationId])

  if (!organizationId) return <EmptyState title="No organization selected" />
  if (loading) return <LoadingState label="Loading payments…" />
  if (error) return <ErrorState message={error} />

  return (
    <div>
      <PageHeader
        title="Payments"
        description="Verify cash/transfer payments collected at handover. Verified ≠ bank-settled."
      />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-card">
          <p className="text-xs font-medium text-slate-500">Outstanding (non-cancelled)</p>
          <p className="mt-2 text-xl font-semibold text-slate-900">{formatRM(unpaid.totalSen)}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-card">
          <p className="text-xs font-medium text-slate-500">Unpaid orders</p>
          <p className="mt-2 text-xl font-semibold text-slate-900">{unpaid.count}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-card">
          <p className="text-xs font-medium text-slate-500">Verified value</p>
          <p className="mt-2 text-xl font-semibold text-slate-900">{formatRM(verified.totalSen)}</p>
        </div>
        <div className="rounded-lg border border-slate-200 bg-white p-4 shadow-card">
          <p className="text-xs font-medium text-slate-500">Verified orders</p>
          <p className="mt-2 text-xl font-semibold text-slate-900">{verified.count}</p>
        </div>
      </div>

      <section className="mt-6 rounded-lg border border-slate-200 bg-white shadow-card">
        <div className="border-b border-slate-100 p-5">
          <h2 className="text-sm font-semibold text-slate-900">Awaiting verification</h2>
          <p className="text-xs text-slate-500">
            Verify a payment from the Orders module (open an order → "Verify payment"). This list
            shows what needs attention.
          </p>
        </div>
        {unpaid.orders.length === 0 ? (
          <p className="p-8 text-center text-sm text-slate-500">Nothing awaiting verification.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {unpaid.orders.map((order) => (
              <li key={order.id} className="flex items-center justify-between px-5 py-3 text-sm">
                <span className="font-medium text-slate-900">{order.reference} <span className="ml-2 font-normal text-slate-500">{order.customerName}</span></span>
                <span className="font-medium text-slate-700">{formatRM(order.totalSen)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}

/** Basic settings: organization info (read-only this phase) + session info. */
export function AdminSettingsPage() {
  const { activeOrganization, memberships, signOutUser } = useOrganizationSession()
  const [loading] = useState(false)
  if (loading) return <LoadingState />
  return (
    <div className="max-w-2xl">
      <PageHeader title="Settings" description="Organization context and account." />
      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-card">
        <h2 className="text-sm font-semibold text-slate-900">Organization</h2>
        <dl className="mt-3 space-y-2 text-sm">
          <div className="flex justify-between"><dt className="text-slate-500">Name</dt><dd className="font-medium text-slate-900">{activeOrganization?.organizationName ?? '—'}</dd></div>
          <div className="flex justify-between"><dt className="text-slate-500">University</dt><dd className="text-slate-700">{activeOrganization?.university ?? '—'}</dd></div>
          <div className="flex justify-between"><dt className="text-slate-500">Your role</dt><dd><StatusBadge tone="info">{activeOrganization?.role ?? '—'}</StatusBadge></dd></div>
          <div className="flex justify-between"><dt className="text-slate-500">Storefront slug</dt><dd className="font-mono text-xs text-slate-600">/shop/{activeOrganization?.organizationSlug}/…</dd></div>
        </dl>
      </section>
      <section className="mt-4 rounded-lg border border-slate-200 bg-white p-5 shadow-card">
        <h2 className="text-sm font-semibold text-slate-900">Your memberships ({memberships.length})</h2>
        <ul className="mt-2 space-y-1.5 text-sm text-slate-600">
          {memberships.map((membership) => (
            <li key={membership.organizationId} className="flex justify-between">
              <span>{membership.organizationName}</span>
              <span className="text-xs text-slate-400">{membership.role}</span>
            </li>
          ))}
        </ul>
        <button
          type="button"
          onClick={() => signOutUser()}
          className="mt-4 text-sm font-medium text-red-700 hover:text-red-800"
        >
          Sign out
        </button>
      </section>
    </div>
  )
}
