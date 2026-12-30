/**
 * Reading and playing on a phone, held upright and turned sideways
 * (docs/decisions.md, "A Phone Turned Sideways"). A stand-in plays the part of
 * YouTube's player, so the play bar works without the network.
 */
import { devices, expect, test, type Locator, type Page } from '@playwright/test'
import { E2E_ORIGIN } from './helpers'

const UPRIGHT = { width: 390, height: 664 }
const SIDEWAYS = { width: 844, height: 340 }

const { userAgent, deviceScaleFactor, isMobile, hasTouch } = devices['iPhone 13']
test.use({ userAgent, deviceScaleFactor, isMobile, hasTouch, viewport: UPRIGHT })

/** The parts of YouTube's player that Strata calls, with no video behind them. */
const PLAYER = `
  window.YT = {
    PlayerState: { UNSTARTED: -1, ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5 },
    Player: class {
      constructor(el, o) {
        this.t = 0; this.o = o
        setTimeout(() => o.events.onReady({ target: this }), 0)
      }
      getCurrentTime() { return this.t }
      getDuration() { return 292 }
      getPlayerState() { return 2 }
      getPlaybackRate() { return 1 }
      setPlaybackRate() {}
      seekTo(t) { this.t = t }
      cueVideoById() {}
      playVideo() { this.o.events.onStateChange({ target: this, data: 1 }) }
      pauseVideo() { this.o.events.onStateChange({ target: this, data: 2 }) }
      destroy() {}
    },
  }
  window.onYouTubeIframeAPIReady && window.onYouTubeIframeAPIReady()
`

test.beforeEach(async ({ page }) => {
  await page.route(/youtube\.com\/iframe_api/, (r) => r.fulfill({ contentType: 'text/javascript', body: PLAYER }))
  await page.goto(`/?src=${encodeURIComponent(`${E2E_ORIGIN}/demos/alive.strata`)}`)
  await expect(page.getByRole('button', { name: 'Play (Space)' })).toBeEnabled()
})

async function boxOf(l: Locator) {
  const b = await l.boundingBox()
  if (!b) throw new Error('not drawn')
  return { left: b.x, top: b.y, right: b.x + b.width, bottom: b.y + b.height }
}

/** A finger's press, drag and release. The mouse can't stand in: a browser may take a finger's drag for scrolling. */
async function swipe(page: Page, x0: number, x1: number, y: number) {
  const cdp = await page.context().newCDPSession(page)
  const at = (x: number) => ({ touchPoints: [{ x, y }] })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', ...at(x0) })
  for (let i = 1; i <= 10; i++) await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', ...at(x0 + ((x1 - x0) * i) / 10) })
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] })
}

test('turned sideways, the video sits beside the diagram and covers none of it', async ({ page }) => {
  await page.setViewportSize(SIDEWAYS)
  await expect(page.getByRole('button', { name: 'Edit a copy' })).toBeHidden()

  const video = await boxOf(page.locator('[data-player]'))
  const diagram = await boxOf(page.locator('[data-diagram-top]'))
  const bar = await boxOf(page.getByRole('slider', { name: 'Seek' }))
  expect(diagram.left).toBeGreaterThanOrEqual(video.right)
  expect(diagram.bottom).toBeLessThan(bar.top)
  expect(video.bottom).toBeLessThan(bar.top)
  expect(bar.bottom).toBeLessThan(SIDEWAYS.height)
  // YouTube's smallest player.
  expect(video.right - video.left).toBeGreaterThanOrEqual(200)
  expect(video.bottom - video.top).toBeGreaterThanOrEqual(200)
})

test('turning the phone keeps the place and the player', async ({ page }) => {
  const seek = page.getByRole('slider', { name: 'Seek' })
  const b = await boxOf(seek)
  await page.touchscreen.tap((b.left + b.right) / 2, (b.top + b.bottom) / 2)
  await expect(seek).toHaveAttribute('aria-valuenow', /^14[5-7]$/)
  await page.locator('[data-player]').evaluate((el) => el.setAttribute('data-same', ''))

  await page.setViewportSize(SIDEWAYS)
  await expect(seek).toHaveAttribute('aria-valuenow', /^14[5-7]$/)
  // The same element: a rebuilt player would start the video over.
  await expect(page.locator('[data-player][data-same]')).toHaveCount(1)

  await page.setViewportSize(UPRIGHT)
  const video = await boxOf(page.locator('[data-player]'))
  const diagram = await boxOf(page.locator('[data-diagram-top]'))
  expect(video.bottom).toBeLessThanOrEqual(diagram.top)
})

test('a finger drags the seek bar, starting a little above it', async ({ page }) => {
  const seek = page.getByRole('slider', { name: 'Seek' })
  const b = await boxOf(seek)
  await swipe(page, b.left + 4, b.left + (b.right - b.left) * 0.75, b.top - 8)
  await expect(seek).toHaveAttribute('aria-valuenow', /^(21[5-9]|22[0-2])$/)
})

test('a tablet whose keyboard leaves the window short still edits', async ({ page }) => {
  await page.setViewportSize({ width: 1024, height: 420 })
  await expect(page.getByRole('button', { name: 'Edit a copy' })).toBeVisible()
})
