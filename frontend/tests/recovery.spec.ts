import { test, expect, type Page } from '@playwright/test'
test.skip(
  process.env.BR_TEST_RECOVERY !== '1' || process.env.BR_TEST_AI !== '1',
  'Isolated tests.browser_app only',
)
const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
const cards = (p: Page) => p.locator('.br-card').getByText('Open results')
let errors: string[]
test.beforeEach(async ({ page: p }) => {
  errors = []
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (e) => {
    if (['warning', 'error'].includes(e.type()) && !e.text().includes('Reduced Motion'))
      errors.push(e.text())
  })
  expect((await (await p.request.get('/api/v1/ai/status')).json()).model).toBe('test-fixture')
})
test.afterEach(() => expect(errors).toEqual([]))
async function open(p: Page, all = true) {
  await p.request.post('/api/v1/session')
  const original_request =
    'We need an online shop for Orchid, our stationery brand. The shop needs product pages, a cart and online payments. We want to launch quickly. Our team will upload product photos.'
  const project = await (
    await p.request.post('/api/v1/projects', { data: { name: 'Orchid stationery', original_request } })
  ).json()
  const path = '/api/v1/projects/' + project.id + '/analyses'
  const run = await (await p.request.post(path, { data: { project_version: 1, consent: true } })).json()
  await p.goto('/app/projects/' + project.id + '/preflight/' + run.id)
  await expect(p.locator('.complete')).toBeVisible({ timeout: 12000 })
  await button(p, 'Project Intelligence').click()
  await expect(p.locator('.br-card')).toHaveCount(3)
  if (all) {
    await button(p, 'Run all tools').click()
    await button(p, 'Continue with AI').click()
    await expect(p.locator('.br-progress').first()).toBeVisible()
    await expect(cards(p)).toHaveCount(3, { timeout: 14000 })
  }
  return path + '/' + run.id
}
test('retry a saved failed simulation after reload, with consent, no scope changes', async ({
  page: p,
}) => {
  test.setTimeout(80000)
  const path = await open(p)
  const original = await (await p.request.get(path)).json()
  const submissions: any[] = []
  p.on('request', (r) => {
    if (r.method() === 'POST' && r.url().endsWith('/intelligence')) submissions.push(r.postDataJSON())
  })
  await cards(p).last().click()
  await p.getByLabel('Change type').selectOption('add')
  const description =
    'Add a multi-vendor seller dashboard for test access. Allow sellers to manage only their own products.'
  await p.getByLabel('Proposed change').fill(description)
  await p.getByText('Optional effort and cost').click()
  await p.getByLabel('Extra hours').fill('16')
  await p.getByLabel('Hourly rate').fill('500')
  await p.getByLabel('Hours per day').fill('8')
  await button(p, 'Run simulation').click()
  await button(p, 'Continue with AI').click()
  await expect(button(p, 'Retry simulation')).toBeVisible({ timeout: 10000 })
  await expect(p.locator('.br .notice')).toContainText('AI request timed out')
  await p.reload()
  await button(p, 'Project Intelligence').click()
  await p.locator('.br-history button').first().click()
  await button(p, 'Retry simulation').click()
  const dialog = p.getByRole('dialog')
  await expect(dialog).toContainText(description)
  await expect(dialog).toContainText('16 hours · INR 500 / hour · 8 hours / day')
  await button(p, 'Cancel').click()
  await expect(dialog).toHaveCount(0)
  expect(submissions).toHaveLength(1)
  await p.setViewportSize({ width: 360, height: 760 })
  await button(p, 'Retry simulation').click()
  await expect(dialog).toBeVisible()
  expect(await dialog.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(2)
  await button(p, 'Continue with AI').click()
  await expect(p.locator('.br-money')).toContainText('INR 8000.00', { timeout: 14000 })
  await expect(p.locator('.br-money')).toContainText('2.00 effort days')
  expect(submissions).toHaveLength(2)
  expect(submissions[1]).toEqual(submissions[0])
  await button(p, 'Save simulation').click()
  await expect(button(p, 'Save simulation')).toHaveCount(0)
  await p.reload()
  await button(p, 'Project Intelligence').click()
  await p.locator('.br-history button').first().click()
  await expect(p.locator('.br-money')).toContainText('INR 8000.00')
  const after = await (await p.request.get(path)).json()
  expect(original).toEqual(after)
})
