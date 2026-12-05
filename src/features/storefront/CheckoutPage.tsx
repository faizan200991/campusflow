import { useMemo, useRef, useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ShoppingCart, ShieldCheck, Copy, Check } from 'lucide-react'
import { useCart } from './CartProvider'
import { submitCheckout } from './storefront-api'
import { getFirebaseAuth, isFirebaseConfigured } from '@/lib/firebase/client'
import { signInAnonymously } from 'firebase/auth'
import { Button } from '@/components/ui/Button'
import { Input, Label, FieldError } from '@/components/ui/Field'
import { EmptyState } from '@/components/ui/States'
import { PageHeader } from '@/components/shared/PageHeader'
import { formatRM } from '@shared/utils/money'

export interface CheckoutResult {
  reference: string
  trackingToken: string
  collectionCredential: string
  totalSen: number
  items: Array<{ productName: string; variantName: string; quantity: number; lineTotalSen: number; customization?: string }>
}

export function CheckoutPage({ onSuccess }: { onSuccess: (result: CheckoutResult) => void }) {
  const { items, totalSen, campaignId, organizationId, updateQuantity, removeItem, clearCart } = useCart()
  const [customerName, setCustomerName] = useState('')
  const [customerContact, setCustomerContact] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const idempotencyKey = useRef(crypto.randomUUID())

  const validation = useMemo(() => {
    if (!customerName.trim()) return 'Please enter your name for collection.'
    if (customerName.trim().length > 80) return 'Name must be 80 characters or fewer.'
    if (customerContact.trim() && customerContact.trim().length > 60) return 'Contact must be 60 characters or fewer.'
    return null
  }, [customerName, customerContact])

  if (!isFirebaseConfigured) {
    return (
      <div className="mx-auto max-w-xl py-16 text-center">
        <h1 className="text-xl font-semibold text-slate-900">Checkout unavailable</h1>
        <p className="mt-2 text-sm text-slate-600">
          Firebase is not configured on this deployment. See docs/FIREBASE_SETUP.md.
        </p>
      </div>
    )
  }

  if (items.length === 0) {
    return (
      <EmptyState
        title="Your cart is empty"
        message="Browse a campaign and add some items first."
        action={<Link to="/campaigns" className="text-sm font-medium text-brand-700">Browse campaigns</Link>}
      />
    )
  }

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    const validationError = validation
    if (validationError) {
      setError(validationError)
      return
    }
    setError(null)
    setSubmitting(true)
    try {
      // Anonymous session for guest checkout (reuse an existing session safely).
      const auth = getFirebaseAuth()
      if (!auth) throw new Error('Firebase is not configured.')
      if (!auth.currentUser) {
        await signInAnonymously(auth)
      }
      const result = await submitCheckout(
        {
          intent: 'create',
          organizationId,
          campaignId,
          customerName: customerName.trim(),
          customerContact: customerContact.trim() || undefined,
          items: items.map((item) => ({
            productId: item.productId,
            variantId: item.variantId,
            quantity: item.quantity,
            ...(item.customization ? { customization: item.customization } : {}),
          })),
          idempotencyKey: idempotencyKey.current,
        },
        () => auth.currentUser!.getIdToken(),
      )
      clearCart()
      onSuccess({
        reference: result.reference,
        trackingToken: result.trackingToken,
        collectionCredential: result.collectionCredential,
        totalSen,
        items: items.map((item) => ({
          productName: item.productName,
          variantName: item.variantName,
          quantity: item.quantity,
          lineTotalSen: item.unitPriceSen * item.quantity,
          customization: item.customization,
        })),
      })
    } catch (err) {
      const code = (err as { code?: string }).code
      if (code === 'conflict') {
        setError('Stock or availability changed while you were checking out. Please review your cart and try again.')
      } else {
        setError((err as Error).message || 'Checkout failed. Please try again — your cart is kept.')
      }
      // Rotate the idempotency key so a deliberate retry is a NEW attempt;
      // automatic retries of the SAME attempt keep the original key.
      idempotencyKey.current = crypto.randomUUID()
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-3xl">
      <PageHeader title="Checkout" description="Review your order and confirm." />
      <form onSubmit={handleSubmit} className="grid gap-6 lg:grid-cols-5" noValidate>
        <section className="lg:col-span-3 space-y-4">
          <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-card">
            <h2 className="mb-3 text-sm font-semibold text-slate-900">Your details</h2>
            <div className="space-y-3">
              <div>
                <Label htmlFor="checkout-name">Name (for collection) *</Label>
                <Input
                  id="checkout-name"
                  value={customerName}
                  onChange={(event) => setCustomerName(event.target.value)}
                  maxLength={80}
                  autoComplete="name"
                  aria-invalid={Boolean(error && customerName.trim() === '')}
                  required
                />
              </div>
              <div>
                <Label htmlFor="checkout-contact">Contact (optional)</Label>
                <Input
                  id="checkout-contact"
                  value={customerContact}
                  onChange={(event) => setCustomerContact(event.target.value)}
                  maxLength={60}
                  placeholder="Phone or email — only used to coordinate collection"
                  autoComplete="email"
                />
              </div>
              <FieldError>{error}</FieldError>
            </div>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-card">
            <h2 className="mb-3 text-sm font-semibold text-slate-900">Order items</h2>
            <ul className="divide-y divide-slate-100">
              {items.map((item) => (
                <li key={item.variantId} className="flex items-center justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-slate-900">{item.productName}</p>
                    <p className="text-xs text-slate-500">
                      {item.variantName}
                      {item.customization ? ` · ${item.customization}` : ''}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="number"
                      min={1}
                      max={item.maxQuantity}
                      value={item.quantity}
                      aria-label={`Quantity for ${item.productName}`}
                      onChange={(event) => updateQuantity(item.variantId, Number(event.target.value) || 0)}
                      className="h-8 w-14 rounded-md border border-slate-300 px-2 text-center text-sm"
                    />
                    <span className="w-20 text-right text-sm text-slate-700">{formatRM(item.unitPriceSen * item.quantity)}</span>
                    <Button variant="ghost" size="sm" onClick={() => removeItem(item.variantId)} aria-label={`Remove ${item.productName}`}>
                      Remove
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <aside className="lg:col-span-2">
          <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-card lg:sticky lg:top-20">
            <h2 className="mb-3 text-sm font-semibold text-slate-900">Summary</h2>
            <div className="flex items-center justify-between text-sm text-slate-600">
              <span>Items</span>
              <span>{items.reduce((sum, item) => sum + item.quantity, 0)}</span>
            </div>
            <div className="mt-2 flex items-center justify-between border-t border-slate-100 pt-2 text-base font-semibold text-slate-900">
              <span>Total</span>
              <span>{formatRM(totalSen)}</span>
            </div>
            <div className="mt-4 rounded-md bg-slate-50 p-3 text-xs text-slate-600">
              <p className="flex items-center gap-1.5 font-medium text-slate-700">
                <ShieldCheck className="h-4 w-4 text-brand-700" aria-hidden />
                Payment on collection
              </p>
              <p className="mt-1">
                Pay the organizers directly when you collect your order. Your order is not
                marked as paid until an organizer verifies your payment.
              </p>
            </div>
            <Button type="submit" className="mt-4 w-full" loading={submitting}>
              <ShoppingCart className="h-4 w-4" aria-hidden />
              {submitting ? 'Placing order…' : 'Confirm order'}
            </Button>
            <p className="mt-2 text-center text-xs text-slate-400">
              Guest checkout — no account required.
            </p>
          </div>
        </aside>
      </form>
    </div>
  )
}

/** Confirmation state rendered after a persisted backend order. */
export function OrderConfirmationView({ result }: { result: CheckoutResult }) {
  const [copied, setCopied] = useState(false)
  return (
    <div className="mx-auto max-w-2xl py-8">
      <div className="rounded-lg border border-emerald-200 bg-white p-6 shadow-card">
        <h1 className="text-xl font-semibold text-emerald-800">Order placed ✓</h1>
        <p className="mt-1 text-sm text-slate-600">Your order has been received by the organizers.</p>
        <div className="mt-4 flex items-center gap-2 rounded-md bg-slate-50 p-3">
          <span className="text-sm text-slate-500">Order reference</span>
          <strong className="text-base tracking-wide text-slate-900">{result.reference}</strong>
          <Button
            variant="ghost"
            size="sm"
            aria-label="Copy order reference"
            onClick={async () => {
              await navigator.clipboard.writeText(result.reference)
              setCopied(true)
              setTimeout(() => setCopied(false), 1500)
            }}
          >
            {copied ? <Check className="h-4 w-4 text-emerald-700" aria-hidden /> : <Copy className="h-4 w-4" aria-hidden />}
          </Button>
        </div>

        <ul className="mt-4 divide-y divide-slate-100">
          {result.items.map((item, index) => (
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
          <span>{formatRM(result.totalSen)}</span>
        </div>

        <div className="mt-4 rounded-md border border-brand-200 bg-brand-50 p-4">
          <p className="text-sm font-medium text-brand-900">Collection code</p>
          <p className="mt-1 font-mono text-lg tracking-widest text-brand-900">{result.collectionCredential}</p>
          <p className="mt-1 text-xs text-brand-800/80">
            Show this code when collecting your order. Save it — you can also retrieve it later
            from the tracking page (keep your tracking link).
          </p>
        </div>

        <div className="mt-4 flex flex-wrap gap-3 text-sm">
          <Link
            to={`/order/${result.trackingToken}`}
            className="font-medium text-brand-700 hover:text-brand-800"
          >
            Track this order →
          </Link>
          <Link to="/" className="font-medium text-slate-600 hover:text-slate-800">
            Back to campaigns
          </Link>
        </div>
        <p className="mt-3 text-xs text-slate-400">
          Tip: bookmark your tracking link — it is the secure key to this order.
        </p>
      </div>
    </div>
  )
}
