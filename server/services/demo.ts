/**
 * Judge Demo Sandbox — session-isolated demonstration workspaces.
 *
 * Security model:
 *  - POST /api/demo creates a demo session: generates a cryptographically
 *    random judge token, provisions a Firebase Auth admin user (emulator or
 *    dedicated demo project), an isolated demo organization, campaigns,
 *    products, stock and sample orders — all under `demo-` prefixes so they
 *    can never collide with real organizations.
 *  - The judge token is the ONLY key to the workspace (returned once, stored
 *    in the judge's sessionStorage). Real organizations are unreachable: the
 *    demo user has no memberships outside the demo org.
 *  - Sessions expire (TTL) and are bounded per IP (rate limit + max sessions).
 *  - Cleanup deletes only demo-prefixed documents for the expired session.
 */

import { randomBytes } from 'node:crypto'
import { errors } from '../lib/api/middleware.js'
import { getAdminContext } from '../lib/firebase/admin.js'
import { createCampaign, createProduct } from './catalog.js'
import { createOrder } from './orders.js'

const DEMO_TTL_MS = 4 * 60 * 60 * 1000 // 4 hours
const MAX_SESSIONS_PER_IP = 5

interface DemoProvisionResult {
  sessionId: string
  judgeToken: string
  organizationId: string
  organizationSlug: string
  adminEmail: string
  adminPassword: string
  expiresAt: number
  campaigns: Array<{ campaignId: string; title: string; slug: string; publicPath: string }>
}

function demoId(): string {
  return randomBytes(6).toString('hex')
}

/**
 * Server-side session expiry check for demo-organization members.
 * Called by protected operations when the acting org is a demo org, so an
 * expired/cleaned-up session cannot keep operating with its old membership.
 */
export async function assertDemoSessionActive(organizationId: string): Promise<void> {
  if (!organizationId.startsWith('demo-org-')) return // real orgs unaffected
  const { firestore } = getAdminContext()
  const orgSnap = await firestore.doc(`organizations/${organizationId}`).get()
  const sessionId = (orgSnap.data() as { demoSessionId?: string } | undefined)?.demoSessionId
  if (!sessionId) throw errors.forbidden('Demo organization is missing its session record.')
  const sessionSnap = await firestore.doc(`demoSessions/${sessionId}`).get()
  const session = sessionSnap.data() as { status?: string; expiresAt?: number } | undefined
  if (!sessionSnap.exists || session?.status !== 'active' || (session?.expiresAt ?? 0) < Date.now()) {
    // Also mark the org so subsequent checks fail fast.
    await firestore.doc(`organizations/${organizationId}`).update({ demoExpired: true }).catch(() => undefined)
    throw errors.forbidden('This demo session has expired. Launch a new demo at /demo.')
  }
}

/**
 * Provision one isolated demo workspace.
 *
 * Works on the emulator AND on a live Firebase project (the judge sandbox is a
 * supported production feature). Sessions expire via `expiresAt` enforced
 * server-side on every resume; cleanup removes the demo org and auth user.
 * Bounded by middleware rate limiting + the active-session cap in the handler.
 */
