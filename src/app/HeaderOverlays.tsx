import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { useLocation } from 'react-router-dom'

/* ------------------------------------------------------------------ *
 * Header overlays.
 *
 * The vendor's shell has three real overlays behind its header buttons:
 *
 *  - "Switch User"  -> a 370x152 popover: an Institution react-select and a
 *                      yellow Filter submit button.
 *  - institution    -> a 240x141 popover: avatar + name + phone, then Logout.
 *  - coin badge     -> a full-screen "Credits Overview" modal with a usage
 *                      table and a summary aside.
 *
 * Class strings are lifted from the captured reference DOM
 * (z-switchuser.html / z-profile.html / z-coin.html), and every geometry
 * number below was measured off the live reference. Only classes the
 * vendor's compiled CSS actually ships are used; all colours, borders and
 * pixel geometry are written inline, because utility classes such as
 * `bg-[#d7dbe2]` or `z-[70]` are absent from that stylesheet.
 * ------------------------------------------------------------------ */

const POPOVER_CONTENT =
  'z-50 inline-flex flex-col items-center justify-center subpixel-antialiased outline-none box-border text-small bg-content1 rounded-large shadow-medium'

/** Anything a focus trap or a popover may move focus to. */
const FOCUSABLE =
  'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'


/** Closes a popover on outside pointer-down or Escape, the way HeroUI does. */
function useDismiss(open: boolean, close: () => void, ref: React.RefObject<HTMLDivElement>) {
  useEffect(() => {
    if (!open) return
    const onPointer = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) close()
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close()
    }
    document.addEventListener('pointerdown', onPointer)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('pointerdown', onPointer)
      document.removeEventListener('keydown', onKey)
    }
  }, [open, close, ref])
}

interface PopoverProps {
  open: boolean
  onClose: () => void
  /** Accessible name for the popover's dialog role. */
  label: string
  /** Distance from the trigger's right edge; the reference insets each one. */
  offsetRight?: number
  /** Centre the panel on the trigger instead of right-aligning it. */
  center?: boolean
  offsetTop: number
  width: number
  height: number
  arrowLeft: number | string
  children: React.ReactNode
}

