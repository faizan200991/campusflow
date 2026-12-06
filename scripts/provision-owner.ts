/**
 * Trusted provisioning: create/refresh an organization and grant the first owner.
 *
 * Usage:
 *   npm run provision-owner -- --org-name "Campus Entrepreneurship Society — Demo" \
 *     --org-slug ces-demo --university "Demo University" --uid <FIREBASE_AUTH_UID> \
 *     [--email admin@example.com --password ...]
 *
 * If --uid is omitted and --email is provided, a Firebase Auth user is created
 * (emulator/dev only) and its UID used. Never hardcode production credentials.
 * Requires FIRESTORE_EMULATOR_HOST for emulator use, or service-account env
 * vars for an explicitly authorized project.
 */

import { readFileSync } from 'node:fs'

// Auto-load .env.local so FIREBASE_SERVICE_ACCOUNT_PATH can live there
// (CMD `set` cannot handle inline JSON).
try {
  const envFile = readFileSync(new URL('../.env.local', import.meta.url), 'utf8')
  for (const line of envFile.split(String.fromCharCode(10))) {
    const m = /^([A-Z_]+)=(.*)$/.exec(line)
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim()
  }
} catch { /* optional */ }

import { getAdminContext } from '../server/lib/firebase/admin'
import type { StaffRole } from '../shared/auth/roles'

function argValue(flag: string): string | undefined {
  const index = process.argv.indexOf(flag)
  if (index === -1) return undefined
  return process.argv[index + 1]
}

async function main() {
  const orgName = argValue('--org-name')
  const orgSlug = argValue('--org-slug')
  const university = argValue('--university') ?? null
  const uidArg = argValue('--uid')
  const email = argValue('--email')
  const password = argValue('--password')
  const role = (argValue('--role') ?? 'owner') as StaffRole

  if (!orgName || !orgSlug) {
    console.error('Usage: npm run provision-owner -- --org-name "..." --org-slug "..." [--uid <uid> | --email <email> --password <pw>]')
    process.exit(1)
  }
  if (!uidArg && !email) {
    console.error('Provide --uid <existing Firebase Auth UID> or --email (+--password) to create a dev user.')
    process.exit(1)
  }

  const { auth, firestore } = getAdminContext()

  let uid = uidArg
  if (!uid && email) {
    try {
      const existing = await auth.getUserByEmail(email)
      uid = existing.uid
      console.log(`[provision] Using existing Auth user for ${email}: ${uid}`)
    } catch {
      if (!password) {
        console.error('No existing user for that email; provide --password to create a dev user.')
        process.exit(1)
      }
      const created = await auth.createUser({ email, password, emailVerified: true, displayName: orgName })
      uid = created.uid
      console.log(`[provision] Created Auth user ${email}: ${uid}`)
    }
  }
  if (!uid) {
    console.error('Failed to resolve a UID.')
    process.exit(1)
  }

  // Idempotent org creation by slug.
  const existingOrgs = await firestore
    .collection('organizations')
    .where('slug', '==', orgSlug)
    .limit(1)
    .get()

  let orgId: string
  if (!existingOrgs.empty) {
    orgId = existingOrgs.docs[0]!.id
    console.log(`[provision] Organization "${orgName}" already exists: ${orgId}`)
  } else {
    const ref = firestore.collection('organizations').doc()
    await ref.set({
      name: orgName,
      slug: orgSlug,
      university,
      createdAt: Date.now(),
      provisionedBy: 'provision-owner script',
    })
    orgId = ref.id
    console.log(`[provision] Created organization "${orgName}": ${orgId}`)
  }

  await firestore.doc(`organizations/${orgId}/members/${uid}`).set({
    role,
    grantedBy: 'provision-owner script',
    uid,
    createdAt: Date.now(),
  })
  console.log(`[provision] Granted role "${role}" to ${uid} on ${orgId}.`)
  console.log('[provision] Done.')
  process.exit(0)
}

main().catch((error) => {
  console.error('[provision] Failed:', error.message)
  process.exit(1)
})
