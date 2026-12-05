import { Link } from 'react-router-dom'
import { Trash2 } from 'lucide-react'
import { useCart } from './CartProvider'
import { Button } from '@/components/ui/Button'
import { Dialog } from '@/components/ui/Dialog'
import { EmptyState } from '@/components/ui/States'
import { formatRM } from '@shared/utils/money'

/** Slide-over cart accessible from every public page. */
export function CartDrawer({ open, onClose }: { open: boolean; onClose: () => void }) {
  const { items, totalSen, updateQuantity, removeItem, clearCart } = useCart()

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Your cart"
      className="max-w-md"
      footer={
        items.length > 0 ? (
          <div className="flex w-full items-center justify-between gap-3">
            <span className="text-sm text-slate-600">
              Total <strong className="text-slate-900">{formatRM(totalSen)}</strong>
            </span>
            <Link to="/checkout" onClick={onClose}>
              <Button>Checkout</Button>
            </Link>
          </div>
        ) : null
      }
    >
      {items.length === 0 ? (
        <EmptyState
          title="Your cart is empty"
          message="Add items from a campaign to get started."
          action={
            <Link to="/campaigns" onClick={onClose} className="text-sm font-medium text-brand-700">
              Browse campaigns
            </Link>
          }
        />
      ) : (
        <div className="space-y-3">
          <ul className="divide-y divide-slate-100">
            {items.map((item) => (
              <li key={item.variantId} className="flex items-center justify-between gap-3 py-3">
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900">{item.productName}</p>
                  <p className="text-xs text-slate-500">
                    {item.variantName} · {formatRM(item.unitPriceSen)}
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
                  <button
                    type="button"
                    onClick={() => removeItem(item.variantId)}
                    aria-label={`Remove ${item.productName}`}
                    className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" aria-hidden />
                  </button>
                </div>
              </li>
            ))}
          </ul>
          <Button variant="ghost" size="sm" onClick={clearCart}>
            Clear cart
          </Button>
        </div>
      )}
    </Dialog>
  )
}
