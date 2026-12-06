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

  // Discover memberships. Memberships are written by trusted provisioning only.
  // Primary lookup: collectionGroup query (requires the deployed index).
  // Fallback: bounded scan of organizations checking members/{uid} directly —
  // keeps /api/auth/context working if the index is missing/not yet deployed.
  const memberships: MembershipContext[] = []

  try {
    const membershipSnapshots = await firestore
      .collectionGroup('members')
      .where('uid', '==', uid)
      .get()
    await collectMemberships(membershipSnapshots.docs, memberships)
  } catch {
    // Index missing/not deployed yet — bounded direct scan (≤200 orgs), parallel.
    const orgsSnapshot = await firestore.collection('organizations').limit(200).get()
    const checks = orgsSnapshot.docs.map((orgDoc) =>
      orgDoc.ref.collection('members').doc(uid).get().then((m) => (m.exists ? [m] : [])),
    )
    const found = await Promise.all(checks)
    await collectMemberships(found.flat(), memberships)
  }

  return { uid, email, isAnonymous, memberships }
}

async function collectMemberships(
  docs: Array<{ ref: { parent: { parent?: { id?: string } | null } }; get: (field: string) => unknown }>,
  memberships: MembershipContext[],
): Promise<void> {
  const { firestore } = getAdminContext()
  await Promise.all(
    docs.map(async (doc) => {
      const organizationId = doc.ref.parent?.parent?.id
      if (!organizationId) return
      const role = doc.get('role')
      if (role !== 'owner' && role !== 'manager' && role !== 'staff') return
      const orgSnap = await firestore.doc(`organizations/${organizationId}`).get()
      if (!orgSnap.exists) return
      const org = orgSnap.data() as { name?: string; slug?: string; university?: string | null }
      memberships.push({
        organizationId,
        organizationName: org.name ?? 'Organization',
        organizationSlug: org.slug ?? '',
        university: org.university ?? null,
        role,
      })
    }),
  )
}

export { findMembership }
