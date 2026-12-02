import { useEffect, useRef } from 'react'

const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'

/**
 * Shared behaviour for the dialogs on /users and the user-detail page.
 *
 * A modal has to be dismissible and it has to hand focus back to whatever
 * opened it — without this, Escape left the RFID / boarding-history dialogs
 * stuck open and focus never left the trigger behind the overlay.
 *
 * `opener` is the control that launched the dialog. Passing it explicitly is
 * what makes focus return reliable: the trigger is often gone from the
 * document by the time the dialog closes (a menu item, a re-rendered card), and
 * on this app `document.activeElement` is not always the trigger while the
 * dialog commits. When no opener is given, the active element at mount is used.
 *
 * Returns the ref that must be attached to the dialog surface (`role="dialog"`).
 */
export function useDialogA11y<T extends HTMLElement>(
  onClose: () => void,
  opener?: HTMLElement | null,
  /* A selector for the control the dialog wants focused on open. Without it the
     first focusable in DOM order wins — on the RFID dialog that was the Close
     button, so the field the dialog exists for was never focused. */
  initialFocus?: string,
) {
  const surfaceRef = useRef<T | null>(null)
  const openerRef = useRef<HTMLElement | null>(opener ?? null)
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  useEffect(() => {
    const surface = surfaceRef.current

    // Capture the opener once. React re-runs this effect in development, and
    // the second pass must not record the dialog's own first focus target.
    if (!openerRef.current) {
      const active = document.activeElement
      if (
        active instanceof HTMLElement &&
        active !== document.body &&
        !surface?.contains(active)
      ) {
        openerRef.current = active
      }
    }

    const focusables = () => {
      if (!surface) return []
      return Array.from(surface.querySelectorAll<HTMLElement>(FOCUSABLE)).filter(
        (element) => element.getClientRects().length > 0,
      )
    }

    const preferred = initialFocus ? surface?.querySelector<HTMLElement>(initialFocus) : null
    const first = preferred ?? focusables()[0]
    if (first) first.focus()
    else surface?.focus()

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        event.stopPropagation()
        closeRef.current()
        return
      }
      if (event.key !== 'Tab' || !surface) return
      const items = focusables()
      if (items.length === 0) {
        event.preventDefault()
        surface.focus()
        return
      }
      const firstItem = items[0]
      const lastItem = items[items.length - 1]
      if (event.shiftKey && document.activeElement === firstItem) {
        event.preventDefault()
        lastItem.focus()
      } else if (!event.shiftKey && document.activeElement === lastItem) {
        event.preventDefault()
        firstItem.focus()
      }
    }

    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      const returnTo = openerRef.current
      if (returnTo && returnTo.isConnected) returnTo.focus()
    }
  }, [])

  return surfaceRef
}
