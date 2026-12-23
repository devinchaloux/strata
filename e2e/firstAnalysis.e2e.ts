/**
 * Fixes from a first analysis (docs/decisions.md, "Fixes From a First
 * Analysis"): nothing covers the ruler's end, and a label that names a type
 * offers it.
 */
import { test, expect } from '@playwright/test'
import { openDemo } from './helpers'

test.beforeEach(async ({ page }) => {
  await openDemo(page)
})

test('the last label on the ruler is not covered by the zoom controls', async ({ page }) => {
  // The ruler's last time label, at the fit.
  const label = page.locator('svg text').filter({ hasText: /^\d+:\d\d$/ }).last()
  const box = await label.boundingBox()
  expect(box).not.toBeNull()
  const hit = await page.evaluate(([x, y]) => document.elementFromPoint(x, y)?.closest('button') !== null, [box!.x + box!.width / 2, box!.y + box!.height / 2])
  expect(hit).toBe(false)
})

test('a new empty layer offers Quick setup, and a label that names a type offers it', async ({ page }) => {
  await page.getByRole('button', { name: /Add layer/ }).click()
  await page.keyboard.type('Test')
  await page.getByRole('button', { name: 'Create' }).click()
  await page.getByRole('button', { name: 'Quick setup by tempo: Test' }).click()
  await page.getByRole('button', { name: 'Fill Test' }).click()

  // Add layer's popover fades out over the new row; a click before it has gone lands on it.
  await expect(page.locator('[data-radix-popper-content-wrapper]')).toHaveCount(0)
  // The new layer's spans have no type yet: click one in its row.
  const name = await page.getByTitle(/^Test\. Click to make active/).boundingBox()
  const spans = await page.locator('[data-span-id]').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().toJSON()))
  const inRow = spans.find((r) => name && r.width > 20 && Math.abs(r.top + r.height / 2 - (name.y + name.height / 2)) < 14)
  expect(inRow).toBeTruthy()
  // Near its top: the layer below draws its labels over this row's lower half.
  await page.mouse.click(inRow!.left + inRow!.width / 2, inRow!.top + 6)
  const label = page.getByPlaceholder('Unlabeled')
  await label.fill('Intro')
  const offer = page.getByRole('button', { name: /^Set type: Intro/ })
  await expect(offer).toBeVisible()
  await offer.click()
  await expect(offer).toBeHidden()
  await expect(label).toHaveValue('Intro')
})
