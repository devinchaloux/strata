/**
 * The Streams chart's main gestures (widgets/streams.md; docs/decisions.md,
 * "Streams Is a Chart You Fill In"): clicking and dragging boxes, adding
 * streams to the selection, dragging an edge freely and closing in on it, the
 * quick picker, the keys and the right-click menu, copying to sections of the
 * same kind, going inside a box, and the block's settings.
 */
import { test, expect, type Locator, type Page } from '@playwright/test'
import { addStream, addStreamsWith, drag, openDemo, rowY } from './helpers'

test.beforeEach(async ({ page }) => {
  await openDemo(page)
  await addStreamsWith(page, 'Kick')
  // Open from the start, so selecting doesn't narrow the timeline under a test's measurements.
  await page.getByRole('button', { name: 'Expand inspector' }).click()
})

// ── Finding things on the chart ──

interface Box {
  x: number
  y: number
  left: number
  right: number
}

/** A stream's box in a named column, such as Kick in the first Drop. */
async function boxAt(page: Page, stream: string, column: string, nth = 0): Promise<Box> {
  const heading = (await page.locator(`[data-column-heading="${column}"]`).nth(nth).boundingBox())!
  return { left: heading.x, right: heading.x + heading.width, x: heading.x + heading.width / 2, y: await rowY(page, stream) }
}

/**
 * Wait until something is on screen and has stopped moving. When the window
 * narrows, a heading past the new edge isn't drawn until the chart fits again.
 */
async function settled(target: Locator): Promise<void> {
  let last = ''
  await expect
    .poll(async () => {
      const now = JSON.stringify(await target.boundingBox())
      const still = now !== 'null' && now === last
      last = now
      return still
    })
    .toBe(true)
}

async function click(page: Page, stream: string, column: string, nth = 0, key?: 'Shift' | 'Control'): Promise<void> {
  const b = await boxAt(page, stream, column, nth)
  if (key) await page.keyboard.down(key)
  await page.mouse.click(b.x, b.y)
  if (key) await page.keyboard.up(key)
}

/** The left and right of each section drawn in a stream's row, left to right. */
async function sections(page: Page, stream: string): Promise<Array<[number, number]>> {
  const y = await rowY(page, stream)
  return page.locator('[data-section] polygon:first-child').evaluateAll(
    (shapes, mid) => shapes.map((s) => s.getBoundingClientRect()).filter((b) => b.top < mid && b.bottom > mid).map((b) => [b.left, b.right] as [number, number]).sort((a, b) => a[0] - b[0]),
    y,
  )
}

/** How tall a stream's section is drawn, at its tallest. */
async function thickness(page: Page, stream: string): Promise<number> {
  const y = await rowY(page, stream)
  return page.locator('[data-section] polygon:first-child').evaluateAll((shapes, mid) => Math.max(0, ...shapes.map((s) => s.getBoundingClientRect()).filter((b) => b.top < mid && b.bottom > mid).map((b) => b.height)), y)
}

const inspector = (page: Page) => page.locator('aside')
const level = (page: Page, name: string) => inspector(page).getByRole('group', { name: 'Prominence' }).getByRole('button', { name, exact: false })
const shape = (page: Page, name: string) => inspector(page).getByRole('group', { name: 'Shape' }).getByRole('button', { name })
const picker = (page: Page) => page.getByRole('group', { name: 'Quick picker' })
const starts = (page: Page) => page.getByRole('textbox', { name: 'Starts' })

/** The time in the Inspector's Starts field, in seconds. */
async function startTime(page: Page): Promise<number> {
  const [m, s] = (await starts(page).inputValue()).split(':').map(Number)
  return m * 60 + s
}

// ── Selecting and filling ──

test('a click fills a silent box and selects it, and a click on a full one only selects', async ({ page }) => {
  await click(page, 'Kick', 'Drop')
  const drop = await boxAt(page, 'Kick', 'Drop')
  const [[left, right]] = await sections(page, 'Kick')
  expect(Math.abs(left - drop.left)).toBeLessThan(1.5)
  expect(Math.abs(right - drop.right)).toBeLessThan(1.5)
  await expect(level(page, 'Middle')).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('3')
  await click(page, 'Kick', 'Chorus')
  await click(page, 'Kick', 'Drop')
  await expect(level(page, 'Foreground')).toHaveAttribute('aria-pressed', 'true')
  expect(await sections(page, 'Kick')).toHaveLength(2)
  await page.keyboard.press('Control+z')
  await page.keyboard.press('Control+z')
  await page.keyboard.press('Control+z')
  expect(await sections(page, 'Kick')).toHaveLength(0)
})

