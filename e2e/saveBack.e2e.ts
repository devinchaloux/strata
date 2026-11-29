/**
 * Opening a file from the page that keeps it ("Opening to Save Back Starts
 * Editing"): a link that can save back opens in the editor, and a plain
 * shared link still opens in the reading view.
 */
import { test, expect } from '@playwright/test'
import { E2E_ORIGIN } from './helpers'

const file = encodeURIComponent(`${E2E_ORIGIN}/demos/alive.strata`)

test('a link that can save back opens for editing', async ({ page }) => {
  await page.goto('/')
  const opened = page.waitForEvent('popup')
  await page.evaluate((src) => window.open(`/?src=${src}&return=${encodeURIComponent(location.origin)}&returnName=Notes`), file)
  const strata = await opened
  await expect(strata.getByText('Segments', { exact: true })).toBeVisible()
  await expect(strata.getByRole('button', { name: 'Edit a copy' })).toBeHidden()
})

test('a plain shared link opens in the reading view', async ({ page }) => {
  await page.goto(`/?src=${file}`)
  await expect(page.getByRole('button', { name: 'Edit a copy' })).toBeVisible()
})
