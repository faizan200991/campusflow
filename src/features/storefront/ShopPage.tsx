import { useEffect, useMemo, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { ShoppingCart, Clock, MapPin, Minus, Plus, PackageX } from 'lucide-react'
import { fetchCampaignDetail } from './storefront-api'
import { useCart } from './CartProvider'
import { CampaignAvailability } from './CampaignAvailability'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { Label, Textarea, FieldError } from '@/components/ui/Field'
import { LoadingState } from '@/components/ui/Loading'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { formatRM } from '@shared/utils/money'
import type { PublicCampaign, PublicProduct } from '@shared/schemas/api'

function malaysiaTime(value: number | null): string | null {
  if (!value) return null
  return new Intl.DateTimeFormat('en-MY', {
    dateStyle: 'medium',
    timeStyle: 'short',
    timeZone: 'Asia/Kuala_Lumpur',
  }).format(new Date(value))
}

export function ShopPage() {
  const { organizationSlug, campaignSlug } = useParams()
  const [campaign, setCampaign] = useState<PublicCampaign | null>(null)
  const [products, setProducts] = useState<PublicProduct[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<{ message: string; code?: string } | null>(null)
  const [selected, setSelected] = useState<PublicProduct | null>(null)

  useEffect(() => {
    if (!organizationSlug || !campaignSlug) return
    setLoading(true)
    setError(null)
    fetchCampaignDetail(organizationSlug, campaignSlug)
      .then((data) => {
        setCampaign(data.campaign)
        setProducts(data.products ?? [])
      })
      .catch((err: { message?: string; code?: string }) => {
        setError({ message: err.message ?? 'Unable to load this campaign.', code: err.code })
      })
      .finally(() => setLoading(false))
  }, [organizationSlug, campaignSlug])

  if (loading) return <LoadingState label="Loading campaign…" />
  if (error) {
    return error.code === 'not_found' ? (
      <EmptyState
        title="Campaign not found"
        message="This campaign may have been closed, archived, or the link is incorrect."
        action={<Link to="/campaigns" className="text-sm font-medium text-brand-700">Browse campaigns</Link>}
      />
    ) : (
      <ErrorState message={error.message} onRetry={() => window.location.reload()} />
    )
  }
  if (!campaign) return null

  const now = Date.now()
  const notYetOpen = campaign.startsAt !== null && now < campaign.startsAt
  const closed = campaign.endsAt !== null && now > campaign.endsAt
  const orderable = !notYetOpen && !closed

  return (
    <div className="space-y-6">
      <header className="rounded-lg border border-slate-200 bg-white p-6 shadow-card">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="text-sm text-slate-500">
              {campaign.organizationName}
              {campaign.university ? ` · ${campaign.university}` : ''}
            </p>
            <h1 className="mt-1 text-xl font-semibold tracking-tight text-slate-900">{campaign.title}</h1>
            {campaign.description && <p className="mt-2 max-w-2xl text-sm text-slate-600">{campaign.description}</p>}
          </div>
          <CampaignAvailability campaign={campaign} />
        </div>
        <dl className="mt-4 flex flex-wrap gap-x-8 gap-y-2 text-sm text-slate-600">
          {campaign.endsAt && (
            <div className="flex items-center gap-1.5">
              <Clock className="h-4 w-4 text-slate-400" aria-hidden />
              <span>
                Ordering {notYetOpen ? 'opens' : 'closes'} {malaysiaTime(campaign.endsAt)} (MYT)
              </span>
            </div>
          )}
          {campaign.collectionInfo && (
            <div className="flex items-center gap-1.5">
              <MapPin className="h-4 w-4 text-slate-400" aria-hidden />
              <span>{campaign.collectionInfo}</span>
            </div>
          )}
        </dl>
        {(notYetOpen || closed) && (
          <StatusBadge tone={closed ? 'neutral' : 'info'} className="mt-3">
            {closed ? 'Ordering closed' : 'Not yet open'}
          </StatusBadge>
        )}
      </header>

      <section>
        <h2 className="mb-3 text-lg font-semibold text-slate-900">Products</h2>
        {products.length === 0 ? (
          <EmptyState title="No products listed" message="The organizers have not added products to this campaign yet." />
        ) : (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {products.map((product) => (
              <ProductCard
                key={product.productId}
                product={product}
                orderable={orderable}
                onSelect={() => setSelected(product)}
              />
            ))}
          </div>
        )}
      </section>

      {selected && (
        <ProductDialog
          product={selected}
          campaign={campaign}
          orderable={orderable}
          onClose={() => setSelected(null)}
        />
      )}
    </div>
  )
}

function ProductCard({
  product,
  orderable,
  onSelect,
}: {
  product: PublicProduct
  orderable: boolean
  onSelect: () => void
}) {
  const prices = product.variants.map((variant) => variant.priceSen)
  const minPrice = Math.min(...prices)
  const totalStock = product.variants.reduce((sum, variant) => sum + (variant.availableQuantity ?? 0), 0)
  const soldOut = totalStock === 0

  return (
    <button
      type="button"
      onClick={onSelect}
      disabled={!orderable || soldOut}
      className="flex flex-col rounded-lg border border-slate-200 bg-white p-4 text-left shadow-card transition-shadow hover:shadow-card-hover disabled:cursor-not-allowed disabled:opacity-60"
    >
      {product.imageUrl ? (
        <img
          src={product.imageUrl}
          alt={product.name}
          className="h-32 w-full rounded-md object-cover"
          loading="lazy"
        />
      ) : (
        <div className="flex h-20 items-center justify-center rounded-md bg-brand-50">
          <span className="text-xl font-bold text-brand-700/50">{product.name.charAt(0)}</span>
        </div>
      )}
      <h3 className="mt-3 font-semibold text-slate-900">{product.name}</h3>
      {product.description && <p className="mt-1 line-clamp-2 text-sm text-slate-500">{product.description}</p>}
      <div className="mt-3 flex items-center justify-between">
        <span className="font-medium text-slate-800">{formatRM(minPrice)}</span>
        {soldOut ? (
          <StatusBadge tone="danger">
            <PackageX className="mr-1 h-3 w-3" aria-hidden />
            Sold out
          </StatusBadge>
        ) : (
          <span className="text-xs text-slate-500">{totalStock} available</span>
        )}
      </div>
    </button>
  )
}

function ProductDialog({
  product,
  campaign,
  orderable,
  onClose,
}: {
  product: PublicProduct
  campaign: PublicCampaign
  orderable: boolean
  onClose: () => void
}) {
  const { addItem, campaignId: cartCampaignId } = useCart()
  const [variantId, setVariantId] = useState(product.variants[0]?.variantId ?? '')
  const [quantity, setQuantity] = useState(1)
  const [customization, setCustomization] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [crossCampaign, setCrossCampaign] = useState(false)

  const variant = useMemo(
    () => product.variants.find((candidate) => candidate.variantId === variantId) ?? product.variants[0],
    [product, variantId],
  )
  const estimated = variant ? variant.priceSen * quantity : 0
  const stock = variant?.availableQuantity ?? 0
  const soldOut = stock <= 0

  const handleAdd = () => {
    if (!variant) return
    if (quantity < 1) {
      setError('Choose at least 1 item.')
      return
    }
    if (quantity > stock) {
      setError(`Only ${stock} left in stock.`)
      return
    }
    if (product.customizable && !crossCampaign && cartCampaignId && cartCampaignId !== campaign.campaignId) {
      setCrossCampaign(true)
      return
    }
    if (cartCampaignId && cartCampaignId !== campaign.campaignId) {
      setCrossCampaign(true)
      return
    }
    addItem({
      productId: product.productId,
      variantId: variant.variantId,
      productName: product.name,
      variantName: variant.name,
      unitPriceSen: variant.priceSen,
      quantity,
      customization: customization.trim() || undefined,
      maxQuantity: stock,
      campaignId: campaign.campaignId,
      organizationId: campaign.organizationId,
    })
    onClose()
  }

  const handleReplaceAndAdd = () => {
    // Replacing the cart with this campaign's item.
    window.localStorage.setItem('campusflow.cart.replace', '1')
    addItem({
      productId: product.productId,
      variantId: variant!.variantId,
      productName: product.name,
      variantName: variant!.name,
      unitPriceSen: variant!.priceSen,
      quantity,
      customization: customization.trim() || undefined,
      maxQuantity: stock,
      campaignId: campaign.campaignId,
      organizationId: campaign.organizationId,
    })
    onClose()
  }

  return (
    <Dialog
      open
      onClose={onClose}
      title={product.name}
      description={product.description ?? undefined}
      footer={
        <div className="flex w-full items-center justify-between gap-3">
          <span className="text-sm text-slate-600">
            Estimated total <strong className="text-slate-900">{formatRM(estimated)}</strong>
          </span>
          <Button onClick={handleAdd} disabled={soldOut || !orderable}>
            <ShoppingCart className="h-4 w-4" aria-hidden />
            Add to cart
          </Button>
        </div>
      }
    >
      {crossCampaign && (
        <div className="mb-4 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">
          <p className="font-medium">Your cart already has items from another campaign.</p>
          <p className="mt-1 text-xs">
            Each checkout is for one campaign only. Replace your cart with this item, or keep
            your existing cart and order from this campaign separately.
          </p>
          <div className="mt-2 flex gap-2">
            <Button size="sm" onClick={handleReplaceAndAdd}>Replace cart</Button>
            <Button size="sm" variant="outline" onClick={() => setCrossCampaign(false)}>Keep my cart</Button>
          </div>
        </div>
      )}

      <div className="space-y-4">
        <div>
          <Label htmlFor="variant-select">Option</Label>
          <select
            id="variant-select"
            value={variantId}
            onChange={(event) => setVariantId(event.target.value)}
            className="h-10 w-full rounded-md border border-slate-300 px-3 text-sm"
          >
            {product.variants.map((candidate) => (
              <option key={candidate.variantId} value={candidate.variantId} disabled={candidate.availableQuantity === 0}>
                {candidate.name} — {formatRM(candidate.priceSen)}
                {candidate.availableQuantity === 0 ? ' (sold out)' : ''}
              </option>
            ))}
          </select>
        </div>

        <div>
          <Label htmlFor="quantity-input">Quantity</Label>
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              aria-label="Decrease quantity"
              onClick={() => setQuantity((value) => Math.max(1, value - 1))}
            >
              <Minus className="h-4 w-4" aria-hidden />
            </Button>
            <input
              id="quantity-input"
              type="number"
              min={1}
              max={stock}
              value={quantity}
              onChange={(event) => setQuantity(Math.max(1, Math.min(Number(event.target.value) || 1, stock || 1)))}
              className="h-10 w-20 rounded-md border border-slate-300 px-3 text-center text-sm"
            />
            <Button
              variant="outline"
              size="sm"
              aria-label="Increase quantity"
              onClick={() => setQuantity((value) => Math.min(stock || 1, value + 1))}
            >
              <Plus className="h-4 w-4" aria-hidden />
            </Button>
            <span className="text-xs text-slate-500">{stock} in stock</span>
          </div>
        </div>

        {product.customizable && (
          <div>
            <Label htmlFor="customization-input">Customization (optional)</Label>
            <Textarea
              id="customization-input"
              placeholder="e.g. extra spicy, less ice, gift message…"
              value={customization}
              maxLength={300}
              onChange={(event) => setCustomization(event.target.value)}
            />
          </div>
        )}

        {!orderable && (
          <p className="text-sm font-medium text-amber-700">This campaign is not accepting orders right now.</p>
        )}
        {soldOut && orderable && <p className="text-sm font-medium text-red-600">This item is sold out.</p>}
        <FieldError>{error}</FieldError>
      </div>
    </Dialog>
  )
}
