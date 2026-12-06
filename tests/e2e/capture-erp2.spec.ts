/**
 * ERP capture continuation: order-details drawer, analytics, settings.
 * Fresh demo session; per-page session checks with generous waits.
 */
import { test } from '@playwright/test'

const BASE = 'https://campusflow-ten-gules.vercel.app'
const OUT = 'CampusFlow_Final_Screenshots/02_Administrator_ERP'

async function shot(page, name) {
  await page.waitForTimeout(600)
  await page.screenshot({ path: `${OUT}/${name}.png` })
  console.log('captured:', name)
}

async function ensureSession(page) {
  // If we land on login or a loading state, relaunch the demo.
  await page.goto(BASE + '/demo')
  await page.waitForTimeout(2000)
  const resume = page.getByRole('button', { name: /Resume demo/i })
  const launch = page.getByRole('button', { name: /Launch demo workspace/i })
  if (await resume.count()) {
    await resume.click()
  } else if (await launch.count()) {
    await launch.click()
  }
  await page.waitForURL('**/demo/admin', { timeout: 60_000 })
}

test('capture remaining ERP screenshots', async ({ page }) => {
  await ensureSession(page)

  // 19. Analytics
  await page.goto(BASE + '/admin/analytics')
  await page.waitForTimeout(5000)
  await shot(page, '19_ERP_Analytics')

  // 13b. Orders again (fresh session) then open details drawer
  await page.goto(BASE + '/admin/orders')
  await page.waitForTimeout(5000)
  const firstOrder = page.locator('table tbody tr, ul li').filter({ hasText: /CF-/ }).first()
  await firstOrder.waitFor({ timeout: 15_000 })
  await firstOrder.click()
  await page.waitForTimeout(2000)
  await shot(page, '14_ERP_Order_Details')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(800)

  // 20. Settings
  await page.goto(BASE + '/admin/settings')
  await page.waitForTimeout(3000)
  await shot(page, '20_ERP_Settings')
})
