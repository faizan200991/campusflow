/**
 * Auth/organization service — verified user context for the client.
 */

import { getAdminContext } from '../lib/firebase/admin.js'
import { findMembership } from '../lib/api/middleware.js'

export interface MembershipContext {
  organizationId: string
  organizationName: string
  organizationSlug: string
  university: string | null
  role: 'owner' | 'manager' | 'staff'
}

export async function getAuthContext(uid: string): Promise<{
  uid: string
  email: string | null
  isAnonymous: boolean
  memberships: MembershipContext[]
}> {
  const { auth, firestore } = getAdminContext()
  const user = await auth.getUser(uid)
  const email = user.email ?? null
  const isAnonymous = user.providerData.length === 0

  // Discover memberships. Memberships are written by trusted provisioning only;
  // a collectionGroup query on members filtered by our uid is the canonical lookup.
  const membershipSnapshots = await firestore
    .collectionGroup('members')
    .where('uid', '==', uid)
    .get()

  const memberships: MembershipContext[] = []
  for (const doc of membershipSnapshots.docs) {
    const organizationId = doc.ref.parent.parent?.id
    if (!organizationId) continue
    const role = doc.get('role')
    if (role !== 'owner' && role !== 'manager' && role !== 'staff') continue
    const orgSnap = await firestore.doc(`organizations/${organizationId}`).get()
    if (!orgSnap.exists) continue
    const org = orgSnap.data() as { name?: string; slug?: string; university?: string | null }
    memberships.push({
      organizationId,
      organizationName: org.name ?? 'Organization',
      organizationSlug: org.slug ?? '',
      university: org.university ?? null,
      role,
    })
  }

  return { uid, email, isAnonymous, memberships }
}

export { findMembership }
