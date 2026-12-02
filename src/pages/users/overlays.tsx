import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react'
import { AddGlyph, SearchGlyph } from '@/components/NeoSearch'

/* ------------------------------------------------------------------ *
 * Shared popover plumbing.
 *
 * The reference uses react-aria popovers that are positioned in a portal
 * with absolute page coordinates. We reproduce the same final rectangles
 * by anchoring to the trigger's bounding box and clamping to the viewport
 * (react-aria keeps a 12px gutter, which is what produces the odd-looking
 * right-aligned kebab menu in the original).
 * ------------------------------------------------------------------ */

const VIEWPORT_GUTTER = 12

function anchorLeft(anchor: DOMRect, width: number, placement: 'start' | 'center' | 'end') {
  const maxX = window.innerWidth - VIEWPORT_GUTTER
  let left =
    placement === 'end'
      ? anchor.right - width
      : placement === 'center'
        ? anchor.left + anchor.width / 2 - width / 2
        : anchor.left
  left = Math.min(left, maxX - width)
  return Math.max(left, VIEWPORT_GUTTER)
}

export function PopoverShell({
  left,
  top,
  width,
  onClose,
  children,
  zIndex = 100000,
}: {
  left: number
  top: number
  width?: number
  onClose: () => void
  children: ReactNode
  zIndex?: number
}) {
  // A popover menu must be dismissible from the keyboard, not only by clicking
  // the backdrop. Without this, Escape left the Add User / row menus stuck open.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation()
        onClose()
      }
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [onClose])

  return (
    <>
      <div aria-hidden="true" style={{ position: 'fixed', inset: 0, zIndex: zIndex - 1 }} onClick={onClose} />
      <div style={{ position: 'fixed', left, top, width, zIndex, maxHeight: 734 }}>
        <div style={{ opacity: 1, transform: 'scale(1)', transformOrigin: '50% 0%' }}>{children}</div>
      </div>
    </>
  )
}

const ITEM_CLASS =
  'flex group gap-2 items-center justify-between relative px-2 py-1.5 w-full h-full box-border rounded-small subpixel-antialiased cursor-pointer tap-highlight-transparent outline-none'

interface MenuOption {
  key: string
  label: string
  description?: string
  onSelect: () => void
}

/**
 * Menu keyboard contract, matching the rest of the app (and react-aria, which
 * the reference uses): opening moves real focus onto the first item, the items
 * share one roving `tabIndex` (only the active one is a tab stop), ArrowUp /
 * ArrowDown wrap, Home / End jump, Enter / Space choose, and Escape closes and
 * hands focus back to the trigger. Tab closes the menu instead of trapping
 * focus: focus goes back to the trigger first, so the browser's own Tab walks
 * on to the next control from there.
 */
