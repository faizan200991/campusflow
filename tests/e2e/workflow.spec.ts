/**
 * Browser E2E — business workflow tests against the emulator stack.
 * Uses the demo sandbox for admin auth (self-contained; no fixture scripts).
 */
import { test, expect, type Page } from '@playwright/test'

const DEMO_KEY = 'campusflow.demoSession'

/** Launch a fresh demo workspace and sign in as its admin. */
async function launchDemo(page: Page): Promise<{ storefrontPath: string }> {
  await page.goto('/demo')
  await page.getByRole('button', { name: /Launch demo workspace/i }).click()
  // Provisioning + auto sign-in completes with a redirect to /demo/admin.
  await page.waitForURL('**/demo/admin', { timeout: 45_000 })
  const session = await page.evaluate((key) => JSON.parse(window.sessionStorage.getItem(key) ?? 'null'), DEMO_KEY)
  expect(session).not.toBeNull()
  expect(session.organizationSlug).toBeTruthy()
  return { storefrontPath: `/shop/${session.organizationSlug}/demo-food-fundraiser` }
}

test.describe('Scenario A+B+E — demo order lifecycle (browser)', () => {
  let storefrontPath = ''

  test.beforeAll(async ({ browser }) => {
    const page = await browser.newPage()
    const result = await launchDemo(page)
    storefrontPath = result.storefrontPath
    await page.close()
  })

  test('demo session A: student orders through the storefront', async ({ page }) => {
    await launchDemo(page)
    // 1. Open the storefront (session storage persists admin sign-in; the
    //    storefront itself is public anyway).
    await page.goto(storefrontPath)
    await expect(page.getByText(/CampusFlow Demo Organization/i).first()).toBeVisible({ timeout: 15_000 })

    // 2. Open a product dialog and add to cart.
    await page.getByRole('button', { name: /Nasi Lemak/i }).first().click()
    const dialog = page.getByRole('dialog')
    await expect(dialog).toBeVisible()
    await dialog.locator('#quantity-input').fill('2')
    const customizationBox = dialog.locator('#customization-input')
    if (await customizationBox.count()) {
      await customizationBox.fill('browser-e2e test order')
    }
    await page.getByRole('button', { name: /Add to cart/i }).click()
    await expect(page.getByRole('dialog')).not.toBeVisible()

    // 3. Cart → checkout.
    await page.getByRole('button', { name: /Open cart/i }).click()
    await page.getByRole('link', { name: 'Checkout' }).click()
    await expect(page.getByRole('heading', { name: 'Checkout' })).toBeVisible()

    // 4. Guest checkout — anonymous auth runs against the emulator.
    await page.getByLabel('Name (for collection) *').fill('Browser E2E Buyer')
    await page.getByRole('button', { name: /Confirm order/i }).click()

    // 5. Confirmation with a real persisted reference.
    await expect(page.getByText('Order placed ✓')).toBeVisible({ timeout: 20_000 })
    const reference = await page.locator('strong.tracking-wide, strong').first().innerText()
    expect(reference).toMatch(/^CF-/)
    await expect(page.getByText('Collection code')).toBeVisible()
  })

  test('demo session B is isolated from session A', async ({ browser }) => {
    // Session A: its own context (isolated sessionStorage).
    const contextA = await browser.newContext()
    const pageA = await contextA.newPage()
    await launchDemo(pageA)
    const sessionA = await pageA.evaluate((key) => JSON.parse(window.sessionStorage.getItem(key) ?? 'null'), DEMO_KEY)
    await contextA.close()

    // Session B: fresh context = separate workspace.
    const contextB = await browser.newContext()
    const pageB = await contextB.newPage()
    const resultB = await launchDemo(pageB)
    const sessionB = await pageB.evaluate((key) => JSON.parse(window.sessionStorage.getItem(key) ?? 'null'), DEMO_KEY)

    // Different workspaces.
    expect(sessionB.organizationId).not.toBe(sessionA.organizationId)
    expect(resultB.storefrontPath).not.toContain(sessionA.organizationSlug) // slugs differ (unique hex)
    // B's storefront shows B's org only.
    await pageB.goto(resultB.storefrontPath)
    await expect(pageB.getByText(/CampusFlow Demo Organization/).first()).toBeVisible()
    await contextB.close()
  })
})

test.describe('mobile navigation integrity', () => {
  test('ERP renders without horizontal overflow at 360px', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 })
    await page.goto('/login')
    await page.waitForTimeout(800)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(overflow).toBeLessThanOrEqual(0)
  })
})