test('a drag selects boxes across streams, and the keys act on all of them', async ({ page }) => {
  for (const n of ['Snare', 'Hi-hat']) await addStream(page, n)
  const all = ['Kick', 'Snare', 'Hi-hat']
  const from = await boxAt(page, 'Hi-hat', 'Chorus')
  const to = await boxAt(page, 'Kick', 'Drop')
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move((from.x + to.x) / 2, (from.y + to.y) / 2, { steps: 4 })
  await page.mouse.move(to.x, to.y, { steps: 4 })
  await page.mouse.up()
  // Selecting fills nothing. The selection starts and ends on the columns.
  await expect(page.locator('[data-section]')).toHaveCount(0)
  const band = (await page.locator('[data-selection]').boundingBox())!
  expect(Math.abs(band.x - from.left)).toBeLessThan(1.5)
  expect(Math.abs(band.x + band.width - to.right)).toBeLessThan(1.5)
  await expect(inspector(page).getByText('3 streams')).toBeVisible()

  await page.keyboard.press('1')
  for (const n of all) expect(await sections(page, n)).toHaveLength(1)
  await page.keyboard.press('r')
  await expect(shape(page, 'Grows')).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('Shift+R')
  await expect(shape(page, 'Fades')).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('0')
  await expect(page.locator('[data-section]')).toHaveCount(0)
  await expect(level(page, 'Silent')).toHaveAttribute('aria-pressed', 'true')
  await page.keyboard.press('Control+z')
  for (const n of all) expect(await sections(page, n)).toHaveLength(1)
})

test('Ctrl+click adds and drops a stream, next to the others or not', async ({ page }) => {
  for (const n of ['Snare', 'Hi-hat']) await addStream(page, n)
  await click(page, 'Kick', 'Drop')
  await click(page, 'Hi-hat', 'Drop', 0, 'Control')
  await expect(inspector(page).getByText('Kick and Hi-hat')).toBeVisible()
  await expect(page.locator('[data-selection]')).toHaveCount(2)
  await page.keyboard.press('3')
  expect(await thickness(page, 'Kick')).toBeGreaterThan(18)
  expect(await thickness(page, 'Hi-hat')).toBeGreaterThan(18)
  expect(await sections(page, 'Snare')).toHaveLength(0)
  // The quick picker steps aside while Ctrl is down, so it covers no stream to add.
  await expect(picker(page)).toBeVisible()
  await page.keyboard.down('Control')
  await expect(picker(page)).toBeHidden()
  await page.keyboard.up('Control')
  await expect(picker(page)).toBeVisible()
  // A name does the same, and Ctrl+click on a selected one drops it.
  await page.getByRole('button', { name: 'Snare', exact: true }).click({ modifiers: ['Control'] })
  await expect(inspector(page).getByText('3 streams')).toBeVisible()
  await click(page, 'Hi-hat', 'Drop', 0, 'Control')
  await expect(inspector(page).getByText(/Kick and Snare|Snare and Kick/)).toBeVisible()
})

test('Shift-click stretches the selection, a name moves it, and a heading takes in every stream', async ({ page }) => {
  await addStream(page, 'Snare')
  await click(page, 'Kick', 'Chorus')
  await click(page, 'Snare', 'Drop', 0, 'Shift')
  const chorus = await boxAt(page, 'Kick', 'Chorus')
  const drop = await boxAt(page, 'Kick', 'Drop')
  const band = (await page.locator('[data-selection]').boundingBox())!
  expect(Math.abs(band.x - chorus.left) + Math.abs(band.x + band.width - drop.right)).toBeLessThan(3)
  await expect(inspector(page).getByText(/2 streams|Snare and Kick|Kick and Snare/)).toBeVisible()

  await page.getByRole('button', { name: 'Snare', exact: true }).click()
  await expect(inspector(page).getByText('Snare', { exact: true })).toBeVisible()
  expect(Math.abs((await page.locator('[data-selection]').boundingBox())!.width - band.width)).toBeLessThan(1)

  await page.locator('[data-column-heading="Drop"]').first().click()
  await page.keyboard.press('2')
  for (const n of ['Kick', 'Snare']) expect(await sections(page, n)).toHaveLength(1 + (n === 'Kick' ? 1 : 0))
})

