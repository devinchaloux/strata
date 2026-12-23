/**
 * Tools that reach across widgets (docs/decisions.md, "Tools Reach Across
 * Widgets"): a click in Segments that leaves Streams being edited, the keys
 * that go on to Segments, Normalize's second door in Tempo, and the folds in
 * Streams' strip, brush and Inspector.
 */
import { readFileSync } from 'node:fs'
import { test, expect, type Page } from '@playwright/test'
import { E2E_ORIGIN, addStreamsWith, drag, openDemo, rowY } from './helpers'

const streamsTools = (page: Page) => page.getByRole('button', { name: 'Stream', exact: true })
const segmentsTools = (page: Page) => page.getByRole('button', { name: /^Boundary/ })

test('while editing Streams, a click on a Segments section selects it without switching, and a double-click switches', async ({ page }) => {
  await openDemo(page)
  await addStreamsWith(page, 'Kick')
  const section = page.locator('[data-span-id]').nth(5)
  await section.click()
  await expect(page.locator('[data-inspector-label]')).toBeVisible()
  await expect(streamsTools(page)).toBeVisible()
  await expect(segmentsTools(page)).toBeHidden()

  // Delete stays with Streams: the section is still there.
  const count = await page.locator('[data-span-id]').count()
  await page.keyboard.press('Delete')
  await expect(page.getByText(/^Delete works in Streams now/)).toBeVisible()
  await expect(page.locator('[data-span-id]')).toHaveCount(count)

  // Q goes on to Segments, for the section selected there.
  await page.keyboard.press('q')
  await expect(page.getByRole('toolbar', { name: 'Quick pick' })).toBeVisible()
  await page.keyboard.press('q')
  await expect(page.getByRole('toolbar', { name: 'Quick pick' })).toBeHidden()

  await section.dblclick()
  await expect(segmentsTools(page)).toBeVisible()
  await expect(streamsTools(page)).toBeHidden()
  await page.keyboard.press('Delete')
  await expect(page.locator('[data-span-id]')).toHaveCount(count - 1)
})

test('three guide layers share one strip row, with a switch', async ({ page }) => {
  await openDemo(page)
  await addStreamsWith(page, 'Kick')
  await page.getByRole('button', { name: /^Guides:/ }).click()
  const boxes = page.locator('[data-radix-popper-content-wrapper] input[type=checkbox]')
  // The first is Show guides; the next three are layers.
  for (const k of [1, 2, 3]) await boxes.nth(k).check()
  await page.keyboard.press('Escape')
  const strips = page.locator('[aria-label^="Sections from "]')
  await expect(strips).toHaveCount(1)
  const before = await strips.getAttribute('aria-label')
  await page.getByRole('button', { name: /^Strip shows / }).click()
  await page.getByRole('menuitem').filter({ hasNotText: '✓' }).first().click()
  await expect(strips).toHaveCount(1)
  expect(await strips.getAttribute('aria-label')).not.toBe(before)
})

test('an empty Pattern field waits behind Pattern…', async ({ page }) => {
  await openDemo(page)
  await addStreamsWith(page, 'Kick')
  await drag(page, 400, 560, await rowY(page, 'Kick'))
  await page.keyboard.press('Escape')
  await page.locator('svg rect[data-section-body]').first().click()
  await page.getByRole('button', { name: 'Playing', exact: true }).click()
  await page.getByRole('option').nth(1).click()
  const patterns = page.getByRole('radiogroup', { name: 'Fill pattern' })
  await expect(patterns).toBeHidden()
  await page.getByRole('button', { name: 'Pattern…' }).click()
  await patterns.getByRole('radio').nth(1).click()
  await expect(patterns).toBeVisible()
  await expect(page.getByRole('button', { name: 'Pattern…' })).toBeHidden()
})

test('Tempo’s Normalize… opens the same panel under Tempo, which stays while a corner drags in Segments', async ({ page }) => {
  // A bar layer: 24 bars steady at 120 BPM, then 16 ramping up to 140, with Tempo reading it.
  const doc = JSON.parse(readFileSync('public/demos/alive.strata', 'utf8'))
  const times = [0]
  for (let k = 0; k < 40; k++) times.push(times[k] + 240 / (k < 24 ? 120 : 120 + ((k - 23) * 20) / 16))
  const spans = times.slice(1).map((t, k) => ({ id: `bar${k}`, startTime: times[k], endTime: t, label: String(k + 1) }))
  doc.layers = [{ ...doc.layers[0], id: 'bars', label: 'Bars', role: 'bars', displayOrder: 0, data: { spans } }]
  const url = `${E2E_ORIGIN}/e2e/tempo-door.strata`
  await page.route(url, (route) => route.fulfill({ contentType: 'application/json', body: JSON.stringify(doc) }))
  await page.goto(`/?src=${encodeURIComponent(url)}`)
  await page.getByRole('button', { name: 'Edit a copy' }).click()
  await page.getByRole('button', { name: 'Add widget' }).click()
  await page.getByRole('button', { name: /Tempo/ }).first().click()
  await page.getByText('Tempo', { exact: true }).first().click()

  await page.getByRole('button', { name: 'Normalize…', exact: true }).click()
  const panel = page.getByRole('group', { name: 'Normalize 40 bars' })
  await expect(panel).toHaveCount(1)
  const corner = page.locator('[data-normalize-corner="0"]')
  const box = (await corner.boundingBox())!
  await page.mouse.move(box.x + box.width / 2, box.y + 20)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2 - 60, box.y + 20, { steps: 6 })
  await page.mouse.up()
  await expect(panel).toHaveCount(1)
  await panel.getByRole('button', { name: /Show the tempo map/ }).click()
  await expect(page.getByRole('button', { name: 'Back to proposed' })).toBeVisible()
  await panel.getByRole('button', { name: /^Apply to/ }).click()
  await expect(panel).toHaveCount(0)
})
