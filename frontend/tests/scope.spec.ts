import { test, expect, type Page } from '@playwright/test'
test.skip(process.env.BR_TEST_AI !== '1', 'Isolated tests.browser_app only')
const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
const cards = (p: Page) => p.locator('.br-card').getByText('Open results')
const back = (p: Page) => button(p, 'Intelligence centre').click()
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
async function width(p: Page) {
  for (const width of [360, 390, 430, 768, 1024, 1920, 1440]) {
    await p.setViewportSize({ width, height: 960 })
    await p.waitForTimeout(100)
    expect(
      await p.evaluate(() => document.documentElement.scrollWidth),
      'Page width at ' + width,
    ).toBeLessThanOrEqual(width)
    expect(
      await p.locator('.br').evaluate((e) => e.scrollWidth - e.clientWidth),
      'Panel width at ' + width,
    ).toBeLessThanOrEqual(2)
  }
}
async function shot(p: Page, selector: string, file: string) {
  if (process.env.BR_SHOTS === '1') {
    await p.waitForTimeout(600)
    await p
      .locator(selector)
      .first()
      .screenshot({ path: '../docs/screenshots/' + file + '.png', animations: 'disabled' })
  }
}
const tool = (p: Page, label: string) =>
  p.locator('.sc-cards button').filter({ hasText: label }).click()
const group = (p: Page, label: string) =>
  p.locator('.sc-groups button').filter({ hasText: label }).click()
