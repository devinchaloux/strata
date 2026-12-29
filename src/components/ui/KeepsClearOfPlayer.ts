/**
 * Rendered inside every modal's content, which Radix mounts only while the
 * modal is open. While any is open, it measures the YouTube player and sets
 * CSS variables the shared overlay and content classes read: a hole in the
 * dimming over the player, and a position and height for the dialog as near
 * the middle of the window as it can be while clear of the player. With no YouTube player, or one scrolled out of view,
 * nothing is set and dialogs centre as usual. While one is open, the corner
 * video sits at the window's right edge (uiStore.dialogOpen, PlayerDock). See lib/playerClearance.ts for the rule this follows.
 */
import { useEffect } from 'react'
import { dialogPlace, getPlayerElement, overlayWithHole } from '@/lib/playerClearance'
import { useUIStore } from '@/store/uiStore'

const VARS = ['--modal-hole', '--modal-x', '--modal-y', '--modal-max-h'] as const
let open = 0

function place() {
  const root = document.documentElement.style
  const el = getPlayerElement()
  const r = el?.getBoundingClientRect()
  const viewport = { w: window.innerWidth, h: window.innerHeight }
  // Only the part of the player on screen matters: scrolled out of view, a
  // dialog can't be in front of it, so dialogs centre as usual.
  const x0 = Math.max(0, r?.left ?? 0)
  const y0 = Math.max(0, r?.top ?? 0)
  const x1 = Math.min(viewport.w, r?.right ?? 0)
  const y1 = Math.min(viewport.h, r?.bottom ?? 0)
  if (!r || x1 <= x0 || y1 <= y0) {
    VARS.forEach((v) => root.removeProperty(v))
    return
  }
  const player = { x: x0, y: y0, w: x1 - x0, h: y1 - y0 }
  // The open dialog's own size (the topmost one), so a wide one is placed
  // where it fits. offsetWidth/Height ignore the transform that centres it.
  const dialogs = document.querySelectorAll<HTMLElement>('[role="dialog"], [role="alertdialog"]')
  const dialog = dialogs[dialogs.length - 1]
  const need = dialog ? { w: dialog.offsetWidth, h: dialog.offsetHeight } : { w: 0, h: 0 }
  // As near the middle of the window as it can be while clear of the player.
  const { x, y, region } = dialogPlace(viewport, player, need)
  root.setProperty('--modal-hole', overlayWithHole(viewport, player))
  root.setProperty('--modal-x', `${x}px`)
  root.setProperty('--modal-y', `${y}px`)
  root.setProperty('--modal-max-h', `${Math.max(160, region.h - 32)}px`)
}

export function KeepsClearOfPlayer() {
  useEffect(() => {
    // Its own height, read before it moves: it only slides sideways, so it
    // never lands on the app bar.
    if (++open === 1) {
      const top = getPlayerElement()?.getBoundingClientRect().top ?? 0
      document.documentElement.style.setProperty('--player-top', `${Math.max(12, top)}px`)
    }
    // The corner video moves to the window's right edge while a dialog is open
    // (PlayerDock), leaving the middle of the window free for it.
    useUIStore.getState().setDialogOpen(true)
    place()
    // The player can still be moving when a modal opens (a layout change in
    // the same click, the mini video easing into place), so keep measuring
    // for the first frames as popovers do, and again on resize or scroll.
    let frames = 20
    let raf = requestAnimationFrame(function again() {
      place()
      if (--frames > 0) raf = requestAnimationFrame(again)
    })
    window.addEventListener('resize', place)
    window.addEventListener('scroll', place, true)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', place)
      window.removeEventListener('scroll', place, true)
      if (--open === 0) {
        ;[...VARS, '--player-top'].forEach((v) => document.documentElement.style.removeProperty(v))
        useUIStore.getState().setDialogOpen(false)
      }
    }
  }, [])
  return null
}
