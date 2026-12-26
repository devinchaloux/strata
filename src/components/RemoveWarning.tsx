/**
 * RemoveWarning — the warning before anything that deletes analysis: a
 * widget and its layers, or one stream and its spans (docs/decisions.md,
 * "A Warning Before Removing Analysis"). It names what goes, in counts, says
 * that commentary on it stays (on its stretch of time), and that Undo brings
 * it back. When nothing would be lost, there is no warning: the caller
 * removes at once.
 */
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { KEY } from '@/lib/platform'
import type { RemovalCost } from '@/lib/streams'

const n = (count: number, one: string, many = `${one}s`) => `${count} ${count === 1 ? one : many}`

export function RemoveWarning({
  open,
  onOpenChange,
  what,
  layerWord,
  cost,
  onRemove,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  /** What is being removed, as a name: "Streams", "Kick". */
  what: string
  /** What its layers are called: "stream", "tempo layer". */
  layerWord: string
  cost: RemovalCost
  onRemove: () => void
}) {
  return (
    <AlertDialog open={open} onOpenChange={onOpenChange}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Remove {what}? This deletes analysis.</AlertDialogTitle>
          <AlertDialogDescription asChild>
            <div className="flex flex-col gap-2 text-sm">
              <p className="rounded border px-3 py-2 font-medium" style={{ borderColor: 'hsl(var(--destructive))', color: 'hsl(var(--destructive))' }}>
                {n(cost.layers, layerWord)}
                {cost.spans ? ` and ${n(cost.spans, 'span')}` : ''} will be deleted{cost.spans ? `, with everything marked on ${cost.spans === 1 ? 'it' : 'them'}` : ''}.
              </p>
              {cost.commentary > 0 && (
                <p>
                  {n(cost.commentary, 'piece', 'pieces')} of commentary on them stay, attached to the same stretch of time.
                </p>
              )}
              <p>Undo ({KEY}Z) brings it back. Saved copies of the file keep it until you save over them.</p>
            </div>
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Keep it</AlertDialogCancel>
          <AlertDialogAction onClick={onRemove} style={{ background: 'hsl(var(--destructive))', color: 'white' }}>
            Delete {what}
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
