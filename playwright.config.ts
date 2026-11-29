/**
 * Browser tests (e2e/): the main Segments and Streams gestures, driven in a
 * real Chromium against the dev server. Run them with `npm run test:e2e`.
 * They also run in CI on pull requests that change the app (.github/workflows/e2e.yml).
 * docs/decisions.md, "Code Health Pass" and "Release Hygiene".
 */
import { defineConfig, devices } from '@playwright/test'
import { E2E_ORIGIN } from './e2e/helpers'

export default defineConfig({
  testDir: 'e2e',
  // *.e2e.ts, so Vitest (which takes *.test.* and *.spec.*) never picks them up.
  testMatch: '**/*.e2e.ts',
  fullyParallel: true,
  // A stray test.only must not pass for the whole suite in CI.
  forbidOnly: !!process.env.CI,
  reporter: 'list',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: E2E_ORIGIN,
    // Tests measure positions on the timeline, so the window size is fixed.
    viewport: { width: 1400, height: 900 },
    trace: 'off',
  },
  webServer: {
    command: `npm run dev -- --port ${new URL(E2E_ORIGIN).port} --strictPort`,
    url: E2E_ORIGIN,
    reuseExistingServer: true,
  },
})
