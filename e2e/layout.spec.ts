import { expect, test, type Page } from '@playwright/test'

// iOS Safari zooms the whole page when a field with text under 16px is focused,
// and the zoom stays, which makes every screen scroll sideways.
async function checkScreen(page: Page, screen: string) {
  const result = await page.evaluate(() => {
    const width = document.documentElement.clientWidth
    return {
      overflow: document.documentElement.scrollWidth - width,
      tooWide: [...document.querySelectorAll<HTMLElement>('.app *')]
        .filter((e) => !e.closest('.people, svg, .recharts-wrapper') && e.getBoundingClientRect().right > width + 0.5)
        .map((e) => `${e.tagName}.${e.className}`),
      smallFields: [...document.querySelectorAll('input:not([type=checkbox]), select, textarea')]
        .filter((e) => parseFloat(getComputedStyle(e).fontSize) < 16)
        .map((e) => e.outerHTML.slice(0, 80)),
    }
  })
  expect.soft(result, screen).toEqual({ overflow: 0, tooWide: [], smallFields: [] })
}

for (const width of [320, 393]) {
  test(`no sideways scrolling or focus zoom at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 852 })
    await page.goto('/#/person')
    await checkScreen(page, 'add person')
    for (const name of ['Jose Ignacio', 'Maximiliano Fernando de la Santisima']) {
      await page.goto('/#/person')
      await page.getByLabel('Name').fill(name)
      await page.getByLabel('Date of birth').fill('1957-04-02')
      await page.getByRole('button', { name: 'Save' }).click()
      await expect(page.getByText(`${name}, age`)).toBeVisible()
    }
    await page.goto('/#/new')
    for (const group of await page.locator('.question').all()) await group.getByRole('button', { name: 'No' }).click()
    await checkScreen(page, 'new reading')
    for (const d of '188118188') await page.getByRole('button', { name: d, exact: true }).click()
    await checkScreen(page, 'new reading, filled')
    await page.getByLabel('Note (optional)').fill('x'.repeat(200))
    await page.getByRole('button', { name: 'Save reading' }).click()
    await expect(page.getByRole('heading', { name: 'Very high' })).toBeVisible()
    await checkScreen(page, 'result')
    await page.goto('/#/check')
    await page.getByRole('button', { name: 'Start a 7-day check' }).click()
    await expect(page.locator('table')).toBeVisible()
    for (const route of ['', 'history', 'graphs', 'check', 'people', 'settings']) {
      await page.goto(`/#/${route}`)
      await expect(page.locator('h1')).toBeVisible()
      await checkScreen(page, route || 'home')
    }
  })
}
