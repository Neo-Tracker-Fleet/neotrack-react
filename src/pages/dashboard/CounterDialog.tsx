import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type FormEvent,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
} from 'react'
import { createPortal } from 'react-dom'
import { DIALOG_CSS } from './dialogCss'
import { filterGridByTab, searchGrid, sortGrid } from './dialogTable'

/**
 * The reference renders these dialogs through a portal: a blur backdrop
 * followed by a full-viewport flex container that centres the section. The
 * section markup itself is captured verbatim (dialogMarkup.ts), so only the
 * portal scaffolding lives here.
 *
 * The captured markup lost the dialog library that used to drive it, so the
 * behaviours that library owned are re-implemented here: focus moves into the
 * dialog and returns to the trigger on close, Tab is trapped inside, the page
 * behind the dialog stops scrolling, and the dialog gets an accessible name
 * from its own heading.
 */

const FOCUSABLE =
  'a[href]:not([tabindex="-1"]), button:not([disabled]):not([tabindex="-1"]), input:not([disabled]):not([tabindex="-1"]), select:not([disabled]):not([tabindex="-1"]), textarea:not([disabled]):not([tabindex="-1"]), [tabindex]:not([tabindex="-1"])'

function focusable(dialog: HTMLElement): HTMLElement[] {
  return Array.from(dialog.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((element) => {
    if (element.getAttribute('aria-hidden') === 'true') return false
    const style = window.getComputedStyle(element)
    if (style.display === 'none' || style.visibility === 'hidden') return false
    // The captured grid markup carries zero-size `role="presentation"` tab stops
    // (ag-tab-guard). The browser does NOT skip them: they are real tab stops
    // with a sub-pixel focus ring. Keeping them in the list made the old
    // end-clamp compare against a node Tab reaches, and Tab lands on them.
    // Anything with no painted area is not a usable stop.
    const rect = element.getBoundingClientRect()
    if (rect.width === 0 || rect.height === 0) return false
    return element.getClientRects().length > 0
  })
}

export function DialogScaffold({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  const [viewport, setViewport] = useState(() => window.innerHeight)
  const overlayRef = useRef<HTMLDivElement | null>(null)
  const restoreRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    const onResize = () => setViewport(window.innerHeight)
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  /* Remember where focus came from, lock the page behind the dialog, and move
     focus into the dialog itself once the captured markup has been injected. */
  useEffect(() => {
    restoreRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const body = document.body
    const previousOverflow = body.style.overflow
    const previousPadding = body.style.paddingRight
    const scrollbar = window.innerWidth - document.documentElement.clientWidth
    body.style.overflow = 'hidden'
    if (scrollbar > 0) body.style.paddingRight = `${scrollbar}px`

    const dialog = overlayRef.current?.querySelector<HTMLElement>('[role="dialog"]')
    if (dialog) {
      /* The captured sections mostly ship `aria-modal="true"`, but a capture
         that lost it would leave the shared ModalBackgroundInert observer with
         nothing to key on, so the page behind the dialog stayed reachable.
         Enforce the contract here for every captured surface. */
      if (dialog.getAttribute('aria-modal') !== 'true') dialog.setAttribute('aria-modal', 'true')
      if (!dialog.hasAttribute('aria-label') && !dialog.hasAttribute('aria-labelledby')) {
        /* The captured card title is the heading with the largest type
           (`text-xl` after the heading-level normalisation, `text-2xl` for
           Limits). A few captures also print a "No Data Found" empty state
           *before* the title in DOM order, and that must not become the
           dialog's accessible name. */
        const headings = Array.from(dialog.querySelectorAll<HTMLElement>('h1, h2, h3, h4, h5, h6'))
        const title =
          headings.find((node) => /(^|\s)text-(xl|2xl)(\s|$)/.test(node.className)) ??
          headings.find((node) => node.textContent?.trim() !== 'No Data Found') ??
          headings[0]
        const label = title?.textContent?.trim()
        if (label) dialog.setAttribute('aria-label', label)
      }
      for (const close of Array.from(dialog.querySelectorAll('svg[aria-label="Close"], [role="button"][aria-label="Close"]'))) {
        close.setAttribute('tabindex', '0')
      }
      /* The captured ag-Grid markup ships two `ag-tab-guard` divs per grid:
         zero-size `role="presentation" tabindex="0"` elements. Browsers do not
         skip them, so Tab parked focus on an invisible 0×0 box (a ~5px sliver
         of focus ring) four to eight times per dialog. They are internal tab
         sentinels for ag-Grid's own keyboard handling, which this static
         replica does not run. */
      for (const guard of Array.from(dialog.querySelectorAll<HTMLElement>('.ag-tab-guard'))) {
        guard.setAttribute('tabindex', '-1')
        guard.setAttribute('aria-hidden', 'true')
      }
      dialog.focus()
    }

    return () => {
      body.style.overflow = previousOverflow
      body.style.paddingRight = previousPadding
      const trigger = restoreRef.current
      if (trigger && trigger.isConnected) trigger.focus()
    }
  }, [])

  const closeTarget = (target: Element | null): boolean =>
    Boolean(target?.closest('svg[aria-label="Close"], [role="button"][aria-label="Close"], [aria-label="Dismiss"]'))

  useEffect(() => {
    const onKey = (event: globalThis.KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault()
        onClose()
        return
      }
      if (event.key === 'Tab') {
        const dialog = overlayRef.current?.querySelector<HTMLElement>('[role="dialog"]')
        if (!dialog) return
        const items = focusable(dialog)
        if (items.length === 0) {
          event.preventDefault()
          dialog.focus()
          return
        }
        // Clamp by position, not identity: focus may sit on the dialog itself or
        // on a node the list cannot see, and both must wrap into the first/last
        // real tab stop instead of escaping to the page. Compare as `Element`,
        // not `HTMLElement`: the close affordance is an SVG, so an
        // `instanceof HTMLElement` test read every stop as "unknown" and Tab
        // collapsed to a loop between the first two stops.
        const active = document.activeElement
        const index = active ? items.findIndex((item) => item === active) : -1
        if (event.shiftKey) {
          if (index <= 0) {
            event.preventDefault()
            items[items.length - 1].focus()
          }
        } else if (index === -1 || index === items.length - 1) {
          event.preventDefault()
          items[0].focus()
        }
        return
      }
      if (event.key === 'Enter' || event.key === ' ') {
        const target = event.target instanceof Element ? event.target : null
        if (closeTarget(target)) {
          event.preventDefault()
          onClose()
        }
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  const overlayStyle = {
    '--visual-viewport-height': `${viewport}px`,
    '--scale-enter': '100%',
    '--scale-exit': '100%',
    '--slide-enter': '0px',
    '--slide-exit': '80px',
    opacity: 1,
    willChange: 'auto',
    transform: 'translateY(var(--slide-enter)) scale(var(--scale-enter)) translateZ(0)',
  } as CSSProperties

  return createPortal(
    <>
      <div
        aria-hidden="true"
        className="z-50 backdrop-blur-md backdrop-saturate-150 bg-overlay/30 w-screen h-screen fixed inset-0"
        style={{ opacity: 1 }}
        onClick={onClose}
      />
      <div
        ref={overlayRef}
        className="flex w-screen fixed inset-0 z-50 overflow-x-auto justify-center h-[--visual-viewport-height] items-end sm:items-center"
        style={overlayStyle}
        onClick={(event: MouseEvent<HTMLDivElement>) => {
          const target = event.target instanceof Element ? event.target : null
          if (!target) return
          if (!target.closest('[role="dialog"]') || closeTarget(target)) onClose()
        }}
      >
        <style dangerouslySetInnerHTML={{ __html: DIALOG_CSS }} />
        {children}
      </div>
    </>,
    document.body,
  )
}

/** The table the current click / input belongs to, if the dialog has one. */
function gridOf(container: HTMLElement): HTMLElement | null {
  const dialog = container.querySelector('[role="dialog"]')
  return dialog?.querySelector<HTMLElement>('.ag-root-wrapper') ?? null
}

/**
 * Shown when a captured report's backing request failed. The rows below are the
 * capture replayed verbatim, so the strip has to travel with them: a figure like
 * `Total Data : 3` is indistinguishable from a fresh count once the request
 * that would have produced it is gone.
 */
const REPLAY_NOTE =
  '— Captured figures replayed from this build’s fixture; the request failed, so these counts are not live.'

export function CounterDialog({
  html,
  onClose,
  dataUnavailable = false,
  note,
}: {
  html: string
  onClose: () => void
  /**
   * The card behind this dialog reported a failed request. The captured markup
   * is then a replay, not live data, and gets a persistent provenance strip.
   */
  dataUnavailable?: boolean
  /** Overrides the default provenance sentence when `dataUnavailable`. */
  note?: string
}) {
  const bodyRef = useRef<HTMLDivElement | null>(null)
  const [notice, setNotice] = useState('')

  /* The explanation used to vanish after 3.2s, which left a live-looking Export
     icon with no visible reason again. These captured controls never work in
     this build, so the reason stays on screen until the dialog closes or the
     reader dismisses it. */
  const explain = (message: string) => setNotice(message)

  /* The captured section is a raw HTML string, so the provenance strip cannot be
     a React sibling: `bodyRef` is `display: contents`, which would make the
     strip a second flex item *beside* the dialog. Insert it into the dialog's
     scrolling column instead, where it stays in flow above the replayed rows and
     wraps with them at narrow widths.

     The column is the only direct child with a painted box: the captured section
     also carries a 1×1 `sr-only` dismiss button and a 1×1 `sr-only` announcer,
     and the old `lastElementChild` shortcut prepended into that clipped node, so
     the strip existed in the DOM but was never visible. `position: sticky` keeps
     it on screen while the long report scrolls underneath, without taking height
     away from the dialog (the column itself is capped at `100vh`). */
  useEffect(() => {
    if (!dataUnavailable) return
    const dialog = bodyRef.current?.querySelector<HTMLElement>('[role="dialog"]')
    if (!dialog) return
    const column = Array.from(dialog.children).find(
      (child): child is HTMLElement =>
        child instanceof HTMLElement &&
        child.tagName === 'DIV' &&
        child.getBoundingClientRect().width > 1 &&
        child.getBoundingClientRect().height > 1,
    )
    if (!column) return
    const strip = document.createElement('div')
    strip.setAttribute('role', 'status')
    strip.setAttribute('data-dialog-provenance', '')
    strip.className =
      'sticky top-0 z-10 shrink-0 rounded-lg border bg-amber-50 py-2 pl-3 text-xs leading-snug'
    /* This build ships the reference's captured Tailwind bundle rather than a
       freshly generated one, so a utility the bundle never emitted resolves to
       nothing at all. `pr-12`, `border-amber-200` and `text-amber-800` are absent
       from it: the strip came out with a `currentColor` border and default text,
       and with no right padding, so at 390px its first line ran under the close
       affordance. The same tokens are written inline so the strip stays legible
       and its text clears that button at every width. */
    strip.style.paddingRight = '48px'
    strip.style.borderColor = '#fde68a'
    strip.style.color = '#92400e'
    strip.textContent = note ?? REPLAY_NOTE
    column.prepend(strip)
    return () => strip.remove()
  }, [dataUnavailable, note, html])

  const onClick = (event: MouseEvent<HTMLDivElement>) => {
    const target = event.target instanceof Element ? event.target : null
    if (!target) return

    if (target.closest('svg[aria-label="Close"], [role="button"][aria-label="Close"], [aria-label="Dismiss"]')) {
      onClose()
      return
    }

    const root = gridOf(event.currentTarget)

    if (target.closest('[role="combobox"][aria-label="Page Size"]')) {
      explain('Page size selection is not available in this captured build.')
      return
    }
    if (target.closest('[aria-label="Open filters"]')) {
      explain('Report filters are not available in this captured build.')
      return
    }
    if (target.closest('[aria-label^="Export"]')) {
      explain('Exporting is not available in this captured build.')
      return
    }
    if (target.closest('[aria-label="Show table columns"]')) {
      explain('Column selection is not available in this captured build.')
      return
    }

    const header = target.closest('[role="columnheader"]')
    if (header && root) {
      sortGrid(root, header)
      return
    }

    const tab = target.closest('[role="tab"]')
    const list = tab?.closest('[role="tablist"]')
    if (!tab || !list) return
    for (const item of Array.from(list.querySelectorAll('[role="tab"]'))) {
      item.removeAttribute('data-selected')
      item.setAttribute('aria-selected', 'false')
      item.setAttribute('tabindex', '-1')
    }
    const cursor = list.querySelector('[data-slot="cursor"]')
    tab.setAttribute('data-selected', 'true')
    tab.setAttribute('aria-selected', 'true')
    tab.setAttribute('tabindex', '0')
    if (cursor) tab.appendChild(cursor)
    if (root) filterGridByTab(root, (tab.textContent ?? '').trim())
  }

  const onInput = (event: FormEvent<HTMLDivElement>) => {
    const target = event.target
    if (!(target instanceof HTMLInputElement)) return
    if (!target.matches('input[placeholder="Search..."], input[data-slot="input"]')) return
    const root = gridOf(event.currentTarget)
    if (root) {
      searchGrid(root, target.value)
      return
    }
    // A few captured dialogs (Bus / Campus Attendance) render a static summary
    // table instead of an AG Grid, so their search field has no rows to filter.
    if (target.matches('input[placeholder="Search..."]') && target.value.trim()) {
      explain('This report has no table rows to search in the captured build.')
    }
  }

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Enter' && event.key !== ' ') return
    const target = event.target instanceof Element ? event.target : null
    if (target?.closest('[role="combobox"][aria-label="Page Size"]')) {
      event.preventDefault()
      explain('Page size selection is not available in this captured build.')
    }
  }

  return (
    <DialogScaffold onClose={onClose}>
      <div
        ref={bodyRef}
        className="contents"
        onClick={onClick}
        onInput={onInput}
        onKeyDown={onKeyDown}
        dangerouslySetInnerHTML={{ __html: html }}
      />
      {notice ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed z-[60] rounded-lg bg-black px-4 py-2 text-sm text-white shadow-lg"
          style={{ right: 24, bottom: 24 }}
          onClick={(event) => {
            event.stopPropagation()
            setNotice('')
          }}
        >
          {notice}
        </div>
      ) : null}
    </DialogScaffold>
  )
}
