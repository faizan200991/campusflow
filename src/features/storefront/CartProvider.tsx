import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react'
import { computeOrderTotalSen } from '@shared/utils/money'

export interface CartItem {
  productId: string
  variantId: string
  campaignId: string
  organizationId: string
  productName: string
  variantName: string
  unitPriceSen: number
  quantity: number
  customization?: string
  /** Max stock seen when the item was added — validated again server-side. */
  maxQuantity: number
}

interface CartContextValue {
  items: CartItem[]
  totalSen: number
  itemCount: number
  campaignId: string | null
  organizationId: string | null
  addItem: (item: Omit<CartItem, 'campaignId' | 'organizationId'> & { campaignId: string; organizationId: string }) => boolean
  updateQuantity: (variantId: string, quantity: number) => void
  removeItem: (variantId: string) => void
  clearCart: () => void
  replaceCart: (items: CartItem[]) => void
}

const STORAGE_KEY = 'campusflow.cart.v1'

const CartContext = createContext<CartContextValue | null>(null)

function isCartItem(value: unknown): value is CartItem {
  if (typeof value !== 'object' || value === null) return false
  const item = value as Partial<CartItem>
  return (
    typeof item.productId === 'string' &&
    typeof item.variantId === 'string' &&
    typeof item.campaignId === 'string' &&
    typeof item.organizationId === 'string' &&
    typeof item.productName === 'string' &&
    typeof item.variantName === 'string' &&
    typeof item.unitPriceSen === 'number' &&
    Number.isInteger(item.unitPriceSen) &&
    item.unitPriceSen >= 0 &&
    typeof item.quantity === 'number' &&
    Number.isInteger(item.quantity) &&
    item.quantity > 0 &&
    item.quantity <= 99 &&
    typeof item.maxQuantity === 'number'
  )
}

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY)
      if (!raw) return []
      const parsed: unknown = JSON.parse(raw)
      return Array.isArray(parsed) ? parsed.filter(isCartItem) : []
    } catch {
      return []
    }
  })

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items))
    } catch {
      // Persistence unavailable — cart stays in memory for the session.
    }
  }, [items])

  const campaignId = items[0]?.campaignId ?? null
  const organizationId = items[0]?.organizationId ?? null

  const addItem = useCallback(
    (item: Omit<CartItem, 'campaignId' | 'organizationId'> & { campaignId: string; organizationId: string }) => {
      let added = false
      setItems((current) => {
        // Cross-campaign restriction: one checkout = one campaign.
        if (current.length > 0 && current[0]?.campaignId !== item.campaignId) {
          return current
        }
        const existing = current.find((candidate) => candidate.variantId === item.variantId)
        if (existing) {
          const merged = Math.min(existing.quantity + item.quantity, item.maxQuantity, 99)
          added = merged !== existing.quantity || true
          return current.map((candidate) =>
            candidate.variantId === item.variantId ? { ...candidate, quantity: merged } : candidate,
          )
        }
        if (current.length >= 50) return current
        added = true
        return [...current, { ...item, quantity: Math.min(item.quantity, item.maxQuantity, 99) }]
      })
      return added
    },
    [],
  )

  const updateQuantity = useCallback((variantId: string, quantity: number) => {
    setItems((current) =>
      quantity <= 0
        ? current.filter((item) => item.variantId !== variantId)
        : current.map((item) =>
            item.variantId === variantId
              ? { ...item, quantity: Math.min(Math.floor(quantity), item.maxQuantity, 99) }
              : item,
          ),
    )
  }, [])

  const removeItem = useCallback((variantId: string) => {
    setItems((current) => current.filter((item) => item.variantId !== variantId))
  }, [])

  const clearCart = useCallback(() => setItems([]), [])
  const replaceCart = useCallback((next: CartItem[]) => {
    setItems(next.filter(isCartItem).slice(0, 50))
  }, [])

  const value = useMemo<CartContextValue>(
    () => ({
      items,
      totalSen: computeOrderTotalSen(items.map((item) => item.unitPriceSen * item.quantity)),
      itemCount: items.reduce((sum, item) => sum + item.quantity, 0),
      campaignId,
      organizationId,
      addItem,
      updateQuantity,
      removeItem,
      clearCart,
      replaceCart,
    }),
    [items, campaignId, organizationId, addItem, updateQuantity, removeItem, clearCart, replaceCart],
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext)
  if (!context) throw new Error('useCart must be used within CartProvider')
  return context
}
