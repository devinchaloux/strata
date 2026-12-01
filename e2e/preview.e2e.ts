/**
 * Streams is a preview (docs/decisions.md, "Streams Is a Preview"): the tag
 * shows in Add widget and on the block in the editor, and not in the reading
 * view.
 */
import { test, expect } from '@playwright/test'
import { openDemo } from './helpers'

test('Streams carries a Preview tag in Add widget and on its block, but not in the reading view', async ({ page }) => {
  await openDemo(page)
  await page.getByRole('button', { name: 'Add widget' }).click()
  const offer = page.getByRole('button', { name: /^Streams/ }).first()
  await expect(offer.getByText('Preview', { exact: true })).toBeVisible()

  await offer.click()
  await expect(page.getByText('Preview', { exact: true })).toBeVisible()

  await page.getByRole('button', { name: 'Reading view' }).click()
  await expect(page.getByText('Preview', { exact: true })).toHaveCount(0)
})
