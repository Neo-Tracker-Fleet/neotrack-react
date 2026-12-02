import { createContext, Fragment, useContext, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type ReactNode } from 'react'
import Chart from 'react-apexcharts'
import type { ApexOptions } from 'apexcharts'
import { useDashboard } from '@/api/queries'
import { retryFailedApiQueries, useApiFailure } from '@/components/apiFailure'
import { isDegradedApiPayload } from '@/api/fallbacks'
import {
  useApiEndpoint,
  useExpenseSummary,
  useFuelSummary,
  useInsuranceSummary,
  usePermitSummary,
  usePollutionSummary,
  useTrips,
  type DocumentSummaryRow,
} from '@/api/data'
import { CounterDialog, DialogScaffold } from './dashboard/CounterDialog'
import { DocumentSummaryDialog, isDocumentKind } from './dashboard/DocumentSummaryDialog'
import { DIALOG_MARKUP, INFO_MARKUP } from './dashboard/dialogMarkup'
import { LimitsDialog } from './dashboard/LimitsDialog'
import { useReducedMotion } from '@/lib/useReducedMotion'

const TABS = [
  { label: 'Institution', icon: '/icons/filter.svg' },
  { label: 'Ordering', icon: '/icons/adjustments-vertical.svg' },
  { label: 'Limits', icon: '/icons/setting_1.svg' },
]

type Panel = 'Institution' | 'Ordering' | 'Limits'
type ModalKind = 'view' | 'settings' | 'info'
type CardModal = { key: string; title: string; kind: ModalKind }

const CardActionContext = createContext<(title: string, kind: ModalKind) => void>(() => {})

/**
 * Marks an "Attendance Inconsistency" card View action as a per-category
 * request. The captured detailView table has no category column, so each row's
 * View opens its own dialog that says the per-category slice was not captured
 * instead of replaying the same 20 unrelated rows.
 */
const CATEGORY_PREFIX = 'Attendance Inconsistency — '

const INSTITUTIONS = [
  'Demo Institute, Coimbatore',
  'Institution B, Coimbatore',
  'Institution C, Coimbatore',
]

const DEFAULT_LIMITS = { speed: 60, distance: 100, fuel: 20 }

/**
 * None of the dashboard preferences has a captured write endpoint — the mock
 * layer serves `GET`-shaped fixtures only, and the reference app posts them to
 * a backend we cannot reach. Every edit below therefore lives in this document
 * only; the copy says so instead of implying a save.
 */
const PREFS_NOTE =
  'Dashboard preferences apply to this visit only — they are not saved to a server and reset on reload or navigation.'

/**
 * The three thresholds the Limits dialog edits. The deviation and fuel cards
 * print these values, so a saved change has to reach them: the cards read the
 * context instead of hard-coding the reference defaults.
 */
const LimitsContext = createContext(DEFAULT_LIMITS)

export default function DashboardPage() {
  const [tab, setTab] = useState<string>('Institution')
  const [panel, setPanel] = useState<Panel | null>(null)
  const [modal, setModal] = useState<CardModal | null>(null)
  const [toast, setToast] = useState('')
  const [selected, setSelected] = useState<string[]>(INSTITUTIONS)
  const [institutionError, setInstitutionError] = useState('')
  const [limits, setLimits] = useState(DEFAULT_LIMITS)
  const [order, setOrder] = useState<string[]>(CARDS.map((card) => card.key))

  /**
   * The toolbar button that opened the current popover. A popover is not a
   * modal, so closing it must hand focus back to its trigger: otherwise the
   * focused control unmounts with the panel, `document.activeElement` falls to
   * `<body>`, and the next Tab starts at the first card control instead of the
   * toolbar it was in. `Limits` gets the same behaviour from `DialogScaffold`.
   */
  const panelTriggerRef = useRef<HTMLElement | null>(null)

  const openCard = (title: string, kind: ModalKind) => {
    const key = CARDS.find((card) => card.title === title)?.key ?? title
    setModal({ key, title, kind })
  }

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(''), 2600)
    return () => clearTimeout(timer)
  }, [toast])

  useEffect(() => {
    if (!panel) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      // Move focus before the panel - and whichever control inside it had it -
      // unmounts, so Escape leaves the caret on the trigger, not on <body>.
      const trigger = panelTriggerRef.current
      if (trigger?.isConnected) trigger.focus()
      setPanel(null)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [panel])

  const togglePanel = (label: string, trigger: HTMLButtonElement) => {
    setTab(label)
    setInstitutionError('')
    if (label === 'Limits') {
      // `DialogScaffold` remembers this button and restores focus when the
      // dialog closes, so the toolbar keeps the caret either way.
      setPanel(null)
      setModal({ key: 'limits', title: 'Limits', kind: 'settings' })
      return
    }
    panelTriggerRef.current = trigger
    setPanel((prev) => (prev === label ? null : (label as Panel)))
  }

  const move = (key: string, direction: -1 | 1) => {
    setOrder((prev) => {
      const index = prev.indexOf(key)
      const next = index + direction
      if (index < 0 || next < 0 || next >= prev.length) return prev
      const copy = [...prev]
      ;[copy[index], copy[next]] = [copy[next], copy[index]]
      return copy
    })
  }

  const cardMap = Object.fromEntries(CARDS.map((card) => [card.key, card.node]))
  const cardTitle = Object.fromEntries(CARDS.map((card) => [card.key, card.title]))

  // Only anchor the settings panel while one is open. A permanently relative
  // toolbar makes Chromium drop LCD subpixel antialiasing for its label text,
  // which the reference keeps.
  const panelAnchor = panel ? ({ position: 'relative' } as const) : undefined

  return (
    <CardActionContext.Provider value={openCard}>
      <LimitsContext.Provider value={limits}>
        <div className="ml-2 items-center">
          <div className="flex flex-col">
            <div className="flex flex-col justify-center gap-3 p-2">
              <h2 className="items-start text-lg font-semibold">Dashboard</h2>
              <div className="w-full rounded-md border-1 bg-gray-50 p-1 shadow-md" style={panelAnchor}>
                {/*
                  This strip is a toolbar, not a tablist: Institution and Ordering
                  each open a popover, and Limits opens a dialog. Calling them
                  tabs made every button a tab stop (arrows did nothing), left
                  `aria-controls` unset, and gave the panels no relationship to
                  their trigger. Buttons with honest expanded state match what
                  the controls really do.
                */}
                <div className="flex gap-4" role="group" aria-label="Dashboard settings">
                  {TABS.map((item) => (
                    <button
                      key={item.label}
                      type="button"
                      aria-expanded={
                        item.label === 'Limits' ? modal?.key === 'limits' : panel === item.label
                      }
                      aria-haspopup={item.label === 'Limits' ? 'dialog' : undefined}
                      aria-controls={
                        item.label === 'Limits'
                          ? undefined
                          : panel === item.label
                            ? `dash-panel-${item.label}`
                            : undefined
                      }
                      onClick={(event) => togglePanel(item.label, event.currentTarget)}
                      className={`flex items-center gap-2 rounded-md bg-white p-1 px-2 text-black ${
                        tab === item.label ? 'shadow-xl' : 'shadow-md'
                      }`}
                    >
                      <img alt="" className="h-4 w-4" src={item.icon} />
                      {item.label}
                    </button>
                  ))}
                </div>
                {panel ? (
                  <div
                    id={`dash-panel-${panel}`}
                    role="group"
                    aria-label={`${panel} settings`}
                    aria-describedby={institutionError ? 'institution-settings-error' : undefined}
                    aria-invalid={institutionError ? true : undefined}
                    tabIndex={-1}
                    className="absolute z-50 mt-1 flex flex-col gap-2 rounded-md border bg-white p-3 shadow-lg outline-none"
                    style={{ top: '100%', left: 0, minWidth: 340, maxHeight: 420, overflowY: 'auto' }}
                  >
                    {panel === 'Institution' ? (
                      <>
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-semibold">Institution</span>
                          <div className="flex gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setInstitutionError('')
                                setSelected(INSTITUTIONS)
                              }}
                              className="rounded border px-2 py-1 text-xs transition-colors hover:bg-gray-50"
                            >
                              Select All
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setInstitutionError('')
                                setSelected([])
                              }}
                              className="rounded border px-2 py-1 text-xs transition-colors hover:bg-gray-50"
                            >
                              Deselect All
                            </button>
                          </div>
                        </div>
                        <ul className="flex flex-col gap-1">
                          {INSTITUTIONS.map((name) => (
                            <li key={name}>
                              <label className="flex cursor-pointer items-center gap-2 rounded px-1 py-1 text-sm transition-colors hover:bg-gray-50">
                                <input
                                  type="checkbox"
                                  checked={selected.includes(name)}
                                  onChange={(event) => {
                                    setInstitutionError('')
                                    setSelected((prev) =>
                                      event.target.checked ? [...prev, name] : prev.filter((item) => item !== name),
                                    )
                                  }}
                                />
                                {name}
                              </label>
                            </li>
                          ))}
                        </ul>
                        {institutionError ? (
                          <p id="institution-settings-error" role="alert" className="text-xs text-red-600">
                            {institutionError}
                          </p>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => {
                            if (selected.length === 0) {
                              setInstitutionError('Select at least one institution.')
                              /* The message describes the whole checkbox group,
                                 so focus moves to the group (tabIndex -1) and is
                                 announced together with the alert. */
                              document.getElementById('dash-panel-Institution')?.focus()
                              return
                            }
                            setInstitutionError('')
                            // The panel unmounts below; keep the caret on the
                            // toolbar trigger instead of letting it fall to <body>.
                            const trigger = panelTriggerRef.current
                            if (trigger?.isConnected) trigger.focus()
                            setPanel(null)
                            setToast(`${selected.length} institution(s) selected for this visit only — not saved to the server`)
                          }}
                          className="self-end rounded-md bg-black px-3 py-1 text-sm text-white transition-opacity hover:opacity-80"
                        >
                          Submit
                        </button>
                      </>
                    ) : null}
                    {panel === 'Ordering' ? (
                      <>
                        <span className="text-sm font-semibold">Ordering</span>
                        <ul className="flex flex-col gap-1">
                          {order.map((key, index) => (
                            <li key={key} className="flex items-center justify-between rounded border px-2 py-1 text-sm">
                              <span>{cardTitle[key]}</span>
                              <span className="flex gap-1">
                                <button
                                  type="button"
                                  aria-label={`Move ${cardTitle[key]} up`}
                                  disabled={index === 0}
                                  onClick={() => move(key, -1)}
                                  className="rounded px-2 py-1 text-xs transition-colors hover:opacity-80 disabled:opacity-30"
                                >
                                  ↑
                                </button>
                                <button
                                  type="button"
                                  aria-label={`Move ${cardTitle[key]} down`}
                                  disabled={index === order.length - 1}
                                  onClick={() => move(key, 1)}
                                  className="rounded px-2 py-1 text-xs transition-colors hover:opacity-80 disabled:opacity-30"
                                >
                                  ↓
                                </button>
                              </span>
                            </li>
                          ))}
                        </ul>
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setOrder(CARDS.map((card) => card.key))
                              setToast('Card order reset to the captured order')
                            }}
                            className="rounded border px-2 py-1 text-xs transition-colors hover:bg-gray-50"
                          >
                            Reset
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              // Same as Escape: the focused Submit button is
                              // about to unmount, so hand focus back first.
                              const trigger = panelTriggerRef.current
                              if (trigger?.isConnected) trigger.focus()
                              setPanel(null)
                              setToast('Card order updated for this visit only — not saved to the server')
                            }}
                            className="rounded-md bg-black px-3 py-1 text-sm text-white transition-opacity hover:opacity-80"
                          >
                            Submit
                          </button>
                        </div>
                      </>
                    ) : null}
                    <p className="sticky bottom-0 border-t bg-white pt-2 text-xs leading-snug text-gray-500">{PREFS_NOTE}</p>
                  </div>
                ) : null}
              </div>
            </div>
          </div>
        </div>

        <div className="flex min-h-[calc(100vh-63px)] w-full flex-col p-1">
          <div className="mt-2 grid grid-cols-1 gap-1 sm:grid-cols-2 lg:grid-cols-3">
            {order.map((key) => (
              <Fragment key={key}>{cardMap[key]}</Fragment>
            ))}
          </div>
        </div>

        {modal && modal.key === 'limits' ? (
          <LimitsDialog
            limits={limits}
            note={PREFS_NOTE}
            onClose={() => setModal(null)}
            onSubmit={(next) => {
              setLimits(next)
              setModal(null)
              setToast('Limits updated for this visit only — not saved to the server')
            }}
          />
        ) : modal ? (
          modal.kind === 'view' && modal.key === 'vehicle' ? (
            <VehicleDataDialog onClose={() => setModal(null)} />
          ) : modal.kind === 'view' && modal.key === 'trip' ? (
            <TripDataDialog onClose={() => setModal(null)} />
          ) : modal.kind === 'view' && modal.key === 'distance' ? (
            <DistanceDataDialog onClose={() => setModal(null)} />
          ) : modal.kind === 'view' && modal.key === 'expense' ? (
            <ExpenseDataDialog onClose={() => setModal(null)} />
          ) : modal.kind === 'view' && modal.key === 'fuel' ? (
            <FuelDataDialog onClose={() => setModal(null)} />
          ) : modal.kind === 'view' && (modal.key === 'bus' || modal.key === 'total') ? (
            <AttendanceRollDialog
              source={modal.key === 'bus' ? 'Bus Attendance' : 'Total Attendance'}
              onClose={() => setModal(null)}
            />
          ) : modal.kind === 'view' && modal.key === 'campus' ? (
            <CampusAttendanceDialog onClose={() => setModal(null)} />
          ) : modal.kind === 'view' && modal.key === 'compliance' ? (
            <DriverComplianceDialog onClose={() => setModal(null)} />
          ) : modal.kind === 'view' && isDocumentKind(modal.key) ? (
            <>
              <DocumentSummaryDialog
                kind={modal.key}
                html={DIALOG_MARKUP[modal.key] ?? ''}
                onClose={() => setModal(null)}
              />
              <PagerSync key={modal.key} />
            </>
          ) : modal.kind === 'view' && modal.title.startsWith(CATEGORY_PREFIX) ? (
            <CategoryViewDialog
              category={modal.title.slice(CATEGORY_PREFIX.length)}
              onClose={() => setModal(null)}
            />
          ) : (
            <>
              <CounterDialog
                html={modal.kind === 'info' ? INFO_MARKUP : (DIALOG_MARKUP[modal.key] ?? '')}
                onClose={() => setModal(null)}
              />
              <PagerSync key={modal.key} />
            </>
          )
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
      </LimitsContext.Provider>
    </CardActionContext.Provider>
  )
}

/* ------------------------------------------------------------------ */
/* Card registry (drives the Ordering tab)                             */
/* ------------------------------------------------------------------ */

const CARDS: Array<{ key: string; title: string; node: ReactNode }> = [
  { key: 'vehicle', title: 'Vehicle Status', node: <VehicleStatusCard /> },
  { key: 'trip', title: 'Trip Status', node: <TripStatusCard /> },
  { key: 'distance', title: 'Distance Driven', node: <DistanceDrivenCard /> },
  { key: 'bus', title: 'Bus Attendance', node: <BusAttendanceCard /> },
  { key: 'campus', title: 'Campus Attendance', node: <CampusAttendanceCard /> },
  { key: 'total', title: 'Total Attendance', node: <TotalAttendanceCard /> },
  { key: 'speed', title: 'Speed Deviation', node: <SpeedDeviationCard /> },
  { key: 'distance-dev', title: 'Distance Deviation', node: <DistanceDeviationCard /> },
  { key: 'expense', title: 'Expense Summary', node: <ExpenseSummaryCard /> },
  { key: 'insurance', title: 'Insurance Summary', node: <InsuranceSummaryCard /> },
  { key: 'permit', title: 'Permit Summary', node: <PermitSummaryCard /> },
  { key: 'pollution', title: 'Pollution Certificate Summary', node: <PollutionCertificateCard /> },
  { key: 'inconsistency', title: 'Attendance Inconsistency', node: <AttendanceInconsistencyCard /> },
  { key: 'fuel', title: 'Fuel Theft', node: <FuelTheftCard /> },
  { key: 'compliance', title: 'Driver Compliance', node: <DriverComplianceCard /> },
  { key: 'safety', title: 'Safety Risk', node: <SafetyRiskCard /> },
]

/* ------------------------------------------------------------------ */
/* Shared bits                                                         */
/* ------------------------------------------------------------------ */