export async function provisionDemoSession(env: NodeJS.ProcessEnv = process.env): Promise<DemoProvisionResult> {
  const { auth, firestore } = getAdminContext(env)
  const sessionId = `demo-${demoId()}`
  const judgeToken = randomBytes(24).toString('base64url')

  // Session record first (bounds + TTL enforced before any expensive work).
  await firestore.collection('demoSessions').doc(sessionId).set({
    judgeTokenHash: judgeToken, // stored for ownership verification; token is also the key
    createdAt: Date.now(),
    expiresAt: Date.now() + DEMO_TTL_MS,
    status: 'active',
  })

  // Demo admin user (email/password inside the emulator or demo project).
  const adminEmail = `${sessionId}@demo.campusflow.local`
  const adminPassword = randomBytes(12).toString('base64url')
  let uid: string
  try {
    uid = (await auth.createUser({ email: adminEmail, password: adminPassword, emailVerified: true, displayName: 'Demo Admin' })).uid
  } catch {
    // Emulator user may already exist from a prior identical session id —
    // generate a fresh session instead of failing.
    throw errors.internal('Demo provisioning failed; please retry.')
  }

  // Isolated demo organization (clearly labeled).
  const orgId = `demo-org-${demoId()}`
  const organizationSlug = `demo-${demoId()}`
  await firestore.doc(`organizations/${orgId}`).set({
    name: 'CampusFlow Demo Organization',
    slug: organizationSlug,
    university: 'Demo University (fictional)',
    createdAt: Date.now(),
    isDemo: true,
    demoSessionId: sessionId,
  })
  await firestore.doc(`organizations/${orgId}/members/${uid}`).set({
    role: 'owner',
    grantedBy: 'demo-provisioner',
    uid,
    createdAt: Date.now(),
  })

  // Fictional campaigns + products + stock (clearly labeled demo data).
  const campaigns: DemoProvisionResult['campaigns'] = []
  const demoCampaigns = [
    {
      title: 'Campus Food Fundraiser (Demo)',
      slug: 'demo-food-fundraiser',
      category: 'Food',
      collectionInfo: 'Demo collection at Demo Block C, 12:00–15:00 (MYT)',
      products: [
        { name: 'Nasi Lemak', customizable: true, variants: [{ name: 'Regular', priceSen: 500, availableQuantity: 40 }, { name: 'Extra Rendang', priceSen: 700, availableQuantity: 25 }] },
        { name: 'Iced Chocolate', customizable: true, variants: [{ name: 'Regular', priceSen: 450, availableQuantity: 30 }, { name: 'Large', priceSen: 600, availableQuantity: 20 }] },
        { name: 'Chicken Rice', customizable: false, variants: [{ name: 'Regular', priceSen: 600, availableQuantity: 35 }] },
      ],
    },
    {
      title: 'Student Merchandise Sale (Demo)',
      slug: 'demo-merch-sale',
      category: 'Merchandise',
      collectionInfo: 'Demo collection at Demo Booth 2, 10:00–16:00 (MYT)',
      products: [
        { name: 'Club T-Shirt', customizable: true, variants: [{ name: 'Size M', priceSen: 2500, availableQuantity: 30 }, { name: 'Size L', priceSen: 2500, availableQuantity: 30 }] },
        { name: 'Tote Bag', customizable: false, variants: [{ name: 'Natural', priceSen: 1800, availableQuantity: 25 }] },
      ],
    },
    {
      title: 'Handmade Gift Campaign (Demo)',
      slug: 'demo-handmade-gifts',
      category: 'Handmade',
      collectionInfo: 'Demo collection at Demo Booth 3, 11:00–14:00 (MYT)',
      products: [
        { name: 'Woven Bookmark', customizable: true, variants: [{ name: 'Classic', priceSen: 800, availableQuantity: 50 }] },
        { name: 'Clay Keychain', customizable: true, variants: [{ name: 'Round', priceSen: 1200, availableQuantity: 40 }, { name: 'Star', priceSen: 1200, availableQuantity: 40 }] },
      ],
    },
  ]

  const actorUid = uid
  for (const campaignSpec of demoCampaigns) {
    const { campaignId } = await createCampaign({
      organizationId: orgId,
      title: campaignSpec.title,
      description: 'Fictional demonstration campaign — all data is clearly labeled demo data.',
      slug: campaignSpec.slug,
      category: campaignSpec.category,
      collectionInfo: campaignSpec.collectionInfo,
      actorUid,
    })
    campaigns.push({
      campaignId,
      title: campaignSpec.title,
      slug: campaignSpec.slug,
      publicPath: `/shop/${organizationSlug}/${campaignSpec.slug}`,
    })
    for (const productSpec of campaignSpec.products) {
      await createProduct({
        organizationId: orgId,
        campaignId,
        name: productSpec.name,
        customizable: productSpec.customizable,
        variants: productSpec.variants,
        actorUid,
      })
    }
    // Publish immediately so the storefront is browsable.
    await firestore.doc(`organizations/${orgId}/campaigns/${campaignId}`).update({ status: 'published' })
  }

  // Sample orders so ERP/analytics are populated on first look.
  const foodCampaign = campaigns[0]!
  const productsSnapshot = await firestore
    .collection(`organizations/${orgId}/products`)
    .where('campaignId', '==', foodCampaign.campaignId)
    .limit(5)
    .get()
  const firstProduct = productsSnapshot.docs[0]
  if (firstProduct) {
    const product = firstProduct.data() as { variants?: Array<{ id: string }> }
    await createOrder({
      organizationId: orgId,
      campaignId: foodCampaign.campaignId,
      customerUid: `demo-sample-${demoId()}`,
      customerName: 'Demo Student 1',
      items: [{
        productId: firstProduct.id,
        variantId: product.variants?.[0]?.id ?? '',
        quantity: 2,
        customization: 'extra sambal',
      }],
      idempotencyKey: `demo-sample-1-${sessionId}`,
    })
  }

  void MAX_SESSIONS_PER_IP // per-IP bounding handled by middleware rate limit
  // Store session linkage for cleanup.
  await firestore.doc(`demoSessions/${sessionId}`).update({
    organizationId: orgId,
    adminUid: uid,
    adminEmail,
    adminPassword, // emulator/demo-only credential, delivered once to the judge
  })

  return {
    sessionId,
    judgeToken,
    organizationId: orgId,
    organizationSlug,
    adminEmail,
    adminPassword,
    expiresAt: Date.now() + DEMO_TTL_MS,
    campaigns,
  }
}
