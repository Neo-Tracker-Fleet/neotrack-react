import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { useNavigate } from 'react-router-dom'
import { ListPage } from '@/components/ListPage'
import { NeoPageTitle } from '@/components/NeoPageTitle'
import { NeoTable, RowKebab, type NeoColumn } from '@/components/NeoTable'
import { EXPORT_EMPTY_REASON, EXPORT_FAILED_REASON } from '@/components/NeoSearch'
import {
  currentTableExport,
  downloadTableCsv,
  getTableExportVersion,
  reportFilename,
  subscribeTableExport,
} from '@/components/tableExport'
import { useApiFailure } from '@/components/apiFailure'
import { useUsers, type UserRow } from '@/api/data'
import {
  AddUserMenu,
  RowActionMenu,
  USER_TYPE_OPTIONS,
  UserFilterPopover,
  UsersToolbar,
  ViewColumnsPanel,
  type RowAction,
} from './users/overlays'
import { BoardingHistoryDialog, ResetRfidDialog } from './users/dialogs'

const USERS_CSV = reportFilename('Users', 'List')

/** Every column the reference "View Columns" panel exposes, in order. */
const COLUMN_PANEL: Array<{ id: string; label: string }> = [
  { id: 'name', label: 'Name' },
  { id: 'userName', label: 'User Name' },
  { id: 'userType', label: 'User Type' },
  { id: 'gender', label: 'Gender' },
  { id: 'parentName', label: 'Parent Name' },
  { id: 'className', label: 'Class / Department' },
  { id: 'sectionName', label: 'Section' },
  { id: 'admissionNo', label: 'Unique Code' },
  { id: 'phone', label: 'Phone' },
  { id: 'dob', label: 'Date of Birth' },
  { id: 'rfid', label: 'RFID' },
  { id: 'uhfId', label: 'UHF ID' },
  { id: 'pickup', label: 'Pickup' },
  { id: 'drop', label: 'Drop' },
  { id: 'appStatus', label: 'App Status' },
  { id: 'transport', label: 'Transport user' },
  { id: 'hasPickupBp', label: 'Pickup BP' },
  { id: 'hasDropBp', label: 'Drop BP' },
  { id: 'actions', label: 'Actions' },
]

const ALL_TYPES = USER_TYPE_OPTIONS.map((option) => option.key as string)

const HIDDEN_COLUMNS_KEY = 'neotrack.users.hiddenColumns'

/** Read the saved column preference; a corrupt value must not break the page. */
function readHiddenColumns(): Record<string, boolean> {
  try {
    const raw = window.localStorage.getItem(HIDDEN_COLUMNS_KEY)
    if (!raw) return {}
    const parsed: unknown = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {}
    const entries = Object.entries(parsed as Record<string, unknown>).filter(([, value]) => value === true)
    return Object.fromEntries(entries.map(([key]) => [key, true]))
  } catch {
    return {}
  }
}

function str(value: unknown) {
  return typeof value === 'string' && value.trim() ? value : 'NA'
}

function joined(value: unknown) {
  if (!Array.isArray(value)) return 'NA'
  const names = value.map((item) => (item && typeof item === 'object' ? String((item as { name?: unknown }).name ?? '') : '')).filter(Boolean)
  return names.length ? names.join(', ') : 'NA'
}

function yesNo(value: unknown) {
  return value ? 'Yes' : 'No'
}

