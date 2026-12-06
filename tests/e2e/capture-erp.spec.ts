/**
 * Phase 2: ERP screenshots — login + all 11 modules with the showcase demo
 * workspace data (isolated demo admin, fictional labeled records).
 */
import { test } from '@playwright/test'

const BASE = 'https://campusflow-ten-gules.vercel.app'
const OUT = 'CampusFlow_Final_Screenshots/02_Administrator_ERP'

async function shot(page, name) {
  await page.waitForTimeout(600)
  await page.screenshot({ path: `${OUT}/${name}.png` })
  console.log('captured:', name)
}

test('capture ERP suite', async ({ page }) => {
  fs.mkdirSync(OUT, { recursive: true })
  await page.setViewportSize({ width: 1440, height: 900 })

  // 9. Administrator login page (before auth)
  await page.goto(BASE + '/login')
  await page.waitForTimeout(2000)
  await shot(page, '09_Admin_Login')

  // Launch demo sandbox → auto sign-in as demo owner
  await page.goto(BASE + '/demo')
  await page.waitForTimeout(2000)
  await page.getByRole('button', { name: /Launch demo workspace/i }).click()
  await page.waitForURL('**/demo/admin', { timeout: 60_000 })
  await page.waitForTimeout(1500)

  // 10. Overview dashboard
  await page.goto(BASE + '/admin/overview')
  await page.waitForTimeout(4500)
  await shot(page, '10_ERP_Overview')

  // 11. Campaigns management
  await page.goto(BASE + '/admin/campaigns')
  await page.waitForTimeout(3000)
  await shot(page, '11_ERP_Campaigns')

  // 12. Products management
  await page.goto(BASE + '/admin/products')
  await page.waitForTimeout(3000)
  await shot(page, '12_ERP_Products')

  // 13. Orders management
  await page.goto(BASE + '/admin/orders')
  await page.waitForTimeout(4000)
  await shot(page, '13_ERP_Orders')

  // 14. Individual order details drawer — open first order
  const firstOrder = page.locator('table tbody tr, ul li').filter({ hasText: /CF-/ }).first()
  if (await firstOrder.count()) {
    await firstOrder.click()
    await page.waitForTimeout(1500)
    await shot(page, '14_ERP_Order_Details')
    // Close drawer
    await page.keyboard.press('Escape')
    await page.waitForTimeout(800)
  }

  // 15. Inventory
  await page.goto(BASE + '/admin/inventory')
  await page.waitForTimeout(3000)
  await shot(page, '15_ERP_Inventory')

  // 16. Payments
  await page.goto(BASE + '/admin/payments')
  await page.waitForTimeout(3000)
  await shot(page, '16_ERP_Payments')

  // 17. Fulfillment
  await page.goto(BASE + '/admin/fulfillment')
  await page.waitForTimeout(4000)
  await shot(page, '17_ERP_Fulfillment')

  // 18. Collection desk
  await page.goto(BASE + '/admin/collection')
  await page.waitForTimeout(3000)
  await shot(page, '18_ERP_Collection')

  // 19. Analytics
  await page.goto(BASE + '/admin/analytics')
  await page.waitForTimeout(4500)
  await shot(page, '19_ERP_Analytics')

  // 20. Settings
  await page.goto(BASE + '/admin/settings')
  await page.waitForTimeout(2500)
  await shot(page, '20_ERP_Settings')
})