function Popover({
  open,
  onClose,
  label,
  offsetRight = 0,
  center = false,
  offsetTop,
  width,
  height,
  arrowLeft,
  children,
}: PopoverProps) {
  const ref = useRef<HTMLDivElement>(null)
  useDismiss(open, onClose, ref)

  /**
   * The panel has a fixed measured width (369.77px for Switch User), so a
   * trigger near the right edge keeps it inside the viewport at 1440 but a
   * 390px viewport pushes it off the left edge (measured: x = -21.375).
   * Shift it back inside on open, and again if the window is resized while it
   * is open. The shift is applied to `left`/`right` rather than a transform,
   * for the same pixel-snapping reason the positioning comment below gives.
   */
  const [shift, setShift] = useState(0)

  useLayoutEffect(() => {
    // The panel is unmounted while closed; clear any clamp so reopening starts
    // from the captured position. Doing this here (not in a passive effect)
    // matters: a passive reset ran *after* the measuring effect below and
    // undid the very shift it had just applied.
    if (!open) {
      if (shift !== 0) setShift(0)
      return
    }
    const measure = () => {
      const panel = ref.current?.querySelector<HTMLElement>('[role="dialog"]')
      if (!panel) return
      const gutter = 8
      const rect = panel.getBoundingClientRect()
      let correction = 0
      if (rect.left < gutter) correction = gutter - rect.left
      else if (rect.right > window.innerWidth - gutter) correction = window.innerWidth - gutter - rect.right
      // The rect above was measured with the current shift applied, so add only
      // the remaining error.
      if (Math.abs(correction) > 0.5) setShift((current) => current + correction)
    }
    measure()
    window.addEventListener('resize', measure)
    return () => window.removeEventListener('resize', measure)
  }, [open, width, shift])

  /* A popover declared as a dialog has to take focus on open and hand it back
     to its trigger on close, or keyboard users are stranded on <body>. */
  useEffect(() => {
    if (!open) return
    const opener = document.activeElement as HTMLElement | null
    const timer = window.setTimeout(() => {
      ref.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus()
    }, 0)
    return () => {
      window.clearTimeout(timer)
      // Only reclaim focus when closing dropped it (the panel's own node was
      // focused). An outside click on another control keeps that control.
      if (document.activeElement !== document.body || !opener?.isConnected) return
      // Deferred: the opener may still sit inside a branch that another modal
      // marks `inert` during this commit, and an inert element cannot focus.
      window.requestAnimationFrame(() => {
        if (document.activeElement === document.body && opener.isConnected) opener.focus()
      })
    }
  }, [open])

  if (!open) return null

  /* The popover is positioned with `left`/`marginLeft`, never with a
     transform: a transform composites the subtree, and a composited subtree
     stops Chromium snapping the switch-user select's 2px border to whole
     device pixels the way the reference (transform: none) does. */
  return (
    <div
      ref={ref}
      data-slot="base"
      data-open="true"
      data-placement="bottom"
      className="absolute top-full z-50"
      style={
        center
          ? { left: '50%', marginLeft: -width / 2 + shift, marginTop: offsetTop }
          : { right: offsetRight - shift, marginTop: offsetTop }
      }
    >
      {/* The little diamond HeroUI draws to point at the trigger. */}
      <span
        aria-hidden="true"
        style={{
          position: 'absolute',
          top: -5,
          left: typeof arrowLeft === 'number' ? arrowLeft - shift : `calc(${arrowLeft} - ${shift}px)`,
          width: 10,
          height: 10,
          borderRadius: 2,
          background: '#fff',
          boxShadow: '0 0 4px rgba(0,0,0,0.05)',
          transform: 'rotate(45deg)',
        }}
      />
      <div
        role="dialog"
        aria-label={label}
        data-slot="content"
        data-open="true"
        data-arrow="true"
        data-placement="bottom"
        className={POPOVER_CONTENT}
        style={{ width, height }}
      >
        {children}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Switch User                                                        */
/* ------------------------------------------------------------------ */

interface SwitchUserProps {
  open: boolean
  onClose: () => void
  institutions: { id: string; name: string }[]
  onFilter: (institutionId: string) => void
}

export function SwitchUserPopover({ open, onClose, institutions, onFilter }: SwitchUserProps) {
  /**
   * Only institutions the profile actually returned. The previous fallback
   * invented a one-item list (`FpIlVJE` + the header label) whenever the
   * profile request failed, so a dead request rendered as a real choice and
   * Filter looked actionable. With no payload the control is disabled and
   * says why instead of fabricating an institution.
   */
  const available = institutions.length > 0
  const [selected, setSelected] = useState(institutions[0]?.id ?? '')
  const [hovered, setHovered] = useState(false)
  const value = institutions.some((item) => item.id === selected) ? selected : (institutions[0]?.id ?? '')

  return (
    <Popover
      arrowLeft="50%"
      center
      height={152}
      label="Switch user"
      offsetTop={6}
      open={open}
      onClose={onClose}
      width={369.77}
    >
      <div style={{ width: '100%', height: '100%', padding: '4px 10px' }}>
        <div style={{ padding: '20px 8px' }}>
          <form
            className="flex flex-col"
            onSubmit={(event) => {
              event.preventDefault()
              if (!available) return
              onFilter(value)
              onClose()
            }}
          >
            <div className="flex flex-col gap-1">
              <label
                className="font-normal"
                htmlFor="institution-select"
                style={{ fontSize: 14, lineHeight: '20px', color: '#11181c' }}
              >
                Institution
              </label>
              <div className="relative" style={{ height: 40 }}>
                <select
                  id="institution-select"
                  className="w-full cursor-pointer appearance-none bg-white text-sm outline-none"
                  aria-describedby={available ? undefined : 'institution-unavailable'}
                  disabled={!available}
                  style={{
                    height: 40,
                    paddingLeft: 22,
                    paddingRight: 40,
                    border: '2px solid #d4d4d8',
                    borderRadius: 12,
                    color: '#333333',
                    transition: 'border-color 150ms ease',
                    cursor: available ? 'pointer' : 'not-allowed',
                    opacity: available ? 1 : 0.6,
                  }}
                  value={value}
                  onChange={(event) => setSelected(event.target.value)}
                  onMouseEnter={() => setHovered(true)}
                  onMouseLeave={() => setHovered(false)}
                  onFocus={() => setHovered(true)}
                >
                  {available ? (
                    institutions.map((item) => (
                      <option key={item.id} value={item.id}>
                        {item.name}
                      </option>
                    ))
                  ) : (
                    <option value="">Institution unavailable</option>
                  )}
                </select>
                <svg
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 h-5 w-5 -translate-y-1/2"
                  focusable="false"
                  height="20"
                  style={{ right: 22, color: '#6b7280', fill: '#6b7280', stroke: '#6b7280' }}
                  viewBox="0 0 20 20"
                  width="20"
                >
                  <path
                    d="M4.516 7.548c0.436-0.446 1.043-0.481 1.576 0l3.908 3.747 3.908-3.747c0.533-0.481 1.141-0.446 1.574 0 0.436 0.445 0.408 1.197 0 1.615-0.406 0.418-4.695 4.502-4.695 4.502-0.217 0.223-0.502 0.335-0.787 0.335s-0.57-0.112-0.789-0.335c0 0-4.287-4.084-4.695-4.502s-0.436-1.17 0-1.615z"
                    fill="currentColor"
                  />
                </svg>
              </div>
            </div>
            <div style={{ height: 40, paddingTop: 8 }}>
              {available ? (
                <button
                  className="flex items-center justify-center gap-2 bg-warning text-black"
                  style={{
                    height: 32,
                    borderRadius: 8,
                    padding: '0 12px',
                    fontSize: 12,
                    fontWeight: 400,
                    lineHeight: '16px',
                    background: '#ffc727',
                    opacity: hovered ? 0.92 : 1,
                    transition: 'opacity 150ms ease',
                  }}
                  type="submit"
                >
                  <img
                    alt="filter"
                    aria-hidden="true"
                    height={12}
                    src="/icons/filter.svg"
                    style={{ width: 16, height: 12 }}
                    width={16}
                  />
                  Filter
                </button>
              ) : (
                <p
                  id="institution-unavailable"
                  role="status"
                  style={{ margin: 0, fontSize: 11, lineHeight: '14px', color: '#52525b' }}
                >
                  Institution list did not load — the profile request failed.
                </p>
              )}
            </div>
          </form>
        </div>
      </div>
    </Popover>
  )
}

/* ------------------------------------------------------------------ */
/* Institution / profile menu                                         */
/* ------------------------------------------------------------------ */

interface ProfileMenuProps {
  open: boolean
  onClose: () => void
  /** `null` when the profile request failed; the menu names the gap. */
  institution: string | null
  phone?: string
  onLogout: () => void
}

export function ProfileMenu({ open, onClose, institution, phone, onLogout }: ProfileMenuProps) {
  const [hovered, setHovered] = useState(false)

  return (
    <Popover arrowLeft={32} height={141} label="Account menu" offsetRight={25} offsetTop={7} open={open} onClose={onClose} width={240}>
      <div style={{ padding: 4, width: '100%', height: '100%' }}>
        <div className="flex flex-col" style={{ width: 232, height: 133 }}>
          <div className="flex w-full shrink-0 items-center justify-between p-3" style={{ height: 72 }}>
            <div className="flex gap-3">
              <span
                className="flex items-center justify-center overflow-hidden bg-default"
                style={{
                  width: 22,
                  height: 32,
                  borderRadius: 9999,
                  boxShadow: '0 0 0 2px #ffffff, 0 0 0 4px #d4d4d8',
                }}
              >
                <img alt="avatar" style={{ width: '100%', height: '100%', objectFit: 'cover' }} src="/icons/user.svg" />
              </span>
              <div className="flex flex-col items-start justify-center" style={{ width: 174 }}>
                <p
                  className="text-small font-semibold text-default-600"
                  style={{ lineHeight: '14px', margin: 0, color: '#52525b' }}
                >
                  {institution ?? 'Institution unavailable'}
                </p>
                {phone ? (
                  <p className="text-small tracking-tight text-default-500" style={{ margin: 0, color: '#71717a' }}>
                    {phone}
                  </p>
                ) : null}
              </div>
            </div>
          </div>
          <div className="flex w-full flex-col" style={{ padding: '0 12px', height: 61 }}>
            <div style={{ padding: 16 }}>
              <button
                className="flex w-full items-center rounded-lg border-b px-3 text-left text-gray-700"
                style={{
                  height: 29,
                  backgroundColor: hovered ? '#f3f4f6' : 'transparent',
                  transition: 'background-color 150ms ease',
                }}
                type="button"
                onClick={onLogout}
                onMouseEnter={() => setHovered(true)}
                onMouseLeave={() => setHovered(false)}
              >
                <svg className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.5" viewBox="0 0 24 24">
                  <path
                    d="M8.25 9V5.25A2.25 2.25 0 0 1 10.5 3h6a2.25 2.25 0 0 1 2.25 2.25v13.5A2.25 2.25 0 0 1 16.5 21h-6a2.25 2.25 0 0 1-2.25-2.25V15m-3 0-3-3m0 0 3-3m-3 3H15"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span className="ml-3 text-lg">Logout</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </Popover>
  )
}

/* ------------------------------------------------------------------ */
/* Credits Overview modal                                             */
/* ------------------------------------------------------------------ */

const USAGE_ROWS = [
  { label: 'Vahan Fetch', color: '#3b82f6', value: 0 },
  { label: 'Route Plan', color: '#facc15', value: 0 },
]

const PAGE_SIZES = [10, 20, 50]

const RANGES = [
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'week', label: 'Current Week' },
  { value: 'last-week', label: 'Last Week' },
  { value: 'current', label: 'Current Month' },
  { value: 'last-month', label: 'Last Month' },
]

/**
 * Full-screen overlay behind the coin badge. Geometry below is measured off
 * the reference: 16px outer gutter, 8px inner gutter (content starts at 24),
 * a 46px tab rail, then a 1360px body split 899 / 437 with a 24px gutter.
 */
export function CreditsModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [range, setRange] = useState('current')
  const [rangeOpen, setRangeOpen] = useState(false)
  const [query, setQuery] = useState('')
  const [pageSize, setPageSize] = useState(10)
  const [closeHover, setCloseHover] = useState(false)
  const [status, setStatus] = useState('')
  const { pathname } = useLocation()
  const dialogRef = useRef<HTMLDivElement>(null)
  const restoreFocusRef = useRef<HTMLElement | null>(null)
  const rangeRef = useRef<HTMLDivElement>(null)
  const rangeButtonRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!open) return
    restoreFocusRef.current = document.activeElement as HTMLElement | null

    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
        return
      }
      if (event.key !== 'Tab') return
      // aria-modal is a promise: Tab has to cycle inside the dialog, not
      // walk into the page behind it.
      const root = dialogRef.current
      if (!root) return
      const focusables = Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE))
      if (focusables.length === 0) {
        event.preventDefault()
        root.focus()
        return
      }
      const first = focusables[0]
      const last = focusables[focusables.length - 1]
      const active = document.activeElement
      if (event.shiftKey) {
        if (active === first || !root.contains(active)) {
          event.preventDefault()
          last.focus()
        }
      } else if (active === last || !root.contains(active)) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKey)
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'

    // A full-screen aria-modal dialog must take focus and give it back.
    const focusTimer = window.setTimeout(() => dialogRef.current?.focus(), 0)

    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = previous
      window.clearTimeout(focusTimer)
      // The range menu lives inside the dialog; never reopen it later.
      setRangeOpen(false)
      restoreFocusRef.current?.focus?.()
    }
  }, [open, onClose])

  useEffect(() => {
    if (!rangeOpen) return
    const onPointer = (event: PointerEvent) => {
      if (!rangeRef.current?.contains(event.target as Node)) setRangeOpen(false)
    }
    document.addEventListener('pointerdown', onPointer)
    return () => document.removeEventListener('pointerdown', onPointer)
  }, [rangeOpen])

  useEffect(() => {
    if (!status) return
    const timer = setTimeout(() => setStatus(''), 3000)
    return () => clearTimeout(timer)
  }, [status])

  // The modal is page-independent; a confirmation must not follow the user
  // onto the next route. Dropping `status` also drops its pending timer above.
  useEffect(() => {
    setStatus('')
  }, [pathname])

  if (!open) return null

  /**
   * No CSV exporter on purpose.
   *
   * The captured account has no credit-usage records: the table is the "No
   * record found" state and shows no column headers, so there is no row or
   * header set to serialise. The previous exporter made up its own `Metric`
   * column and wrote the summary cards, the usage breakdown and even the
   * search text as if they were table records — a file that disagreed with the
   * screen. With nothing on screen to export, the control is disabled below
   * and says why, instead of handing back a file of invented rows.
   */

  const border = '1px solid #e5e7eb'
  const rangeLabel = RANGES.find((item) => item.value === range)?.label ?? 'Current Month'
  /* This build ships no credit-usage records, so the table is the "No record
     found" state. A pager that offers Next/Last would promise a page that does
     not exist; every arrow is disabled and says so. */
  const pagerButtons: Array<{ glyph: string; name: string; disabled: boolean }> = [
    { glyph: '|<', name: 'First page', disabled: true },
    { glyph: '<', name: 'Previous page', disabled: true },
    { glyph: '>', name: 'Next page', disabled: true },
    { glyph: '>|', name: 'Last page', disabled: true },
  ]

  return (
    <div
      ref={dialogRef}
      aria-label="Credits Overview"
      aria-modal="true"
      className="fixed inset-0 overflow-auto bg-white"
      role="dialog"
      tabIndex={-1}
      style={{
        // The reference mounts this modal inside a transform-animated overlay,
        // which promotes it to its own composited layer and therefore rasterises
        // every glyph with grayscale antialiasing instead of LCD subpixel AA.
        // `will-change` reproduces the layer without moving a pixel.
        willChange: 'transform',
        zIndex: 50,
        color: '#11181c',
      }}
    >
      {/* Dismiss button: the vendor draws the disc and the X in a single path.
          The X is a hole in the disc, so it shows the page background through. */}
      <svg
        aria-label="Close"
        fill="currentColor"
        fillRule="evenodd"
        height="50"
        onClick={onClose}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') onClose()
        }}
        onMouseEnter={() => setCloseHover(true)}
        onMouseLeave={() => setCloseHover(false)}
        role="button"
        stroke="currentColor"
        strokeWidth="0"
        style={{
          position: 'absolute',
          top: 4,
          right: 4,
          padding: 8,
          color: '#71717a',
          borderRadius: 9999,
          background: closeHover ? '#f4f4f5' : 'transparent',
          cursor: 'pointer',
          zIndex: 50,
          outline: 'none',
        }}
        tabIndex={0}
        viewBox="0 0 1024 1024"
        width="50"
        xmlns="http://www.w3.org/2000/svg"
      >
        <path d="M512 64c247.4 0 448 200.6 448 448S759.4 960 512 960 64 759.4 64 512 264.6 64 512 64Zm127.978 274.82-.034.006c-.023.007-.042.018-.083.059L512 466.745l-127.86-127.86c-.042-.041-.06-.052-.084-.059a.118.118 0 0 0-.07 0c-.022.007-.041.018-.082.059l-45.02 45.019c-.04.04-.05.06-.058.083a.118.118 0 0 0 0 .07l.01.022a.268.268 0 0 0 .049.06L466.745 512l-127.86 127.862c-.041.04-.052.06-.059.083a.118.118 0 0 0 0 .07c.007.022.018.041.059.082l45.019 45.02c.04.04.06.05.083.058a.118.118 0 0 0 .07 0c.022-.007.041-.018.082-.059L512 557.254l127.862 127.861c.04.041.06.052.083.059a.118.118 0 0 0 .07 0c.022-.007.041-.018.082-.059l45.02-45.019c.04-.04.05-.06.058-.083a.118.118 0 0 0 0-.07l-.01-.022a.268.268 0 0 0-.049-.06L557.254 512l127.861-127.86c.041-.042.052-.06.059-.084a.118.118 0 0 0 0-.07c-.007-.022-.018-.041-.059-.082l-45.019-45.02c-.04-.04-.06-.05-.083-.058a.118.118 0 0 0-.07 0Z" />
      </svg>

      <div style={{ padding: 16 }}>
        <div style={{ padding: 8 }}>
          <div style={{ display: 'flex', width: '100%', flexDirection: 'column' }}>
            {/* ------------------------------------------------------ title */}
            <div
              style={{
                display: 'flex',
                width: '100%',
                flexDirection: 'column',
                alignItems: 'flex-start',
                fontWeight: 600,
                marginBottom: 16,
              }}
            >
              <h3 style={{ fontSize: 24, lineHeight: '32px', fontWeight: 600, margin: 0 }}>Credits Overview</h3>
              <p style={{ fontSize: 14, lineHeight: '20px', fontWeight: 600, margin: '4px 0 0', color: '#9ca3af' }}>
                Track and optimize your credit usage
              </p>
            </div>

            {/* --------------------------------------------------- tab rail */}
            <div style={{ display: 'flex', gap: 4, overflow: 'hidden', borderRadius: 12, border, padding: 4 }}>
              <button
                type="button"
                style={{
                  flex: 1,
                  borderRadius: 12,
                  padding: '8px 0',
                  fontSize: 14,
                  lineHeight: '20px',
                  fontWeight: 500,
                  background: '#000',
                  color: '#fff',
                  border: 0,
                  cursor: 'pointer',
                }}
              >
                Credits Usage
              </button>
            </div>

            {/* ------------------------------------------------------- body */}
            <div style={{ width: '100%', background: '#fff' }}>
              <div style={{ width: '100%', padding: '20px 16px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(12, minmax(0, 1fr))', gap: 24 }}>
                  {/* ------------------------------------------ left column */}
                  <div style={{ gridColumn: 'span 8 / span 8', display: 'flex', flexDirection: 'column' }}>
                    <div style={{ marginBottom: 16, display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                      <div
                        ref={rangeRef}
                        className="relative"
                        style={{ width: 160, height: 40 }}
                        onKeyDown={(event) => {
                          if (event.key !== 'Escape' || !rangeOpen) return
                          // The listbox is the innermost layer: its Escape must
                          // not also close the whole Credits dialog.
                          event.stopPropagation()
                          setRangeOpen(false)
                          rangeButtonRef.current?.focus()
                        }}
                      >
                        <button
                          ref={rangeButtonRef}
                          aria-expanded={rangeOpen}
                          aria-haspopup="listbox"
                          aria-label="Range"
                          type="button"
                          onClick={() => setRangeOpen((value) => !value)}
                          style={{
                            width: 160,
                            height: 40,
                            border: '2px solid #e4e4e7',
                            borderRadius: 14,
                            padding: '0 12px',
                            background: 'transparent',
                            boxShadow: '0 1px 2px 0 rgb(0 0 0 / 0.05)',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: 12,
                            cursor: 'pointer',
                            textAlign: 'left',
                            transition: 'border-color 150ms ease',
                          }}
                        >
                          <span
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: 6,
                              width: 'calc(100% - 24px)',
                              minHeight: 16,
                              overflow: 'hidden',
                            }}
                          >
                            <svg
                              aria-hidden="true"
                              fill="currentColor"
                              height="16"
                              style={{ color: '#1e2a44', flex: '0 0 auto', width: 13.16 }}
                              viewBox="0 0 448 512"
                              width="16"
                              xmlns="http://www.w3.org/2000/svg"
                            >
                              <path d="M0 464c0 26.5 21.5 48 48 48h352c26.5 0 48-21.5 48-48V192H0v272zm320-196c0-6.6 5.4-12 12-12h40c6.6 0 12 5.4 12 12v40c0 6.6-5.4 12-12 12h-40c-6.6 0-12-5.4-12-12v-40zm0 128c0-6.6 5.4-12 12-12h40c6.6 0 12 5.4 12 12v40c0 6.6-5.4 12-12 12h-40c-6.6 0-12-5.4-12-12v-40zM192 268c0-6.6 5.4-12 12-12h40c6.6 0 12 5.4 12 12v40c0 6.6-5.4 12-12 12h-40c-6.6 0-12-5.4-12-12v-40zm0 128c0-6.6 5.4-12 12-12h40c6.6 0 12 5.4 12 12v40c0 6.6-5.4 12-12 12h-40c-6.6 0-12-5.4-12-12v-40zM64 268c0-6.6 5.4-12 12-12h40c6.6 0 12 5.4 12 12v40c0 6.6-5.4 12-12 12H76c-6.6 0-12-5.4-12-12v-40zm0 128c0-6.6 5.4-12 12-12h40c6.6 0 12 5.4 12 12v40c0 6.6-5.4 12-12 12H76c-6.6 0-12-5.4-12-12v-40zM400 64h-48V16c0-8.8-7.2-16-16-16h-32c-8.8 0-16 7.2-16 16v48H160V16c0-8.8-7.2-16-16-16h-32c-8.8 0-16 7.2-16 16v48H48C21.5 64 0 85.5 0 112v48h448v-48c0-26.5-21.5-48-48-48z" />
                            </svg>
                            <span
                              style={{
                                fontSize: 14,
                                lineHeight: '20px',
                                color: '#000',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                                whiteSpace: 'nowrap',
                              }}
                            >
                              {rangeLabel}
                            </span>
                          </span>
                        </button>
                        <svg
                          aria-hidden="true"
                          fill="none"
                          height="16"
                          role="presentation"
                          stroke="currentColor"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="1.5"
                          style={{
                            position: 'absolute',
                            right: 14,
                            top: 12,
                            width: 16,
                            height: 16,
                            color: '#11181c',
                            transform: rangeOpen ? 'rotate(180deg)' : 'none',
                            transition: 'transform 150ms ease',
                            pointerEvents: 'none',
                          }}
                          viewBox="0 0 24 24"
                          width="16"
                        >
                          <path d="m6 9 6 6 6-6" />
                        </svg>
                        {rangeOpen ? (
                          <div
                            role="listbox"
                            style={{
                              position: 'absolute',
                              top: 44,
                              left: 0,
                              width: 160,
                              padding: 8,
                              background: '#fff',
                              border,
                              borderRadius: 12,
                              boxShadow: '0 8px 24px rgba(0,0,0,0.12)',
                              zIndex: 3,
                            }}
                          >
                            {RANGES.map((item) => (
                              <button
                                key={item.value}
                                role="option"
                                aria-selected={item.value === range}
                                type="button"
                                onClick={() => {
                                  setRange(item.value)
                                  setRangeOpen(false)
                                }}
                                onMouseEnter={(event) => {
                                  event.currentTarget.style.background = '#f4f4f5'
                                }}
                                onMouseLeave={(event) => {
                                  event.currentTarget.style.background = 'transparent'
                                }}
                                style={{
                                  display: 'block',
                                  width: '100%',
                                  padding: '4px 8px',
                                  fontSize: 14,
                                  textAlign: 'left',
                                  borderRadius: 6,
                                  background: 'transparent',
                                  border: 0,
                                  cursor: 'pointer',
                                }}
                              >
                                {item.label}
                              </button>
                            ))}
                          </div>
                        ) : null}
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                        <div className="relative" style={{ width: 224 }}>
                          <input
                            className="credits-search w-full bg-white outline-none"
                            placeholder="Search"
                            type="text"
                            value={query}
                            onChange={(event) => setQuery(event.target.value)}
                            style={{
                              width: 224,
                              height: 36,
                              border,
                              borderRadius: 8,
                              paddingLeft: 36,
                              paddingRight: 12,
                              fontSize: 14,
                              lineHeight: '20px',
                              color: '#11181c',
                            }}
                          />
                          <svg
                            aria-hidden="true"
                            fill="none"
                            height="16"
                            style={{
                              position: 'absolute',
                              left: 12,
                              top: '50%',
                              transform: 'translateY(-50%)',
                              width: 16,
                              height: 16,
                              color: '#9ca3af',
                              pointerEvents: 'none',
                            }}
                            viewBox="0 0 24 24"
                            width="16"
                          >
                            <path
                              d="M21 21l-4.3-4.3M10.5 18a7.5 7.5 0 1 1 0-15 7.5 7.5 0 0 1 0 15z"
                              stroke="currentColor"
                              strokeLinecap="round"
                              strokeWidth="2"
                            />
                          </svg>
                        </div>
                        <button
                          className="cursor-not-allowed"
                          type="button"
                          aria-label="Download credits overview as CSV"
                          aria-describedby="credits-export-empty"
                          title="Nothing to export — the credits table has no records"
                          disabled
                          style={{
                            padding: '0 8px',
                            width: 38,
                            height: 22,
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            background: 'transparent',
                            border: 0,
                            opacity: 0.4,
                            cursor: 'not-allowed',
                          }}
                        >
                          <svg aria-hidden="true" fill="currentColor" height="22" style={{ color: '#000' }} width="22" xmlns="http://www.w3.org/2000/svg">
                            <path d="M6.864 10.159a.651.651 0 0 1 .46-1.112H9.93v-5.21a.651.651 0 0 1 1.302 0v5.21h2.605a.65.65 0 0 1 .46 1.112l-3.255 3.255a.65.65 0 0 1-.922 0L6.864 10.16Zm10.879 2.144a.651.651 0 0 0-.651.65v4.559H4.068v-4.558a.651.651 0 1 0-1.302 0v4.558a1.302 1.302 0 0 0 1.302 1.302h13.024a1.302 1.302 0 0 0 1.302-1.302v-4.558a.651.651 0 0 0-.651-.651Z" />
                          </svg>
                        </button>
                        <span id="credits-export-empty" role="status" className="sr-only">
                          Nothing to export — the credits table has no records in this captured build.
                        </span>
                      </div>
                    </div>

                    {/* ----------------------------------- empty usage table */}
                    <div style={{ height: 'calc(100vh - 320px)', overflowY: 'auto', paddingRight: 8 }}>
                      <div
                        style={{
                          display: 'flex',
                          height: '100%',
                          width: '100%',
                          flexDirection: 'column',
                          alignItems: 'center',
                          justifyContent: 'center',
                          paddingTop: 28,
                          textAlign: 'center',
                        }}
                      >
                        <div style={{ marginBottom: 16 }}>
                          <svg
                            aria-hidden="true"
                            fill="currentColor"
                            height="48"
                            stroke="currentColor"
                            strokeWidth="0"
                            style={{ color: '#11181c' }}
                            viewBox="0 0 1024 1024"
                            width="48"
                            xmlns="http://www.w3.org/2000/svg"
                          >
                            <path d="M688 312v-48c0-4.4-3.6-8-8-8H296c-4.4 0-8 3.6-8 8v48c0 4.4 3.6 8 8 8h384c4.4 0 8-3.6 8-8zm-392 88c-4.4 0-8 3.6-8 8v48c0 4.4 3.6 8 8 8h184c4.4 0 8-3.6 8-8v-48c0-4.4-3.6-8-8-8H296zm144 452H208V148h560v344c0 4.4 3.6 8 8 8h56c4.4 0 8-3.6 8-8V108c0-17.7-14.3-32-32-32H168c-17.7 0-32 14.3-32 32v784c0 17.7 14.3 32 32 32h272c4.4 0 8-3.6 8-8v-56c0-4.4-3.6-8-8-8zm445.7 51.5l-93.3-93.3C814.7 780.7 828 743.9 828 704c0-97.2-78.8-176-176-176s-176 78.8-176 176 78.8 176 176 176c35.8 0 69-10.7 96.8-29l94.7 94.7c1.6 1.6 3.6 2.3 5.6 2.3s4.1-.8 5.6-2.3l31-31a7.9 7.9 0 0 0 0-11.2zM652 816c-61.9 0-112-50.1-112-112s50.1-112 112-112 112 50.1 112 112-50.1 112-112 112z" />
                          </svg>
                        </div>
                        <h4 style={{ fontSize: 18, lineHeight: '28px', fontWeight: 600, margin: 0, color: '#1f2937' }}>
                          No record found
                        </h4>
                        <p style={{ fontSize: 14, lineHeight: '20px', color: '#6b7280', margin: '4px 0 0' }}>
                          Please adjust your filters or date range to view credit usage.
                        </p>
                      </div>
                    </div>

                    {/* ----------------------------------------- pagination */}
                    <div
                      style={{
                        marginTop: 16,
                        display: 'flex',
                        flexWrap: 'wrap',
                        alignItems: 'center',
                        justifyContent: 'flex-end',
                        gap: 16,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, lineHeight: '16px' }}>
                        <span style={{ whiteSpace: 'nowrap' }}>Page Size</span>
                        <select
                          aria-label="Page Size"
                          className="bg-white outline-none"
                          value={pageSize}
                          onChange={(event) => setPageSize(Number(event.target.value))}
                          style={{
                            width: 53,
                            height: 32,
                            border,
                            borderRadius: 8,
                            paddingLeft: 8,
                            paddingRight: 8,
                            fontSize: 12,
                            lineHeight: '16px',
                          }}
                        >
                          {PAGE_SIZES.map((size) => (
                            <option key={size} value={size}>
                              {size}
                            </option>
                          ))}
                        </select>
                        <span style={{ whiteSpace: 'nowrap' }}>No rows</span>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                        {pagerButtons.map((button) => (
                          <button
                            key={button.name}
                            aria-label={button.name}
                            aria-disabled={button.disabled ? 'true' : undefined}
                            disabled={button.disabled}
                            type="button"
                            onMouseEnter={(event) => {
                              if (!button.disabled) event.currentTarget.style.background = '#f9fafb'
                            }}
                            onMouseLeave={(event) => {
                              event.currentTarget.style.background = 'transparent'
                            }}
                            style={{
                              width: 32,
                              height: 32,
                              borderRadius: 8,
                              border: 0,
                              background: 'transparent',
                              color: '#4b5563',
                              fontSize: 12,
                              lineHeight: '16px',
                              opacity: button.disabled ? 0.3 : 1,
                              cursor: button.disabled ? 'not-allowed' : 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            {button.glyph}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  {/* ----------------------------------- right column */}
                  <aside style={{ gridColumn: 'span 4 / span 4', display: 'flex', flexDirection: 'column' }}>
                    <div style={{ border, borderRadius: 16, padding: 16 }}>
                      {/* Sub-section of the dialog; the dialog title owns the
                          only h3, so a heading list no longer shows two
                          "Credits Overview" entries. */}
                      <h4 style={{ fontSize: 14, lineHeight: '20px', fontWeight: 600, margin: '0 0 12px', color: '#374151' }}>
                        Credits Overview
                      </h4>
                      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 12 }}>
                        <div
                          style={{
                            borderRadius: 12,
                            border: '1px solid #FED7AA',
                            background: '#FFF7ED',
                            padding: 20,
                            textAlign: 'center',
                          }}
                        >
                          <div style={{ display: 'inline-flex', borderRadius: 8, background: '#FED7AA', padding: 8 }}>
                            <svg
                              aria-hidden="true"
                              fill="none"
                              height="14"
                              viewBox="0 0 17 14"
                              width="17"
                              xmlns="http://www.w3.org/2000/svg"
                            >
                              <path
                                d="M2.82812 1C2.82812 0.446875 2.38125 0 1.82812 0C1.275 0 0.828125 0.446875 0.828125 1V11.5C0.828125 12.8813 1.94687 14 3.32812 14H15.8281C16.3813 14 16.8281 13.5531 16.8281 13C16.8281 12.4469 16.3813 12 15.8281 12H3.32812C3.05312 12 2.82812 11.775 2.82812 11.5V1ZM15.5344 3.70625C15.925 3.31563 15.925 2.68125 15.5344 2.29063C15.1438 1.9 14.5094 1.9 14.1187 2.29063L10.8281 5.58437L9.03438 3.79063C8.64375 3.4 8.00938 3.4 7.61875 3.79063L4.11875 7.29062C3.72813 7.68125 3.72813 8.31563 4.11875 8.70625C4.50938 9.09688 5.14375 9.09688 5.53438 8.70625L8.32812 5.91563L10.1219 7.70938C10.5125 8.1 11.1469 8.1 11.5375 7.70938L15.5375 3.70937L15.5344 3.70625Z"
                                fill="#F97316"
                              />
                            </svg>
                          </div>
                          <div style={{ marginTop: 8, fontSize: 24, lineHeight: '32px', fontWeight: 600, color: '#111827' }}>0</div>
                          <div style={{ fontSize: 12, lineHeight: '16px', color: '#6b7280' }}>Used Credits</div>
                        </div>
                        <div
                          style={{
                            borderRadius: 12,
                            border: '1px solid #BBF7D0',
                            background: '#F0FDF4',
                            padding: 20,
                            textAlign: 'center',
                          }}
                        >
                          <div style={{ display: 'inline-flex', borderRadius: 8, background: '#BBF7D0', padding: 8 }}>
                            <svg
                              aria-hidden="true"
                              fill="none"
                              height="16"
                              viewBox="0 0 17 16"
                              width="17"
                              xmlns="http://www.w3.org/2000/svg"
                            >
                              <path
                                d="M16.5 2.5C16.5 3.0625 16.0531 3.58125 15.3 4C14.3906 4.50313 13.0344 4.85938 11.4781 4.96562C11.3625 4.90937 11.2469 4.85625 11.125 4.80937C9.89375 4.29375 8.25625 4 6.5 4C6.24062 4 5.9875 4.00625 5.73438 4.01875L5.7 4C4.94687 3.58125 4.5 3.0625 4.5 2.5C4.5 1.11875 7.1875 0 10.5 0C13.8125 0 16.5 1.11875 16.5 2.5ZM5.52187 5.03438C5.84062 5.0125 6.16875 5 6.5 5C8.44375 5 10.1687 5.38437 11.2656 5.98125C12.0406 6.40312 12.5 6.92812 12.5 7.5C12.5 7.625 12.4781 7.74687 12.4344 7.86562C12.2906 8.27812 11.9031 8.65625 11.3406 8.975C11.3375 8.97813 11.3313 8.97812 11.3281 8.98125C11.3188 8.9875 11.3094 8.99062 11.3 8.99687C10.2063 9.60312 8.4625 9.99687 6.5 9.99687C4.6375 9.99687 2.97187 9.64375 1.86875 9.0875C1.80937 9.05937 1.75312 9.02812 1.69687 8.99687C0.946875 8.58125 0.5 8.0625 0.5 7.5C0.5 6.4125 2.16875 5.48438 4.5 5.14375C4.82812 5.09688 5.16875 5.05938 5.52187 5.03438ZM13.5 7.5C13.5 6.81563 13.1687 6.25313 12.7469 5.83125C13.6312 5.69375 14.4406 5.475 15.1281 5.19063C15.6375 4.97813 16.1125 4.71563 16.5 4.39375V5.5C16.5 6.10313 15.9844 6.65937 15.1313 7.09062C14.675 7.32187 14.1187 7.51875 13.4937 7.66875C13.4969 7.6125 13.5 7.55938 13.5 7.50313V7.5ZM12.5 10.5C12.5 11.0625 12.0531 11.5813 11.3 12C11.2438 12.0312 11.1875 12.0594 11.1281 12.0906C10.0281 12.6469 8.3625 13 6.5 13C4.5375 13 2.79375 12.6062 1.7 12C0.946875 11.5813 0.5 11.0625 0.5 10.5V9.39375C0.890625 9.71562 1.3625 9.97813 1.87188 10.1906C3.10625 10.7063 4.74375 11 6.5 11C8.25625 11 9.89375 10.7063 11.1281 10.1906C11.3719 10.0906 11.6062 9.975 11.8281 9.85C12.0188 9.74375 12.1969 9.625 12.3656 9.5C12.4125 9.46562 12.4563 9.42813 12.5 9.39375V9.5V9.67813V10.5ZM13.5 10.5V9.5V8.69063C14.0938 8.55937 14.6406 8.39375 15.1281 8.19063C15.6375 7.97813 16.1125 7.71563 16.5 7.39375V8.5C16.5 8.82812 16.3438 9.15625 16.0344 9.46562C15.525 9.975 14.6281 10.3937 13.4937 10.6656C13.4969 10.6125 13.5 10.5562 13.5 10.5ZM6.5 14C8.25625 14 9.89375 13.7063 11.1281 13.1906C11.6375 12.9781 12.1125 12.7156 12.5 12.3938V13.5C12.5 14.8813 9.8125 16 6.5 16C3.1875 16 0.5 14.8813 0.5 13.5V12.3938C0.890625 12.7156 1.3625 12.9781 1.87188 13.1906C3.10625 13.7063 4.74375 14 6.5 14Z"
                                fill="#22C55E"
                              />
                            </svg>
                          </div>
                          <div style={{ marginTop: 8, fontSize: 24, lineHeight: '32px', fontWeight: 600, color: '#111827' }}>0</div>
                          <div style={{ fontSize: 12, lineHeight: '16px', color: '#6b7280' }}>Remaining</div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() =>
                          setStatus('Credit purchases are not available in this build.')
                        }
                        onMouseEnter={(event) => {
                          event.currentTarget.style.background = '#000'
                        }}
                        onMouseLeave={(event) => {
                          event.currentTarget.style.background = '#111827'
                        }}
                        style={{
                          marginTop: 12,
                          width: '100%',
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          gap: 8,
                          borderRadius: 12,
                          background: '#111827',
                          padding: '8px 16px',
                          fontSize: 14,
                          lineHeight: '20px',
                          fontWeight: 500,
                          color: '#fff',
                          border: 0,
                          cursor: 'pointer',
                          transition: 'background-color 150ms ease',
                        }}
                      >
                        <img alt="coin" height="15" loading="lazy" src="/icons/routePlan/routePlancoin.svg" style={{ color: 'transparent' }} width="15" />
                        Get more credits
                      </button>
                    </div>

                    <div style={{ marginTop: 16, border, borderRadius: 16, padding: 16 }}>
                      <h4 style={{ fontSize: 14, lineHeight: '20px', fontWeight: 600, margin: '0 0 16px', color: '#374151' }}>
                        Usage Breakdown
                      </h4>
                      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
                        {USAGE_ROWS.map((row) => (
                          <div key={row.label} style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                            <div style={{ display: 'flex', minWidth: 96, alignItems: 'center', gap: 8 }}>
                              <span
                                aria-hidden="true"
                                style={{ height: 6, width: 6, borderRadius: 9999, background: row.color, flex: '0 0 auto' }}
                              />
                              <span style={{ fontSize: 12, lineHeight: '16px', color: '#4b5563' }}>{row.label}</span>
                            </div>
                            <div style={{ position: 'relative', height: 6, flex: 1, borderRadius: 9999, background: '#f3f4f6' }}>
                              <div
                                style={{
                                  position: 'absolute',
                                  top: 0,
                                  bottom: 0,
                                  left: 0,
                                  borderRadius: 9999,
                                  width: `${row.value}%`,
                                  background: row.color,
                                }}
                              />
                            </div>
                            <div style={{ width: 40, textAlign: 'right', fontSize: 12, lineHeight: '16px', color: '#4b5563' }}>
                              {row.value}%
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  </aside>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {status ? (
        <div
          role="status"
          aria-live="polite"
          style={{
            position: 'fixed',
            right: 24,
            bottom: 24,
            zIndex: 60,
            borderRadius: 8,
            background: '#000',
            color: '#fff',
            padding: '8px 16px',
            fontSize: 14,
          }}
        >
          {status}
        </div>
      ) : null}
    </div>
  )
}
