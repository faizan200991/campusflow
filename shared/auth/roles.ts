/**
 * Role and permission model shared by client, security rules and trusted API.
 *
 * Roles (supersedes the Phase 01 UserRole naming to match the Phase 02 spec):
 *   owner  — organization administration, membership management, full control
 *   manager — campaigns, products, inventory, orders, payments, analytics
 *   staff  — assigned operational tasks: order processing, preparation, collection
 *   customer — public browsing and access to own orders only
 */

export const ROLES = ['owner', 'manager', 'staff'] as const

/** Roles that grant ERP (administrative) access. */
export type StaffRole = (typeof ROLES)[number]

/** Explicit permission list. Enforced server-side and in Firestore rules. */
export type Permission =
  | 'org:manage' // settings, membership management
  | 'campaign:read' // draft/private campaign reads
  | 'campaign:write' // create, update, publish, close
  | 'product:read'
  | 'product:write'
  | 'order:read'
  | 'order:write' // status transitions (prepare, fulfil)
  | 'inventory:read'
  | 'inventory:write'
  | 'payment:read'
  | 'payment:verify' // manual verification (owner/manager)
  | 'collection:confirm'
  | 'analytics:read'
  | 'intelligence:use'

const OWNER_PERMISSIONS: Permission[] = [
  'org:manage', 'campaign:read', 'campaign:write', 'product:read', 'product:write',
  'order:read', 'order:write', 'inventory:read', 'inventory:write',
  'payment:read', 'payment:verify', 'collection:confirm', 'analytics:read', 'intelligence:use',
]

const MANAGER_PERMISSIONS: Permission[] = [
  'campaign:read', 'campaign:write', 'product:read', 'product:write',
  'order:read', 'order:write', 'inventory:read', 'inventory:write',
  'payment:read', 'payment:verify', 'collection:confirm', 'analytics:read', 'intelligence:use',
]

const STAFF_PERMISSIONS: Permission[] = [
  'campaign:read', 'product:read', 'order:read', 'order:write',
  'inventory:read', 'collection:confirm',
]

export const ROLE_PERMISSIONS: Record<StaffRole, readonly Permission[]> = {
  owner: OWNER_PERMISSIONS,
  manager: MANAGER_PERMISSIONS,
  staff: STAFF_PERMISSIONS,
}

export function roleHasPermission(role: StaffRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false
}

/** Membership document stored at organizations/{orgId}/members/{userId}. */
export interface MembershipDoc {
  role: StaffRole
  createdAt: number
  /** Set by trusted provisioning only — users can never write their own role. */
  grantedBy: string
}

export function isStaffRole(value: string): value is StaffRole {
  return (ROLES as readonly string[]).includes(value)
}