function Menu({
  width,
  label,
  items,
  onClose,
}: {
  width: number
  label: string
  items: MenuOption[]
  onClose: () => void
}) {
  const itemRefs = useRef<Array<HTMLLIElement | null>>([])
  // The trigger still owns focus while this menu renders — the only moment we
  // can learn which control opened it. Item activation unmounts the focused
  // item, so this cannot be recovered later.
  const triggerRef = useRef<HTMLElement | null>(null)
  const [activeIndex, setActiveIndex] = useState(0)
  // Kept separate from `activeIndex` so hovering keeps the old pointer
  // highlight and never changes which item the keyboard would activate.
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null)

  if (triggerRef.current === null && typeof document !== 'undefined') {
    const focused = document.activeElement
    if (focused instanceof HTMLElement) triggerRef.current = focused
  }

  const focusItem = (index: number) => {
    if (items.length === 0) return
    const next = ((index % items.length) + items.length) % items.length
    setActiveIndex(next)
    itemRefs.current[next]?.focus()
  }

  const returnFocus = () => {
    const trigger = triggerRef.current
    if (trigger?.isConnected) trigger.focus()
  }

  // Autofocus the first item, like react-aria's menu.
  useEffect(() => {
    itemRefs.current[0]?.focus()
  }, [])

  // A close that did not hand focus back explicitly (a click on the backdrop,
  // or the focused item being removed) must not leave focus stranded on a
  // detached item or on <body>. Restoring to the trigger also matches the
  // dialog and popover contract used elsewhere on this page. A dialog opened
  // by an item runs its own focus pass after this cleanup, so it still wins.
  useEffect(
    () => () => {
      const trigger = triggerRef.current
      if (!trigger?.isConnected) return
      trigger.focus()
    },
    [],
  )

  const onKeyDown = (event: ReactKeyboardEvent<HTMLUListElement>) => {
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault()
        focusItem(activeIndex + 1)
        return
      case 'ArrowUp':
        event.preventDefault()
        focusItem(activeIndex - 1)
        return
      case 'Home':
        event.preventDefault()
        focusItem(0)
        return
      case 'End':
        event.preventDefault()
        focusItem(items.length - 1)
        return
      case 'Enter':
      case ' ': {
        event.preventDefault()
        const item = items[activeIndex]
        if (!item) return
        // Focus the trigger before the action runs: choosing "View" navigates
        // and unmounts this subtree, and the row dialog that "Reset RFID" /
        // "Boarding History" open restores focus to that same trigger.
        returnFocus()
        item.onSelect()
        return
      }
      case 'Escape':
        event.preventDefault()
        event.stopPropagation()
        returnFocus()
        onClose()
        return
      case 'Tab':
        returnFocus()
        onClose()
        return
      default:
        return
    }
  }

  return (
    <div
      data-slot="content"
      className="z-10 inline-flex flex-col items-center justify-center subpixel-antialiased outline-none box-border text-small bg-content1 rounded-large shadow-medium p-1 min-w-[200px]"
      style={{ width }}
    >
      <div data-slot="base" className="w-full relative flex flex-col gap-1 p-1 overflow-clip" aria-label={label}>
        <ul data-slot="list" className="w-full flex flex-col gap-0.5 outline-none" role="menu" aria-label={label} onKeyDown={onKeyDown}>
          {items.map((item, index) => {
            const active = index === activeIndex
            const highlighted = active || index === hoveredIndex
            return (
              <li
                key={item.key}
                ref={(element) => {
                  itemRefs.current[index] = element
                }}
                role="menuitem"
                tabIndex={active ? 0 : -1}
                className={`${ITEM_CLASS}${highlighted ? ' bg-warning' : ''}`}
                onMouseEnter={() => setHoveredIndex(index)}
                onMouseLeave={() => setHoveredIndex(null)}
                onFocus={() => setActiveIndex(index)}
                onClick={item.onSelect}
              >
                <div className="w-full flex flex-col items-start justify-center">
                  <span className="flex-1 text-small font-normal truncate">{item.label}</span>
                  {item.description ? (
                    <span className="w-full text-tiny text-foreground-500 group-hover:text-current truncate">{item.description}</span>
                  ) : null}
                </div>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ *
 * Toolbar (page-owned copy of NeoSearchTools so the plus can be wired).
 * ------------------------------------------------------------------ */

function DownloadSolid() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" fill="currentColor" style={{ color: '#000' }}>
      <path d="M6.864 10.159a.651.651 0 0 1 .46-1.112H9.93v-5.21a.651.651 0 0 1 1.302 0v5.21h2.605a.65.65 0 0 1 .46 1.112l-3.255 3.255a.65.65 0 0 1-.922 0L6.864 10.16Zm10.879 2.144a.651.651 0 0 0-.651.65v4.559H4.068v-4.558a.651.651 0 1 0-1.302 0v4.558a1.302 1.302 0 0 0 1.302 1.302h13.024a1.302 1.302 0 0 0 1.302-1.302v-4.558a.651.651 0 0 0-.651-.651Z" />
    </svg>
  )
}

function GridSolid() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 15 14" fill="currentColor">
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M2.25 0C1.14543 0 0.25 0.89543 0.25 2V12C0.25 13.1046 1.14543 14 2.25 14H12.25C13.3546 14 14.25 13.1046 14.25 12V2C14.25 0.895431 13.3546 0 12.25 0H2.25ZM4.25 5.5V8.5H1.75V5.5H4.25ZM1.75 9.5V12C1.75 12.2761 1.97386 12.5 2.25 12.5H4.25V9.5H1.75ZM5.25 9.5V12.5H8.25V9.5H5.25ZM9.25 9.5V12.5H12.25C12.5261 12.5 12.75 12.2761 12.75 12V9.5H9.25ZM9.25 8.5V5.5H12.75V8.5H9.25ZM8.25 5.5H5.25V8.5H8.25V5.5ZM3.5 3.5C3.91421 3.5 4.25 3.16421 4.25 2.75C4.25 2.33579 3.91421 2 3.5 2H2.5C2.08579 2 1.75 2.33579 1.75 2.75C1.75 3.16421 2.08579 3.5 2.5 3.5H3.5ZM7.5 3.5C7.91421 3.5 8.25 3.16421 8.25 2.75C8.25 2.33579 7.91421 2 7.5 2H6C5.58579 2 5.25 2.33579 5.25 2.75C5.25 3.16421 5.58579 3.5 6 3.5H7.5ZM12.75 2.75C12.75 3.16421 12.4142 3.5 12 3.5H10C9.58579 3.5 9.25 3.16421 9.25 2.75C9.25 2.33579 9.58579 2 10 2H12C12.4142 2 12.75 2.33579 12.75 2.75Z"
        fill="#464F60"
      />
    </svg>
  )
}

export function UsersToolbar({
  value,
  onChange,
  onAdd,
  onDownload,
  onColumns,
  downloadBlockedReason,
  addOpen,
  columnsOpen,
  addRef,
  columnsRef,
}: {
  value: string
  onChange: (value: string) => void
  onAdd: (anchor: DOMRect) => void
  onDownload: () => void
  onColumns: () => void
  downloadBlockedReason?: string
  addOpen: boolean
  columnsOpen: boolean
  addRef: { current: HTMLDivElement | null }
  columnsRef: { current: HTMLDivElement | null }
}) {
  const [searchFocus, setSearchFocus] = useState(false)
  return (
    <div className="flex items-center justify-between">
      <div className="relative px-5" style={{ width: 297 }}>
        <div
          className={`flex h-8 min-h-8 w-full items-center rounded-large border-2 px-2 shadow-none ${
            searchFocus ? 'border-gray-600' : 'border-default-200'
          }`}
          style={{ cursor: 'text' }}
        >
          <SearchGlyph style={{ width: 14.859375, height: 16, flex: 'none', color: 'rgb(17, 24, 28)' }} />
          <input
            aria-label="Search..."
            placeholder="Search..."
            type="text"
            value={value}
            onChange={(event) => onChange(event.target.value)}
            onFocus={() => setSearchFocus(true)}
            onBlur={() => setSearchFocus(false)}
            style={{ paddingLeft: 6 }}
            className="w-full bg-transparent text-small text-black placeholder:text-foreground-500 outline-none"
          />
        </div>
      </div>
      <div
        ref={addRef}
        className="z-10 subpixel-antialiased cursor-pointer px-2"
        style={{ width: 40 }}
        role="button"
        tabIndex={0}
        aria-haspopup="true"
        aria-expanded={addOpen}
        aria-label="Add user"
        onClick={(event) => onAdd(event.currentTarget.getBoundingClientRect())}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            onAdd(event.currentTarget.getBoundingClientRect())
          }
        }}
      >
        <AddGlyph />
      </div>
      <div
        className="cursor-pointer px-2"
        style={{ width: 38, cursor: downloadBlockedReason ? 'not-allowed' : 'pointer', opacity: downloadBlockedReason ? 0.4 : 1 }}
        role="button"
        tabIndex={0}
        aria-disabled={downloadBlockedReason ? 'true' : undefined}
        aria-label={downloadBlockedReason ? `Download users — ${downloadBlockedReason}` : 'Download users'}
        aria-describedby={downloadBlockedReason ? 'users-export-blocked' : undefined}
        title={downloadBlockedReason || 'Download users'}
        onClick={onDownload}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            onDownload()
          }
        }}
      >
        <DownloadSolid />
      </div>
      {downloadBlockedReason ? (
        <span id="users-export-blocked" role="status" className="sr-only">
          {downloadBlockedReason}
        </span>
      ) : null}
      <div
        ref={columnsRef}
        className="cursor-pointer px-2"
        style={{ width: 38 }}
        role="button"
        tabIndex={0}
        aria-label="View Columns"
        aria-expanded={columnsOpen}
        aria-controls={columnsOpen ? 'users-columns-panel' : undefined}
        onClick={onColumns}
        onKeyDown={(event) => {
          if (event.key === 'Enter' || event.key === ' ') {
            event.preventDefault()
            onColumns()
          }
        }}
      >
        <GridSolid />
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ *
 * Add dropdown: "Parent User" / "Staff User".
 * ------------------------------------------------------------------ */

