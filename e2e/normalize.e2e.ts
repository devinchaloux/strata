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
  doc.layers = [{ ...doc.layers[0], id: 'bars', label: 'Bars', role: 'bars', displayOrder: 0, data: { spans } }]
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