function Card({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <div className={`rounded-2xl border bg-neo-white ${className}`}>{children}</div>
}

/**
 * Placeholder for a KPI that is still loading (or that the captured payload
 * cannot back). Same footprint as the chart it replaces so the card grid does
 * not jump once the query settles.
 */
function MetricState({ children }: { children: ReactNode }) {
  return (
    <div role="status" className="flex h-[250px] w-full items-center justify-center px-4 text-center text-sm text-gray-500">
      {children}
    </div>
  )
}

/**
 * Both donuts live in cards that are laid out after React commits, so
 * ApexCharts' first paint measures a 0×0 container and emits a degenerate slice
 * path (`M e-16 6 A -6 -6 …`) that the browser rejects — the console then logs
 * "Error: <path> attribute d: Expected number" on every load. Hold the chart
 * back until its box actually has a width, then hand it over.
 */
function SizedChart({ width, fluid = false, children }: { width: number; fluid?: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null)
  const [sized, setSized] = useState(false)
  useEffect(() => {
    const el = ref.current
    if (!el) return
    const measure = () => el.getBoundingClientRect().width > 0
    if (measure()) {
      setSized(true)
      return
    }
    const observer = new ResizeObserver(() => {
      if (!measure()) return
      setSized(true)
      observer.disconnect()
    })
    observer.observe(el)
    return () => observer.disconnect()
  }, [])
  return (
    /* `fluid` keeps the chart at its captured width on wide cards but lets it
       shrink with the card (the 1024px 3-up grid gives ~293px of content, which
       a fixed 320px chart would bleed past). */
    <div ref={ref} style={fluid ? { width: '100%', maxWidth: width } : { width }}>
      {sized ? children : null}
    </div>
  )
}

interface SafetyRiskPayload {
  statistics?: {
    summary?: {
      totalBreach?: number
      vehicleInvolved?: number
      riskyDriver?: number
      totalVehicle?: number
    }
    trends?: Array<{
      date?: number
      acceleration?: number
      harshBraking?: number
      overSpeed?: number
    }>
  }
}

/**
 * `POST /api/reports/safetyRisk/summary` is the only captured payload that both
 * states the fleet size (`statistics.summary.totalVehicle`) and carries the
 * safety figures. Every consumer reads this one request so the Safety Risk card
 * and the fleet denominators can never disagree with each other.
 */
function useSafetyRisk() {
  const { data, isPending } = useApiEndpoint<SafetyRiskPayload>(
    ['reports', 'safetyRisk', 'summary'],
    '/api/reports/safetyRisk/summary',
    { method: 'POST' },
  )
  return {
    summary: data?.statistics?.summary,
    trends: data?.statistics?.trends,
    isPending,
    failed: isDegradedApiPayload(data),
  }
}

/**
 * The one fleet denominator every card prints: `totalVehicle` from that same
 * payload, so it wins over the reference dashboard's 27 or a per-endpoint count.
 * A failed request resolves an untagged-by-vehicle fallback, and `null` keeps the
 * cards on "—" rather than inventing a denominator.
 */
function useCapturedFleetSize(): { total: number | null; isPending: boolean } {
  const { summary, isPending } = useSafetyRisk()
  const total = summary?.totalVehicle
  return { total: typeof total === 'number' ? total : null, isPending }
}

/**
 * `useDashboard` maps the raw payload through `select`, so the array it returns
 * is a new object and the degraded tag `apiDataSafe` attached to the fallback is
 * gone. The monitor still knows that attempt failed, so read the failure there -
 * scoped to the one path, otherwise a failing neighbour card could relabel
 * healthy vehicle data as unavailable.
 */
function useRequestFailed(path: string): boolean {
  const { paths } = useApiFailure()
  return paths.includes(path)
}

function RetryButton() {
  return (
    <button
      type="button"
      onClick={() => void retryFailedApiQueries()}
      className="rounded border border-gray-300 px-2 py-0.5 text-xs font-medium text-gray-700 transition-colors hover:bg-gray-50"
    >
      Retry
    </button>
  )
}

/**
 * Scaffold for the four dialogs whose card figures are backed by real rows.
 * The captured markup for these reports was an empty-shell capture (no rows,
 * `Total Data : 0`), so replaying it contradicted the cards; these dialogs render
 * the same payloads the cards use instead.
 */
function RowsDialogShell({
  title,
  total,
  note,
  onClose,
  children,
}: {
  title: string
  total: string
  note?: ReactNode
  onClose: () => void
  children: ReactNode
}) {
  return (
    <DialogScaffold onClose={onClose}>
      <section
        role="dialog"
        tabIndex={-1}
        aria-modal="true"
        aria-label={title}
        className="relative z-50 my-0 flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-large bg-white shadow-small outline-none sm:my-8"
      >
        <div className="flex items-start justify-between gap-4 border-b border-gray-200 px-5 py-4">
          <div>
            <h3 className="text-xl">{title}</h3>
            <p className="text-xs text-gray-400">Total Data : {total}</p>
          </div>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-xl leading-none text-gray-500 hover:bg-gray-100"
          >
            ×
          </button>
        </div>
        <div className="overflow-auto px-5 py-4">{children}</div>
        {note ? <div className="border-t border-gray-200 px-5 py-3 text-xs text-gray-500">{note}</div> : null}
      </section>
    </DialogScaffold>
  )
}

function RowsState({ pending, failed, loading, failure }: { pending: boolean; failed: boolean; loading: string; failure: string }) {
  if (pending) {
    return (
      <p role="status" className="py-6 text-center text-sm text-gray-500">
        {loading}
      </p>
    )
  }
  if (failed) {
    return (
      <div role="status" className="flex flex-col items-center gap-2 py-6 text-center text-sm text-gray-500">
        <p>{failure}</p>
        <RetryButton />
      </div>
    )
  }
  return null
}

const TABLE_HEAD = 'border-b border-gray-200 pb-1 pr-3 text-left text-[11px] font-semibold uppercase tracking-wide text-gray-500'
const TABLE_CELL = 'border-b border-gray-100 py-1.5 pr-3 text-sm text-gray-700'

function formatWhen(ms?: number): string {
  if (!ms) return '—'
  return new Date(ms).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

/** `GET /api/dashboard` rows — the same five vehicles the Vehicle Status card counts. */
function VehicleDataDialog({ onClose }: { onClose: () => void }) {
  const { data, isPending } = useDashboard()
  const vehicles = data ?? []
  const failed = useRequestFailed('/api/dashboard')
  const count = (state: 'moving' | 'stopped' | 'offline') => vehicles.filter((vehicle) => vehicle.state === state).length
  return (
    <RowsDialogShell
      title="Vehicle Status"
      total={isPending ? '…' : failed ? '—' : String(vehicles.length)}
      note="Source: GET /api/dashboard?userid=FpIlVJE — the same payload the Vehicle Status card counts."
      onClose={onClose}
    >
      <RowsState
        pending={isPending}
        failed={failed}
        loading="Loading the captured vehicles…"
        failure="The vehicle request failed, so its rows are unavailable."
      />
      {!isPending && !failed && vehicles.length === 0 ? (
        <p className="py-6 text-center text-sm text-gray-500">No vehicles in the captured dashboard payload.</p>
      ) : null}
      {!isPending && !failed && vehicles.length > 0 ? (
        <>
          <p className="mb-3 text-sm text-gray-600">
            {vehicles.length} vehicles · {count('moving')} moving · {count('stopped')} stationary · {count('offline')}{' '}
            offline
          </p>
          <table className="w-full border-collapse">
            <thead>
              <tr>
                <th className={TABLE_HEAD}>Vehicle</th>
                <th className={TABLE_HEAD}>State</th>
                <th className={TABLE_HEAD}>Last fix</th>
                <th className={TABLE_HEAD}>Distance</th>
              </tr>
            </thead>
            <tbody>
              {vehicles.map((vehicle) => (
                <tr key={vehicle.clientId || vehicle.name}>
                  <td className={TABLE_CELL}>{vehicle.name || vehicle.shortName || vehicle.clientId}</td>
                  <td className={TABLE_CELL}>{vehicle.state}</td>
                  <td className={TABLE_CELL}>{formatWhen(vehicle.lastSeenMs)}</td>
                  <td className={TABLE_CELL}>{((vehicle.distance ?? 0) / 1000).toFixed(2)} km</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : null}
    </RowsDialogShell>
  )
}

/** `GET /api/trips` rows — the same 11 trips the Trip Status card totals. */
function TripDataDialog({ onClose }: { onClose: () => void }) {
  const { data, isPending } = useTrips()
  const vehicles = data?.vehicles ?? []
  const failed = isDegradedApiPayload(data)
  const rows = vehicles.flatMap((vehicle) =>
    (vehicle.trips ?? []).map((trip) => ({ vehicle: vehicle.vehicleName ?? '—', trip })),
  )
  const total = vehicles.reduce((sum, vehicle) => sum + (vehicle.totalTrips ?? 0), 0)
  const completed = vehicles.reduce((sum, vehicle) => sum + (vehicle.completedTrips ?? 0), 0)
  return (
    <RowsDialogShell
      title="Trip Status"
      total={isPending ? '…' : failed ? '—' : String(rows.length)}
      note="Source: GET /api/trips?userId=FpIlVJE&instituteId=1439 — the same payload the Trip Status card totals."
      onClose={onClose}
    >
      <RowsState
        pending={isPending}
        failed={failed}
        loading="Loading the captured trips…"
        failure="The trip request failed, so its rows are unavailable."
      />
      {!isPending && !failed && rows.length === 0 ? (
        <p className="py-6 text-center text-sm text-gray-500">No trips in the captured payload.</p>
      ) : null}
      {!isPending && !failed && rows.length > 0 ? (
        <>
          <p className="mb-3 text-sm text-gray-600">
            {total} trips across {vehicles.length} vehicles · {completed} completed · {Math.max(total - completed, 0)} in
            progress
          </p>
          <table className="w-full border-collapse">
            <thead>
              <tr>
                <th className={TABLE_HEAD}>Vehicle</th>
                <th className={TABLE_HEAD}>Route</th>
                <th className={TABLE_HEAD}>Start</th>
                <th className={TABLE_HEAD}>End</th>
                <th className={TABLE_HEAD}>Status</th>
              </tr>
            </thead>
            <tbody>
              {rows.map(({ vehicle, trip }) => (
                <tr key={`${vehicle}-${trip.routeId ?? ''}-${trip.tripStart ?? ''}`}>
                  <td className={TABLE_CELL}>{vehicle}</td>
                  <td className={TABLE_CELL}>{trip.routeName ?? '—'}</td>
                  <td className={TABLE_CELL}>{formatWhen(trip.tripStart)}</td>
                  <td className={TABLE_CELL}>{formatWhen(trip.tripEnd)}</td>
                  <td className={TABLE_CELL}>{trip.status === 1 ? 'Completed' : 'In progress'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : null}
    </RowsDialogShell>
  )
}

/** Per-vehicle `distance` (metres) summed — the same 269.92 kms the card prints. */
function DistanceDataDialog({ onClose }: { onClose: () => void }) {
  const { data, isPending } = useDashboard()
  const vehicles = data ?? []
  const failed = useRequestFailed('/api/dashboard')
  const metres = vehicles.reduce((sum, vehicle) => sum + (vehicle.distance ?? 0), 0)
  const km = (metres / 1000).toFixed(2)
  return (
    <RowsDialogShell
      title="Distance Driven"
      total={isPending ? '…' : failed ? '—' : String(vehicles.length)}
      note="Source: GET /api/dashboard?userid=FpIlVJE — each vehicle's captured `distance` field, summed."
      onClose={onClose}
    >
      <RowsState
        pending={isPending}
        failed={failed}
        loading="Loading the captured distances…"
        failure="The distance request failed, so its rows are unavailable."
      />
      {!isPending && !failed && vehicles.length === 0 ? (
        <p className="py-6 text-center text-sm text-gray-500">No distances in the captured dashboard payload.</p>
      ) : null}
      {!isPending && !failed && vehicles.length > 0 ? (
        <>
          <p className="mb-3 text-sm text-gray-600">
            {km} kms across {vehicles.length} vehicles
          </p>
          <table className="w-full border-collapse">
            <thead>
              <tr>
                <th className={TABLE_HEAD}>Vehicle</th>
                <th className={TABLE_HEAD}>Distance</th>
              </tr>
            </thead>
            <tbody>
              {vehicles.map((vehicle) => (
                <tr key={vehicle.clientId || vehicle.name}>
                  <td className={TABLE_CELL}>{vehicle.name || vehicle.shortName || vehicle.clientId}</td>
                  <td className={TABLE_CELL}>{((vehicle.distance ?? 0) / 1000).toFixed(2)} km</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : null}
    </RowsDialogShell>
  )
}

/** The three expense buckets — the same ₹26,486.84 the Expense Summary card prints. */
function ExpenseDataDialog({ onClose }: { onClose: () => void }) {
  const { data, isPending } = useExpenseSummary()
  const summary = data?.reportData?.summary
  const failed = isDegradedApiPayload(data)
  const hasSummary =
    typeof summary?.totalExpense === 'number' ||
    typeof summary?.fuelExpense === 'number' ||
    typeof summary?.maintenanceExpense === 'number' ||
    typeof summary?.miscExpense === 'number'
  const total = summary?.totalExpense ?? 0
  const money = (value: number) =>
    `₹ ${value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  const share = (value: number) => (total > 0 ? `${((value / total) * 100).toFixed(1)}%` : '—')
  const rows = [
    { label: 'Fuel', value: summary?.fuelExpense ?? 0 },
    { label: 'Maintenance', value: summary?.maintenanceExpense ?? 0 },
    { label: 'Miscellaneous', value: summary?.miscExpense ?? 0 },
  ]
  const showRows = !isPending && !failed && hasSummary
  return (
    <RowsDialogShell
      title="Expense Summary"
      total={isPending ? '…' : showRows ? '3 categories' : '—'}
      note="Source: POST /api/fleet/expense/summary — the same payload the Expense Summary card totals."
      onClose={onClose}
    >
      <RowsState
        pending={isPending}
        failed={failed}
        loading="Loading the captured expense summary…"
        failure="The expense request failed, so its rows are unavailable."
      />
      {!isPending && !failed && !hasSummary ? (
        <p className="py-6 text-center text-sm text-gray-500">No expense summary in the captured payload.</p>
      ) : null}
      {showRows ? (
        <>
          <p className="mb-3 text-sm text-gray-600">
            {money(total)} total · fuel {money(rows[0].value)} ({share(rows[0].value)}) · maintenance{' '}
            {money(rows[1].value)} ({share(rows[1].value)}) · miscellaneous {money(rows[2].value)} (
            {share(rows[2].value)})
          </p>
          <table className="w-full border-collapse">
            <thead>
              <tr>
                <th className={TABLE_HEAD}>Category</th>
                <th className={TABLE_HEAD}>Amount</th>
                <th className={TABLE_HEAD}>Share</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.label}>
                  <td className={TABLE_CELL}>{row.label}</td>
                  <td className={TABLE_CELL}>{money(row.value)}</td>
                  <td className={TABLE_CELL}>{share(row.value)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : null}
    </RowsDialogShell>
  )
}

/** The fuel rollups the Fuel Theft & Refilling card prints. */
function FuelDataDialog({ onClose }: { onClose: () => void }) {
  const { data, isPending } = useFuelSummary()
  const fleet = useCapturedFleetSize()
  const payload = data?.fuelSensorSummary
  const failed = isDegradedApiPayload(data)
  const litres = payload?.fuelRefilling?.totalLitres
  const refilled = payload?.fuelRefilling?.affectedVehicles
  const refillTotal = payload?.fuelRefilling?.totalVehicles
  const lowFuel = payload?.lowFuel?.lowFuelVehicles
  const lowFuelTotal = payload?.lowFuel?.totalVehicles
  const limit = payload?.lowFuel?.fuelLimit
  const hasPayload = typeof litres === 'number' || typeof refilled === 'number' || typeof lowFuel === 'number'
  /* The payload's own `totalVehicles` (27) is the scope of these rollups; the
     dashboard's live list captures 5. Printing the payload figure keeps the
     ratio true to its source, and the note below states the disagreement
     instead of silently substituting the smaller fleet. */
  const scope =
    typeof refillTotal === 'number' && typeof fleet.total === 'number' && refillTotal !== fleet.total
      ? ` The fuel report covers ${refillTotal} vehicles; this dashboard's live list captures ${fleet.total}.`
      : ''
  const rows = [
    { label: 'Fuel Refilling', value: `${litres ?? '—'} Litres`, detail: `${refilled ?? '—'} of ${refillTotal ?? '—'} vehicles` },
    { label: 'Low Fuel Vehicles', value: `${lowFuel ?? '—'} of ${lowFuelTotal ?? '—'}`, detail: `Limit ${limit ?? '—'} %` },
  ]
  return (
    <RowsDialogShell
      title="Fuel Theft & Refilling"
      total={isPending ? '…' : failed ? '—' : hasPayload ? '2 rollups' : '—'}
      note={`Source: POST /api/fuel/summary — the same payload the Fuel Theft & Refilling card prints.${scope}`}
      onClose={onClose}
    >
      <RowsState
        pending={isPending}
        failed={failed}
        loading="Loading the captured fuel summary…"
        failure="The fuel request failed, so its rows are unavailable."
      />
      {!isPending && !failed && !hasPayload ? (
        <p className="py-6 text-center text-sm text-gray-500">No fuel summary in the captured payload.</p>
      ) : null}
      {!isPending && !failed && hasPayload ? (
        <table className="w-full border-collapse">
          <thead>
            <tr>
              <th className={TABLE_HEAD}>Measure</th>
              <th className={TABLE_HEAD}>Value</th>
              <th className={TABLE_HEAD}>Detail</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.label}>
                <td className={TABLE_CELL}>{row.label}</td>
                <td className={TABLE_CELL}>{row.value}</td>
                <td className={TABLE_CELL}>{row.detail}</td>
              </tr>
            ))}
          </tbody>
        </table>
      ) : null}
    </RowsDialogShell>
  )
}

/**
 * One "Attendance Inconsistency" category. The captured detail table
 * (`POST /api/attendance/inconsistency/detailView`) is empty in this build and
 * has no category column, so every category used to replay the same 20 unrelated
 * rows. This dialog states the category and refuses to invent its rows, while
 * still showing the aggregate the card captured for it.
 */
function CategoryViewDialog({ category, onClose }: { category: string; onClose: () => void }) {
  const item = INCONSISTENCIES.find((entry) => `${entry.line1} ${entry.line2}` === category)
  return (
    <RowsDialogShell title={category} total={item ? `0 rows · aggregate ${item.count} users` : '0 rows'} note="Source: _scrape_staging/live_dashboard.html (aggregate) and POST /api/attendance/inconsistency/detailView (0 rows)." onClose={onClose}>
      <p className="text-sm text-gray-600">
        Per-category rows were not captured in this build. The aggregate for this category is{' '}
        <span className="font-semibold">{item ? `${item.count} users (${item.pct}%)` : '—'}</span>, but the captured
        detail table has no category column and returned 0 rows, so there are no rows to list here.
      </p>
    </RowsDialogShell>
  )
}

/**
 * No `/api/**` fixture for driver compliance was captured, and no hook in
 * `src/api/data.ts` asks for one. The reference dialog's static table ("Total
 * Data : 0", "No Rows To Show") is therefore not replayed: it looked like a
 * loaded report. This dialog states the absence instead.
 */
function DriverComplianceDialog({ onClose }: { onClose: () => void }) {
  return (
    <RowsDialogShell
      title="Driver Compliance Summary"
      total="—"
      note="Source: none. This build captures no driver-compliance endpoint, so the total, the licence / insurance rings and the per-driver rows cannot be loaded or refreshed."
      onClose={onClose}
    >
      <p className="py-6 text-center text-sm text-gray-600">
        No driver-compliance data is available in this build. The reference capture showed an empty table, but no request
        here can reproduce or update it, so it is not replayed as a loaded report.
      </p>
    </RowsDialogShell>
  )
}

/**
 * The captured `POST /api/reports/campusAttendance/v2` response is a failure
 * envelope (`code: 400`, `status: "fail"`, "No data available"), so there is no
 * campus roll behind this card. Its static capture, on the other hand, printed
 * "Total Data : 0" plus 0 users and 0.00% — a settled-looking report. This
 * dialog replays the same payload the card reads and states what it carries
 * (nothing) instead of replaying that empty shell.
 */
function CampusAttendanceDialog({ onClose }: { onClose: () => void }) {
  const campus = useApiEndpoint<AttendanceTablePayload>(
    ['reports', 'campusAttendance', 'v2'],
    '/api/reports/campusAttendance/v2',
    { method: 'POST' },
  )
  const rows = campus.data?.reportData ?? []
  const failed = isDegradedApiPayload(campus.data)
  const { paths } = useApiFailure()
  const requestFailed =
    !campus.isPending && paths.some((path) => path.startsWith('/api/reports/campusAttendance/v2'))
  const students = new Set(rows.map((row) => row.admissionNo).filter(Boolean)).size
  return (
    <RowsDialogShell
      title="Campus Attendance"
      total={campus.isPending ? '…' : failed ? '—' : String(students)}
      note={
        requestFailed
          ? 'Source: POST /api/reports/campusAttendance/v2 — this request failed, so no campus rows, present/absent split or attendance percentage are available.'
          : 'Source: POST /api/reports/campusAttendance/v2. The captured response is a failure envelope (code 400, status “fail”, “No data available”), so it carries no rows, no present/absent split and no attendance percentage.'
      }
      onClose={onClose}
    >
      <RowsState
        pending={campus.isPending}
        failed={failed}
        loading="Loading the captured campus attendance…"
        failure={
          requestFailed
            ? 'The campus attendance request failed, so its rows are unavailable.'
            : 'The captured campus attendance response reports failure (“No data available”), so it carries no rows.'
        }
      />
      {!campus.isPending && !failed && students === 0 ? (
        <p className="py-6 text-center text-sm text-gray-500">
          The captured campus attendance payload carries no student records.
        </p>
      ) : null}
      {!campus.isPending && !failed && students > 0 ? (
        <p className="text-sm text-gray-600">
          {students} student records on the captured campus roll. Present, absent and the attendance percentage are not
          part of this payload.
        </p>
      ) : null}
    </RowsDialogShell>
  )
}

/**
 * The captured dialogs are frozen AG Grid markup: `dialogTable.ts` rewrites the
 * footer row summary when a tab or quick-filter changes the visible rows, but
 * the live region in the grid header keeps its original "1 to 2 of 2". Mirror
 * the footer into the header so the two never disagree.
 */
function PagerSync() {
  useEffect(() => {
    const root = document.querySelector<HTMLElement>('[role="dialog"]')
    if (!root) return
    let frame = 0
    const read = (ref: string) => root.querySelector<HTMLElement>(`[data-ref="${ref}"]`)?.textContent?.trim() ?? ''
    const sync = () => {
      const live = root.querySelector<HTMLElement>('.ag-aria-description-container')
      if (!live) return
      const first = read('lbFirstRowOnPage')
      const last = read('lbLastRowOnPage')
      // `lbRecordCount` is the unfiltered row total; `lbTotal` is the page count,
      // which `dialogTable.ts` overwrites with the visible row count on every
      // filter. Recompute the real page count so both summaries can agree on it.
      const total = read('lbRecordCount')
      if (!first || !last || !total) return
      const totalRows = Number(total)
      const pageSize = Number(read('eDisplayField')) || 20
      const pages = Number.isFinite(totalRows) && totalRows > 0 ? Math.max(1, Math.ceil(totalRows / pageSize)) : 1
      const pageEl = root.querySelector<HTMLElement>('[data-ref="lbTotal"]')
      if (pageEl && pageEl.textContent !== String(pages)) pageEl.textContent = String(pages)
      const currentEl = root.querySelector<HTMLElement>('[data-ref="lbCurrent"]')
      if (currentEl && currentEl.textContent !== '1') currentEl.textContent = '1'
      const next = `${first} to ${last} of ${total}. Page 1 of ${pages}`
      if (live.textContent !== next) live.textContent = next
    }
    const schedule = () => {
      if (frame) return
      frame = requestAnimationFrame(() => {
        frame = 0
        sync()
      })
    }
    sync()
    const observer = new MutationObserver(schedule)
    observer.observe(root, { subtree: true, childList: true, characterData: true })
    return () => {
      observer.disconnect()
      if (frame) cancelAnimationFrame(frame)
    }
  }, [])
  return null
}

/**
 * `POST /api/reports/gateAttendance` rows. Both attendance cards count this same
 * roll, but their captured dialogs replay an empty shell (`Total Data : 0`) —
 * adding the rows here keeps each card and its dialog on one payload.
 */
function AttendanceRollDialog({ source, onClose }: { source: string; onClose: () => void }) {
  const roll = useAttendanceRoll()
  const gate = useApiEndpoint<AttendanceTablePayload>(['reports', 'gateAttendance'], '/api/reports/gateAttendance', {
    method: 'POST',
  })
  const rows = gate.data?.reportData ?? []
  return (
    <RowsDialogShell
      title={source}
      total={roll.isPending ? '…' : roll.failed ? '—' : String(roll.students)}
      note={
        roll.failed
          ? 'Source: POST /api/reports/gateAttendance — the request failed, so no captured roll is available.'
          : 'Source: POST /api/reports/gateAttendance — the same roll the attendance cards count. Entry and exit times are 0 in this capture, so presence cannot be derived.'
      }
      onClose={onClose}
    >
      <RowsState
        pending={roll.isPending}
        failed={roll.failed}
        loading="Loading the captured attendance roll…"
        failure="The attendance request failed, so its rows are unavailable."
      />
      {!roll.isPending && !roll.failed && rows.length === 0 ? (
        <p className="py-6 text-center text-sm text-gray-500">The captured attendance roll is empty.</p>
      ) : null}
      {!roll.isPending && !roll.failed && rows.length > 0 ? (
        <>
          <p className="mb-3 text-sm text-gray-600">
            {roll.students} students · {roll.rows} rows · {roll.timed} with a usable entry/exit time · no staff roll
            captured
          </p>
          <table className="w-full border-collapse">
            <thead>
              <tr>
                <th className={TABLE_HEAD}>Name</th>
                <th className={TABLE_HEAD}>Class</th>
                <th className={TABLE_HEAD}>Admission No</th>
                <th className={TABLE_HEAD}>Entry</th>
                <th className={TABLE_HEAD}>Exit</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.admissionNo ?? `${row.name ?? ''}-${row.studentClass ?? ''}`}>
                  <td className={TABLE_CELL}>{row.name ?? '—'}</td>
                  <td className={TABLE_CELL}>
                    {row.studentClass ?? '—'}
                    {row.studentSection ? `-${row.studentSection}` : ''}
                  </td>
                  <td className={TABLE_CELL}>{row.admissionNo ?? '—'}</td>
                  <td className={TABLE_CELL}>{formatWhen(row.entryTime)}</td>
                  <td className={TABLE_CELL}>{formatWhen(row.exitTime)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      ) : null}
    </RowsDialogShell>
  )
}

function ViewIcon({ size = 18 }: { size?: number }) {
  return (
    <svg width={size} height={size} xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 16" fill="grey">
      <path d="M8 9.5a1.5 1.5 0 1 0 0-3 1.5 1.5 0 0 0 0 3Z" />
      <path
        fillRule="evenodd"
        d="M1.38 8.28a.87.87 0 0 1 0-.566 7.003 7.003 0 0 1 13.238.006.87.87 0 0 1 0 .566A7.003 7.003 0 0 1 1.379 8.28ZM11 8a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z"
        clipRule="evenodd"
      />
    </svg>
  )
}

function ViewButton({ pr = 'pr-1', card }: { pr?: string; card: string }) {
  const open = useContext(CardActionContext)
  return (
    <div
      className={`cursor-pointer ${pr}`}
      title="View"
      role="button"
      tabIndex={0}
      aria-label={`View ${card}`}
      onClick={() => open(card, 'view')}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          open(card, 'view')
        }
      }}
    >
      <ViewIcon />
    </div>
  )
}

function SettingsButton({ card }: { card: string }) {
  const open = useContext(CardActionContext)
  return (
    <div
      className="cursor-pointer pr-2"
      title="Settings"
      role="button"
      tabIndex={0}
      aria-label={`Settings for ${card}`}
      onClick={() => open(card, 'settings')}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          open(card, 'settings')
        }
      }}
    >
      <img className="h-6 w-6 p-1" src="/icons/setting_1.svg" alt="Setting" />
    </div>
  )
}

function Header({ title, settings = false, viewPr = 'pr-1' }: { title: string; settings?: boolean; viewPr?: string }) {
  return (
    <div className={`flex items-center justify-between px-2 ${settings ? 'gap-0' : ''}`}>
      <h3 className="text-lg font-semibold">{title}</h3>
      {settings ? (
        <div className="flex items-center">
          <SettingsButton card={title} />
          <ViewButton pr="" card={title} />
        </div>
      ) : (
        <ViewButton pr={viewPr} card={title} />
      )}
    </div>
  )
}

function Chevron() {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      focusable="false"
      height="1em"
      role="presentation"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.5"
      viewBox="0 0 24 24"
      width="1em"
      className="absolute end-3 h-4 w-4"
    >
      <path d="m6 9 6 6 6-6" />
    </svg>
  )
}

function DateSelect({ value = 'Current Month' }: { value?: string }) {
  const [notice, setNotice] = useState('')

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 2600)
    return () => clearTimeout(timer)
  }, [notice])

  /**
   * The captured build has no date-range popover for these card headers, so the
   * control explains itself instead of looking like a dropdown that never opens.
   */
  const explain = () => setNotice('Date range selection is not available in this captured build.')

  return (
    <>
      <div className="flex items-center justify-between gap-3 rounded-2xl border px-1 py-2">
      <div className="relative flex w-full flex-col justify-end">
        <button
          type="button"
          aria-label={`Date range: ${value}`}
          title="Date range selection is not available in this captured build"
          onClick={explain}
          className="relative inline-flex h-8 min-h-8 w-full flex-row items-center gap-3 rounded-large border-medium border-default-200 px-2 shadow-sm outline-none"
        >
          <div
            className="inline-flex h-full min-h-4 items-center gap-1.5 box-border"
            style={{ width: 'calc(100% - 1.5rem)' }}
          >
            <svg width="15" height="16" viewBox="0 0 21 22" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path
                d="M18.5725 1.68841H16.0399V0.844207C16.0399 0.620309 15.951 0.405582 15.7927 0.247262C15.6343 0.0889429 15.4196 0 15.1957 0C14.9718 0 14.7571 0.0889429 14.5988 0.247262C14.4405 0.405582 14.3515 0.620309 14.3515 0.844207V1.68841H5.90945V0.844207C5.90945 0.620309 5.8205 0.405582 5.66219 0.247262C5.50387 0.0889429 5.28914 0 5.06524 0C4.84134 0 4.62662 0.0889429 4.4683 0.247262C4.30998 0.405582 4.22103 0.620309 4.22103 0.844207V1.68841H1.68841C1.24062 1.68841 0.811164 1.8663 0.494525 2.18294C0.177886 2.49958 0 2.92903 0 3.37683V20.261C0 20.7088 0.177886 21.1382 0.494525 21.4549C0.811164 21.7715 1.24062 21.9494 1.68841 21.9494H18.5725C19.0203 21.9494 19.4498 21.7715 19.7664 21.4549C20.0831 21.1382 20.261 20.7088 20.261 20.261V3.37683C20.261 2.92903 20.0831 2.49958 19.7664 2.18294C19.4498 1.8663 19.0203 1.68841 18.5725 1.68841ZM5.48734 17.7283C5.23689 17.7283 4.99206 17.6541 4.78382 17.5149C4.57558 17.3758 4.41327 17.178 4.31743 16.9466C4.22158 16.7152 4.19651 16.4606 4.24537 16.215C4.29423 15.9693 4.41483 15.7437 4.59193 15.5666C4.76902 15.3895 4.99466 15.2689 5.2403 15.2201C5.48594 15.1712 5.74055 15.1963 5.97194 15.2921C6.20333 15.388 6.4011 15.5503 6.54024 15.7585C6.67939 15.9668 6.75365 16.2116 6.75365 16.462C6.75365 16.7979 6.62024 17.12 6.38276 17.3574C6.14528 17.5949 5.82319 17.7283 5.48734 17.7283ZM10.1305 17.7283C9.88003 17.7283 9.6352 17.6541 9.42696 17.5149C9.21871 17.3758 9.05641 17.178 8.96056 16.9466C8.86472 16.7152 8.83964 16.4606 8.8885 16.215C8.93736 15.9693 9.05797 15.7437 9.23507 15.5666C9.41216 15.3895 9.6378 15.2689 9.88344 15.2201C10.1291 15.1712 10.3837 15.1963 10.6151 15.2921C10.8465 15.388 11.0442 15.5503 11.1834 15.7585C11.3225 15.9668 11.3968 16.2116 11.3968 16.462C11.3968 16.7979 11.2634 17.12 11.0259 17.3574C10.7884 17.5949 10.4663 17.7283 10.1305 17.7283ZM10.1305 13.5073C9.88003 13.5073 9.6352 13.433 9.42696 13.2939C9.21871 13.1548 9.05641 12.957 8.96056 12.7256C8.86472 12.4942 8.83964 12.2396 8.8885 11.994C8.93736 11.7483 9.05797 11.5227 9.23507 11.3456C9.41216 11.1685 9.6378 11.0479 9.88344 10.999C10.1291 10.9502 10.3837 10.9752 10.6151 11.0711C10.8465 11.1669 11.0442 11.3292 11.1834 11.5375C11.3225 11.7457 11.3968 11.9905 11.3968 12.241C11.3968 12.5768 11.2634 12.8989 11.0259 13.1364C10.7884 13.3739 10.4663 13.5073 10.1305 13.5073ZM14.7736 17.7283C14.5232 17.7283 14.2783 17.6541 14.0701 17.5149C13.8619 17.3758 13.6995 17.178 13.6037 16.9466C13.5079 16.7152 13.4828 16.4606 13.5316 16.215C13.5805 15.9693 13.7011 15.7437 13.8782 15.5666C14.0553 15.3895 14.2809 15.2689 14.5266 15.2201C14.7722 15.1712 15.0268 15.1963 15.2582 15.2921C15.4896 15.388 15.6874 15.5503 15.8265 15.7585C15.9657 15.9668 16.0399 16.2116 16.0399 16.462C16.0399 16.7979 15.9065 17.12 15.669 17.3574C15.4316 17.5949 15.1095 17.7283 14.7736 17.7283ZM14.7736 13.5073C14.5232 13.5073 14.2783 13.433 14.0701 13.2939C13.8619 13.1548 13.6995 12.957 13.6037 12.7256C13.5079 12.4942 13.4828 12.2396 13.5316 11.994C13.5805 11.7483 13.7011 11.5227 13.8782 11.3456C14.0553 11.1685 14.2809 11.0479 14.5266 10.999C14.7722 10.9502 15.0268 10.9752 15.2582 11.0711C15.4896 11.1669 15.6874 11.3292 15.8265 11.5375C15.9657 11.7457 16.0399 11.9905 16.0399 12.241C16.0399 12.5768 15.9065 12.8989 15.669 13.1364C15.4316 13.3739 15.1095 13.5073 14.7736 13.5073ZM18.5725 6.75365H1.68841V3.37683H4.22103V4.22103C4.22103 4.44493 4.30998 4.65966 4.4683 4.81798C4.62662 4.9763 4.84134 5.06524 5.06524 5.06524C5.28914 5.06524 5.50387 4.9763 5.66219 4.81798C5.8205 4.65966 5.90945 4.44493 5.90945 4.22103V3.37683H14.3515V4.22103C14.3515 4.44493 14.4405 4.65966 14.5988 4.81798C14.7571 4.9763 14.9718 5.06524 15.1957 5.06524C15.4196 5.06524 15.6343 4.9763 15.7927 4.81798C15.951 4.65966 16.0399 4.44493 16.0399 4.22103V3.37683H18.5725V6.75365Z"
                fill="#293050"
              />
            </svg>
            <span className="w-full truncate text-start text-small font-normal" style={{ color: '#000' }}>
              {value}
            </span>
          </div>
          <Chevron />
        </button>
      </div>
      </div>

      {notice ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed z-50 rounded-lg bg-black px-4 py-2 text-sm text-white shadow-lg"
          style={{ right: 24, bottom: 24 }}
          onClick={() => setNotice('')}
        >
          {notice}
        </div>
      ) : null}
    </>
  )
}

