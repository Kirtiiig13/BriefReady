import { test, expect, type Page } from '@playwright/test'

test.skip(process.env.BR_TEST_AI !== '1', 'Requires the isolated tests.browser_app server')
const sample = '🛍 Build a shop with payments and payments quickly.'
const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
const tab = (p: Page, name: string) => p.locator('.pf-tabs').getByText(name)
let errors: string[]
test.beforeEach(async ({ page }) => {
  errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (e) => {
    if (['warning', 'error'].includes(e.type()) && !e.text().includes('Reduced Motion'))
      errors.push(e.text())
  })
  const info = await page.request.get('/api/v1/ai/status')
  expect((await info.json()).model, 'Do not run fixture tests against a live provider').toBe(
    'test-fixture',
  )
})
test.afterEach(() => expect(errors).toEqual([]))
async function start(p: Page) {
  await p.goto('/app/new')
  await p.getByLabel('Project name').fill('Orchid checkout')
  await p.getByLabel('Client request', { exact: true }).fill(sample)
  await button(p, 'Analyse request').click()
  await expect(p.getByRole('dialog')).toContainText('permission')
  await button(p, 'Save and analyse').click()
  await expect(p.locator('.process')).toBeVisible()
}
async function finish(p: Page) {
  await start(p)
  await expect(p.locator('.complete')).toHaveText('Analysis complete')
  await expect(p.locator('.metric b')).toHaveText(['1', '1', '1', '1'])
}
test('interview, evidence, revisions, clipboard, two exports and stale history', async ({
  page: p,
  context,
}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write'])
  await finish(p)
  await p.locator('.open-row').nth(1).click()
  await expect(p.locator('.question-form h2')).toHaveText('What is the deadline?')
  await tab(p, 'Requirements').click()
  await expect(p.locator('.source-copy mark')).toHaveText('payments')
  expect(await p.locator('.source-copy mark').evaluate((m) => m.previousSibling?.textContent)).toBe(
    '🛍 Build a shop with payments and ',
  )
  await p.locator('.intel-row').nth(1).press('Enter')
  await expect(p.locator('.source-copy mark')).toHaveText(['quickly'])
  await button(p, 'Missing 1').click()
  await expect(p.locator('.source-note')).toContainText(['No supporting statement'])
  await tab(p, 'Interview').click()
  await p.getByLabel('Your answer').fill('Razorpay')
  await button(p, 'Save answer').click()
  await expect(p.locator('.question-list')).toContainText('Needs review')
  await p.getByRole('checkbox').check()
  await button(p, 'Save answer').click()
  await expect(p.locator('.question-list')).toContainText('Client-confirmed')
  await button(p, 'Check for follow-up').click()
  await button(p, 'Send for review').click()
  await expect(p.locator('.question-list')).toContainText('refunds')
  await p.reload()
  await tab(p, 'Interview').click()
  await expect(p.getByLabel('Your answer')).toHaveValue('Razorpay')
  await tab(p, 'Project brief').click()
  await button(p, 'Update brief').click()
  await button(p, 'Generate revision').click()
  await expect(p.locator('.paper-editor')).toHaveCount(1)
  await expect(p.locator('.paper-editor')).toContainText(['Razorpay'])
  await button(p, 'Evidence for Dependencies and integrations').click()
  await expect(p.locator('.source-details')).toContainText('Which payment gateway will you use?')
  await expect(p.locator('.source-details blockquote')).toHaveText('Razorpay')
  await button(p, 'Evidence for Dependencies and integrations').click()
  await button(p, 'Edit Budget').click()
  await p.getByLabel('Edit section Budget').fill('Discuss in May')
  await button(p, 'Save section').click()
  await expect(p.locator('.paper-editor')).toContainText(['Discuss in May'])
  await button(p, 'Copy Budget').click()
  await expect.poll(() => p.evaluate(() => navigator.clipboard.readText())).toContain('Discuss in May')
  await button(p, 'Copy brief').click()
  await expect.poll(() => p.evaluate(() => navigator.clipboard.readText())).toContain('Razorpay')
  for (const [name, ext] of [
    ['Export PDF', '.pdf'],
    ['Markdown', '.md'],
  ]) {
    const downloading = p.waitForEvent('download')
    await button(p, name).click()
    const download = await downloading
    expect(download.suggestedFilename()).toContain(ext)
    expect(await download.failure()).toBeNull()
  }
  await p.reload()
  await tab(p, 'Project brief').click()
  await expect(p.getByLabel('Brief history')).toHaveValue('3')
  await p.getByLabel('Brief history').selectOption('1')
  await expect(p.locator('.paper-editor')).toHaveCount(1)
  await expect(p.locator('.paper-editor')).not.toContainText('Discuss in May')
  await p.getByRole('link', { name: 'Edit request' }).click()
  await p.getByLabel('Client request', { exact: true }).fill(sample + ' Add delivery.')
  await button(p, 'Save draft').click()
  await expect(p.locator('.save-status')).toHaveText('Saved')
  await p.locator('.history-link').click()
  await expect(p.locator('.notice')).toContainText('outdated')
  await tab(p, 'Interview').click()
  await expect(p.getByLabel('Your answer')).toBeDisabled()
})
test('cancel a processing run', async ({ page: p }) => {
  await start(p)
  await button(p, 'Cancel analysis').click()
  await expect(p.getByText('Run cancelled')).toBeVisible()
  await p.reload()
  await expect(p.getByText('Run cancelled')).toBeVisible()
})
for (const width of [360, 390, 430, 768, 1024, 1440, 1920]) {
  test('preflight layout and navigation ' + width, async ({ page: p }) => {
    await p.setViewportSize({ width, height: 900 })
    if (width === 390) await p.emulateMedia({ reducedMotion: 'reduce' })
    await finish(p)
    for (const [name, selector] of [
      ['Overview', '.pf-counts'],
      ['Requirements', '.source-copy'],
      ['Interview', '.question-form'],
      ['Project brief', '.paper-editor'],
    ]) {
      await tab(p, name).click()
      await expect(p.locator(selector)).toBeVisible()
      expect(await p.evaluate(() => document.documentElement.scrollWidth), name).toBeLessThanOrEqual(
        width,
      )
      if (width === 390) {
        expect(
          await p.evaluate(() => matchMedia('(prefers-reduced-motion: reduce)').matches),
        ).toBeTruthy()
        expect(await p.locator('html').evaluate((e) => e.classList.contains('pointer'))).toBeFalsy()
      }
    }
  })
}

