import { readFileSync } from 'node:fs'
import { expect, test, type Page } from '@playwright/test'

const shots = process.env.SHOTS
const shot = async (page: Page, name: string) => {
  if (shots) await page.screenshot({ path: `${shots}/${name}.png`, fullPage: true })
}

async function addPerson(page: Page, name: string) {
  await page.getByLabel('Name').fill(name)
  await page.getByLabel('Date of birth').fill('1975-04-02')
  await page.getByRole('button', { name: 'Save' }).click()
}

async function addReading(page: Page, digits: string) {
  await page.getByRole('button', { name: 'New reading' }).click()
  for (const [question, answer] of [['Rested', 'Yes'], ['Exercise', 'No'], ['Caffeine', 'No'], ['Smoking', 'No'], ['toilet', 'No']])
    await page.getByRole('group', { name: new RegExp(question) }).getByRole('button', { name: answer }).click()
  for (const d of digits) await page.getByRole('button', { name: d, exact: true }).click()
  await page.getByRole('button', { name: 'Save reading' }).click()
}

test('people, readings, graphs, check, exports and offline use', async ({ page, context }, info) => {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))

  await page.goto('/')
  await page.getByRole('button', { name: 'Add the first person' }).click()
  await addPerson(page, 'Ana')
  await addReading(page, '1358675')
  await expect(page.getByRole('heading', { name: 'High', exact: true })).toBeVisible()
  await shot(page, 'result')

  await page.reload()
  await page.getByRole('button', { name: 'Done' }).click()
  await expect(page.getByText('Latest reading: High')).toBeVisible()
  await shot(page, 'home')

  await page.getByRole('button', { name: 'New reading' }).click()
  await shot(page, 'entry')
  await page.getByRole('button', { name: /Home/ }).click()

  await page.getByRole('button', { name: 'People' }).click()
  await page.getByRole('button', { name: 'Add person' }).click()
  await addPerson(page, 'Ben')
  await page.getByRole('button', { name: /Ben/ }).click()
  await expect(page.getByText('No readings yet.')).toBeVisible()
  await addReading(page, '18510090')
  await expect(page.getByRole('alert')).toContainText('911')
  await page.getByRole('button', { name: 'Done' }).click()

  await page.getByRole('button', { name: 'Graphs' }).click()
  for (const period of ['Day', 'Week', 'Month', 'Year']) {
    await page.getByRole('button', { name: period, exact: true }).click()
    await expect(page.locator('.recharts-line-dots').first()).toBeVisible()
  }
  await page.getByRole('button', { name: 'Week', exact: true }).click()
  await shot(page, 'graphs')
  await page.getByRole('button', { name: /Home/ }).click()

  await page.getByRole('button', { name: '7-day check' }).click()
  await page.getByRole('button', { name: 'Start a 7-day check' }).click()
  await expect(page.getByText(/of 28 readings in place/)).toBeVisible()
  await shot(page, 'check')
  await page.getByRole('button', { name: /Home/ }).click()

  await page.getByRole('button', { name: 'Export', exact: true }).click()
  for (const [button, file] of [['Save backup file', 'backup.json'], ['Export CSV', 'readings.csv'], ['Create PDF', 'report.pdf']]) {
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: button }).click()])
    await download.saveAs(info.outputPath(file))
  }
  expect(readFileSync(info.outputPath('readings.csv'), 'utf8')).toContain('Ben')

  // Restore into an empty app.
  await page.evaluate(() => new Promise((done) => { const r = indexedDB.deleteDatabase('familybp'); r.onsuccess = r.onblocked = done }))
  await page.reload()
  await page.getByLabel('Backup file').setInputFiles(info.outputPath('backup.json'))
  await page.getByRole('button', { name: 'Restore', exact: true }).click()
  await expect(page.getByText('Backup restored.')).toBeVisible()

  await page.evaluate(() => navigator.serviceWorker.ready)
  await context.setOffline(true)
  await page.goto('/')
  await expect(page.getByRole('button', { name: /Ana/ })).toBeVisible()
  expect(errors).toEqual([])
})