/* ------------------------------------------------------------------ */
/* Row 1                                                               */
/* ------------------------------------------------------------------ */

function VehicleStatusCard() {
  /**
   * Provenance: `GET /api/dashboard?userid=FpIlVJE` returns five vehicles and
   * every one of them is `status: 2` / `userMessage: "Offline (…)"`. The donut
   * therefore reads `[0 moving, 0 stationary, 5 offline]` — the reference's
   * 17/8/2 body was never captured by the served fixture (it only exists in the
   * unserved `neotrack_offline/api-data.js`), so it is not replayed here.
   */
  const { data, isPending } = useDashboard()
  const vehicles = data ?? []
  /**
   * A failed load resolves an empty fallback, which is indistinguishable from a
   * captured payload with no vehicles. The monitor knows the difference, so an
   * empty card while a request is failing must say "unavailable", not "nothing
   * was captured".
   */
  const dashboardFailed = useRequestFailed('/api/dashboard')
  const unavailable = !isPending && dashboardFailed && vehicles.length === 0
  /* A zero-value slice makes ApexCharts emit a degenerate arc endpoint such as
     `1e-16`, and the browser rejects the path ("M e -16 6 A -6 -6 …") on every
     paint. Drop empty buckets instead of feeding them to the donut. */
  const buckets = [
    { label: 'Moving', value: vehicles.filter((vehicle) => vehicle.state === 'moving').length, color: '#349c42' },
    { label: 'Stationary', value: vehicles.filter((vehicle) => vehicle.state === 'stopped').length, color: '#164ea4' },
    { label: 'Offline', value: vehicles.filter((vehicle) => vehicle.state === 'offline').length, color: '#ffb231' },
  ].filter((bucket) => bucket.value > 0)
  const series = buckets.map((bucket) => bucket.value)
  const total = series.reduce((sum, value) => sum + value, 0)
  const reduceMotion = useReducedMotion()

  const options: ApexOptions = {
    chart: {
      type: 'donut',
      fontFamily: 'Helvetica, Arial, sans-serif',
      /* Arc sweep on first paint only. `dynamicAnimation` stays off so a
         refetch/update redraws the settled geometry instead of re-sweeping. */
      animations: {
        enabled: !reduceMotion,
        speed: 900,
        animateGradually: { enabled: false },
        dynamicAnimation: { enabled: false },
      },
    },
    labels: buckets.map((bucket) => bucket.label),
    colors: buckets.map((bucket) => bucket.color),
    legend: {
      show: true,
      position: 'bottom',
      fontFamily: 'Helvetica, Arial, sans-serif',
      fontSize: '12px',
      /* Reference draws a 7px-radius dot with a 1px white ring inside the 16px
         marker box (radius 8 / no stroke made ours look 2px too fat). */
      markers: { size: 7, strokeWidth: 1 },
      itemMargin: { horizontal: 5, vertical: 4 },
      labels: { colors: '#000000' },
      formatter: (seriesName: string, opts?: { w?: { globals?: { series?: number[] } }; seriesIndex?: number }) =>
        `${seriesName}: ${opts?.w?.globals?.series?.[opts?.seriesIndex ?? 0] ?? 0}`,
    },
    dataLabels: { enabled: false },
    stroke: { width: 2, colors: ['#ffffff'] },
    plotOptions: {
      pie: {
        donut: {
          size: '75%',
          labels: {
            show: true,
            name: { show: true },
            value: {
              show: true,
              fontSize: '18px',
              fontWeight: 600,
              fontFamily: 'Helvetica, Arial, sans-serif',
              color: '#000',
            },
            total: {
              show: true,
              showAlways: true,
              label: 'Vehicles',
              fontSize: '18px',
              fontWeight: 600,
              fontFamily: 'Helvetica, Arial, sans-serif',
              color: '#000',
            },
          },
        },
      },
    },
    tooltip: { enabled: true },
  }

  return (
    <Card>
      <div className="p-2">
        <div className="grid-cols grid w-full flex-row items-center gap-0">
          <Header title="Vehicle Status" />
          <div className="flex items-center justify-between px-2" />
        </div>
        <div className="flex items-center justify-center" title={`Source: GET /api/dashboard?userid=FpIlVJE (${unavailable ? '—' : total} vehicles)`}>
          {isPending ? (
            <MetricState>Loading vehicle status…</MetricState>
          ) : unavailable ? (
            <MetricState>Vehicle data is unavailable — the request failed.</MetricState>
          ) : total === 0 ? (
            <MetricState>No vehicles in the captured dashboard payload.</MetricState>
          ) : (
            <SizedChart width={320} fluid>
              <Chart options={options} series={series} type="donut" width="100%" height={250} />
            </SizedChart>
          )}
        </div>
      </div>
    </Card>
  )
}

function TripStatusCard() {
  /**
   * Provenance: `GET /api/trips?userId=FpIlVJE&instituteId=1439` lists 11 trips
   * (2/2/2/2/3) and every one of them is already completed, so "In Progress" is
   * derived as total − completed instead of the reference's 59/20/25, which no
   * served fixture contains.
   */
  const { data, isPending } = useTrips()
  const vehicles = data?.vehicles ?? []
  const total = vehicles.reduce((sum, vehicle) => sum + (vehicle.totalTrips ?? 0), 0)
  const completed = vehicles.reduce((sum, vehicle) => sum + (vehicle.completedTrips ?? 0), 0)
  const inProgress = Math.max(total - completed, 0)
  const hasRows = vehicles.length > 0
  // A failed load resolves a tagged fallback; `useTrips` does not reshape it, so
  // the tag names this request precisely and a neighbour's failure cannot
  // relabel healthy-but-empty trips as unavailable.
  const failed = isDegradedApiPayload(data)
  const unavailable = !isPending && failed && !hasRows
  const shown = (value: number) => (isPending ? '…' : hasRows ? String(value) : '—')

  return (
    <Card>
      <div className="p-2 text-center">
        <div className="grid-cols grid w-full flex-row gap-0">
          <Header title="Trip Status" />
          <div className="flex items-center justify-between px-2" />
        </div>
        <div className="grid w-full grid-cols-1 gap-2 pt-4 sm:grid-cols-2 lg:grid-cols-3">
          <div className="rounded-2xl border bg-[#000000] p-4 text-[#FFFFFF]">
            <div className="flex items-start justify-center pt-2">
              <div className="flex items-center">
                <img className="h-14 w-14 max-w-xs p-3" src="/icons/trip.svg" alt="Trip" />
              </div>
            </div>
            <p className="pt-1 text-sm font-semibold">Total</p>
            <p className="pt-1 text-xl font-semibold">{shown(total)}</p>
          </div>
          <div className="rounded-2xl border bg-[#FFC727] p-4 text-[#FFFFFF]">
            <div className="flex items-start justify-center pt-2">
              <div className="flex items-center">
                <img className="h-14 w-14 max-w-xs p-3" src="/icons/trip.svg" alt="Trip" />
              </div>
            </div>
            <p className="pt-1 text-sm font-semibold">In Progress</p>
            <p className="pt-1 text-xl font-semibold">{shown(inProgress)}</p>
          </div>
          <div className="rounded-2xl border bg-[#E5E7EB] p-4">
            <div className="flex items-start justify-center pt-2">
              <div className="flex items-center">
                <img className="h-14 w-14 max-w-xs p-3" src="/icons/tick-circle.svg" alt="Trip" />
              </div>
            </div>
            <p className="pt-1 text-sm font-semibold">Completed</p>
            <p className="pt-1 text-xl font-semibold">{shown(completed)}</p>
          </div>
        </div>
        {!isPending && !hasRows ? (
          <p className="pt-2 text-sm text-gray-500" role="status">
            {unavailable ? 'Trip data is unavailable — the request failed.' : 'No trips in the captured payload.'}
          </p>
        ) : null}
      </div>
    </Card>
  )
}

function DistanceDrivenCard() {
  /**
   * Provenance: the five captured vehicles carry `distance` in metres
   * (48891.023 + 62894.247 + 53425.425 + 38478.521 + 66226.929 = 269,916.145 m),
   * i.e. 269.92 km. The captured payload has no scheduled / unscheduled split,
   * so the two reference figures (1060.00 / 405.12) are not invented back.
   */
  const { data, isPending } = useDashboard()
  const vehicles = data ?? []
  const metres = vehicles.reduce((sum, vehicle) => sum + (vehicle.distance ?? 0), 0)
  const hasRows = vehicles.length > 0
  // `Not captured` describes the served fixture; a failed request is a
  // different fact and must not be narrated as an empty capture.
  const dashboardFailed = useRequestFailed('/api/dashboard')
  const unavailable = !isPending && dashboardFailed && !hasRows

  return (
    <Card>
      <div className="p-2">
        <div className="grid-cols grid w-full flex-row gap-0">
          <Header title="Distance Driven" />
          <div className="flex items-center justify-between px-2" />
        </div>
        <div className="rounded-2xl bg-neo-white">
          <div className="justify-left flex items-center" title="Source: sum of `distance` (metres) over GET /api/dashboard?userid=FpIlVJE">
            <img className="h-12 w-12 max-w-xs p-2" src="/icons/dashboard_distance_1.svg" alt="Trip" />
            <p className="text-2xl font-semibold">
              {isPending ? 'Loading…' : hasRows ? `${(metres / 1000).toFixed(2)} kms` : unavailable ? '—' : 'Not captured'}
            </p>
          </div>
          <div className="grid grid-cols-1 gap-2 pt-4 sm:grid-cols-2">
            <div className="ml-2 border-l-2 border-dashed pl-3 pt-3">
              <p className="text-2xl font-semibold text-[#349C42]">—</p>
              <p className="text-sm font-semibold">Scheduled</p>
            </div>
            <div className="mr-2 border-l-2 border-r-2 border-dashed pl-3 pt-3">
              <p className="text-2xl font-semibold text-[#11428C]">—</p>
              <p className="text-sm font-semibold">Unscheduled</p>
            </div>
          </div>
          <p className="px-2 pb-2 pt-2 text-xs text-gray-500" role="status">
            {isPending
              ? 'Loading the captured distances…'
              : hasRows
                ? 'The captured dashboard payload has no scheduled / unscheduled split.'
                : unavailable
                  ? 'Distance data is unavailable — the request failed.'
                  : 'No distances in the captured dashboard payload.'}
          </p>
        </div>
      </div>
    </Card>
  )
}

/* ------------------------------------------------------------------ */
/* Row 2                                                               */
/* ------------------------------------------------------------------ */

interface AttendanceRow {
  date?: number
  name?: string
  studentClass?: string
  studentSection?: string
  admissionNo?: string
  entryTime?: number
  exitTime?: number
  guardianName?: string
}

interface AttendanceTablePayload {
  reportData?: AttendanceRow[]
  columns?: Array<Record<string, unknown>>
}

/**
 * `POST /api/reports/gateAttendance` is the only attendance payload captured for
 * this build. It is a student roll: 234 unique admission numbers, with every
 * `entryTime` / `exitTime` set to 0. It therefore proves who is enrolled, not who
 * was present, and it carries no staff at all — so only the roll size may be
 * printed as a figure.
 */
function useAttendanceRoll() {
  const gate = useApiEndpoint<AttendanceTablePayload>(['reports', 'gateAttendance'], '/api/reports/gateAttendance', {
    method: 'POST',
  })
  const rows = gate.data?.reportData ?? []
  const students = new Set(rows.map((row) => row.admissionNo).filter(Boolean)).size
  const timed = rows.filter((row) => (row.entryTime ?? 0) > 0 || (row.exitTime ?? 0) > 0).length
  return {
    isPending: gate.isPending,
    failed: isDegradedApiPayload(gate.data),
    rows: rows.length,
    students,
    timed,
    hasRoll: students > 0,
  }
}

