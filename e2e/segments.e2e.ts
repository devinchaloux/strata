/**
 * The Segments block's main gestures: selecting a span, deleting it and
 * undoing, which block's tools show, and hiding the names in every block.
 */
import { test, expect } from '@playwright/test'
import { addStreamsWith, openDemo } from './helpers'

test.beforeEach(async ({ page }) => {
  await openDemo(page)
})

test('Delete removes the selected span, and undo brings it back', async ({ page }) => {
  const spans = page.locator('[data-span-id]')
  const before = await spans.count()
  await spans.nth(5).click()
  await page.keyboard.press('Delete')
  await expect(page.getByText('Deleted 1 span')).toBeVisible()
  await expect(spans).toHaveCount(before - 1)
  await page.keyboard.press('Control+z')
  await expect(spans).toHaveCount(before)
})

test('only the block being edited shows its tools', async ({ page }) => {
  await addStreamsWith(page, 'Kick')
  // Adding Streams makes it the block being edited.
  await expect(page.getByRole('button', { name: 'Stream', exact: true })).toBeVisible()
  await expect(page.getByRole('button', { name: /^Boundary/ })).toBeHidden()

  await page.getByText('Segments', { exact: true }).click()
  await expect(page.getByRole('button', { name: /^Boundary/ })).toBeVisible()
  await expect(page.getByRole('button', { name: 'Stream', exact: true })).toBeHidden()
})

test('hiding the names hides them in every block', async ({ page }) => {
  await addStreamsWith(page, 'Kick')
  await expect(page.getByText('Sections', { exact: true })).toBeVisible()
  await page.getByRole('button', { name: 'Hide the names in every block' }).click()
  await expect(page.getByText('Sections', { exact: true })).toBeHidden()
  await expect(page.getByText('Kick', { exact: true })).toBeHidden()
})

test('Quick pick shows on Q for a Segments selection, and leaving Segments puts it away', async ({ page }) => {
  const quick = page.getByRole('toolbar', { name: 'Quick pick' }).or(page.locator('[aria-label="Quick pick"]'))
  await page.locator('[data-span-id]').nth(5).click()
  await expect(quick.first()).toBeHidden()
  await page.keyboard.press('q')
  await expect(quick.first()).toBeVisible()
  // It stays inside the window, even for a span at the right-hand end.
  await expect.poll(async () => { const b = (await quick.first().boundingBox())!; return b.x + b.width }).toBeLessThanOrEqual(page.viewportSize()!.width)
  await addStreamsWith(page, 'Kick')
  await expect(quick.first()).toBeHidden()
  await page.getByText('Segments', { exact: true }).click()
  await page.locator('[data-span-id]').nth(5).click()
  await expect(quick.first()).toBeHidden()
  await page.keyboard.press('q')
  await expect(quick.first()).toBeVisible()
})
