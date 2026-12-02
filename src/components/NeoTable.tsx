import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type CSSProperties,
  type ReactNode,
} from 'react'
import { useDialogA11y } from '@/pages/users/useDialogA11y'
import { nodeText, publishTableExport } from './tableExport'
import { useClickThroughGuard } from './clickThrough'

export interface NeoColumn<T> {
  id: string
  header: string
  cell: (row: T) => ReactNode
  sortValue?: (row: T) => string | number
  /** Text used by the search box / column filter. Defaults to the cell's string value. */
  filterText?: (row: T) => string
  align?: 'left' | 'right' | 'center'
  /** Column width in px. The original ag-Grid uses a fixed 180px default. */
  width?: number
  /** Pin the column to the right edge (ag-Grid pinned-right behaviour). */
  pinned?: boolean
  /** Pin the column to the left edge (ag-Grid pinned-left behaviour). */
  pinLeft?: boolean
  /** Hide the funnel glyph in this column's header (ag-Grid action columns). */
  noFilter?: boolean
}

const DEFAULT_WIDTH = 180
const BORDER = '#ddddde'
const HEADER_BORDER = '#d8d8da'
const HEADER_BG = '#fafafb'
const LINE = 'rgba(24, 29, 31, 0.15)'
const GRID_FONT =
  '"IBM Plex Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Oxygen-Sans, Ubuntu, Cantarell, "Helvetica Neue", sans-serif'
const GRID_TEXT = 'rgb(24, 29, 31)'
const ACCENT = 'rgb(33, 150, 243)'

const ROW_HOVER = 'rgba(33, 150, 243, 0.08)'
const ROW_SELECTED = 'rgba(33, 150, 243, 0.12)'

/** The page sizes the reference pager offers, regardless of the initial prop. */
const PAGE_SIZE_CHOICES = [20, 50, 100]

/**
 * A page size the user picked has to outlive a remount: walking to another page
 * and back used to drop the grid back to `pageSize` while the user believed the
 * grid was still showing the size they chose. It is deliberately in-memory (a
 * reload starts fresh - nothing in the app promises persistence) and keyed per
 * table so /users and /vehicles keep their own choice instead of sharing one.
 */
const sizeMemory = new Map<string, number>()

/** A size of 0/NaN would divide by zero and render an empty page forever. */
function normalisePageSize(value: number): number {
  return Number.isFinite(value) && value >= 1 ? Math.floor(value) : 20
}

/** Route + first column identifies the table across the unmount/remount of a navigation. */
function pageSizeKey(columns: Array<{ id: string }>): string {
  const path = typeof window === 'undefined' ? '' : window.location.pathname
  return `${path}::${columns[0]?.id ?? ''}`
}

/**
 * The funnel popup, split into its own component on purpose.
 *
 * `useDialogA11y` binds its whole contract to one mount: move focus to the
 * first control, keep Tab/Shift+Tab inside, close on Escape, and hand focus
 * back to the opener when it unmounts. That contract only makes sense while
 * the popup is on screen, so it has to live in a component that mounts with
 * the menu - calling the hook from `NeoTable` would run it when the grid
 * mounts (popup shut) and never again when a funnel opens a menu.
 *
 * The dialog really is modal (the grid behind it cannot be tabbed into), so
 * `aria-modal="true"` is now honest rather than an unbacked claim.
 */
function ColumnFilterDialog({
  left,
  top,
  draft,
  onDraftChange,
  onApply,
  onClear,
  onClose,
  opener,
}: {
  left: number
  top: number
  draft: string
  onDraftChange: (value: string) => void
  onApply: () => void
  onClear: () => void
  onClose: () => void
  opener: HTMLElement | null
}) {
  const surfaceRef = useDialogA11y<HTMLDivElement>(onClose, opener)

  /**
   * The in-grid backdrop cannot catch a pointer-down that lands on the fixed
   * app header (z-30 sits above it), so watch the document: a press outside
   * both the popup and its funnel closes the menu, whatever the stacking order.
   * The requestAnimationFrame restore covers the case where the browser's own
   * handling for that press drops focus on <body> (an inert area such as the
   * header) after the hook has already returned it to the funnel.
   */
  useEffect(() => {
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target
      if (!(target instanceof Node)) return
      if (surfaceRef.current?.contains(target)) return
      if (opener?.contains(target)) return
      onClose()
      requestAnimationFrame(() => {
        if (document.activeElement === document.body) opener?.focus()
      })
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    return () => document.removeEventListener('pointerdown', onPointerDown, true)
  }, [onClose, opener, surfaceRef])

  return (
    <div
      ref={surfaceRef}
      role="dialog"
      aria-modal="true"
      aria-label="Column Filter"
      // The trap lives in the hook; -1 only gives the surface a focus fallback
      // if a future change removes every focusable control from the popup.
      tabIndex={-1}
      style={{
        position: 'absolute',
        top,
        left,
        width: 240,
        zIndex: 21,
        backgroundColor: '#ffffff',
        border: `1px solid ${LINE}`,
        borderRadius: 6,
        boxShadow: '0 4px 16px rgba(24, 29, 31, 0.16)',
        fontFamily: GRID_FONT,
        fontSize: 14,
        color: GRID_TEXT,
        padding: 12,
      }}
    >
      <input
        value={draft}
        onChange={(event) => onDraftChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            // Cancel the implicit activation: focus moves back to the funnel
            // on close, and an un-cancelled Enter would click it and
            // immediately reopen this menu.
            event.preventDefault()
            onApply()
          }
        }}
        placeholder="Filter..."
        style={{
          width: '100%',
          height: 32,
          border: `1px solid ${LINE}`,
          borderRadius: 5,
          padding: '0 8px',
          fontFamily: GRID_FONT,
          fontSize: 14,
          color: GRID_TEXT,
          outline: 'none',
          boxSizing: 'border-box',
        }}
      />
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 16, marginTop: 12 }}>
        <button
          type="button"
          onClick={onClear}
          style={{
            border: 'none',
            background: 'transparent',
            fontFamily: GRID_FONT,
            fontSize: 14,
            fontWeight: 500,
            color: GRID_TEXT,
            cursor: 'pointer',
            padding: 0,
          }}
        >
          Clear
        </button>
        <button
          type="button"
          onClick={onApply}
          style={{
            border: 'none',
            background: 'transparent',
            fontFamily: GRID_FONT,
            fontSize: 14,
            fontWeight: 500,
            color: ACCENT,
            cursor: 'pointer',
            padding: 0,
          }}
        >
          Apply
        </button>
      </div>
    </div>
  )
}

