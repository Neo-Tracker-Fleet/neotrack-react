import { Component, type ErrorInfo, type ReactElement, type ReactNode } from 'react'
import { Link, useLocation } from 'react-router-dom'

/**
 * Per-route render boundary.
 *
 * The app had no error boundary at all, so any uncaught render/lifecycle error
 * in a single page unmounted the whole tree: the user got a blank white tab and
 * lost the navigation with no way back except a manual reload. Wrapping each
 * routed element means a broken screen degrades to a readable failure state
 * while the shell, the sidebar and the browser history keep working.
 */

type BoundaryProps = { children: ReactNode }
type BoundaryState = { error: unknown; failed: boolean }

function describe(error: unknown): string {
  if (error instanceof Error) return error.message || error.name
  if (typeof error === 'string') return error
  return 'Unknown error'
}

export function RouteFailure({ error }: { error: unknown }) {
  return (
    <div className="flex min-h-[calc(100vh-63px)] w-full flex-col items-center justify-center p-5">
      <div
        className="w-full max-w-xl rounded-2xl border border-gray-200 bg-white p-8 text-center"
        role="alert"
      >
        <h1 className="text-2xl font-semibold text-gray-900">This screen failed to render</h1>
        <p className="mt-2 text-sm text-gray-600">
          The rest of the application is still usable — use the sidebar, or retry this page.
        </p>
        <p className="mt-4 rounded-lg bg-gray-50 px-3 py-2 font-mono text-xs text-gray-500 break-all">
          {describe(error)}
        </p>
        <div className="mt-6 flex items-center justify-center gap-3">
          <button
            className="rounded-lg bg-neo-black px-4 py-2 text-sm text-white"
            type="button"
            onClick={() => window.location.reload()}
          >
            Reload page
          </button>
          <Link className="rounded-lg border border-gray-300 px-4 py-2 text-sm text-gray-700" to="/dashboard">
            Go to Dashboard
          </Link>
        </div>
      </div>
    </div>
  )
}

class Boundary extends Component<BoundaryProps, BoundaryState> {
  state: BoundaryState = { error: null, failed: false }

  static getDerivedStateFromError(error: unknown): BoundaryState {
    return { error, failed: true }
  }

  componentDidCatch(error: unknown, info: ErrorInfo) {
    console.error('[ui] route failed to render', error, info.componentStack)
  }

  render() {
    if (this.state.failed) return <RouteFailure error={this.state.error} />
    return this.props.children
  }
}

/**
 * Keying on `location.key` gives every navigation a fresh boundary, so a
 * previously failed route recovers as soon as the user moves away from it.
 */
export function RouteErrorBoundary({ children }: { children: ReactNode }) {
  const location = useLocation()
  return <Boundary key={location.key}>{children}</Boundary>
}

export function guarded(element: ReactElement): ReactElement {
  return <RouteErrorBoundary>{element}</RouteErrorBoundary>
}
