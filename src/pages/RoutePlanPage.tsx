import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react'
import { useNavigate } from 'react-router-dom'
import { NeoTable, type NeoColumn } from '@/components/NeoTable'
import { useApiFailure } from '@/components/apiFailure'
import { SearchGlyph, EXPORT_EMPTY_REASON, EXPORT_FAILED_REASON } from '@/components/NeoSearch'
import { currentTableExport, downloadTableCsv, reportFilename } from '@/components/tableExport'
import { useDialogA11y } from '@/pages/users/useDialogA11y'
import { isDegradedApiPayload } from '@/api/fallbacks'
import { useRoutes, type RouteRow } from '@/api/data'

const ACTIVE_ROUTES_CSV = reportFilename('Route Plan', 'Active Routes')

/** Stable ids that tie the planner's tab buttons to the panel they swap. */
const ROUTE_PLAN_PANEL_ID = 'routeplan-panel'
const routePlanTabId = (id: 'active' | 'plan') => `routeplan-tab-${id}`

function clock(ms?: number): string {
  if (!ms) return '—'
  return new Date(ms).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true })
}

function km(metres?: number): string {
  if (!metres) return '—'
  return `${(metres / 1000).toFixed(2)} kms`
}

/** Duration between the captured start/end timestamps, e.g. `1 hr 18 min`. */
function duration(ms?: number): string {
  if (!ms || ms < 0) return '—'
  const minutes = Math.round(ms / 60000)
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return hours ? `${hours} hr ${rest} min` : `${rest} min`
}

/** `tripType` is captured as 0 = morning/pickup, 1 = evening/drop. */
function tripLabel(tripType?: number): string {
  if (tripType === 0) return 'Pickup'
  if (tripType === 1) return 'Drop'
  return '—'
}

function numberOr(value: unknown): string {
  return typeof value === 'number' && Number.isFinite(value) ? String(value) : '—'
}

function numeric(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : -1
}

interface ExtraColumn {
  id: string
  header: string
  cell: (row: RouteRow) => ReactNode
  sortValue: (row: RouteRow) => string | number
  filterText: (row: RouteRow) => string
}

/**
 * Columns the API captures but the reference table hides by default. They are
 * only rendered when revealed through "View Columns", so the default grid keeps
 * the reference's seven columns.
 */
const EXTRA_COLUMNS: ExtraColumn[] = [
  {
    id: 'tripType',
    header: 'TRIP TYPE',
    cell: (r) => tripLabel(r.tripType),
    sortValue: (r) => numeric(r.tripType),
    filterText: (r) => tripLabel(r.tripType),
  },
  {
    id: 'activeOnDays',
    header: 'ACTIVE ON DAYS',
    cell: (r) => (typeof r.activeOnDays === 'string' ? r.activeOnDays : '—'),
    sortValue: (r) => (typeof r.activeOnDays === 'string' ? r.activeOnDays : ''),
    filterText: (r) => (typeof r.activeOnDays === 'string' ? r.activeOnDays : ''),
  },
  {
    id: 'maleUsers',
    header: 'MALE USERS',
    cell: (r) => numberOr(r.maleUsers),
    sortValue: (r) => numeric(r.maleUsers),
    filterText: (r) => numberOr(r.maleUsers),
  },
  {
    id: 'femaleUsers',
    header: 'FEMALE USERS',
    cell: (r) => numberOr(r.femaleUsers),
    sortValue: (r) => numeric(r.femaleUsers),
    filterText: (r) => numberOr(r.femaleUsers),
  },
  {
    id: 'requestedLeave',
    header: 'REQUESTED LEAVE',
    cell: (r) => numberOr(r.requestedLeave),
    sortValue: (r) => numeric(r.requestedLeave),
    filterText: (r) => numberOr(r.requestedLeave),
  },
]

const DEFAULT_EXTRAS: Record<string, boolean> = Object.fromEntries(EXTRA_COLUMNS.map((column) => [column.id, false]))

interface LocalPlan {
  name: string
  type: string
}

const PLAN_STORAGE_KEY = 'routeplan-local-plans'

/**
 * Plans are created in the browser only — the captured API exposes no create or
 * delete endpoint (`GET_api_routePlans_list.json` is empty). Keeping them in
 * sessionStorage means a plan is not silently lost when the user leaves the
 * page, while still resetting with the browser session.
 */
