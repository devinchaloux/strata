/**
 * ErrorBoundary — the last line of defence when a render throws.
 *
 * Without it, any rendering error blanks the whole page and leaves no way back
 * except a reload that loses everything since the last autosave. Here, the
 * moment something throws, the current document is written to crash recovery
 * (so nothing is lost, not even the last 30 seconds), and the analyst sees
 * what happened and how to get their work back, and can send the error to
 * the maintainer with one click (docs/decisions.md, "Release Hygiene").
 */
import { Component, type ErrorInfo, type ReactNode } from 'react'
import { useDocumentStore } from '@/store/documentStore'
import { saveRecovery } from '@/lib/crashRecovery'
import { feedbackUrl } from '@/lib/issues'

interface State {
  error: Error | null
  saved: boolean
}

export class ErrorBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { error: null, saved: false }

  static getDerivedStateFromError(error: Error): Partial<State> {
    return { error }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    const doc = useDocumentStore.getState().document
    if (doc) saveRecovery(doc)
    this.setState({ saved: doc !== null })
    console.error('Strata render error:', error, info.componentStack)
  }

  render() {
    const { error, saved } = this.state
    if (!error) return this.props.children
    return (
      <div className="flex h-screen items-center justify-center bg-background px-6">
        <div className="w-full max-w-md rounded-lg border border-border bg-card p-6 shadow-xs">
          <h1 className="mb-2 text-sm font-semibold text-foreground">Strata stopped with an error</h1>
          <p className="mb-3 text-xs text-muted-foreground">
            {saved
              ? 'Strata saved your work. Reload the page and choose Restore.'
              : 'Reload the page to start again.'}
          </p>
          <pre className="mb-4 max-h-32 overflow-auto rounded bg-muted p-2 text-xs text-muted-foreground">
            {error.message}
          </pre>
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => window.location.reload()}
              className="rounded bg-primary px-3 py-1.5 text-xs font-medium text-primary-foreground hover:bg-primary/90"
            >
              Reload
            </button>
            <a
              href={feedbackUrl(`Error: ${error.message.slice(0, 160)}`)}
              target="_blank"
              rel="noreferrer"
              className="rounded border border-border px-3 py-1.5 text-xs font-medium text-foreground hover:bg-accent"
            >
              Send this error to us
            </a>
          </div>
        </div>
      </div>
    )
  }
}
