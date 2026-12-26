/**
 * The timeline zoom controls: − / 100% / + / Fit, and the playhead button.
 * The editor keeps them in the corner where the names' column meets the ruler
 * (CornerZoom), beside the scale they change. The reading view and embeds,
 * whose names' column can be too narrow, keep a row under the ruler
 * (ZoomControls).
 * Split out of ../WorkArea.tsx, which assembles the block.
 */
import { Navigation } from 'lucide-react'
import { useDocumentStore } from '@/store/documentStore'
import { useUIStore } from '@/store/uiStore'
import { computePps, offsetShowing, scrollableWidth, timeInView } from '@/lib/timeline'

export interface ZoomControlProps {
  zoom: number
  minZoomValue: number
  maxZoomValue: number
  zoomIn: () => void
  zoomOut: () => void
  resetTo100: () => void
  fitToWindow: () => void
  isFit: boolean
}

/** Small +/− icon button with a disabled (faded) state. */
function ZoomButton({
  onClick,
  disabled,
  label,
  children,
}: {
  onClick: () => void
  disabled: boolean
  label: string
  children: React.ReactNode
}) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      aria-label={label}
      className="flex items-center justify-center rounded hover:bg-accent disabled:cursor-default"
      style={{
        width: 16,
        height: 16,
        fontSize: 13,
        lineHeight: 1,
        color: disabled ? 'var(--ink-faint)' : 'var(--ink-secondary)',
        opacity: disabled ? 0.4 : 1,
        cursor: disabled ? 'default' : 'pointer',
        background: 'none',
        border: 'none',
        padding: 0,
      }}
    >
      {children}
    </button>
  )
}

/**
 * Back to the playhead: shown only while the playhead is off screen, which,
 * since following leaves a view the reader scrolled away (decisions.md,
 * "Following the Playhead"), is when they need a way back. Brings the playhead
 * in at 20%, where a seek lands; while playing, following carries on from there.
 */
function PlayheadButton({ className = 'mr-1 h-5 w-5' }: { className?: string }) {
  // A boolean, so the bar re-renders only when the playhead leaves or comes
  // back, not on every time update.
  const away = useUIStore(
    (s) => !timeInView({ time: s.currentTime, pps: computePps(s.zoom), viewportWidth: s.viewportWidth, scrollOffset: s.scrollOffset }),
  )
  if (!away) return null
  function goBack() {
    const ui = useUIStore.getState()
    const duration = useDocumentStore.getState().document?.duration ?? 0
    ui.setScrollOffset(
      offsetShowing({ time: ui.currentTime, pps: computePps(ui.zoom), viewportWidth: ui.viewportWidth, totalWidth: scrollableWidth(duration, ui.zoom) }),
    )
  }
  return (
    <button
      type="button"
      onClick={goBack}
      title="Back to the playhead"
      aria-label="Back to the playhead"
      // A map app's "back to me" arrow, alone, like its locate button.
      className={`flex items-center justify-center rounded hover:bg-accent ${className}`}
      style={{ color: 'var(--ink-secondary)' }}
    >
      <Navigation size={12} aria-hidden />
    </button>
  )
}

export function ZoomControls({
  zoom,
  minZoomValue,
  maxZoomValue,
  zoomIn,
  zoomOut,
  resetTo100,
  fitToWindow,
  isFit,
}: ZoomControlProps) {
  return (
    <div className="flex items-center gap-0.5" style={{ color: 'var(--ink-secondary)' }}>
      <PlayheadButton />
      <ZoomButton onClick={zoomOut} disabled={zoom <= minZoomValue + 1e-6} label="Zoom out">
        −
      </ZoomButton>
      <span
        aria-label="Zoom level"
        style={{ minWidth: 32, fontSize: 10, fontVariantNumeric: 'tabular-nums', textAlign: 'center' }}
      >
        {Math.round(zoom * 100)}%
      </span>
      <ZoomButton onClick={zoomIn} disabled={zoom >= maxZoomValue - 1e-6} label="Zoom in">
        +
      </ZoomButton>
      <span
        aria-hidden
        style={{ width: 1, height: 12, background: 'var(--hairline)', margin: '0 2px' }}
      />
      {/* Fit and 100% as a pair, the current one marked, so the control
          shows where you are rather than a second, puzzling percentage. */}
      <div className="flex overflow-hidden rounded border" style={{ borderColor: 'var(--hairline)' }}>
        {([
          ['Fit', isFit, fitToWindow, 'Fit the whole track to the window'],
          ['100%', !isFit && Math.abs(zoom - 1) < 1e-6, resetTo100, 'Standard scale'],
        ] as const).map(([label, on, act, title]) => (
          <button
            key={label}
            onClick={act}
            title={title}
            aria-pressed={on}
            className={on ? 'bg-accent px-1.5 font-medium' : 'px-1.5 hover:bg-accent/60'}
            style={{ height: 16, fontSize: 10, color: on ? 'var(--ink-primary)' : 'var(--ink-secondary)' }}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  )
}

const WORD = 'rounded px-1 text-[11px] leading-4 text-(--head) hover:bg-accent'

/**
 * The editor's zoom, two lines beside the ruler's two: − 33% +, then Fit and
 * 100% with the current one bold. `rail` is the collapsed names' column, 34px
 * wide: there the level gives way, and one word offers whichever of Fit and
 * 100% you aren't at.
 */
export function CornerZoom({ zoom, minZoomValue, maxZoomValue, zoomIn, zoomOut, resetTo100, fitToWindow, isFit, rail }: ZoomControlProps & { rail: boolean }) {
  const at100 = !isFit && Math.abs(zoom - 1) < 1e-6
  const steps = (
    <div className="flex items-center text-(--head)">
      <ZoomButton onClick={zoomOut} disabled={zoom <= minZoomValue + 1e-6} label="Zoom out">
        −
      </ZoomButton>
      {!rail && (
        <span aria-label="Zoom level" className="min-w-9 text-center text-[11px] tabular-nums">
          {Math.round(zoom * 100)}%
        </span>
      )}
      <ZoomButton onClick={zoomIn} disabled={zoom >= maxZoomValue - 1e-6} label="Zoom in">
        +
      </ZoomButton>
    </div>
  )
  const fit = (
    <button onClick={fitToWindow} title="Fit the whole track to the window" aria-pressed={isFit} className={`${WORD} ${isFit ? 'font-semibold' : ''}`}>
      Fit
    </button>
  )
  const full = (
    <button onClick={resetTo100} title="Standard scale" aria-pressed={at100} className={`${WORD} ${at100 ? 'font-semibold' : ''}`}>
      100%
    </button>
  )
  if (rail) {
    return (
      <>
        <PlayheadButton className="absolute right-0 top-0 h-[19px] w-3.5" />
        {steps}
        <div className="-mt-px w-8 text-center">{isFit ? full : fit}</div>
      </>
    )
  }
  return (
    <div className="ml-auto flex flex-col items-end pr-1.5 pt-0.5">
      {steps}
      <div className="flex items-center">
        <PlayheadButton className="h-4 w-5" />
        {fit}
        {full}
      </div>
    </div>
  )
}
