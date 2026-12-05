import { useCallback, useEffect, useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { z } from 'zod'
import { adminGet, adminPost, AdminApiError } from './admin-api'

import { useOrganizationSession } from '@/features/auth/useOrganizationSession'
import { PageHeader } from '@/components/shared/PageHeader'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { Input, Label, Select, FieldError } from '@/components/ui/Field'
import { LoadingState } from '@/components/ui/Loading'
import { EmptyState, ErrorState } from '@/components/ui/States'
import { StatusBadge } from '@/components/ui/StatusBadge'
import { formatRM, parseRinggitToSen } from '@shared/utils/money'

const inventoryResponseSchema = z.object({
  products: z.array(
    z.object({
      id: z.string(),
      campaignId: z.string(),
      name: z.string(),
      description: z.string().nullable(),
      customizable: z.boolean(),
      variants: z.array(
        z.object({
          id: z.string(),
          name: z.string(),
          priceSen: z.number().int(),
          availableQuantity: z.number().int(),
        }),
      ),
    }),
  ),
})
type InventoryProduct = z.infer<typeof inventoryResponseSchema>['products'][number]

function downloadCsv(filename: string, rows: string[][]): void {
  const csv = rows.map((row) => row.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(',')).join('\n')
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = filename
  link.click()
  URL.revokeObjectURL(link.href)
}

export function AdminProductsPage({ inventoryMode = false }: { inventoryMode?: boolean }) {
  const { activeOrganization } = useOrganizationSession()
  const organizationId = activeOrganization?.organizationId
  const [products, setProducts] = useState<InventoryProduct[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [search, setSearch] = useState('')
  const [stockFilter, setStockFilter] = useState('')
  const [createOpen, setCreateOpen] = useState(false)
  const [adjustTarget, setAdjustTarget] = useState<InventoryProduct['variants'][number] & { productName: string } | null>(null)
  const [adjustDelta, setAdjustDelta] = useState('')
  const [adjustReason, setAdjustReason] = useState('')
  const [adjustError, setAdjustError] = useState<string | null>(null)


  // Create form
  const [form, setForm] = useState({
    campaignId: '',
    name: '',
    description: '',
    customizable: false,
    variantName: 'Regular',
    price: '',
    stock: '10',
  })
  const [formError, setFormError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [editTarget, setEditTarget] = useState<InventoryProduct | null>(null)
  const [editForm, setEditForm] = useState({
    name: '', description: '', customizable: false, active: true,
    variants: [{ name: '', price: '' }],
  })
  const [editError, setEditError] = useState<string | null>(null)
  const [editSaving, setEditSaving] = useState(false)

  const load = useCallback(() => {
    if (!organizationId) return
    setLoading(true)
    adminGet<{ products: InventoryProduct[] }>(
      `/admin/catalog?organizationId=${organizationId}&kind=products`,
      inventoryResponseSchema,
    )
      .then((data) => setProducts(data.products))
      .catch((err: Error) => setError(err.message))
      .finally(() => setLoading(false))
  }, [organizationId])

  useEffect(() => {
    load()
  }, [load])

  const campaignOptions = useMemo(
    () => Array.from(new Set(products.map((product) => product.campaignId))),
    [products],
  )

  const filtered = products
    .filter((product) => !search || product.name.toLowerCase().includes(search.toLowerCase()))
    .map((product) => ({
      ...product,
      variants: product.variants.filter((variant) => {
        if (stockFilter === 'low') return variant.availableQuantity > 0 && variant.availableQuantity <= 10
        if (stockFilter === 'out') return variant.availableQuantity === 0
        return true
      }),
    }))
    .filter((product) => product.variants.length > 0)

  const handleCreate = async () => {
    if (!organizationId) return
    setFormError(null)
    const priceSen = parseRinggitToSen(form.price)
    if (!form.name.trim()) { setFormError('Product name is required.'); return }
    if (!form.campaignId) { setFormError('Choose a campaign.'); return }
    if (priceSen === null) { setFormError('Price must be a valid MYR amount (e.g. 5.50).'); return }
    const stock = Number(form.stock)
    if (!Number.isInteger(stock) || stock < 0) { setFormError('Stock must be a non-negative whole number.'); return }
    setSubmitting(true)
    try {
      await adminPost('/products', {
        organizationId,
        campaignId: form.campaignId,
        name: form.name.trim(),
        description: form.description.trim() || undefined,
        customizable: form.customizable,
        variants: [{ name: form.variantName.trim() || 'Regular', priceSen, availableQuantity: stock }],
      }, z.object({ productId: z.string() }))
      setCreateOpen(false)
      setForm({ campaignId: '', name: '', description: '', customizable: false, variantName: 'Regular', price: '', stock: '10' })
      load()
    } catch (err) {
      setFormError(err instanceof AdminApiError ? err.message : 'Create failed.')
    } finally {
      setSubmitting(false)
    }
  }

  const openEdit = (product: InventoryProduct) => {
    setEditTarget(product)
    setEditForm({
      name: product.name,
      description: product.description ?? '',
      customizable: product.customizable,
      active: (product as InventoryProduct & { active?: boolean }).active ?? true,
      variants: product.variants.map((variant) => ({
        name: variant.name,
        price: (variant.priceSen / 100).toFixed(2),
      })),
    })
    setEditError(null)
  }

  const handleEditSave = async () => {
    if (!organizationId || !editTarget) return
    setEditError(null)
    const parsedVariants = editForm.variants.map((variant) => {
      const priceSen = parseRinggitToSen(variant.price)
      return { name: variant.name.trim(), priceSen }
    })
    if (!editForm.name.trim()) { setEditError('Product name is required.'); return }
    if (parsedVariants.some((v) => v.priceSen === null)) { setEditError('Every variant needs a valid price (e.g. 5.50).'); return }
    if (new Set(parsedVariants.map((v) => v.name.toLowerCase())).size !== parsedVariants.length) {
      setEditError('Variant names must be unique.')
      return
    }
    setEditSaving(true)
    try {
      await adminPost('/admin/edit', {
        intent: 'product',
        organizationId,
        productId: editTarget.id,
        name: editForm.name.trim(),
        description: editForm.description.trim(),
        customizable: editForm.customizable,
        active: editForm.active,
        variants: parsedVariants.map((v, index) => ({
          id: editTarget.variants[index]?.id ?? `v_${index}`,
          name: v.name,
          priceSen: v.priceSen as number,
        })),
      }, z.object({ updated: z.boolean() }))
      setEditTarget(null)
      load()
    } catch (err) {
      setEditError(err instanceof AdminApiError ? err.message : 'Save failed.')
    } finally {
      setEditSaving(false)
    }
  }

  const handleAdjust = async () => {
    if (!organizationId || !adjustTarget) return
    setAdjustError(null)
    const delta = Number(adjustDelta)
    if (!Number.isInteger(delta) || delta === 0) {
      setAdjustError('Enter a non-zero whole number (e.g. 5 or -3).')
      return
    }
    if (!adjustReason.trim()) {
      setAdjustError('A reason is required for every adjustment.')
      return
    }
    try {
      await adminPost('/admin/inventory-adjust', {
        organizationId,
        variantId: adjustTarget.id,
        delta,
        reason: adjustReason.trim(),
      }, z.object({ availableQuantity: z.number() }))
      setAdjustTarget(null)
      setAdjustDelta('')
      setAdjustReason('')
      load()
    } catch (err) {
      setAdjustError(err instanceof AdminApiError ? err.message : 'Adjustment failed.')
    }
  }

  if (!organizationId) return <EmptyState title="No organization selected" />
  if (loading && products.length === 0) return <LoadingState label="Loading products…" />

  return (
    <div>
      <PageHeader
        title={inventoryMode ? 'Inventory' : 'Products'}
        description={
          inventoryMode
            ? 'Current stock per variant. Adjustments are atomic and audited.'
            : 'Products, variants, pricing and stock for your campaigns.'
        }
        actions={
          inventoryMode ? undefined : (
            <Button onClick={() => setCreateOpen(true)} disabled={campaignOptions.length === 0}>
              Add product
            </Button>
          )
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-3">
        <div className="relative">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" aria-hidden />
          <Input type="search" placeholder="Search products…" value={search} onChange={(e) => setSearch(e.target.value)} className="w-60 pl-8" aria-label="Search products" />
        </div>
        <Select value={stockFilter} onChange={(e) => setStockFilter(e.target.value)} className="w-44" aria-label="Stock filter">
          <option value="">All stock levels</option>
          <option value="low">Low stock (≤10)</option>
          <option value="out">Sold out</option>
        </Select>
        <Button
          variant="outline"
          size="sm"
          onClick={() =>
            downloadCsv('campusflow-inventory.csv', [
              ['Product', 'Variant', 'Price (MYR)', 'Available', 'Updated'],
              ...products.flatMap((product) =>
                product.variants.map((variant) => [
                  product.name,
                  variant.name,
                  (variant.priceSen / 100).toFixed(2),
                  String(variant.availableQuantity),
                  '',
                ]),
              ),
            ])
          }
        >
          Export CSV
        </Button>
      </div>

      {error && products.length === 0 ? (
        <ErrorState message={error} onRetry={load} />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="No products"
          message={campaignOptions.length === 0 ? 'Create a campaign first, then add products to it.' : 'Add your first product to a campaign.'}
          action={campaignOptions.length > 0 ? <Button size="sm" onClick={() => setCreateOpen(true)}>Add product</Button> : undefined}
        />
      ) : (
        <div className="space-y-4">
          {filtered.map((product) => (
            <section key={product.id} className="rounded-lg border border-slate-200 bg-white shadow-card">
              <div className="border-b border-slate-100 flex items-start justify-between gap-3 px-5 py-3">
                <div>
                  <h2 className="font-semibold text-slate-900">{product.name}</h2>
                  {product.description && <p className="text-xs text-slate-500">{product.description}</p>}
                  <div className="mt-1 flex gap-2">
                    {product.customizable && <StatusBadge tone="info">Customizable</StatusBadge>}
                    {(product as InventoryProduct & { active?: boolean }).active === false && (
                      <StatusBadge tone="neutral">Inactive — hidden from storefront</StatusBadge>
                    )}
                  </div>
                </div>
                <Button size="sm" variant="outline" onClick={() => openEdit(product)}>Edit</Button>
              </div>
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/50">
                    {['Variant', 'Price', 'Available', 'Status', ''].map((header, index) => (
                      <th key={index} scope="col" className="px-5 py-2 text-xs font-semibold uppercase tracking-wide text-slate-500">{header}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {product.variants.map((variant) => (
                    <tr key={variant.id} className="border-b border-slate-50 last:border-0">
                      <td className="px-5 py-2.5 text-slate-800">{variant.name}</td>
                      <td className="px-5 py-2.5 text-slate-600">{formatRM(variant.priceSen)}</td>
                      <td className="px-5 py-2.5 font-medium text-slate-800">{variant.availableQuantity}</td>
                      <td className="px-5 py-2.5">
                        <StatusBadge tone={variant.availableQuantity === 0 ? 'danger' : variant.availableQuantity <= 10 ? 'warning' : 'success'}>
                          {variant.availableQuantity === 0 ? 'Sold out' : variant.availableQuantity <= 10 ? 'Low' : 'In stock'}
                        </StatusBadge>
                      </td>
                      <td className="px-5 py-2.5 text-right">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setAdjustTarget({ ...variant, productName: product.name })}
                        >
                          Adjust stock
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ))}
        </div>
      )}



      {/* Create product */}
      <Dialog
        open={createOpen}
        onClose={() => setCreateOpen(false)}
        title="Add product"
        description="Historical orders keep their original prices — editing products never changes past orders."
        footer={
          <div className="flex w-full justify-end gap-2">
            <Button variant="outline" onClick={() => setCreateOpen(false)}>Cancel</Button>
            <Button onClick={handleCreate} loading={submitting}>Create</Button>
          </div>
        }
      >
        <div className="space-y-3">
          <div>
            <Label htmlFor="prod-campaign">Campaign *</Label>
            <Select id="prod-campaign" value={form.campaignId} onChange={(e) => setForm({ ...form, campaignId: e.target.value })}>
              <option value="">Choose campaign…</option>
              {campaignOptions.map((id) => (
                <option key={id} value={id}>{id}</option>
              ))}
            </Select>
          </div>
          <div>
            <Label htmlFor="prod-name">Name *</Label>
            <Input id="prod-name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} maxLength={160} />
          </div>
          <div>
            <Label htmlFor="prod-desc">Description</Label>
            <Input id="prod-desc" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={2000} />
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={form.customizable} onChange={(e) => setForm({ ...form, customizable: e.target.checked })} className="h-4 w-4 rounded border-slate-300" />
            Allow custom requests (e.g. "less ice", gift message)
          </label>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <Label htmlFor="prod-variant">Variant name</Label>
              <Input id="prod-variant" value={form.variantName} onChange={(e) => setForm({ ...form, variantName: e.target.value })} />
            </div>
            <div>
              <Label htmlFor="prod-price">Price (MYR) *</Label>
              <Input id="prod-price" inputMode="decimal" value={form.price} onChange={(e) => setForm({ ...form, price: e.target.value })} placeholder="5.50" />
            </div>
            <div>
              <Label htmlFor="prod-stock">Stock *</Label>
              <Input id="prod-stock" inputMode="numeric" value={form.stock} onChange={(e) => setForm({ ...form, stock: e.target.value })} />
            </div>
          </div>
          <FieldError>{formError}</FieldError>
        </div>
      </Dialog>

      {/* Edit product */}
      <Dialog
        open={Boolean(editTarget)}
        onClose={() => setEditTarget(null)}
        title="Edit product"
        description="Historical orders keep their original prices — edits apply to future orders only."
        footer={
          <div className="flex w-full justify-end gap-2">
            <Button variant="outline" onClick={() => setEditTarget(null)}>Cancel</Button>
            <Button onClick={handleEditSave} loading={editSaving}>Save changes</Button>
          </div>
        }
      >
        <div className="space-y-3">
          <div>
            <Label htmlFor="pe-name">Name</Label>
            <Input id="pe-name" value={editForm.name} onChange={(e) => setEditForm({ ...editForm, name: e.target.value })} maxLength={160} />
          </div>
          <div>
            <Label htmlFor="pe-desc">Description</Label>
            <Input id="pe-desc" value={editForm.description} onChange={(e) => setEditForm({ ...editForm, description: e.target.value })} maxLength={2000} />
          </div>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={editForm.customizable} onChange={(e) => setEditForm({ ...editForm, customizable: e.target.checked })} className="h-4 w-4 rounded border-slate-300" />
            Allow custom requests
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={editForm.active} onChange={(e) => setEditForm({ ...editForm, active: e.target.checked })} className="h-4 w-4 rounded border-slate-300" />
            Active (visible on the storefront)
          </label>
          <div className="space-y-2">
            <Label>Variants &amp; prices</Label>
            {editForm.variants.map((variant, index) => (
              <div key={index} className="flex gap-2">
                <Input
                  aria-label={`Variant ${index + 1} name`}
                  value={variant.name}
                  onChange={(e) => setEditForm({
                    ...editForm,
                    variants: editForm.variants.map((v, i) => (i === index ? { ...v, name: e.target.value } : v)),
                  })}
                  className="flex-1"
                />
                <Input
                  aria-label={`Variant ${index + 1} price (MYR)`}
                  value={variant.price}
                  inputMode="decimal"
                  onChange={(e) => setEditForm({
                    ...editForm,
                    variants: editForm.variants.map((v, i) => (i === index ? { ...v, price: e.target.value } : v)),
                  })}
                  className="w-24"
                />
              </div>
            ))}
          </div>
          <FieldError>{editError}</FieldError>
        </div>
      </Dialog>

      {/* Adjust stock */}
      <Dialog
        open={Boolean(adjustTarget)}
        onClose={() => setAdjustTarget(null)}
        title="Adjust stock"
        description={adjustTarget ? `${adjustTarget.productName} — ${adjustTarget.name} (current: ${adjustTarget.availableQuantity})` : undefined}
        footer={
          <div className="flex w-full justify-end gap-2">
            <Button variant="outline" onClick={() => setAdjustTarget(null)}>Cancel</Button>
            <Button onClick={handleAdjust}>Apply adjustment</Button>
          </div>
        }
      >
        <div className="space-y-3">
          <div>
            <Label htmlFor="adj-delta">Change (+/−) *</Label>
            <Input id="adj-delta" inputMode="numeric" value={adjustDelta} onChange={(e) => setAdjustDelta(e.target.value)} placeholder="e.g. 10 or -4" />
          </div>
          <div>
            <Label htmlFor="adj-reason">Reason *</Label>
            <Input id="adj-reason" value={adjustReason} onChange={(e) => setAdjustReason(e.target.value)} placeholder="Restock, spoilage, correction…" maxLength={200} />
          </div>
          <p className="text-xs text-slate-400">Adjustments are recorded in an audit trail with your account.</p>
          <FieldError>{adjustError}</FieldError>
        </div>
      </Dialog>
    </div>
  )
}