test('the arrows move from box to box, and Shift takes more in', async ({ page }) => {
  await addStream(page, 'Snare')
  await click(page, 'Kick', 'Chorus')
  await page.keyboard.press('ArrowRight')
  await expect(inspector(page).getByText(/^Buildup · /)).toBeVisible()
  await page.keyboard.press('Shift+ArrowRight')
  await expect(inspector(page).getByText(/^Buildup–Drop · /)).toBeVisible()
  await page.keyboard.press('ArrowUp')
  await expect(inspector(page).getByText('Snare', { exact: true })).toBeVisible()
})

test('undo takes back a fill, and Delete silences a box', async ({ page }) => {
  await click(page, 'Kick', 'Drop')
  await page.keyboard.press('Delete')
  expect(await sections(page, 'Kick')).toHaveLength(0)
  await page.keyboard.press('Control+z')
  expect(await sections(page, 'Kick')).toHaveLength(1)
})

// ── Edges ──

test('an edge drags freely, catches on a line beside it, and moves 10 ms by ←', async ({ page }) => {
  await click(page, 'Kick', 'Drop')
  const drop = await boxAt(page, 'Kick', 'Drop')
  const line = await startTime(page)
  await drag(page, drop.left, drop.left - 8, drop.y)
  await expect(page.locator('[data-edge-readout]')).toContainText('before the line')
  const [[left]] = await sections(page, 'Kick')
  expect(Math.abs(left - (drop.left - 8))).toBeLessThan(2)
  // Close to the line again, it lands on it.
  await drag(page, left, drop.left - 2, drop.y)
  await expect(page.locator('[data-edge-readout]')).toContainText('on the line')
  expect(await startTime(page)).toBeCloseTo(line, 3)
  await page.keyboard.press('ArrowLeft')
  await expect(page.locator('[data-edge-readout]')).toContainText('10 ms before the line')
  await page.keyboard.press('Shift+ArrowLeft')
  await expect(page.locator('[data-edge-readout]')).toContainText('110 ms before the line')
  // Filling the box again keeps the early entrance.
  await page.keyboard.press('Escape')
  await page.keyboard.press('3')
  expect(await startTime(page)).toBeCloseTo(line - 0.11, 3)
})

test('holding an edge still closes in on it, and letting go comes back', async ({ page }) => {
  await click(page, 'Kick', 'Drop')
  const drop = await boxAt(page, 'Kick', 'Drop')
  const zoom = page.getByLabel('Zoom level')
  const before = await zoom.innerText()
  await page.mouse.move(drop.left, drop.y)
  await page.mouse.down()
  await page.mouse.move(drop.left - 8, drop.y, { steps: 4 })
  await expect(page.locator('[data-edge-readout]')).toContainText('Hold still to zoom in')
  await expect(page.locator('[data-edge-readout]')).not.toContainText('Hold still', { timeout: 3000 })
  // Close in, one pixel is 10 ms.
  await page.waitForTimeout(300)
  const at = async () => Number((await page.locator('[data-edge-readout]').innerText()).match(/:([\d.]+)/)![1])
  const t0 = await at()
  await page.mouse.move(drop.left - 8 + 20, drop.y, { steps: 5 })
  await expect.poll(async () => Math.round((await at() - t0) * 100)).toBe(20)
  await page.mouse.up()
  await expect(zoom).toHaveText(before)
})

