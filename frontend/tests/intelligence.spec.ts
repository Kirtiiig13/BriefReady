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
test('keyboard, timeline, provenance, reassessment and comparison at seven widths', async ({
  page: p,
}) => {
  test.setTimeout(70000)
  await open(p)
  await width(p)
  await shot(p, '.br-grid', 'intelligence')
  await cards(p).first().press('Enter')
  await expect(p.locator('.br-node')).toHaveCount(8)
  await width(p)
  await shot(p, '.br', 'timeline')
  await button(p, 'critical').click()
  await expect(p.locator('.br-risk')).toHaveCount(1)
  await p.locator('.br-rail button').nth(3).press('Enter')
  await expect(p.locator('.br-source > blockquote mark')).toHaveText(
    'an online shop for Orchid, our stationery brand',
  )
  await p.getByLabel('Review note').fill('Agree on a revision limit before design.')
  await button(p, 'Mark mitigated').click()
  await expect(p.locator('.br-toggle')).toContainText('mitigated')
  await back(p)
  await cards(p).nth(1).click()
  await expect(p.locator('.br-side')).toHaveCount(2)
  await width(p)
  await shot(p, '.br-compare', 'perspectives')
  await p.getByText('Use as my proposal').first().click()
  await button(p, 'Save proposal').click()
  await expect(p.locator('.br-note')).toContainText('Your proposal')
  await p.getByLabel('Compare requirement').selectOption({ index: 1 })
  await p
    .locator('.br-compare')
    .filter({ hasText: 'Who signs off on the work?' })
    .getByRole('button', { name: 'Add to interview' })
    .click()
  await expect(p.locator('.question-form h2')).toHaveText('Who signs off on the work?')
  await p.getByLabel('Your answer').fill('The creative director signs off on delivery.')
  await button(p, 'Save answer').click()
  await expect(p.locator('.question-list')).toContainText('Needs review')
  await button(p, 'Project Intelligence').click()
  await expect(p.locator('.br-card .br-pill')).toHaveText(['Outdated', 'Outdated', 'Outdated'])
  await p.getByText('Reassess', { exact: true }).first().click()
  await button(p, 'Continue with AI').click()
  await expect(p.locator('.br-rail')).toBeVisible({ timeout: 10000 })
  await back(p)
  await expect(p.locator('.br-history button')).toHaveCount(4)
})
test('graph drag, accessible list, impact, numerical inputs, save, reload and explicit apply', async ({
  page: p,
}) => {
  test.setTimeout(60000)
  await open(p)
  await cards(p).last().click()
  await expect(p.locator('.br-vertex')).toHaveCount(9)
  await width(p)
  await button(p, 'Reset graph view').click()
  await p.waitForTimeout(500)
  const node = p.locator('.br-vertex').first()
  await node.evaluate((n) => n.scrollIntoView({ block: 'center', behavior: 'instant' }))
  await p.waitForTimeout(240)
  const box = (await node.boundingBox())!
  await p.mouse.move(box.x + 12, box.y + 14)
  await p.mouse.down()
  await p.mouse.move(box.x + 38, box.y + 25, { steps: 5 })
  await p.mouse.up()
  expect((await node.boundingBox())!.x).toBeGreaterThan(box.x + 8)
  await button(p, 'List view').click()
  await p.getByLabel('Search requirements').fill('product pages')
  await expect(p.locator('.br-node-list button')).toHaveCount(1)
  await p.locator('.br-node-list button').press('Enter')
  await button(p, 'Reset graph view').click()
  await button(p, 'Graph view').click()
  await p.getByLabel('Change type').selectOption('add')
  await p.getByLabel('Proposed change').fill('Offer payment by bank transfer.')
  await p.getByText('Optional effort and cost').click()
  for (const [key, v] of [
    ['Extra hours', '16'],
    ['Hourly rate', '500'],
    ['Hours per day', '8'],
  ])
    await p.getByLabel(key).fill(v)
  await button(p, 'Run simulation').click()
  await button(p, 'Continue with AI').click()
  await expect(p.locator('.br-money')).toContainText('INR 8000.00', { timeout: 10000 })
  await expect(p.locator('.br-money')).toContainText('2.00 effort days')
  await expect(p.locator('.br-vertex.direct')).toHaveCount(1)
  await expect(p.locator('.br-vertex.indirect').first()).toBeVisible()
  await width(p)
  await shot(p, '.br-net', 'propagation')
  await button(p, 'Save simulation').click()
  await expect(button(p, 'Save simulation')).toHaveCount(0)
  await p.reload()
  await button(p, 'Project Intelligence').click()
  await p.locator('.br-history button').first().click()
  await button(p, 'Apply change').click()
  await expect(button(p, 'Confirm new version')).toBeDisabled()
  await p.getByRole('dialog').getByRole('checkbox').check()
  await button(p, 'Confirm new version').click()
  await expect(p.getByLabel('Client request', { exact: true })).toHaveValue(/bank transfer/)
})
test('reduced motion, cancel, retry, saved checklist and error state', async ({ page: p }) => {
  await p.emulateMedia({ reducedMotion: 'reduce' })
  await open(p, false)
  await p.getByText('Run analysis').first().click()
  await button(p, 'Continue with AI').click()
  await p.locator('.br-progress button').click()
  await expect(p.locator('.br .notice')).toContainText('Cancelled')
  await button(p, 'Retry').click()
  await button(p, 'Continue with AI').click()
  await expect(p.locator('.br-rail')).toBeVisible()
  expect(
    await p.locator('.br-critical .br-node').evaluate((n) => getComputedStyle(n).animationName),
  ).toBe('none')
  await button(p, 'Project brief').click()
  await p.locator('.br-check summary').click()
  await p.getByLabel('New deliverable').fill('Handover call')
  await button(p, 'Add').click()
  await p.getByLabel('Handover call').click()
  await expect(p.locator('.br-check summary')).toContainText('1 /')
  await p.reload()
  await button(p, 'Project brief').click()
  await p.locator('.br-check summary').click()
  await expect(p.getByLabel('Handover call')).toBeChecked()
})

test('review link, record a separate confirmed decision and protect an old graph', async ({
  page: p,
}) => {
  const path = await open(p)
  await cards(p).last().click()
  const first = p.locator('.br-link-row').first()
  await first.getByText('Edit link').click()
  await first.getByLabel('Explanation').fill('Recheck the handover workflow.')
  await first.getByText('Save as suggested').click()
  await first.getByText('Confirm link').click()
  await expect(first.locator('.br-pill')).toHaveText('confirmed')
  await p.getByLabel('Filter relationships').selectOption('confirmed')
  await expect(p.locator('.br-footer')).toContainText('1 links')
  await back(p)
  await cards(p).nth(1).click()
  await p.getByText('Record client agreement').click()
  await p.getByLabel('Client decision').fill('Provide support for 30 days after delivery.')
  await expect(button(p, 'Record decision')).toBeDisabled()
  await p.getByLabel('The client explicitly confirmed this interpretation.').check()
  await button(p, 'Record decision').click()
  await expect(p.locator('.br .notice')).toContainText('Outdated snapshot')
  const data = await (await p.request.get(path)).json()
  expect(data.questions.at(-1).settled).toBe(true)
  await back(p)
  await cards(p).last().click()
  await expect(p.locator('.br-net')).toBeVisible()
  await expect(p.locator('.br-form')).toHaveCount(0)
})
