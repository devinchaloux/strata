/**
 * The tag beside a block's name while it is the widget being edited
 * (docs/decisions.md, "The Widget You're Editing"). Shared by every block.
 */
export function EditingTag() {
  return (
    <span
      className="rounded px-1.5 text-[10px] font-semibold uppercase tracking-wide"
      style={{ background: 'var(--ink-primary)', color: 'var(--canvas)', lineHeight: '16px' }}
      title="This block's keys come first while you edit it. Click another block's name to edit that one."
    >
      Editing
    </span>
  )
}

