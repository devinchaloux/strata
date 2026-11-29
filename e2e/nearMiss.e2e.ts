/**
 * The amber near-miss mark, used the other way round ("Lining Up Either
 * Way"): the finer layer's line moves onto a coarser layer's boundary.
 */
import { readFileSync } from 'node:fs'
import { test, expect } from '@playwright/test'
import { E2E_ORIGIN } from './helpers'

test('Move the Phrases line here puts the phrase boundary on the section’s', async ({ page }) => {
  // The demo, with one Sections boundary 200 ms after the Phrases line it sat on.
  const doc = JSON.parse(readFileSync('public/demos/alive.strata', 'utf8'))
  const sections = doc.layers.find((l: { label: string }) => l.label === 'Sections')
  for (const s of sections.data.spans) {
    if (s.endTime === 75) s.endTime = 75.2
    if (s.startTime === 75) s.startTime = 75.2
  }
  const url = `${E2E_ORIGIN}/e2e/near-miss.strata`
  await page.route(url, (route) => route.fulfill({ contentType: 'application/json', body: JSON.stringify(doc) }))
  await page.goto(`/?src=${encodeURIComponent(url)}`)
  await page.getByRole('button', { name: 'Edit a copy' }).click()

  const mark = page.getByRole('button', { name: 'Sections boundary 200 ms after the Phrases line' })
  await mark.click()
  await page.getByRole('menuitem', { name: /Move the Phrases line here/ }).click()
  await expect(page.getByText('Moved the Phrases line onto Sections')).toBeVisible()
  await expect(mark).toBeHidden()
})
