/**
 * The Help menu's "What's new" dot: it shows until What's new has been opened
 * once for the latest release, and stays gone after a reload.
 */
import { test, expect } from '@playwright/test'
import { openDemo } from './helpers'

test('the dot shows until What’s new is opened, a page of its own, then stays gone', async ({ page }) => {
  await openDemo(page)
  await expect(page.getByRole('button', { name: 'Help (what’s new)' })).toBeVisible()

  await page.getByRole('button', { name: 'Help (what’s new)' }).click()
  await page.getByText(/^What’s new in /).first().click()
  await expect(page.getByRole('heading', { name: /What’s new in \d/ }).first()).toBeVisible()
  await expect(page.getByRole('heading', { name: 'Step by step' })).toBeHidden()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('button', { name: 'Help', exact: true })).toBeVisible()

  await page.reload()
  await page.getByRole('button', { name: 'Edit a copy' }).click()
  await expect(page.getByRole('button', { name: 'Help', exact: true })).toBeVisible()
})