function BusAttendanceCard() {
  const roll = useAttendanceRoll()
  const total = roll.isPending ? '…' : roll.failed || !roll.hasRoll ? '—' : String(roll.students)
  return (
    <Card>
      <div className="p-2">
        <Header title="Bus Attendance" viewPr="" />
        <div className="flex items-center justify-between px-2" />
        <div className="flex flex-col gap-2 pt-2">
          <div>
            <div className="rounded-full border-[#DBEAFE] bg-[#DBEAFE]">
              <div className="justify-left flex items-center">
                <img className="h-8 w-8 max-w-xs p-1.5" src="/icons/UserGroup.svg" alt="Total Users" />
                <p className="text-sm font-semibold">
                  Total Students <span className="ml-2 text-base font-semibold">{total}</span>
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 flex-row gap-2 pt-2">
              <div className="border-r-2 border-dashed">
                <div className="justify-left flex items-center">
                  <img className="h-8 w-8 p-1.5" src="/icons/present.svg" alt="Present" />
                  <div className="pl-2">
                    <p className="text-xs text-slate-500">Present</p>
                    <p className="text-base font-semibold">—</p>
                  </div>
                </div>
              </div>
              <div>
                <div className="justify-left flex items-center">
                  <img className="h-8 w-8 max-w-xs p-1.5" src="/icons/absent.svg" alt="Absent" />
                  <div className="pl-2">
                    <p className="text-xs text-slate-500">Absent</p>
                    <p className="text-base font-semibold">—</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
          <hr className="border-dashed border-slate-200" />
          <div>
            <div className="rounded-full border-[#FFC7271A] bg-[#FFC7271A]">
              <div className="justify-left flex items-center">
                <img className="h-8 w-8 max-w-xs p-1.5" src="/icons/UserGroup.svg" alt="Total Staff" />
                <p className="text-sm font-semibold">
                  Total Staff <span className="ml-2 text-base font-semibold">—</span>
                </p>
              </div>
            </div>
            <div className="grid grid-cols-2 flex-row gap-2 pt-2">
              <div className="border-r-2 border-dashed">
                <div className="justify-left flex items-center">
                  <img className="h-8 w-8 p-1.5" src="/icons/present.svg" alt="Present" />
                  <div className="pl-2">
                    <p className="text-xs text-slate-500">Present</p>
                    <p className="text-base font-semibold">—</p>
                  </div>
                </div>
              </div>
              <div>
                <div className="justify-left flex items-center">
                  <img className="h-8 w-8 max-w-xs p-1.5" src="/icons/absent.svg" alt="Absent" />
                  <div className="pl-2">
                    <p className="text-xs text-slate-500">Absent</p>
                    <p className="text-base font-semibold">—</p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        <p className="px-2 pt-1 text-xs text-gray-500" role="status">
          {roll.isPending
            ? 'Loading the captured attendance roll…'
            : roll.failed
              ? 'Attendance data is unavailable — the request failed.'
              : roll.hasRoll
                ? `POST /api/reports/gateAttendance captured ${roll.students} student records, but all ${roll.rows} rows have an entry/exit time of 0, so present and absent cannot be derived. No staff roll was captured.`
                : 'The captured gate-attendance payload is empty.'}
        </p>
      </div>
    </Card>
  )
}

function CampusAttendanceCard() {
  const campus = useApiEndpoint<AttendanceTablePayload>(
    ['reports', 'campusAttendance', 'v2'],
    '/api/reports/campusAttendance/v2',
    { method: 'POST' },
  )
  const rows = campus.data?.reportData ?? []
  const students = new Set(rows.map((row) => row.admissionNo).filter(Boolean)).size
  const failed = isDegradedApiPayload(campus.data)
  const hasRows = students > 0
  /* The captured envelope is a body-level failure served as HTTP 200, so the
     monitor only lists this path when the request itself could not complete.
     That is the difference between "the capture carries nothing" and "the
     request failed". */
  const { paths } = useApiFailure()
  const requestFailed =
    !campus.isPending && paths.some((path) => path.startsWith('/api/reports/campusAttendance/v2'))
  const value = (n: number | null) => (campus.isPending ? '…' : failed || !hasRows || n === null ? '—' : String(n))
  return (
    <Card>
      <div className="p-2">
        <Header title="Campus Attendance" />
        {/* A 309px card (1024px, 3-up grid) cannot hold the "Total Students"
            tile beside the present/absent column: the tile's 56px icon plus its
            label exceed the 1fr track, so the split grid overflowed its own
            border. Stack until the card is wide enough (xl keeps 1440 intact). */}
        <div className="grid grid-cols-1 gap-4 px-2 pt-3 xl:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
          <div className="flex flex-col gap-3">
            <div className="flex items-center gap-3 rounded-2xl bg-blue-50 p-3">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-neo-white shadow-sm">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <circle cx="12" cy="7.5" r="4" fill="#3B82F6" />
                  <path d="M4 20c0-4.418 3.582-7.5 8-7.5s8 3.082 8 7.5" stroke="#3B82F6" strokeWidth="2" strokeLinecap="round" fill="none" />
                </svg>
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-500">
                  Total
                  <br />
                  Students
                </p>
                <p className="mt-1 text-2xl font-semibold text-slate-800">{value(students)}</p>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-2xl bg-yellow-50 p-3">
              <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-neo-white shadow-sm">
                <svg width="26" height="26" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <circle cx="12" cy="7.5" r="4" fill="#EAB308" />
                  <path d="M4 20c0-4.418 3.582-7.5 8-7.5s8 3.082 8 7.5" stroke="#EAB308" strokeWidth="2" strokeLinecap="round" fill="none" />
                </svg>
              </div>
              <div>
                <p className="text-sm font-semibold text-slate-500">
                  Total
                  <br />
                  Staff
                </p>
                <p className="mt-1 text-2xl font-semibold text-slate-800">{value(null)}</p>
              </div>
            </div>
          </div>

          <div className="flex flex-col justify-center gap-2">
            <div>
              <div className="mb-2 flex items-center gap-1.5">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M12 2a10 10 0 0 1 0 20V2z" fill="#3B82F6" />
                </svg>
                <p className="text-xs font-semibold uppercase tracking-wide text-blue-500">Students</p>
              </div>
              <div className="flex items-center justify-between text-sm text-slate-600">
                <span>Present</span>
                <span className="font-semibold">{value(null)}</span>
              </div>
              <div className="flex items-center justify-between text-sm text-slate-600">
                <span>Absent</span>
                <span className="font-semibold">{value(null)}</span>
              </div>
              <div className="mt-2 flex items-center gap-2">
                <div className="h-[6px] flex-1 rounded-full bg-slate-100" />
                <span className="text-xs text-gray-500">{campus.isPending ? '…' : '—'}</span>
              </div>
            </div>
            <hr className="my-1 border-dashed border-slate-200" />
            <div>
              <div className="mb-2 flex items-center gap-1.5">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M12 2a10 10 0 0 1 0 20V2z" fill="#EAB308" />
                </svg>
                <p className="text-xs font-semibold uppercase tracking-wide text-yellow-500">Staff</p>
              </div>
              <div className="flex items-center justify-between text-sm text-slate-600">
                <span>Present</span>
                <span className="font-semibold">{value(null)}</span>
              </div>
              <div className="flex items-center justify-between text-sm text-slate-600">
                <span>Absent</span>
                <span className="font-semibold">{value(null)}</span>
              </div>
              <div className="mt-2 flex items-center gap-2">
                <div className="h-[6px] flex-1 rounded-full bg-slate-100" />
                <span className="text-xs text-gray-500">{campus.isPending ? '…' : '—'}</span>
              </div>
            </div>
          </div>
          <p className="px-2 pt-3 text-xs text-gray-500" role="status">
            {campus.isPending
              ? 'Loading the captured campus attendance…'
              : requestFailed
                ? 'The campus attendance request failed, so no campus counts are available.'
                : failed
                  ? 'POST /api/reports/campusAttendance/v2 was captured as a failure envelope ("No data available"), so no campus counts are shown.'
                  : hasRows
                    ? 'Present and absent counts are not part of the captured campus payload.'
                    : 'No campus attendance records in the captured payload.'}
          </p>
        </div>
      </div>
    </Card>
  )
}

function TotalAttendanceCard() {
  const roll = useAttendanceRoll()
  const students = roll.isPending ? '…' : roll.failed || !roll.hasRoll ? '—' : String(roll.students)
  return (
    <Card>
      <div className="p-2">
        <Header title="Total Attendance" viewPr="" />
        <div className="flex items-center justify-between px-2" />
        <div className="mt-5 block rounded-full border-[#FFC7271A] bg-[#FFC7271A]" />
        <div className="grid grid-cols-1 gap-2 p-1 sm:grid-cols-2">
          <div className="flex flex-col items-center">
            <p className="w-full px-2 text-xs font-semibold uppercase tracking-wide text-blue-500">Students</p>
            <div className="flex h-[143px] w-[140px] flex-col items-center justify-center">
              <p className="text-2xl font-semibold text-slate-800">{students}</p>
              <p className="text-xs text-gray-500">on the captured roll</p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-6 pt-2 xl:flex-nowrap">
              <MiniStat tone="blue" label="Present" value="—" icon="check" />
              <MiniStat tone="orange" label="Absent" value="—" icon="x" />
            </div>
          </div>
          <div className="flex flex-col items-center border-slate-200 sm:border-l sm:border-dashed">
            <p className="w-full px-2 text-xs font-semibold uppercase tracking-wide text-yellow-500">Staff</p>
            <div className="flex h-[143px] w-[140px] flex-col items-center justify-center">
              <p className="text-2xl font-semibold text-slate-800">—</p>
              <p className="text-xs text-gray-500">not captured</p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-6 pt-2 xl:flex-nowrap">
              <MiniStat tone="blue" label="Present" value="—" icon="check" />
              <MiniStat tone="orange" label="Absent" value="—" icon="x" />
            </div>
          </div>
        </div>
        <p className="px-2 pb-1 text-xs text-gray-500" role="status">
          {roll.isPending
            ? 'Loading the captured attendance roll…'
            : roll.failed
              ? 'Attendance data is unavailable — the request failed.'
              : roll.hasRoll
                ? `POST /api/reports/gateAttendance captured ${roll.students} student records with no usable entry/exit time, and no staff roll at all, so present and absent are not derivable.`
                : 'The captured gate-attendance payload is empty.'}
        </p>
      </div>
    </Card>
  )
}

