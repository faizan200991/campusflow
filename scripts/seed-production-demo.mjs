/**
 * Production demo seeder — provisions a judge demo workspace on the LIVE
 * campusflow-web project (one command for the project owner).
 *
 * Same isolation guarantees as the runtime /api/demo provisioner:
 * demo-org-* prefixed organization, isDemo: true, dedicated auth user,
 * fictional labeled data. Excludes itself from public discovery.
 *
 * Usage (CMD):
 *   set FIREBASE_PROJECT_ID=campusflow-web
 *   node scripts\seed-production-demo.mjs <path-to-service-account.json>
 */

import { readFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))

// Load .env.local manually (ILMU vars etc. not needed here, but keep parity)
try {
  const envFile = readFileSync(path.join(__dirname, '..', '.env.local'), 'utf8')
  for (const line of envFile.split('\n')) {
    const match = line.match(/^([A-Z_]+)=(.*)$/)
    if (match && !process.env[match[1]]) process.env[match[1]] = match[2].trim()
  }
} catch { /* .env.local optional */ }

const keyPath = process.argv[2]
if (!keyPath) {
  console.error('Usage: node scripts\\seed-production-demo.mjs <path-to-service-account.json>')
  process.exit(1)
}

// Configure Admin SDK from the provided service account file
const serviceAccount = JSON.parse(readFileSync(keyPath, 'utf8'))
process.env.FIREBASE_PROJECT_ID = serviceAccount.project_id
process.env.GOOGLE_APPLICATION_CREDENTIALS = path.resolve(keyPath)

const { initializeApp, cert } = await import('firebase-admin/app')
const app = initializeApp({
  credential: cert(serviceAccount),
  projectId: serviceAccount.project_id,
}, 'seed-prod')

const { getAuth } = await import('firebase-admin/auth')
const { getFirestore } = await import('firebase-admin/firestore')
const auth = getAuth(app)
const db = getFirestore(app)

const ORG_ID = `demo-org-${Math.random().toString(16).slice(2, 14)}`
const ORG_SLUG = `demo-${Math.random().toString(16).slice(2, 14)}`

console.log(`Provisioning demo workspace ${ORG_ID} on project ${serviceAccount.project_id}...`)

// Admin user
const adminEmail = `demo-admin-${ORG_ID.slice(9)}@demo.campusflow.local`
const adminPassword = 'Judge-Demo-' + Math.random().toString(36).slice(2, 12)
let uid
try {
  uid = (await auth.getUserByEmail(adminEmail)).uid
} catch {
  uid = (await auth.createUser({ email: adminEmail, password: adminPassword, emailVerified: true, displayName: 'Demo Admin' })).uid
}

// Organization (isDemo: true → excluded from public discovery)
await db.doc(`organizations/${ORG_ID}`).set({
  name: 'CampusFlow Demo Organization',
  slug: ORG_SLUG,
  university: 'Demo University (fictional)',
  createdAt: Date.now(),
  isDemo: true,
  seededBy: 'seed-production-demo script',
})
await db.doc(`organizations/${ORG_ID}/members/${uid}`).set({
  role: 'owner', grantedBy: 'seed-production-demo', uid, createdAt: Date.now(),
})
console.log('Organization + owner membership created')

// Campaigns + products
const campaigns = [
  { title: 'Campus Food Fundraiser (Demo)', slug: 'demo-food-fundraiser', category: 'Food',
    collectionInfo: 'Demo collection at Demo Block C, 12:00–15:00 (MYT)',
    products: [
      { name: 'Nasi Lemak', customizable: true, variants: [{ name: 'Regular', priceSen: 500, stock: 40 }, { name: 'Extra Rendang', priceSen: 700, stock: 25 }] },
      { name: 'Iced Chocolate', customizable: true, variants: [{ name: 'Regular', priceSen: 450, stock: 30 }, { name: 'Large', priceSen: 600, stock: 20 }] },
      { name: 'Chicken Rice', customizable: false, variants: [{ name: 'Regular', priceSen: 600, stock: 35 }] },
    ] },
  { title: 'Student Merchandise Sale (Demo)', slug: 'demo-merch-sale', category: 'Merchandise',
    collectionInfo: 'Demo collection at Demo Booth 2, 10:00–16:00 (MYT)',
    products: [
      { name: 'Club T-Shirt', customizable: true, variants: [{ name: 'Size M', priceSen: 2500, stock: 30 }, { name: 'Size L', priceSen: 2500, stock: 30 }] },
      { name: 'Tote Bag', customizable: false, variants: [{ name: 'Natural', priceSen: 1800, stock: 25 }] },
    ] },
  { title: 'Handmade Gift Campaign (Demo)', slug: 'demo-handmade-gifts', category: 'Handmade',
    collectionInfo: 'Demo collection at Demo Booth 3, 11:00–14:00 (MYT)',
    products: [
      { name: 'Woven Bookmark', customizable: true, variants: [{ name: 'Classic', priceSen: 800, stock: 50 }] },
      { name: 'Clay Keychain', customizable: true, variants: [{ name: 'Round', priceSen: 1200, stock: 40 }, { name: 'Star', priceSen: 1200, stock: 40 }] },
    ] },
]

for (const spec of campaigns) {
  const campaignRef = db.collection(`organizations/${ORG_ID}/campaigns`).doc()
  await campaignRef.set({
    title: spec.title, slug: spec.slug, category: spec.category,
    description: 'Fictional demonstration campaign — all data is clearly labeled demo data.',
    collectionInfo: spec.collectionInfo, status: 'published', orderCounter: 0,
    createdBy: uid, createdAt: Date.now(), updatedAt: Date.now(),
  })
  for (const product of spec.products) {
    const productRef = db.collection(`organizations/${ORG_ID}/products`).doc()
    const variants = []
    for (const variant of product.variants) {
      const id = `v_${Math.random().toString(16).slice(2, 10)}`
      variants.push({ id, name: variant.name, priceSen: variant.priceSen })
      await db.doc(`organizations/${ORG_ID}/inventory/${id}`).set({
        productId: productRef.id, variantId: id, variantName: variant.name,
        availableQuantity: variant.stock ?? variant.availableQuantity, updatedAt: Date.now(),
      })
    }
    await productRef.set({
      campaignId: campaignRef.id, name: product.name, customizable: product.customizable,
      active: true, variants, createdBy: uid, createdAt: Date.now(), updatedAt: Date.now(),
    })
  }
  console.log(`Seeded campaign: ${spec.title}`)
}

console.log('\n=== Demo workspace ready ===')
console.log(`Storefront: https://campusflow-ten-gules.vercel.app/shop/${ORG_SLUG}/demo-food-fundraiser`)
console.log(`ERP: sign in at /login with:`)
console.log(`  email: ${adminEmail}`)
console.log(`  password: ${adminPassword}`)
console.log('\nSave these credentials — the password is shown once.')
console.log(`Org ID for cleanup: ${ORG_ID}`)
process.exit(0)