test('analyse stays unavailable without a backend key, drafts stay editable', async ({ page: p }) => {
  await p.route('**/api/v1/ai/status', (r) =>
    r.fulfill({
      json: {
        provider: 'adaption',
        model: '',
        configured: false,
        problem: 'Missing AI_API_KEY. Add a key to backend/.env and restart the API.',
      },
    }),
  )
  await p.goto('/app/new')
  await p.getByLabel('Project name').fill('Local only')
  await p.getByLabel('Client request', { exact: true }).fill('A portfolio website.')
  await button(p, 'Analyse request').click()
  await expect(p.getByRole('dialog')).toContainText('Missing AI_API_KEY')
  await expect(button(p, 'Save and analyse')).toHaveCount(0)
  await button(p, 'Keep editing').click()
  await button(p, 'Save draft').click()
  await expect(p).toHaveURL(/app\/projects\/[\da-f-]+$/)
})
test('later, skip and resolving a revised answer', async ({ page: p }) => {
  await finish(p)
  await tab(p, 'Interview').click()
  await p.locator('.question-form').getByRole('button', { name: 'Later', exact: true }).click()
  await expect(p.locator('.question-list')).toContainText('later', { ignoreCase: true })
  await expect(p.locator('.question-form h2')).toHaveText(['What is the deadline?'])
  await button(p, 'Skip').click()
  await expect(p.locator('.question-list')).toContainText('skipped', { ignoreCase: true })
  await expect(p.locator('.question-form h2')).toHaveText(['Which payment gateway will you use?'])
  for (const decision of ['Stripe', 'Razorpay']) {
    await p.getByLabel('Your answer').fill(decision)
    await expect(p.getByRole('checkbox')).not.toBeChecked()
    await p.getByRole('checkbox').check()
    await button(p, 'Save answer').click()
    await expect(p.locator('.question-list')).toContainText(
      decision === 'Stripe' ? 'Client-confirmed' : 'Conflict',
    )
  }
  await expect(p.locator('.question-form')).toContainText('Earlier answer — Stripe')
  await button(p, 'Accept current decision').click()
  await expect(p.locator('.question-list')).toContainText('Client-confirmed')
})
