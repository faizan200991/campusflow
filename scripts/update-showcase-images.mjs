/**
 * One-shot update for the EXISTING showcase orgs on production:
 *  - isShowcase: true (visible in public discovery, labeled)
 *  - imageUrl on campaigns + products (Unsplash licensed assets)
 * Idempotent; targets only orgs with seededBy: 'seed-showcase'.
 *
 * Usage: node scripts/update-showcase-images.mjs <service-account.json>
 */
import { readFileSync } from 'node:fs'

const keyPath = process.argv[2]
if (!keyPath) {
  console.error('Usage: node scripts\\update-showcase-images.mjs <service-account.json>')
  process.exit(1)
}
const sa = JSON.parse(readFileSync(keyPath, 'utf8'))

const { initializeApp, cert } = await import('firebase-admin/app')
const app = initializeApp({ credential: cert(sa), projectId: sa.project_id }, 'showcase-update')
const { getFirestore } = await import('firebase-admin/firestore')
const db = getFirestore(app)

const U = (id) => `https://images.unsplash.com/photo-${id}?w=800&q=80&auto=format&fit=crop`
const campaignImages = {
  'spring-cultural-night': '1531058020387-3be344556be6',
  'tech-accessories': '1531346878377-a5be20888e57',
  'biz-club-snacks': '1504674900247-0877df9cc836',
  'handmade-batik': '1583863788434-e58a36330cf0',
  'food-fundraiser': '1546069901-ba9599a7e63c',
  'charity-gala': '1519671482749-fd09be7ccebf',
  'exam-survival-kit': '1482049016688-2d3e1b311543',
  'ramadan-baking': '1484723091739-30a097e8f929',
  'club-tshirt-drive': '1521572163474-6864f9cf17ab',
  'handmade-gift-set': '1544816155-12df9643f363',
  'sports-day-merch': '1512621776951-a57141f2eefd',
  'coding-workshop': '1567620905732-2d1ec7ab7445',
  'charity-bake-sale': '1555939594-58d7cb561ad1',
  'art-prints': '1519671482749-fd09be7ccebf',
  'healthy-lunch-box': '1512621776951-a57141f2eefd',
  'cultural-workshop-pass': '1531058020387-3be344556be6',
  'book-swap': '1482049016688-2d3e1b311543',
  'logo-merch-preorder': '1521572163474-6864f9cf17ab',
}
const productImages = {
  'Nasi Lemak': '1546069901-ba9599a7e63c', 'Iced Chocolate': '1567620905732-2d1ec7ab7445',
  'Chicken Rice': '1565299624946-b28f40a0ae38', 'Fried Noodles': '1555939594-58d7cb561ad1',
  'Mee Goreng': '1555939594-58d7cb561ad1', 'Teh Ais': '1544145945-f90425340c7e',
  'Granola Pack': '1482049016688-2d3e1b311543', 'Iced Coffee Kit': '1517705008128-361805f42e86',
  'Trail Mix Pack': '1536599018102-cf2556bc8ebe', 'Energy Bars': '1517836357460-dfa625486f68',
  'Batik Pouch': '1583863788434-e58a36330cf0', 'Batik Notebook': '1531346878377-a5be20888e57',
  'Keychain Set': '1531346878377-a5be20888e57', 'Scarf': '1583863788434-e58a36330cf0',
  'Tote (Batik)': '1583863788434-e58a36330cf0', 'Club T-Shirt': '1521572163474-6864f9cf17ab',
  'Tote Bag': '1521572163474-6864f9cf17ab', 'Standard Entry': '1531058020387-3be344556be6',
  'Student Entry': '1531058020387-3be344556be6', 'Family Pack': '1531058020387-3be344556be6',
  'Gala Ticket': '1519671482749-fd09be7ccebf', 'Survival Kit': '1482049016688-2d3e1b311543',
  'Highlighter Set': '1482049016688-2d3e1b311543', 'Sticky Notes Bundle': '1482049016688-2d3e1b311543',
  'Kuih Raya Box': '1484723091739-30a097e8f929', 'Date Pack': '1484723091739-30a097e8f929',
  'USB-C Cable': '1531346878377-a5be20888e57', 'Laptop Stand': '1531346878377-a5be20888e57',
  'Mouse Pad': '1531346878377-a5be20888e57', 'Phone Holder': '1531346878377-a5be20888e57',
  'Charger Brick': '1531346878377-a5be20888e57', 'Sports Jersey': '1512621776951-a57141f2eefd',
  'Drawstring Bag': '1512621776951-a57141f2eefd', 'Cap': '1512621776951-a57141f2eefd',
  'Workshop Seat': '1567620905732-2d1ec7ab7445', 'Brownie Box': '1555939594-58d7cb561ad1',
  'Cookie Jar': '1555939594-58d7cb561ad1', 'Muffin Pack': '1555939594-58d7cb561ad1',
  'Campus Art Print': '1519671482749-fd09be7ccebf', 'Postcard Set': '1519671482749-fd09be7ccebf',
  'Chicken Salad Box': '1512621776951-a57141f2eefd', 'Fruit Cup': '1512621776951-a57141f2eefd',
  'Sandwich Wrap': '1512621776951-a57141f2eefd', 'Batik Workshop Pass': '1531058020387-3be344556be6',
  'Calligraphy Kit': '1531058020387-3be344556be6', 'Textbook (Used)': '1482049016688-2d3e1b311543',
  'Reference Notes': '1482049016688-2d3e1b311543', 'Sticker Pack': '1521572163474-6864f9cf17ab',
  'Lanyard': '1521572163474-6864f9cf17ab', 'Water Bottle': '1521572163474-6864f9cf17ab',
  'Gift Hamper': '1544816155-12df9643f363', 'Deluxe': '1544816155-12df9643f363',
  'Small': '1544816155-12df9643f363',
}

const orgs = (await db.collection('organizations').where('seededBy', '==', 'seed-showcase').get()).docs.map(d => d.id)
let campaignsUpdated = 0, productsUpdated = 0
for (const orgId of orgs) {
  await db.doc(`organizations/${orgId}`).update({ isShowcase: true })
  const campaigns = await db.collection(`organizations/${orgId}/campaigns`).get()
  for (const doc of campaigns.docs) {
    const slug = doc.data().slug
    const imageUrl = campaignImages[slug]
    if (imageUrl) {
      await doc.ref.update({ imageUrl: U(imageUrl) })
      campaignsUpdated++
    }
    const products = await db.collection(`organizations/${orgId}/products`).get()
    for (const p of products.docs) {
      const name = p.data().name
      const key = productImages[name] ? name : Object.keys(productImages).find(k => name && name.includes(k))
      if (key) {
        await p.ref.update({ imageUrl: U(productImages[key]) })
        productsUpdated++
      }
    }
  }
}
console.log(`Updated ${orgs.length} showcase orgs, ${campaignsUpdated} campaigns, ${productsUpdated} products with image URLs.`)
process.exit(0)
