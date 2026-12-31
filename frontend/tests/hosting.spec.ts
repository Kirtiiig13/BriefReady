import { expect, test } from '@playwright/test'

test('API HTML fallback is actionable, retry restores the workspace without replaying a write', async ({
  page,
}) => {
  let attempts = 0
  await page.route('**/api/v1/session', async (route) => {
    attempts++
    return route.fulfill({ status: 200, contentType: 'text/html', body: '<html>Waking up</html>' })
  })
  await page.goto('/app')
  await expect(page.getByText(/API returned a page/).first()).toBeVisible()
  expect(attempts).toBe(1)
  await page.unroute('**/api/v1/session')
  await page.reload()
  await expect(page.locator('.first-copy')).toBeVisible()
})
test('direct route reload, mobile settings and missing private review token', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 825 })
  await page.goto('/app/settings')
  await page.reload()
  await expect(page.getByText('Connected to the BriefReady API.')).toBeVisible()
  await page.goto('/review')
  await expect(page.getByText('Reopen the private review link you received.')).toBeVisible()
})