export function AddUserMenu({ anchor, onPick, onClose }: { anchor: DOMRect; onPick: (key: 'parent' | 'staff') => void; onClose: () => void }) {
  const width = 233.5625
  // react-aria's bottom-end placement lands 0.61px inside the trigger's right edge.
  return (
    <PopoverShell left={anchorLeft(anchor, width, 'end') - 0.61} top={anchor.bottom + 6} onClose={onClose}>
      <Menu
        width={width}
        label="Add options"
        onClose={onClose}
        items={[
          {
            key: 'parent',
            label: 'Parent User',
            description: 'Create a parent with student details',
            onSelect: () => onPick('parent'),
          },
          {
            key: 'staff',
            label: 'Staff User',
            description: 'Create a staff member',
            onSelect: () => onPick('staff'),
          },
        ]}
      />
    </PopoverShell>
  )
}

/* ------------------------------------------------------------------ *
 * Row kebab menu.
 * ------------------------------------------------------------------ */

export interface RowAction {
  key: 'edit' | 'view' | 'reset_rfid' | 'bpHistory'
  label: string
}

export const ROW_ACTIONS: RowAction[] = [
  { key: 'edit', label: 'Edit' },
  { key: 'view', label: 'View' },
  { key: 'reset_rfid', label: 'Reset RFID' },
  { key: 'bpHistory', label: 'Boarding History' },
]

