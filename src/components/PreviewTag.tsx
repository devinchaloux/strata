/**
 * The tag beside a widget's name while that widget is a preview: in the
 * editor, on its block and in Add widget (docs/decisions.md, "Streams Is a
 * Preview"). A preview's format may still change, and files made with it are
 * upgraded when they open, never broken.
 */
export const PREVIEW_NOTE = 'A preview: it may still change. Files you make with it will keep opening, upgraded if they need to be.'

export function PreviewTag() {
  return (
    <span
      className="rounded border px-1 text-[9px] font-semibold uppercase tracking-wide"
      style={{ borderColor: 'var(--ink-muted)', color: 'var(--ink-muted)', lineHeight: '14px' }}
      title={PREVIEW_NOTE}
    >
      Preview
    </span>
  )
}
