import { useEffect } from 'react'

/**
 * Makes `aria-modal="true"` true.
 *
 * Every dialog in this app already traps Tab and restores focus, but the page
 * behind it stayed reachable by the browser and readable by assistive tech,
 * which contradicts the modal contract. This observer marks the background
 * branches `inert` while any modal is mounted and removes exactly the
 * attributes it added when the last one closes.
 *
 * The dialog's own ancestors are never inerted, and a fixed full-viewport
 * sibling with no controls (the click-to-dismiss backdrop) is exempt so
 * clicking outside still closes the dialog — `inert` blocks pointer events.
 *
 * The trigger that opened the dialog also stays live. Its branch is found from
 * the last element focused outside a modal (`focusin`), because by the time
 * this observer runs the dialog has already moved focus into itself and
 * `document.activeElement` no longer points at the trigger. Without that, the
 * dialogs' focus-restore (`opener.focus()` in the same commit that unmounts
 * the dialog) silently fails: the browser refuses to focus an inert button.
 */

function isBackdrop(element: Element): boolean {
  const className = element.getAttribute('class') ?? ''
  if (!/(^|\s)fixed(\s|$)/.test(className) || !/(^|\s)inset-0(\s|$)/.test(className)) return false
  if (element.getAttribute('role')) return false
  return !element.querySelector(
    'button, a, input, select, textarea, [role="dialog"], [tabindex]:not([tabindex="-1"])',
  )
}

function openModals(): HTMLElement[] {
  return Array.from(document.querySelectorAll<HTMLElement>('[aria-modal="true"]'))
}

function apply(openerByModal: WeakMap<HTMLElement, HTMLElement>): () => void {
  const marked: HTMLElement[] = []
  const modals = openModals()

  // Everything on the way from a modal to `body` stays live, and so does the
  // path from the trigger to `body`. Marking the *siblings* of those live nodes
  // builds a corridor: the dialog (and its own subtree) plus the single trigger
  // remain reachable, and every other branch of the page is `inert`.
  //
  // Exempting the trigger's whole branch instead would leave the entire app
  // live whenever a dialog is portalled to the root — `aria-modal` would then
  // promise isolation the DOM does not deliver.
  const live = new Set<Element>()
  const addChain = (element: Element | null) => {
    let node: Element | null = element
    while (node && node !== document.body) {
      live.add(node)
      node = node.parentElement
    }
  }
  for (const modal of modals) {
    addChain(modal)
    const opener = openerByModal.get(modal)
    if (opener?.isConnected && !modal.contains(opener)) addChain(opener)
  }

  for (const node of live) {
    const parent: HTMLElement | null = node.parentElement
    if (!parent) continue
    for (const sibling of Array.from(parent.children)) {
      if (!(sibling instanceof HTMLElement)) continue
      if (live.has(sibling) || isBackdrop(sibling)) continue
      if (sibling.hasAttribute('inert')) continue
      sibling.setAttribute('inert', '')
      marked.push(sibling)
    }
  }

  return () => {
    for (const element of marked) element.removeAttribute('inert')
  }
}

export function ModalBackgroundInert() {
  useEffect(() => {
    const openerByModal = new WeakMap<HTMLElement, HTMLElement>()
    // Last element focused while no modal was open: the best evidence of which
    // control launched the current dialog.
    let lastOutsideFocus: HTMLElement | null = null

    const onFocusIn = (event: FocusEvent) => {
      const target = event.target
      if (!(target instanceof HTMLElement) || target === document.body) return
      if (target.closest('[aria-modal="true"]')) return
      lastOutsideFocus = target
    }
    document.addEventListener('focusin', onFocusIn)

    const rememberOpeners = () => {
      for (const modal of openModals()) {
        if (openerByModal.has(modal)) continue
        const active = document.activeElement
        if (active instanceof HTMLElement && active !== document.body && !modal.contains(active)) {
          openerByModal.set(modal, active)
          continue
        }
        const outside = lastOutsideFocus
        if (outside?.isConnected && !modal.contains(outside)) {
          openerByModal.set(modal, outside)
        }
      }
    }

    rememberOpeners()
    let release = apply(openerByModal)
    let current = openModals()

    const observer = new MutationObserver(() => {
      const next = openModals()
      // Dialog contents change constantly (rows, counts, focus). Only the set
      // of mounted modals should cause the background to be re-marked.
      if (next.length === current.length && next.every((modal, index) => modal === current[index])) return

      const closed = current.filter((modal) => !next.includes(modal))
      const restore = closed
        .map((modal) => openerByModal.get(modal))
        .find((opener): opener is HTMLElement => Boolean(opener?.isConnected))

      current = next
      rememberOpeners()
      release()
      release = apply(openerByModal)

      // The dialog's own cleanup calls `opener.focus()` in the same commit that
      // removed it. If that call happened while the opener was still inert it
      // was a no-op and focus is on `body`; hand it back now that `inert` is gone.
      if (restore) {
        requestAnimationFrame(() => {
          if (document.activeElement !== document.body) return
          if (!restore.isConnected) return
          restore.focus()
        })
      }
    })
    observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['aria-modal'] })
    return () => {
      observer.disconnect()
      document.removeEventListener('focusin', onFocusIn)
      release()
    }
  }, [])

  return null
}
