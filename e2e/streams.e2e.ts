/**
 * The Streams block's main gestures (widgets/streams.md): a drag selects a
 * block of time across streams and the tools and keys act on it, a click in
 * silence switches a cell on, Alt-drag draws freely and moves a strand, an
 * overlapping section opens a new row, undo, selecting and the Inspector, the
 * strip, grouping, the right-click menus, and the warning before removing the
 * block.
 */
import { test, expect, type Page } from '@playwright/test'
import { addStream, addStreamsWith, drag, inspectedRange, openDemo, rowY } from './helpers'

test.beforeEach(async ({ page }) => {
  await openDemo(page)
  await addStreamsWith(page, 'Kick')
})

/** Guides off: no grid, so a drag selects exact times. */
async function guidesOff(page: Page): Promise<void> {
  await page.getByRole('button', { name: /^Guides:/ }).click()
  await page.getByRole('checkbox', { name: 'Show guides' }).uncheck()
  await page.keyboard.press('Escape')
}

/** Alt-drag: freehand, off the guides' cells. */
async function altDrag(page: Page, x0: number, x1: number, y: number): Promise<void> {
  await page.keyboard.down('Alt')
  await drag(page, x0, x1, y)
  await page.keyboard.up('Alt')
}

/** A press, a drag from one row to another, and a release. */
async function dragAcross(page: Page, x0: number, y0: number, x1: number, y1: number): Promise<void> {
  await page.mouse.move(x0, y0)
  await page.mouse.down()
  await page.mouse.move((x0 + x1) / 2, (y0 + y1) / 2, { steps: 4 })
  await page.mouse.move(x1, y1, { steps: 4 })
  await page.mouse.up()
}

/** Drag over a stretch of a stream, make it sound at the middle step, and let go of it. */
async function fill(page: Page, x0: number, x1: number, y: number): Promise<void> {
  await drag(page, x0, x1, y)
  await page.keyboard.press('2')
  await page.keyboard.press('Escape')
}

test('Alt-drag draws a section freehand, and moves one by its body', async ({ page }) => {
  await guidesOff(page)
  await altDrag(page, 400, 560, await rowY(page, 'Kick'))
  const drawn = await inspectedRange(page, 'Kick')
  expect(drawn).toMatch(/^\d+:\d\d–\d+:\d\d$/)

  // The inspector opened beside the timeline, so find the span again.
  const y = await rowY(page, 'Kick')
  await altDrag(page, 420, 500, y)
  const moved = await inspectedRange(page, 'Kick')
  expect(moved).not.toBe(drawn)
})

test('a section drawn over another goes on a new row of the same stream', async ({ page }) => {
  await guidesOff(page)
  await altDrag(page, 400, 560, await rowY(page, 'Kick'))
  // Drawn from empty space before the first span, across it.
  const y = await rowY(page, 'Kick')
  const span = await page.locator('svg rect[data-section-body]').filter({ visible: true }).evaluateAll((rects, rowMid) => {
    const hit = rects.map((r) => r.getBoundingClientRect()).find((b) => b.top < rowMid && b.bottom > rowMid)
    return hit ? { left: hit.left, right: hit.right } : null
  }, y)
  expect(span).not.toBeNull()
  await altDrag(page, span!.left - 40, span!.right - 10, y)
  await expect(page.getByText('It overlapped, so it went on a new row')).toBeVisible()
})

test('undo takes back what a number filled', async ({ page }) => {
  await drag(page, 400, 560, await rowY(page, 'Kick'))
  await expect(page.locator('svg rect[data-section-body]')).toHaveCount(0)
  await page.keyboard.press('2')
  await expect(page.locator('svg rect[data-section-body]')).toHaveCount(1)
  await page.keyboard.press('Control+z')
  await expect(page.locator('svg rect[data-section-body]')).toHaveCount(0)
})

