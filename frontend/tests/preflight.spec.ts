import { test, expect, type Page } from '@playwright/test'

const button = (p: Page, name: string) => p.getByRole('button', { name, exact: true })
const link = (p: Page, name: string) => p.getByRole('link', { name, exact: true }).first()
const heading = (p: Page, name: string) => p.getByRole('heading', { name, exact: true })
let errors: string[]
test.beforeEach(async ({ page }) => {
  errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (entry) => {
    if (
      entry.type() === 'error' ||
      (entry.type() === 'warning' && !entry.text().startsWith('You have Reduced Motion enabled'))
    )
      errors.push(entry.text())
  })
})
test.afterEach(() => {
  expect(errors).toEqual([])
})

test('create, save, refresh, edit, filter, rename, isolate and delete', async ({
  page: p,
  browser,
}) => {
  await p.goto('/')
  await link(p, 'Launch Workspace').click()
  await expect(heading(p, 'Start with a client request.')).toBeVisible()
  await button(p, 'Collapse sidebar').click()
  await button(p, 'Expand sidebar').click()
  await link(p, 'Create Project').click()
  await button(p, 'Save draft').click()
  await expect(p.getByRole('alert')).toContainText('name')
  const name = p.getByLabel('Project name'),
    request = p.getByLabel('Client request', { exact: true })
  await name.fill('Paper store')
  await p.getByLabel('Client name').fill('Orchid')
  await p.getByLabel('Project description').fill('Catalogue and checkout')
  await button(p, 'Use sample').click()
  await expect(request).toHaveValue(/e-commerce/)
  await button(p, 'Expand input').click()
  await button(p, 'Collapse input').click()
  await button(p, 'Clear input').click()
  await p.getByRole('dialog').getByRole('button', { name: 'Clear input' }).click()
  await expect(request).toHaveValue('')
  await expect(p.getByRole('dialog')).toHaveCount(0)
  await request.fill('Keep this client text private.\nSecond line.')
  await button(p, 'Analyse request').click()
  await expect(p.getByRole('dialog')).toContainText('This analysis uses')
  await button(p, 'Keep editing').click()
  await button(p, 'My Projects').click()
  await expect(p.getByRole('dialog')).toContainText('unsaved')
  await button(p, 'Keep editing').click()
  await button(p, 'Save draft').click()
  await expect(p).toHaveURL(/app\/projects\/[\da-f-]+$/)
  const url = p.url()
  await p.reload()
  await expect(request).toHaveValue('Keep this client text private.\nSecond line.')
  await expect(p.getByLabel('Client name')).toHaveValue('Orchid')
  await expect(p.getByLabel('Project description')).toHaveValue('Catalogue and checkout')
  await request.fill('Updated content')
  await p.getByRole('combobox', { name: 'Status' }).selectOption('active')
  await button(p, 'Save changes').click()
  await expect(p.locator('.save-status')).toHaveText('Saved')
  const other = await browser.newContext()
  const otherPage = await other.newPage()
  await otherPage.goto(url)
  await expect(otherPage.getByRole('alert')).toContainText('Project not found')
  await other.close()
  await button(p, 'My Projects').click()
  await expect(heading(p, 'Paper store')).toBeVisible()
  await p.getByRole('button', { name: /^draft$/i }).click()
  await expect(heading(p, 'No matching projects')).toBeVisible()
  await p.getByRole('button', { name: /^active$/i }).click()
  await p.getByRole('searchbox').fill('zzz')
  await expect(heading(p, 'No matching projects')).toBeVisible()
  await p.getByRole('searchbox').fill('orchid')
  await button(p, 'Actions for Paper store').click()
  await button(p, 'Rename').click()
  await p.getByLabel('Project name').fill('Orchid shop')
  await button(p, 'Save name').click()
  await heading(p, 'Orchid shop').click()
  await expect(request).toHaveValue('Updated content')
  await button(p, 'My Projects').click()
  await button(p, 'Actions for Orchid shop').click()
  await button(p, 'Delete').click()
  await button(p, 'Cancel').click()
  await button(p, 'Actions for Orchid shop').click()
  await button(p, 'Delete').click()
  await button(p, 'Delete project').click()
  await expect(heading(p, 'Start with a client request.')).toBeVisible()
  await p.reload()
  await expect(heading(p, 'Start with a client request.')).toBeVisible()
})

