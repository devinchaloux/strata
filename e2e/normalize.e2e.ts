/**
 * Normalize's Steady between ramps ("Normalize Reads in BPM"): the tempo map
 * reads in BPM only, folded under a summary, and a corner can be dragged on
 * the diagram as well as stepped in the list.
 */
import { readFileSync } from 'node:fs'
import { test, expect } from '@playwright/test'
import { E2E_ORIGIN } from './helpers'

test('the tempo map reads in BPM, and a corner drags on the diagram', async ({ page }) => {
  // The demo, with a bar layer: 24 bars steady at 120 BPM, then 16 ramping up to 140.
  const doc = JSON.parse(readFileSync('public/demos/alive.strata', 'utf8'))
  const times = [0]
  for (let k = 0; k < 40; k++) {
    const bpm = k < 24 ? 120 : 120 + ((k - 23) * 20) / 16
    times.push(times[k] + 240 / bpm)
  }
  const spans = times.slice(1).map((t, k) => ({ id: `bar${k}`, startTime: times[k], endTime: t, label: String(k + 1) }))
  // Phrases of 4 bars over them, for corners on phrase lines.
  const phrases = Array.from({ length: 10 }, (_, k) => ({ id: `ph${k}`, startTime: times[k * 4], endTime: times[k * 4 + 4], label: null }))
  doc.layers = [
    { ...doc.layers[0], id: 'bars', label: 'Bars', role: 'bars', displayOrder: 0, data: { spans } },
    { ...doc.layers[0], id: 'phrases', label: 'Phrases', role: undefined, displayOrder: 1, data: { spans: phrases } },
  ]
  const url = `${E2E_ORIGIN}/e2e/ramp.strata`
  await page.route(url, (route) => route.fulfill({ contentType: 'application/json', body: JSON.stringify(doc) }))
  await page.goto(`/?src=${encodeURIComponent(url)}`)
  await page.getByRole('button', { name: 'Edit a copy' }).click()

  await page.locator('button[title="Number, count, elide, and normalize bars."]').click()
  await page.getByText('Normalize…', { exact: true }).click()
  await expect(page.getByRole('radio', { name: 'Steady between ramps' })).toBeChecked()
  await page.getByRole('button', { name: /Show the tempo map/ }).click()
  const map = page.getByLabel('Tempo map')
  await expect(map).toContainText('120.00 BPM')
  await expect(map).toContainText('→')
  await expect(map).not.toContainText('/bar')

  const corner = page.locator('[data-normalize-corner="0"]')
  const box = (await corner.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + 20)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2 - 60, box.y + 20, { steps: 6 })
  await page.mouse.up()
  await expect(page.getByRole('button', { name: 'Back to proposed' })).toBeVisible()
})

test('a steady stretch takes a typed tempo, marked as yours, with a way back', async ({ page }) => {
  // The demo, with a bar layer: 24 bars steady at 120 BPM, then 16 ramping up to 140.
  const doc = JSON.parse(readFileSync('public/demos/alive.strata', 'utf8'))
  const times = [0]
  for (let k = 0; k < 40; k++) times.push(times[k] + 240 / (k < 24 ? 120 : 120 + ((k - 23) * 20) / 16))
  const spans = times.slice(1).map((t, k) => ({ id: `bar${k}`, startTime: times[k], endTime: t, label: String(k + 1) }))
  doc.layers = [{ ...doc.layers[0], id: 'bars', label: 'Bars', role: 'bars', displayOrder: 0, data: { spans } }]
  const url = `${E2E_ORIGIN}/e2e/ramp-typed.strata`
  await page.route(url, (route) => route.fulfill({ contentType: 'application/json', body: JSON.stringify(doc) }))
  await page.goto(`/?src=${encodeURIComponent(url)}`)
  await page.getByRole('button', { name: 'Edit a copy' }).click()
  await page.locator('button[title="Number, count, elide, and normalize bars."]').click()
  await page.getByText('Normalize…', { exact: true }).click()
  await page.getByRole('button', { name: /Show the tempo map/ }).click()
  const map = page.getByLabel('Tempo map')
  await map.getByRole('button', { name: '120.00 BPM' }).click()
  await page.getByRole('textbox', { name: 'Steady tempo (BPM)' }).fill('121')
  await page.keyboard.press('Enter')
  await expect(map.getByRole('button', { name: '121 BPM' })).toBeVisible()
  await expect(map).toContainText('yours')
  // Esc in the field leaves the field, not Normalize.
  await map.getByRole('button', { name: '121 BPM' }).click()
  await page.keyboard.press('Escape')
  await expect(map).toBeVisible()
  await map.getByRole('button', { name: 'fitted' }).click()
  await expect(map.getByRole('button', { name: '120.00 BPM' })).toBeVisible()
  await expect(map).not.toContainText('yours')
})