test('streams that come in together move together', async ({ page }) => {
  await addStream(page, 'Hi-hat')
  await click(page, 'Kick', 'Drop')
  await click(page, 'Hi-hat', 'Drop')
  await click(page, 'Kick', 'Drop', 0, 'Shift')
  const drop = await boxAt(page, 'Kick', 'Drop')
  await drag(page, drop.left, drop.left + 14, drop.y)
  const [[kick]] = await sections(page, 'Kick')
  const [[hat]] = await sections(page, 'Hi-hat')
  expect(Math.abs(kick - (drop.left + 14))).toBeLessThan(2)
  expect(Math.abs(kick - hat)).toBeLessThan(0.5)
})

test('the edge two touching sections share drags for both, and Shift pulls them apart', async ({ page }) => {
  await click(page, 'Kick', 'Buildup')
  await click(page, 'Kick', 'Drop')
  await page.keyboard.press('3')
  const drop = await boxAt(page, 'Kick', 'Drop')
  await drag(page, drop.left, drop.left + 20, drop.y)
  const together = await sections(page, 'Kick')
  expect(together).toHaveLength(2)
  expect(Math.abs(together[0][1] - (drop.left + 20))).toBeLessThan(2)
  expect(Math.abs(together[0][1] - together[1][0])).toBeLessThan(1)
  await page.keyboard.down('Shift')
  await drag(page, drop.left + 20, drop.left + 40, drop.y)
  await page.keyboard.up('Shift')
  const apart = await sections(page, 'Kick')
  expect(apart[1][0] - apart[0][1]).toBeGreaterThan(15)
})

test('a copy to the sections of the same kind keeps an entrance just off the line', async ({ page }) => {
  await click(page, 'Kick', 'Drop')
  await starts(page).fill('')
  const drop = await boxAt(page, 'Kick', 'Drop')
  await starts(page).press('Escape')
  await page.mouse.click(drop.left, drop.y)
  await page.keyboard.press('Shift+ArrowLeft')
  await page.keyboard.press('Escape')
  await page.getByRole('button', { name: 'Copy to every Drop' }).click()
  const drops = await page.locator('[data-column-heading="Drop"]').count()
  expect(await sections(page, 'Kick')).toHaveLength(drops)
  await click(page, 'Kick', 'Drop', drops - 1)
  await expect(inspector(page).getByText('100 ms before the line')).toBeVisible()
})

// ── The quick picker, going inside, freehand ──

test('the quick picker sits beside the selection, and Esc puts it away before deselecting', async ({ page }) => {
  await click(page, 'Kick', 'Drop')
  await picker(page).getByRole('button', { name: 'Foreground' }).click()
  expect(await thickness(page, 'Kick')).toBeGreaterThan(18)
  await picker(page).getByRole('button', { name: 'Fades' }).click()
  await expect(shape(page, 'Fades')).toHaveAttribute('aria-pressed', 'true')
  await picker(page).getByRole('button', { name: 'Silent' }).click()
  expect(await sections(page, 'Kick')).toHaveLength(0)
  await page.keyboard.press('Escape')
  await expect(picker(page)).toBeHidden()
  await expect(page.locator('[data-selection]')).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.locator('[data-selection]')).toBeHidden()
})

test('the quick picker leaves the next box down the column free to click', async ({ page }) => {
  await addStream(page, 'Snare')
  // Snare is above Kick, so its picker sits level with Kick's row.
  for (const n of ['Snare', 'Kick']) await click(page, n, 'Drop')
  for (const n of ['Snare', 'Kick']) expect(await sections(page, n)).toHaveLength(1)
})

test('a double-click goes inside a box without filling it, and Esc comes back out', async ({ page }) => {
  // Closed, so the first click opens it and moves the boxes under the second.
  await page.getByRole('button', { name: 'Collapse inspector' }).click()
  const drop = await boxAt(page, 'Kick', 'Drop')
  await page.mouse.dblclick(drop.x, drop.y)
  await expect(inspector(page).getByText(/^Drop · /)).toBeVisible()
  await expect.poll(async () => (await boxAt(page, 'Kick', 'Drop')).right - (await boxAt(page, 'Kick', 'Drop')).left).toBeGreaterThan(500)
  expect(await sections(page, 'Kick')).toHaveLength(0)
  // Inside, the columns are the phrases: a click fills one of them.
  await click(page, 'Kick', 'D', 2)
  const drops = await boxAt(page, 'Kick', 'Drop')
  const [[l, r]] = await sections(page, 'Kick')
  expect(r - l).toBeLessThan((drops.right - drops.left) / 2)
  await page.keyboard.press('Escape')
  await page.keyboard.press('Escape')
  await expect.poll(async () => (await boxAt(page, 'Kick', 'Drop')).right - (await boxAt(page, 'Kick', 'Drop')).left).toBeLessThan(200)
})

