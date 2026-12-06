import { test } from '@playwright/test'

const BASE = 'https://campusflow-ten-gules.vercel.app'
const OUT = 'CampusFlow_Final_Screenshots/04_Mobile_Responsiveness'

async function shot(page, name) {
  await page.waitForTimeout(600)
  await page.screenshot({ path: `${OUT}/${name}.png` })
  console.log('captured:', name)
}

async function waitForData(page, timeout = 30_000) {
  try {
    await page.waitForFunction(
      () => {
        const main = document.querySelector('main')
        return Boolean(main && main.innerText.trim().length > 10 && !/^\s*Loading…?\s*$/.test(main.innerText))
      },
      { timeout },
    )
  } catch { /* proceed */ }
  await page.waitForTimeout(1000)
}

test('capture mobile storefront journey', async ({ page }) => {
  test.setTimeout(240_000)
  await page.setViewportSize({ width: 390, height: 844 })

  // 28. Mobile homepage
  await page.goto(BASE + '/')
  await waitForData(page)
  await shot(page, '28_Mobile_Homepage')

  // 29. Mobile campaign directory
  await page.goto(BASE + '/campaigns')
  await waitForData(page)
  await shot(page, '29_Mobile_Campaign_Directory')

  // 30. Mobile campaign storefront
  const link = page.locator('a', { hasText: /Showcase/ }).first()
  await link.click()
  await waitForData(page)
  await shot(page, '30_Mobile_Campaign_Storefront')

  // 31. Mobile product selection
  const card = page.locator('main button').filter({ hasText: /RM/ }).first()
  await card.click()
  await page.waitForTimeout(1500)
  const qty = page.locator('#quantity-input')
  if (await qty.count()) await qty.fill('2')
  const cust = page.locator('#customization-input')
  if (await cust.count()) await cust.fill('Extra sambal please')
  await page.waitForTimeout(400)
  await shot(page, '31_Mobile_Product_Selection')

  // 32. Mobile cart
  await page.getByRole('button', { name: /Add to cart/i }).click()
  await page.waitForTimeout(1000)
  await page.getByRole('button', { name: /Open cart/i }).click()
  await page.waitForTimeout(1000)
  await shot(page, '32_Mobile_Shopping_Cart')
  await page.getByRole('link', { name: 'Checkout' }).click()

  // 33. Mobile checkout
  await page.waitForTimeout(2000)
  await page.getByLabel('Name (for collection) *').fill('Mobile Capture Buyer')
  await page.waitForTimeout(400)
  await shot(page, '33_Mobile_Checkout')

  // 34. Mobile order confirmation
  await page.getByRole('button', { name: /Confirm order/i }).click()
  await page.waitForSelector('text=Order placed', { timeout: 30_000 })
  await page.waitForTimeout(1500)
  await shot(page, '34_Mobile_Order_Confirmation')

  // 35. Mobile order tracking
  const trackLink = page.getByRole('link', { name: /Track this order/i })
  await trackLink.click()
  await page.waitForTimeout(4000)
  await shot(page, '35_Mobile_Order_Tracking')
})