test('Corners on Phrases lines puts every movable corner on a phrase line', async ({ page }) => {
  const doc = JSON.parse(readFileSync('public/demos/alive.strata', 'utf8'))
  const times = [0]
  for (let k = 0; k < 40; k++) times.push(times[k] + 240 / (k < 24 ? 120 : 120 + ((k - 23) * 20) / 16))
  const spans = times.slice(1).map((t, k) => ({ id: `bar${k}`, startTime: times[k], endTime: t, label: String(k + 1) }))
  const phrases = Array.from({ length: 10 }, (_, k) => ({ id: `ph${k}`, startTime: times[k * 4], endTime: times[k * 4 + 4], label: null }))
  doc.layers = [
    { ...doc.layers[0], id: 'bars', label: 'Bars', role: 'bars', displayOrder: 0, data: { spans } },
    { ...doc.layers[0], id: 'phrases', label: 'Phrases', role: undefined, displayOrder: 1, data: { spans: phrases } },
  ]
  const url = `${E2E_ORIGIN}/e2e/ramp-phrases.strata`
  await page.route(url, (route) => route.fulfill({ contentType: 'application/json', body: JSON.stringify(doc) }))
  await page.goto(`/?src=${encodeURIComponent(url)}`)
  await page.getByRole('button', { name: 'Edit a copy' }).click()
  await page.locator('button[title="Number, count, elide, and normalize bars."]').click()
  await page.getByText('Normalize…', { exact: true }).click()
  await page.getByRole('combobox', { name: 'Corners on' }).selectOption({ label: 'Phrases lines' })
  await page.getByRole('button', { name: /Show the tempo map/ }).click()
  // Every corner's "ends at bar N" is a multiple of 4: the phrases' last bars.
  const ends = await page.getByLabel('Tempo map').getByText(/^ends at bar \d+$/).allTextContents()
  expect(ends.length).toBeGreaterThan(0)
  for (const e of ends) expect(Number(e.replace(/\D/g, '')) % 4).toBe(0)
})

test('the Tempo menus keep still as the pointer crosses their rows, and stay off the play bar', async ({ page }) => {
  const doc = JSON.parse(readFileSync('public/demos/alive.strata', 'utf8'))
  const times = [0]
  for (let k = 0; k < 40; k++) times.push(times[k] + 240 / (k < 24 ? 120 : 120 + ((k - 23) * 20) / 16))
  const spans = times.slice(1).map((t, k) => ({ id: `bar${k}`, startTime: times[k], endTime: t, label: String(k + 1) }))
  doc.layers = [{ ...doc.layers[0], id: 'bars', label: 'Bars', role: 'bars', displayOrder: 0, data: { spans } }]
  const url = `${E2E_ORIGIN}/e2e/ramp-tempo.strata`
  await page.route(url, (route) => route.fulfill({ contentType: 'application/json', body: JSON.stringify(doc) }))
  await page.goto(`/?src=${encodeURIComponent(url)}`)
  await page.getByRole('button', { name: 'Edit a copy' }).click()
  await page.getByRole('button', { name: 'Add widget' }).click()
  await page.getByRole('button', { name: /^Tempo/ }).first().click()
  await page.getByText('Tempo', { exact: true }).first().click()

  await page.getByRole('button', { name: /^View/ }).click()
  const menu = page.locator('[data-radix-popper-content-wrapper]').last()
  // Where the menu sits and how tall it is, as the pointer crosses each row: within a pixel of rounding.
  const tops: number[] = []
  const heights: number[] = []
  for (const row of ['As marked', 'Smoothed', 'Deviation', 'Tempo map']) {
    await page.getByText(row, { exact: true }).hover()
    await page.waitForTimeout(150)
    const b = (await menu.boundingBox())!
    tops.push(b.y)
    heights.push(b.height)
  }
  expect(Math.max(...tops) - Math.min(...tops)).toBeLessThanOrEqual(1.5)
  expect(Math.max(...heights) - Math.min(...heights)).toBeLessThanOrEqual(1.5)
  await page.keyboard.press('Escape')

  await page.getByRole('button', { name: /^Scale/ }).click()
  const scale = (await page.locator('[data-radix-popper-content-wrapper]').last().boundingBox())!
  const viewport = page.viewportSize()!
  expect(scale.y + scale.height).toBeLessThanOrEqual(viewport.height - 48)
})
