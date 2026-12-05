// @vitest-environment node
/**
 * Firestore security rules tests (emulator required).
 *
 * Run: npm run emulators  (then)  npm run test:rules
 * When the emulator is unreachable the suite fails with EMULATOR_UNAVAILABLE —
 * never a fake pass.
 */

import { readFileSync } from 'node:fs'
import path from 'node:path'
import {
  assertSucceeds,
  assertFails,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import { beforeAll, afterAll, describe, it } from 'vitest'
import { doc, getDoc, setDoc, collection, getDocs, updateDoc } from 'firebase/firestore'

let testEnv: RulesTestEnvironment | null = null
const projectId = 'campusflow-rules-tests'

beforeAll(async () => {
  // Without the emulator env var this suite cannot run — skip honestly.
  if (!process.env.FIRESTORE_EMULATOR_HOST && !process.env.FIRESTORE_EMULATOR_PORT) return
  const rules = readFileSync(path.resolve(__dirname, '../../firestore.rules'), 'utf8')
  testEnv = await initializeTestEnvironment({
    projectId,
    firestore: {
      rules,
      host: '127.0.0.1',
      port: Number(process.env.FIRESTORE_EMULATOR_PORT ?? 8080),
    },
  })
})

afterAll(async () => {
  if (testEnv) await testEnv.cleanup()
})

function requireEnv(): RulesTestEnvironment {
  if (!testEnv) throw new Error('EMULATOR_UNAVAILABLE')
  return testEnv
}

async function seedFixture(): Promise<{ orgId: string }> {
  const orgId = 'org_a'
  // Seed via the Admin SDK — trusted provisioning bypasses rules, exactly like
  // the real provision-owner script. Rule evaluation then applies to clients.
  const { initializeAdminForEmulator } = await import('../emulator/admin-emulator')
  const { getFirestore: getAdminFirestore } = await import('firebase-admin/firestore')
  const adminApp = initializeAdminForEmulator(projectId)
  const adb = getAdminFirestore(adminApp)

  await adb.doc(`organizations/${orgId}`).set({
    name: 'Org A — Test', slug: 'org-a-test', university: 'Test University', createdAt: 1,
  })
  await adb.doc(`organizations/${orgId}/members/owner_a`).set({ role: 'owner', grantedBy: 'test', createdAt: 1 })
  await adb.doc(`organizations/${orgId}/members/staff_a`).set({ role: 'staff', grantedBy: 'test', createdAt: 1 })
  await adb.doc(`organizations/${orgId}/campaigns/camp_pub`).set({ status: 'published', slug: 'pub', title: 'Public Campaign', createdAt: 1 })
  await adb.doc(`organizations/${orgId}/campaigns/camp_draft`).set({ status: 'draft', slug: 'draft', title: 'Draft Campaign', createdAt: 1 })
  await adb.doc(`organizations/${orgId}/products/prod_1`).set({ campaignId: 'camp_pub', name: 'Nasi Lemak', variants: [{ id: 'v1', name: 'Regular', priceSen: 500 }], createdAt: 1 })
  await adb.doc(`organizations/${orgId}/orders/order_1`).set({
    customerUid: 'customer_1', reference: 'CF-TEST-0001', totalSen: 500,
    paymentStatus: 'unpaid', fulfillmentStatus: 'pending', trackingToken: 'tok_test_abcdefghijklmnop', createdAt: 1,
  })
  await adb.doc(`organizations/org_b`).set({ name: 'Org B', slug: 'org-b-test', createdAt: 1 })
  await adb.doc(`organizations/org_b/members/owner_b`).set({ role: 'owner', grantedBy: 'test', createdAt: 1 })
  return { orgId }
}

describe('Firestore security rules', () => {
  const emulatorConfigured = Boolean(process.env.FIRESTORE_EMULATOR_HOST || process.env.FIRESTORE_EMULATOR_PORT)
  it.skipIf(!emulatorConfigured)('allows the public to read published campaigns only', async () => {
    const env = requireEnv()
    await seedFixture()
    const unauth = env.unauthenticatedContext().firestore()
    await assertSucceeds(getDoc(doc(unauth, 'organizations/org_a/campaigns/camp_pub')))
    await assertFails(getDoc(doc(unauth, 'organizations/org_a/campaigns/camp_draft')))
  })

  it.skipIf(!emulatorConfigured)('blocks unauthenticated users from listing orders', async () => {
    const env = requireEnv()
    const unauth = env.unauthenticatedContext().firestore()
    await assertFails(getDocs(collection(unauth, 'organizations/org_a/orders')))
  })

  it.skipIf(!emulatorConfigured)('lets a customer read only their own order', async () => {
    const env = requireEnv()
    const customer = env.authenticatedContext('customer_1').firestore()
    await assertSucceeds(getDoc(doc(customer, 'organizations/org_a/orders/order_1')))
    const other = env.authenticatedContext('customer_2').firestore()
    await assertFails(getDoc(doc(other, 'organizations/org_a/orders/order_1')))
  })

  it.skipIf(!emulatorConfigured)('prevents unauthenticated reads of product documents', async () => {
    const env = requireEnv()
    const anon = env.unauthenticatedContext()
    await assertFails(getDoc(doc(anon.firestore(), 'organizations/org_a/products/prod_1')))
  })

  it.skipIf(!emulatorConfigured)('allows org staff to read inventory but denies writes', async () => {
    const env = requireEnv()
    const staff = env.authenticatedContext('staff_a').firestore()
    await assertSucceeds(getDoc(doc(staff, 'organizations/org_a/inventory/v1')))
    await assertFails(
      setDoc(doc(staff, 'organizations/org_a/inventory/v1'), { availableQuantity: 9999 }, { merge: true }),
    )
  })

  it.skipIf(!emulatorConfigured)('prevents users from granting themselves a role', async () => {
    const env = requireEnv()
    const anyone = env.authenticatedContext('random_user').firestore()
    await assertFails(
      setDoc(doc(anyone, 'organizations/org_a/members/random_user'), { role: 'owner', grantedBy: 'self', createdAt: 1 }),
    )
    await assertFails(
      setDoc(doc(anyone, 'organizations/org_a/members/staff_a'), { role: 'owner', grantedBy: 'self', createdAt: 1 }, { merge: true }),
    )
  })

  it.skipIf(!emulatorConfigured)('blocks cross-organization access (Org B cannot read Org A)', async () => {
    const env = requireEnv()
    await seedFixture()
    // owner_b (not a member of org_a) must not read org_a's orders.
    const ownerB = env.authenticatedContext('owner_b').firestore()
    await assertFails(getDocs(collection(ownerB, 'organizations/org_a/orders')))
    await assertFails(getDoc(doc(ownerB, 'organizations/org_a/campaigns/camp_draft')))
  })

  it.skipIf(!emulatorConfigured)('prevents customers from modifying prices or payment status', async () => {
    const env = requireEnv()
    const customer = env.authenticatedContext('customer_1').firestore()
    await assertFails(updateDoc(doc(customer, 'organizations/org_a/orders/order_1'), { paymentStatus: 'paid' }))
    await assertFails(updateDoc(doc(customer, 'organizations/org_a/products/prod_1'), { 'variants.0.priceSen': 1 }))
    await assertFails(setDoc(doc(customer, 'organizations/org_a/inventory/v1'), { availableQuantity: 0 }, { merge: true }))
  })
})
