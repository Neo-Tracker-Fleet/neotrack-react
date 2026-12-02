import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
} from 'react'
import { Link } from 'react-router-dom'
import { useDialogA11y } from '@/pages/users/useDialogA11y'

interface Row {
  name: string
  sub: string
}

type ListKey = 'vendors' | 'stations' | 'expenses' | 'services'

interface EditorState {
  list: ListKey
  index: number | null
  /* The title is derived from the action that opened the dialog, so "Rename"
     never lands on a surface that calls itself "Edit". */
  action: 'Add' | 'Edit' | 'Rename'
  /* The control that opened the editor. Captured at open time because the
     row menu item that launches an edit is gone from the document by the time
     the dialog closes — restoring to it would strand focus on <body>. */
  opener: HTMLElement | null
}

interface ToastState {
  message: string
  /* Present for a deletion, so the removed row can be put back where it was. */
  undo?: { list: ListKey; row: Row; index: number }
}

/**
 * The key a list is de-duplicated on: outer whitespace ignored, interior runs
 * of whitespace collapsed to one space, and case-insensitive — so "A  B",
 * " a b " and "A B" all name the same record.
 */
function normalizeName(value: string) {
  return value.trim().replace(/\s+/g, ' ').toLowerCase()
}

const INITIAL = {
  vendors: [{ name: 'Vendor A', sub: 'Station A' }] as Row[],
  stations: [] as Row[],
  expenses: [{ name: 'Tyres', sub: '' }] as Row[],
  services: [{ name: 'FC work', sub: '' }, { name: 'Tyres ', sub: '' }] as Row[],
}

const LIST_TITLES: Record<ListKey, string> = {
  vendors: 'Vendor List',
  stations: 'Fuel Stations',
  expenses: 'Expense Types',
  services: 'Service Types',
}

/* The noun the duplicate-name error quotes, so the message names the thing the
   dialog is editing instead of talking about a generic "record". */
const LIST_NOUNS: Record<ListKey, string> = {
  vendors: 'vendor',
  stations: 'station',
  expenses: 'expense',
  services: 'service',
}

/**
 * Expense Settings page (/fleet) — mirrors the original: p-5 wrapper,
 * text-2xl title, breadcrumb, then a 2-column grid of rounded-2xl cards.
 */