/**
 * The toolbar's download button renders outside the grid, so it cannot see the
 * grid's `loading` prop. A list that is still in flight and a list that settled
 * on nothing both publish the same zero-row view, and the toolbar used to
 * explain both as "no rows to export". Publish the provisional state too, keyed
 * by the mounted grid, so a toolbar on another page cannot inherit it.
 */
const pendingOwners = new Set<object>()
const pendingListeners = new Set<() => void>()

function publishGridPending(owner: object, pending: boolean): void {
  // A page can mount more than one grid; each holds and releases only its own
  // entry, so one settling cannot clear another that is still loading.
  if (pending === pendingOwners.has(owner)) return
  if (pending) pendingOwners.add(owner)
  else pendingOwners.delete(owner)
  for (const listener of pendingListeners) {
    try {
      listener()
    } catch {
      // A broken subscriber must not stop the grid from publishing.
    }
  }
}

function subscribeGridPending(listener: () => void): () => void {
  pendingListeners.add(listener)
  return () => {
    pendingListeners.delete(listener)
  }
}

/** A primitive snapshot `useSyncExternalStore` can compare between renders. */
function gridPendingSnapshot(): boolean {
  return pendingOwners.size > 0
}

/**
 * True while a mounted grid is showing "Loading rows." because its request has
 * not produced any rows yet. The export guard uses it to tell "nothing arrived"
 * from "we do not know yet"; a settled grid publishes false.
 */
export function useGridPending(): boolean {
  return useSyncExternalStore(subscribeGridPending, gridPendingSnapshot, gridPendingSnapshot)
}

/**
 * Table body + pagination matching the original ag-Grid alpine styling:
 * fixed-width columns (180px by default), optional left/right pinned columns,
 * a sticky header, per-column sort and filter menus, hover/selection states,
 * the "No Rows To Show" overlay and the same pager.
 * Search lives in the page header (see NeoSearchTools), so filtering is
 * driven by the `query` prop and the per-column filter popups.
 */
