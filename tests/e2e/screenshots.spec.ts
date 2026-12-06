/**
 * Submission screenshot capture — desktop (1440px) and mobile (390px)
 * against the LIVE deployed application.
 */
import { test, expect } from '@playwright/test'
import fs from 'node:fs'

const BASE = 'https://campusflow-ten-gules.vercel.app'
const OUT = 'screenshots'

async function shot(page, name) {
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: false })
  console.log('captured:', name)
}

test('capture storefront screenshots', async ({ page }) => {
  fs.mkdirSync(OUT, { recursive: true })

  // Desktop pass
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(BASE + '/')
  await page.waitForTimeout(3500)
  await shot(page, 'desktop-01-home')

  await page.goto(BASE + '/campaigns')
  await page.waitForTimeout(2500)
  await shot(page, 'desktop-02-campaigns')

  // Open the first showcase campaign storefront
  const link = page.locator('a', { hasText: /Showcase/ }).first()
  if (await link.count()) {
    await link.click()
    await page.waitForTimeout(3000)
    await shot(page, 'desktop-03-storefront')
    // Product dialog
    const product = page.locator('main button').filter({ hasText: /.+/ }).first()
    const dialogBtn = page.locator('main button:visible')
    // Click a product card (buttons with product names)
    const card = page.locator('main > section button').nth(0)
    if (await card.count()) {
      await card.click()
      await page.waitForTimeout(1200)
      await shot(page, 'desktop-04-product-dialog')
      await page.keyboard.press('Escape')
    }
  }

  await page.goto(BASE + '/order/track')
  await page.waitForTimeout(1500)
  await shot(page, 'desktop-05-track-lookup')

  await page.goto(BASE + '/login')
  await page.waitForTimeout(2000)
  await shot(page, 'desktop-06-login')

  await page.goto(BASE + '/demo')
  await page.waitForTimeout(2500)
  await shot(page, 'desktop-07-demo')

  // Mobile pass
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(BASE + '/')
  await page.waitForTimeout(3000)
  await shot(page, 'mobile-01-home')

  await page.goto(BASE + '/campaigns')
  await page.waitForTimeout(2500)
  await shot(page, 'mobile-02-campaigns')

  const mlink = page.locator('a', { hasText: /Showcase/ }).first()
  if (await mlink.count()) {
    await mlink.click()
    await page.waitForTimeout(3000)
    await shot(page, 'mobile-03-storefront')
  }

  await page.goto(BASE + '/order/track')
  await page.waitForTimeout(1500)
  await shot(page, 'mobile-04-track')
})

test('capture ERP screenshots via demo sandbox', async ({ page }) => {
  fs.mkdirSync(OUT, { recursive: true })

  // Launch demo workspace (production sandbox) → auto sign-in
  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto(BASE + '/demo')
  await page.waitForTimeout(2000)
  const launch = page.getByRole('button', { name: /Launch demo workspace/i })
  await launch.click()
  await page.waitForURL('**/demo/admin', { timeout: 60_000 })
  await page.waitForTimeout(1500)
  await shot(page, 'desktop-erp-01-demo-landing')

  // Overview
  await page.goto(BASE + '/admin/overview')
  await page.waitForTimeout(4000)
  await shot(page, 'desktop-erp-02-overview')

  // Campaigns
  await page.goto(BASE + '/admin/campaigns')
  await page.waitForTimeout(3000)
  await shot(page, 'desktop-erp-03-campaigns')

  // Orders
  await page.goto(BASE + '/admin/orders')
  await page.waitForTimeout(3500)
  await shot(page, 'desktop-erp-04-orders')

  // Fulfillment
  await page.goto(BASE + '/admin/fulfillment')
  await page.waitForTimeout(3500)
  await shot(page, 'desktop-erp-05-fulfillment')

  // Analytics
  await page.goto(BASE + '/admin/analytics')
  await page.waitForTimeout(4000)
  await shot(page, 'desktop-erp-06-analytics')

  // Intelligence
  await page.goto(BASE + '/admin/intelligence')
  await page.waitForTimeout(3000)
  await shot(page, 'desktop-erp-07-intelligence')

  // Mobile ERP overview
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto(BASE + '/admin/overview')
  await page.waitForTimeout(4000)
  await shot(page, 'mobile-erp-01-overview')
})
