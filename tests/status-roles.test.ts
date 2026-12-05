import { describe, expect, it } from 'vitest'
import {
  isValidFulfillmentTransition,
  isValidPaymentTransition,
} from '@shared/domain/status'
import { roleHasPermission, ROLES } from '@shared/auth/roles'

describe('status transitions', () => {
  it('defines the valid fulfillment lifecycle', () => {
    expect(isValidFulfillmentTransition('pending', 'confirmed')).toBe(true)
    expect(isValidFulfillmentTransition('confirmed', 'preparing')).toBe(true)
    expect(isValidFulfillmentTransition('preparing', 'ready')).toBe(true)
    expect(isValidFulfillmentTransition('ready', 'collected')).toBe(true)
    expect(isValidFulfillmentTransition('pending', 'cancelled')).toBe(true)
    expect(isValidFulfillmentTransition('confirmed', 'cancelled')).toBe(true)
  })

  it('rejects skipping or reversing fulfillment steps', () => {
    expect(isValidFulfillmentTransition('pending', 'ready')).toBe(false)
    expect(isValidFulfillmentTransition('pending', 'preparing')).toBe(false)
    expect(isValidFulfillmentTransition('ready', 'preparing')).toBe(false)
    expect(isValidFulfillmentTransition('collected', 'collected')).toBe(false)
    expect(isValidFulfillmentTransition('cancelled', 'confirmed')).toBe(false)
  })

  it('payment: unpaid → paid only; refunded is terminal', () => {
    expect(isValidPaymentTransition('unpaid', 'paid')).toBe(true)
    expect(isValidPaymentTransition('paid', 'refunded')).toBe(true)
    expect(isValidPaymentTransition('paid', 'unpaid')).toBe(false)
    expect(isValidPaymentTransition('refunded', 'paid')).toBe(false)
    expect(isValidPaymentTransition('unpaid', 'refunded')).toBe(false)
  })
})

describe('role permissions', () => {
  it('owner has all permissions', () => {
    expect(roleHasPermission('owner', 'org:manage')).toBe(true)
    expect(roleHasPermission('owner', 'payment:verify')).toBe(true)
    expect(roleHasPermission('owner', 'intelligence:use')).toBe(true)
  })

  it('manager has operational but not ownership permissions', () => {
    expect(roleHasPermission('manager', 'payment:verify')).toBe(true)
    expect(roleHasPermission('manager', 'inventory:write')).toBe(true)
    expect(roleHasPermission('manager', 'org:manage')).toBe(false)
  })

  it('staff has limited operational permissions', () => {
    expect(roleHasPermission('staff', 'order:write')).toBe(true)
    expect(roleHasPermission('staff', 'collection:confirm')).toBe(true)
    expect(roleHasPermission('staff', 'payment:verify')).toBe(false)
    expect(roleHasPermission('staff', 'inventory:write')).toBe(false)
    expect(roleHasPermission('staff', 'campaign:write')).toBe(false)
    expect(roleHasPermission('staff', 'org:manage')).toBe(false)
  })

  it('exposes exactly three staff roles', () => {
    expect(ROLES).toEqual(['owner', 'manager', 'staff'])
  })
})