test('sample evidence, brief, workflow and scenario controls', async ({ page: p }) => {
  await p.emulateMedia({ reducedMotion: 'reduce' })
  await p.goto('/')
  await link(p, 'Try Interactive Demo').click()
  await expect(p).toHaveURL(/#demo$/)
  await button(p, 'Analyse sample').click()
  await button(p, 'Launch window').click()
  await expect(p.locator('blockquote mark')).toHaveText('quickly')
  await button(p, 'Budget').click()
  await expect(p.getByText('No source text')).toBeVisible()
  await button(p, 'View questions').click()
  await expect(p.locator('.result-panel li')).toHaveCount(4)
  await button(p, 'See project brief').click()
  await expect(heading(p, 'Needs clarification')).toBeVisible()
  await button(p, 'Replay demo').click()
  await expect(button(p, 'Analyse sample')).toBeVisible()
  await link(p, 'How It Works').click()
  for (const title of [
    'Analyse requirements',
    'Identify missing details',
    'Run project preflight',
    'Ask smart questions',
    'Generate project brief',
    'Paste request',
  ]) {
    await button(p, title).click()
    await expect(button(p, title)).toHaveAttribute('aria-pressed', 'true')
  }
  await link(p, 'Innovations').click()
  await button(p, 'Launch').click()
  await expect(heading(p, 'The deadline slips')).toBeVisible()
  await button(p, 'Dual Perspective AI').click()
  await button(p, 'Fast delivery').click()
  await expect(p.locator('.pair')).toContainText('two weeks')
  await button(p, 'Requirement Ripple Effect').click()
  await button(p, 'User accounts').click()
  await expect(p.locator('.network')).toContainText('Recovery')
  await button(p, 'Online payments').click()
  await expect(p.locator('.network')).toContainText('Refunds')
})

test('pointer, animation, reduced motion and persistent theme', async ({ page: p }) => {
  await p.goto('/')
  await button(p, 'Replay sample').click()
  await expect
    .poll(() => p.locator('.scanner').evaluate((el) => parseFloat(getComputedStyle(el).opacity)))
    .toBeGreaterThan(0)
  await p.locator('.art-stage').hover({ position: { x: 65, y: 115 } })
  await expect(p.locator('.cursor')).toHaveClass(/drag/)
  await p.mouse.move(980, 240)
  await expect
    .poll(() => p.locator('.tilt').evaluate((el) => getComputedStyle(el).transform))
    .not.toBe('none')
  await link(p, 'Analyse a Request').hover({ position: { x: 28, y: 20 } })
  await expect(p.locator('.cursor')).toHaveClass(/link/)
  await expect
    .poll(() =>
      p
        .locator('.hero-actions .magnet')
        .first()
        .evaluate((el) => getComputedStyle(el).transform),
    )
    .not.toBe('none')
  await button(p, 'Switch to dark mode').click()
  await p.reload()
  await expect(p.locator('html')).toHaveAttribute('data-theme', 'dark')
  await button(p, 'Switch to light mode').click()
  await p.emulateMedia({ reducedMotion: 'reduce' })
  await p.reload()
  await expect(p.locator('.cursor')).toHaveCount(0)
  await expect(button(p, 'Replay sample')).toHaveCount(0)
  await expect(p.locator('.paper-row')).toHaveCount(4)
  await expect(p.locator('.hero-word').first()).toHaveCSS('opacity', '1')
  await expect(p.locator('html')).toHaveCSS('scroll-behavior', 'auto')
  await link(p, 'Analyse a Request').click()
  await expect(heading(p, 'New project')).toBeVisible()
})

for (const width of [360, 390, 430, 768, 1024, 1440, 1920]) {
  test('layout and navigation at ' + width + 'px', async ({ page: p }) => {
    await p.setViewportSize({ width, height: width < 800 ? 844 : 940 })
    await p.emulateMedia({ reducedMotion: 'reduce' })
    async function fits() {
      await p.evaluate(() => document.fonts.ready)
      await expect
        .poll(() => p.evaluate(() => document.documentElement.scrollWidth - window.innerWidth))
        .toBeLessThanOrEqual(0)
      const clipped = await p
        .locator('h1,h2,.btn,.hero-line,.paper-row,.network span,.fields label,.request-top')
        .evaluateAll((items) =>
          items
            .filter((e) => {
              const r = e.getBoundingClientRect()
              return (
                r.width && (r.x < -1 || r.right > innerWidth + 1 || e.scrollWidth - e.clientWidth > 2)
              )
            })
            .map((e) => e.textContent),
        )
      expect(clipped).toEqual([])
    }
    await p.goto('/')
    await button(p, 'Requirement Ripple Effect').click()
    await expect(p.locator('.network')).toBeVisible()
    await fits()
    if (width <= 940) {
      await button(p, 'Toggle navigation').click()
      await p.getByRole('navigation', { name: 'Mobile' }).getByText('Live Demo').click()
    } else await link(p, 'Live Demo').click()
    await button(p, 'Analyse sample').click()
    await expect(button(p, 'Visual direction')).toBeVisible()
    await fits()
    await link(p, 'Analyse a Request').click()
    await expect(button(p, 'Save draft')).toBeVisible()
    await fits()
    if (width <= 840)
      expect(await p.locator('.desk').evaluate((el) => el.getBoundingClientRect().x)).toBe(0)
    await p.getByLabel('Project name').fill('Long project name '.repeat(6))
    await button(p, 'Save draft').click()
    await expect(heading(p, 'Edit project')).toBeVisible()
    if (width <= 840) await button(p, 'Open navigation').click()
    await link(p, 'Dashboard').click()
    await expect(p.locator('.row-link')).toBeVisible()
    await fits()
    if (width <= 840) await button(p, 'Open navigation').click()
    await link(p, 'Settings').click()
    await expect(p.getByText(/Connected to the BriefReady API/)).toBeVisible()
    await fits()
  })
}

test('keyboard navigation keeps a draft intact and demo opens separately', async ({ page: p }) => {
  await p.goto('/app/new')
  const input = p.getByLabel('Client request', { exact: true })
  await p.getByLabel('Project name').fill('Private project')
  await input.fill('A private draft with keyboard navigation')
  await link(p, 'New Project').press('Enter')
  await expect(input).toHaveValue('A private draft with keyboard navigation')
  await button(p, 'Analyse request').press('Enter')
  await expect(p.getByRole('dialog')).toBeVisible()
  const opening = p.waitForEvent('popup')
  await link(p, 'Open sample demo').press('Enter')
  const sample = await opening
  await expect(sample).toHaveURL(/#demo$/)
  await expect(sample.getByText('Sample client request')).toBeVisible()
  await expect(sample.locator('body')).not.toContainText('private draft')
  await sample.close()
  await expect(input).toHaveValue('A private draft with keyboard navigation')
  await button(p, 'Clear input').press('Enter')
  await p.keyboard.press('Escape')
  await expect(p.getByRole('dialog')).toHaveCount(0)
  await expect(input).toHaveValue('A private draft with keyboard navigation')
  await link(p, 'Dashboard').press('Enter')
  await button(p, 'Discard edits').press('Enter')
  await expect(heading(p, 'Dashboard')).toBeVisible()
})
