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
  await expect(page.getByRole('button', { name: /^Boundary/ })).toBeHidden()

  await page.getByText('Segments', { exact: true }).click()
  await expect(page.getByRole('button', { name: /^Boundary/ })).toBeVisible()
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

test('Merge waits greyed in the bar until two neighbours are selected, and says why', async ({ page }) => {
  const bar = page.locator('.block-title').filter({ hasText: 'Segments' })
  const merge = bar.getByRole('button', { name: 'Merge', exact: true })
  await expect(merge).toBeDisabled()
  await expect(merge).toHaveAttribute('title', /\w/)
  // The first press opens the Inspector, so what is compared is the bar with a selection and without.
  const spans = page.locator('[data-span-id]')
  // Two spans side by side on one layer.
  const [first, second] = await spans.evaluateAll((els) => {
    const at = els.map((el, i) => ({ i, r: el.getBoundingClientRect() })).sort((a, b) => a.r.top - b.r.top || a.r.left - b.r.left)
    const k = at.findIndex((s, j) => j > 0 && Math.abs(s.r.top - at[j - 1].r.top) < 1 && Math.abs(s.r.left - at[j - 1].r.right) < 6)
    return [at[k - 1].i, at[k].i]
  })
  await spans.nth(first).click()
  await expect(merge).toBeDisabled()
  const x = (await merge.boundingBox())!.x
  await page.keyboard.down('Shift')
  await spans.nth(second).click()
  await page.keyboard.up('Shift')
  await expect(merge).toBeEnabled()
  expect((await merge.boundingBox())!.x).toBe(x)
})