test('removing a block that holds analysis warns first, and Keep it keeps it', async ({ page }) => {
  await fill(page, 400, 560, await rowY(page, 'Kick'))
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

test('a click in silence switches the stream on for that section, landing on the guide lines', async ({ page }) => {
  const y = await rowY(page, 'Kick')
  await page.mouse.click(500, y)
  // Then select it: it starts and ends on guide lines, not where the click was.
  await page.mouse.click(500, y)
  const range = await inspectedRange(page, 'Kick')
  expect(range).toMatch(/^\d+:\d\d–\d+:\d\d$/)
  // One section has no guide line inside it, so Edit ▾ can't split it at the guides.
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  await expect(page.getByRole('menuitem', { name: /Split at the guide lines \(0\)/ })).toBeVisible()
})

/** The left and right edges of the stream span in a row, from its body's hit area. */
async function spanEdges(page: Page, y: number): Promise<[number, number]> {
  const edges = await page.locator('svg rect[data-section-body]').evaluateAll((rects, rowMid) => {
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
  await fill(page, 400, 560, y)
  const [, right] = await spanEdges(page, await rowY(page, 'Kick'))
  // Pull the end most of the way to the next guide line, but not onto it.
  const next = (await guideXs(page)).filter((x) => x > right + 8).sort((a, b) => a - b)[0]
  await drag(page, right - 1, next - 6, await rowY(page, 'Kick'))
  const [, landed] = await spanEdges(page, await rowY(page, 'Kick'))
  expect(Math.abs(landed - next)).toBeLessThan(1.5)
})

test('in the grid, a section’s end still drags instead of switching cells', async ({ page }) => {
  await page.mouse.click(500, await rowY(page, 'Kick'))
  // Select it, so the side panel opens and the timeline settles.
  await page.mouse.click(500, await rowY(page, 'Kick'))
  const before = await inspectedRange(page, 'Kick')
  const y = await rowY(page, 'Kick')
  const [, right] = await spanEdges(page, y)
  await drag(page, right - 1, right + 40, y)
  const after = await inspectedRange(page, 'Kick')
  // Same start, later end: the end moved, and nothing was painted.
  expect(after.split('–')[0]).toBe(before.split('–')[0])
  expect(after.split('–')[1]).not.toBe(before.split('–')[1])
})

test('a right-click splits a section at the guide line nearest the pointer', async ({ page }) => {
  await fill(page, 420, 700, await rowY(page, 'Kick'))
  await page.waitForTimeout(300)
  const y = await rowY(page, 'Kick')
  const [left, right] = await spanEdges(page, y)
  const inside = (await guideXs(page)).filter((x) => x > left + 4 && x < right - 4)
  expect(inside.length).toBeGreaterThan(0)
  await page.mouse.click(inside[0] + 3, y, { button: 'right' })
  await page.getByRole('menuitem', { name: /^Split at the guide line here/ }).click()
  await expect(page.getByText(/^Split at \d/)).toBeVisible()
  const pieces = await sections(page, 'Kick')
  expect(pieces.length).toBe(2)
  // The cut is on that line, not where the pointer was (the pieces abut there).
  expect(Math.abs((pieces[0][1] - pieces[0][0]) / (right - left) - (inside[0] - left) / (right - left))).toBeLessThan(0.02)
})

test('the edge two touching pieces share drags for both, as a Segments boundary does', async ({ page }) => {
  await fill(page, 420, 700, await rowY(page, 'Kick'))
  await page.mouse.click(560, await rowY(page, 'Kick'))
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  await page.getByRole('menuitem', { name: /Split at the guide lines/ }).click()
  await page.waitForTimeout(300)
  const y = await rowY(page, 'Kick')
  const bodies = () =>
    page.locator('svg rect[data-section-body]').evaluateAll(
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

/** The left and right edges of every section in a row, left to right. */
async function sections(page: Page, name: string): Promise<Array<[number, number]>> {
  const y = await rowY(page, name)
  return page.locator('svg rect[data-section-body]').evaluateAll(
    (rects, rowMid) => rects.map((r) => r.getBoundingClientRect()).filter((b) => b.top < rowMid && b.bottom > rowMid && b.width > 3).map((b) => [b.left, b.right] as [number, number]).sort((a, b) => a[0] - b[0]),
    y,
  )
}

test('Shift-click selects sections in two streams, and the Inspector sets both', async ({ page }) => {
  await addStream(page, 'Snare')
  for (const n of ['Kick', 'Snare']) await fill(page, 420, 700, await rowY(page, n))
  await page.mouse.click(500, await rowY(page, 'Kick'))
  // mouse.click takes no modifiers: hold Shift on the keyboard.
  await page.keyboard.down('Shift')
  await page.mouse.click(500, await rowY(page, 'Snare'))
  await page.keyboard.up('Shift')
  await expect(page.getByText('2 sections', { exact: true })).toBeVisible()
  await page.getByRole('group', { name: 'Prominence', exact: true }).getByRole('button', { name: 'Foreground' }).click()
  // Both strands are now the thickest: 20 px tall.
  for (const n of ['Kick', 'Snare']) {
    const h = await page.locator('[data-section] polygon').evaluateAll((ps, rowMid) => ps.map((p) => p.getBoundingClientRect()).filter((b) => b.top < rowMid && b.bottom > rowMid).map((b) => b.height), await rowY(page, n))
    expect(Math.max(...h)).toBeGreaterThan(18)
  }
})

test('a stretch picked in the strip, then a number, sets the selected streams there', async ({ page }) => {
  await fill(page, 300, 900, await rowY(page, 'Kick'))
  const before = (await sections(page, 'Kick')).length
  await page.locator('[data-stream-row]').filter({ hasText: 'Kick' }).getByRole('button').first().click()
  await page.locator('[data-strip-cell]').nth(4).click({ modifiers: ['Shift'] })
  await expect(page.locator('[data-in-hand]')).toContainText('in 1 stream')
  await page.keyboard.press('3')
  await expect(page.getByText(/^Foreground: .* in 1 stream/)).toBeVisible()
  // Cut where the stretch begins and ends: more sections than before.
  expect((await sections(page, 'Kick')).length).toBeGreaterThan(before)
})

test('Split at every guide line, then ⌘J merges the pieces back', async ({ page }) => {
  await fill(page, 300, 900, await rowY(page, 'Kick'))
  const [[l, r]] = await sections(page, 'Kick')
  await page.mouse.click((l + r) / 2, await rowY(page, 'Kick'))
  const n0 = (await sections(page, 'Kick')).length
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  const at = page.getByRole('menuitem', { name: /Split at the guide lines/ })
  await at.click()
  const n1 = (await sections(page, 'Kick')).length
  expect(n1).toBeGreaterThan(n0)
  // Select them all along the stream, then merge.
  const all = await sections(page, 'Kick')
  await page.mouse.click((all[0][0] + all[0][1]) / 2, await rowY(page, 'Kick'))
  // The Inspector opened and the timeline narrowed: measure again.
  const now = await sections(page, 'Kick')
  await page.keyboard.down('Shift')
  await page.mouse.click((now[now.length - 1][0] + now[now.length - 1][1]) / 2, await rowY(page, 'Kick'))
  await page.keyboard.up('Shift')
  await page.keyboard.press('Control+j')
  await expect(page.getByText(/^Merged \d+ sections/)).toBeVisible()
  expect((await sections(page, 'Kick')).length).toBe(n0)
})

test('Shift-click stream names and ⌘G puts them in a group', async ({ page }) => {
  await addStream(page, 'Snare')
  await page.locator('[data-stream-row]').filter({ hasText: 'Kick' }).getByRole('button').first().click()
  await page.locator('[data-stream-row]').filter({ hasText: 'Snare' }).getByRole('button').first().click({ modifiers: ['Shift'] })
  await expect(page.getByRole('button', { name: 'Edit', exact: true })).toBeEnabled()
  await page.keyboard.press('Control+g')
  // Both are drums, so the group takes the family's name.
  await expect(page.locator('[data-group-row]')).toContainText('Drums')
})

test('right-click on a section offers Segments’ menu, and its prominence', async ({ page }) => {
  await fill(page, 400, 560, await rowY(page, 'Kick'))
  // The Inspector opened and narrowed the timeline: find it again.
  const [[l, r]] = await sections(page, 'Kick')
  await page.mouse.click((l + r) / 2, await rowY(page, 'Kick'), { button: 'right' })
  await expect(page.getByRole('menuitem', { name: /Split at the playhead/ })).toBeVisible()
  // The menu keeps clear of the play bar along the bottom of the window (48 px).
  const menu = await page.getByRole('menu').boundingBox()
  const height = page.viewportSize()!.height
  expect(menu!.y + menu!.height).toBeLessThanOrEqual(height - 48)
  await page.getByRole('menuitem', { name: /^Background/ }).click()
  await expect(page.getByRole('group', { name: 'Prominence', exact: true }).getByRole('button', { name: 'Background' })).toHaveAttribute('aria-pressed', 'true')
})

/** One of the Inspector's three Ramp buttons. */
const rampIs = (page: Page, name: string) => page.getByRole('group', { name: 'Ramp', exact: true }).getByRole('button', { name, exact: true })

test('a drag selects a block across streams, on the guide lines, and the keys act on all of it', async ({ page }) => {
  for (const n of ['Snare', 'Hi-hat']) await addStream(page, n)
  const all = ['Kick', 'Snare', 'Hi-hat']
  await dragAcross(page, 420, await rowY(page, 'Hi-hat'), 700, await rowY(page, 'Kick'))
  // Selecting adds nothing; the block starts and ends on guide lines.
  await expect(page.locator('[data-in-hand]')).toContainText('in 3 streams')
  await expect(page.locator('[data-range-band]')).toHaveCount(3)
  await expect(page.locator('svg rect[data-section-body]')).toHaveCount(0)
  const band = (await page.locator('[data-range-band]').first().boundingBox())!
  const guides = await guideXs(page)
  for (const edge of [band.x, band.x + band.width]) expect(Math.min(...guides.map((x) => Math.abs(x - edge)))).toBeLessThan(1.5)
  // A number fills it, and it stays selected for the next key.
  await page.keyboard.press('1')
  for (const n of all) expect((await sections(page, n)).length).toBe(1)
  await expect(page.getByText('3 sections in 3 streams')).toBeVisible()
  await page.keyboard.press('r')
  await expect(rampIs(page, 'Up')).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('Shift+R')
  await expect(rampIs(page, 'Down')).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('Delete')
  await expect(page.locator('svg rect[data-section-body]')).toHaveCount(0)
  await expect(page.locator('[data-in-hand]')).toContainText('in 3 streams')
  // Undo brings the sections back, and the Inspector with them.
  await page.keyboard.press('Control+z')
  await expect(page.getByText('3 sections in 3 streams')).toBeVisible()
})

test('a block over part of a section changes only that part', async ({ page }) => {
  await fill(page, 300, 900, await rowY(page, 'Kick'))
  await page.waitForTimeout(300)
  const [[l, r]] = await sections(page, 'Kick')
  // From the middle of the section, inside one cell.
  const y = await rowY(page, 'Kick')
  await drag(page, (l + r) / 2, (l + r) / 2 + 8, y)
  await expect(page.locator('[data-in-hand]')).toContainText('in 1 stream')
  // Nothing has been cut yet.
  expect((await sections(page, 'Kick')).length).toBe(1)
  await page.getByRole('group', { name: 'Prominence tools' }).getByRole('button', { name: 'Foreground' }).click()
  expect((await sections(page, 'Kick')).length).toBe(3)
  await page.getByRole('button', { name: 'Edit', exact: true }).click()
  await page.getByRole('menuitem', { name: /^Clear/ }).click()
  const left = await sections(page, 'Kick')
  expect(left.length).toBe(2)
  expect(left[1][0] - left[0][1]).toBeGreaterThan(5)
})

test('a click away lets go of a block, and adds nothing; the next click adds', async ({ page }) => {
  const y = await rowY(page, 'Kick')
  await drag(page, 420, 500, y)
  await expect(page.locator('[data-in-hand]')).toBeVisible()
  await page.mouse.click(700, await rowY(page, 'Kick'))
  await expect(page.locator('[data-in-hand]')).toBeHidden()
  await expect(page.locator('svg rect[data-section-body]')).toHaveCount(0)
  await page.mouse.click(700, await rowY(page, 'Kick'))
  await expect(page.locator('svg rect[data-section-body]')).toHaveCount(1)
})

test('Shift-drag stretches a block, and its right-click menu acts on it', async ({ page }) => {
  await addStream(page, 'Snare')
  await drag(page, 420, 440, await rowY(page, 'Snare'))
  await page.waitForTimeout(300)
  const band = (await page.locator('[data-range-band]').first().boundingBox())!
  await page.keyboard.down('Shift')
  await drag(page, 700, 720, await rowY(page, 'Kick'))
  await page.keyboard.up('Shift')
  await expect(page.locator('[data-in-hand]')).toContainText('in 2 streams')
  expect((await page.locator('[data-range-band]').first().boundingBox())!.width).toBeGreaterThan(band.width)
  await page.mouse.click(600, await rowY(page, 'Kick'), { button: 'right' })
  await page.getByRole('menuitem', { name: /^Foreground/ }).click()
  await expect(page.getByText('2 sections in 2 streams')).toBeVisible()
})

test('selecting moves none of the tools: they wait, greyed, in their places', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 800 })
  // The Inspector stays open, so only the tools themselves could move anything.
  await page.getByRole('button', { name: 'Expand inspector' }).click()
  const names = ['Background', 'Middle', 'Foreground', 'Ramp', 'Edit']
  const tool = (n: string) => page.getByRole('button', { name: n, exact: true }).first()
  const spots = () => Promise.all(names.map(async (n) => (await tool(n).boundingBox())!.x))
  for (const n of names) await expect(tool(n)).toBeDisabled()
  const before = await spots()
  await drag(page, 420, 500, await rowY(page, 'Kick'))
  await page.keyboard.press('2')
  await expect(tool('Ramp')).toBeEnabled()
  expect(await spots()).toEqual(before)
})

test('Alt-click on a section name in the strip switches the selected streams on in every section of that kind', async ({ page }) => {
  await page.locator('[data-stream-row]').filter({ hasText: 'Kick' }).getByRole('button').first().click()
  const cell = page.locator('[data-strip-cell]').filter({ hasText: /^Drop$/ }).first()
  await cell.click({ modifiers: ['Alt'] })
  await expect(page.getByText(/^Kick on in every Drop \(\d+\)/)).toBeVisible()
  const drops = await page.locator('[data-strip-cell]').filter({ hasText: /^Drop$/ }).count()
  expect((await sections(page, 'Kick')).length).toBeGreaterThan(0)
  expect((await sections(page, 'Kick')).length).toBeLessThanOrEqual(drops)
  // Again: they are all on, so all go off.
  await cell.click({ modifiers: ['Alt'] })
  await expect(page.getByText(/^Kick off in every Drop/)).toBeVisible()
  expect((await sections(page, 'Kick')).length).toBe(0)
})

test('a prominence in the tool row sets the selected section', async ({ page }) => {
  await page.mouse.click(700, await rowY(page, 'Kick'))
  await page.keyboard.press('Escape')
  await page.mouse.click(700, await rowY(page, 'Kick'))
  await page.getByRole('group', { name: 'Prominence tools' }).getByRole('button', { name: 'Background' }).click()
  const inspector = page.getByRole('group', { name: 'Prominence', exact: true })
  await expect(inspector.getByRole('button', { name: 'Background' })).toHaveAttribute('aria-pressed', 'true')
})

test('Mark prominence in Other stays, at the number typed', async ({ page }) => {
  const open = () => page.getByRole('button', { name: 'Streams settings' }).click()
  await open()
  await page.getByLabel('Mark prominence in').selectOption('custom')
  await page.keyboard.press('Escape')
  await open()
  await expect(page.getByLabel('Mark prominence in')).toHaveValue('custom')
  const steps = page.getByLabel('How many steps')
  await expect(steps).toHaveValue('7')
  await steps.fill('')
  await steps.pressSequentially('10')
  await steps.press('Enter')
  await page.keyboard.press('Escape')
  await open()
  await expect(page.getByLabel('How many steps')).toHaveValue('10')
})

test('nothing moves when another widget becomes the one being edited', async ({ page }) => {
  // The buttons at the right of each widget's bar, and the ruler under them all.
  const spots = async () => {
    const boxes = [page.getByRole('button', { name: 'Streams settings' }), page.getByRole('button', { name: 'Segments settings' }), page.getByRole('button', { name: 'Hide the names in every block' })]
    return Promise.all(boxes.map((b) => b.boundingBox()))
  }
  const streamsTools = page.getByRole('button', { name: 'Stream', exact: true })
  await expect(streamsTools).toBeVisible()
  const before = await spots()
  await page.getByText('Segments', { exact: true }).first().click()
  await expect(streamsTools).toBeHidden()
  expect(await spots()).toEqual(before)

  // A widget's own ⋯ doesn't make it the one being edited.
  await page.getByRole('button', { name: 'Streams settings' }).click()
  await page.getByLabel('Mark prominence in').selectOption('5')
  await expect(streamsTools).toBeHidden()
  expect(await spots()).toEqual(before)
})

test('two streams ramp together from the tool row', async ({ page }) => {
  await addStream(page, 'Hi-hat')
  await page.mouse.click(700, await rowY(page, 'Kick'))
  await page.mouse.click(700, await rowY(page, 'Hi-hat'))
  await dragAcross(page, 690, await rowY(page, 'Hi-hat'), 700, await rowY(page, 'Kick'))
  await page.getByRole('button', { name: 'Ramp', exact: true }).click()
  await page.getByRole('menuitem', { name: /^Up/ }).click()
  await expect(rampIs(page, 'Up')).toHaveAttribute('aria-pressed', 'true')
})

test('a ramp goes the way chosen, turns round, and ends at the level set', async ({ page }) => {
  // The first click switches the stream on there; the second selects it.
  await page.mouse.click(700, await rowY(page, 'Kick'))
  await page.mouse.click(700, await rowY(page, 'Kick'))
  // The height of the strand's line at each end, read off the drawing.
  const heights = async () => {
    const points = (await page.locator('[data-section] polyline').first().getAttribute('points'))!.split(' ').map((p) => Number(p.split(',')[1]))
    return { from: points[0], to: points[points.length - 1] }
  }
  await page.getByRole('button', { name: 'Ramp', exact: true }).click()
  await page.getByRole('menuitem', { name: /^Up/ }).click()
  const up = await heights()
  // Higher on the screen is a smaller y.
  expect(up.to).toBeLessThan(up.from)
  await rampIs(page, 'Down').click()
  const down = await heights()
  expect(down.to).toBeGreaterThan(down.from)
  await page.getByLabel('Ends at').selectOption({ label: 'Silence' })
  expect((await heights()).to).toBeGreaterThan(down.to)
  // A fade out slopes all the way to the floor, with no step at its end.
  const ends = (await page.locator('[data-section] polyline').first().getAttribute('points'))!.split(' ').slice(1)
  expect(new Set(ends).size).toBe(1)
  await rampIs(page, 'None').click()
  await expect(page.getByLabel('Ends at')).toBeHidden()
})

test('a stream that isn’t in the list is added by name', async ({ page }) => {
  await page.getByRole('button', { name: 'Stream', exact: true }).click()
  await page.getByRole('button', { name: 'Add your own stream' }).click()
  await page.getByLabel('Name', { exact: true }).fill('Foghorn choir')
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(page.getByText('Foghorn choir', { exact: true })).toBeVisible()
})

test('in a small window the bar stays one line, with its tools in a menu', async ({ page }) => {
  const dots = page.getByRole('button', { name: 'Streams settings' })
  await dots.click()
  await page.getByLabel('Mark prominence in').selectOption('custom')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Expand inspector' }).click()
  const bar = page.locator('.block-title').filter({ hasText: 'Streams' })
  for (const width of [1440, 1100, 850, 700]) {
    await page.setViewportSize({ width, height: 800 })
    // Nothing spills out of the tools' share of the bar, and the bar doesn't grow.
    await expect.poll(() => bar.evaluate((el) => el.children[el.children.length - 2].scrollWidth - el.children[el.children.length - 2].clientWidth)).toBeLessThanOrEqual(1)
    expect((await bar.boundingBox())!.height).toBe(32)
    // The play bar's last control is still on it, and zoom is somewhere on the page, once.
    const gear = (await page.getByRole('button', { name: 'Playback settings' }).boundingBox())!
    expect(gear.x + gear.width).toBeLessThan(width - 288)
    await expect(page.getByLabel('Zoom level')).toHaveCount(1)
  }
  await page.getByRole('button', { name: 'Tools' }).click()
  await expect(page.getByRole('button', { name: 'Ramp', exact: true })).toBeDisabled()
  await expect(page.getByRole('button', { name: 'Stream', exact: true })).toBeVisible()
})