export default function ExpenseSettingsPage() {
  const [lists, setLists] = useState(INITIAL)
  const [editor, setEditor] = useState<EditorState | null>(null)
  const [draft, setDraft] = useState<Row>({ name: '', sub: '' })
  const [error, setError] = useState('')
  const [toast, setToast] = useState<ToastState | null>(null)
  /* Save is re-entrant in the raw event stream: a dblclick, or two clicks a few
     frames apart, used to append the row twice because the second handler ran
     before React re-rendered and both duplicate checks read the same pre-update
     `lists`. The ref is written synchronously, so it closes that window even
     inside one task; `saving` only exists to disable the control from the next
     render on. Both are cleared once the dialog is actually gone — not from the
     click handler, where clearing early would reopen the window. */
  const savingRef = useRef(false)
  const [saving, setSaving] = useState(false)
  /* The control the editor was opened from, kept across the close so focus can
     be handed back to it once the dialog is gone. */
  const openerRef = useRef<HTMLElement | null>(null)
  const editorWasOpenRef = useRef(false)
  /* Set by Undo so the restored row's ⋮ trigger can receive focus once the
     row is back in the DOM. */
  const restoreFocusRef = useRef<{ list: ListKey; name: string } | null>(null)

  useEffect(() => {
    if (!toast) return
    /* An undo offer has to stay reachable; a plain confirmation can go sooner. */
    const timer = setTimeout(() => setToast(null), toast.undo ? 8000 : 2400)
    return () => clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    /* Runs for both exits: a commit that closed the dialog and a cancel /
       Escape / backdrop dismissal. `editor` is the same state that unmounts
       the dialog, so the guard can never outlive it. */
    if (editor) return
    savingRef.current = false
    setSaving(false)
  }, [editor])

  /* The dialog's own hook hands focus back in the commit that unmounts it, but
     ModalBackgroundInert marks everything behind a modal `inert`, and an inert
     control cannot take focus — that first attempt lands on <body>. This effect
     runs after the observer has lifted the attribute; the frame-later retry
     covers the ordering where it has not yet. Cancel therefore closes the
     dialog only and returns focus to the button that opened it. */
  useEffect(() => {
    if (editor) {
      editorWasOpenRef.current = true
      return
    }
    if (!editorWasOpenRef.current) return
    editorWasOpenRef.current = false
    const opener = openerRef.current
    if (!opener) return
    const focusOpener = () => {
      if (opener.isConnected) opener.focus()
    }
    focusOpener()
    const frame = requestAnimationFrame(() => {
      if (document.activeElement !== opener) focusOpener()
    })
    return () => cancelAnimationFrame(frame)
  }, [editor])

  /* Undo swaps the toast for a plain confirmation, which unmounts the button
     that had focus and dropped focus to <body>. Once the restored row has
     rendered, focus its ⋮ trigger, or the card's Add button when the row is
     not on the visible page. */
  useEffect(() => {
    const pending = restoreFocusRef.current
    if (!pending) return
    restoreFocusRef.current = null
    const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('button[aria-label]'))
    const rowLabel = `Actions for ${pending.name} in ${LIST_TITLES[pending.list]}`
    const target =
      buttons.find((button) => button.getAttribute('aria-label') === rowLabel) ??
      buttons.find((button) => button.getAttribute('aria-label') === `Add to ${LIST_TITLES[pending.list]}`)
    target?.focus()
  }, [lists])

  const openAdd = (list: ListKey, opener: HTMLElement | null) => {
    openerRef.current = opener
    setDraft({ name: '', sub: '' })
    setError('')
    setEditor({ list, index: null, action: 'Add', opener })
  }

  const openEdit = (
    list: ListKey,
    row: Row,
    opener: HTMLElement | null,
    action: 'Edit' | 'Rename',
  ) => {
    const index = lists[list].indexOf(row)
    if (index < 0) return
    openerRef.current = opener
    setDraft({ ...row })
    setError('')
    setEditor({ list, index, action, opener })
  }

  const commit = () => {
    /* Checked before anything else: a second activation in the same tick still
       sees the pre-update `lists` below, so it must never reach the append. */
    if (savingRef.current || !editor || !draft.name.trim()) return
    /* Same guard as the /routeplan plan-name check, plus whitespace: names are
       compared trimmed, with interior runs collapsed, and case-insensitively,
       so "A  B" collides with "A B" the way a reader expects. An edit only
       clashes with the *other* rows — renaming a vendor to its own name must
       still save. */
    const name = draft.name.trim()
    const key = normalizeName(name)
    const clash = lists[editor.list].some(
      (row, index) => index !== (editor.index ?? -1) && normalizeName(row.name) === key,
    )
    if (clash) {
      const noun = LIST_NOUNS[editor.list]
      const article = ['a', 'e', 'i', 'o', 'u'].includes(noun.charAt(0)) ? 'An' : 'A'
      setError(`${article} ${noun} with this name already exists.`)
      return
    }
    savingRef.current = true
    setSaving(true)
    setLists((prev) => {
      const rows = [...prev[editor.list]]
      if (editor.index === null) rows.push({ name, sub: draft.sub.trim() })
      else rows[editor.index] = { name, sub: draft.sub.trim() }
      return { ...prev, [editor.list]: rows }
    })
    setError('')
    setToast({
      message: `${name} ${editor.index === null ? 'added' : 'updated'} for this visit — no write endpoint, so it returns on reload`,
    })
    setEditor(null)
  }

  /* The undo offer holds the row and its position in the *list* (not the
     filtered page), so restoring it puts it back where it was removed from. */
  const removeRow = (list: ListKey, row: Row, index: number) => {
    setLists((prev) => ({
      ...prev,
      [list]: prev[list].filter((item) => item !== row),
    }))
    setToast({
      message: `${prevName(row)} removed for this visit — no write endpoint, so it returns on reload`,
      undo: { list, row, index },
    })
  }

  /* Undo swaps the toast for a plain confirmation, which unmounts the button
     that had focus and dropped focus to <body>. The effect above moves focus
     to the restored row's trigger once it is back. */
  const undoRemove = () => {
    const undo = toast?.undo
    if (!undo) return
    restoreFocusRef.current = { list: undo.list, name: undo.row.name }
    setLists((prev) => {
      /* Names key the list, so a row that already came back is not inserted
         twice. */
      const key = normalizeName(undo.row.name)
      if (prev[undo.list].some((item) => normalizeName(item.name) === key)) return prev
      const rows = [...prev[undo.list]]
      rows.splice(Math.min(undo.index, rows.length), 0, undo.row)
      return { ...prev, [undo.list]: rows }
    })
    setToast({ message: `${prevName(undo.row)} restored.` })
  }

  const cards: Array<{ key: ListKey; icon: string; empty?: boolean }> = [
    { key: 'vendors', icon: '/images/vendor_yellow.svg' },
    { key: 'stations', icon: '/images/fuel_yellow.svg', empty: true },
    { key: 'expenses', icon: '/images/expense_yellow.svg' },
    { key: 'services', icon: '/images/service_yellow.svg' },
  ]

  return (
    <div className="flex min-h-[calc(100vh-63px)] w-full flex-col p-5">
      <div className="mb-2 flex-row">
        <h2 className="text-2xl">Expense Settings</h2>
        <p className="text-sm text-gray-500">
          Changes are kept on this page only — they are not saved to a server and are lost on reload or navigation.
        </p>
        <p className="text-sm text-gray-500">
          The rows this page starts with are sample data bundled with this build — nothing was fetched
          from a server, and no add, rename or delete is sent anywhere. Rows you add are only held in
          this page&apos;s memory.
        </p>
      </div>
      <div className="mb-4 flex-row">
        <nav aria-label="Breadcrumbs">
          <ol className="flex flex-wrap list-none rounded-small">
            <li className="flex items-center">
              <Link to="/operations" className="flex gap-1 items-center cursor-pointer whitespace-nowrap text-foreground/50 text-small no-underline">
                More
              </Link>
              <span aria-hidden="true" className="px-1 text-foreground/50">
                <ChevronGlyph />
              </span>
            </li>
            <li className="flex items-center">
              <Link to="/operations?tabid=settings" className="flex gap-1 items-center cursor-pointer whitespace-nowrap text-foreground/50 text-small no-underline">
                Settings
              </Link>
              <span aria-hidden="true" className="px-1 text-foreground/50">
                <ChevronGlyph />
              </span>
            </li>
            <li className="flex items-center">
              <span className="flex gap-1 items-center whitespace-nowrap text-small no-underline text-foreground" aria-current="page">
                Expense Settings
              </span>
            </li>
          </ol>
        </nav>
      </div>
      <div className="grid gap-1 sm:grid-cols-1 md:grid-cols-1 lg:grid-cols-2">
        {cards.map((card) => (
          <ListCard
            key={card.key}
            title={LIST_TITLES[card.key]}
            icon={card.icon}
            rows={lists[card.key]}
            empty={card.empty}
            onAdd={(opener) => openAdd(card.key, opener)}
            onEdit={(row, opener, action) => openEdit(card.key, row, opener, action)}
            onDelete={(row, index) => {
              /* Filter/paging positions are not list indices: the ListCard
                 resolves the row against the unfiltered list and hands back
                 that index so undo can put it back in place. */
              removeRow(card.key, row, index)
            }}
          />
        ))}
      </div>

      {editor ? (
        <EditorDialog
          editor={editor}
          draft={draft}
          error={error}
          saving={saving}
          onDraft={setDraft}
          onClearError={() => setError('')}
          onClose={() => {
            setError('')
            setEditor(null)
          }}
          onCommit={commit}
        />
      ) : null}

      {toast ? (
        <div
          className="fixed z-50 flex items-center gap-3 rounded-lg bg-black px-4 py-2 text-sm text-white shadow-lg"
          /* A long record name used to make this 885px wide at a 390px
             viewport, pushing the message off-screen. Cap it and let the
             text wrap. */
          style={{ right: 24, bottom: 24, maxWidth: 'calc(100vw - 48px)' }}
          onClick={() => setToast(null)}
        >
          <span role="status" aria-live="polite" className="min-w-0" style={{ overflowWrap: 'anywhere' }}>
            {toast.message}
          </span>
          {toast.undo ? (
            <button
              type="button"
              onClick={(event) => {
                event.stopPropagation()
                undoRemove()
              }}
              className="rounded px-2 py-1 font-medium underline transition-opacity hover:opacity-80"
              style={{ flexShrink: 0 }}
            >
              Undo
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  )
}

/**
 * Mounted only while the editor is open: `useDialogA11y` binds its trap, its
 * Escape path and its focus restore to a single mount, so it cannot live on
 * the page component (which stays mounted with the dialog shut).
 */
function EditorDialog({
  editor,
  draft,
  error,
  saving,
  onDraft,
  onClearError,
  onClose,
  onCommit,
}: {
  editor: EditorState
  draft: Row
  error: string
  saving: boolean
  onDraft: (updater: (prev: Row) => Row) => void
  onClearError: () => void
  onClose: () => void
  onCommit: () => void
}) {
  const surfaceRef = useDialogA11y<HTMLDivElement>(onClose, editor.opener)
  const nameRef = useRef<HTMLInputElement | null>(null)

  /* The hook's first pass lands on the header ✕ (the first control in DOM
     order). The form should still open on Name, as `autoFocus` did. */
  useEffect(() => {
    nameRef.current?.focus()
  }, [])

  /* A duplicate-name rejection must return the user to the field it is about,
     not leave focus on Save. */
  useEffect(() => {
    if (error) nameRef.current?.focus()
  }, [error])

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(17, 24, 28, 0.45)' }}
      onClick={onClose}
      role="presentation"
    >
      <div
        ref={surfaceRef}
        role="dialog"
        aria-modal="true"
        aria-label={`${editor.action} ${LIST_TITLES[editor.list]}`}
        className="flex w-full flex-col rounded-lg border bg-white shadow-lg"
        style={{ maxWidth: 460, maxHeight: '85vh' }}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b px-4 py-3">
          <h3 className="text-base font-semibold">
            {editor.action} {LIST_TITLES[editor.list]}
          </h3>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="rounded px-2 py-1 text-sm transition-opacity hover:opacity-80"
          >
            ✕
          </button>
        </div>
        <form
          className="flex flex-col gap-2 p-4 text-sm"
          onSubmit={(event) => {
            /* Enter in Name now saves, like the primary button. No navigation:
               this is a client-only dialog. */
            event.preventDefault()
            onCommit()
          }}
        >
          <label className="flex flex-col gap-1 text-xs text-gray-600">
            Name
            <input
              autoFocus
              ref={nameRef}
              aria-label="Name"
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? 'expense-list-name-error' : !draft.name.trim() ? 'expense-list-name-hint' : undefined}
              maxLength={80}
              value={draft.name}
              onChange={(event) => {
                onDraft((prev) => ({ ...prev, name: event.target.value }))
                onClearError()
              }}
              className="rounded border px-2 py-1 text-sm text-black"
            />
          </label>
          <label className="flex flex-col gap-1 text-xs text-gray-600">
            {editor.list === 'vendors' ? 'Location' : 'Description'}
            <input
              aria-label={editor.list === 'vendors' ? 'Location' : 'Description'}
              value={draft.sub}
              onChange={(event) => onDraft((prev) => ({ ...prev, sub: event.target.value }))}
              onKeyDown={(event) => {
                /* Enter belongs to Name: implicit form submission from the
                   free-text field would save while the user is still typing. */
                if (event.key === 'Enter') event.preventDefault()
              }}
              className="rounded border px-2 py-1 text-sm text-black"
            />
          </label>
          {error ? (
            <p
              id="expense-list-name-error"
              role="alert"
              className="rounded border border-red-200 bg-red-50 px-2 py-1 text-xs text-red-700"
            >
              {error}
            </p>
          ) : null}
          {!draft.name.trim() ? (
            <p id="expense-list-name-hint" className="text-xs text-gray-500">
              Enter a name to enable Save.
            </p>
          ) : null}
          <div className="mt-2 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-md border px-3 py-1 text-sm transition-colors hover:opacity-80"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!draft.name.trim() || saving}
              aria-describedby={!draft.name.trim() ? 'expense-list-name-hint' : undefined}
              className="rounded-md bg-black px-3 py-1 text-sm text-white transition-opacity hover:opacity-80 disabled:opacity-50"
            >
              Save
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

function prevName(row?: Row) {
  return row?.name.trim() || 'Record'
}

function ListCard({
  title,
  icon,
  rows,
  empty = false,
  onAdd,
  onEdit,
  onDelete,
}: {
  title: string
  icon: string
  rows: Row[]
  empty?: boolean
  onAdd: (opener: HTMLElement | null) => void
  onEdit: (row: Row, opener: HTMLElement | null, action: 'Edit' | 'Rename') => void
  onDelete: (row: Row, index: number) => void
}) {
  const [query, setQuery] = useState('')
  const [menu, setMenu] = useState<number | null>(null)
  /* Delete is destructive and the list is client-only, so the menu swaps to a
     two-item confirm state instead of removing the row on the first click. */
  const [confirming, setConfirming] = useState(false)
  const [activeIndex, setActiveIndex] = useState(0)
  const [page, setPage] = useState(1)
  /* The row's ⋮ buttons stay mounted while the menu and the editor come and
     go, so they are the only reliable focus target to come back to. */
  const rowButtonRefs = useRef(new Map<number, HTMLButtonElement>())
  const menuItemRefs = useRef<Array<HTMLButtonElement | null>>([])
  const addButtonRef = useRef<HTMLButtonElement | null>(null)
  /* Set by a delete and read once the shorter row list has rendered: the
     trigger that had focus is gone, so focus moves to the row that took its
     place (or the last row, or Add) instead of falling to <body>. */
  const focusAfterDeleteRef = useRef<number | null>(null)
  const size = 6
  const menuItems = confirming ? 2 : 3

  const closeMenu = (absolute: number) => {
    const rowButton = rowButtonRefs.current.get(absolute)
    setMenu(null)
    setConfirming(false)
    setActiveIndex(0)
    if (rowButton?.isConnected) rowButton.focus()
  }

  /* The row menu is a popover, so Escape has to dismiss it too — the full-screen
     scrim only covers the click-outside case. */
  useEffect(() => {
    if (menu === null) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      const rowButton = rowButtonRefs.current.get(menu)
      setMenu(null)
      setConfirming(false)
      setActiveIndex(0)
      if (rowButton?.isConnected) rowButton.focus()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [menu])

  /* Like the menus on /users and /routeplan: opening moves real focus onto the
     first item, so the arrow/Escape keys reach the menu instead of the page.
     Re-runs when the confirm state replaces the items. */
  useEffect(() => {
    if (menu === null) return
    menuItemRefs.current[activeIndex]?.focus()
  }, [menu, confirming, activeIndex])

  const moveMenuItem = (index: number) => {
    const next = ((index % menuItems) + menuItems) % menuItems
    setActiveIndex(next)
    menuItemRefs.current[next]?.focus()
  }

  /* One roving tab stop, arrows/Home/End move it, and Tab leaves the menu the
     way it does on /routeplan: close, hand focus to the ⋮ trigger, and let the
     browser continue the Tab from there. */
  const onMenuKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>, absolute: number) => {
    switch (event.key) {
      case 'ArrowDown':
        event.preventDefault()
        moveMenuItem(activeIndex + 1)
        return
      case 'ArrowUp':
        event.preventDefault()
        moveMenuItem(activeIndex - 1)
        return
      case 'Home':
        event.preventDefault()
        moveMenuItem(0)
        return
      case 'End':
        event.preventDefault()
        moveMenuItem(menuItems - 1)
        return
      case 'Tab':
        /* Focus the ⋮ trigger and keep it there for this key press. Letting
           the browser continue the Tab from a menu item landed on <body>,
           because the item (and the menu) unmounted mid-sequence. */
        event.preventDefault()
        closeMenu(absolute)
        return
      default:
        return
    }
  }
  const visible = rows.filter(
    (row) =>
      row.name.toLowerCase().includes(query.trim().toLowerCase()) ||
      row.sub.toLowerCase().includes(query.trim().toLowerCase()),
  )
  const pages = Math.max(1, Math.ceil(visible.length / size))
  const current = Math.min(page, pages)
  const pageRows = visible.slice((current - 1) * size, current * size)
  const first = visible.length === 0 ? 0 : (current - 1) * size + 1
  const last = (current - 1) * size + pageRows.length

  /* The row that had focus is unmounted by the delete, so the keyboard hand-off
     is decided before the removal and completed after the re-render. A row
     sliding into the same slot is the closest surviving context; when the page
     empties, focus lands on Add. */
  const deleteRow = (row: Row) => {
    focusAfterDeleteRef.current = (current - 1) * size + visible.indexOf(row)
    setMenu(null)
    setConfirming(false)
    setActiveIndex(0)
    onDelete(row, rows.indexOf(row))
  }

  useEffect(() => {
    const target = focusAfterDeleteRef.current
    if (target === null) return
    focusAfterDeleteRef.current = null
    const direct = rowButtonRefs.current.get(target)
    const lastRowButton = Array.from(rowButtonRefs.current.values())
      .filter((button) => button.isConnected)
      .pop()
    const next = direct?.isConnected ? direct : lastRowButton
    if (next) next.focus()
    else addButtonRef.current?.focus()
  }, [rows])

  return (
    <div className="rounded-2xl bg-white p-4 shadow-sm" style={{ minWidth: 0 }}>
      {/* `flex-wrap` + `minWidth: 0`: at a doubled text size the heading and
          the Add button can no longer share one 390px row, and their combined
          min-content width used to widen the whole grid column (and with it the
          document) to 451px. */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <h3
          className="flex min-w-0 items-center gap-2 text-lg font-semibold"
          style={{ overflowWrap: 'anywhere' }}
        >
          {/* Decorative: the heading text right beside it already names the card. */}
          <img src={icon} alt="" className="h-5 w-5" />
          {title}
        </h3>
        <button
          type="button"
          aria-label={`Add to ${title}`}
          ref={addButtonRef}
          onClick={(event) => onAdd(event.currentTarget)}
          className="rounded-md bg-black px-4 py-1 text-sm text-white transition-opacity hover:opacity-80"
        >
          + Add
        </button>
      </div>
      <hr className="-mx-4 mb-2 border-t border-gray-200" />
      {empty && rows.length === 0 ? (
        <div className="flex flex-col items-center justify-center p-6">
          <img src="/images/fuelGroup.svg" alt="" className="mb-2 h-24" />
          <p className="text-sm text-gray-500">No fuel station added yet</p>
          <button type="button" onClick={(event) => onAdd(event.currentTarget)} className="mt-1 text-sm font-medium text-blue-600 transition-opacity hover:opacity-80">
            Add Fuel Station
          </button>
        </div>
      ) : (
        <div className="mt-1 p-1">
          <div className="mb-2">
            <input
              aria-label={`Search ${title}`}
              placeholder="Search..."
              className="w-full rounded border px-2 py-1"
              type="text"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value)
                setPage(1)
              }}
            />
          </div>
          {pageRows.length > 0 ? (
            /* A real table instead of a stack of divs: the list is tabular
               data, and a screen reader can now announce the row count and the
               column each cell belongs to. The header is visually hidden so
               the layout is unchanged. */
            <table
              className="w-full text-left"
              /* Fixed layout: with auto layout an 80-character unbroken name
                 widened the table (and the whole document) to 1335px at a
                 390px viewport. Both text cells wrap instead. */
              style={{
                width: '100%',
                tableLayout: 'fixed',
                borderCollapse: 'separate',
                borderSpacing: '0 8px',
              }}
            >
              <caption className="sr-only">{title}</caption>
              <thead className="sr-only">
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((row, index) => {
                  const absolute = (current - 1) * size + index
                  const rowLabel = `Actions for ${row.name} in ${title}`
                  return (
                    /* Positional key: the name is user-editable, so keying on it
                       remounted the row on every rename and detached the ⋮ button
                       that has to receive focus back when the editor closes. */
                    <tr key={absolute}>
                      <td
                        className="rounded-l-lg border-y border-l border-gray-200 bg-gray-50 p-3"
                        style={{ verticalAlign: 'middle', overflowWrap: 'anywhere' }}
                      >
                        <p className="text-sm font-medium">{row.name}</p>
                        <p className="text-xs text-gray-500">{row.sub}</p>
                      </td>
                      <td
                        className="rounded-r-lg border-y border-r border-gray-200 bg-gray-50 p-3"
                        style={{ width: 56, whiteSpace: 'nowrap', verticalAlign: 'middle' }}
                      >
                        <div className="relative flex justify-end">
                          <button
                            type="button"
                            aria-label={rowLabel}
                            aria-haspopup="menu"
                            aria-expanded={menu === absolute}
                            ref={(element) => {
                              if (element) rowButtonRefs.current.set(absolute, element)
                              else rowButtonRefs.current.delete(absolute)
                            }}
                            onClick={() => {
                              setConfirming(false)
                              setActiveIndex(0)
                              setMenu((prev) => (prev === absolute ? null : absolute))
                            }}
                            className="flex h-8 w-8 items-center justify-center rounded transition-colors hover:opacity-80"
                          >
                            <span className="text-xl leading-none text-gray-400">⋮</span>
                          </button>
                          {menu === absolute ? (
                            <>
                              <div
                                className="fixed inset-0 z-10"
                                aria-hidden="true"
                                onClick={() => closeMenu(absolute)}
                              />
                              <div
                                role="menu"
                                aria-label={rowLabel}
                                onKeyDown={(event) => onMenuKeyDown(event, absolute)}
                                className={`absolute right-0 z-20 flex flex-col rounded-md border bg-white p-1 shadow-md ${
                                  confirming ? 'w-64' : 'w-32'
                                }`}
                                /* Flush with the trigger: no gap, right edges aligned. */
                                style={{ top: '100%', right: 0, marginTop: 0 }}
                              >
                                {confirming ? (
                                  <>
                                    <button
                                      type="button"
                                      role="menuitem"
                                      tabIndex={activeIndex === 0 ? 0 : -1}
                                      ref={(element) => {
                                        menuItemRefs.current[0] = element
                                      }}
                                      onFocus={() => setActiveIndex(0)}
                                      onClick={() => deleteRow(row)}
                                      className="rounded px-2 py-1 text-left text-sm text-red-600 transition-colors hover:opacity-80"
                                    >
                                      Confirm delete {row.name}
                                    </button>
                                    <button
                                      type="button"
                                      role="menuitem"
                                      tabIndex={activeIndex === 1 ? 0 : -1}
                                      ref={(element) => {
                                        menuItemRefs.current[1] = element
                                      }}
                                      onFocus={() => setActiveIndex(1)}
                                      onClick={() => {
                                        setConfirming(false)
                                        setActiveIndex(0)
                                      }}
                                      className="rounded px-2 py-1 text-left text-sm transition-colors hover:opacity-80"
                                    >
                                      Cancel
                                    </button>
                                  </>
                                ) : (
                                  <>
                                    <button
                                      type="button"
                                      role="menuitem"
                                      tabIndex={activeIndex === 0 ? 0 : -1}
                                      ref={(element) => {
                                        menuItemRefs.current[0] = element
                                      }}
                                      onFocus={() => setActiveIndex(0)}
                                      onClick={() => {
                                        const opener = rowButtonRefs.current.get(absolute) ?? null
                                        setMenu(null)
                                        setConfirming(false)
                                        onEdit(row, opener, 'Edit')
                                      }}
                                      className="rounded px-2 py-1 text-left text-sm transition-colors hover:opacity-80"
                                    >
                                      Edit
                                    </button>
                                    <button
                                      type="button"
                                      role="menuitem"
                                      tabIndex={activeIndex === 1 ? 0 : -1}
                                      ref={(element) => {
                                        menuItemRefs.current[1] = element
                                      }}
                                      onFocus={() => setActiveIndex(1)}
                                      onClick={() => {
                                        setConfirming(true)
                                        setActiveIndex(0)
                                      }}
                                      className="rounded px-2 py-1 text-left text-sm text-red-600 transition-colors hover:opacity-80"
                                    >
                                      Delete
                                    </button>
                                    <button
                                      type="button"
                                      role="menuitem"
                                      tabIndex={activeIndex === 2 ? 0 : -1}
                                      ref={(element) => {
                                        menuItemRefs.current[2] = element
                                      }}
                                      onFocus={() => setActiveIndex(2)}
                                      onClick={() => {
                                        const opener = rowButtonRefs.current.get(absolute) ?? null
                                        setMenu(null)
                                        setConfirming(false)
                                        onEdit(row, opener, 'Rename')
                                      }}
                                      className="rounded px-2 py-1 text-left text-sm transition-colors hover:opacity-80"
                                    >
                                      Rename
                                    </button>
                                  </>
                                )}
                              </div>
                            </>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          ) : (
            <p className="p-3 text-center text-sm text-gray-500">
              {query.trim()
                ? `No ${title.toLowerCase()} match “${query}”.`
                : `No ${title.toLowerCase()} added yet.`}
            </p>
          )}
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 text-xs text-gray-500">
            <p style={{ minWidth: 0, overflowWrap: 'anywhere' }}>
              Showing {first}–{last} of {visible.length} Records
            </p>
            <div className="flex items-center gap-1">
              <button
                type="button"
                aria-label={`Previous page of ${title}`}
                /* aria-disabled instead of disabled: disabling the control
                   that has focus (the Next button on the last page) handed
                   focus to <body>. It stays focusable and the click is a
                   guarded no-op. */
                aria-disabled={current <= 1}
                onClick={() => {
                  if (current <= 1) return
                  setPage(current - 1)
                }}
                className="px-2 py-1 text-gray-500 transition-opacity hover:opacity-80"
                style={{ opacity: current <= 1 ? 0.3 : 1, cursor: current <= 1 ? 'not-allowed' : 'pointer' }}
              >
                &lt;
              </button>
              <button
                type="button"
                aria-label={`Next page of ${title}`}
                aria-disabled={current >= pages}
                onClick={() => {
                  if (current >= pages) return
                  setPage(current + 1)
                }}
                className="px-2 py-1 text-gray-500 transition-opacity hover:opacity-80"
                style={{ opacity: current >= pages ? 0.3 : 1, cursor: current >= pages ? 'not-allowed' : 'pointer' }}
              >
                &gt;
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function ChevronGlyph() {
  return (
    <svg aria-hidden="true" height="1em" viewBox="0 0 24 24" width="1em" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M9 6l6 6-6 6" />
    </svg>
  )
}
