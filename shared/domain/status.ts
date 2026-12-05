/**
 * Explicit status lifecycle definitions and valid transitions.
 * Fulfillment and payment are independent dimensions.
 */

// ── Fulfillment ─────────────────────────────────────────────────────────────
// pending → confirmed → preparing → ready → collected
// pending|confirmed → cancelled
export type FulfillmentStatus = 'pending' | 'confirmed' | 'preparing' | 'ready' | 'collected' | 'cancelled'

export const FULFILLMENT_TRANSITIONS: Record<FulfillmentStatus, readonly FulfillmentStatus[]> = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['preparing', 'cancelled'],
  preparing: ['ready'],
  ready: ['collected'],
  collected: [],
  cancelled: [],
}

// ── Payment ─────────────────────────────────────────────────────────────────
// unpaid → paid (verified by owner/manager through trusted API only)
// paid → refunded (only if genuinely supported — refund is NOT implemented;
//        see docs/IMPLEMENTATION_STATUS.md. Transition defined for completeness.)
export type PaymentStatus = 'unpaid' | 'paid' | 'refunded'

export const PAYMENT_TRANSITIONS: Record<PaymentStatus, readonly PaymentStatus[]> = {
  unpaid: ['paid'],
  paid: ['refunded'],
  refunded: [],
}

export function isValidFulfillmentTransition(from: FulfillmentStatus, to: FulfillmentStatus): boolean {
  return FULFILLMENT_TRANSITIONS[from]?.includes(to) ?? false
}

export function isValidPaymentTransition(from: PaymentStatus, to: PaymentStatus): boolean {
  return PAYMENT_TRANSITIONS[from]?.includes(to) ?? false
}
