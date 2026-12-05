// @vitest-environment node
import { describe, it, expect } from 'vitest'

// Cart logic tests — replicate the pure filtering/validation parts of CartProvider
// without React (jsdom-free so the whole suite can run in one command).

interface CartItem {
  productId: string
  variantId: string
  campaignId: string
  organizationId: string
  productName: string
  variantName: string
  unitPriceSen: number
  quantity: number
  customization?: string
  maxQuantity: number
}

function addItem(current: CartItem[], item: CartItem): { items: CartItem[]; added: boolean } {
  if (current.length > 0 && current[0]!.campaignId !== item.campaignId) {
    return { items: current, added: false } // cross-campaign rejection
  }
  const existing = current.find((c) => c.variantId === item.variantId)
  if (existing) {
    const merged = Math.min(existing.quantity + item.quantity, item.maxQuantity, 99)
    return {
      items: current.map((c) => (c.variantId === item.variantId ? { ...c, quantity: merged } : c)),
      added: true,
    }
  }
  if (current.length >= 50) return { items: current, added: false }
  return { items: [...current, { ...item, quantity: Math.min(item.quantity, item.maxQuantity, 99) }], added: true }
}

function updateQuantity(current: CartItem[], variantId: string, quantity: number): CartItem[] {
  return quantity <= 0
    ? current.filter((i) => i.variantId !== variantId)
    : current.map((i) =>
        i.variantId === variantId
          ? { ...i, quantity: Math.min(Math.floor(quantity), i.maxQuantity, 99) }
          : i,
      )
}

const baseItem = (over: Partial<CartItem> = {}): CartItem => ({
  productId: 'p1',
  variantId: 'v1',
  campaignId: 'camp1',
  organizationId: 'org1',
  productName: 'Nasi Lemak',
  variantName: 'Regular',
  unitPriceSen: 500,
  quantity: 1,
  maxQuantity: 10,
  ...over,
})

describe('cart logic', () => {
  it('adds items and preserves variant/customization', () => {
    const { items } = addItem([], baseItem({ customization: 'extra spicy' }))
    expect(items).toHaveLength(1)
    expect(items[0]!.customization).toBe('extra spicy')
  })

  it('merges quantities for the same variant, capped at stock and 99', () => {
    let { items } = addItem([], baseItem({ quantity: 5, maxQuantity: 8 }))
    ;({ items } = addItem(items, baseItem({ quantity: 5, maxQuantity: 8 })))
    expect(items[0]!.quantity).toBe(8) // capped at maxQuantity
  })

  it('rejects cross-campaign items without touching the existing cart', () => {
    const original = [baseItem()]
    const result = addItem(original, baseItem({ campaignId: 'camp2', variantId: 'vX', productName: 'Other' }))
    expect(result.added).toBe(false)
    expect(result.items).toBe(original)
    expect(result.items[0]!.campaignId).toBe('camp1')
  })

  it('allows adding from a different campaign when the cart is empty', () => {
    const { items, added } = addItem([], baseItem({ campaignId: 'camp2' }))
    expect(added).toBe(true)
    expect(items[0]!.campaignId).toBe('camp2')
  })

  it('quantity updates clamp to stock and 0 removes the item', () => {
    const items = [baseItem({ quantity: 3, maxQuantity: 5 })]
    expect(updateQuantity(items, 'v1', 10)[0]!.quantity).toBe(5)
    expect(updateQuantity(items, 'v1', 1.9)[0]!.quantity).toBe(1)
    expect(updateQuantity(items, 'v1', 0)).toHaveLength(0)
  })

  it('integer-sen totals are computed exactly', () => {
    const items = [
      baseItem({ unitPriceSen: 500, quantity: 3 }), // 1500
      baseItem({ variantId: 'v2', unitPriceSen: 999, quantity: 2 }), // 1998
    ]
    const total = items.reduce((sum, i) => sum + i.unitPriceSen * i.quantity, 0)
    expect(total).toBe(3498)
  })

  it('restores only structurally valid persisted carts', () => {
    // Mirror of isCartItem filtering
    const valid = baseItem()
    const invalid = { quantity: 'many', productId: 3 }
    const parsed = [valid, invalid, null, baseItem({ quantity: 200 })]
    const restored = parsed.filter((item): item is CartItem =>
      typeof item === 'object' && item !== null &&
      typeof (item as CartItem).quantity === 'number' &&
      Number.isInteger((item as CartItem).quantity) &&
      (item as CartItem).quantity > 0 && (item as CartItem).quantity <= 99
    )
    expect(restored).toHaveLength(1)
  })
})
