import { test } from '@playwright/test'

const BASE = 'https://campusflow-ten-gules.vercel.app'
const OUT = 'CampusFlow_Final_Screenshots/02_Administrator_ERP'

async function shot(page, name) {
  await page.waitForTimeout(600)
  await page.screenshot({ path: `${OUT}/${name}.png` })
  console.log('captured:', name)
}

async function waitForData(page, timeout = 40_000) {
  try {
    await page.waitForFunction(
      () => {
        const main = document.querySelector('main')
        return Boolean(main && main.innerText.trim().length > 10 && !/^\s*Loading…?\s*$/.test(main.innerText))
      },
      { timeout },
    )
  } catch { /* proceed */ }
  await page.waitForTimeout(1200)
}

test('showcase ERP: orders, details, payment, fulfillment', async ({ page }) => {
  test.setTimeout(240_000)
  // Sign in as showcase admin
  await page.goto(BASE + '/login')
  await page.waitForTimeout(2000)
  await page.getByLabel('Email').fill('showcase-admin@demo.campusflow.local')
  await page.getByLabel('Password').fill('Showcase-Capture-2026')
  await page.getByRole('button', { name: /Sign in/i }).click()
  await page.waitForURL('**/admin/overview', { timeout: 30_000 })
  await waitForData(page)

  // Org switcher: select one with data (AIU Student Council)
  const switcher = page.locator('aside button').filter({ hasText: /Student Council|Tech Society|Business Club|Handcraft Guild|Food Cooperative/ }).first()
  if (await switcher.count()) {
    await switcher.click()
    await page.waitForTimeout(800)
    const item = page.locator('[role=listbox] li, [role=listbox] button').filter({ hasText: /Student Council/ }).first()
    if (await item.count()) { await item.click(); await page.waitForTimeout(2000) }
  }

  // Orders table
  await page.goto(BASE + '/admin/orders')
  await waitForData(page)
  await shot(page, '13_ERP_Orders_Refresh')

  // Details drawer
  const row = page.locator('table tbody tr').filter({ hasText: /CF-/ }).first()
  await row.waitFor({ timeout: 15_000 })
  await row.click()
  await page.waitForTimeout(2000)
  await shot(page, '14_ERP_Order_Details')

  // Payment verification (select cash → verify)
  const paySelect = page.getByLabel('Payment method')
  if (await paySelect.count()) {
    await paySelect.selectOption('cash')
    await page.waitForTimeout(300)
    const unpaidBadge = page.locator('[role=dialog]').getByText(/unpaid/i)
    void unpaidBadge
    await page.getByRole('button', { name: /Verify payment/i }).click()
    await page.waitForTimeout(2500)
    await shot(page, '16c_ERP_Payment_Verified')
    await page.keyboard.press('Escape')
    await page.waitForTimeout(800)
  }

  // Fulfillment with the paid order
  await page.goto(BASE + '/admin/fulfillment')
  await waitForData(page)
  await shot(page, '17_ERP_Fulfillment_Refresh')
})
