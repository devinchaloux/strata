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

test('zoom works from the play bar, and the Inspector widens by its edge', async ({ page }) => {
  const level = page.getByLabel('Zoom level')
  const fit = page.getByRole('button', { name: 'Fit', exact: true })
  const atFit = await level.textContent()
  await page.getByRole('button', { name: 'Zoom in' }).click()
  await expect(level).not.toHaveText(atFit!)
  await fit.click()
  await expect(level).toHaveText(atFit!)

  await page.getByRole('button', { name: '100%', exact: true }).click()
  await expect(level).toHaveText('100%')

  await page.getByRole('button', { name: 'Expand inspector' }).click()
  const edge = page.getByRole('separator', { name: 'Inspector width' })
  const box = (await edge.boundingBox())!
  await page.mouse.move(box.x + 4, 300)
  await page.mouse.down()
  await page.mouse.move(box.x - 116, 300, { steps: 4 })
  await page.mouse.up()
  const wide = (await edge.boundingBox())!
  expect(box.x - wide.x).toBeGreaterThan(110)
  await page.reload()
  await page.getByRole('button', { name: 'Edit a copy' }).click()
  await page.getByRole('button', { name: 'Expand inspector' }).click()
  expect(Math.abs((await edge.boundingBox())!.x - wide.x)).toBeLessThan(2)
})

test('the ruler measures the selected span', async ({ page }) => {
  await page.getByTitle(/^Large-scale form\. Click to make active/).click()
  const label = await page.getByText('Rotation 2', { exact: true }).last().boundingBox()
  await page.mouse.click(label!.x + label!.width / 2, label!.y + label!.height + 14)
  await expect(page.getByRole('img', { name: 'The selection lasts 1:00' })).toBeVisible()
})

test('a dialog dims right up to the video, which stays off the app bar', async ({ page }) => {
  await openDemo(page)
  await page.getByRole('button', { name: 'Expand inspector' }).click()
  const video = page.locator('div.z-60')
  const before = (await video.boundingBox())!
  await page.getByTitle('Document settings').click()
  await expect(page.getByRole('dialog')).toBeVisible()
  await expect.poll(async () => (await video.boundingBox())!.x).toBeGreaterThan(before.x + 100)
  const during = (await video.boundingBox())!
  expect(during.y).toBeCloseTo(before.y, 0)
  const hole = await page.evaluate(() => document.documentElement.style.getPropertyValue('--modal-hole'))
  expect(hole).toContain(`${Math.floor(during.x)}px ${Math.floor(during.y)}px`)
})
