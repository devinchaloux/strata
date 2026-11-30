/**
 * The Streams block's main gestures (widgets/streams.md): drawing a span by
 * dragging in a stream's row, moving it by its body, an overlapping span
 * opening a new row, undo, and the warning before removing the block.
 */
import { test, expect } from '@playwright/test'
import { addStreamsWith, drag, inspectedRange, openDemo, rowY } from './helpers'

test.beforeEach(async ({ page }) => {
  await openDemo(page)
  await addStreamsWith(page, 'Kick')
})

test('dragging in a row draws a span, and its body moves it', async ({ page }) => {
  await drag(page, 400, 560, await rowY(page, 'Kick'))
  const drawn = await inspectedRange(page, 'Kick')
  expect(drawn).toMatch(/^\d+:\d\d–\d+:\d\d$/)

  // The inspector opened beside the timeline, so find the span again.
  const y = await rowY(page, 'Kick')
  await drag(page, 420, 500, y)
  const moved = await inspectedRange(page, 'Kick')
  expect(moved).not.toBe(drawn)
})

test('a span drawn over another goes on a new row of the same stream', async ({ page }) => {
  await drag(page, 400, 560, await rowY(page, 'Kick'))
  // Drawn from empty space before the first span, across it.
  const y = await rowY(page, 'Kick')
  const span = await page.locator('svg rect[style*="cursor: pointer"]').filter({ visible: true }).evaluateAll((rects, rowMid) => {
    const hit = rects.map((r) => r.getBoundingClientRect()).find((b) => b.top < rowMid && b.bottom > rowMid)
    return hit ? { left: hit.left, right: hit.right } : null
  }, y)
  expect(span).not.toBeNull()
  await drag(page, span!.left - 40, span!.right - 10, y)
  await expect(page.getByText('It overlapped, so it went on a new row')).toBeVisible()
})

test('undo takes a drawn span away', async ({ page }) => {
  await drag(page, 400, 560, await rowY(page, 'Kick'))
  await expect(page.getByText(/^Kick · /)).toBeVisible()
  await page.keyboard.press('Control+z')
  await expect(page.getByText(/^Kick · /)).toBeHidden()
})

test('removing a block that holds analysis warns first, and Keep it keeps it', async ({ page }) => {
  await drag(page, 400, 560, await rowY(page, 'Kick'))
  await page.getByRole('button', { name: 'Streams settings' }).click()
  await page.getByRole('button', { name: 'Remove Streams' }).click()
  await expect(page.getByText('Remove Streams? This deletes analysis.')).toBeVisible()
  await page.getByRole('button', { name: 'Keep it' }).click()
  await expect(page.getByText('Kick', { exact: true }).first()).toBeVisible()

  await page.getByRole('button', { name: 'Streams settings' }).click()
  await page.getByRole('button', { name: 'Remove Streams' }).click()
  await page.getByRole('button', { name: 'Delete Streams' }).click()
  await expect(page.getByText('Kick', { exact: true })).toHaveCount(0)
})

test('Fill sections fills a stream section by section, landing on the guide lines', async ({ page }) => {
  await page.getByRole('button', { name: 'Fill sections' }).click()
  const y = await rowY(page, 'Kick')
  await page.mouse.click(500, y)
  // Fill off, then select the filled span: it starts and ends on guide lines, not where the click was.
  await page.keyboard.press('Escape')
  await page.mouse.click(500, y)
  const range = await inspectedRange(page, 'Kick')
  expect(range).toMatch(/^\d+:\d\d–\d+:\d\d$/)
  // One section has no guide line inside it, so Split ▾ can't cut it at the guides.
  await page.getByRole('button', { name: /^Split/ }).click()
  await expect(page.getByRole('menuitem', { name: /At the guides \(0\)/ })).toBeVisible()
})
