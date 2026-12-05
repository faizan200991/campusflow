import { useCallback, useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { Check, Circle, Copy, RefreshCw, QrCode } from 'lucide-react'
import { fetchTrackedOrder, regenerateCollectionCredential } from './storefront-api'
import { Button } from '@/components/ui/Button'
import { LoadingState } from '@/components/ui/Loading'
import { EmptyState } from '@/components/ui/States'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { formatRM } from '@shared/utils/money'
import type { TrackedOrder } from '@shared/schemas/api'

const FULFILLMENT_STEPS = ['pending', 'confirmed', 'preparing', 'ready', 'collected'] as const

function OrderStatusTimeline({ status }: { status: TrackedOrder['fulfillmentStatus'] }) {
  if (status === 'cancelled') {
    return <StatusBadge tone="danger">Order cancelled</StatusBadge>
  }
  const currentIndex = FULFILLMENT_STEPS.indexOf(status as (typeof FULFILLMENT_STEPS)[number])
  return (
    <ol className="flex flex-wrap items-center gap-y-2" aria-label="Fulfillment progress">
      {FULFILLMENT_STEPS.map((step, index) => {
        const done = index <= currentIndex
        const label = step === 'ready' ? 'Ready for collection' : step.charAt(0).toUpperCase() + step.slice(1)
        return (
          <li key={step} className="flex items-center">
            {index > 0 && <span className="mx-1 h-px w-4 bg-slate-300 sm:w-6" aria-hidden />}
            <span className={`flex items-center gap-1.5 text-xs ${done ? 'font-medium text-brand-800' : 'text-slate-400'}`}>
              {done ? (
                <Check className="h-3.5 w-3.5 text-brand-700" aria-hidden />
              ) : (
                <Circle className="h-3.5 w-3.5" aria-hidden />
              )}
              {label}
            </span>
          </li>
        )
      })}
    </ol>
  )
}

/** Simple deterministic QR encoding (visual placeholder rendering of the credential). */
function CollectionQRCode({ credential }: { credential: string }) {
  // The desk scans the CODE text; rendering the actual credential keeps the desk
  // verification simple and exact. Real QR rasterization arrives with Phase 05.
  return (
    <div className="flex items-center gap-3 rounded-md border border-brand-200 bg-brand-50 p-4">
      <QrCode className="h-10 w-10 text-brand-800" aria-hidden />
      <div>
        <p className="text-sm font-medium text-brand-900">Collection code</p>
        <p className="font-mono text-lg tracking-widest text-brand-900">{credential}</p>
      </div>
    </div>
  )
}

export function OrderTrackingPage() {
  const { trackingToken } = useParams()
  const [order, setOrder] = useState<TrackedOrder | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [credential, setCredential] = useState<string | null>(null)
  const [regenerating, setRegenerating] = useState(false)
  const [copied, setCopied] = useState(false)

  const load = useCallback(() => {
    if (!trackingToken || trackingToken.length < 20) {
      setError('This tracking link is not valid.')
      setLoading(false)
      return
    }
    setLoading(true)
    setError(null)
    fetchTrackedOrder(trackingToken)
      .then(setOrder)
      .catch((err: Error) => setError(err.message || 'Order not found.'))
      .finally(() => setLoading(false))
  }, [trackingToken])

  useEffect(() => {
    load()
    // Poll every 20s while visible — real backend state, no simulation.
    const interval = setInterval(() => {
      if (document.visibilityState === 'visible') load()
    }, 20_000)
    return () => clearInterval(interval)
  }, [load])

  if (loading && !order) return <LoadingState label="Loading your order…" />
  if (error && !order) {
    return (
      <EmptyState
        title="Order not available"
        message={error}
        action={<Link to="/" className="text-sm font-medium text-brand-700">Back to campaigns</Link>}
      />
    )
  }
  if (!order) return null

  return (
    <div className="mx-auto max-w-2xl space-y-4 py-4">
      <header className="rounded-lg border border-slate-200 bg-white p-6 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm text-slate-500">
              {order.organizationName} · {order.campaignTitle}
            </p>
            <div className="mt-1 flex items-center gap-2">
              <h1 className="text-xl font-semibold tracking-tight text-slate-900">{order.reference}</h1>
              <Button
                variant="ghost"
                size="sm"
                aria-label="Copy order reference"
                onClick={async () => {
                  await navigator.clipboard.writeText(order.reference)
                  setCopied(true)
                  setTimeout(() => setCopied(false), 1500)
                }}
              >
                {copied ? <Check className="h-4 w-4 text-emerald-700" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
              </Button>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <StatusBadge tone={order.paymentStatus === 'paid' ? 'success' : 'warning'}>
              Payment: {order.paymentStatus.replace('_', ' ')}
            </StatusBadge>
            <Button variant="outline" size="sm" onClick={load} aria-label="Refresh status">
              <RefreshCw className="h-4 w-4" aria-hidden />
            </Button>
          </div>
        </div>
        <div className="mt-4 border-t border-slate-100 pt-4">
          <OrderStatusTimeline status={order.fulfillmentStatus} />
        </div>
      </header>

      <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-card">
        <h2 className="mb-2 text-sm font-semibold text-slate-900">Items</h2>
        <ul className="divide-y divide-slate-100">
          {order.items.map((item, index) => (
            <li key={index} className="flex items-center justify-between py-2 text-sm">
              <span className="text-slate-700">
                {item.productName} ({item.variantName}) × {item.quantity}
                {item.customization ? ` — ${item.customization}` : ''}
              </span>
              <span className="text-slate-700">{formatRM(item.lineTotalSen)}</span>
            </li>
          ))}
        </ul>
        <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-2 font-semibold text-slate-900">
          <span>Total</span>
          <span>{formatRM(order.totalSen)}</span>
        </div>
      </section>

      {order.fulfillmentStatus !== 'collected' && order.fulfillmentStatus !== 'cancelled' && (
        credential ? (
          <CollectionQRCode credential={credential} />
        ) : (
          <section className="rounded-lg border border-slate-200 bg-white p-5 shadow-card">
            <p className="text-sm text-slate-600">
              Need your collection code again? Retrieve it securely — this requires your
              tracking link, which only you have.
            </p>
            <Button
              variant="outline"
              size="sm"
              className="mt-3"
              loading={regenerating}
              onClick={async () => {
                setRegenerating(true)
                try {
                  setCredential(await regenerateCollectionCredential(trackingToken!))
                } catch (err) {
                  setError((err as Error).message)
                } finally {
                  setRegenerating(false)
                }
              }}
            >
              Retrieve collection code
            </Button>
            {error && <p className="mt-2 text-sm text-red-600">{error}</p>}
          </section>
        )
      )}

      {order.collectedAt && (
        <p className="text-center text-sm text-slate-500">
          Collected {new Date(order.collectedAt).toLocaleString('en-MY', { timeZone: 'Asia/Kuala_Lumpur' })} (MYT)
        </p>
      )}
    </div>
  )
}