function readStoredPlans(): LocalPlan[] {
  try {
    const raw = window.sessionStorage.getItem(PLAN_STORAGE_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter((item): item is LocalPlan => {
      if (typeof item !== 'object' || item === null) return false
      const candidate = item as { name?: unknown; type?: unknown }
      return typeof candidate.name === 'string' && typeof candidate.type === 'string'
    })
  } catch {
    return []
  }
}

interface KpiCard {
  id: 'pickup' | 'drop' | 'efficiency'
  title: string
  subtitle: string
  tone: string
  icon: string
  value?: string
  stats: Array<[string, string]>
}

interface RowActionsProps {
  row: RouteRow
  onDetails: (row: RouteRow) => void
  onOpenMap: (row: RouteRow) => void
  onCopyName: (row: RouteRow) => void
}

const ROW_ACTION_LABELS = ['Route details', 'View on map', 'Copy route name'] as const

/**
 * Kebab menu for a single route. The menu is rendered `fixed` so the table's
 * scroll container cannot clip it, and it closes on Escape, outside click,
 * scroll and resize.
 *
 * Keyboard contract (same as the /users row menu): opening focuses item one,
 * arrows/Home/End move with a roving tabIndex, Enter/Space activate, Escape
 * returns to the trigger, and Tab closes without trapping.
 */
function RowActions({ row, onDetails, onOpenMap, onCopyName }: RowActionsProps) {
  const [open, setOpen] = useState(false)
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null)
  const [activeIndex, setActiveIndex] = useState(0)
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const menuRef = useRef<HTMLDivElement | null>(null)
  const itemRefs = useRef<Array<HTMLButtonElement | null>>([])

  const itemCount = ROW_ACTION_LABELS.length

  // `preventScroll` matters here: the popover is fixed-positioned but still a
  // DOM child of the table's scroll container, so a plain focus() can scroll
  // that container, and the scroll listener below would close the menu it was
  // just opened for.
  const focusItem = (index: number) => {
    const next = ((index % itemCount) + itemCount) % itemCount
    setActiveIndex(next)
    itemRefs.current[next]?.focus({ preventScroll: true })
  }

  const close = (restoreFocus: boolean) => {
    setOpen(false)
    if (restoreFocus) triggerRef.current?.focus({ preventScroll: true })
  }

  const openMenu = (index: number) => {
    const rect = triggerRef.current?.getBoundingClientRect()
    if (!rect) return
    const width = 184
    const height = 132
    const left = Math.min(rect.right - width, window.innerWidth - width - 8)
    const top = Math.min(rect.bottom + 4, window.innerHeight - height - 8)
    setPosition({ top, left: Math.max(8, left) })
    setActiveIndex(index)
    setOpen(true)
  }

  const toggle = () => {
    if (open) {
      setOpen(false)
      return
    }
    openMenu(0)
  }

  const runItem = (index: number) => {
    if (index === 0) onDetails(row)
    else if (index === 1) onOpenMap(row)
    else onCopyName(row)
  }

  // Hand focus back to the trigger before the item handler runs: activation
  // unmounts the focused item, and the row dialog that "Route details" opens
  // restores focus to whatever was focused when it mounted.
  const activate = (index: number) => {
    triggerRef.current?.focus({ preventScroll: true })
    setOpen(false)
    runItem(index)
  }

  // Autofocus the first item, like the /users menu. Reading `activeIndex` here
  // also covers opening straight onto the last item with ArrowUp.
  useEffect(() => {
    if (!open) return
    itemRefs.current[activeIndex]?.focus({ preventScroll: true })
  }, [open, activeIndex])

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target
      if (!(target instanceof Node)) return
      if (triggerRef.current?.contains(target) || menuRef.current?.contains(target)) return
      setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setOpen(false)
      triggerRef.current?.focus()
    }
    const onScroll = () => setOpen(false)
    document.addEventListener('pointerdown', onPointerDown)
    document.addEventListener('keydown', onKey)
    window.addEventListener('scroll', onScroll, true)
    window.addEventListener('resize', onScroll)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', onScroll, true)
      window.removeEventListener('resize', onScroll)
    }
  }, [open])

  const onMenuKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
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
        focusItem(itemCount - 1)
        return
      case 'Enter':
      case ' ':
        // A native button would also fire a click for these keys; taking over
        // here keeps activation to exactly one call.
        event.preventDefault()
        activate(activeIndex)
        return
      case 'Escape':
        event.preventDefault()
        // The document-level listener above also restores focus; stopping the
        // event keeps the two handlers from disagreeing about the target.
        event.stopPropagation()
        close(true)
        return
      case 'Tab':
        // Non-modal: close, hand focus back to the trigger, then let the
        // browser continue the Tab from there.
        close(true)
        return
      default:
        return
    }
  }

  // ArrowDown/ArrowUp on the trigger is the standard way into a menu. Without
  // preventDefault the key scrolls the table, and the scroll listener below
  // dismisses the popover the key was meant to enter.
  const onTriggerKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp' && event.key !== 'Home' && event.key !== 'End') {
      return
    }
    event.preventDefault()
    const index =
      event.key === 'ArrowDown' ? 0 : event.key === 'ArrowUp' ? itemCount - 1 : event.key === 'Home' ? 0 : itemCount - 1
    if (open) focusItem(index)
    else openMenu(index)
  }

  const activateItem = (index: number) => () => activate(index)

  return (
    <div className="flex items-center justify-center" onClick={(event) => event.stopPropagation()}>
      <button
        ref={triggerRef}
        type="button"
        aria-label={`Actions for ${row.routeName}`}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={toggle}
        onKeyDown={onTriggerKeyDown}
        className="flex h-6 w-6 items-center justify-center rounded text-gray-500 transition-colors hover:bg-gray-100 hover:text-black"
      >
        <svg width="14" height="14" viewBox="0 0 14 14" fill="currentColor" aria-hidden="true">
          <circle cx="7" cy="2.5" r="1.4" />
          <circle cx="7" cy="7" r="1.4" />
          <circle cx="7" cy="11.5" r="1.4" />
        </svg>
      </button>
      {open && position ? (
        <div
          ref={menuRef}
          role="menu"
          aria-label={`Actions for ${row.routeName}`}
          onKeyDown={onMenuKeyDown}
          className="w-[184px] rounded-md border bg-white py-1 text-left text-sm shadow-lg"
          style={{ position: 'fixed', top: position.top, left: position.left, zIndex: 60 }}
        >
          {ROW_ACTION_LABELS.map((label, index) => (
            <button
              key={label}
              ref={(element) => {
                itemRefs.current[index] = element
              }}
              type="button"
              role="menuitem"
              tabIndex={index === activeIndex ? 0 : -1}
              onClick={activateItem(index)}
              onFocus={() => setActiveIndex(index)}
              className="flex w-full items-center px-3 py-1.5 text-left transition-colors hover:bg-gray-100"
            >
              {label}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  )
}

interface ModalShellProps {
  label: string
  maxWidth: number
  onClose: () => void
  /**
   * Selector for the control the dialog wants focused on open. Without it the
   * close button wins by DOM order, which is wrong for a form whose only
   * required field sits below the header.
   */
  initialFocus?: string
  children: ReactNode
}

/**
 * Scrim + dialog surface for the three modals on this page.
 *
 * Mounted only while its dialog is open, so `useDialogA11y`'s trap and
 * opener-restore effect runs on open rather than on page mount (the hooks
 * cannot live in the page component: it stays mounted with every dialog
 * closed, and its effect would then focus nothing and never run again).
 */
function ModalShell({ label, maxWidth, onClose, initialFocus, children }: ModalShellProps) {
  const surfaceRef = useDialogA11y<HTMLDivElement>(onClose, null, initialFocus)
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
        aria-label={label}
        className="flex w-full flex-col rounded-lg border bg-white shadow-lg"
        style={{ maxWidth, maxHeight: '85vh' }}
        onClick={(event) => event.stopPropagation()}
      >
        {children}
      </div>
    </div>
  )
}

export default function RoutePlanPage() {
  const [tab, setTab] = useState<'active' | 'plan'>('active')
  const [query, setQuery] = useState('')
  const [density, setDensity] = useState<'default' | 'compact'>('default')
  const [planOpen, setPlanOpen] = useState(false)
  const [planName, setPlanName] = useState('')
  const planNameRef = useRef<HTMLInputElement | null>(null)
  /* The dialog opens with focus on "Plan name" rather than the close button:
     the selector is handed to ModalShell (`initialFocus`), because the shell's
     focus effect runs after this component's and would otherwise win. */
  const [planType, setPlanType] = useState('Pickup')
  const [planError, setPlanError] = useState('')
  const [plans, setPlans] = useState<LocalPlan[]>(readStoredPlans)
  const lastRemoveAtRef = useRef(0)
  const [toast, setToast] = useState('')
  /** KPI drill-down: 0 = pickup, 1 = drop, null = whole grid. */
  const [tripFilter, setTripFilter] = useState<0 | 1 | null>(null)
  const [efficiencyOpen, setEfficiencyOpen] = useState(false)
  const [detailRoute, setDetailRoute] = useState<RouteRow | null>(null)
  const [visibleExtras, setVisibleExtras] = useState<Record<string, boolean>>({ ...DEFAULT_EXTRAS })
  const [columnsOpen, setColumnsOpen] = useState(false)
  /**
   * What the grid is actually showing after the search box and column funnels.
   * Only NeoTable can know that, so it reports the count back and the subtitle
   * below counts the same collection instead of the raw endpoint payload.
   */
  const [visibleRouteCount, setVisibleRouteCount] = useState<number | null>(null)
  /* Same contract as the users/vehicles toolbars: a search that leaves zero
     rows must disarm the export before the click, not just toast after it. */
  const gridEmpty = visibleRouteCount === 0
  const columnsTriggerRef = useRef<HTMLButtonElement | null>(null)
  const columnsPanelRef = useRef<HTMLDivElement | null>(null)
  const navigate = useNavigate()
  const { data, isLoading } = useRoutes()
  /** True when the served payload is the tagged degraded fallback, not a real empty list. */
  const listFailed = isDegradedApiPayload(data)
  const rows = data?.reportData ?? []
  const summary = data?.summary
  /**
   * A failed `/api/routes/list` resolves a tagged *empty* fallback with
   * `status: 'success'`, so every count below would settle on `0`. Nothing here
   * may present that failure as a measured zero: while the rows are empty and a
   * request on this screen is failing, the counts print `—` instead.
   */
  const { failing } = useApiFailure()
  const routesUnavailable = failing && rows.length === 0

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(''), 2400)
    return () => clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    try {
      window.sessionStorage.setItem(PLAN_STORAGE_KEY, JSON.stringify(plans))
    } catch {
      // Storage can be unavailable (private mode/quota); plans still work in memory.
    }
  }, [plans])

  const closeColumns = useCallback(() => {
    setColumnsOpen(false)
    columnsTriggerRef.current?.focus?.()
  }, [])

  useEffect(() => {
    if (!columnsOpen) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') closeColumns()
    }
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target
      if (!(target instanceof Node)) return
      if (columnsTriggerRef.current?.contains(target) || columnsPanelRef.current?.contains(target)) return
      setColumnsOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('pointerdown', onPointerDown)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('pointerdown', onPointerDown)
    }
  }, [columnsOpen, closeColumns])

  const gridRows = useMemo(
    () => (tripFilter === null ? rows : rows.filter((row) => row.tripType === tripFilter)),
    [rows, tripFilter],
  )

  /**
   * A failed load is not a count of zero: the fallback payload is empty, so
   * printing `0` would claim there are no routes while the grid below says the
   * request failed. In flight it is still unknown, after a failure it stays
   * unknown, and only a settled success may print a number.
   */
  const totalRoutesLabel = isLoading
    ? 'Total Routes : loading…'
    : routesUnavailable
      ? 'Total Routes : —'
      : `Total Routes : ${visibleRouteCount ?? gridRows.length}`

  /**
   * Derived from the same captured rows the grid renders, so the efficiency
   * drill-down can never disagree with the table.
   */
  const efficiencyStats = useMemo(() => {
    const pickupRows = rows.filter((row) => row.tripType === 0)
    const dropRows = rows.filter((row) => row.tripType === 1)
    const byDistance = [...rows].sort((a, b) => (b.totalDistance ?? 0) - (a.totalDistance ?? 0))
    return {
      pickupCount: pickupRows.length,
      dropCount: dropRows.length,
      longest: byDistance.length ? byDistance[0] : undefined,
      shortest: byDistance.length ? byDistance[byDistance.length - 1] : undefined,
    }
  }, [rows])

  const openPlanDialog = () => {
    setPlanName('')
    setPlanType('Pickup')
    setPlanError('')
    setPlanOpen(true)
  }

  /**
   * Remove by name, not by render index. A double-click used to delete two
   * plans: the first click removed a row, the list re-flowed, and the second
   * click landed on whichever Remove button had moved under the cursor. The
   * 400 ms lock swallows that second click while leaving deliberate removals
   * of different plans possible.
   */
  const removePlan = (name: string) => {
    const now = Date.now()
    if (now - lastRemoveAtRef.current < 400) return
    lastRemoveAtRef.current = now
    setPlans((prev) => prev.filter((plan) => plan.name !== name))
    setToast(`Route plan “${name}” removed for this visit — saved plans live in this browser only`)
  }

  const createPlan = () => {
    const name = planName.trim()
    if (!name) return
    if (plans.some((plan) => plan.name.toLowerCase() === name.toLowerCase())) {
      setPlanError(`A plan named “${name}” already exists.`)
      /* A rejected submit must hand focus to the field it is about; the
         message was announced while the caret stayed on Create. */
      planNameRef.current?.focus()
      return
    }
    setPlans((prev) => [...prev, { name, type: planType }])
    setPlanError('')
    setPlanOpen(false)
    // Name the real scope: the plan is written to sessionStorage only.
    setToast("Route plan created for this visit — saved in this tab's session storage, not on a server")
  }

  const showRouteDetails = useCallback((row: RouteRow) => setDetailRoute(row), [])
  const openRouteOnMap = useCallback(
    (row: RouteRow) => navigate(`/routeplan/view-on-map?route=${encodeURIComponent(row.routeId)}`),
    [navigate],
  )
  const copyRouteName = useCallback(async (row: RouteRow) => {
    try {
      await navigator.clipboard.writeText(row.routeName)
      setToast(`Copied ${row.routeName}`)
    } catch {
      setToast('Clipboard is not available in this browser')
    }
  }, [])

  const columns = useMemo<NeoColumn<RouteRow>[]>(
    () => [
      {
        id: 'vehicle',
        header: 'VEHICLE NAME',
        cell: (r) => r.vehicleName || '—',
        sortValue: (r) => r.vehicleName ?? '',
        filterText: (r) => r.vehicleName ?? '',
      },
      {
        id: 'route',
        header: 'ROUTE NAME',
        cell: (r) => r.routeName || '—',
        sortValue: (r) => r.routeName ?? '',
        filterText: (r) => r.routeName ?? '',
      },
      {
        id: 'users',
        header: 'USERS',
        cell: (r) => r.users ?? '—',
        sortValue: (r) => r.users ?? 0,
        filterText: (r) => String(r.users ?? ''),
      },
      {
        id: 'stops',
        header: 'STOPS',
        cell: (r) => r.stops ?? '—',
        sortValue: (r) => r.stops ?? 0,
        filterText: (r) => String(r.stops ?? ''),
      },
      {
        id: 'distance',
        header: 'DISTANCE',
        cell: (r) => km(r.totalDistance),
        sortValue: (r) => r.totalDistance ?? 0,
        filterText: (r) => km(r.totalDistance),
      },
      {
        id: 'start',
        header: 'START TIME',
        cell: (r) => clock(r.startTime),
        sortValue: (r) => r.startTime ?? 0,
        filterText: (r) => clock(r.startTime),
      },
      {
        id: 'end',
        header: 'END TIME',
        width: 120.8,
        cell: (r) => (
          <span className="relative flex w-full items-center justify-between gap-1">
            <span>{clock(r.endTime)}</span>
            <RowActions
              row={r}
              onDetails={showRouteDetails}
              onOpenMap={openRouteOnMap}
              onCopyName={copyRouteName}
            />
          </span>
        ),
        sortValue: (r) => r.endTime ?? 0,
        filterText: (r) => clock(r.endTime),
      },
      ...EXTRA_COLUMNS.filter((column) => visibleExtras[column.id]).map<NeoColumn<RouteRow>>((column) => ({
        id: column.id,
        header: column.header,
        cell: column.cell,
        sortValue: column.sortValue,
        filterText: column.filterText,
      })),
    ],
    [visibleExtras, showRouteDetails, openRouteOnMap, copyRouteName],
  )

  const download = () => {
    // A zero-row grid has two meanings. If the request itself failed, writing
    // "No rows to export" blames the filters for an outage; name the failure
    // instead, like the other table pages do.
    if (listFailed) {
      setToast('Cannot export routes: the routes request failed. Retry, then export.')
      return
    }
    // NeoTable publishes the view it is actually rendering (post-search,
    // post-funnel, post-sort). Export that instead of rebuilding the rows here:
    // the old hand-rolled path ignored the column funnels, so filtering to two
    // routes still wrote all eleven.
    const view = currentTableExport()
    if (!view || view.rows.length === 0) {
      setToast('No rows to export')
      return
    }
    downloadTableCsv(view, ACTIVE_ROUTES_CSV)
    setToast(`Exported ${view.rows.length} route(s)`)
  }

  /* The capture's `avgTimeEfficiency` is a percentage (78), not minutes. Read
     as a duration it claimed "1 hr 18 min" for routes that average 1 hr 58
     min, so the mean is recomputed from the two clocks on each row. */
  const avgDurationMs = useMemo(() => {
    const spans = rows
      .map((row) =>
        typeof row.startTime === 'number' && typeof row.endTime === 'number'
          ? row.endTime - row.startTime
          : null,
      )
      .filter((span): span is number => span !== null && span > 0)
    if (!spans.length) return null
    return spans.reduce((total, span) => total + span, 0) / spans.length
  }, [rows])

  const kpiCards = useMemo<KpiCard[]>(() => {
    const pickup = summary?.pickup
    const drop = summary?.drop
    const efficiency = summary?.routeEfficiency
    const pickupDerived = rows.filter((row) => row.tripType === 0).length
    const dropDerived = rows.filter((row) => row.tripType === 1).length
    /**
     * While the route request is in flight the tiles must not assert a measured
     * zero: `pickup?.routes ?? pickupDerived` yields "0" and the `—` fallbacks
     * fire, which the settled page then contradicts (5 pickup / 6 drop, 25.51 km).
     */
    const figure = (value?: number) =>
      isLoading ? '…' : routesUnavailable ? '—' : typeof value === 'number' ? String(value) : '—'
    /**
     * A failed request still resolves the empty fallback, so `pickupDerived` and
     * `dropDerived` are `0` while the data is unknown. Print `—` in that state
     * rather than a settled zero, exactly like the subtitle above the table.
     */
    const routeCount = (value: number) =>
      isLoading ? '…' : routesUnavailable ? '—' : String(value)
    return [
      {
        id: 'pickup',
        title: 'Pickup Routes',
        subtitle: 'Morning transportation',
        tone: 'bg-green-100',
        icon: '/icons/routePlan/pickupBus.svg',
        value: routeCount(pickup?.routes ?? pickupDerived),
        stats: [
          ['Boarding Points', figure(pickup?.boardingPoints)],
          ['Users Mapped', figure(pickup?.studentMapped)],
        ],
      },
      {
        id: 'drop',
        title: 'Drop Routes',
        subtitle: 'Afternoon/Evening transportation',
        tone: 'bg-orange-100',
        icon: '/icons/routePlan/dropBus.svg',
        value: routeCount(drop?.routes ?? dropDerived),
        stats: [
          ['Boarding Points', figure(drop?.boardingPoints)],
          ['Users Mapped', figure(drop?.studentMapped)],
        ],
      },
      {
        id: 'efficiency',
        title: 'Route Efficiency',
        subtitle: 'Performance metrics',
        tone: 'bg-blue-100',
        icon: '/icons/routePlan/routeEfficincy.svg',
        stats: [
          [
            'Avg Route Distance',
            isLoading ? '…' : routesUnavailable ? '—' : km(efficiency?.routeDistanceEfficiency),
          ],
          [
            'Avg Duration',
            isLoading
              ? '…'
              : routesUnavailable
                ? '—'
                : avgDurationMs !== null
                  ? duration(avgDurationMs)
                  : '—',
          ],
        ],
      },
    ]
  }, [isLoading, routesUnavailable, rows, summary])

  const activeFilterLabel = tripFilter === null ? '' : tripLabel(tripFilter)


  // The reference puts this box in a fixed `h-[calc(100vh-63px)]` frame, so its
  // `py-4` bottom padding is clipped and never appears in the scroll range.
  // Keeping only the top padding reproduces the reference's 1223.4px content
  // height; `py-4` here would add a phantom 16px strip past the last row.
  return (
    <div className="flex w-full flex-col gap-4 px-10 pt-4" style={{ minHeight: 'calc(100vh - 63px)' }}>
      <div className="flex flex-col">
        <div className="flex-row px-3">
          <h2 className="text-2xl">Route Planner &amp; Optimizer</h2>
        </div>
        <p className="px-3 text-sm text-gray-400">Manage and optimize your transportation routes</p>
      </div>

      <div className="flex-row rounded-lg border bg-white p-2 shadow-md">
        <div className="flex flex-col">
          {/* Tabs */}
          <div className="inline-flex">
            <div
              role="tablist"
              aria-label="Route planning views"
              className="flex h-fit items-center gap-2 rounded-none bg-transparent p-1"
            >
              {(['active', 'plan'] as const).map((id) => {
                const selected = tab === id
                return (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    id={routePlanTabId(id)}
                    aria-selected={selected}
                    aria-controls={ROUTE_PLAN_PANEL_ID}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => setTab(id)}
                    onKeyDown={(event) => {
                      const keys = ['ArrowLeft', 'ArrowRight', 'Home', 'End']
                      if (!keys.includes(event.key)) return
                      event.preventDefault()
                      const tabs = Array.from(
                        event.currentTarget.parentElement?.querySelectorAll<HTMLButtonElement>('[role="tab"]') ?? [],
                      )
                      if (tabs.length === 0) return
                      const current = tabs.indexOf(event.currentTarget)
                      const nextIndex =
                        event.key === 'Home'
                          ? 0
                          : event.key === 'End'
                            ? tabs.length - 1
                            : (current + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length
                      tabs[nextIndex]?.focus()
                      setTab(nextIndex === 0 ? 'active' : 'plan')
                    }}
                    className={`relative flex h-8 w-full items-center justify-center rounded-none px-3 text-small ${
                      selected ? 'text-primary' : 'text-default-500'
                    }`}
                  >
                    {selected ? (
                      <span
                        className="absolute bottom-0 z-0 bg-primary"
                        style={{ height: 2, width: '80%' }}
                      />
                    ) : null}
                    <span className="relative z-10 whitespace-nowrap">
                      {id === 'active' ? 'Active Routes' : 'Plan & Optimize'}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>

          <div
            id={ROUTE_PLAN_PANEL_ID}
            role="tabpanel"
            aria-labelledby={routePlanTabId(tab)}
            className="px-1 py-3"
          >
            {tab === 'plan' ? (
              <div className="flex flex-col gap-3 p-2">
                <div className="flex items-center justify-between">
                  <h3 className="text-xl">Route Plans</h3>
                  <button
                    type="button"
                    onClick={openPlanDialog}
                    className="rounded-small bg-neo-black px-3 py-1 text-tiny text-neo-white transition-opacity hover:opacity-80"
                  >
                    Create New Plan
                  </button>
                </div>
                {/* Standing disclosure: the plan list has no server-side backing. */}
                <p className="text-xs text-gray-500">
                  Saved plans are kept in this browser&rsquo;s session storage and are not sent to a server.
                </p>
                {plans.length === 0 ? (
                  <div
                  className="flex flex-col items-center justify-center rounded-xl border border-dashed border-default-200"
                  style={{ paddingTop: 64, paddingBottom: 64 }}
                >
                    <p className="text-base font-semibold">No route plans yet</p>
                    <p className="mt-1 text-sm text-gray-500">
                      Create a plan to group stops and optimise the order automatically.
                    </p>
                    <button
                      type="button"
                      onClick={openPlanDialog}
                      className="mt-3 rounded-small border border-black px-3 py-1 text-tiny transition-colors hover:bg-black hover:text-white"
                    >
                      Create New Plan
                    </button>
                  </div>
                ) : (
                  <ul className="flex flex-col gap-2">
                    {plans.map((plan, index) => (
                      <li
                        key={`${plan.name}-${index}`}
                        className="flex items-center justify-between rounded-xl border bg-white p-3 text-sm"
                      >
                        <span className="flex flex-col">
                          <span className="font-semibold">{plan.name}</span>
                          <span className="text-xs text-gray-500">{plan.type} route plan</span>
                        </span>
                        <button
                          type="button"
                          aria-label={`Remove ${plan.name}`}
                          onClick={() => removePlan(plan.name)}
                          className="rounded px-2 py-1 text-xs text-gray-500 transition-opacity hover:opacity-80"
                        >
                          Remove
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            ) : (
            <div className="flex flex-col gap-4">
              <div className="flex-1 p-2">
                <div className="flex w-full flex-col gap-2">
                  <div className="flex items-center justify-between">
                    <div className="flex gap-2">
                      <div className="text-xl" />
                    </div>
                    <div className="flex items-center justify-between" />
                  </div>

                  {/* KPI cards — each one drills the grid or opens the captured metrics. */}
                  {/* Three KPI tiles in the 1440 capture; below `sm` they stack,
                      because a 3-up column is ~85px wide there and the tile's
                      "Route Efficiency" label is wider than that. */}
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                    {kpiCards.map((card) => {
                      const on =
                        card.id === 'efficiency'
                          ? efficiencyOpen
                          : tripFilter === (card.id === 'pickup' ? 0 : 1)
                      const onActivate = () => {
                        if (card.id === 'efficiency') {
                          setEfficiencyOpen((prev) => !prev)
                          return
                        }
                        const next = card.id === 'pickup' ? 0 : 1
                        setTripFilter((prev) => (prev === next ? null : next))
                      }
                      return (
                        <button
                          key={card.id}
                          type="button"
                          aria-pressed={on}
                          aria-label={
                            card.id === 'efficiency'
                              ? 'Show route efficiency details'
                              : `Filter routes by ${card.title}`
                          }
                          onClick={onActivate}
                          className="flex cursor-pointer flex-col rounded-xl border bg-white p-4 text-left shadow-sm transition hover:shadow-md"
                          style={
                            on
                              ? { borderColor: '#11181c', boxShadow: '0 0 0 1px #11181c' }
                              : undefined
                          }
                        >
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-4">
                              <div className={`rounded-full p-3 shadow-sm ${card.tone}`}>
                                <img alt="Bus" width={25} height={25} src={card.icon} />
                              </div>
                              <div className="flex flex-col">
                                <p className="text-base font-bold">{card.title}</p>
                                <p className="text-sm text-gray-500">{card.subtitle}</p>
                              </div>
                            </div>
                            {card.value ? <p className="text-2xl font-bold">{card.value}</p> : null}
                          </div>
                          <div className="mt-2 flex items-center justify-center gap-8 border p-3">
                            {card.stats.map(([label, value]) => (
                              <div key={label} className="flex flex-col items-center">
                                <p className="text-lg font-bold">{value}</p>
                                <p className="text-sm text-gray-500">{label}</p>
                              </div>
                            ))}
                          </div>
                        </button>
                      )
                    })}
                  </div>

                  <button
                    type="button"
                    onClick={() => navigate('/routeplan/view-on-map')}
                    className="mx-5 mt-2 inline-flex h-8 items-center justify-center gap-2 self-end rounded-small bg-neo-black px-3 text-tiny text-neo-white"
                  >
                    <svg
                      width="22"
                      height="22"
                      viewBox="0 0 22 22"
                      fill="none"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path
                        d="M13.733 10.1583C13.7493 10.18 13.7647 10.2035 13.7774 10.2288C14.1718 10.855 14.5816 11.4586 14.9616 12.018C14.9779 12.0379 14.9915 12.0586 15.006 12.083C15.2172 12.3957 15.4203 12.693 15.6116 12.9821C15.6561 13.0499 15.7132 13.1023 15.7776 13.1366C15.8401 13.1701 15.9154 13.1881 15.9997 13.1881C16.084 13.1881 16.1593 13.1701 16.2218 13.1366C16.2862 13.1023 16.3442 13.049 16.3887 12.9821C16.5809 12.6921 16.784 12.3921 16.997 12.0794C17.1666 11.83 17.3416 11.5707 17.5311 11.2879C18.8294 9.34511 20.2384 7.03729 20.2384 5.14691C20.2384 3.98035 19.7642 2.92403 18.9971 2.16052L18.9772 2.13839C18.2119 1.38794 17.1611 0.923487 16.0006 0.923487C14.8301 0.923487 13.7702 1.39608 13.0041 2.16054C12.238 2.92409 11.7629 3.9804 11.7629 5.14692C11.7629 6.68485 12.6913 8.49579 13.7349 10.1592L13.733 10.1583ZM15.5418 18.768L19.0752 14.9565L17.8466 12.4707L17.7623 12.5944C17.5474 12.9098 17.3416 13.2125 17.1603 13.4872C17.0279 13.6869 16.8575 13.8432 16.6598 13.949C16.4603 14.0565 16.2364 14.1125 15.9988 14.1125C15.7622 14.1125 15.5373 14.0556 15.3379 13.949C15.1402 13.8432 14.9698 13.6869 14.8374 13.4872L14.5291 13.03L10.2024 17.3421L15.5409 18.7671L15.5418 18.768ZM19.5129 15.8447L16.1492 19.4737C16.1066 19.5758 16.0287 19.6572 15.9344 19.7051L14.6659 21.074H19.3698C19.6754 21.074 19.9564 21.0036 20.1976 20.8698C20.4397 20.7361 20.6491 20.5355 20.8096 20.278C20.9701 20.0204 21.0589 19.7448 21.0725 19.4701C21.0861 19.1927 21.0263 18.909 20.893 18.6379L19.5129 15.8447ZM5.14669 21.0738L8.41057 17.8209L2.31406 16.1926L1.10729 18.6377C0.973103 18.9088 0.914169 19.1916 0.927768 19.469C0.941368 19.7437 1.02931 20.0193 1.1907 20.2769C1.35118 20.5344 1.56063 20.735 1.80269 20.8687C2.04297 21.0025 2.32403 21.073 2.63048 21.073H5.14837L5.14669 21.0738ZM9.16771 17.0664L14.0011 12.2493C13.7101 11.8192 13.4072 11.3674 13.1089 10.9002H5.98348C5.64983 10.9002 5.34157 10.9878 5.08316 11.1478C4.82295 11.3095 4.60716 11.5463 4.46118 11.8427L2.73127 15.3467L9.16759 17.0654L9.16771 17.0664ZM18.4448 11.5824C19.57 13.7646 20.6353 16.0273 21.7224 18.2301C21.9273 18.6467 22.0179 19.0832 21.9971 19.5142C21.9753 19.9488 21.8411 20.3753 21.5972 20.7666C21.3533 21.1578 21.0288 21.466 20.647 21.6765C20.2653 21.888 19.831 22 19.3695 22H2.62977C2.16827 22 1.73488 21.888 1.35228 21.6765C0.971483 21.466 0.646882 21.1578 0.403007 20.7666C0.158204 20.3753 0.0240234 19.9479 0.00315704 19.5142C-0.018603 19.0822 0.0720649 18.6458 0.276973 18.231L3.63068 11.4378C3.85735 10.9805 4.19011 10.6155 4.59355 10.3652C4.99884 10.114 5.47484 9.97664 5.98348 9.97664H12.5386C11.6002 8.38629 10.8314 6.68745 10.8314 5.14868C10.8314 3.72732 11.4098 2.43965 12.3446 1.50811C13.2794 0.576504 14.5714 0 15.9975 0C17.4101 0 18.6911 0.566558 19.6242 1.48373L19.6505 1.50813C20.5852 2.43974 21.1637 3.7274 21.1637 5.1487C21.1637 7.2243 19.7701 9.58548 18.4436 11.5841L18.4448 11.5824ZM14.2731 3.42729C14.7147 2.98724 15.3248 2.71435 15.9985 2.71435C16.6576 2.71435 17.257 2.97639 17.6967 3.40201L17.7239 3.42731C18.1654 3.86735 18.4393 4.47548 18.4393 5.14687C18.4393 5.81734 18.1654 6.42457 17.7239 6.86554C17.2805 7.30741 16.6703 7.57938 15.9985 7.57938C15.3267 7.57938 14.7165 7.30649 14.2749 6.86644C13.8316 6.42457 13.5587 5.81644 13.5587 5.14687C13.5587 4.48996 13.8216 3.89266 14.2487 3.45442L14.274 3.42731L14.2731 3.42729Z"
                        fill="white"
                      />
                    </svg>
                    View On Map
                  </button>

                  {/* At 390px the toolbar's fixed-width search box (239.8px plus
                      20px gutters) cannot share a line with the count and the
                      action icons, and pushed the document 205px wide. Both rows
                      wrap now, and the gutters shrink below their capture value
                      so the box still fits the narrower column. */}
                  <div className="flex flex-wrap items-center justify-between gap-y-2">
                    <div className="flex flex-wrap items-center gap-3">
                      {tripFilter === null ? (
                        <span className="text-small text-default-400">
                          {totalRoutesLabel}
                        </span>
                      ) : (
                        <span className="text-small text-default-400">
                          Showing {gridRows.length} of {rows.length} routes
                        </span>
                      )}
                      {tripFilter === null ? null : (
                        <span className="inline-flex items-center gap-2 rounded-full border border-black bg-white px-3 py-1 text-tiny">
                          {activeFilterLabel} routes only
                          <button
                            type="button"
                            aria-label="Clear route type filter"
                            onClick={() => setTripFilter(null)}
                            className="rounded-full px-1 leading-none transition-opacity hover:opacity-60"
                          >
                            ✕
                          </button>
                        </span>
                      )}
                    </div>
                    <div
                      className="flex items-center"
                      style={{ gap: 8.6, flexWrap: 'wrap', justifyContent: 'flex-end', minWidth: 0, maxWidth: '100%' }}
                    >
                      <div className="relative">
                        <button
                          ref={columnsTriggerRef}
                          type="button"
                          aria-haspopup="true"
                          aria-expanded={columnsOpen}
                          onClick={() => setColumnsOpen((prev) => !prev)}
                          className="flex h-8 items-center rounded-small border border-default-200 px-3 text-tiny transition-colors hover:bg-gray-50"
                        >
                          View Columns
                        </button>
                        {columnsOpen ? (
                          <div
                            ref={columnsPanelRef}
                            role="group"
                            aria-label="Choose columns"
                            className="absolute right-0 top-full z-50 mt-1 w-60 rounded-md border bg-white p-2 text-left shadow-lg"
                          >
                            <p className="px-1 pb-1 text-xs font-semibold text-gray-500">Additional columns</p>
                            {EXTRA_COLUMNS.map((column) => (
                              <label
                                key={column.id}
                                className="flex cursor-pointer items-center gap-2 rounded px-1 py-1 text-sm hover:bg-gray-50"
                              >
                                <input
                                  type="checkbox"
                                  aria-label={`Show ${column.header} column`}
                                  checked={visibleExtras[column.id] === true}
                                  onChange={(event) =>
                                    setVisibleExtras((prev) => ({ ...prev, [column.id]: event.target.checked }))
                                  }
                                />
                                {column.header}
                              </label>
                            ))}
                            <p className="mt-1 border-t px-1 pt-1 text-xs text-gray-500">
                              The seven default columns are always shown.
                            </p>
                          </div>
                        ) : null}
                      </div>
                      <div
                        className="flex h-8 min-h-8 items-center rounded-large border-2 border-default-200 px-2 shadow-none"
                        style={{
                          width: 239.8,
                          maxWidth: '100%',
                          marginLeft: 'min(20px, 2.6vw)',
                          marginRight: 'min(20px, 2.6vw)',
                          cursor: 'text',
                          gap: 0,
                        }}
                      >
                        <SearchGlyph
                          className=""
                          style={{ width: 14.859375, height: 16, flex: 'none', color: 'rgb(17, 24, 28)' }}
                        />
                        <input
                          aria-label="Search..."
                          placeholder="Search..."
                          type="text"
                          value={query}
                          onChange={(event) => setQuery(event.target.value)}
                          className="w-full bg-transparent text-small text-black outline-none placeholder:text-foreground-500"
                          style={{ paddingLeft: 6, paddingRight: 24 }}
                        />
                      </div>
                      <div
                        role="button"
                        tabIndex={0}
                        aria-disabled={listFailed || gridEmpty ? 'true' : undefined}
                        aria-label={
                          listFailed
                            ? 'Download routes as CSV — the routes request failed'
                            : gridEmpty
                              ? 'Download routes as CSV — no rows to export — nothing matches the current search'
                              : 'Download routes as CSV'
                        }
                        aria-describedby={listFailed || gridEmpty ? 'routeplan-export-blocked' : undefined}
                        title={
                          listFailed
                            ? 'Export unavailable — the routes request failed'
                            : gridEmpty
                              ? 'no rows to export — nothing matches the current search'
                              : 'Download'
                        }
                        className="flex cursor-pointer items-center justify-center"
                        style={{
                          width: 38,
                          height: 22,
                          opacity: listFailed || gridEmpty ? 0.4 : 1,
                          cursor: listFailed || gridEmpty ? 'not-allowed' : 'pointer',
                        }}
                        onClick={download}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault()
                            download()
                          }
                        }}
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" fill="currentColor" style={{ color: '#000' }}>
                          <path d="M6.864 10.159a.651.651 0 0 1 .46-1.112H9.93v-5.21a.651.651 0 0 1 1.302 0v5.21h2.605a.65.65 0 0 1 .46 1.112l-3.255 3.255a.65.65 0 0 1-.922 0L6.864 10.16Zm10.879 2.144a.651.651 0 0 0-.651.65v4.559H4.068v-4.558a.651.651 0 1 0-1.302 0v4.558a1.302 1.302 0 0 0 1.302 1.302h13.024a1.302 1.302 0 0 0 1.302-1.302v-4.558a.651.651 0 0 0-.651-.651Z" />
                        </svg>
                      </div>
                      {listFailed || gridEmpty ? (
                        <span id="routeplan-export-blocked" role="status" className="sr-only">
                          {listFailed ? EXPORT_FAILED_REASON : EXPORT_EMPTY_REASON}
                        </span>
                      ) : null}
                      <div
                        role="button"
                        tabIndex={0}
                        aria-label={density === 'compact' ? 'Use comfortable row height' : 'Use compact row height'}
                        title="Toggle density"
                        className="flex cursor-pointer items-center justify-center"
                        style={{ width: 38, height: 22 }}
                        onClick={() => {
                          const next = density === 'compact' ? 'default' : 'compact'
                          setDensity(next)
                          setToast(next === 'compact' ? 'Compact rows' : 'Comfortable rows')
                        }}
                        onKeyDown={(event) => {
                          if (event.key === 'Enter' || event.key === ' ') {
                            event.preventDefault()
                            const next = density === 'compact' ? 'default' : 'compact'
                            setDensity(next)
                            setToast(next === 'compact' ? 'Compact rows' : 'Comfortable rows')
                          }
                        }}
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 15 14" fill="currentColor">
                          <path
                            fillRule="evenodd"
                            clipRule="evenodd"
                            d="M2.25 0C1.14543 0 0.25 0.89543 0.25 2V12C0.25 13.1046 1.14543 14 2.25 14H12.25C13.3546 14 14.25 13.1046 14.25 12V2C14.25 0.895431 13.3546 0 12.25 0H2.25ZM4.25 5.5V8.5H1.75V5.5H4.25ZM1.75 9.5V12C1.75 12.2761 1.97386 12.5 2.25 12.5H4.25V9.5H1.75ZM5.25 9.5V12.5H8.25V9.5H5.25ZM9.25 9.5V12.5H12.25C12.5261 12.5 12.75 12.2761 12.75 12V9.5H9.25ZM9.25 8.5V5.5H12.75V8.5H9.25ZM8.25 5.5H5.25V8.5H8.25V5.5ZM3.5 3.5C3.91421 3.5 4.25 3.16421 4.25 2.75C4.25 2.33579 3.91421 2 3.5 2H2.5C2.08579 2 1.75 2.33579 1.75 2.75C1.75 3.16421 2.08579 3.5 2.5 3.5H3.5ZM7.5 3.5C7.91421 3.5 8.25 3.16421 8.25 2.75C8.25 2.33579 7.91421 2 7.5 2H6C5.58579 2 5.25 2.33579 5.25 2.75C5.25 3.16421 5.58579 3.5 6 3.5H7.5ZM12.75 2.75C12.75 3.16421 12.4142 3.5 12 3.5H10C9.58579 3.5 9.25 3.16421 9.25 2.75C9.25 2.33579 9.58579 2 10 2H12C12.4142 2 12.75 2.33579 12.75 2.75Z"
                            fill="#464F60"
                          />
                        </svg>
                      </div>
                    </div>
                  </div>

                  {/* A disabled control is not focusable and its `title` is
                      hover-only; the reason the download refuses is printed in
                      body text under the toolbar so it is visible for as long
                      as the refusal holds (the toast auto-clears). */}
                  {listFailed || gridEmpty ? (
                    <p role="status" className="w-full text-right text-small text-default-400">
                      {listFailed ? EXPORT_FAILED_REASON : EXPORT_EMPTY_REASON}
                    </p>
                  ) : null}

                  {/* NeoTable is shared, so the few ag-Grid rendering details it
                      cannot express through props are nudged here: the header text
                      baseline (0.25px), the 15px column separator inset 17px from
                      the header top, the pinned-left boundary line under the first
                      column, and the page-size caret sitting 9px from the field edge. */}
                  <style>{`
                    .rp-table table thead th > span > span:first-of-type { top: 0.25px !important }
                    .rp-table table thead th > span[aria-hidden] { height: 15px !important; top: 17px !important; transform: none !important }
                    .rp-table table thead th:first-child { box-shadow: inset -1px 0 0 #d8d9da }
                    .rp-table table tbody tr[role="row"] td:first-child { box-shadow: inset -1px 0 0 #dcdddd }
                    .rp-table .ag-paging-panel span[aria-hidden] { right: 9px !important }
                    /* END TIME is a data column with the row-action kebab living
                       in its cells, so the shared exporter has to see it
                       (noFilter would drop it from the CSV). Hide only the funnel,
                       which the reference header does not show. */
                    .rp-table table thead th button[aria-label="Filter END TIME"] { display: none !important }
                  `}</style>
                  <div className="rp-table flex">
                    <div className="min-w-0 flex-grow">
                      <NeoTable
                        label="Routes"
                        rows={gridRows}
                        columns={columns}
                        rowKey={(r) => r.routeId}
                        query={query}
                        pageSize={20}
                        height={density === 'compact' ? 541 : 720}
                        rowHeight={density === 'compact' ? 32 : 42}
                        loading={isLoading}
                        onVisibleCountChange={setVisibleRouteCount}
                        empty={
                          routesUnavailable
                            ? 'Routes are unavailable — the routes request failed.'
                            : 'No Rows To Show'
                        }
                      />
                    </div>
                  </div>
                </div>
              </div>
            </div>
            )}
          </div>
        </div>
      </div>

      {planOpen ? (
        <ModalShell label="Create New Plan" maxWidth={460} initialFocus='input[aria-label="Plan name"]' onClose={() => setPlanOpen(false)}>
          <div className="flex items-center justify-between border-b px-4 py-3">
            <h3 className="text-base font-semibold">Create New Plan</h3>
            <button
              type="button"
              aria-label="Close"
              onClick={() => setPlanOpen(false)}
              className="rounded px-2 py-1 text-sm transition-opacity hover:opacity-80"
            >
              ✕
            </button>
          </div>
          <div className="flex flex-col gap-2 p-4 text-sm">
            <label className="flex flex-col gap-1 text-xs text-gray-600">
              Plan name
              <input
                ref={planNameRef}
                aria-label="Plan name"
                aria-invalid={planError ? true : undefined}
                aria-describedby={planError ? 'plan-name-error' : !planName.trim() ? 'plan-name-hint' : undefined}
                maxLength={60}
                value={planName}
                onChange={(event) => {
                  setPlanName(event.target.value)
                  if (planError) setPlanError('')
                }}
                placeholder="e.g. Morning shift optimisation"
                className="rounded border px-2 py-1 text-sm text-black"
              />
            </label>
            <label className="flex flex-col gap-1 text-xs text-gray-600">
              Route type
              <select
                aria-label="Route type"
                value={planType}
                onChange={(event) => setPlanType(event.target.value)}
                className="rounded border px-2 py-1 text-sm text-black"
              >
                <option value="Pickup">Pickup</option>
                <option value="Drop">Drop</option>
              </select>
            </label>
            {planError ? (
              <p
                id="plan-name-error"
                role="alert"
                className="rounded border border-red-200 bg-red-50 px-2 py-1 text-xs text-red-700"
              >
                {planError}
              </p>
            ) : null}
            {!planName.trim() ? (
              <p id="plan-name-hint" className="text-xs text-gray-500">
                Enter a plan name to enable Create.
              </p>
            ) : null}
            <div className="mt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPlanOpen(false)}
                className="rounded-md border px-3 py-1 text-sm transition-colors hover:bg-gray-50"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!planName.trim()}
                aria-describedby={!planName.trim() ? 'plan-name-hint' : undefined}
                title={!planName.trim() ? 'Enter a plan name first' : undefined}
                onClick={createPlan}
                className="rounded-md bg-black px-3 py-1 text-sm text-white transition-opacity hover:opacity-80 disabled:opacity-30"
              >
                Create
              </button>
            </div>
          </div>
        </ModalShell>
      ) : null}

      {efficiencyOpen ? (
        <ModalShell label="Route efficiency" maxWidth={520} onClose={() => setEfficiencyOpen(false)}>
          <div className="flex items-center justify-between border-b px-4 py-3">
            <div>
              <h3 className="text-base font-semibold">Route Efficiency</h3>
              <p className="text-xs text-gray-500">Derived from the captured route list</p>
            </div>
            <button
              type="button"
              aria-label="Close efficiency details"
              onClick={() => setEfficiencyOpen(false)}
              className="rounded px-2 py-1 text-sm transition-opacity hover:opacity-80"
            >
              ✕
            </button>
          </div>
          <div className="grid gap-3 p-4 text-sm" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
            {[
              ['Avg route distance', km(summary?.routeEfficiency?.routeDistanceEfficiency)],
              [
                'Avg duration',
                routesUnavailable ? '—' : avgDurationMs !== null ? duration(avgDurationMs) : '—',
              ],
              ['Routes in table', routesUnavailable ? '—' : String(gridRows.length)],
              [
                'Pickup / Drop',
                // Same rule as the KPI tiles: an empty fallback is not a measured 0 / 0.
                routesUnavailable ? '—' : `${efficiencyStats.pickupCount} / ${efficiencyStats.dropCount}`,
              ],
            ].map(([label, value]) => (
              <div key={label} className="rounded-lg border p-3">
                <p className="text-xs uppercase text-gray-500">{label}</p>
                <p className="text-lg font-semibold">{value}</p>
              </div>
            ))}
            <div className="rounded-lg border p-3">
              <p className="text-xs uppercase text-gray-500">Longest route</p>
              <p className="text-lg font-semibold">
                {efficiencyStats.longest?.routeName ?? '—'}
                <span className="ml-2 text-sm font-normal text-gray-500">
                  {' '}
                  {km(efficiencyStats.longest?.totalDistance)}
                </span>
              </p>
            </div>
            <div className="rounded-lg border p-3">
              <p className="text-xs uppercase text-gray-500">Shortest route</p>
              <p className="text-lg font-semibold">
                {efficiencyStats.shortest?.routeName ?? '—'}
                <span className="ml-2 text-sm font-normal text-gray-500">
                  {' '}
                  {km(efficiencyStats.shortest?.totalDistance)}
                </span>
              </p>
            </div>
          </div>
          <div className="flex justify-end border-t px-4 py-3">
            <button
              type="button"
              onClick={() => setEfficiencyOpen(false)}
              className="rounded-md border px-3 py-1 text-sm transition-colors hover:bg-gray-50"
            >
              Close
            </button>
          </div>
        </ModalShell>
      ) : null}

      {detailRoute ? (
        <ModalShell label={`Route details ${detailRoute.routeName}`} maxWidth={520} onClose={() => setDetailRoute(null)}>
          <div className="flex items-center justify-between border-b px-4 py-3">
            <div>
              <h3 className="text-base font-semibold">{detailRoute.routeName}</h3>
              <p className="text-xs text-gray-500">{detailRoute.vehicleName}</p>
            </div>
            <button
              type="button"
              aria-label="Close route details"
              onClick={() => setDetailRoute(null)}
              className="rounded px-2 py-1 text-sm transition-opacity hover:opacity-80"
            >
              ✕
            </button>
          </div>
          <dl className="grid gap-3 p-4 text-sm" style={{ gridTemplateColumns: 'repeat(2, minmax(0, 1fr))' }}>
            {[
              ['Route ID', String(detailRoute.routeId)],
              ['Trip type', tripLabel(detailRoute.tripType)],
              ['Vehicle', detailRoute.vehicleName || '—'],
              ['Users', numberOr(detailRoute.users)],
              ['Boarding points / stops', numberOr(detailRoute.stops)],
              ['Distance', km(detailRoute.totalDistance)],
              ['Start time', clock(detailRoute.startTime)],
              ['End time', clock(detailRoute.endTime)],
              ['Active on days', typeof detailRoute.activeOnDays === 'string' ? detailRoute.activeOnDays : '—'],
              ['Male / Female users', `${numberOr(detailRoute.maleUsers)} / ${numberOr(detailRoute.femaleUsers)}`],
              ['Requested leave', numberOr(detailRoute.requestedLeave)],
            ].map(([label, value]) => (
              <div key={label} className="flex flex-col">
                <dt className="text-xs uppercase text-gray-500">{label}</dt>
                <dd className="font-medium">{value}</dd>
              </div>
            ))}
          </dl>
          <div className="flex justify-end gap-2 border-t px-4 py-3">
            <button
              type="button"
              onClick={() => {
                const routeId = detailRoute.routeId
                setDetailRoute(null)
                navigate(`/routeplan/view-on-map?route=${encodeURIComponent(routeId)}`)
              }}
              className="rounded-md bg-black px-3 py-1 text-sm text-white transition-opacity hover:opacity-80"
            >
              View on map
            </button>
            <button
              type="button"
              onClick={() => setDetailRoute(null)}
              className="rounded-md border px-3 py-1 text-sm transition-colors hover:bg-gray-50"
            >
              Close
            </button>
          </div>
        </ModalShell>
      ) : null}

      {toast ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed z-50 rounded-lg bg-black px-4 py-2 text-sm text-white shadow-lg"
          style={{ right: 24, bottom: 24 }}
        >
          {toast}
        </div>
      ) : null}
    </div>
  )
}