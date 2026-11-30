/**
 * What the browser tests share: opening the demo analysis in the editor,
 * adding a Streams block, and dragging on the timeline.
 */
import { expect, type Page } from '@playwright/test'

/** Where the dev server runs for the tests (playwright.config.ts starts it). */
export const E2E_ORIGIN = 'http://localhost:5199'

/** The demo analysis (public/demos/alive.strata), opened as an editable copy. */
export async function openDemo(page: Page): Promise<void> {
  await page.goto(`/?src=${encodeURIComponent(`${E2E_ORIGIN}/demos/alive.strata`)}`)
  await page.getByRole('button', { name: 'Edit a copy' }).click()
  await expect(page.getByText('Segments', { exact: true })).toBeVisible()
}

/** Add the Streams block and one stream from the built-in names. */
export async function addStreamsWith(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: 'Add widget' }).click()
  await page.getByRole('button', { name: /Streams/ }).first().click()
  await addStream(page, name)
}

export async function addStream(page: Page, name: string): Promise<void> {
  await page.getByRole('button', { name: 'Stream', exact: true }).click()
  // The menu shows one family at a time; searching finds a name in any.
  await page.getByRole('textbox', { name: 'Search stream names' }).fill(name)
  await page.getByRole('option', { name: new RegExp(`^${name}\\b`) }).first().click()
}

/** The vertical middle of a stream's row, from its name in the header column. */
export async function rowY(page: Page, name: string, nth = 0): Promise<number> {
  const box = await page.getByText(name, { exact: true }).nth(nth).boundingBox()
  if (!box) throw new Error(`No row named ${name}`)
  return box.y + box.height / 2
}

/** A press, a drag in small steps, and a release. */
export async function drag(page: Page, x0: number, x1: number, y: number): Promise<void> {
  await page.mouse.move(x0, y)
  await page.mouse.down()
  await page.mouse.move((x0 + x1) / 2, y, { steps: 4 })
  await page.mouse.move(x1, y, { steps: 4 })
  await page.mouse.up()
}

/** The selected stream span's times as the inspector shows them, as "0:53–1:53". */
export async function inspectedRange(page: Page, name: string): Promise<string> {
  const text = await page.getByText(new RegExp(`^${name} · `)).textContent()
  return (text ?? '').split(' · ')[1] ?? ''
}
