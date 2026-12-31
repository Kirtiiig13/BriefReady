import { test, expect, type Page } from '@playwright/test'
test.skip(process.env.BR_TEST_AI !== '1', 'Offline test host required')
const sizes = [360, 390, 430, 768, 1024, 1440, 1920]
const errors: string[] = []
test.beforeEach(async ({ page: p }) => {
  errors.length = 0
  p.on('pageerror', (e) => errors.push(e.message))
  p.on('console', (e) => {
    if (e.type() === 'error' || (e.type() === 'warning' && !e.text().includes('Reduced Motion')))
      errors.push(e.text())
  })
  expect((await (await p.request.get('/api/v1/ai/status')).json()).model).toBe('test-fixture')
  await p.emulateMedia({ reducedMotion: 'reduce' })
})
test.afterEach(() => expect(errors).toEqual([]))
const btn = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
async function image(p: Page, file: string) {
  if (process.env.BR_SHOTS !== '1') return
  await p.evaluate(() => document.fonts.ready)
  await p.waitForTimeout(350)
  await p.screenshot({ path: '../docs/screenshots/' + file + '.png', animations: 'disabled' })
}
async function fit(p: Page, width: number) {
  await p.setViewportSize({ width, height: width < 800 ? 846 : 945 })
  await p.evaluate(() => document.fonts.ready)
  await expect
    .poll(() => p.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(width)
}
async function jump(p: Page, name: string) {
  await p.keyboard.press('Control+k')
  const input = p.getByRole('combobox', { name: 'Find a tool or project' })
  await expect(input).toBeFocused()
  await input.fill(name)
  await input.press('Enter')
  await expect(p.getByRole('dialog')).toHaveCount(0)
}
test('folder evidence, accessible sample tour, both themes at seven widths, zero workspace calls', async ({
  page: p,
}) => {
  test.setTimeout(85000)
  const calls: string[] = []
  p.on('request', (r) => {
    if (r.url().includes('/api/')) calls.push(r.url())
  })
  await p.goto('/')
  await expect(p.locator('.paper-row')).toHaveCount(4)
  for (const theme of ['light', 'dark']) {
    if (theme === 'dark') await btn(p, 'Switch to dark mode').click()
    for (const width of sizes) {
      await fit(p, width)
      await image(
        p,
        width === 1440
          ? theme === 'light'
            ? 'landing'
            : 'dark'
          : width === 390 && theme === 'light'
            ? 'mobile'
            : 'landing-' + theme + '-' + width,
      )
    }
  }
  await p.locator('.mail-last').press('Enter')
  await expect(p.locator('.flight-note')).toContainText('deadline')
  await p.locator('.paper-row').first().press('Enter')
  await expect(p.locator('.flight-note')).toContainText('methods')
  await fit(p, 360)
  await btn(p, 'Explore sample project').click()
  const dialog = p.getByRole('dialog')
  for (let i = 0; i < 16; i++) {
    await expect(dialog.getByRole('progressbar')).toHaveAttribute('value', String(i + 1))
    expect(await dialog.evaluate((e) => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(2)
    if (i < 15) await btn(p, 'Next step').click()
  }
  await expect(dialog).toContainText('₹8,000')
  await btn(p, 'Restart tour').click()
  await p.keyboard.press('Escape')
  await expect(dialog).toHaveCount(0)
  expect(calls).toEqual([])
})
test('keyboard quick actions, dashboard, stored layout, evidence links and private preview', async ({
  page: p,
}) => {
  test.setTimeout(85000)
  await p.goto('/app')
  await expect(p.locator('.first-copy')).toBeVisible()
  await image(p, 'dashboard-empty')
  await jump(p, 'New project')
  await p.getByLabel('Project name').fill('Orchid stationery')
  await p.getByLabel('Project description').fill('Catalogue, cart and checkout for a stationery brand.')
  await p.getByLabel('Client name').fill('Orchid')
  await p
    .getByLabel('Client request', { exact: true })
    .fill(
      'We need an online shop for Orchid, our stationery brand. The shop needs product pages, a cart and online payments. We want to launch quickly. Our team will upload product photos.',
    )
  await image(p, 'editor')
  await fit(p, 390)
  await image(p, 'mobile-editor')
  await fit(p, 1440)
  await btn(p, 'Analyse request').click()
  await btn(p, 'Save and analyse').click()
  await expect(p.locator('.complete')).toBeVisible({ timeout: 14000 })
  await image(p, 'analysis')
  await jump(p, 'Requirements')
  await expect(p.locator('.source-copy')).toBeVisible()
  await image(p, 'evidence')
  await jump(p, 'Project brief')
  await btn(p, 'Reading preview').click()
  await expect(p.locator('.reading')).toBeVisible()
  await p.getByLabel('Brief outline').selectOption({ index: 2 })
  await expect(p.locator('#section-1')).toBeFocused()
  await image(p, 'brief')
  await btn(p, 'Close preview').click()
  await jump(p, 'DealReady')
  await expect(p.locator('.sc-gauge')).toBeVisible()
  await btn(p, 'Recalculate & save').click()
  await expect(p.getByText('Assessment saved', { exact: true })).toBeVisible()
  await jump(p, 'Dashboard')
  await expect(p.locator('.snapshot')).toContainText('Last saved')
  await image(p, 'dashboard')
  await p.request.post('/api/v1/projects', {
    data: { name: 'Alpine catalogue', description: 'Winter inventory' },
  })
  await p.reload()
  await p.getByLabel('Sort projects').selectOption('A–Z')
  await expect(p.locator('.row-name h3').first()).toHaveText('Alpine catalogue')
  await btn(p, 'Grid view').click()
  await p.reload()
  await expect(p.locator('.tiles .project-row')).toHaveCount(2)
  for (const theme of ['light', 'dark']) {
    if (theme === 'dark') await btn(p, 'Switch to dark mode').click()
    for (const width of sizes) {
      await fit(p, width)
      if (width === 390 || width === 1440) await image(p, 'projects-' + theme + '-' + width)
    }
  }
  await p.keyboard.press('Control+k')
  await p.keyboard.press('ArrowDown')
  await expect(p.locator('#choice-1')).toHaveAttribute('aria-selected', 'true')
  await p.keyboard.press('Escape')
  await jump(p, 'Orchid stationery')
  await expect(p.getByLabel('Project name')).toHaveValue('Orchid stationery')
})
