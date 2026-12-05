import { describe, expect, it } from 'vitest'
import {
  checkoutSchema,
  campaignSchema,
  productSchema,
  orderSchema,
  slugSchema,
} from '@shared/schemas'

describe('checkout schema', () => {
  const validItem = { productId: 'p1', variantId: 'v1', quantity: 2 }

  it('accepts a valid checkout payload', () => {
    const result = checkoutSchema.safeParse({
      campaignId: 'c1',
      customerName: 'Aisyah',
      customerContact: 'aisyah@example.com',
      items: [validItem],
    })
    expect(result.success).toBe(true)
  })

  it('rejects empty carts', () => {
    const result = checkoutSchema.safeParse({
      campaignId: 'c1',
      customerName: 'Aisyah',
      customerContact: 'aisyah@example.com',
      items: [],
    })
    expect(result.success).toBe(false)
  })

  it('rejects non-integer or excessive quantities', () => {
    expect(
      checkoutSchema.safeParse({ campaignId: 'c1', customerName: 'A', customerContact: '12345', items: [{ ...validItem, quantity: 1.5 }] }).success,
    ).toBe(false)
    expect(
      checkoutSchema.safeParse({ campaignId: 'c1', customerName: 'A', customerContact: '12345', items: [{ ...validItem, quantity: 200 }] }).success,
    ).toBe(false)
  })

  it('requires customer contact', () => {
    expect(
      checkoutSchema.safeParse({ campaignId: 'c1', customerName: 'A', customerContact: '', items: [validItem] }).success,
    ).toBe(false)
  })
})

describe('campaign & product schemas', () => {
  it('enforces slug format', () => {
    expect(slugSchema.safeParse('navaratna-canteen-day').success).toBe(true)
    expect(slugSchema.safeParse('Bad Slug!').success).toBe(false)
    expect(slugSchema.safeParse('-leading').success).toBe(false)
  })

  it('requires at least one product variant', () => {
    const base = {
      id: 'p1',
      organizationId: 'o1',
      campaignId: 'c1',
      name: 'Nasi Lemak',
      variants: [],
      createdAt: 1,
    }
    expect(productSchema.safeParse(base).success).toBe(false)
    expect(
      productSchema.safeParse({ ...base, variants: [{ id: 'v1', name: 'Regular', priceSen: 500 }] }).success,
    ).toBe(true)
  })

  it('rejects fractional prices', () => {
    const result = productSchema.safeParse({
      id: 'p1',
      organizationId: 'o1',
      campaignId: 'c1',
      name: 'Nasi Lemak',
      variants: [{ id: 'v1', name: 'Regular', priceSen: 5.5 }],
      createdAt: 1,
    })
    expect(result.success).toBe(false)
  })

  it('validates campaign status enum', () => {
    const base = { id: 'c1', organizationId: 'o1', slug: 'sale', title: 'Sale', createdAt: 1 }
    expect(campaignSchema.safeParse({ ...base, status: 'published' }).success).toBe(true)
    expect(campaignSchema.safeParse({ ...base, status: 'live' }).success).toBe(false)
  })
})

describe('order schema', () => {
  const validOrder = {
    id: 'o1',
    reference: 'CF-AIU-0142',
    organizationId: 'org1',
    campaignId: 'c1',
    trackingToken: 'tok_abcdefghijklmnopqrstuvwxyz123456',
    customerName: 'Wei Ming',
    customerContact: '0123456789',
    items: [
      {
        productId: 'p1',
        variantId: 'v1',
        productName: 'Iced Tea',
        variantName: 'Large',
        quantity: 2,
        lineTotalSen: 900,
      },
    ],
    totalSen: 900,
    paymentStatus: 'unpaid',
    fulfillmentStatus: 'awaiting_preparation',
    createdAt: 1,
  }

  it('accepts a valid order', () => {
    expect(orderSchema.safeParse(validOrder).success).toBe(true)
  })

  it('separates payment and fulfillment status', () => {
    expect(orderSchema.safeParse({ ...validOrder, paymentStatus: 'paid', fulfillmentStatus: 'preparing' }).success).toBe(true)
    expect(orderSchema.safeParse({ ...validOrder, fulfillmentStatus: 'delivered' }).success).toBe(false)
  })

  it('requires a sufficiently long tracking token', () => {
    expect(orderSchema.safeParse({ ...validOrder, trackingToken: 'short' }).success).toBe(false)
  })
})
