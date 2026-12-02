import { useEffect, useRef } from 'react'

interface Press {
  x: number
  y: number
  /** The press landed inside an `aria-modal` surface. */
  inModal: boolean
  at: number
}

/** How far the second press may drift and still count as the same gesture. */
const MAX_DRIFT_PX = 8
/** How long after the dismissing press the fall-through may arrive. */
const MAX_AGE_MS = 700

/**
 * Guard against "ghost clicks" after a modal dismisses.
 *
 * A dialog that closes synchronously inside its own `click` handler unmounts
 * before the second click of a double-click is dispatched, so that click is
 * delivered to whatever the browser now finds at those coordinates — here a
 * table row, whose `onRowClick` navigates. The press, not the click, is the
 * gesture: if a press sequence began inside an `aria-modal` surface that is no
 * longer in the document, the click that follows is the fall-through half of
 * that gesture and must not activate content beneath the dialog.
 *
 * Returns a predicate to run from a capture-phase `onClickCapture`. It never
 * suppresses a normal click: the previous press must have been inside a modal,
 * the same pixel must be pressed twice in quick succession, and no modal may
 * still be open.
 */
export function useClickThroughGuard(): (event: { clientX: number; clientY: number }) => boolean {
  const presses = useRef<Press[]>([])

  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target instanceof Element ? event.target : null
      presses.current.push({
        x: event.clientX,
        y: event.clientY,
        inModal: Boolean(target?.closest('[aria-modal="true"]')),
        at: performance.now(),
      })
      if (presses.current.length > 2) presses.current.shift()
    }

    document.addEventListener('pointerdown', onPointerDown, true)
    return () => document.removeEventListener('pointerdown', onPointerDown, true)
  }, [])

  return (event) => {
    const sequence = presses.current
    if (sequence.length < 2) return false

    const previous = sequence[sequence.length - 2]
    const current = sequence[sequence.length - 1]
    if (!previous.inModal) return false
    // A modal that is still open is handling its own clicks; the guard is only
    // for the moment after one has gone.
    if (document.querySelector('[aria-modal="true"]')) return false

    const drift = (press: Press) =>
      Math.abs(event.clientX - press.x) <= MAX_DRIFT_PX &&
      Math.abs(event.clientY - press.y) <= MAX_DRIFT_PX
    if (!drift(previous) || !drift(current)) return false

    return performance.now() - previous.at <= MAX_AGE_MS
  }
}