test('Enter goes inside after adding a stream, rather than opening the list of streams again', async ({ page }) => {
  await addStream(page, 'Snare')
  await page.locator('[data-column-heading="Drop"]').first().click()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('textbox', { name: 'Search stream names' })).toBeHidden()
  await expect.poll(async () => (await boxAt(page, 'Kick', 'Drop')).right - (await boxAt(page, 'Kick', 'Drop')).left).toBeGreaterThan(500)
})

test('Alt-drag marks a stretch anywhere, and Shift+Alt-drag moves it', async ({ page }) => {
  const drop = await boxAt(page, 'Kick', 'Drop')
  await page.keyboard.down('Alt')
  await drag(page, drop.left + 10, drop.left + 40, drop.y)
  await page.keyboard.up('Alt')
  const [[left, right]] = await sections(page, 'Kick')
  expect(Math.abs(left - drop.left - 10) + Math.abs(right - drop.left - 40)).toBeLessThan(3)
  await page.keyboard.down('Shift')
  await page.keyboard.down('Alt')
  await drag(page, drop.left + 25, drop.left - 35, drop.y)
  await page.keyboard.up('Alt')
  await page.keyboard.up('Shift')
  const [[moved]] = await sections(page, 'Kick')
  expect(Math.abs(moved - (left - 60))).toBeLessThan(8)
})

test('with Columns at None, a drag selects exact times', async ({ page }) => {
  await page.getByRole('button', { name: 'Streams settings' }).click()
  await page.getByRole('combobox', { name: 'Columns' }).selectOption('none')
  await page.keyboard.press('Escape')
  await expect(page.locator('[data-column-line]')).toHaveCount(0)
  const drop = await boxAt(page, 'Kick', 'Drop')
  await drag(page, drop.left + 10, drop.left + 36, drop.y)
  await page.keyboard.press('2')
  const [[left, right]] = await sections(page, 'Kick')
  expect(Math.abs(left - drop.left - 10) + Math.abs(right - drop.left - 36)).toBeLessThan(3)
})

// ── The right-click menu and ramps ──

test('right-click splits a selection at the finer lines, and Ctrl+J merges it back', async ({ page }) => {
  await click(page, 'Kick', 'Drop')
  await page.getByRole('button', { name: 'Streams settings' }).click()
  await page.getByRole('combobox', { name: 'Columns' }).selectOption({ label: 'Phrases' })
  await page.keyboard.press('Escape')
  const drop = await boxAt(page, 'Kick', 'Drop')
  await page.mouse.click(drop.x, drop.y, { button: 'right' })
  // The menu keeps clear of the play bar along the bottom of the window (48 px).
  const menu = (await page.getByRole('menu').boundingBox())!
  expect(menu.y + menu.height).toBeLessThanOrEqual(page.viewportSize()!.height - 48)
  await page.getByRole('menuitem', { name: /^Split at “Phrases” lines/ }).click()
  expect(await sections(page, 'Kick')).toHaveLength(4)
  await expect(page.getByRole('menu')).toBeHidden()
  await page.keyboard.press('Control+j')
  await expect(page.getByText('Merged 4 sections')).toBeVisible()
  expect(await sections(page, 'Kick')).toHaveLength(1)
  await page.mouse.click(drop.x, drop.y, { button: 'right' })
  await page.getByRole('menuitem', { name: /^Background/ }).click()
  await expect(level(page, 'Background')).toHaveAttribute('aria-pressed', 'true')
})

test('two selected streams go in a group with Ctrl+G', async ({ page }) => {
  await addStream(page, 'Snare')
  await click(page, 'Kick', 'Drop')
  await click(page, 'Snare', 'Drop', 0, 'Control')
  await page.keyboard.press('Control+g')
  // Both are drums, so the group takes the family's name.
  await expect(page.locator('[data-group-row]')).toContainText('Drums')
})

