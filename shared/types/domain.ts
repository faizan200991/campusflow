/**
 * CampusFlow shared domain types.
 * Single source of truth used by both frontend and server code.
 */

// ── Entities ────────────────────────────────────────────────────────────────

export type UserRole = 'owner' | 'admin' | 'treasurer' | 'volunteer'

export interface Organization {
  id: string
  name: string
  slug: string
  university?: string
  createdAt: number
}

export interface OrganizationMembership {
  id: string
  organizationId: string
  userId: string
  role: UserRole
  createdAt: number
}

export type CampaignStatus = 'draft' | 'published' | 'closed' | 'archived'

export interface Campaign {
  id: string
  organizationId: string
  slug: string
  title: string
  description?: string
  status: CampaignStatus
  startsAt?: number
  endsAt?: number
  createdAt: number
}

export interface ProductVariant {
  id: string
  name: string
  /** Unit price in Malaysian sen (integer). */
  priceSen: number
}

export interface Product {
  id: string
  organizationId: string
  campaignId: string
  name: string
  description?: string
  variants: ProductVariant[]
  customizable?: boolean
  createdAt: number
}

export interface InventoryRecord {
  id: string
  productId: string
  variantId: string
  /** Reserved units live only inside active atomic transactions. */
  availableQuantity: number
  updatedAt: number
}

// ── Orders ──────────────────────────────────────────────────────────────────

export type PaymentStatus = 'unpaid' | 'pending_verification' | 'paid' | 'refunded' | 'failed'
export type FulfillmentStatus = 'awaiting_preparation' | 'preparing' | 'ready_for_collection' | 'collected' | 'cancelled'

export interface OrderItem {
  productId: string
  variantId: string
  productName: string
  variantName: string
  quantity: number
  /** Line total in sen (unit price × quantity). */
  lineTotalSen: number
  customization?: string
}

export interface Order {
  id: string
  /** Human-readable reference shown to customers, e.g. "CF-AIU-0142". */
  reference: string
  organizationId: string
  campaignId: string
  /** Opaque token used in the public tracking URL. Not guessable. */
  trackingToken: string
  customerName: string
  customerContact: string
  items: OrderItem[]
  /** Order total in sen. */
  totalSen: number
  paymentStatus: PaymentStatus
  fulfillmentStatus: FulfillmentStatus
  collectedAt?: number
  createdAt: number
}

export interface Payment {
  id: string
  orderId: string
  method: 'cash' | 'transfer' | 'qr'
  amountSen: number
  status: PaymentStatus
  verifiedByUserId?: string
  verifiedAt?: number
  createdAt: number
}

// ── AI / Order Intelligence ─────────────────────────────────────────────────

export interface ExtractedOrderLine {
  customerAlias: string
  rawMessage: string
  matchedProductId?: string
  matchedVariantId?: string
  productName?: string
  quantity?: number
  customization?: string
  confidence: 'high' | 'medium' | 'low'
  flags: Array<'possible_duplicate' | 'ambiguous' | 'repeated_numbering' | 'amendment'>
}

export interface ImportSession {
  id: string
  organizationId: string
  campaignId: string
  status: 'parsing' | 'review' | 'approved' | 'discarded'
  extractedLines: ExtractedOrderLine[]
  createdAt: number
}

export interface AuditEvent {
  id: string
  organizationId: string
  actorUserId: string
  action: string
  targetType: string
  targetId: string
  createdAt: number
}

// ── Money contract ──────────────────────────────────────────────────────────

/** All monetary values are integers in Malaysian sen (RM 1 = 100 sen). */
export type AmountSen = number
