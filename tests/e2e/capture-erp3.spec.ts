import { test } from '@playwright/test'

const BASE = 'https://campusflow-ten-gules.vercel.app'
const OUT = 'CampusFlow_Final_Screenshots/02_Administrator_ERP'

async function shot(page, name) {
  await page.waitForTimeout(600)
  await page.screenshot({ path: `${OUT}/${name}.png` })
  console.log('captured:', name)
}

async function launchAndSelectOrg(page) {
  await page.goto(BASE + '/demo')
  await page.waitForTimeout(2000)
  const resume = page.getByRole('button', { name: /Resume demo/i })
  const launch = page.getByRole('button', { name: /Launch demo workspace/i })
  if (await resume.count()) { await resume.click() } else { await launch.click() }
  await page.waitForURL('**/demo/admin', { timeout: 60_000 })
  // Open org switcher and explicitly select the demo org (fixes stale-id case)
  await page.goto(BASE + '/admin/overview')
  await page.waitForTimeout(3000)
  const switcher = page.getByRole('button', { name: /CampusFlow Demo Organization|No organization|Select organization/i }).first()
  if (await switcher.count()) {
    await switcher.click()
    await page.waitForTimeout(800)
    const option = page.getByRole('option').or(page.locator('[role=listbox] button')).first()
    const opt2 = page.locator('[role=listbox] li button, [role=listbox] li').first()
    const toClick = (await option.count()) ? option : opt2
    if (await toClick.count()) { await toClick.click(); await page.waitForTimeout(1500) }
  }
  await page.waitForTimeout(2000)
}

test('capture order details + settings with explicit org selection', async ({ page }) => {
  await launchAndSelectOrg(page)

  // 14. Orders + details drawer
  await page.goto(BASE + '/admin/orders')
  await page.waitForTimeout(5000)
  await shot(page, '13_ERP_Orders_Retry')
  const firstOrder = page.locator('table tbody tr, ul li').filter({ hasText: /CF-/ }).first()
  if (await firstOrder.count()) {
    await firstOrder.click()
    await page.waitForTimeout(2000)
    await shot(page, '14_ERP_Order_Details')
    await page.keyboard.press('Escape')
    await page.waitForTimeout(800)
  }

  // 20. Settings
  await page.goto(BASE + '/admin/settings')
  await page.waitForTimeout(3000)
  await shot(page, '20_ERP_Settings')
})