export default function UsersPage() {
  const navigate = useNavigate()
  const { data, isLoading } = useUsers()
  const users = useMemo(() => data?.users ?? [], [data])
  // Distinguishes "the search matched nothing" from "the users request failed",
  // so a failed load cannot produce a header-only file that reads as success.
  const { failing } = useApiFailure()
  /* A failed load resolves an empty fallback (`status: 'success'`), so the
     count and the empty body must not both claim a settled zero collection. */
  const usersUnavailable = failing && users.length === 0

  const [query, setQuery] = useState('')
  const [types, setTypes] = useState<string[]>(ALL_TYPES)
  const [appliedTypes, setAppliedTypes] = useState<string[]>(ALL_TYPES)
  const [filterAnchor, setFilterAnchor] = useState<DOMRect | null>(null)
  const [addAnchor, setAddAnchor] = useState<DOMRect | null>(null)
  const [rowMenu, setRowMenu] = useState<{ user: UserRow; anchor: DOMRect } | null>(null)
  const [columnsOpen, setColumnsOpen] = useState(false)
  /* Column visibility is a UI preference, not data: keep it in this browser so
     a reload does not quietly resurrect columns the user hid. */
  const [hiddenColumns, setHiddenColumns] = useState<Record<string, boolean>>(readHiddenColumns)
  const [rfidEdits, setRfidEdits] = useState<Record<string, string>>({})
  const [rfidUser, setRfidUser] = useState<UserRow | null>(null)
  const [bpUser, setBpUser] = useState<UserRow | null>(null)
  const [toast, setToast] = useState('')
  const addRef = useRef<HTMLDivElement | null>(null)
  const filterRef = useRef<HTMLDivElement | null>(null)
  const columnsRef = useRef<HTMLDivElement | null>(null)
  // The kebab that opened the current row dialog. A menu item unmounts when the
  // menu closes, so focus must return to the row button, not the item.
  const rowTriggerRef = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(''), 2400)
    return () => clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    try {
      window.localStorage.setItem(HIDDEN_COLUMNS_KEY, JSON.stringify(hiddenColumns))
    } catch {
      // A blocked storage area only means the preference is not remembered.
    }
  }, [hiddenColumns])

  // The columns panel covers the grid, so it must be dismissible from anywhere:
  // Escape or a pointer press outside it closes it and returns focus to the
  // trigger instead of leaving 19 checkboxes mounted over the table.
  useEffect(() => {
    if (!columnsOpen) return
    const inside = (target: Node) =>
      Boolean(columnsRef.current?.contains(target)) ||
      Boolean(document.getElementById('users-columns-panel')?.contains(target))
    const close = () => {
      setColumnsOpen(false)
      columnsRef.current?.focus()
    }
    const onPointerDown = (event: PointerEvent) => {
      if (!inside(event.target as Node)) close()
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') close()
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [columnsOpen])

  // The filter popover sits inside this wrapper, so both the trigger and the
  // panel are "inside". Escape and clicks anywhere else dismiss and roll the
  // draft selection back, matching the Cancel button.
  useEffect(() => {
    if (!filterAnchor) return
    const dismiss = () => {
      setTypes(appliedTypes)
      setFilterAnchor(null)
    }
    const onPointerDown = (event: PointerEvent) => {
      if (filterRef.current && !filterRef.current.contains(event.target as Node)) dismiss()
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') dismiss()
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [filterAnchor, appliedTypes])

  const withEdits = useMemo(
    () => users.map((user) => (rfidEdits[user.userId] ? { ...user, rfid: rfidEdits[user.userId] } : user)),
    [users, rfidEdits],
  )

  const filtered = useMemo(() => {
    if (appliedTypes.length === ALL_TYPES.length) return withEdits
    return withEdits.filter((user) => appliedTypes.includes(String(user.userType ?? '')))
  }, [withEdits, appliedTypes])

  /**
   * The subtitle counts the collection the grid is rendering. `filtered` above
   * is only the page-level user-type filter; the search box and the per-column
   * funnels are applied inside `NeoTable`, so `withEdits.length` kept claiming
   * `Total Users : 234` while the grid showed a single row. The grid publishes
   * that view (post-search, post-funnel, before the page slice), which is the
   * same number its `of N` total prints. `null` means no grid has published
   * yet, so fall back to the rows the page handed it.
   */
  const exportVersion = useSyncExternalStore(subscribeTableExport, getTableExportVersion, getTableExportVersion)
  const gridTotal = useMemo(() => currentTableExport()?.rows.length ?? null, [exportVersion])

  /**
   * A view the search left with zero rows must not look like a live export.
   * `UsersToolbar` already owns the disabled affordance (aria-disabled, dimmed,
   * `not-allowed`, titled reason + sr-only text) for a failed load, so reuse it
   * instead of duplicating a second stub: the refusal is then visible before
   * the click. `downloadCsv` keeps its own refusal as the last line of defence.
   *
   * A disabled control is not focusable and its `title` is hover-only, so the
   * same sentence is also printed in body text under the toolbar. Both read
   * this one value, so the file refusal and the visible reason cannot disagree.
   */
  const gridEmpty = gridTotal === 0
  const exportReason = failing ? EXPORT_FAILED_REASON : gridEmpty ? EXPORT_EMPTY_REASON : ''

  const columns = useMemo<NeoColumn<UserRow>[]>(() => {
    const all: NeoColumn<UserRow>[] = [
      {
        id: 'name',
        header: 'Name',
        cell: (u) => u.name || 'NA',
        sortValue: (u) => u.name ?? '',
        pinLeft: true,
      },
      {
        id: 'userName',
        header: 'User Name',
        cell: (u) => u.userName || 'NA',
        sortValue: (u) => u.userName ?? '',
        filterText: (u) => u.userName ?? '',
      },
      {
        id: 'userType',
        header: 'User Type',
        cell: (u) => u.userType || 'NA',
        sortValue: (u) => u.userType ?? '',
        filterText: (u) => u.userType ?? '',
      },
      {
        id: 'gender',
        header: 'Gender',
        cell: (u) => u.gender || 'NA',
        sortValue: (u) => u.gender ?? '',
        filterText: (u) => u.gender ?? '',
      },
      {
        id: 'parentName',
        header: 'Parent Name',
        cell: (u) => <span className="block max-w-[180px] truncate">{u.parentName || 'NA'}</span>,
        sortValue: (u) => u.parentName ?? '',
        filterText: (u) => u.parentName ?? '',
      },
      {
        id: 'className',
        header: 'Class / Department',
        cell: (u) => u.className || 'NA',
        sortValue: (u) => u.className ?? '',
        filterText: (u) => u.className ?? '',
      },
      {
        id: 'sectionName',
        header: 'Section',
        cell: (u) => u.sectionName || 'NA',
        sortValue: (u) => u.sectionName ?? '',
        filterText: (u) => u.sectionName ?? '',
      },
      {
        id: 'admissionNo',
        header: 'Unique Code',
        cell: (u) => u.admissionNo || 'NA',
        sortValue: (u) => u.admissionNo ?? '',
        filterText: (u) => u.admissionNo ?? '',
      },
      {
        id: 'phone',
        header: 'Phone',
        cell: (u) => str(u.phone),
        sortValue: (u) => String(u.phone ?? ''),
        filterText: (u) => String(u.phone ?? ''),
      },
      {
        id: 'dob',
        header: 'Date of Birth',
        cell: (u) => str(u.dob),
        sortValue: (u) => String(u.dob ?? ''),
        filterText: (u) => String(u.dob ?? ''),
      },
      {
        id: 'rfid',
        header: 'RFID',
        cell: (u) => str(u.rfid),
        sortValue: (u) => String(u.rfid ?? ''),
        filterText: (u) => String(u.rfid ?? ''),
      },
      {
        id: 'uhfId',
        header: 'UHF ID',
        cell: (u) => str(u.uhfId),
        sortValue: (u) => String(u.uhfId ?? ''),
        filterText: (u) => String(u.uhfId ?? ''),
      },
      {
        id: 'pickup',
        header: 'Pickup',
        cell: (u) => joined(u.pickup),
        sortValue: (u) => joined(u.pickup),
        filterText: (u) => joined(u.pickup),
      },
      {
        id: 'drop',
        header: 'Drop',
        cell: (u) => joined(u.drop),
        sortValue: (u) => joined(u.drop),
        filterText: (u) => joined(u.drop),
      },
      {
        id: 'appStatus',
        header: 'App Status',
        cell: (u) => (u.appStatus ? 'Active' : 'Inactive'),
        sortValue: (u) => (u.appStatus ? 'Active' : 'Inactive'),
      },
      {
        id: 'transport',
        header: 'Transport user',
        cell: (u) => yesNo(u.transport),
        sortValue: (u) => yesNo(u.transport),
      },
      {
        id: 'hasPickupBp',
        header: 'Pickup BP',
        cell: (u) => yesNo(u.hasPickupBp),
        sortValue: (u) => yesNo(u.hasPickupBp),
      },
      {
        id: 'hasDropBp',
        header: 'Drop BP',
        cell: (u) => yesNo(u.hasDropBp),
        sortValue: (u) => yesNo(u.hasDropBp),
      },
      {
        id: 'actions',
        header: 'Actions',
        width: 100,
        pinned: true,
        noFilter: true,
        cell: (u) => (
          <button
            type="button"
            aria-label="User actions"
            aria-haspopup="true"
            aria-expanded={rowMenu?.user.userId === u.userId}
            className="group inline-flex items-center justify-center box-border appearance-none select-none h-8 min-h-8 w-8 min-w-8 bg-transparent"
            style={{ position: 'absolute', left: 34, top: 5.5, padding: 0, border: 'none' }}
            onClick={(event) => {
              event.stopPropagation()
              rowTriggerRef.current = event.currentTarget
              setRowMenu({ user: u, anchor: event.currentTarget.getBoundingClientRect() })
            }}
          >
            <RowKebab />
          </button>
        ),
      },
    ]
    return all.filter((column) => !hiddenColumns[column.id])
  }, [hiddenColumns, rowMenu])

  /**
   * `NeoTable` publishes the view it is actually rendering — post-search,
   * post-sort, with the columns hidden in "View Columns" already dropped and
   * every cell flattened to the text on screen. Exporting that keeps the file
   * and the grid in agreement: rebuilding the rows from `filtered` used to
   * ignore the search box and the sort, write the hidden columns anyway, and
   * emit raw booleans (`0`, `1`, `true`) where the cell renderer shows
   * `Inactive`, `Yes`, `No`.
   */
  const downloadCsv = () => {
    // The grid is empty for two very different reasons: the search matched
    // nothing, or the users request itself failed. Writing a header-only file
    // for the second case would look like a successful export of a real (but
    // empty) result set, so refuse and say why — the shell banner already
    // offers the retry.
    if (failing) {
      setToast('Cannot export users: the users request failed. Retry, then export.')
      return
    }
    const view = currentTableExport()
    if (!view || view.rows.length === 0) {
      // A header-only file is not an export: it leaves an empty CSV in
      // Downloads while the toast claims nothing was exported.
      setToast('No rows to export')
      return
    }
    downloadTableCsv(view, USERS_CSV)
    setToast(`Exported ${view.rows.length} users`)
  }

  const onRowAction = (key: RowAction['key']) => {
    const user = rowMenu?.user
    setRowMenu(null)
    if (!user) return
    if (key === 'view') navigate(`/users/${user.userId}/view/user-details`)
    else if (key === 'edit') setToast('Editing users is not available in this captured build.')
    else if (key === 'reset_rfid') setRfidUser(user)
    else if (key === 'bpHistory') setBpUser(user)
  }

  return (
    <ListPage>
      {/* The users toolbar is a fixed 413px (297px search + 40px add + two
          38px icons) because that is the reference at 1440, and the content
          column is 413px wide at a 533px viewport. Below that the row used to
          run past the page wrapper and get clipped. These rules only lift the
          floor: the toolbar may shrink to its column, and then the search
          field gives way while the icon boxes keep their size. Nothing grows
          or moves while the row fits, so 1440/1024/768 keep the 413px row.
          Scoped by id so no other screen changes. */}
      <style>{`
        #users-title-tools { min-width: 0; max-width: 100%; }
        #users-title-tools > div { min-width: 0; max-width: 100%; }
        #users-title-tools > div > div:first-child { min-width: 0; max-width: 100%; }
        #users-title-tools > div > div:first-child input { min-width: 0; }
        #users-title-tools > div > div:not(:first-child) { flex-shrink: 0; }
      `}</style>
      <NeoPageTitle
        title="Manage Users"
        leading={
          <div className="relative" ref={filterRef}>
            <img
              className="center h-5 w-5 pt-2"
              src="/icons/filter.svg"
              alt=""
              role="button"
              tabIndex={0}
              aria-label="Filter users"
              aria-expanded={filterAnchor !== null}
              style={{ cursor: 'pointer' }}
              onClick={(event) => {
                const rect = event.currentTarget.getBoundingClientRect()
                setTypes(appliedTypes)
                setFilterAnchor((current) => (current ? null : rect))
              }}
              onKeyDown={(event) => {
                if (event.key === 'Enter' || event.key === ' ') {
                  event.preventDefault()
                  const rect = event.currentTarget.getBoundingClientRect()
                  setTypes(appliedTypes)
                  setFilterAnchor((current) => (current ? null : rect))
                }
              }}
            />
            {filterAnchor ? (
              <UserFilterPopover
                selected={types}
                onToggle={(key) =>
                  setTypes((current) => (current.includes(key) ? current.filter((item) => item !== key) : [...current, key]))
                }
                onSubmit={() => {
                  setAppliedTypes(types)
                  setFilterAnchor(null)
                }}
                onClose={() => {
                  setTypes(appliedTypes)
                  setFilterAnchor(null)
                }}
              />
            ) : null}
          </div>
        }
        subtitle={
          isLoading
            ? 'Total Users : loading…'
            : usersUnavailable
              ? 'Total Users : —'
              : `Total Users : ${gridTotal ?? withEdits.length}`
        }
        right={
          <div id="users-title-tools" className="min-w-0 max-w-full">
            <UsersToolbar
              value={query}
              onChange={setQuery}
              addOpen={addAnchor !== null}
              columnsOpen={columnsOpen}
              addRef={addRef}
              onAdd={(anchor) => setAddAnchor((current) => (current ? null : anchor))}
              onDownload={downloadCsv}
              downloadBlockedReason={exportReason || undefined}
              onColumns={() => setColumnsOpen((current) => !current)}
              columnsRef={columnsRef}
            />
          </div>
        }
      />

      {/* The toolbar's download is disabled and its reason is only announced
          from an `sr-only` node; print it where the control is, for as long as
          the refusal lasts. */}
      {exportReason ? (
        <p role="status" className="w-full text-right text-small text-default-400">
          {exportReason}
        </p>
      ) : null}

      {isLoading ? (
        <div className="p-10 text-center text-sm text-gray-500">Loading users...</div>
      ) : (
        <div className="flex min-h-0 min-w-0 flex-1">
          <NeoTable
            rows={filtered}
            columns={columns}
            rowKey={(u) => u.userId}
            query={query}
            label="Users"
            empty={
              usersUnavailable
                ? 'Users are unavailable — the users request failed.'
                : 'No users match your search'
            }
            onRowClick={(u) => navigate(`/users/${u.userId}/view/user-details`)}
          />
          {columnsOpen ? (
            <ViewColumnsPanel
              items={COLUMN_PANEL}
              visible={Object.fromEntries(COLUMN_PANEL.map((item) => [item.id, !hiddenColumns[item.id]]))}
              onToggle={(id) => setHiddenColumns((current) => ({ ...current, [id]: !current[id] }))}
              onClose={() => setColumnsOpen(false)}
              openerRef={columnsRef}
            />
          ) : null}
        </div>
      )}

      {addAnchor ? (
        <AddUserMenu
          anchor={addAnchor}
          onClose={() => setAddAnchor(null)}
          onPick={(key) => {
            setAddAnchor(null)
            setToast(
              key === 'parent'
                ? 'Creating parent users is not available in this captured build.'
                : 'Creating staff users is not available in this captured build.',
            )
          }}
        />
      ) : null}

      {rowMenu ? (
        <RowActionMenu anchor={rowMenu.anchor} onSelect={onRowAction} onClose={() => setRowMenu(null)} />
      ) : null}

      {rfidUser ? (
        <ResetRfidDialog
          user={rfidUser}
          opener={rowTriggerRef.current}
          onClose={() => setRfidUser(null)}
          onSave={(value) => {
            if (value) setRfidEdits((current) => ({ ...current, [rfidUser.userId]: value }))
            setRfidUser(null)
            setToast(
              value
                ? `RFID updated for ${rfidUser.name ?? 'user'} — this visit only, no write endpoint`
                : 'RFID unchanged',
            )
          }}
        />
      ) : null}

      {bpUser ? (
        <BoardingHistoryDialog user={bpUser} opener={rowTriggerRef.current} onClose={() => setBpUser(null)} />
      ) : null}

      {toast ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed z-50 rounded-lg bg-black px-4 py-2 text-sm text-white shadow-lg"
          style={{ right: 24, bottom: 24 }}
          onClick={() => setToast('')}
        >
          {toast}
        </div>
      ) : null}
    </ListPage>
  )
}