export function RowActionMenu({
  anchor,
  onSelect,
  onClose,
}: {
  anchor: DOMRect
  onSelect: (key: RowAction['key']) => void
  onClose: () => void
}) {
  const width = 200
  return (
    <PopoverShell left={anchorLeft(anchor, width, 'center')} top={anchor.bottom + 6.5} onClose={onClose}>
      <Menu
        width={width}
        label="User actions"
        onClose={onClose}
        items={ROW_ACTIONS.map((action) => ({
          key: action.key,
          label: action.label,
          onSelect: () => onSelect(action.key),
        }))}
      />
    </PopoverShell>
  )
}

/* ------------------------------------------------------------------ *
 * User Type filter popover.
 * ------------------------------------------------------------------ */

export const USER_TYPE_OPTIONS = [
  { key: 'Parent', label: 'Parent' },
  { key: 'Staff', label: 'Staff' },
] as const

export function UserFilterPopover({
  selected,
  onToggle,
  onSubmit,
  onClose,
}: {
  selected: string[]
  onToggle: (key: string) => void
  onSubmit: () => void
  onClose: () => void
}) {
  // Absolute (not fixed) so Chromium keeps subpixel text antialiasing, exactly
  // like the reference's in-flow popover. `top: 100%` lands on the trigger
  // wrapper's bottom edge, which is where the reference panel starts.
  return (
    <div className="absolute left-0 z-50 w-auto" style={{ position: 'absolute', left: 0, top: '100%' }}>
      {/* The shadow lives on its own layer: keeping box-shadow off the panel
          preserves Chromium's subpixel text antialiasing, as in the reference. */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-md shadow-lg" />
      <div className="rounded-md border bg-white p-5" style={{ position: 'relative' }}>
        <button
          type="button"
          aria-label="Close"
          className="z-0 group inline-flex items-center justify-center box-border appearance-none select-none whitespace-nowrap font-normal subpixel-antialiased overflow-hidden tap-highlight-transparent outline-none text-tiny rounded-small min-w-8 w-8 h-8 absolute"
          style={{ backgroundColor: 'transparent', color: 'rgb(0,0,0)', right: 7, top: 7 }}
          onClick={onClose}
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            width="24"
            height="24"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
        </button>
        <form
          onSubmit={(event) => {
            event.preventDefault()
            onSubmit()
          }}
        >
          <div className="flex w-[350px] flex-col gap-5 p-2">
            <div>
              <h3 className="mb-2 text-sm font-semibold">User Type</h3>
              <div className="flex flex-wrap gap-2">
                {USER_TYPE_OPTIONS.map((option) => {
                  const isOn = selected.includes(option.key)
                  return (
                    <div
                      key={option.key}
                      role="checkbox"
                      aria-checked={isOn}
                      tabIndex={0}
                      className="relative max-w-fit min-w-min inline-flex items-center justify-between box-border whitespace-nowrap px-1 h-7 text-small rounded-full cursor-pointer"
                      style={
                        isOn
                          ? { backgroundColor: 'rgb(0, 111, 238)', color: 'rgb(255, 255, 255)' }
                          : { backgroundColor: 'rgb(212, 212, 216)', color: 'rgb(0, 0, 0)' }
                      }
                      onClick={() => onToggle(option.key)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter' || event.key === ' ') {
                          event.preventDefault()
                          onToggle(option.key)
                        }
                      }}
                    >
                      <span className="flex-1 text-inherit font-normal px-2">{option.label}</span>
                    </div>
                  )
                })}
              </div>
            </div>
            <div className="w-100 flex justify-end">
              <button
                type="submit"
                className="z-0 group relative inline-flex items-center justify-center box-border appearance-none select-none whitespace-nowrap font-normal subpixel-antialiased overflow-hidden tap-highlight-transparent outline-none"
                style={{
                  backgroundColor: 'rgb(255, 199, 39)',
                  color: 'rgb(0, 0, 0)',
                  fontSize: 18,
                  lineHeight: '28px',
                  height: 48,
                  borderRadius: 12,
                  padding: '0 24px',
                  gap: 5,
                }}
              >
                <img src="/icons/filter.svg" alt="" className="h-5 w-5" />
                Filter
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ *
 * View Columns side panel.
 * ------------------------------------------------------------------ */

export function ViewColumnsPanel({
  items,
  visible,
  onToggle,
  onClose,
  openerRef,
}: {
  items: Array<{ id: string; label: string }>
  visible: Record<string, boolean>
  onToggle: (id: string) => void
  onClose: () => void
  openerRef: { current: HTMLDivElement | null }
}) {
  const panelRef = useRef<HTMLDivElement | null>(null)

  /* A disclosure panel that paints over the grid must take focus when it
     opens, otherwise Tab continues through the table behind it. */
  useEffect(() => {
    panelRef.current?.querySelector<HTMLInputElement>('input[type="checkbox"]')?.focus()
  }, [])

  return (
    <div
      ref={panelRef}
      id="users-columns-panel"
      role="group"
      aria-label="View Columns"
      aria-describedby="users-columns-note"
      className="flex h-[80vh]"
      style={{ width: 196.2, flex: 'none' }}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return
        event.stopPropagation()
        onClose()
        openerRef.current?.focus()
      }}
    >
      <div className="w-full rounded-r-md bg-blue-100 p-4 shadow-md">
        <div>
          <div className="mb-2 font-semibold">View Columns</div>
          <div className="max-h-[60vh] overflow-y-auto px-2">
            {items.map((item) => (
              <div key={item.id} className="max-h-40 space-y-1 overflow-y-auto px-1">
                <li className="flex list-none gap-2 rounded border border-gray-200 px-1 py-1">
                  <input
                    type="checkbox"
                    className="text-blue-500"
                    checked={visible[item.id] !== false}
                    onChange={() => onToggle(item.id)}
                    aria-label={item.label}
                  />
                  <span className="text-xs text-gray-700">{item.label}</span>
                </li>
              </div>
            ))}
          </div>
        </div>
        {/* The captured panel hid a real browser write: this page stores the
            column choice in localStorage, so the panel has to say where the
            choice lives instead of implying a server-side preference. */}
        <p
          id="users-columns-note"
          style={{ marginTop: 8, fontSize: 10, lineHeight: '14px', color: 'rgb(75, 85, 99)' }}
        >
          Column choices are saved in this browser and stay after a reload. They are not sent to a server.
        </p>
      </div>
    </div>
  )
}
