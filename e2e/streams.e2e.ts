/**
 * The Streams block's main gestures (widgets/streams.md): the grid (with
 * guides, a click or drag in silence switches streams on, a drag over
 * sections selects them, the eraser takes them away), drawing freely and moving a strand without
 * guides, an overlapping section opening a new row, undo, selecting and the
 * Inspector, the strip, grouping, the right-click menu, and the warning
 * before removing the block.
 */
import { test, expect, type Page } from '@playwright/test'
import { addStream, addStreamsWith, drag, inspectedRange, openDemo, rowY } from './helpers'

test.beforeEach(async ({ page }) => {
  await openDemo(page)
  await addStreamsWith(page, 'Kick')
})

/** Guides off: no grid, so a drag in a row draws a section freely. */
async function guidesOff(page: Page): Promise<void> {
  await page.getByRole('button', { name: /^Guides:/ }).click()
  await page.getByRole('checkbox', { name: 'Show guides' }).uncheck()
  await page.keyboard.press('Escape')
}

test('with guides off, dragging in a row draws a section, and its body moves it', async ({ page }) => {
  await guidesOff(page)
  await drag(page, 400, 560, await rowY(page, 'Kick'))
  const drawn = await inspectedRange(page, 'Kick')
  expect(drawn).toMatch(/^\d+:\d\d–\d+:\d\d$/)

  // The inspector opened beside the timeline, so find the span again.
  const y = await rowY(page, 'Kick')
  await drag(page, 420, 500, y)
  const moved = await inspectedRange(page, 'Kick')
  expect(moved).not.toBe(drawn)
})

test('a section drawn over another goes on a new row of the same stream', async ({ page }) => {
  await guidesOff(page)
  await drag(page, 400, 560, await rowY(page, 'Kick'))
  // Drawn from empty space before the first span, across it.
  const y = await rowY(page, 'Kick')
  const span = await page.locator('svg rect[data-section-body]').filter({ visible: true }).evaluateAll((rects, rowMid) => {
    const hit = rects.map((r) => r.getBoundingClientRect()).find((b) => b.top < rowMid && b.bottom > rowMid)
    return hit ? { left: hit.left, right: hit.right } : null
  }, y)
  expect(span).not.toBeNull()
  await drag(page, span!.left - 40, span!.right - 10, y)
  await expect(page.getByText('It overlapped, so it went on a new row')).toBeVisible()
})