function MiniStat({ tone, label, value, icon }: { tone: 'blue' | 'orange'; label: string; value: ReactNode; icon: 'check' | 'x' }) {
  return (
    <div className="flex items-center gap-2">
      <div className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full ${tone === 'blue' ? 'bg-blue-100' : 'bg-orange-100'}`}>
        {icon === 'check' ? (
          <svg className="h-4 w-4 text-blue-600" fill="currentColor" viewBox="0 0 20 20">
            <path
              fillRule="evenodd"
              d="M16.707 5.293a1 1 0 010 1.414l-7.364 7.364a1 1 0 01-1.414 0L3.293 9.293a1 1 0 011.414-1.414L8 11.172l6.293-6.293a1 1 0 011.414 0z"
              clipRule="evenodd"
            />
          </svg>
        ) : (
          <svg className="h-4 w-4 text-orange-600" fill="currentColor" viewBox="0 0 20 20">
            <path
              fillRule="evenodd"
              d="M4.293 4.293a1 1 0 011.414 0L10 8.586l4.293-4.293a1 1 0 111.414 1.414L11.414 10l4.293 4.293a1 1 0 01-1.414 1.414L10 11.414l-4.293 4.293a1 1 0 01-1.414-1.414L8.586 10 4.293 5.707a1 1 0 010-1.414z"
              clipRule="evenodd"
            />
          </svg>
        )}
      </div>
      <div>
        <p className="text-xs text-slate-500">{label}</p>
        <p className="text-base font-semibold">{value}</p>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Row 3                                                               */
/* ------------------------------------------------------------------ */

function SpeedDeviationCard() {
  const { speed } = useContext(LimitsContext)
  const fleet = useCapturedFleetSize()
  const denominator = fleet.isPending ? '…' : (fleet.total ?? '—')
  return (
    <Card>
      <div className="p-3">
        <Header title="Speed Deviation" settings />
        <div className="flex items-center justify-between px-2" />
        <div className="justify-left flex block">
          <img className="h-12 w-12 max-w-xs p-2" src="/icons/ic_speed.svg" alt="Trip" />
        </div>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="p-3 pt-3">
            <p className="text-sm font-semibold text-slate-500">Deviation Count</p>
            <p className="text-4xl font-semibold">—</p>
            <p className="mt-2 text-sm font-semibold text-slate-500">Limit</p>
            <p className="text-4xl font-semibold">
              {speed}<span className="text-lg font-semibold"> kmph</span>
            </p>
          </div>
          <div className="p-1">
            <div className="flex items-start justify-center">
              <div className="flex items-center">
                <img src="/icons/speed_deviation.svg" alt="Speed Deviation" />
              </div>
            </div>
            <div className="-mt-10">
              <p className="text-center text-3xl font-semibold">
                —<span className="text-sm font-semibold text-slate-500">/{denominator}</span>
              </p>
              <p className="text-m text-center font-semibold text-slate-500">Deviated Vehicles</p>
            </div>
          </div>
        </div>
        <p className="px-3 pb-1 text-xs text-gray-500" role="status">
          Speed-deviation counts were not captured in this build — no captured payload carries an over-speed deviation
          breakdown, so no count or share is shown. The limit is the configured threshold from Limits, not a measurement.
        </p>
      </div>
    </Card>
  )
}

const DEVIATION_BARS = [0, 0, 0, 0, 0, 0, 0, 0, 0]

function DistanceDeviationCard() {
  const { distance } = useContext(LimitsContext)
  const fleet = useCapturedFleetSize()
  const denominator = fleet.isPending ? '…' : (fleet.total ?? '—')
  return (
    <Card>
      <div className="p-2">
        <Header title="Distance Deviation" settings />
        <div className="flex items-center justify-between px-2" />
        <div className="grid grid-cols-2 flex-row gap-1 pt-5">
          <div className="rounded bg-[#FFC7271A] p-3">
            <div className="justify-left flex">
              <img className="h-12 w-12 max-w-xs p-2" src="/icons/driver_1.svg" alt="Trip" />
            </div>
            <div className="mt-3">
              <p className="text-3xl font-semibold">
                —<span className="text-sm font-semibold text-slate-500">/{denominator}</span>
              </p>
              <p className="text-sm font-semibold text-slate-500">Deviated Vehicles</p>
            </div>
          </div>
          <div className="p-2">
            <div className="justify-left mt-1 flex">
              <p className="pr-1 text-xl font-semibold">
                {distance} <span className="text-sm font-semibold">kms</span>
              </p>
              <div className="ml-1 mt-1">
                <p className="rounded-lg bg-gray-800 px-2 py-0 text-xs text-yellow-300">Limit</p>
              </div>
            </div>
            <div className="flex justify-between">
              <p className="text-xs font-semibold text-slate-500">Deviation</p>
              <p className="text-xs font-semibold">—</p>
            </div>
            <div className="items-center">
              <div className="mt-4 flex flex-col text-[#FFC727]">
                <div className="flex justify-between">
                  <span className="items-start text-xs">0</span>
                  <span className="items-center text-xs">50</span>
                  <span className="items-end text-xs">100</span>
                </div>
                <div className="flex justify-between gap-x-2">
                  {DEVIATION_BARS.map((value, index) => (
                    <div key={index} className="h-14 w-2 rounded bg-gray-200">
                      <div className="h-14 rounded bg-[#FFC727]" style={{ width: value === 0 ? '0px' : `${value}%` }} />
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
          <p className="px-2 pb-1 text-xs text-gray-500" role="status">
            Distance-deviation counts were not captured in this build, so neither the deviation count nor its share is
            shown; the histogram bars stay empty because no bucket was captured. The limit is the configured threshold
            from Limits, not a measurement. {denominator === '—' ? 'The fleet size is unavailable as well.' : ''}
          </p>
        </div>
      </div>
    </Card>
  )
}

function ExpenseSummaryCard() {
  /**
   * Provenance: `POST /api/fleet/expense/summary` — the same payload
   * /expensereports reads — reports ₹26,486.84 total (₹3,136.84 fuel,
   * ₹23,350.00 maintenance, ₹0.00 miscellaneous). The reference card printed a
   * hardcoded ₹0 with 0% shares, which contradicted the expenses page.
   */
  const { data, isPending } = useExpenseSummary()
  const summary = data?.reportData?.summary
  const total = summary?.totalExpense ?? 0
  const fuel = summary?.fuelExpense ?? 0
  const maintenance = summary?.maintenanceExpense ?? 0
  const misc = summary?.miscExpense ?? 0
  /**
   * The failure fallback for this endpoint is `{ reportData: { summary: {} } }`,
   * so every figure above silently defaults to 0. A failed load is not a settled
   * ₹0.00 with 0.0% shares: only a summary that actually carries numbers may be
   * printed, and no values plus a failing request means "unavailable".
   */
  const failed = isDegradedApiPayload(data)
  const hasSummary =
    typeof summary?.totalExpense === 'number' ||
    typeof summary?.fuelExpense === 'number' ||
    typeof summary?.maintenanceExpense === 'number' ||
    typeof summary?.miscExpense === 'number'
  const unavailable = !isPending && failed && !hasSummary
  const money = (value: number) =>
    `₹ ${value.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
  const pct = (value: number) => (total > 0 ? ((value / total) * 100).toFixed(1) : '0.0')
  // A share is meaningless until the totals land: the in-flight card used to
  // print "0.0%" for a few frames, which reads as a settled measurement.
  const share = (value: number) => {
    if (isPending) return '…'
    if (unavailable || !hasSummary) return '—'
    return `${pct(value)}%`
  }
  const shown = (value: string) => (isPending ? '…' : unavailable ? '—' : value)

  return (
    /* `min-w-0` keeps this card's min-content width out of the dashboard grid's
       track sizing: at 1024px the 3-column track is ~311px and the donut plus
       the three amount rows would otherwise widen the whole document. The rows
       below wrap instead, which leaves the 1440px layout untouched. */
    <div className="min-w-0 rounded-xl border bg-neo-white">
      <div className="grid grid-flow-row gap-1 px-2">
        <div className="flex items-center justify-between p-2">
          <h3 className="text-lg font-semibold">Expense Summary</h3>
          <ViewButton pr="pr-2" card="Expense Summary" />
        </div>
        <DateSelect value="Current Month" />
        <div className="flex flex-wrap gap-x-10 gap-y-2 p-2">
          <div className="flex flex-col items-center justify-center gap-1">
            <div className="flex flex-col items-center justify-center">
              <p className="text-xl font-bold">{shown(money(total))}</p>
              <p className="text-sm font-normal text-gray-600">Total Expenses</p>
            </div>
            <div>
              <div style={{ minHeight: 123 }}>
                <ExpenseDonut total={total} fuel={fuel} maintenance={maintenance} misc={misc} pending={isPending} unavailable={unavailable} />
              </div>
            </div>
          </div>
          <div className="flex flex-col gap-4">
            <ExpenseRow tone="orange" label={`Fuel- ${share(fuel)}`} value={shown(money(fuel))} icon="fuel" />
            <ExpenseRow tone="blue" label={`Maintenance-${share(maintenance)}`} value={shown(money(maintenance))} icon="wrench" />
            <ExpenseRow tone="green" label={`Miscellaneous-${share(misc)}`} value={shown(money(misc))} icon="misc" />
          </div>
        </div>
        <p className="px-2 pb-2 text-[11px] text-gray-500" role="status">
          {unavailable
            ? 'The expense summary request failed, so the totals and shares are unavailable.'
            : 'Totals replay the captured expense summary; the period selector is a captured control and does not re-scope them.'}
        </p>
      </div>
    </div>
  )
}

function ExpenseDonut({ total, fuel, maintenance, misc, pending, unavailable = false }: { total: number; fuel: number; maintenance: number; misc: number; pending: boolean; unavailable?: boolean }) {
  const reduceMotion = useReducedMotion()
  /* A zero-value slice makes ApexCharts emit a degenerate arc endpoint such as
     `1e-16`, and the browser then rejects the path ("Expected number, 'M e -16
     6 A -6 -6 …'") on every dashboard paint. Only real spend gets a slice. */
  const slices = [
    { label: 'Fuel', value: fuel, color: '#FF9F0A' },
    { label: 'Maintenance', value: maintenance, color: '#0067FF' },
    { label: 'Miscellaneous', value: misc, color: '#349C42' },
  ].filter((slice) => Number.isFinite(slice.value) && slice.value > 0)
  const hasSplit = total > 0 && slices.length > 0
  const options: ApexOptions = {
    chart: {
      type: 'donut',
      fontFamily: 'Helvetica, Arial, sans-serif',
      animations: {
        enabled: !reduceMotion,
        speed: 900,
        animateGradually: { enabled: false },
        dynamicAnimation: { enabled: false },
      },
    },
    labels: hasSplit ? slices.map((slice) => slice.label) : ['Expenses'],
    colors: hasSplit ? slices.map((slice) => slice.color) : ['#E5E7EB'],
    legend: { show: false },
    dataLabels: { enabled: false },
    stroke: { width: 2, colors: ['#ffffff'] },
    tooltip: { enabled: false },
    plotOptions: {
      pie: {
        donut: {
          size: '75%',
          labels: {
            show: true,
            name: { show: false },
            value: {
              show: true,
              fontSize: '22px',
              fontWeight: 600,
              fontFamily: 'Helvetica, Arial, sans-serif',
              color: '#000',
              formatter: () =>
                pending ? '…' : unavailable ? '—' : total >= 1000 ? `₹${Math.round(total / 1000)}K` : `₹${Math.round(total)}`,
              offsetY: -5.5,
            },
            total: { show: false },
          },
        },
      },
    },
  }

  return (
    <SizedChart width={120}>
      <Chart
        /*
         * ApexCharts keeps the last `formatter` and only repaints the donut label
         * when the series changes. A failed load keeps `series=[1]`, so without a
         * new key the chart would sit on the in-flight "…" forever instead of the
         * "—" that says the figures are unknown.
         */
        key={pending ? 'pending' : unavailable ? 'unavailable' : 'values'}
        options={options}
        series={hasSplit ? slices.map((slice) => slice.value) : [1]}
        type="donut"
        width={120}
        height={123}
      />
    </SizedChart>
  )
}

function ExpenseRow({ tone, label, value, icon }: { tone: 'orange' | 'blue' | 'green'; label: string; value: string; icon: 'fuel' | 'wrench' | 'misc' }) {
  const bg = tone === 'orange' ? 'bg-orange-200' : tone === 'blue' ? 'bg-blue-200' : 'bg-green-200'
  return (
    <div className="flex gap-2">
      <div className={`flex h-10 w-10 items-center justify-center rounded-md ${bg}`}>
        {icon === 'fuel' ? (
          <svg width="20" height="20" viewBox="0 0 26 26" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M1.60751 3.21501C1.60751 1.44173 3.04924 0 4.82252 0H12.8601C14.6333 0 16.0751 1.44173 16.0751 3.21501V12.8601H16.4769C18.9183 12.8601 20.8976 14.8393 20.8976 17.2807V18.8882C20.8976 19.5563 21.4351 20.0938 22.1032 20.0938C22.7713 20.0938 23.3088 19.5563 23.3088 18.8882V11.1521C21.9224 10.7954 20.8976 9.53452 20.8976 8.03753V4.82252L19.2901 3.21501C18.848 2.77295 18.848 2.04957 19.2901 1.60751C19.7321 1.16544 20.4555 1.16544 20.8976 1.60751L24.7807 5.49064C25.3835 6.09345 25.7201 6.91228 25.7201 7.76627V8.43941V9.64504V11.2525V18.8882C25.7201 20.8875 24.1026 22.5051 22.1032 22.5051C20.1039 22.5051 18.4863 20.8875 18.4863 18.8882V17.2807C18.4863 16.1705 17.5871 15.2713 16.4769 15.2713H16.0751V22.5051C16.9642 22.5051 17.6826 23.2234 17.6826 24.1126C17.6826 25.0017 16.9642 25.7201 16.0751 25.7201H1.60751C0.718354 25.7201 0 25.0017 0 24.1126C0 23.2234 0.718354 22.5051 1.60751 22.5051V3.21501ZM4.82252 4.01877V8.84129C4.82252 9.28335 5.18421 9.64504 5.62627 9.64504H12.0563C12.4984 9.64504 12.8601 9.28335 12.8601 8.84129V4.01877C12.8601 3.5767 12.4984 3.21501 12.0563 3.21501H5.62627C5.18421 3.21501 4.82252 3.5767 4.82252 4.01877Z" fill="#FF9F0A" /></svg>
        ) : icon === 'wrench' ? (
          <svg width="20" height="20" viewBox="0 0 26 26" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M17.6826 16.0751C22.1233 16.0751 25.7201 12.4783 25.7201 8.03753C25.7201 7.26894 25.6096 6.52547 25.4086 5.81716C25.2529 5.27463 24.5848 5.15407 24.188 5.55092L20.3299 9.40894C20.1792 9.55964 19.9733 9.64504 19.7623 9.64504H16.8788C16.4368 9.64504 16.0751 9.28335 16.0751 8.84129V5.95782C16.0751 5.74684 16.1605 5.54087 16.3112 5.39017L20.1692 1.53215C20.566 1.1353 20.4405 0.467182 19.9029 0.311454C19.1946 0.110516 18.4512 0 17.6826 0C13.2418 0 9.64504 3.5968 9.64504 8.03753C9.64504 8.99701 9.81584 9.92133 10.1223 10.7753L0.999668 19.8979C0.361689 20.5359 0 21.405 0 22.3092C0 24.193 1.52713 25.7201 3.41093 25.7201C4.31515 25.7201 5.18421 25.3584 5.82219 24.7204L14.9448 15.5978C15.7988 15.9093 16.7231 16.0751 17.6826 16.0751ZM4.01877 20.4957C4.33852 20.4957 4.64518 20.6227 4.87128 20.8488C5.09737 21.0749 5.2244 21.3816 5.2244 21.7013C5.2244 22.0211 5.09737 22.3277 4.87128 22.5538C4.64518 22.7799 4.33852 22.907 4.01877 22.907C3.69901 22.907 3.39236 22.7799 3.16626 22.5538C2.94016 22.3277 2.81314 22.0211 2.81314 21.7013C2.81314 21.3816 2.94016 21.0749 3.16626 20.8488C3.39236 20.6227 3.69901 20.4957 4.01877 20.4957Z" fill="#0067FF" /></svg>
        ) : (
          <svg width="20" height="18" viewBox="0 0 29 25" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M1.77892 0H26.6839C27.6678 0 28.4628 0.794956 28.4628 1.77892V3.55785C28.4628 4.54181 27.6678 5.33677 26.6839 5.33677H1.77892C0.794956 5.33677 0 4.54181 0 3.55785V1.77892C0 0.794956 0.794956 0 1.77892 0ZM1.77892 7.11569H26.6839V21.3471C26.6839 23.3095 25.0884 24.9049 23.126 24.9049H5.33677C3.3744 24.9049 1.77892 23.3095 1.77892 21.3471V7.11569ZM8.89462 11.563C8.89462 12.0522 9.29488 12.4525 9.78408 12.4525H18.6787C19.1679 12.4525 19.5682 12.0522 19.5682 11.563C19.5682 11.0738 19.1679 10.6735 18.6787 10.6735H9.78408C9.29488 10.6735 8.89462 11.0738 8.89462 11.563Z" fill="#349C42" /></svg>
        )}
      </div>
      <div>
        <div className="font-bold">{value}</div>
        <div className="text-xs text-gray-500">{label}</div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Row 4                                                               */
/* ------------------------------------------------------------------ */

function InsuranceSummaryCard() {
  /**
   * Provenance: `POST /api/insurance/summary` lists two vehicles and both rows
   * carry `status: 3` ("No Data"), which is also what this card's dialog shows.
   * The reference's 25 active / 0 expired / 2 no-data is not in the capture, so
   * the card summarises the same rows the dialog renders.
   */
  const { data, isPending } = useInsuranceSummary()
  const counts = documentCounts(data?.reportData)
  // The empty fallback for a failed request looks exactly like "no documents on
  // file"; keep the two apart in the caption below.
  const failed = isDegradedApiPayload(data)
  const unavailable = !isPending && failed && counts.total === 0
  const shown = (value: number) => (isPending ? '…' : counts.total === 0 ? '—' : value)

  return (
    <Card>
      <div className="p-2">
        <div className="grid-cols grid w-full flex-row">
          <Header title="Insurance Summary" />
          <div className="flex items-center justify-between px-2" />
          <div className="flex h-full items-center justify-center p-2">
            <img src="/images/InsuranceGroup.svg" alt="Loading..." />
          </div>
          <div className="grid grid-cols-3 flex-row gap-2 p-1">
            <SummaryStat bar="bg-[#349C42]" value={shown(counts.active)} label="Active Policies" card="Insurance Summary" />
            <SummaryStat bar="bg-[#FF5555]" value={shown(counts.expired)} label="Expired Policies" card="Insurance Summary" />
            <SummaryStat bar="bg-[#A3A4A4]" value={shown(counts.noData)} label="No Data" card="Insurance Summary" />
          </div>
          {!isPending && counts.total === 0 ? (
            <p className="p-1 text-xs text-gray-500" role="status">
              {unavailable ? 'Insurance data is unavailable — the request failed.' : 'No insurance documents in the captured payload.'}
            </p>
          ) : null}
        </div>
      </div>
    </Card>
  )
}

/**
 * Counts a document row by its captured status code — 3 is the "No Data" cell
 * the dialogs print, 2 is expired and 1 is active. Rows without a known code
 * are counted as no-data rather than silently promoted to active.
 */
function documentCounts(rows: DocumentSummaryRow[] | undefined) {
  const list = rows ?? []
  let active = 0
  let expired = 0
  let noData = 0
  for (const row of list) {
    if (row.status === 1) active += 1
    else if (row.status === 2) expired += 1
    else noData += 1
  }
  return { active, expired, noData, total: list.length }
}

function SummaryStat({ bar, value, label, card }: { bar: string; value: number | string; label: string; card: string }) {
  const open = useContext(CardActionContext)
  const activate = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    open(card, 'view')
  }
  return (
    <div
      className="cursor-pointer p-1"
      role="button"
      tabIndex={0}
      onClick={() => open(card, 'view')}
      onKeyDown={activate}
    >
      <div className="flex items-center">
        <div className={`h-4 w-1 rounded-2xl neo-chart-bar-y ${bar}`} />
        <p className="pl-3 text-2xl font-semibold">{value}</p>
      </div>
      <p className="text-xs font-semibold">{label}</p>
    </div>
  )
}

function PermitSummaryCard() {
  /**
   * Provenance: `POST /api/permit/summary` lists three vehicles, all
   * `status: 3` ("No Data"). Total, bar widths and percentages are computed
   * from those rows instead of replaying the reference's 27 / 24 / 88.89%.
   */
  const { data, isPending } = usePermitSummary()
  const counts = documentCounts(data?.reportData)
  const pct = (value: number) => (counts.total === 0 ? 0 : (value / counts.total) * 100)
  // An empty count is also what a failed load resolves, so the zero must not be
  // attributed to the capture until the request is known to have succeeded.
  const failed = isDegradedApiPayload(data)
  const unavailable = !isPending && failed && counts.total === 0
  // Never print a measured-looking 0.00% before the summary answers: the legend
  // and the bar widths flip to 100% once it lands, which reads as a bug.
  const label = (value: number) => (isPending ? '…' : unavailable ? '—' : `${pct(value).toFixed(2)}%`)
  const barWidth = (value: number) => (isPending || unavailable ? '0%' : `${pct(value).toFixed(2)}%`)
  const shown = (value: number) => (isPending ? '…' : counts.total === 0 ? '—' : value)

  return (
    <Card>
      <div className="p-2">
        <Header title="Permit Summary" viewPr="" />
        <div className="flex items-center justify-between px-2" />
        <div className="flex flex-col gap-2">
          <div className="flex flex-col p-1">
            <div className="flex items-center justify-between">
              <div className="flex flex-col items-start text-xl font-semibold">
                <div className="flex items-center">
                  {isPending ? '…' : unavailable ? '—' : counts.total}
                  <span className="ml-3 text-sm text-slate-400">Total Permits</span>
                </div>
              </div>
            </div>
          </div>
          <div className="w-full">
            <div className="flex h-4 w-full overflow-hidden rounded-md">
              <div className="bg-green-500 neo-chart-bar-x" title={label(counts.active)} style={{ width: barWidth(counts.active) }} />
              <div className="bg-red-500 neo-chart-bar-x" title={label(counts.expired)} style={{ width: barWidth(counts.expired), animationDelay: '45ms' }} />
              <div className="bg-gray-300 neo-chart-bar-x" title={label(counts.noData)} style={{ width: barWidth(counts.noData), animationDelay: '90ms' }} />
            </div>
            <div className="mt-1 flex items-center justify-end gap-3 text-sm">
              <span className="inline-block h-3 w-3 rounded-full bg-green-500" />
              <span className="text-center">{label(counts.active)}</span>
              <span className="inline-block h-3 w-3 rounded-full bg-red-500" />
              <span className="text-center">{label(counts.expired)}</span>
              <span className="inline-block h-3 w-3 rounded-full bg-gray-300" />
              <span className="text-center">{label(counts.noData)}</span>
            </div>
          </div>
          <div className="grid grid-cols-3 flex-row gap-2 p-1">
            <SummaryStat bar="bg-[#349C42]" value={shown(counts.active)} label="Active Permits" card="Permit Summary" />
            <SummaryStat bar="" value={shown(counts.expired)} label="Expired Permits" card="Permit Summary" />
            <SummaryStat bar="bg-[#A3A4A4]" value={shown(counts.noData)} label="No Data" card="Permit Summary" />
          </div>
          {!isPending && counts.total === 0 ? (
            <p className="p-1 text-xs text-gray-500" role="status">
              {unavailable ? 'Permit data is unavailable — the request failed.' : 'No permits in the captured payload.'}
            </p>
          ) : null}
        </div>
      </div>
    </Card>
  )
}

function PollutionCertificateCard() {
  /**
   * Provenance: `POST /api/pollution/summary` lists three vehicles, all
   * `status: 3` ("No Data"), and every `validUpto` is 0 — so nothing is
   * expiring inside 30 days. Totals and ring percentages come from those rows.
   */
  const { data, isPending } = usePollutionSummary()
  const rows = data?.reportData ?? []
  const counts = documentCounts(rows)
  const pct = (value: number) => (counts.total === 0 ? 0 : Math.round((value / counts.total) * 100))
  const shown = (value: number) => (isPending ? '…' : counts.total === 0 ? '—' : value)
  // Empty counts are also a failed load's fallback; only a settled success may
  // present them as "none on file".
  const failed = isDegradedApiPayload(data)
  const unavailable = !isPending && failed && counts.total === 0
  const now = Date.now()
  const expiring = rows.filter((row) => {
    const validUpto = Number(row.validUpto ?? 0)
    return validUpto > now && validUpto <= now + 30 * 24 * 60 * 60 * 1000
  }).length

  return (
    <Card>
      <div className="p-2">
        <Header title="Pollution Certificate Summary" viewPr="" />
        <div className="flex items-center justify-between px-2" />
        <div className="flex items-center justify-between rounded-xl bg-[#FEF3E2] px-3 py-2">
          <div className="flex cursor-pointer flex-col">
            <div className="flex flex-row items-center gap-2">
              <div className="text-sm text-gray-500">Total</div>
              <div className="text-xl font-bold text-neo-black">{isPending ? '…' : unavailable ? '—' : counts.total}</div>
            </div>
          </div>
          <div className="flex items-center gap-6">
            <div>
              <p className="text-xs font-semibold text-[#EA580C]">Expiring</p>
              <p className="text-xs text-gray-500">Soon</p>
            </div>
            <div className="flex items-center gap-1 rounded-full bg-white px-3 py-1.5">
              <img className="h-5 w-5 max-w-xs p-1" src="/icons/bolt-blue.svg" alt="" />
              <p className="mr-2 text-xs">
                30 days <span className="text-[#006DED]">{isPending ? '…' : unavailable ? '—' : expiring} Permits</span>
              </p>
            </div>
          </div>
        </div>
        <div className="flex flex-row items-center justify-between gap-1 p-2" />
        <div className="flex flex-row items-center justify-between gap-2 p-1">
          <RingStat label="Active PC" value={counts.active} percent={pct(counts.active)} tone="success" card="Pollution Certificate Summary" pending={isPending} unknown={unavailable} />
          <RingStat label="Expired PC" value={counts.expired} percent={pct(counts.expired)} tone="danger" card="Pollution Certificate Summary" pending={isPending} unknown={unavailable} />
          <RingStat label="No Data" value={counts.noData} percent={pct(counts.noData)} tone="default" card="Pollution Certificate Summary" pending={isPending} unknown={unavailable} />
        </div>
        {!isPending && counts.total === 0 ? (
          <p className="p-1 text-xs text-gray-500" role="status">
            {unavailable
              ? 'Pollution certificate data is unavailable — the request failed.'
              : 'No pollution certificates in the captured payload.'}
          </p>
        ) : null}
      </div>
    </Card>
  )
}

function RingStat({ label, value, percent, tone, card, pending = false, unknown = false }: { label: string; value: number; percent: number; tone: 'success' | 'danger' | 'default'; card: string; pending?: boolean; unknown?: boolean }) {
  const open = useContext(CardActionContext)
  const activate = (event: ReactKeyboardEvent<HTMLHeadingElement>) => {
    if (event.key !== 'Enter' && event.key !== ' ') return
    event.preventDefault()
    open(card, 'view')
  }
  return (
    <div className="flex flex-col items-center p-1">
      <p className="text-sm font-semibold text-slate-400">{label}</p>
      <div
        className="cursor-pointer text-2xl font-semibold"
        role="button"
        tabIndex={0}
        onClick={() => open(card, 'view')}
        onKeyDown={activate}
      >{pending ? '…' : unknown ? '—' : value}</div>
      <div className="relative mt-2 flex items-center justify-center">
        <Ring percent={percent} tone={tone} pending={pending} unknown={unknown} />
      </div>
    </div>
  )
}

function Ring({ percent, tone, size = 'h-16 w-16', text = 'text-base font-semibold', pending = false, unknown = false }: { percent: number; tone: 'success' | 'danger' | 'default'; size?: string; text?: string; pending?: boolean; unknown?: boolean }) {
  const color = tone === 'success' ? 'text-success' : tone === 'danger' ? 'text-danger' : 'text-default-400'
  const circumference = 75.39822368615503
  const offset = pending ? circumference : circumference - (percent / 100) * circumference
  return (
    <div className="relative block">
      <svg viewBox="0 0 32 32" fill="none" strokeWidth="4" className={`relative z-0 overflow-hidden drop-shadow-md ${color} ${size}`}>
        <circle cx="16" cy="16" r="12" strokeDasharray={circumference} strokeDashoffset="0" transform="rotate(-90 16 16)" strokeLinecap="round" className="h-full stroke-default-300/50" />
        <circle cx="16" cy="16" r="12" strokeDasharray={circumference} strokeDashoffset={offset} transform="rotate(-90 16 16)" strokeLinecap="round" className="h-full stroke-current neo-chart-ring" style={{ '--neo-chart-circumference': `${circumference}` } as CSSProperties} />
      </svg>
      <span className={`absolute inset-0 flex items-center justify-center ${text}`}>{pending ? '…' : unknown ? '—' : `${percent}%`}</span>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Row 5                                                               */
/* ------------------------------------------------------------------ */

/**
 * Provenance: these six categories, their counts and shares are transcribed
 * verbatim from the captured reference dashboard (`_scrape_staging/
 * live_dashboard.html`), which renders Total Inconsistencies 29, Affected User
 * 29/46 and the rows 4 / 25 / 0 / 0 / 0 / 0. The served `POST /api/dashboard`
 * fixture carries only `safetyRiskSummary` + `requestedFeatures`, so this card
 * cannot be recomputed from a payload — the disclosure below says so.
 */
const INCONSISTENCIES = [
  { line1: 'Boarded Bus -', line2: 'Not Deboarded at School', count: 4, pct: 8.7, track: 'rgb(219, 234, 254)', bar: 'rgb(37, 99, 235)', iconBg: 'rgb(219, 234, 254)', iconColor: 'rgb(29, 78, 216)' },
  { line1: 'Deboarded at School –', line2: 'No School Entry', count: 25, pct: 54.35, track: 'rgb(255, 237, 213)', bar: 'rgb(249, 115, 22)', iconBg: 'rgb(255, 237, 213)', iconColor: 'rgb(234, 88, 12)' },
  { line1: 'School Entry Found –', line2: 'No Morning Bus Record', count: 0, pct: 0, track: 'rgb(220, 252, 231)', bar: 'rgb(34, 164, 71)', iconBg: 'rgb(220, 252, 231)', iconColor: 'rgb(21, 128, 61)' },
  { line1: 'Entered School –', line2: 'No School Exit', count: 0, pct: 0, track: 'rgb(237, 233, 254)', bar: 'rgb(124, 58, 237)', iconBg: 'rgb(237, 233, 254)', iconColor: 'rgb(109, 40, 217)' },
  { line1: 'Exited School –', line2: 'Not Boarded Evening Bus', count: 0, pct: 0, track: 'rgb(252, 231, 243)', bar: 'rgb(236, 72, 153)', iconBg: 'rgb(252, 231, 243)', iconColor: 'rgb(219, 39, 119)' },
  { line1: 'Boarded Evening Bus –', line2: 'Not Deboarded', count: 0, pct: 0, track: 'rgb(224, 242, 254)', bar: 'rgb(14, 165, 233)', iconBg: 'rgb(224, 242, 254)', iconColor: 'rgb(2, 132, 199)' },
]

const ICON_BUS = (
  <svg stroke="currentColor" fill="currentColor" strokeWidth="0" viewBox="0 0 512 512" className="h-4 w-4" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">
    <path d="M488 128h-8V80c0-44.8-99.2-80-224-80S32 35.2 32 80v48h-8c-13.25 0-24 10.74-24 24v80c0 13.25 10.75 24 24 24h8v160c0 17.67 14.33 32 32 32v32c0 17.67 14.33 32 32 32h32c17.67 0 32-14.33 32-32v-32h192v32c0 17.67 14.33 32 32 32h32c17.67 0 32-14.33 32-32v-32h6.4c16 0 25.6-12.8 25.6-25.6V256h8c13.25 0 24-10.75 24-24v-80c0-13.26-10.75-24-24-24zM160 72c0-4.42 3.58-8 8-8h176c4.42 0 8 3.58 8 8v16c0 4.42-3.58 8-8 8H168c-4.42 0-8-3.58-8-8V72zm-48 328c-17.67 0-32-14.33-32-32s14.33-32 32-32 32 14.33 32 32-14.33 32-32 32zm128-112H128c-17.67 0-32-14.33-32-32v-96c0-17.67 14.33-32 32-32h112v160zm32 0V128h112c17.67 0 32 14.33 32 32v96c0 17.67-14.33 32-32 32H272zm128 112c-17.67 0-32-14.33-32-32s14.33-32 32-32 32 14.33 32 32-14.33 32-32 32z" />
  </svg>
)

const ICON_BUILDING = (
  <svg stroke="currentColor" fill="currentColor" strokeWidth="0" viewBox="0 0 24 24" className="h-4 w-4" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">
    <path d="M1.99805 21.0003V19.0003L3.99805 19.0001V4.83489C3.99805 4.35161 4.34367 3.93748 4.81916 3.85102L14.2907 2.12892C14.6167 2.06965 14.9291 2.28589 14.9884 2.61191C14.9948 2.64733 14.998 2.68325 14.998 2.71924V4.00014L18.998 4.00032C19.5503 4.00032 19.998 4.44803 19.998 5.00032V19.0001L21.998 19.0003V21.0003H17.998V6.00032L14.998 6.00014V21.0003H1.99805ZM12.998 4.39674L5.99805 5.66947V19.0003H12.998V4.39674ZM11.998 11.0003V13.0003H9.99805V11.0003H11.998Z" />
  </svg>
)

const ICON_BUS_ARROW = (
  <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">
    <path stroke="none" d="M0 0h24v24H0z" fill="none" />
    <path d="M13 12v.01" />
    <path d="M3 21h18" />
    <path d="M5 21v-16a2 2 0 0 1 2 -2h6m4 10.5v7.5" />
    <path d="M21 7h-7m3 -3l-3 3l3 3" />
  </svg>
)

const ICON_SCHOOL = (
  <svg stroke="currentColor" fill="currentColor" strokeWidth="0" viewBox="0 0 640 512" className="h-4 w-4" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">
    <path d="M337.8 5.4C327-1.8 313-1.8 302.2 5.4L166.3 96H48C21.5 96 0 117.5 0 144V464c0 26.5 21.5 48 48 48H320v0H256V416c0-35.3 28.7-64 64-64l.3 0h.5c3.4-37.7 18.7-72.1 42.2-99.1C350.2 260 335.6 264 320 264c-48.6 0-88-39.4-88-88s39.4-88 88-88s88 39.4 88 88c0 18.3-5.6 35.3-15.1 49.4c29-21 64.6-33.4 103.1-33.4c59.5 0 112.1 29.6 144 74.8V144c0-26.5-21.5-48-48-48H473.7L337.8 5.4zM96 192h32c8.8 0 16 7.2 16 16v64c0 8.8-7.2 16-16 16H96c-8.8 0-16-7.2-16-16V208c0-8.8 7.2-16 16-16zm0 128h32c8.8 0 16 7.2 16 16v64c0 8.8-7.2 16-16 16H96c-8.8 0-16-7.2-16-16V336c0-8.8 7.2-16 16-16zM320 128c-8.8 0-16 7.2-16 16v32c0 8.8 7.2 16 16 16h32c8.8 0 16-7.2 16-16s-7.2-16-16-16H336V144c0-8.8-7.2-16-16-16zM496 512a144 144 0 1 0 0-288 144 144 0 1 0 0 288zm0-96a24 24 0 1 1 0 48 24 24 0 1 1 0-48zm0-144c8.8 0 16 7.2 16 16v80c0 8.8-7.2 16-16 16s-16-7.2-16-16V288c0-8.8 7.2-16 16-16z" />
  </svg>
)

const ICON_EXIT = (
  <svg stroke="currentColor" fill="none" strokeWidth="0" viewBox="0 0 15 15" className="h-4 w-4" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">
    <path fillRule="evenodd" clipRule="evenodd" d="M3 1C2.44771 1 2 1.44772 2 2V13C2 13.5523 2.44772 14 3 14H10.5C10.7761 14 11 13.7761 11 13.5C11 13.2239 10.7761 13 10.5 13H3V2L10.5 2C10.7761 2 11 1.77614 11 1.5C11 1.22386 10.7761 1 10.5 1H3ZM12.6036 4.89645C12.4083 4.70118 12.0917 4.70118 11.8964 4.89645C11.7012 5.09171 11.7012 5.40829 11.8964 5.60355L13.2929 7H6.5C6.22386 7 6 7.22386 6 7.5C6 7.77614 6.22386 8 6.5 8H13.2929L11.8964 9.39645C11.7012 9.59171 11.7012 9.90829 11.8964 10.1036C12.0917 10.2988 12.4083 10.2988 12.6036 10.1036L14.8536 7.85355C15.0488 7.65829 15.0488 7.34171 14.8536 7.14645L12.6036 4.89645Z" fill="currentColor" />
  </svg>
)

function InconsistencyIcon({ index }: { index: number }) {
  switch (index) {
    case 1:
      return ICON_BUILDING
    case 2:
      return ICON_BUS_ARROW
    case 3:
      return ICON_SCHOOL
    case 4:
      return ICON_EXIT
    default:
      return ICON_BUS
  }
}

function AttendanceInconsistencyCard() {
  const open = useContext(CardActionContext)
  return (
    <div className="h-[360px] rounded-xl border bg-neo-white p-3">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="text-lg font-semibold">Attendance Inconsistency Summary</div>
          <div>
            <button
              title="Information"
              className="z-10 flex h-4 w-4 items-center justify-center rounded-full bg-gray-400 text-white"
              type="button"
              aria-label="Attendance inconsistency information"
              onClick={() => open('Attendance Inconsistency', 'info')}
            >
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                <path d="M12 16v-4M12 8h.01" />
              </svg>
            </button>
          </div>
        </div>
        <button
          className="cursor-pointer pr-1"
          title="View"
          type="button"
          aria-label="View Attendance Inconsistency"
          onClick={() => open('Attendance Inconsistency', 'view')}
        >
          <ViewIcon />
        </button>
      </div>
      <div className="flex h-[calc(100%-28px)] flex-col">
        <div className="mt-1 text-[11px] text-gray-600">A user may appear in more than one category.</div>
        <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2">
          <div className="flex items-center gap-2 border-r border-slate-200 pr-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-red-100 text-red-500">
              <svg width="20" height="20" viewBox="0 0 33 33" fill="none" xmlns="http://www.w3.org/2000/svg"><path fillRule="evenodd" clipRule="evenodd" d="M16.5 0C7.3872 0 0 7.3872 0 16.5C0 25.6128 7.3872 33 16.5 33C25.6128 33 33 25.6128 33 16.5C33 7.3872 25.6128 0 16.5 0ZM18.0872 19.5684L18.538 6.47989C18.538 5.49163 17.7999 4.68307 16.8966 4.68307H16.1034C15.2009 4.68307 14.462 5.49163 14.462 6.47989L14.9128 19.5684C14.9128 20.5242 15.6275 21.3061 16.5 21.3061C17.3733 21.3061 18.0872 20.5242 18.0872 19.5684ZM16.5 23.9948C15.3062 23.9948 14.339 24.9629 14.339 26.1559C14.339 27.3497 15.307 28.3169 16.5 28.3169C17.6938 28.3169 18.6618 27.3489 18.6618 26.1559C18.661 24.9629 17.6938 23.9948 16.5 23.9948Z" fill="#EF4444" /></svg>
            </div>
            <div>
              <div className="text-lg font-semibold leading-none text-red-500">29</div>
              <div className="mt-1 text-[11px] font-semibold text-slate-700">Total Inconsistencies</div>
            </div>
          </div>
          <div className="flex items-center gap-2 pl-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-orange-100 text-orange-500">
              <svg width="25" height="18" viewBox="0 0 36 29" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M8.1 0C9.29347 0 10.4381 0.477398 11.282 1.32717C12.1259 2.17695 12.6 3.32949 12.6 4.53125C12.6 5.73301 12.1259 6.88555 11.282 7.73533C10.4381 8.5851 9.29347 9.0625 8.1 9.0625C6.90653 9.0625 5.76193 8.5851 4.91802 7.73533C4.07411 6.88555 3.6 5.73301 3.6 4.53125C3.6 3.32949 4.07411 2.17695 4.91802 1.32717C5.76193 0.477398 6.90653 0 8.1 0ZM28.8 0C29.9935 0 31.1381 0.477398 31.982 1.32717C32.8259 2.17695 33.3 3.32949 33.3 4.53125C33.3 5.73301 32.8259 6.88555 31.982 7.73533C31.1381 8.5851 29.9935 9.0625 28.8 9.0625C27.6065 9.0625 26.4619 8.5851 25.618 7.73533C24.7741 6.88555 24.3 5.73301 24.3 4.53125C24.3 3.32949 24.7741 2.17695 25.618 1.32717C26.4619 0.477398 27.6065 0 28.8 0ZM0 16.9186C0 13.5824 2.68875 10.875 6.00187 10.875H8.40375C9.29812 10.875 10.1475 11.0732 10.9125 11.4244C10.8394 11.8322 10.8056 12.257 10.8056 12.6875C10.8056 14.8512 11.7506 16.7939 13.2412 18.125C13.23 18.125 13.2187 18.125 13.2019 18.125H1.19812C0.54 18.125 0 17.5813 0 16.9186ZM22.7981 18.125C22.7869 18.125 22.7756 18.125 22.7587 18.125C24.255 16.7939 25.1944 14.8512 25.1944 12.6875C25.1944 12.257 25.155 11.8379 25.0875 11.4244C25.8525 11.0676 26.7019 10.875 27.5963 10.875H29.9981C33.3112 10.875 36 13.5824 36 16.9186C36 17.5869 35.46 18.125 34.8019 18.125H22.7981ZM12.6 12.6875C12.6 11.2454 13.1689 9.86234 14.1816 8.84261C15.1943 7.82288 16.5678 7.25 18 7.25C19.4322 7.25 20.8057 7.82288 21.8184 8.84261C22.8311 9.86234 23.4 11.2454 23.4 12.6875C23.4 14.1296 22.8311 15.5127 21.8184 16.5324C20.8057 17.5521 19.4322 18.125 18 18.125C16.5678 18.125 15.1943 17.5521 14.1816 16.5324C13.1689 15.5127 12.6 14.1296 12.6 12.6875ZM7.2 27.4877C7.2 23.3189 10.5581 19.9375 14.6981 19.9375H21.3019C25.4419 19.9375 28.8 23.3189 28.8 27.4877C28.8 28.3203 28.1306 29 27.2981 29H8.70187C7.875 29 7.2 28.326 7.2 27.4877Z" fill="#F28A03" /></svg>
            </div>
            <div>
              <div className="text-lg font-semibold leading-none text-orange-500">29/46</div>
              <div className="mt-1 text-[11px] font-semibold text-slate-700">Affected User</div>
            </div>
          </div>
        </div>
        <p className="mt-2 px-1 text-[11px] text-gray-500" role="status">
          Source: `_scrape_staging/live_dashboard.html` (captured reference dashboard). The served
          `POST /api/attendance/inconsistency/detailView` payload is empty in this build, so these aggregates are replayed,
          not recomputed.
        </p>
        <div className="mt-2 flex-1 space-y-0.5 overflow-y-auto pr-1">
          {INCONSISTENCIES.map((item, index) => (
            <div key={item.line1 + item.line2} className="flex flex-row items-center gap-3 border-b border-slate-100 px-1 py-1">
              <div className="flex items-center">
                <div className="flex h-8 w-8 items-center justify-center rounded-md p-1" style={{ backgroundColor: item.iconBg, color: item.iconColor }}>
                  <InconsistencyIcon index={index} />
                </div>
              </div>
              <div className="min-w-0 flex-1 pr-0">
                <div className="flex flex-col text-[11px] font-medium leading-4 text-slate-700">
                  {/* At 1024 the 102 px label column, at 390 the 74 px one, ellipsize
                      these two-line labels. `truncate` alone leaves no way to read
                      the rest, so each span carries its own full text as a tooltip. */}
                  <span className="truncate" title={item.line1}>
                    {item.line1}
                  </span>
                  <span className="truncate" title={item.line2}>
                    {item.line2}
                  </span>
                </div>
              </div>
              <div className="flex w-[150px] shrink-0 items-center gap-1">
                <div className="mr-1 text-right text-xs font-semibold text-slate-800">{item.count}</div>
                <div className="flex w-[150px] items-center gap-1">
                  <div className="h-1 flex-1 rounded-full" style={{ backgroundColor: item.track }}>
                    <div className="h-1 rounded-full neo-chart-bar-x" style={{ width: `${item.pct}%`, backgroundColor: item.bar, animationDelay: `${index * 45}ms` }} />
                  </div>
                  <div className="flex items-center gap-6">
                    <div className="w-7 text-right text-xs font-semibold text-slate-700">{item.pct}%</div>
                    <button
                      type="button"
                      title={`View ${item.line1} ${item.line2} details`}
                      aria-label={`View ${item.line1} ${item.line2} in Attendance Inconsistency`}
                      onClick={() => open(`${CATEGORY_PREFIX}${item.line1} ${item.line2}`, 'view')}
                    >
                      <ViewIcon size={15} />
                    </button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function FuelTheftCard() {
  /**
   * Provenance: `POST /api/fuel/summary` — 34.63 litres refilled across 1 of its
   * own 27 vehicles, 0 low-fuel vehicles against a 20% limit, and 0 litres lost.
   * The reference card hardcoded 76.81 litres.
   *
   * The denominator must be the payload's own `totalVehicles` (27), not the
   * 5-vehicle fleet `useCapturedFleetSize()` reads from `POST
   * /api/reports/safetyRisk/summary`. The fuel report covers a wider vehicle
   * set than the dashboard's live list, so dividing its 1 affected vehicle by 5
   * would claim "1 of these 5" — a vehicle count the fixture never said. The
   * two fixtures disagree (see docs/BACKEND.md: each `/api/*` response is
   * replayed verbatim from its own capture), so the card prints the payload's
   * figure and states the scope difference in visible copy.
   */
  const { data, isPending } = useFuelSummary()
  const fleet = useCapturedFleetSize()
  const payload = data?.fuelSensorSummary
  const failed = isDegradedApiPayload(data)
  const litres = payload?.fuelRefilling?.totalLitres
  const refilled = payload?.fuelRefilling?.affectedVehicles
  const refillTotal = payload?.fuelRefilling?.totalVehicles
  const lowFuel = payload?.lowFuel?.lowFuelVehicles
  const lowFuelTotal = payload?.lowFuel?.totalVehicles
  const limit = payload?.lowFuel?.fuelLimit
  const dropped = payload?.fuelDrop?.affectedVehicles
  const hasSummary =
    typeof litres === 'number' || typeof refilled === 'number' || typeof lowFuel === 'number' || typeof limit === 'number'
  const figure = (value: number | undefined) => (isPending ? '…' : failed || typeof value !== 'number' ? '—' : String(value))
  const combined = (value: number | undefined, total: number | undefined) => {
    if (isPending) return '…'
    if (failed || typeof value !== 'number') return '—'
    return `${value}/${typeof total === 'number' ? total : '—'}`
  }
  /* Both fixtures are real captures of the same backend at the same moment but
     for different scopes; say so instead of silently reconciling them. */
  const scopeNote =
    !isPending &&
    !failed &&
    typeof refillTotal === 'number' &&
    typeof fleet.total === 'number' &&
    refillTotal !== fleet.total
      ? `The fuel report covers ${refillTotal} vehicles; this dashboard's live list captures ${fleet.total}.`
      : null
  return (
    <div className="rounded-xl border bg-neo-white p-2">
      <div className="mb-3 flex items-center justify-between">
        <div className="flex items-center gap-1">
          <div className="text-lg font-semibold">Fuel Theft &amp; Refilling</div>
        </div>
        <div className="flex items-center">
          <SettingsButton card="Fuel Theft" />
          <div>
            <ViewButton pr="pr-2" card="Fuel Theft" />
          </div>
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <DateSelect value="Last 7 Days" />
        <div className="flex w-full gap-2">
          <div className="flex flex-col items-center justify-center gap-1 rounded-lg border border-gray-200 p-4" style={{ width: '50%' }}>
            <div className="flex h-10 w-10 items-center justify-center rounded-md bg-[#2563EB33]">
              <svg width="25" height="25" viewBox="0 0 40 40" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M39.194 19.5971C39.194 24.9963 36.9943 29.9159 33.4356 33.4746C29.9159 36.9944 24.9962 39.1941 19.597 39.1941C17.438 39.1941 15.3568 38.8348 13.3571 38.1943C11.5981 37.5943 9.95767 36.7538 8.39871 35.6743L9.07829 38.074C9.15796 38.3536 8.99861 38.6739 8.71897 38.7145C8.43932 38.7942 8.15969 38.6348 8.07843 38.3552L7.07858 34.6761C6.9989 34.3964 7.15826 34.0761 7.4379 34.0355L11.117 33.0357C11.3967 32.956 11.6763 33.1153 11.7576 33.395C11.8372 33.6746 11.6779 33.9543 11.3982 34.0355L8.95797 34.7151C10.4374 35.7556 12.0372 36.5555 13.7572 37.1554C15.6366 37.7959 17.5973 38.1146 19.6359 38.1146C24.7555 38.1146 29.3936 36.0352 32.7543 32.6746C36.1131 29.3158 38.1943 24.6758 38.1943 19.5562C38.1943 17.4768 37.874 15.516 37.235 13.6775C36.5945 11.7575 35.6353 9.99838 34.4355 8.3987C34.2761 8.15811 34.3152 7.83942 34.5558 7.63946C34.7964 7.4801 35.115 7.51916 35.315 7.75975C36.5945 9.43917 37.5943 11.3186 38.2739 13.3589C38.8348 15.318 39.194 17.4378 39.194 19.5971ZM19.597 1.07949C21.4764 1.07949 23.2371 1.35914 24.9554 1.87937C26.7144 2.39961 28.3548 3.19949 29.8342 4.1587C29.8748 4.1587 29.8748 4.19932 29.9139 4.19932L27.3143 4.91953C27.0346 4.99921 26.8737 5.27885 26.955 5.56008C27.0346 5.83972 27.3143 6.00065 27.5955 5.9194L31.2746 4.91955C31.5543 4.83987 31.7152 4.56023 31.6339 4.27901L30.6341 0.599885C30.5544 0.320239 30.2748 0.159312 29.9935 0.240563C29.7139 0.320239 29.553 0.599885 29.6342 0.881106L30.2341 3.08077C28.714 2.12156 27.0753 1.32168 25.2757 0.801438C23.476 0.279638 21.556 0 19.597 0C14.1978 0 9.27817 2.19967 5.75831 5.75833C2.24009 9.3187 0 14.1978 0 19.597C0 21.6764 0.320263 23.676 0.920178 25.5961C1.56072 27.5552 2.4793 29.3549 3.64008 30.9953C3.71975 31.075 3.76037 31.1546 3.79943 31.1953C3.87911 31.2749 3.91972 31.3546 3.95878 31.3952C4.11813 31.6358 4.47902 31.6749 4.71802 31.5155C4.95861 31.3562 4.99767 30.9953 4.83832 30.7563C4.75864 30.6766 4.71802 30.5969 4.67897 30.5563C4.63835 30.4766 4.55867 30.397 4.51961 30.3563C3.39947 28.7972 2.51992 27.0772 1.96065 25.2367C1.39982 23.4761 1.07955 21.556 1.07955 19.5968C1.07955 14.4772 3.15891 9.83906 6.51951 6.51916C9.83931 3.15875 14.4774 1.07949 19.597 1.07949ZM26.3959 20.5969C26.8365 21.7171 27.0365 22.8763 27.0365 23.9558C27.0365 25.4759 26.6365 26.9147 25.8773 28.1143C25.1181 29.2735 23.9979 30.2343 22.5981 30.7546C21.7186 31.0748 20.7578 31.2748 19.6783 31.2748C18.7581 31.2748 17.8785 31.1155 17.1193 30.8749C15.6398 30.3953 14.3994 29.4345 13.5605 28.2346C12.72 27.0348 12.2404 25.5554 12.2404 23.9557C12.2404 23.0762 12.3997 22.1966 12.6809 21.2764C13.8011 17.9176 16.4007 13.798 18.4004 10.6372C18.8801 9.878 19.3206 9.15778 19.7206 8.55788C20.1205 9.19842 20.5611 9.878 21 10.6372C22.7966 13.5571 25.1558 17.3566 26.396 20.5965L26.3959 20.5969ZM24.7555 23.6761C24.4353 23.6355 24.1963 23.8761 24.1556 24.1557C24.076 24.876 23.876 25.5555 23.5151 26.1961C23.1558 26.8366 22.6746 27.3959 21.995 27.9161C21.7544 28.1161 21.7154 28.4364 21.9153 28.6754C22.1153 28.916 22.4356 28.955 22.6746 28.7551C23.4338 28.1551 24.0337 27.4756 24.4337 26.7147C24.8742 25.9555 25.1132 25.1556 25.2335 24.2745C25.2757 23.9558 25.0758 23.7168 24.7555 23.6761Z" fill="#2563EB" /></svg>
            </div>
            <div className="text-lg font-bold">
              {figure(litres)}<span className="text-xs text-gray-500"> Litres</span>
            </div>
            <div className="text-gray-600">Fuel Refilling</div>
            <div className="flex h-8 w-32 flex-row items-center justify-center gap-3 rounded-xl bg-[#F2F6FF] p-1">
              <div>
                <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
                  <path d="M9.55007 0C14.5639 0 17.9064 1.31313 17.9064 2.9844V3.58127V4.77503C18.5667 4.77503 19.1001 5.30849 19.1001 5.96879V8.35631C19.1001 9.01661 18.5667 9.55007 17.9064 9.55007V15.5189C17.9064 16.1792 17.3729 16.7126 16.7126 16.7126V17.9064C16.7126 18.5667 16.1792 19.1001 15.5189 19.1001H14.3251C13.6648 19.1001 13.1313 18.5667 13.1313 17.9064V16.7126H5.96879V17.9064C5.96879 18.5667 5.43533 19.1001 4.77503 19.1001H3.58127C2.92098 19.1001 2.38752 18.5667 2.38752 17.9064V16.7126C1.72722 16.7126 1.19376 16.1792 1.19376 15.5189V9.55007C0.533461 9.55007 0 9.01661 0 8.35631V5.96879C0 5.30849 0.533461 4.77503 1.19376 4.77503V3.58127V2.9844C1.19376 1.31313 4.53628 0 9.55007 0ZM3.58127 5.96879V9.55007C3.58127 10.2104 4.11474 10.7438 4.77503 10.7438H8.95319V4.77503H4.77503C4.11474 4.77503 3.58127 5.30849 3.58127 5.96879ZM10.1469 10.7438H14.3251C14.9854 10.7438 15.5189 10.2104 15.5189 9.55007V5.96879C15.5189 5.30849 14.9854 4.77503 14.3251 4.77503H10.1469V10.7438ZM4.17815 14.922C4.49476 14.922 4.7984 14.7962 5.02227 14.5723C5.24614 14.3485 5.37191 14.0448 5.37191 13.7282C5.37191 13.4116 5.24614 13.108 5.02227 12.8841C4.7984 12.6602 4.49476 12.5345 4.17815 12.5345C3.86155 12.5345 3.55791 12.6602 3.33404 12.8841C3.11017 13.108 2.9844 13.4116 2.9844 13.7282C2.9844 14.0448 3.11017 14.3485 3.33404 14.5723C3.55791 14.7962 3.86155 14.922 4.17815 14.922ZM14.922 14.922C15.2386 14.922 15.5422 14.7962 15.7661 14.5723C15.99 14.3485 16.1157 14.0448 16.1157 13.7282C16.1157 13.4116 15.99 13.108 15.7661 12.8841C15.5422 12.6602 15.2386 12.5345 14.922 12.5345C14.6054 12.5345 14.3017 12.6602 14.0779 12.8841C13.854 13.108 13.7282 13.4116 13.7282 13.7282C13.7282 14.0448 13.854 14.3485 14.0779 14.5723C14.3017 14.7962 14.6054 14.922 14.922 14.922ZM13.1313 2.9844C13.1313 2.65611 12.8627 2.38752 12.5345 2.38752H6.56567C6.23739 2.38752 5.96879 2.65611 5.96879 2.9844C5.96879 3.31268 6.23739 3.58127 6.56567 3.58127H12.5345C12.8627 3.58127 13.1313 3.31268 13.1313 2.9844Z" fill="#A3AED0" />
                </svg>
              </div>
              <div className="text-xs font-medium text-gray-600">{combined(refilled, refillTotal)} vehicles</div>
            </div>
          </div>
          <div className="flex flex-col items-center justify-center gap-1 rounded-lg border border-gray-200 p-4" style={{ width: '50%' }}>
            <div className="flex h-10 w-10 items-center justify-center rounded-md bg-[#FFC72733]">
              <svg width="25" height="23" viewBox="0 0 32 30" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M31.7286 12.4135C31.7286 12.2663 31.6913 12.1211 31.621 11.9923L26.2035 2.05409C25.9694 1.62383 25.428 1.46427 24.9925 1.69601C24.5586 1.92899 24.3973 2.46671 24.6314 2.89697L26.0054 5.41781L24.1959 8.55185C24.073 8.76432 24.0441 9.01657 24.116 9.25036C24.188 9.48415 24.3535 9.67815 24.5747 9.78644L29.7792 12.3401L29.9418 12.6383V19.9158C29.9418 20.9916 29.0595 21.8665 27.9754 21.8665H27.0345C25.9504 21.8665 25.069 20.9916 25.069 19.9158V15.1924C25.069 13.6407 23.7959 12.3782 22.2312 12.3782H20.906V3.13937C20.906 1.40726 19.4865 0 17.741 0H6.07306C4.32638 0 2.90728 1.40767 2.90728 3.13937V28.0903H0.893401C0.399963 28.0903 0 28.4877 0 28.9762C0 29.4647 0.399963 29.8622 0.893401 29.8622H22.4885C22.9811 29.8622 23.3811 29.4647 23.3811 28.9762C23.3811 28.4877 22.9811 28.0903 22.4885 28.0903H20.906V14.1501H22.2308C22.8099 14.1501 23.2818 14.6181 23.2818 15.1924V19.9158C23.2818 21.969 24.9652 23.6384 27.0341 23.6384H27.975C30.0447 23.6384 31.7281 21.969 31.7281 19.9158L31.7286 12.4135ZM26.218 8.61584L27.0055 7.25164L28.3076 9.64124L26.218 8.61584ZM13.8775 22.8123C13.3572 23.4021 12.6561 23.7266 11.9062 23.7266C10.3924 23.7266 9.15943 22.3743 9.15943 20.7135C9.16026 19.2571 11.0132 16.8273 11.3842 16.3556C11.6345 16.0385 12.1767 16.0352 12.4278 16.3556C12.7992 16.8273 14.6526 19.2579 14.6526 20.7135C14.653 21.501 14.3784 22.2471 13.8775 22.8123ZM16.4878 10.1593C16.4878 11.7638 15.1717 13.0698 13.5545 13.0698H9.68017C8.06294 13.0698 6.74601 11.7638 6.74601 10.1593V6.88906C6.74601 5.28451 8.06294 3.97856 9.68017 3.97856H13.5545C15.1717 3.97856 16.4878 5.28451 16.4878 6.88906V10.1593Z" fill="#F28A03" /></svg>
            </div>
            <div className="text-lg font-bold">{combined(lowFuel, lowFuelTotal)}</div>
            <div className="text-gray-600">Low Fuel Vehicles</div>
            <div className="flex h-8 flex-row items-center justify-center gap-2 rounded-xl bg-[#F28A0333] p-1 px-3" style={{ width: 120 }}>
              <div className="h-2 w-2 rounded-full bg-[#F28A03]" />
              <div className="text-xs font-medium text-[#F28A03]">Limit {isPending ? '…' : failed || typeof limit !== 'number' ? '—' : limit} %</div>
            </div>
          </div>
        </div>
        {scopeNote ? (
          <p className="px-1 text-xs leading-snug text-gray-500" role="status">
            {scopeNote}
          </p>
        ) : null}
        <div className="flex items-center gap-10 rounded-lg border border-gray-200 p-2">
          <div className="flex flex-row items-center gap-4">
            <div className="flex h-10 w-10 items-center justify-center rounded-md bg-[#349C4233]">
              <svg width="25" height="27" viewBox="0 0 30 32" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M14.9311 0C15.2173 0 15.5034 0.0623106 15.7647 0.180701L27.4794 5.15932C28.8481 5.73881 29.8684 7.09095 29.8621 8.72348C29.831 14.9047 27.2928 26.2141 16.5735 31.3547C15.5345 31.8532 14.3276 31.8532 13.2887 31.3547C2.56941 26.2141 0.0311347 14.9047 2.82974e-05 8.72348C-0.00619298 7.09095 1.0141 5.73881 2.38278 5.15932L14.1037 0.180701C14.3587 0.0623106 14.6449 0 14.9311 0ZM14.9311 4.16235V27.7158C23.5164 23.5534 25.8245 14.3377 25.8805 8.81072L14.9311 4.16235Z" fill="#15803D" /></svg>
            </div>
            <div className="flex flex-col gap-1 text-gray-500">
              <div>Fuel Theft Status</div>
              <div className="text-xs">
                {isPending
                  ? 'Loading the captured fuel summary…'
                  : failed
                    ? 'Fuel-theft status is unavailable — the request failed.'
                    : !hasSummary
                      ? 'The captured fuel summary carries no fuel-drop figures.'
                      : typeof dropped === 'number' && dropped > 0
                        ? `${dropped} vehicle${dropped === 1 ? '' : 's'} recorded a fuel drop in the captured period.`
                        : 'No fuel theft detected in the captured period (0 affected vehicles).'}
              </div>
            </div>
          </div>
          <div className="flex h-6 w-24 flex-row items-center justify-center gap-1 rounded-lg bg-[#349C4233] p-1">
            <div className="h-2 w-2 rounded-full bg-[#349C42]" />
            <div className="text-xs text-[#349C42]">
              {isPending ? '…' : failed || !hasSummary ? '—' : 'Fuel Secure'}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

const COMPLIANCE = ['Licence', 'Badge', 'Medical Test', 'PVC', 'DDT', 'BGV']

function DriverComplianceCard() {
  /**
   * No driver-compliance request exists in this build: `src/api/data.ts` has no
   * such hook and no `/api/**` fixture for it was captured. The reference card's
   * zeros therefore cannot be replayed as measured values — a compliance check
   * that never ran is not "0 drivers compliant". Every figure reads "—" and the
   * footnote below stays on screen.
   */
  return (
    <div className="rounded-xl border bg-neo-white p-2">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <div className="text-lg font-semibold">Driver Compliance Summary</div>
        </div>
        <ViewButton card="Driver Compliance" />
      </div>
      <div className="flex flex-col gap-1">
        <div className="mb-1 flex items-center justify-between rounded-xl bg-[#FEF3E2] px-3 py-2">
          <div className="flex items-center gap-6">
            <div className="flex flex-row items-center gap-2">
              <div className="text-sm text-gray-500">Total</div>
              <div className="text-xl font-bold text-gray-900">—</div>
            </div>
          </div>
          <div className="flex items-center gap-6">
            <div>
              <div className="text-xs font-semibold text-[#EA580C]">Expiring</div>
              <div className="text-xs text-gray-500">Soon</div>
            </div>
            <div className="flex items-center gap-1 rounded-full bg-white px-3 py-1.5">
              <svg width="12" height="12" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M11 0L2 11H9L8 20L18 8H10L11 0Z" fill="#F28A03" /></svg>
              <span className="text-xs font-medium text-gray-700">30 days</span>
              <span className="text-xs font-bold text-[#2563EB]">Drivers: —</span>
            </div>
          </div>
        </div>
        <div className="grid grid-cols-3 gap-2">
          {COMPLIANCE.map((label) => (
            <div key={label} className="flex flex-col items-center gap-1">
              <Ring percent={0} tone="success" size="h-16 w-16" text="text-sm font-bold text-gray-800" unknown />
              <span className="text-center text-xs font-bold text-gray-800">{label}</span>
              <div className="flex items-center justify-center gap-2 text-[11px]">
                <span className="flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#009759]" />—
                </span>
                <span className="flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#EA580C]" />—
                </span>
                <span className="flex items-center gap-1">
                  <span className="h-1.5 w-1.5 rounded-full bg-gray-300" />—
                </span>
              </div>
            </div>
          ))}
        </div>
        <div className="mt-1 flex items-center justify-center gap-4 text-[11px]">
          <span className="flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-[#009759]" />
            Active
          </span>
          <span className="flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-[#EA580C]" />
            Expired
          </span>
          <span className="flex items-center gap-1">
            <span className="h-1.5 w-1.5 rounded-full bg-gray-300" />
            No Data
          </span>
        </div>
        <p className="text-[11px] leading-snug text-gray-500">
          No driver-compliance endpoint was captured in this build, so the totals, rings and status counts are unavailable
          (“—”) — they are not zero.
        </p>
      </div>
    </div>
  )
}

const SAFETY = [
  { label: 'Sudden Acceleration', color: 'rgb(252, 42, 61)', icon: 'accel' },
  { label: 'Harsh Braking', color: 'rgb(242, 138, 3)', icon: 'brake' },
  { label: 'Over Speeding', color: 'rgb(99, 102, 241)', icon: 'speed' },
  { label: 'Harsh Cornering', color: 'rgb(211, 46, 159)', icon: 'corner' },
]

function SafetyRiskCard() {
  /**
   * Provenance: `POST /api/reports/safetyRisk/summary` is the only captured
   * safety payload. It reports `totalBreach: 0`, `vehicleInvolved: 0`,
   * `riskyDriver: 0` against `totalVehicle: 5`, and the event report
   * (`POST /api/reports/safetyRisk`) returns no rows. The payload carries no
   * per-category split (acceleration / braking / speeding / cornering), so
   * those four tiles read "—" instead of replaying the reference's zeros.
   * When the request fails, the whole card reads "—": an unavailable number is
   * not the same result as a measured zero.
   */
  const { summary, isPending, failed } = useSafetyRisk()
  const unavailable = !isPending && failed
  const figure = (value: number | undefined) =>
    isPending ? '…' : unavailable || typeof value !== 'number' ? '—' : value
  const denominator = isPending ? '…' : unavailable || typeof summary?.totalVehicle !== 'number' ? '—' : summary.totalVehicle
  // No per-category field exists in the payload, at any request state.
  const breakdown = isPending ? '…' : '—'
  return (
    <div className="rounded-xl border bg-neo-white p-2">
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-center gap-1">
          <div className="text-lg font-semibold">Safety Risk</div>
        </div>
        <div className="flex items-center gap-2">
          <ViewButton pr="pr-2" card="Safety Risk" />
        </div>
      </div>
      <div className="flex flex-col gap-2">
        <div className="grid grid-cols-4 gap-2">
          {SAFETY.map((item) => (
            <div key={item.label} className="flex flex-col gap-1 rounded-lg border bg-white p-2">
              <div>
                <SafetyIcon type={item.icon} />
              </div>
              <span className="text-lg font-bold leading-none" style={{ color: item.color }}>
                {breakdown}
              </span>
              <span className="text-xs text-gray-400">Breaches</span>
              <span className="text-xs font-bold text-gray-800">{item.label}</span>
            </div>
          ))}
        </div>
        <div className="grid grid-cols-3 divide-x divide-gray-200 rounded-lg border border-gray-200 bg-gray-50">
          <div className="flex flex-col gap-1 p-2">
            <div className="flex items-center justify-between">
              <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#FC2A3D1A]">
                <svg width="18" height="18" viewBox="0 0 33 33" fill="none" xmlns="http://www.w3.org/2000/svg"><path fillRule="evenodd" clipRule="evenodd" d="M16.5 0C7.3872 0 0 7.3872 0 16.5C0 25.6128 7.3872 33 16.5 33C25.6128 33 33 25.6128 33 16.5C33 7.3872 25.6128 0 16.5 0ZM18.0872 19.5684L18.538 6.47989C18.538 5.49163 17.7999 4.68307 16.8966 4.68307H16.1034C15.2009 4.68307 14.462 5.49163 14.462 6.47989L14.9128 19.5684C14.9128 20.5242 15.6275 21.3061 16.5 21.3061C17.3733 21.3061 18.0872 20.5242 18.0872 19.5684ZM16.5 23.9948C15.3062 23.9948 14.339 24.9629 14.339 26.1559C14.339 27.3497 15.307 28.3169 16.5 28.3169C17.6938 28.3169 18.6618 27.3489 18.6618 26.1559C18.661 24.9629 17.6938 23.9948 16.5 23.9948Z" fill="#EF4444" /></svg>
              </div>
              <span className="text-base font-bold text-gray-800">{figure(summary?.totalBreach)}</span>
            </div>
            <span className="text-xs font-medium text-gray-600">Total Breach Count</span>
          </div>
          <div className="flex flex-col gap-1 p-2">
            <div className="flex items-center justify-between">
              <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#2563EB1A]">
                <svg width="15" height="15" viewBox="0 0 18 18" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M0.654617 14.7924C0.6891 15.1196 0.851027 15.4232 1.10907 15.6443C1.36711 15.8654 1.70293 15.9884 2.05156 15.9894H2.4008V17.3106C2.4013 17.4933 2.47847 17.6684 2.61543 17.7976C2.7524 17.9268 2.93801 17.9995 3.13171 18H5.32445C5.51815 17.9995 5.70376 17.9268 5.84073 17.7976C5.97769 17.6684 6.05486 17.4933 6.05536 17.3106V15.9894H11.9447V17.3106C11.9452 17.4933 12.0223 17.6684 12.1593 17.7976C12.2963 17.9268 12.4819 17.9995 12.6756 18H14.8683C15.062 17.9995 15.2476 17.9268 15.3846 17.7976C15.5216 17.6684 15.5987 17.4933 15.5992 17.3106V15.9894H15.9485C16.2971 15.9884 16.6329 15.8654 16.891 15.6443C17.149 15.4232 17.3109 15.1196 17.3454 14.7924H0.654617Z" fill="#4F7BFF" /><path d="M17.3531 14.2992V13.0788C17.3529 12.8143 17.2685 12.5559 17.1107 12.3372V6.66H17.126C17.3578 6.66 17.5801 6.57314 17.744 6.41854C17.9079 6.26393 18 6.05425 18 5.8356V4.0932C18.0002 3.98479 17.9778 3.87739 17.934 3.77716C17.8902 3.67694 17.8259 3.58584 17.7447 3.5091C17.6635 3.43235 17.567 3.37147 17.4609 3.32993C17.3547 3.28838 17.2409 3.267 17.126 3.267H17.1107V2.754C17.1087 2.02418 16.8004 1.32479 16.2533 0.808728C15.7061 0.292664 14.9646 0.00190059 14.1908 0L3.8092 0C3.03543 0.00190059 2.29393 0.292664 1.74679 0.808728C1.19965 1.32479 0.891377 2.02418 0.889362 2.754V3.267H0.874095C0.759154 3.267 0.64534 3.28838 0.539172 3.32993C0.433004 3.37147 0.336565 3.43235 0.255378 3.5091C0.17419 3.58584 0.109849 3.67694 0.0660361 3.77716C0.0222237 3.87739 -0.000198874 3.98479 5.20906e-05 4.0932V5.8266C-0.00120979 5.93562 0.0204664 6.04379 0.0638259 6.14485C0.107185 6.24591 0.171367 6.33786 0.252655 6.41537C0.333944 6.49287 0.430724 6.55441 0.537395 6.5964C0.644065 6.63839 0.758507 6.66001 0.874095 6.66H0.889362V12.3372C0.731582 12.5559 0.64714 12.8143 0.646997 13.0788V14.2992H17.3531ZM4.43134 13.5792C4.19799 13.5792 3.9699 13.5139 3.77591 13.3916C3.58192 13.2693 3.43075 13.0955 3.34154 12.8921C3.25234 12.6887 3.22909 12.465 3.27475 12.2491C3.32042 12.0333 3.43293 11.8351 3.59806 11.6796C3.76319 11.5241 3.97352 11.4183 4.20242 11.3756C4.43133 11.3328 4.66852 11.3551 4.88399 11.4396C5.09946 11.5241 5.28353 11.6669 5.41289 11.8501C5.54225 12.0333 5.6111 12.2485 5.61072 12.4686C5.61123 12.6149 5.58108 12.7599 5.52201 12.8951C5.46294 13.0304 5.37612 13.1533 5.26653 13.2569C5.15693 13.3604 5.02674 13.4425 4.88341 13.4984C4.74008 13.5544 4.58645 13.583 4.43134 13.5828V13.5792ZM13.5687 13.5792C13.3353 13.5796 13.107 13.5146 12.9128 13.3925C12.7185 13.2704 12.5671 13.0967 12.4776 12.8933C12.3881 12.69 12.3645 12.4662 12.41 12.2502C12.4554 12.0343 12.5678 11.8359 12.7329 11.6802C12.8979 11.5245 13.1082 11.4186 13.3372 11.3757C13.5661 11.3328 13.8034 11.355 14.019 11.4394C14.2346 11.5238 14.4188 11.6667 14.5482 11.8499C14.6777 12.0331 14.7466 12.2484 14.7462 12.4686C14.7464 12.6147 14.7162 12.7594 14.6571 12.8944C14.5981 13.0295 14.5114 13.1523 14.4021 13.2557C14.2928 13.3592 14.1629 13.4413 14.0199 13.4974C13.8769 13.5536 13.7236 13.5826 13.5687 13.5828V13.5792ZM14.9886 3.2634V10.0368H9.21567V3.267L14.9886 3.2634ZM6.01912 1.1574C6.01886 1.15276 6.0196 1.14812 6.02131 1.14376C6.02302 1.1394 6.02565 1.13541 6.02904 1.13204C6.03243 1.12868 6.03652 1.12599 6.04105 1.12416C6.04557 1.12233 6.05045 1.12139 6.05538 1.1214H11.937C11.942 1.12139 11.9468 1.12233 11.9514 1.12416C11.9559 1.12599 11.96 1.12868 11.9634 1.13204C11.9668 1.13541 11.9694 1.1394 11.9711 1.14376C11.9728 1.14812 11.9736 1.15276 11.9733 1.1574V2.2932C11.9736 2.29784 11.9728 2.30248 11.9711 2.30684C11.9694 2.3112 11.9668 2.31519 11.9634 2.31856C11.96 2.32192 11.9559 2.32461 11.9514 2.32644C11.9468 2.32827 11.942 2.32921 11.937 2.3292H6.06301C6.05808 2.32921 6.05321 2.32827 6.04868 2.32644C6.04415 2.32461 6.04007 2.32192 6.03667 2.31856C6.03328 2.31519 6.03065 2.3112 6.02894 2.30684C6.02724 2.30248 6.02649 2.29784 6.02675 2.2932L6.01912 1.1574ZM3.00386 3.2634H8.78438V10.0368H3.01149L3.00386 3.2634Z" fill="#4F7BFF" /></svg>
              </div>
              <span className="text-base font-bold text-gray-800">{figure(summary?.vehicleInvolved)} / {denominator}</span>
            </div>
            <span className="text-xs font-medium text-gray-600">Vehicles Involved</span>
          </div>
          <div className="flex flex-col gap-1 p-2">
            <div className="flex items-center justify-between">
              <div className="flex h-8 w-8 items-center justify-center rounded-md bg-[#6366F11A]">
                <svg width="15" height="18" viewBox="0 0 24 29" fill="none" xmlns="http://www.w3.org/2000/svg"><path d="M5.06998 10.9052V12.8352C5.06998 15.9552 7.70998 18.4952 10.96 18.4952H12.68C15.93 18.4952 18.58 15.9552 18.58 12.8352V10.9652C19.05 10.7752 19.45 10.4452 19.67 9.97516C19.99 9.30516 19.9 8.56516 19.48 8.04516L19.13 7.51516V4.09516C19.13 2.81516 18.5 2.38516 17.84 1.93516C17.71 1.84516 17.57 1.75516 17.37 1.59516C16.51 0.955156 15.49 0.525156 14.42 0.345156L12.8 0.0851561C12.06 -0.0348439 11.31 -0.0248439 10.57 0.0951561L9.26998 0.325156C8.18998 0.515156 7.15998 0.965156 6.29998 1.63516C6.13998 1.75516 5.99998 1.85516 5.86998 1.94516C5.23998 2.39516 4.64998 2.81516 4.64998 4.05516V7.60516L4.41998 7.93516C3.91998 8.50516 3.79998 9.28516 4.10998 9.95516C4.30998 10.3752 4.64998 10.7052 5.06998 10.9052ZM17.3 7.42516L18.26 8.93516C18.36 9.06516 18.38 9.20516 18.32 9.34516C18.25 9.48516 18.09 9.63516 17.82 9.65516L13.61 8.58516C12.41 8.27516 11.15 8.28516 9.95998 8.60516L5.96998 9.66516C5.69998 9.63516 5.53998 9.48516 5.46998 9.34516C5.39998 9.19516 5.42998 9.05516 5.58998 8.86516L6.60998 7.42516C10.87 6.07516 16.04 7.13516 17.3 7.42516ZM12.69 17.0052H10.97C8.54998 17.0052 6.57998 15.1352 6.57998 12.8452V11.0452L10.36 10.0452C11.3 9.79516 12.3 9.78516 13.25 10.0352L17.09 11.0152V12.8452C17.08 15.1352 15.11 17.0052 12.69 17.0052ZM6.72998 3.18516C6.87998 3.08516 7.03998 2.96516 7.20998 2.83516C7.87998 2.31516 8.67998 1.95516 9.51998 1.81516L10.82 1.58516C11.39 1.48516 11.98 1.48516 12.55 1.57516L14.17 1.83516C15 1.96516 15.79 2.30516 16.51 2.84516C16.68 2.97516 16.84 3.07516 16.98 3.17516C17.56 3.57516 17.62 3.61516 17.62 4.09516V5.96516C16.21 5.62516 10.79 4.51516 6.13998 5.99516V4.05516C6.14998 3.59516 6.19998 3.55516 6.72998 3.18516Z" fill="#6856F0" /><path d="M17.05 20.1952H6.61C2.97 20.1952 0 23.1552 0 26.8052V27.7752C0 28.1852 0.34 28.5252 0.75 28.5252C1.16 28.5252 1.5 28.1852 1.5 27.7752V26.8052C1.5 23.9952 3.79 21.6952 6.61 21.6952H17.05C19.87 21.6952 22.16 23.9852 22.16 26.8052V27.7752C22.16 28.1852 22.5 28.5252 22.91 28.5252C23.32 28.5252 23.66 28.1852 23.66 27.7752V26.8052C23.65 23.1552 20.69 20.1952 17.05 20.1952Z" fill="#6856F0" /></svg>
              </div>
              <span className="text-base font-bold text-gray-800">{figure(summary?.riskyDriver)}</span>
            </div>
            <span className="text-xs font-medium text-gray-600">Risky Drivers</span>
          </div>
        </div>
        <div className="grid gap-2" style={{ gridTemplateColumns: '44% 54%' }}>
          <div className="rounded-lg border border-gray-200 p-2">
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-1">
                <div className="h-2 w-2 rounded-full bg-[#2563EB]" />
                <span className="text-xs font-semibold">Top Drivers Involved</span>
              </div>
            </div>
            <div className="flex items-center justify-center py-3 text-xs text-gray-400">No data available</div>
          </div>
          <div className="rounded-lg border border-gray-200 p-2">
            <div className="mb-2 flex items-center justify-between">
              <div className="flex items-center gap-1">
                <div className="h-2 w-2 rounded-full bg-[#2563EB]" />
                <span className="text-xs font-semibold">Top Vehicles Involved</span>
              </div>
            </div>
            <div className="flex items-center justify-center py-3 text-xs text-gray-400">No data available</div>
          </div>
        </div>
        <p className="text-[11px] leading-snug text-gray-500">
          {isPending
            ? 'Loading POST /api/reports/safetyRisk/summary…'
            : unavailable
              ? 'POST /api/reports/safetyRisk/summary did not answer, so the breach, vehicle and driver counts are unavailable (“—”) — an unavailable number is not a zero.'
              : 'Source: POST /api/reports/safetyRisk/summary — the payload states the total breach, vehicle and driver counts, but it carries no per-category split, so the four category tiles read “—”. The event report (POST /api/reports/safetyRisk) came back with no rows.'}
        </p>
      </div>
    </div>
  )
}

const SAFETY_ICONS: Record<string, ReactNode> = {
  accel: (
    <svg width="35" height="30" viewBox="0 0 32 18" fill="none"><path d="M18.6409 3.12976H13.2964V8.83844H18.6409V3.12976Z" fill="#ED2626" /><path d="M31.1073 2.31077C31.1073 1.03537 30.2459 0 29.1849 0H7.97163C6.91058 0 6.0492 1.03537 6.0492 2.31077V2.54608H6.83227V2.31077C6.83227 1.55306 7.34518 0.94125 7.97163 0.94125H29.1849C29.8153 0.94125 30.3243 1.56718 30.3282 2.35312L30.383 3.13436H25.3674L25.9038 8.83833H30.9233L31.2248 11.7797C31.2248 12.5374 30.7119 13.1492 30.0854 13.1492H29.4159C29.224 11.648 28.1317 10.5043 26.8514 10.5043C25.571 10.5043 24.4787 11.648 24.2868 13.1492H13.7663C13.5745 11.648 12.4821 10.5043 11.2018 10.5043C9.92147 10.5043 8.82909 11.648 8.63724 13.1492H7.96772C7.33735 13.1492 6.82835 12.5327 6.82835 11.7797V11.5444H6.04529V11.7797C6.04529 13.0551 6.90666 14.0905 7.96772 14.0905H8.63724C8.82909 15.5918 9.92146 16.7354 11.1979 16.7354C12.4743 16.7354 13.5666 15.5918 13.7585 14.0905H24.2868C24.4787 15.5918 25.571 16.7354 26.8474 16.7354C28.1238 16.7354 29.2162 15.5918 29.4081 14.0905H30.0776C30.5905 14.0905 31.0721 13.8505 31.4323 13.4128C31.8003 12.9704 32 12.3774 32 11.7185L31.2522 4.35328L31.1073 2.31077ZM11.2018 15.7942C10.2034 15.7942 9.3929 14.82 9.3929 13.6199C9.3929 12.4198 10.2034 11.4456 11.2018 11.4456C12.2002 11.4456 13.0107 12.4198 13.0107 13.6199C13.0107 14.82 12.2002 15.7942 11.2018 15.7942ZM26.8553 15.7942C25.8569 15.7942 25.0464 14.82 25.0464 13.6199C25.0464 12.4198 25.8569 11.4456 26.8553 11.4456C27.8537 11.4456 28.6642 12.4198 28.6642 13.6199C28.6642 14.82 27.8537 15.7942 26.8553 15.7942Z" fill="#ED2626" /><path d="M24.8467 3.12976H19.4984V8.83844H24.8428V3.12976H24.8467Z" fill="#ED2626" /><path d="M9.89407 3.90625H2.59198V4.8475H9.89407V3.90625Z" fill="#ED2626" /><path d="M11.3975 6.65942H0.0978699V7.60067H11.3975V6.65942Z" fill="#ED2626" /><path d="M9.89407 9.40771H2.59198V10.349H9.89407V9.40771Z" fill="#ED2626" /><path d="M9.89407 3.90625H2.59198V4.8475H9.89407V3.90625Z" fill="#ED2626" /><path d="M11.3975 7.60067V6.65942H5.74769H0.0978699V7.60067H11.3975Z" fill="#BD3333" /><path d="M11.3975 7.60067V6.65942H5.74769H0.0978699V7.60067H11.3975Z" fill="#ED2626" /><path d="M31.7142 16.8387H0V17.78H31.7142V16.8387Z" fill="#ED2626" /></svg>
  ),
  brake: (
    <svg width="35" height="30" viewBox="0 0 40 30" fill="none"><path d="M21.6041 24.6896C22.0683 25.0036 22.7914 25.0036 23.2557 24.6896L23.9212 24.2157L8.25998 12.9249L7.60263 13.3988C7.38077 13.5573 7.25752 13.772 7.25752 13.9971C7.25752 14.2193 7.38283 14.434 7.60263 14.5895L21.6041 24.6896Z" fill="#F28A03" /><path d="M16.1615 11.7634C15.2699 11.3266 14.2161 11.094 13.1377 11.1C11.6915 11.094 10.3028 11.5087 9.28396 12.2492L8.73341 12.652L13.1213 15.8154C16.2108 13.9849 16.2437 12.3027 16.1615 11.7634Z" fill="#F28A03" /><path d="M14.2883 16.6568L24.3867 23.9372L27.353 21.7987C27.6488 21.5899 27.844 21.3174 27.9118 21.0227C28.1316 19.9297 28.8218 18.9153 29.8838 18.12V18.1141L31.6505 16.8582L24.7977 11.9178L24.3129 12.2555C24.1424 12.3799 23.9596 12.4924 23.7624 12.5931C24.1732 13.5158 24.3006 14.4932 24.1321 15.4544C24.0828 15.7506 23.7336 15.9727 23.3186 15.9698H23.2118C22.762 15.9238 22.4456 15.6247 22.5052 15.3004C22.6325 14.5821 22.5565 13.8535 22.2833 13.1559C21.9423 13.2389 21.589 13.2937 21.2315 13.3218C21.1411 14.0771 20.8269 14.8117 20.3112 15.4722C20.0832 15.7536 19.582 15.8498 19.1876 15.6884C18.7952 15.5255 18.6576 15.1641 18.8815 14.8798C19.2759 14.3837 19.5163 13.8313 19.5882 13.2626C18.9288 13.1649 18.3023 12.9738 17.7476 12.6998C17.5258 13.7246 16.7205 15.1816 14.2883 16.6568ZM24.3867 18.049C25.4221 18.0504 26.3526 18.5006 26.7491 19.1893C27.1435 19.8794 26.9237 20.6718 26.1924 21.199C25.4611 21.7262 24.3621 21.8847 23.4048 21.6003C22.4496 21.3145 21.8251 20.6436 21.8231 19.8972C21.8251 18.8768 22.9714 18.0504 24.3867 18.049Z" fill="#F28A03" /><path d="M23.6389 11.0822L24.2388 10.6616C24.5592 10.435 25.0728 10.4379 25.3891 10.6675L33.4004 16.4431C33.5544 16.5557 33.6387 16.7067 33.6387 16.8637C33.6387 17.0222 33.5503 17.1747 33.3922 17.2843L32.8087 17.699L33.1128 17.9182C33.2709 18.0263 33.4784 18.087 33.6962 18.09C33.9139 18.0885 34.1235 18.0278 34.2796 17.9182L38.5934 14.8082C38.7475 14.6956 38.8317 14.5445 38.8317 14.3876V0.590742C38.8338 0.350827 38.6304 0.134615 38.3223 0.0457471C38.0162 -0.0460736 37.6629 0.00279954 37.4267 0.170146L23.5482 10.1814C23.3941 10.2924 23.3078 10.442 23.3078 10.599C23.3078 10.756 23.3941 10.9056 23.5482 11.0167L23.6389 11.0822Z" fill="#F28A03" /><path d="M8.15849 22.0779L10.9687 24.1039L14.4362 26.6097C14.7587 26.8408 15.2805 26.8408 15.6031 26.6097L16.2193 26.1654C16.5316 25.9299 16.5316 25.5597 16.2193 25.3242L14.5678 24.1335L12.069 23.5256C11.9149 23.6381 13.4893 24.8251 13.2715 24.8251C13.0538 24.8266 13.6774 24.3453 13.5234 24.2342C13.3672 24.1232 12.7586 24.2112 12.7586 24.0543C12.7566 23.8958 12.532 23.9247 12.686 23.8136L14.7074 24.2342L10.6565 21.3138L11.1002 22.6703C10.7777 22.9014 9.31035 22.2039 9.93754 22.6674C9.61708 22.4349 11.0568 22.9636 11.3793 22.7326L10.6565 21.3138L9.06248 20.1705L7.77239 20.0893C7.62243 20.2003 7.93104 20.8823 7.93104 20.6179C7.71124 20.6194 8.31257 20.283 8.15849 20.1705C8.00442 20.0594 9.31035 20.7749 9.31035 20.6179C9.31035 20.461 8.90841 20.2816 9.06248 20.1705L7.90386 19.3352L6.45769 18.2926C6.13723 18.063 5.61955 18.063 5.29913 18.2926L4.68285 18.7369C4.52878 18.848 4.4425 18.9975 4.4425 19.1545C4.4425 19.3115 4.52878 19.4611 4.68285 19.5722L8.15849 22.0779Z" fill="#F28A03" /><path d="M7.86251 23.297L4.37856 25.8028V28.125L9.46481 24.4522L7.86251 23.297Z" fill="#F28A03" /><path d="M24.3868 20.5546C24.7565 20.5532 25.0913 20.3917 25.2311 20.1444C25.3707 19.8971 25.2906 19.6128 25.0277 19.4247C24.7647 19.2366 24.3703 19.1818 24.0273 19.2855C23.6863 19.3892 23.4645 19.6306 23.4665 19.8971C23.4727 20.2614 23.8814 20.5532 24.3868 20.5546Z" fill="#F28A03" /><path d="M39.1783 28.8152H0.821691C0.367709 28.8152 3.64091e-06 29.0803 3.64091e-06 29.4076C3.64091e-06 29.7349 0.367709 30 0.821691 30H39.1783C39.6323 30 40 29.7349 40 29.4076C40 29.0803 39.6323 28.8152 39.1783 28.8152Z" fill="#F28A03" /></svg>
  ),
  speed: (
    <svg width="30" height="30" viewBox="0 0 71 49" fill="none"><path d="M35.5 0C26.0891 0.0136672 17.0652 4.04916 10.409 11.2214C3.75278 18.3971 0.00973714 28.1251 0 38.2706V42.4393C0 42.8015 0.133123 43.15 0.370847 43.4063C0.608571 43.6626 0.931878 43.8061 1.26788 43.8061H29.5446C30.1436 46.8336 32.6223 49 35.4971 49C38.3688 49 40.8507 46.8336 41.4465 43.8061H69.7321C70.0681 43.8061 70.3914 43.6626 70.6292 43.4063C70.8669 43.1501 71 42.8015 71 42.4393V38.2706C70.9905 28.1251 67.2471 18.397 60.591 11.2214C53.9348 4.04907 44.911 0.0139961 35.5 0ZM35.4968 46.2666C34.0579 46.2666 32.7614 45.3304 32.2131 43.8987C31.6616 42.4669 31.9658 40.82 32.9833 39.7231C33.9976 38.6262 35.5285 38.3016 36.8566 38.8928C38.1846 39.4873 39.0499 40.8848 39.0499 42.4328C39.0468 44.548 37.4589 46.2632 35.4968 46.2666ZM35.4968 35.865C35.294 35.865 39.981 37.7579 39.7845 37.7784L56.3943 28.0059C54.7715 26.8033 55.4658 28.0059 56.3943 28.0059L54.7715 25.819L49.4972 28.8806C49.4972 31.8695 50.7143 28.8806 49.4972 28.8806L40.1657 33.6918C40.1657 33.6918 37.5125 35.3786 35.1743 35.4984C34.7932 35.5179 34.1379 35.5773 33.5459 35.865C33.131 36.0666 32.5688 36.5484 32.5688 36.5484L31.2661 37.5984C30.7653 38.3331 29.7187 40.1805 29.5413 41.0724C29.3638 41.9642 9.94039 41.0724 9.94039 41.0724V39.1452H12.6916C13.3921 39.1452 13.9595 38.5335 13.9595 37.7784C13.9595 37.0232 13.3921 36.4116 12.6916 36.4116H10.0292C10.4349 29.7792 13.0594 23.529 17.4145 18.8246L19.3923 20.9602L19.3955 20.9568C19.89 21.4899 20.6919 21.4899 21.1863 20.9568C21.6807 20.4238 21.6808 19.5592 21.1863 19.0262L19.2941 16.9863C23.5255 13.2413 28.7618 11.0681 34.2292 10.7913V13.6889C34.2292 14.4441 34.7966 15.0557 35.4971 15.0557C36.1976 15.0557 36.7649 14.4441 36.7649 13.6889V10.7913C42.2294 11.0681 47.4685 13.2413 51.6968 16.9863L49.8046 19.0262C49.3101 19.5593 49.3101 20.4238 49.8046 20.9568C50.2991 21.4898 51.101 21.4899 51.5986 20.9568L53.5796 18.8212L53.5764 18.8246C57.9315 23.5298 60.556 29.7792 60.9649 36.4116H58.2992C57.5987 36.4116 57.0313 37.0232 57.0313 37.7784C57.0313 38.5335 57.5987 39.1452 58.2992 39.1452H61.0504V41.0724H41.4496C40.8505 38.0415 39.0499 36.4116 35.8949 35.865H35.4968ZM68.4644 41.0725H63.5863V38.2706C63.5863 38.1236 63.5768 37.9801 63.5768 37.8332C63.5768 37.8127 63.5863 37.799 63.5863 37.7785C63.5863 37.7546 63.5737 37.7341 63.5737 37.7068C63.393 27.0251 58.0014 17.2392 49.3899 11.9531C40.7749 6.66692 30.2166 6.66692 21.6049 11.9531C12.99 17.2392 7.60128 27.0251 7.4179 37.7068C7.4179 37.7307 7.40522 37.7512 7.40522 37.7785C7.40522 37.799 7.41473 37.8127 7.41473 37.8332C7.41156 37.9801 7.40522 38.1236 7.40522 38.2706V41.0691L2.53664 41.0725V38.2706C2.53664 25.5761 8.8189 13.8421 19.0184 7.49666C29.218 1.14786 41.783 1.14786 51.9827 7.49666C62.1823 13.8421 68.4644 25.5761 68.4644 38.2706L68.4644 41.0725Z" fill="#4F7BFF" /></svg>
  ),
  corner: (
    <svg width="30" height="30" viewBox="0 0 25 20" fill="none"><path fillRule="evenodd" clipRule="evenodd" d="M2.73571 9.84533L4.02066 8.627C4.17321 8.48236 4.42054 8.48236 4.57309 8.627C4.72564 8.77164 4.72564 9.00614 4.57309 9.15077L2.61996 11.0026C2.46742 11.1473 2.22009 11.1473 2.06754 11.0026L0.114411 9.15077C-0.0381371 9.00614 -0.0381371 8.77164 0.114411 8.627C0.26696 8.48236 0.51429 8.48236 0.666839 8.627L1.95432 9.84773C2.04017 4.3951 6.72875 0 12.5 0C15.34 0 18.0022 1.06972 19.9679 2.93859C20.1203 3.08343 20.1199 3.31792 19.9672 3.46237C19.8144 3.60681 19.5671 3.6065 19.4148 3.46167C17.5941 1.73076 15.1303 0.740741 12.5 0.740741C7.16108 0.740741 2.82282 4.80293 2.73571 9.84533ZM22.2643 10.1547L20.9793 11.373C20.8268 11.5176 20.5795 11.5176 20.4269 11.373C20.2744 11.2284 20.2744 10.9939 20.4269 10.8492L22.38 8.99737C22.5326 8.85273 22.7799 8.85273 22.9325 8.99737L24.8856 10.8492C25.0381 10.9939 25.0381 11.2284 24.8856 11.373C24.733 11.5176 24.4857 11.5176 24.3332 11.373L23.0457 10.1523C22.9598 15.6049 18.2712 20 12.5 20C9.66521 20 7.00743 18.9342 5.04255 17.0714C4.89 16.9267 4.88999 16.6922 5.04253 16.5476C5.19507 16.4029 5.4424 16.4029 5.59496 16.5476C7.41478 18.2729 9.87453 19.2593 12.5 19.2593C17.8389 19.2593 22.1772 15.1971 22.2643 10.1547Z" fill="#D32E9F" /><path fillRule="evenodd" clipRule="evenodd" d="M7.85199 10.6516C7.81115 10.4252 7.78989 10.1933 7.78989 9.95645C7.78989 9.7201 7.81115 9.48773 7.85199 9.2613H11.102C11.393 8.73249 12.0045 8.36804 12.7117 8.36804C13.4188 8.36804 14.0304 8.7325 14.3213 9.2613H17.5713C17.6122 9.48771 17.6334 9.7196 17.6334 9.95645C17.6334 10.1928 17.6122 10.4252 17.5713 10.6516H14.3213C14.1462 10.9704 13.8541 11.2296 13.4949 11.385V14.2693C13.2398 14.3055 12.9785 14.3244 12.7116 14.3244C12.4453 14.3244 12.1835 14.3055 11.9283 14.2693V11.385C11.5691 11.2296 11.2771 10.9704 11.102 10.6516H7.85199ZM12.7118 9.16248C12.2178 9.16248 11.8166 9.5185 11.8166 9.95694C11.8166 10.3954 12.2178 10.7509 12.7118 10.7509C13.2058 10.7509 13.6064 10.3949 13.6064 9.95694C13.6064 9.5185 13.2053 9.16248 12.7118 9.16248Z" fill="#D32E9F" /><path fillRule="evenodd" clipRule="evenodd" d="M12.7116 4C16.416 4 19.4233 6.66885 19.4233 9.95636C19.4233 13.2439 16.416 15.9127 12.7116 15.9127C9.00727 15.9127 6 13.2439 6 9.95636C6 6.66885 9.00727 4 12.7116 4ZM12.7116 5.19118C9.74806 5.19118 7.34222 7.32629 7.34222 9.95638C7.34222 12.5865 9.74806 14.7216 12.7116 14.7216C15.6752 14.7216 18.0811 12.5865 18.0811 9.95638C18.0811 7.32629 15.6752 5.19118 12.7116 5.19118Z" fill="#D32E9F" /></svg>
  ),
}

function SafetyIcon({ type }: { type: string }) {
  return SAFETY_ICONS[type] ?? null
}