test('a section grows or fades, and ends at the level set', async ({ page }) => {
  await click(page, 'Kick', 'Drop')
  // How tall the strand is at each end, read off its outline.
  const heights = async () => {
    const points = (await page.locator('[data-section] polygon').first().getAttribute('points'))!.split(' ').map((p) => Number(p.split(',')[1]))
    const half = points.length / 2
    return { from: points[points.length - 1] - points[0], to: points[half] - points[half - 1] }
  }
  await shape(page, 'Grows').click()
  const up = await heights()
  expect(up.to).toBeGreaterThan(up.from)
  await shape(page, 'Fades').click()
  const down = await heights()
  expect(down.to).toBeLessThan(down.from)
  await page.getByLabel('Ends up at').selectOption({ label: 'Silence' })
  expect((await heights()).to).toBe(0)
  await shape(page, 'Steady').click()
  await expect(page.getByLabel('Ends up at')).toBeHidden()
})

// ── The block ──

test('removing a block that holds analysis warns first, and Keep it keeps it', async ({ page }) => {
  await click(page, 'Kick', 'Drop')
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
  const streamsTag = page.locator('.block-title').filter({ hasText: 'Streams' }).getByText('Editing', { exact: true })
  await expect(streamsTag).toBeVisible()
  const before = await spots()
  await page.getByText('Segments', { exact: true }).first().click()
  await expect(streamsTag).toBeHidden()
  expect(await spots()).toEqual(before)

  // A widget's own ⋯ doesn't make it the one being edited.
  await page.getByRole('button', { name: 'Streams settings' }).click()
  await page.getByLabel('Mark prominence in').selectOption('5')
  await expect(streamsTag).toBeHidden()
  expect(await spots()).toEqual(before)
})

test('a stream that isn’t in the list is added by name', async ({ page }) => {
  await page.getByRole('button', { name: 'Add stream', exact: true }).click()
  await page.getByRole('button', { name: 'Add your own stream' }).click()
  await page.getByLabel('Name', { exact: true }).fill('Foghorn choir')
  await page.getByRole('button', { name: 'Add', exact: true }).click()
  await expect(page.getByText('Foghorn choir', { exact: true })).toBeVisible()
})

test('in a small window the bar stays one line and the quick picker stays inside the chart', async ({ page }) => {
  const bar = page.locator('.block-title').filter({ hasText: 'Streams' })
  for (const width of [1440, 1100, 850, 700]) {
    await page.setViewportSize({ width, height: 800 })
    await expect.poll(async () => { const c = (await page.locator('[data-streams-chart]').boundingBox())!; return c.x + c.width }).toBeLessThanOrEqual(width)
    await settled(page.locator('[data-column-heading="Drop"]').nth(2))
    await click(page, 'Kick', 'Drop', 2)
    expect((await bar.boundingBox())!.height).toBe(32)
    const chart = (await page.locator('[data-streams-chart]').boundingBox())!
    const strip = (await picker(page).boundingBox())!
    expect(strip.x).toBeGreaterThanOrEqual(chart.x)
    expect(strip.x + strip.width).toBeLessThanOrEqual(chart.x + chart.width)
    // The play bar's last control is still on it, and zoom is somewhere on the page, once.
    const gear = (await page.getByRole('button', { name: 'Playback settings' }).boundingBox())!
    expect(gear.x + gear.width).toBeLessThan(width - 288)
    await expect(page.getByLabel('Zoom level')).toHaveCount(1)
  }
  // Still so when the video won't play, which adds a warning to the bar. Set
  // here, since whether YouTube answers depends on where the tests run.
  await page.evaluate(async (path) => {
    const { useUIStore } = await import(path)
    useUIStore.setState({ playerStatus: 'error', playerError: 'The video could not be played.' })
  }, '/src/store/uiStore.ts')
  await expect(page.getByText('Playback error')).toBeAttached()
  const gear = page.getByRole('button', { name: 'Playback settings' })
  await expect.poll(async () => { const b = (await gear.boundingBox())!; return b.x + b.width }).toBeLessThan(700 - 288)
})
