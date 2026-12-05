/**
 * Development seed script — fictional, clearly labeled demo data only.
 *
 * Requires the Firebase emulators (npm run emulators) unless you explicitly
 * point FIREBASE_SERVICE_ACCOUNT_* at an authorized project. NEVER seeds
 * production automatically. No real personal data.
 *
 * Usage: npm run seed
 */

import { getAdminContext } from '../server/lib/firebase/admin'
import { createCampaign, createProduct } from '../server/services/catalog'

const ORG_NAME = 'Campus Entrepreneurship Society — Demo'
const ORG_SLUG = 'ces-demo'
const DEMO_EMAIL = 'demo-admin@campusflow.example'
const DEMO_PASSWORD = 'Demo-Password-123!'

async function main() {
  const { auth, firestore, emulator } = getAdminContext()
  if (!emulator) {
    console.error(
      '[seed] Refusing to seed: FIRESTORE_EMULATOR_HOST is not set. ' +
        'Start the emulators with `npm run emulators` and set FIRESTORE_EMULATOR_HOST=127.0.0.1:8080.',
    )
    process.exit(1)
  }

  console.log('[seed] Seeding demo data into the emulator…')

  // Demo admin user (emulator-only).
  let uid: string
  try {
    uid = (await auth.getUserByEmail(DEMO_EMAIL)).uid
  } catch {
    uid = (await auth.createUser({ email: DEMO_EMAIL, password: DEMO_PASSWORD, emailVerified: true })).uid
  }

  // Demo organization (idempotent by slug).
  const existing = await firestore.collection('organizations').where('slug', '==', ORG_SLUG).limit(1).get()
  let orgId: string
  if (!existing.empty) {
    orgId = existing.docs[0]!.id
    console.log(`[seed] Org exists: ${orgId}`)
  } else {
    const ref = firestore.collection('organizations').doc()
    await ref.set({ name: ORG_NAME, slug: ORG_SLUG, university: 'Demo University', createdAt: Date.now() })
    orgId = ref.id
    await firestore.doc(`organizations/${orgId}/members/${uid}`).set({
      role: 'owner',
      grantedBy: 'seed script',
      uid,
      createdAt: Date.now(),
    })
    console.log(`[seed] Created org ${orgId} with owner ${uid}`)
  }

  // Demo campaign (published so storefront rules are testable).
  let campaignId: string
  const campaignQuery = await firestore
    .collection(`organizations/${orgId}/campaigns`)
    .where('slug', '==', 'campus-food-fundraiser-demo')
    .limit(1)
    .get()
  if (!campaignQuery.empty) {
    campaignId = campaignQuery.docs[0]!.id
    console.log(`[seed] Campaign exists: ${campaignId}`)
  } else {
    const created = await createCampaign({
      organizationId: orgId,
      title: 'Campus Food Fundraiser — Demo',
      description: 'Fictional demonstration campaign. All data is clearly labeled demo data.',
      slug: 'campus-food-fundraiser-demo',
      actorUid: uid,
    })
    campaignId = created.campaignId
    await firestore.doc(`organizations/${orgId}/campaigns/${campaignId}`).update({
      status: 'published',
      category: 'Food',
      collectionInfo: 'Collection at Demo Block C, 12:00pm–3:00pm (MYT)',
    })
    console.log(`[seed] Created + published campaign ${campaignId}`)
  }

  // Demo products with variants (prices in sen) and inventory.
  const products = [
    { name: 'Nasi Lemak', variants: [{ name: 'Regular', priceSen: 500, availableQuantity: 40 }, { name: 'Extra Rendang', priceSen: 700, availableQuantity: 25 }] },
    { name: 'Chicken Rice', variants: [{ name: 'Regular', priceSen: 600, availableQuantity: 30 }] },
    { name: 'Iced Chocolate', variants: [{ name: 'Regular', priceSen: 450, availableQuantity: 50 }, { name: 'Large', priceSen: 600, availableQuantity: 35 }] },
    { name: 'Fried Noodles', variants: [{ name: 'Regular', priceSen: 550, availableQuantity: 45 }] },
  ]

  const existingProducts = await firestore
    .collection(`organizations/${orgId}/products`)
    .where('campaignId', '==', campaignId)
    .get()

  if (existingProducts.empty) {
    for (const product of products) {
      await createProduct({
        organizationId: orgId,
        campaignId,
        name: product.name,
        customizable: true,
        variants: product.variants,
        actorUid: uid,
      })
      console.log(`[seed] Created product: ${product.name}`)
    }
  } else {
    console.log('[seed] Products already exist — skipping.')
  }

  console.log('[seed] Done. Demo credentials (EMULATOR ONLY):')
  console.log(`       email: ${DEMO_EMAIL}`)
  console.log(`       password: ${DEMO_PASSWORD}`)
  process.exit(0)
}

main().catch((error) => {
  console.error('[seed] Failed:', error.message)
  process.exit(1)
})
