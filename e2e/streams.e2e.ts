/**
 * The Streams block's main gestures (widgets/streams.md): drawing a span by
 * dragging in a stream's row, moving it by its body, an overlapping span
 * opening a new row, undo, and the warning before removing the block.
 */
import { test, expect, type Page } from '@playwright/test'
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
  await expect(page.getByRole('menuitem', { name: /At every guide line \(0\)/ })).toBeVisible()
})

/** The left and right edges of the stream span in a row, from its body's hit area. */
async function spanEdges(page: Page, y: number): Promise<[number, number]> {
  const edges = await page.locator('svg rect[style*="cursor: pointer"]').evaluateAll((rects, rowMid) => {
    const hit = rects.map((r) => r.getBoundingClientRect()).find((b) => b.top < rowMid && b.bottom > rowMid && b.width > 3)
    return hit ? [hit.left, hit.right] : null
  }, y)
  if (!edges) throw new Error('No span in that row')
  return edges as [number, number]
}

/** Where the guide lines are, across the page. */
async function guideXs(page: Page): Promise<number[]> {
  return page.locator('svg line[stroke-dasharray="2 3"]').evaluateAll((ls) => ls.map((l) => l.getBoundingClientRect().left))
}

test('a dragged end snaps onto a guide line', async ({ page }) => {
  const y = await rowY(page, 'Kick')
  await drag(page, 400, 560, y)
  const [, right] = await spanEdges(page, await rowY(page, 'Kick'))
  // Pull the end most of the way to the next guide line, but not onto it.
  const next = (await guideXs(page)).filter((x) => x > right + 8).sort((a, b) => a - b)[0]
  await drag(page, right - 1, next - 6, await rowY(page, 'Kick'))
  const [, landed] = await spanEdges(page, await rowY(page, 'Kick'))
  expect(Math.abs(landed - next)).toBeLessThan(1.5)
})

test('while filling sections, an end still drags instead of painting', async ({ page }) => {
  await page.getByRole('button', { name: 'Fill sections' }).click()
  await page.mouse.click(500, await rowY(page, 'Kick'))
  // Select the span with painting off, so the side panel opens and the timeline settles, then paint again.
  await page.keyboard.press('Escape')
  await page.mouse.click(500, await rowY(page, 'Kick'))
  const before = await inspectedRange(page, 'Kick')
  await page.keyboard.press('p')
  const y = await rowY(page, 'Kick')
  const [, right] = await spanEdges(page, y)
  await drag(page, right - 1, right + 40, y)
  const after = await inspectedRange(page, 'Kick')
  // Same start, later end: the end moved, and nothing was painted.
  expect(after.split('–')[0]).toBe(before.split('–')[0])
  expect(after.split('–')[1]).not.toBe(before.split('–')[1])
})

test('Split at a guide line I click cuts the span at the line nearest the click', async ({ page }) => {
  // Fill several sections, so a guide line falls inside the span.
  await page.getByRole('button', { name: 'Fill sections' }).click()
  const y = await rowY(page, 'Kick')
  await drag(page, 420, 700, y)
  await page.keyboard.press('Escape')
  await page.mouse.click(560, await rowY(page, 'Kick'))
  await page.getByRole('button', { name: /^Split/ }).click()
  await page.getByRole('menuitem', { name: /At a guide line I click/ }).click()
  // Measure only once split mode is on and the side panel has settled the timeline.
  await expect(page.getByText(/to split it at the nearest guide line/)).toBeVisible()
  await page.waitForTimeout(300)
  const y2 = await rowY(page, 'Kick')
  const [left, right] = await spanEdges(page, y2)
  const inside = (await guideXs(page)).filter((x) => x > left + 4 && x < right - 4)
  expect(inside.length).toBeGreaterThan(0)
  await page.mouse.move(inside[0] - 20, y2)
  await page.mouse.move(inside[0] + 3, y2, { steps: 5 })
  await expect(page.locator('[data-split-target]')).toHaveCount(1)
  await page.mouse.click(inside[0] + 3, y2)
  await expect(page.getByText(/^Split at /)).toBeVisible()
  const pieces = await page.locator('svg rect[style*="cursor: pointer"]').evaluateAll((rects, rowMid) => rects.map((r) => r.getBoundingClientRect()).filter((b) => b.top < rowMid && b.bottom > rowMid && b.width > 3).length, y2)
  expect(pieces).toBe(2)
})

test('the edge two touching pieces share drags for both, as a Segments boundary does', async ({ page }) => {
  await page.getByRole('button', { name: 'Fill sections' }).click()
  await drag(page, 420, 700, await rowY(page, 'Kick'))
  await page.keyboard.press('Escape')
  await page.mouse.click(560, await rowY(page, 'Kick'))
  await page.getByRole('button', { name: /^Split/ }).click()
  await page.getByRole('menuitem', { name: /At every guide line/ }).click()
  await page.waitForTimeout(300)
  const y = await rowY(page, 'Kick')
  const bodies = () =>
    page.locator('svg rect[style*="cursor: pointer"]').evaluateAll(
      (rects, rowMid) => rects.map((r) => r.getBoundingClientRect()).filter((b) => b.top < rowMid && b.bottom > rowMid && b.width > 3).map((b) => [b.left, b.right]).sort((a, b) => a[0] - b[0]),
      y,
    )
  const before = await bodies()
  expect(before.length).toBeGreaterThan(1)
  const edge = before[0][1]
  await drag(page, edge, edge + 30, y)
  const after = await bodies()
  // Still touching: the first piece's end and the second's start moved together.
  expect(after.length).toBe(before.length)
  expect(Math.abs(after[0][1] - after[1][0])).toBeLessThan(1)
  expect(after[0][1]).toBeGreaterThan(edge + 5)
  // Alt moves one end alone, as on Segments: the pieces part.
  const moved = after[0][1]
  await page.keyboard.down('Alt')
  await drag(page, moved, moved + 20, y)
  await page.keyboard.up('Alt')
  const apart = await bodies()
  expect(apart[1][0] - apart[0][1]).toBeGreaterThan(10)
})