export function NeoTable<T>({
  rows,
  columns,
  rowKey,
  query = '',
  pageSize = 20,
  empty = 'No Rows To Show',
  onRowClick,
  height,
  rowHeight = 42,
  offsetTop = 0,
  loading = false,
  onVisibleCountChange,
  label = 'Data grid',
}: {
  rows: T[]
  columns: NeoColumn<T>[]
  rowKey: (row: T) => string
  query?: string
  pageSize?: number
  /**
   * Accessible name for the grid. `role="grid"` without a name is announced as
   * a bare "grid", which gives a screen-reader user no idea what they landed
   * in; every page should pass the collection it is showing.
   */
  label?: string
  empty?: ReactNode
  onRowClick?: (row: T) => void
  /** Optional fixed body height (px) — the original detail tables size to a set height. */
  height?: number
  /** Optional body row height (px) — /routeplan's density toggle drives this. */
  rowHeight?: number
  /** Optional top offset (px) to line the grid up with the original ag-Grid block. */
  offsetTop?: number
  /**
   * The page's request is still in flight and `rows` is not a settled
   * collection. While true the grid never renders `empty` ("no rows" would be
   * an assertion the page cannot make yet) and announces itself as busy.
   */
  loading?: boolean
  /** Reports the row count the grid is showing after search + column funnels. */
  onVisibleCountChange?: (count: number) => void
}) {
  const wrapRef = useRef<HTMLDivElement | null>(null)
  const menuTriggerRef = useRef<HTMLButtonElement | null>(null)
  const exportOwner = useRef<object>({})
  const pendingOwner = useRef<object>({})
  const isClickThrough = useClickThroughGuard()
  const [page, setPage] = useState(1)
  /**
   * `pageSize` is only a seed. Once the user picks a size that choice wins, and
   * it survives this grid unmounting for a moment, so a trip to another page
   * and back cannot silently restore the prop and re-render a different number
   * of rows under a control that claims otherwise.
   */
  const initialSizeKey = useMemo(() => pageSizeKey(columns), [columns])
  const sizeKeyRef = useRef(initialSizeKey)
  const [chosenSize, setChosenSize] = useState<number | null>(() => {
    const remembered = sizeMemory.get(initialSizeKey)
    return remembered === undefined ? null : normalisePageSize(remembered)
  })
  const size = normalisePageSize(chosenSize ?? pageSize)
  const [sort, setSort] = useState<{ id: string; dir: 1 | -1 } | null>(null)
  const [filters, setFilters] = useState<Record<string, string>>({})
  const [menu, setMenu] = useState<{ id: string; left: number; top: number } | null>(null)
  const [draft, setDraft] = useState('')
  const [hoverKey, setHoverKey] = useState<string | null>(null)
  const [hoverColumn, setHoverColumn] = useState<string | null>(null)
  const [selectedKey, setSelectedKey] = useState<string | null>(null)

  const widths = useMemo(() => columns.map((column) => column.width ?? DEFAULT_WIDTH), [columns])
  const totalWidth = widths.reduce((sum, width) => sum + width, 0)

  const leftOffsets = useMemo(() => {
    const map: Record<string, number> = {}
    let acc = 0
    columns.forEach((column, index) => {
      if (column.pinLeft) map[column.id] = acc
      acc += widths[index]
    })
    return map
  }, [columns, widths])

  const rightOffsets = useMemo(() => {
    const map: Record<string, number> = {}
    let acc = 0
    for (let index = columns.length - 1; index >= 0; index -= 1) {
      const column = columns[index]
      if (column.pinned) {
        map[column.id] = acc
        acc += widths[index]
      }
    }
    return map
  }, [columns, widths])

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    const active = Object.entries(filters).filter(([, value]) => value.trim())
    if (!needle && active.length === 0) return rows
    return rows.filter((row) => {
      const matchesQuery =
        !needle ||
        columns.some((column) => {
          const text = column.filterText
            ? column.filterText(row)
            : typeof column.cell(row) === 'string'
              ? String(column.cell(row))
              : column.sortValue
                ? String(column.sortValue(row))
                : ''
          return text.toLowerCase().includes(needle)
        })
      if (!matchesQuery) return false
      return active.every(([id, value]) => {
        const column = columns.find((item) => item.id === id)
        if (!column) return true
        const text = column.filterText
          ? column.filterText(row)
          : typeof column.cell(row) === 'string'
            ? String(column.cell(row))
            : column.sortValue
              ? String(column.sortValue(row))
              : ''
        return text.toLowerCase().includes(value.trim().toLowerCase())
      })
    })
  }, [rows, columns, query, filters])

  const sorted = useMemo(() => {
    if (!sort) return filtered
    const column = columns.find((item) => item.id === sort.id)
    if (!column?.sortValue) return filtered
    return [...filtered].sort((a, b) => {
      const av = column.sortValue!(a)
      const bv = column.sortValue!(b)
      if (typeof av === 'number' && typeof bv === 'number') return (av - bv) * sort.dir
      return String(av).localeCompare(String(bv), undefined, { numeric: true }) * sort.dir
    })
  }, [filtered, columns, sort])

  /**
   * The CSV button in `NeoSearchTools` belongs to the page, not to the grid, so
   * the page could only ever export the rows it passed in: sorting a column or
   * filtering one left the file disagreeing with the grid. Publish the view the
   * grid is actually rendering (post-search, post-funnel, post-sort) and let the
   * toolbar export that. `noFilter` marks the ag-Grid action/control columns,
   * which the reference never writes to the file.
   */
  const exportColumns = useMemo(() => columns.filter((column) => !column.noFilter), [columns])

  useEffect(() => {
    publishTableExport(exportOwner.current, {
      headers: exportColumns.map((column) => column.header),
      rows: sorted.map((row) =>
        exportColumns.map((column) => nodeText(column.cell(row)).replace(/\s+/g, ' ').trim()),
      ),
    })
  }, [sorted, exportColumns])

  useEffect(() => () => publishTableExport(exportOwner.current, null), [])

  /**
   * Pages that title the grid ("Total Routes : 11") have to count what the grid
   * is actually showing, not what the endpoint returned: the search box and the
   * column funnels live in here, so only this component knows how many rows
   * survived them. Report it after sorting so the count and the body agree.
   */
  useEffect(() => {
    onVisibleCountChange?.(sorted.length)
  }, [sorted.length, onVisibleCountChange])

  /**
   * The search box lives outside the grid. Typing a narrower query clamps the
   * page to the new last page, but the old page number stayed in state: clearing
   * the box jumped back to a page the user had already left. Start a new search
   * at the first page, like applying a funnel does.
   */
  useEffect(() => {
    setPage(1)
  }, [query])

  const pages = sorted.length === 0 ? 0 : Math.ceil(sorted.length / size)
  const current = pages === 0 ? 0 : Math.min(page, pages)
  const visible = pages === 0 ? [] : sorted.slice((current - 1) * size, current * size)
  const firstRow = sorted.length === 0 ? 0 : (current - 1) * size + 1
  const lastRow = sorted.length === 0 ? 0 : Math.min(current * size, sorted.length)

  /**
   * A cell clips its text with an ellipsis at the column's fixed width, so a
   * value wider than the cell is unreachable: the DOM still holds the whole
   * string (screen readers read it), but a sighted user only ever sees the
   * cut-off prefix and has no way to ask for the rest. Mirror the clipped text
   * into `title` so the browser discloses it on hover.
   *
   * Only overflowing cells get a title: a short cell would otherwise show a
   * tooltip that repeats the text already on screen. The width comes from the
   * rendered text nodes, not `scrollWidth`, because a cell whose text runs into
   * the right padding reports no scroll overflow while still being clipped.
   * This effect writes nothing but the attribute - no width, padding or layout
   * is touched, so the 1440 grid stays pixel-identical.
   */
  useEffect(() => {
    const wrap = wrapRef.current
    if (!wrap) return
    const markTruncated = () => {
      const cells = Array.from(wrap.querySelectorAll<HTMLTableCellElement>('td[role="gridcell"]'))
      const clipped = new Map<HTMLTableCellElement, string>()
      // Read everything first: interleaving reads with title writes would force
      // a layout per cell.
      cells.forEach((cell) => {
        const limit =
          cell.getBoundingClientRect().left +
          cell.clientLeft +
          cell.clientWidth -
          (parseFloat(getComputedStyle(cell).paddingRight) || 0)
        let right = Number.NEGATIVE_INFINITY
        let text = ''
        const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT)
        for (let node = walker.nextNode(); node; node = walker.nextNode()) {
          const value = node.textContent ?? ''
          if (!value.trim()) continue
          const range = document.createRange()
          range.selectNodeContents(node)
          const box = range.getBoundingClientRect()
          // Decorative or off-screen glyphs measure 0 and must not join the title.
          if (box.width === 0) continue
          right = Math.max(right, box.right)
          text += value
        }
        if (right > limit + 0.5) clipped.set(cell, text.replace(/\s+/g, ' ').trim())
      })
      cells.forEach((cell) => {
        const title = clipped.get(cell)
        if (title) cell.title = title
        else if (cell.hasAttribute('title')) cell.removeAttribute('title')
      })
    }
    markTruncated()
    // The web font lands after first paint and changes every text width, so a
    // cell measured before it arrives can look like it fits while it clips.
    let cancelled = false
    void document.fonts?.ready.then(() => {
      if (!cancelled) markTruncated()
    })
    return () => {
      cancelled = true
    }
  }, [sorted, current, size, totalWidth])

  /**
   * `empty` is the page's copy for "this collection has nothing in it". Once the
   * search box or a column filter is hiding rows, that copy is untrue: the rows
   * exist, they are just filtered out. Say which control hid them instead of
   * claiming the collection is empty.
   */
  const activeFilterCount = Object.keys(filters).length
  const hasQuery = query.trim().length > 0
  /**
   * `loading` with no rows yet is "we do not know", not "there is nothing".
   * The overlay still occupies the same container, but it says so honestly
   * instead of running the page's empty copy.
   */
  const showBusy = loading && rows.length === 0

  /**
   * The toolbar is a sibling, not a child, so React cannot hand it `loading`.
   * Publish the provisional state through the channel the toolbar subscribes
   * to, and release it on unmount: navigating away must not leave a "still
   * loading" label on a page whose grid has already settled.
   */
  useEffect(() => {
    publishGridPending(pendingOwner.current, showBusy)
    return () => publishGridPending(pendingOwner.current, false)
  }, [showBusy])

  const emptyMessage = (() => {
    if (visible.length !== 0 || rows.length === 0) return empty
    const causes: string[] = []
    if (hasQuery) causes.push('your search')
    if (activeFilterCount === 1) causes.push('the column filter')
    else if (activeFilterCount > 1) causes.push(`the ${activeFilterCount} column filters`)
    if (causes.length === 0) return empty
    return `No rows match ${causes.join(' and ')}`
  })()

  /**
   * A column menu is anchored to its funnel button, so closing it is a
   * keyboard journey back: the popup is unmounted and focus would otherwise be
   * dropped on <body>. Focus is therefore put back on the funnel explicitly
   * (the shared dialog hook also restores it on unmount; both target the same
   * element, so every close path - Escape, outside press, Apply/Clear - lands
   * in the same place).
   */
  const closeMenu = useCallback(() => {
    setMenu(null)
    menuTriggerRef.current?.focus?.()
  }, [])

  const openFilter = (column: NeoColumn<T>, element: HTMLButtonElement) => {
    const wrap = wrapRef.current?.getBoundingClientRect()
    const button = element.getBoundingClientRect()
    if (!wrap) return
    const width = 240
    const left = Math.max(8, Math.min(button.left - wrap.left - width + 24, wrap.width - width - 8))
    const sameColumn = menu?.id === column.id
    menuTriggerRef.current = element
    setDraft(filters[column.id] ?? '')
    setMenu(sameColumn ? null : { id: column.id, left, top: 49 })
    // Clicking the funnel again closes its own menu; keep focus on the funnel.
    if (sameColumn) element.focus()
  }

  const applyFilter = () => {
    if (!menu) return
    const value = draft.trim()
    setFilters((previous) => {
      const next = { ...previous }
      if (value) next[menu.id] = value
      else delete next[menu.id]
      return next
    })
    setPage(1)
    closeMenu()
  }

  const clearFilter = () => {
    if (!menu) return
    setFilters((previous) => {
      const next = { ...previous }
      delete next[menu.id]
      return next
    })
    setDraft('')
    setPage(1)
    closeMenu()
  }

  const toggleSort = (column: NeoColumn<T>) => {
    if (!column.sortValue) return
    setSort((previous) =>
      previous?.id === column.id
        ? previous.dir === 1
          ? { id: column.id, dir: -1 }
          : null
        : { id: column.id, dir: 1 },
    )
    setPage(1)
  }

  /**
   * One size, remembered for this table. The control renders this value and the
   * body slices with it, so they cannot drift apart.
   */
  const changeSize = (value: number) => {
    const next = normalisePageSize(value)
    sizeMemory.set(sizeKeyRef.current, next)
    setChosenSize(next)
    setPage(1)
  }

  const headerCellStyle = (column: NeoColumn<T>, index: number): CSSProperties => ({
    position: 'sticky',
    top: 0,
    left: column.pinLeft ? leftOffsets[column.id] : undefined,
    right: column.pinned ? rightOffsets[column.id] : undefined,
    zIndex: column.pinLeft || column.pinned ? 4 : 3,
    height: 48,
    padding: column.pinned && !columns[index - 1]?.pinned ? '0 16px 0 17px' : '0 16px',
    fontSize: 14,
    fontWeight: 500,
    lineHeight: 'normal',
    color: GRID_TEXT,
    backgroundColor: HEADER_BG,
    borderBottom: `1px solid ${HEADER_BORDER}`,
    /* Reference headers are always start-aligned, even over a right-aligned column. */
    textAlign: 'left',
    verticalAlign: 'middle',
    cursor: column.sortValue ? 'pointer' : 'default',
    userSelect: 'none',
    /* A sticky cell inside a scrollable viewport is promoted to its own composited
       layer, and Chromium then drops LCD text for that layer - the reference grid
       keeps its header in a separate non-scrolling viewport and stays ClearType.
       Forcing the layer explicitly keeps the subpixel antialiasing identical. */
    transform: 'translateZ(0)',
  })

  const bodyCellStyle = (column: NeoColumn<T>, index: number, rowBackground: string): CSSProperties => ({
    position: column.pinLeft || column.pinned ? 'sticky' : undefined,
    left: column.pinLeft ? leftOffsets[column.id] : undefined,
    right: column.pinned ? rightOffsets[column.id] : undefined,
    zIndex: column.pinLeft || column.pinned ? 2 : undefined,
    width: widths[index],
    height: rowHeight,
    padding: '1px 14px 0px 16px',
    fontSize: 14,
    fontWeight: 400,
    lineHeight: 1.5,
    verticalAlign: 'middle',
    color: GRID_TEXT,
    backgroundColor: column.pinLeft || column.pinned ? rowBackground : undefined,
    textAlign: column.align === 'right' ? 'right' : column.align === 'center' ? 'center' : 'left',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
    whiteSpace: 'nowrap',
    transition: 'background-color 0.12s linear',
  })

  return (
    <div
      ref={wrapRef}
      className="flex min-h-0 flex-1 flex-col rounded-lg border bg-white"
      style={{
        borderColor: BORDER,
        overflow: 'hidden',
        ...(height ? { height } : {}),
        ...(offsetTop ? { marginTop: offsetTop } : {}),
      }}
    >
      <div style={{ position: 'relative', flex: '1 1 auto', minHeight: 0 }}>
        <div style={{ height: '100%', overflow: 'auto' }}>
          <table
            role="grid"
            aria-label={label}
            aria-rowcount={sorted.length + 1}
            aria-colcount={columns.length}
            aria-busy={loading ? true : undefined}
            className="border-collapse"
            style={{
              tableLayout: 'fixed',
              width: '100%',
              minWidth: totalWidth,
              fontFamily: GRID_FONT,
              color: GRID_TEXT,
            }}
          >
            <colgroup>
              {columns.map((column, index) => (
                <col key={column.id} style={{ width: widths[index] }} />
              ))}
            </colgroup>
            <thead role="rowgroup">
              <tr role="row" aria-rowindex={1} className="text-left" style={{ fontWeight: 500 }}>
                {columns.map((column, index) => {
                  const isLast = index === columns.length - 1
                  const isSectionRight = column.pinLeft && !columns[index + 1]?.pinLeft
                  const isSectionLeft = column.pinned && !columns[index - 1]?.pinned
                  const sortedHere = sort?.id === column.id
                  return (
                    <th
                      key={column.id}
                      role="columnheader"
                      aria-colindex={index + 1}
                      aria-sort={
                        column.sortValue ? (sortedHere ? (sort!.dir === 1 ? 'ascending' : 'descending') : 'none') : undefined
                      }
                      className={column.sortValue ? 'cursor-pointer select-none' : ''}
                      tabIndex={column.sortValue ? 0 : undefined}
                      style={headerCellStyle(column, index)}
                      onMouseEnter={() => setHoverColumn(column.id)}
                      onMouseLeave={() => setHoverColumn((previous) => (previous === column.id ? null : previous))}
                      onClick={() => toggleSort(column)}
                      onKeyDown={(event) => {
                        // The funnel button lives inside the header cell: its own
                        // Enter/Space must not also toggle the sort.
                        if (event.target !== event.currentTarget) return
                        if (event.key !== 'Enter' && event.key !== ' ') return
                        event.preventDefault()
                        toggleSort(column)
                      }}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', height: '100%' }}>
                        <span
                          style={{
                            flex: '1 1 auto',
                            minWidth: 0,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                            position: 'relative',
                            top: 1,
                          }}
                        >
                          {column.header}
                        </span>
                        {column.sortValue && (sortedHere || hoverColumn === column.id) ? (
                          <span
                            aria-hidden="true"
                            style={{
                              flex: 'none',
                              width: 24,
                              height: 16,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                            }}
                          >
                            <SortGlyph direction={sortedHere ? (sort!.dir === 1 ? 'asc' : 'desc') : 'none'} />
                          </span>
                        ) : null}
                        {column.noFilter ? null : (
                          <button
                            type="button"
                            aria-label={`Filter ${column.header}`}
                            aria-expanded={menu?.id === column.id}
                            aria-haspopup="dialog"
                            onClick={(event) => {
                              event.stopPropagation()
                              openFilter(column, event.currentTarget)
                            }}
                            style={{
                              flex: 'none',
                              width: 16,
                              height: 16,
                              padding: 0,
                              margin: 0,
                              border: 'none',
                              background: 'transparent',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              cursor: 'pointer',
                              color: GRID_TEXT,
                            }}
                          >
                            <FilterGlyph />
                          </button>
                        )}
                      </span>
                      {/* ag-Grid column separator: a 2x14 bar inset 1px from the right edge. */}
                      {!isLast ? (
                        <span
                          aria-hidden="true"
                          style={{
                            position: 'absolute',
                            right: 1,
                            top: '50%',
                            transform: 'translateY(-50%)',
                            width: 2,
                            height: 14,
                            backgroundColor: HEADER_BORDER,
                          }}
                        />
                      ) : null}
                      {/* Pinned section boundary: the pinned-left block ends, the pinned-right begins. */}
                      {isSectionRight ? (
                        <span
                          aria-hidden="true"
                          style={{ position: 'absolute', right: 0, top: 0, bottom: 0, width: 1, backgroundColor: HEADER_BORDER }}
                        />
                      ) : null}
                      {isSectionLeft ? (
                        <span
                          aria-hidden="true"
                          style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: 1, backgroundColor: HEADER_BORDER }}
                        />
                      ) : null}
                    </th>
                  )
                })}
              </tr>
            </thead>
            <tbody role="rowgroup">
              {/* 1px spacer matching the ag-Grid header border + body offset. */}
              <tr role="row" aria-hidden="true">
                <td
                  colSpan={columns.length}
                  style={{ height: 1, padding: 0, border: 'none', lineHeight: 0, backgroundColor: '#ffffff' }}
                />
              </tr>
              {visible.map((row, rowIndex) => {
                const key = rowKey(row)
                const isSelected = selectedKey === key
                const isHovered = hoverKey === key
                const rowBackground = isSelected ? ROW_SELECTED : isHovered ? ROW_HOVER : '#ffffff'
                const activate = () => {
                  // Only a row that does something on activation may carry
                  // selection state. Read-only grids used to toggle a highlight
                  // on mouse click while exposing no keyboard path at all, and
                  // announced aria-selected on every row.
                  if (onRowClick) setSelectedKey((previous) => (previous === key ? null : key))
                  onRowClick?.(row)
                }
                return (
                  <tr
                    key={key}
                    role="row"
                    // Row 1 is the header; data rows continue across pages, so
                    // the index must include the pages already skipped.
                    aria-rowindex={(current - 1) * size + rowIndex + 2}
                    /* Only a grid whose rows actually carry selection state may
                       claim it. Read-only grids were each announcing
                       aria-selected="false" on every row. */
                    aria-selected={onRowClick ? isSelected : undefined}
                    // A row with a click handler is a real target (opening the
                    // vehicle/user detail), so it must also be reachable and
                    // activatable from the keyboard. Rows in read-only tables
                    // (operations history, report overlays) stay out of the tab
                    // order: a focus stop that does nothing is worse than none.
                    tabIndex={onRowClick ? 0 : undefined}
                    className={
                      onRowClick
                        ? 'cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[rgb(33,150,243)]'
                        : ''
                    }
                    style={{ borderBottom: `1px solid ${BORDER}`, backgroundColor: rowBackground }}
                    onMouseEnter={() => setHoverKey(key)}
                    onMouseLeave={() => setHoverKey((previous) => (previous === key ? null : previous))}
                    onClickCapture={(event) => {
                      // Swallow the second click of a double-click whose first
                      // press dismissed a dialog: the pointer is still over this
                      // row, but the user aimed at the button that just closed.
                      if (isClickThrough(event)) {
                        event.preventDefault()
                        event.stopPropagation()
                      }
                    }}
                    onClick={activate}
                    onKeyDown={(event) => {
                      // A cell can hold its own control (the /users row kebab).
                      // Enter/Space there belongs to that control, not the row.
                      if (event.target !== event.currentTarget) return
                      if (event.key !== 'Enter' && event.key !== ' ') return
                      event.preventDefault()
                      activate()
                    }}
                  >
                    {columns.map((column, index) => (
                      <td
                        key={column.id}
                        role="gridcell"
                        aria-colindex={index + 1}
                        style={bodyCellStyle(column, index, rowBackground)}
                      >
                        {column.cell(row)}
                        {column.pinLeft && !columns[index + 1]?.pinLeft ? (
                          <span
                            aria-hidden="true"
                            style={{
                              position: 'absolute',
                              right: 0,
                              top: 0,
                              bottom: 0,
                              width: 1,
                              backgroundColor: BORDER,
                            }}
                          />
                        ) : null}
                        {column.pinned && !columns[index - 1]?.pinned ? (
                          <span
                            aria-hidden="true"
                            style={{
                              position: 'absolute',
                              left: 0,
                              top: 0,
                              bottom: 0,
                              width: 1,
                              backgroundColor: BORDER,
                            }}
                          />
                        ) : null}
                      </td>
                    ))}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>

        {visible.length === 0 ? (
          <div
            role="presentation"
            className="ag-overlay"
            style={{
              position: 'absolute',
              inset: 0,
              display: 'flex',
              paddingTop: 48,
              zIndex: 2,
              pointerEvents: 'none',
            }}
          >
            <div
              className="ag-overlay-no-rows-wrapper"
              style={{ flex: '1 1 auto', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
            >
              <span
                className="ag-overlay-no-rows-center"
                style={{ fontFamily: GRID_FONT, fontSize: 14, fontWeight: 400, color: GRID_TEXT }}
              >
                {showBusy ? 'Loading rows…' : emptyMessage}
              </span>
            </div>
          </div>
        ) : null}

        {menu ? (
          <>
            <div style={{ position: 'fixed', inset: 0, zIndex: 20 }} onPointerDown={closeMenu} />
            <ColumnFilterDialog
              key={menu.id}
              left={menu.left}
              top={menu.top}
              draft={draft}
              onDraftChange={setDraft}
              onApply={applyFilter}
              onClear={clearFilter}
              onClose={closeMenu}
              opener={menuTriggerRef.current}
            />
          </>
        ) : null}
      </div>

      <div
        className="ag-paging-panel"
        style={{
          height: 42,
          flex: 'none',
          padding: '0 16px',
          gap: 32,
          borderTop: `1px solid ${LINE}`,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'flex-end',
          fontFamily: GRID_FONT,
          fontSize: 14,
          lineHeight: 'normal',
          color: GRID_TEXT,
          /* Sub-hundredth tracking puts the run on the reference's subpixel grid;
             without it every stem lands ~1/3 px off (measured on /users). */
          letterSpacing: '0.002px',
        }}
      >
        <span style={{ display: 'flex', alignItems: 'center', flex: 'none' }}>
          <span style={{ marginRight: 8 }}>Page Size:</span>
          <span style={{ position: 'relative', width: 50, height: 32, display: 'block' }}>
            <select
              aria-label="Page Size"
              value={size}
              onChange={(event) => changeSize(Number(event.target.value))}
              style={{
                appearance: 'none',
                WebkitAppearance: 'none',
                width: 50,
                height: 32,
                padding: '0 8px',
                border: `1px solid ${LINE}`,
                borderRadius: 5,
                backgroundColor: '#ffffff',
                fontFamily: GRID_FONT,
                fontSize: 14,
                color: GRID_TEXT,
                outline: 'none',
                boxSizing: 'border-box',
              }}
            >
              {Array.from(new Set([...PAGE_SIZE_CHOICES, size])).sort((a, b) => a - b).map((option) => (
                <option key={option} value={option}>
                  {option}
                </option>
              ))}
            </select>
            <span
              aria-hidden="true"
              style={{
                position: 'absolute',
                right: 8,
                top: 8,
                width: 16,
                height: 16,
                pointerEvents: 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <DownGlyph />
            </span>
          </span>
        </span>

        {/* With no rows the range and page counters have no honest value:
            `0 to 0 of 0` and `Page 0 of 0` claim a pagination state that does
            not exist. Say "No rows" instead - the same wording whether the
            collection is genuinely empty or a funnel/search hid every row - and
            neutralise the page counter. While the request is still in flight
            there is no collection to count yet, so it says that instead. */}
        {sorted.length === 0 ? (
          <span className="ag-paging-row-summary-panel" style={{ flex: 'none' }} role="status">
            {showBusy ? 'Loading…' : 'No rows'}
          </span>
        ) : (
          <span className="ag-paging-row-summary-panel" style={{ flex: 'none' }} role="status">
            <span style={{ fontWeight: 500 }}>{firstRow}</span> to{' '}
            <span style={{ fontWeight: 500 }}>{lastRow}</span> of{' '}
            <span style={{ fontWeight: 500 }}>{sorted.length}</span>
          </span>
        )}

        <div
          className="ag-paging-page-summary-panel"
          style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 'none' }}
        >
          <PagerButton disabled={current <= 1} onClick={() => setPage(1)} kind="first" />
          <PagerButton disabled={current <= 1} onClick={() => setPage(current - 1)} kind="prev" />
          {sorted.length === 0 ? (
            <span className="ag-paging-description" aria-hidden="true">
              —
            </span>
          ) : (
            <span className="ag-paging-description">
              Page <span style={{ fontWeight: 500 }}>{current}</span> of{' '}
              <span style={{ fontWeight: 500 }}>{pages}</span>
            </span>
          )}
          <PagerButton disabled={current >= pages} onClick={() => setPage(current + 1)} kind="next" />
          <PagerButton disabled={current >= pages} onClick={() => setPage(pages)} kind="last" />
        </div>
      </div>
    </div>
  )
}

const PAGER_LABELS: Record<'first' | 'prev' | 'next' | 'last', string> = {
  first: 'First page',
  prev: 'Previous page',
  next: 'Next page',
  last: 'Last page',
}

function PagerButton({
  disabled,
  onClick,
  kind,
}: {
  disabled: boolean
  onClick: () => void
  kind: 'first' | 'prev' | 'next' | 'last'
}) {
  const paths =
    kind === 'first'
      ? ['m17 18-6-6 6-6', 'M7 6v12']
      : kind === 'prev'
        ? ['m15 18-6-6 6-6']
        : kind === 'next'
          ? ['m9 18 6-6-6-6']
          : ['m7 18 6-6-6-6', 'M17 6v12']
  return (
    <button
      type="button"
      /* These are inert because of the page bounds, not stubs, so use the native
         attribute: an aria-disabled button stays in the tab order and Tab landed
         on four pager controls that could not do anything. */
      disabled={disabled}
      onClick={() => {
        if (!disabled) onClick()
      }}
      className={disabled ? 'ag-button ag-paging-button ag-disabled' : 'ag-button ag-paging-button'}
      style={{
        width: 16,
        height: 16,
        padding: 0,
        margin: 0,
        border: 'none',
        background: 'transparent',
        display: 'block',
        opacity: disabled ? 0.5 : 1,
        cursor: disabled ? 'default' : 'pointer',
        color: GRID_TEXT,
      }}
      aria-label={PAGER_LABELS[kind]}
    >
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" style={{ opacity: disabled ? 0.5 : 1 }}>
        {paths.map((path) => (
          <path key={path} d={path} vectorEffect="non-scaling-stroke" />
        ))}
      </svg>
    </button>
  )
}

export function RowKebab() {
  /* One clipPath per row: a fixed id made 20 duplicate `#kebab-clip`
     definitions on /users and 5 on /vehicles. useId() is React-unique, but its
     raw value contains ':' — legal in an id, unpleasant inside url(#…) — so the
     colons are stripped. */
  const clipId = `kebab-clip-${useId().replace(/:/g, '')}`
  return (
    <span style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 32, height: 32, margin: '0 auto' }}>
      <svg xmlns="http://www.w3.org/2000/svg" width="30" height="30" fill="none">
        <g clipPath={`url(#${clipId})`} opacity="0.6">
          <path
            fill="#000"
            stroke="#FFFF00"
            d="m9.672 15.251.49-.097-.49.097a1.476 1.476 0 1 0 2.896-.576 1.476 1.476 0 0 0-2.896.576Zm.22-14.39a1.477 1.477 0 1 0 2.456 1.641A1.477 1.477 0 0 0 9.893.862Zm1.228 5.985a1.477 1.477 0 1 0 0 2.953 1.477 1.477 0 0 0 0-2.953Z"
          />
        </g>
        <defs>
          <clipPath id={clipId}>
            <path fill="#fff" d="M.738 0H21v18.375H.738z" />
          </clipPath>
        </defs>
      </svg>
    </span>
  )
}

function FilterGlyph() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3 6h18" vectorEffect="non-scaling-stroke" />
      <path d="M7 12h10" vectorEffect="non-scaling-stroke" />
      <path d="M10 18h4" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

function SortGlyph({ direction }: { direction: 'asc' | 'desc' | 'none' }) {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      {direction === 'asc' ? (
        <>
          <path d="m5 12 7-7 7 7" vectorEffect="non-scaling-stroke" />
          <path d="M12 19V5" vectorEffect="non-scaling-stroke" />
        </>
      ) : direction === 'desc' ? (
        <>
          <path d="M12 5v14" vectorEffect="non-scaling-stroke" />
          <path d="m19 12-7 7-7-7" vectorEffect="non-scaling-stroke" />
        </>
      ) : (
        <>
          <path d="m7 15 5 5 5-5" vectorEffect="non-scaling-stroke" />
          <path d="m7 9 5-5 5 5" vectorEffect="non-scaling-stroke" />
        </>
      )}
    </svg>
  )
}

function DownGlyph() {
  return (
    <svg width="16" height="16" viewBox="0 0 32 32" fill="currentColor">
      <path d="M7.334 10.667 16 21.334l8.667-10.667H7.334Z" />
    </svg>
  )
}
