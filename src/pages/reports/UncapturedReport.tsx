/**
 * Overlay for a report row whose screen was never captured.
 *
 * These rows used to raise a 2.4s toast and then do nothing, so the reason the
 * row did not open vanished while the user was still reading it. A modal makes
 * the gap explicit and leaves a persistent explanation on screen, in the same
 * place the captured reports open, instead of pretending the row is a no-op.
 */

import { useEffect, useId, useRef } from 'react'

interface UncapturedReportProps {
  groupTitle: string
  reportTitle: string
  reason: string
  onClose: () => void
}

export default function UncapturedReport({
  groupTitle,
  reportTitle,
  reason,
  onClose,
}: UncapturedReportProps) {
  const closeButtonRef = useRef<HTMLButtonElement | null>(null)
  const dialogRef = useRef<HTMLDivElement | null>(null)
  const titleId = useId()

  // Same body pinning as the captured overlays: closing returns the list to
  // the exact scroll offset it had, and the page behind cannot scroll.
  useEffect(() => {
    const { body, documentElement } = document
    const scrollY = window.scrollY
    const previous = {
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      width: body.style.width,
      paddingRight: body.style.paddingRight,
    }
    const scrollbarGap = window.innerWidth - documentElement.clientWidth

    body.style.position = 'fixed'
    body.style.top = `-${scrollY}px`
    body.style.left = '0'
    body.style.width = '100%'
    if (scrollbarGap > 0) body.style.paddingRight = `${scrollbarGap}px`

    return () => {
      body.style.position = previous.position
      body.style.top = previous.top
      body.style.left = previous.left
      body.style.width = previous.width
      body.style.paddingRight = previous.paddingRight
      window.scrollTo(0, scrollY)
    }
  }, [])

  useEffect(() => {
    closeButtonRef.current?.focus()
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Tab') {
        const surface = dialogRef.current
        if (!surface) return
        const items = Array.from(
          surface.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], [tabindex]:not([tabindex="-1"])',
          ),
        ).filter((element) => element.getClientRects().length > 0)
        if (items.length === 0) {
          event.preventDefault()
          surface.focus()
          return
        }
        const firstItem = items[0]
        const lastItem = items[items.length - 1]
        const active = document.activeElement
        if (event.shiftKey && (active === firstItem || !surface.contains(active))) {
          event.preventDefault()
          lastItem.focus()
        } else if (!event.shiftKey && (active === lastItem || !surface.contains(active))) {
          event.preventDefault()
          firstItem.focus()
        }
        return
      }
      if (event.key !== 'Escape') return
      event.preventDefault()
      onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  return (
    <div
      ref={dialogRef}
      className="fixed inset-0 overflow-y-auto bg-white"
      style={{ zIndex: 50 }}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      tabIndex={-1}
    >
      <button
        ref={closeButtonRef}
        type="button"
        aria-label="Close report"
        onClick={onClose}
        className="cursor-pointer"
        style={{
          position: 'fixed',
          top: 8,
          right: 8,
          zIndex: 5,
          padding: 8,
          borderRadius: 9999,
          color: '#4b5563',
          background: 'transparent',
          border: 'none',
        }}
      >
        <svg
          viewBox="0 0 24 24"
          height={32}
          width={32}
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          aria-hidden="true"
          focusable="false"
        >
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </svg>
      </button>

      <div className="flex flex-col gap-3 p-4">
        <div className="flex min-h-[calc(100vh-63px)] px-5 py-5">
          <div className="flex-1 p-2">
            <div className="flex w-full flex-col gap-3">
              <div className="flex items-center gap-2">
                <svg
                  width={20}
                  height={20}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <path d="M4 6h16" />
                  <path d="M7 12h10" />
                  <path d="M10 18h4" />
                </svg>
                <h3 id={titleId} className="text-xl">
                  {`${groupTitle} ( ${reportTitle} )`}
                </h3>
              </div>

              <section
                aria-label="Capture status"
                className="flex max-w-2xl flex-col gap-2 rounded-lg border border-gray-300 p-4"
              >
                <span role="status" className="text-sm font-medium text-gray-800">
                  {reason}
                </span>
                <span className="text-sm text-gray-600">
                  No response for this screen exists in this build&apos;s captured fixtures, so
                  there are no columns, rows, totals or export to show. This is a gap in the
                  capture, not a report with zero rows.
                </span>
              </section>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