test('undo takes back what a drag switched on', async ({ page }) => {
  await drag(page, 400, 560, await rowY(page, 'Kick'))
  await expect(page.locator('svg rect[data-section-body]')).toHaveCount(1)
  await page.keyboard.press('Control+z')
  await expect(page.locator('svg rect[data-section-body]')).toHaveCount(0)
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

test('a click in silence switches the stream on for that section, landing on the guide lines', async ({ page }) => {
  const y = await rowY(page, 'Kick')
  await page.mouse.click(500, y)
  // Then select it: it starts and ends on guide lines, not where the click was.
  await page.mouse.click(500, y)
  const range = await inspectedRange(page, 'Kick')
  expect(range).toMatch(/^\d+:\d\d–\d+:\d\d$/)
  // One section has no guide line inside it, so Split ▾ can't cut it at the guides.
  await page.getByRole('button', { name: /^Split/ }).click()
  await expect(page.getByRole('menuitem', { name: /At every guide line \(0\)/ })).toBeVisible()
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
  await drag(page, 400, 560, y)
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

test('Split at a guide line I click cuts the span at the line nearest the click', async ({ page }) => {
  // Fill several sections, so a guide line falls inside the span.
  const y = await rowY(page, 'Kick')
  await drag(page, 420, 700, y)
  await page.keyboard.press('Escape')
  await page.mouse.click(560, await rowY(page, 'Kick'))
  await page.getByRole('button', { name: /^Split/ }).click()
  await page.getByRole('menuitem', { name: /At a guide line I click/ }).click()
  // Measure only once split mode is on and the side panel has settled the timeline.
  await expect(page.getByText(/Splitting at a guide line/)).toBeVisible()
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
  const pieces = await page.locator('svg rect[data-section-body]').evaluateAll((rects, rowMid) => rects.map((r) => r.getBoundingClientRect()).filter((b) => b.top < rowMid && b.bottom > rowMid && b.width > 3).length, y2)
  expect(pieces).toBe(2)
})

test('the edge two touching pieces share drags for both, as a Segments boundary does', async ({ page }) => {
  await drag(page, 420, 700, await rowY(page, 'Kick'))
  await page.keyboard.press('Escape')
  await page.mouse.click(560, await rowY(page, 'Kick'))
  await page.getByRole('button', { name: /^Split/ }).click()
  await page.getByRole('menuitem', { name: /At every guide line/ }).click()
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
  for (const n of ['Kick', 'Snare']) await drag(page, 420, 700, await rowY(page, n))
  await page.keyboard.press('Escape')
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
  await drag(page, 300, 900, await rowY(page, 'Kick'))
  await page.keyboard.press('Escape')
  const before = (await sections(page, 'Kick')).length
  await page.locator('[data-stream-row]').filter({ hasText: 'Kick' }).getByRole('button').first().click()
  await page.locator('[data-strip-cell]').nth(4).click({ modifiers: ['Shift'] })
  await expect(page.locator('[data-in-hand]')).toContainText('in 1 stream')
  await page.keyboard.press('3')
  await expect(page.getByText(/^Foreground in /)).toBeVisible()
  // Cut where the stretch begins and ends: more sections than before.
  expect((await sections(page, 'Kick')).length).toBeGreaterThan(before)
})

test('Split at every guide line, then ⌘J merges the pieces back', async ({ page }) => {
  await drag(page, 300, 900, await rowY(page, 'Kick'))
  await page.keyboard.press('Escape')
  const [[l, r]] = await sections(page, 'Kick')
  await page.mouse.click((l + r) / 2, await rowY(page, 'Kick'))
  const n0 = (await sections(page, 'Kick')).length
  await page.getByRole('button', { name: /^Split/ }).click()
  const at = page.getByRole('menuitem', { name: /At every guide line/ })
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
  await expect(page.getByRole('button', { name: 'Group 2' })).toBeVisible()
  await page.keyboard.press('Control+g')
  // Both are drums, so the group takes the family's name.
  await expect(page.locator('[data-group-row]')).toContainText('Drums')
})

test('right-click on a section offers Segments’ menu, and its prominence', async ({ page }) => {
  await drag(page, 400, 560, await rowY(page, 'Kick'))
  // Drawing selects it, and the Inspector narrows the timeline: find it again.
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

test('the grid: one drag down across rows switches several streams on; the eraser takes cells away', async ({ page }) => {
  await addStream(page, 'Snare')
  await addStream(page, 'Hi-hat')
  const top = await rowY(page, 'Hi-hat')
  const bottom = await rowY(page, 'Kick')
  // From the top row to the bottom one, across a few sections.
  await page.mouse.move(420, top)
  await page.mouse.down()
  await page.mouse.move(560, (top + bottom) / 2, { steps: 4 })
  await page.mouse.move(700, bottom, { steps: 4 })
  await page.mouse.up()
  for (const n of ['Kick', 'Snare', 'Hi-hat']) expect((await sections(page, n)).length).toBe(1)
  // Nothing was selected, so the Inspector stayed shut and the timeline still.
  await expect(page.getByText(/^Kick · /)).toBeHidden()
  // The eraser, dragged across the snare's section from its middle, takes those cells away.
  await page.getByRole('button', { name: 'Eraser' }).click()
  const [[l, r]] = await sections(page, 'Snare')
  await drag(page, (l + r) / 2, r - 2, await rowY(page, 'Snare'))
  const after = await sections(page, 'Snare')
  expect(after.length).toBe(1)
  expect(after[0][1]).toBeLessThan(r - 10)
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
  await page.getByText('Kick', { exact: true }).first().click()
  await page.getByText('Hi-hat', { exact: true }).first().click({ modifiers: ['Shift'] })
  await page.getByRole('button', { name: 'Select sections' }).click()
  await page.getByRole('menuitem', { name: /^All of them \(2\)/ }).click()
  await page.getByRole('button', { name: 'Ramp', exact: true }).click()
  await page.getByRole('menuitem', { name: 'Across the whole section' }).click()
  await expect(page.getByLabel('Ramp each into what follows it')).toBeChecked()
})

test('a stream that isn’t in the list is added by name', async ({ page }) => {
  await page.getByRole('button', { name: 'Stream', exact: true }).click()
  await page.getByRole('button', { name: 'Add your own stream' }).click()
  await page.getByLabel('Name', { exact: true }).fill('Foghorn choir')
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(page.getByText('Foghorn choir', { exact: true })).toBeVisible()
})

test('a drag from a section selects what it crosses, in several streams, and takes nothing away', async ({ page }) => {
  await addStream(page, 'Hi-hat')
  const top = await rowY(page, 'Hi-hat')
  const bottom = await rowY(page, 'Kick')
  await page.mouse.move(500, top)
  await page.mouse.down()
  await page.mouse.move(700, bottom, { steps: 5 })
  await page.mouse.up()
  await page.mouse.move(520, top)
  await page.mouse.down()
  await page.mouse.move(680, bottom, { steps: 5 })
  await page.mouse.up()
  await expect(page.getByText('2 sections in 2 streams')).toBeVisible()
  for (const n of ['Kick', 'Hi-hat']) expect((await sections(page, n)).length).toBe(1)
})

test('the brush starts a section in blank space, and its chip puts it down', async ({ page }) => {
  const y = await rowY(page, 'Kick')
  await page.getByRole('group', { name: 'Prominence tools' }).getByRole('button', { name: 'Foreground' }).click()
  await drag(page, 500, 560, y)
  expect((await sections(page, 'Kick')).length).toBe(1)
  await page.locator('[data-in-hand]').click()
  await expect(page.locator('[data-in-hand]')).toBeHidden()
  await page.mouse.click(530, y)
  await expect(page.getByRole('group', { name: 'Prominence', exact: true }).getByRole('button', { name: 'Foreground' })).toHaveAttribute('aria-pressed', 'true')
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
  await page.getByRole('button', { name: 'Eraser' }).click()
  await expect(page.locator('[data-in-hand]')).toBeVisible()
})
