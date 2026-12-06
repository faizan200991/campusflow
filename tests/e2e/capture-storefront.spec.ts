/**
 * Final submission screenshot capture — Phase 1: Public storefront flows.
 * Captures the complete student journey at desktop (1440x900) resolution.
 */
import { test } from '@playwright/test'

const BASE = 'https://campusflow-ten-gules.vercel.app'
const OUT = 'CampusFlow_Final_Screenshots/01_Public_Storefront'

async function shot(page, name) {
  await page.waitForTimeout(600) // settle fonts/images
  await page.screenshot({ path: `${OUT}/${name}.png` })
  console.log('captured:', name)
}

test('capture full storefront journey', async ({ page }) => {
  fs.mkdirSync(OUT, { recursive: true })
  await page.setViewportSize({ width: 1440, height: 900 })

  // 1. Homepage with hero + populated campaigns
  await page.goto(BASE + '/')
  await page.waitForTimeout(4000)
  await shot(page, '01_Homepage_Desktop')

  // 2. Campaign directory
  await page.goto(BASE + '/campaigns')
  await page.waitForTimeout(3000)
  await shot(page, '02_Campaign_Directory')

  // 3. Campaign storefront (first showcase campaign)
  const link = page.locator('a', { hasText: /Showcase/ }).first()
  await link.click()
  await page.waitForTimeout(3500)
  await shot(page, '03_Campaign_Storefront')
  const storeUrl = page.url()

  // 4. Product selection with variant + customization
  const productCard = page.locator('main button').filter({ hasText: /RM/ }).first()
  await productCard.click()
  await page.waitForTimeout(1500)
  // Increase quantity and add customization if the field exists
  const qty = page.locator('#quantity-input')
  if (await qty.count()) {
    await qty.fill('2')
  }
  const cust = page.locator('#customization-input')
  if (await cust.count()) {
    await cust.fill('Extra sambal, less ice please')
    await page.waitForTimeout(400)
  }
  await shot(page, '04_Product_Selection_Variants')

  // 5. Add to cart → cart drawer
  await page.getByRole('button', { name: /Add to cart/i }).click()
  await page.waitForTimeout(1200)
  await page.getByRole('button', { name: /Open cart/i }).click()
  await page.waitForTimeout(1000)
  await shot(page, '05_Shopping_Cart')

  // 6. Guest checkout form
  await page.getByRole('link', { name: 'Checkout' }).click()
  await page.waitForTimeout(2000)
  await page.getByLabel('Name (for collection) *').fill('Screenshot Test Buyer')
  await page.waitForTimeout(400)
  await shot(page, '06_Guest_Checkout')

  // 7. Confirm order → confirmation with reference + QR
  await page.getByRole('button', { name: /Confirm order/i }).click()
  await page.waitForSelector('text=Order placed', { timeout: 25_000 })
  await page.waitForTimeout(1500)
  await shot(page, '07_Order_Confirmation_QR')

  // 8. Order tracking page
  const trackLink = page.getByRole('link', { name: /Track this order/i })
  await trackLink.click()
  await page.waitForTimeout(4000)
  await shot(page, '08_Order_Tracking_Timeline')

  // Save the tracking URL + reference for later ERP verification
  const url = page.url()
  const body = await page.locator('main').innerText()
  fs.writeFileSync('screenshots-state.json', JSON.stringify({ storeUrl, trackUrl: url, bodySnippet: body.slice(0, 400) }, null, 2))
  console.log('state saved:', url)
})