const home = (p: Page) => button(p, 'All tools').click()
const ai = async (p: Page, label: string) => {
  await button(p, label).click()
  await button(p, 'Continue with AI').click()
  await expect(p.locator('.sc-running')).toBeVisible()
  await expect(p.locator('.sc-running')).toHaveCount(0, { timeout: 10000 })
}
test('Scope review, second browser, change, reapproval and export', async ({ page: p, browser }) => {
  test.setTimeout(135000)
  await open(p)
  await width(p)
  await shot(p, '.sc', 'command')
  await group(p, 'Agree')
  await tool(p, 'ScopeDNA')
  await p.getByLabel('Prepared by').fill('Kai')
  await p.getByLabel('Version description').fill('Launch catalogue')
  await p.getByLabel('I reviewed the selected').check()
  await button(p, 'Save version').click()
  const approve = async (version: number) => {
    await p.getByLabel('Freelancer name').fill('Kai')
    await p.getByLabel('I approve the exact').check()
    await button(p, 'Approve as freelancer').click()
    await button(p, 'Generate review link').click()
    const href = await p.getByLabel('Private review link', { exact: true }).inputValue()
    const client = await browser.newPage()
    await client.goto(href)
    await expect(client.getByRole('heading', { name: 'Your decision' })).toBeVisible()
    expect(client.url()).not.toContain('#')
    await expect(client.locator('main')).not.toContainText('Optional AI suggestions')
    expect((await client.context().cookies()).length).toBe(0)
    if (version === 1) {
      await width(client)
      await shot(client, '.sc-review', 'client-review')
    }
    await client.getByLabel('Your name').fill('Orchid')
    await client.getByLabel('Response').selectOption('Approve scope')
    await client.getByLabel('I have reviewed').check()
    await button(client, 'Approve scope').click()
    await expect(client.locator('main')).toContainText('Mutually approved')
    await client.close()
    await button(p, 'Refresh status').click()
    await expect(p.getByText('Export approved PDF')).toBeVisible()
  }
  await approve(1)
  await expect(p.locator('.seal')).toBeVisible()
  await shot(p, '.approval-pair', 'mutuallock')
  await button(p, 'Check a change').click()
  await p
    .getByLabel('New client message')
    .fill('Please add a seller dashboard, customer loyalty points and a mobile application.')
  await ai(p, 'Analyse request')
  await expect(p.locator('.sc-idea')).toContainText('potential new scope')
  await shot(p, '.sc-idea', 'scopeshield')
  await button(p, 'Model in Ripple Effect').click()
  await expect(p.getByRole('textbox', { name: 'Proposed change' })).toHaveValue(/seller dashboard/)
  await p.getByLabel('Change type').selectOption('add')
  await p.getByLabel('Proposed change').fill('Seller dashboard')
  await p.getByText('Optional effort and cost').click()
  await p.getByLabel('Extra hours').fill('16')
  await p.getByLabel('Hourly rate').fill('500')
  await p.getByLabel('Hours per day').fill('8')
  await button(p, 'Run simulation').click()
  await button(p, 'Continue with AI').click()
  await expect(p.locator('.br-money')).toContainText('INR 8000.00', { timeout: 10000 })
  await button(p, 'Save simulation').click()
  await expect(button(p, 'Save simulation')).toHaveCount(0)
  await back(p)
  await group(p, 'Agree')
  await tool(p, 'ScopeShield')
  await p.getByText('Create change request').click()
  await p.getByLabel('Requested by').fill('Orchid')
  await p.getByLabel('Reason for change').fill('Seller access')
  await p.getByLabel('Proposed wording').fill('Add a seller dashboard')
  await p.getByLabel('Ripple estimate').selectOption({ index: 1 })
  await button(p, 'Save change draft').click()
  await expect(p.locator('.sc')).toContainText('8000.00 INR')
  await width(p)
  for (const state of ['under review', 'proposed', 'accepted', 'applied']) {
    await p.getByLabel('Move to').selectOption(state)
    await p.getByLabel('Reviewed by').fill('Kai')
    if (['accepted', 'applied'].includes(state))
      await p.locator('.sc form input[type=checkbox]').check()
    await button(p, state === 'applied' ? 'Apply change' : 'Update change').click()
    await expect(p.locator('.sc-box .br-pill').last()).toHaveText(state)
  }
  await button(p, 'Compare new draft').click()
  await expect(p.locator('.sc-diff').first()).toBeVisible()
  await button(p, 'Unified view').click()
  await width(p)
  await shot(p, '.sc-box:has(.sc-diff)', 'diff')
  await button(p, 'Review in MutualLock').click()
  await approve(2)
  const [download] = await Promise.all([
    p.waitForEvent('download'),
    p.getByText('Export approved PDF').click(),
  ])
  expect(download.suggestedFilename()).toBe('BriefReady-approved-v2.pdf')
})
test('DealReady, planning, stress, discovery, keyboard and reduced motion', async ({ page: p }) => {
  test.setTimeout(100000)
  await p.emulateMedia({ reducedMotion: 'reduce' })
  await open(p, false)
  await p.locator('.sc-score').press('Enter')
  await expect(p.locator('.sc-track')).toHaveCount(7)
  await button(p, 'Recalculate & save').click()
  await expect(p.getByText('Compare selected assessment with now')).toBeVisible()
  await width(p)
  await shot(p, '.sc-split', 'readiness')
  await home(p)
  await tool(p, 'HiddenScope')
  await ai(p, 'Scan for hidden work')
  await button(p, 'Accept as proposal').click()
  await expect(p.locator('.sc-idea summary')).toContainText('proposed')
  await shot(p, '.sc-idea', 'hiddenscope')
  await button(p, 'Assign task').click()
  await button(p, 'Review assignment').click()
  await p.getByRole('combobox', { name: 'Owner', exact: true }).selectOption('Freelancer')
  await button(p, 'Save item').click()
  await expect(p.locator('.sc form')).toHaveCount(0)
  await home(p)
  await group(p, 'Prepare')
  await tool(p, 'Acceptance Criteria')
  await ai(p, 'Generate criteria')
  await button(p, 'Edit item').click()
  await p.getByLabel('Then · expected result').fill('Order receipt is displayed')
  await p.getByRole('combobox', { name: 'Status', exact: true }).selectOption('reviewed')
  await width(p)
  await button(p, 'Save item').click()
  await expect(p.locator('.sc')).toContainText('Order receipt is displayed')
  await home(p)
  await group(p, 'Anticipate')
  await tool(p, 'Stress Test')
  await ai(p, 'Run stress test')
  await expect(p.locator('.sc-idea')).toContainText('partially addressed')
  await width(p)
  await button(p, 'Add to interview').click()
  await button(p, 'Open question').click()
  await expect(p.getByText('What should buyers see on failure?').first()).toBeVisible()
})
