import { useEffect, useId, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type MouseEvent as ReactMouseEvent, type ReactNode } from 'react'
import Chart from 'react-apexcharts'
import type { ApexOptions } from 'apexcharts'
import { NeoTable, type NeoColumn } from '@/components/NeoTable'
import { NeoSearchTools } from '@/components/NeoSearch'
import { currentTableExport, downloadTableCsv, nodeText, reportFilename } from '@/components/tableExport'
import { useApiFailure } from '@/components/apiFailure'
import { useExpenseSummary, useApiEndpoint } from '@/api/data'
import { isDegradedApiPayload } from '@/api/fallbacks'
import { useReducedMotion } from '@/lib/useReducedMotion'

const EXPENSES_CSV = reportFilename('Expenses', 'Transactions')

const MONTHS = ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sept', 'Oct', 'Nov', 'Dec', 'Jan', 'Feb', 'Mar']

interface ExpenseRow {
  id: string
  sno: number
  refId: string
  vehicleNo: string
  date: string
  expenseType: string
  description: string
  amount: string
}

function money(value?: number): string {
  const n = Number.isFinite(value) ? Number(value) : 0
  return `₹${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

/** Fiscal-year bucket (Apr = 0 … Mar = 11) for a timestamp. */
function fiscalBucket(ts: number): number {
  return (new Date(ts).getUTCMonth() + 9) % 12
}

/** Captured source for the transaction table, per category tab. */
const EXPENSE_LIST_ENDPOINT: Record<string, string> = {
  All: '/api/fleet/allExpenses/list',
  'Fuel Expense': '/api/fleet/fuelExpense/list',
  Maintenance: '/api/fleet/maintenanceExpense/list',
  Miscellaneous: '/api/fleet/miscExpenses/list',
}

/** Path whose failure the money header has to report, as recorded by the monitor. */
const EXPENSE_SUMMARY_ENDPOINT = '/api/fleet/expense/summary'

/** Category tab → the expense-type bucket a row has to fall in. */
type ExpenseBucket = 'fuel' | 'maintenance' | 'miscellaneous'

const EXPENSE_TABS = ['All', 'Fuel Expense', 'Maintenance', 'Miscellaneous'] as const

const TAB_BUCKET: Record<string, ExpenseBucket> = {
  'Fuel Expense': 'fuel',
  Maintenance: 'maintenance',
  Miscellaneous: 'miscellaneous',
}

/**
 * Classify a row by its expense-type label. Returns `null` when the label is
 * not recognised, which callers treat as "keep" — the category tabs also fetch
 * their own captured report, so an unknown label is more likely a backend
 * naming variant than a row that belongs in another tab.
 */
function expenseBucket(expenseType: string): ExpenseBucket | null {
  const text = expenseType.toLowerCase()
  if (!text) return null
  if (/fuel|petrol|diesel|cng|lpg|gas\b/.test(text)) return 'fuel'
  if (/maintenance|repair|service|spare|tyre|tire|insurance|permit|pollution|fitness/.test(text)) return 'maintenance'
  if (/misc|other|toll|fine|parking|lubricant|oil/.test(text)) return 'miscellaneous'
  return null
}

type RawExpense = Record<string, unknown>

interface ExpenseListPayload {
  data?: { reportData?: RawExpense[] }
  reportData?: RawExpense[]
  expenses?: RawExpense[]
  expenseList?: RawExpense[]
}

function isRecord(value: unknown): value is RawExpense {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function expenseRows(payload: unknown): RawExpense[] {
  if (!isRecord(payload)) return []
  const nested = isRecord(payload.data) ? payload.data : undefined
  const candidates = [
    payload.reportData,
    payload.expenses,
    payload.expenseList,
    nested?.reportData,
    nested?.expenses,
    nested?.expenseList,
  ]
  for (const candidate of candidates) {
    if (Array.isArray(candidate)) return candidate.filter(isRecord)
  }
  return []
}

function pickValue(row: RawExpense, keys: string[]): string {
  for (const key of keys) {
    const value = row[key]
    if (value === null || value === undefined || typeof value === 'object') continue
    const text = String(value).trim()
    if (text) return text
  }
  return ''
}

function expenseDate(row: RawExpense): string {
  const raw = row.datestring ?? row.dateString ?? row.date
  if (typeof raw === 'number' || /^\d{12,}$/.test(String(raw ?? ''))) {
    return new Date(Number(raw)).toLocaleDateString('en-IN', { day: '2-digit', month: '2-digit', year: 'numeric' })
  }
  const text = pickValue(row, ['datestring', 'dateString', 'date', 'expenseDate'])
  return text
}

function expenseAmount(row: RawExpense): string {
  const raw = row.amount ?? row.expenseAmount ?? row.totalAmount ?? row.cost
  const value = typeof raw === 'number' ? raw : Number.parseFloat(String(raw ?? ''))
  return Number.isFinite(value) ? money(value) : money(0)
}

function toExpenseRow(row: RawExpense, index: number): ExpenseRow {
  return {
    id: pickValue(row, ['expenseId', 'expenseRefId', 'refId', 'id', 'transactionId']) || String(index),
    sno: index + 1,
    refId: pickValue(row, ['expenseRefId', 'refId', 'referenceId', 'expenseId']),
    vehicleNo: pickValue(row, ['vehicleNo', 'vehicleName', 'vehicleNumber', 'registrationNumber']),
    date: expenseDate(row),
    expenseType: pickValue(row, ['expenseName', 'expenseType', 'type', 'category']),
    description: pickValue(row, ['description', 'expenseDescription', 'remarks', 'note']),
    amount: expenseAmount(row),
  }
}

export default function ExpensesPage() {
  const [tab, setTab] = useState('All')
  const [query, setQuery] = useState('')
  const [collapsed, setCollapsed] = useState(false)
  const [range, setRange] = useState<string[]>(['This Financial Year'])
  const [dateRange, setDateRange] = useState<string[]>(['Today'])
  const [vehicles, setVehicles] = useState<string[]>([])
  const [groupBy, setGroupBy] = useState<string[]>([])
  const [status, setStatus] = useState('')
  /**
   * The period selector cannot change the captured summary: the fixture holds
   * one financial-year response. That limit used to be a 2.4s toast, so the
   * trigger could sit on "Custom Range" with no surviving explanation. Keep it
   * next to the selector until the user picks the captured period again.
   */
  const [rangeNotice, setRangeNotice] = useState('')

  /*
   * The category strip looked like tabs but behaved like four independent
   * buttons: every one was a tab stop, ArrowLeft/Right did nothing, and no
   * `aria-controls` tied them to the panel. One roving stop plus arrow/Home/End
   * selection is the contract the other tablists in the app already use.
   */
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])

  const onTabKey = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const at = EXPENSE_TABS.findIndex((item) => item === tab)
    const last = EXPENSE_TABS.length - 1
    let next = at
    if (event.key === 'ArrowRight') next = at >= last ? 0 : at + 1
    else if (event.key === 'ArrowLeft') next = at <= 0 ? last : at - 1
    else if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = last
    else return
    event.preventDefault()
    setTab(EXPENSE_TABS[next])
    tabRefs.current[next]?.focus()
  }

  useEffect(() => {
    if (!status) return
    const timer = setTimeout(() => setStatus(''), 2400)
    return () => clearTimeout(timer)
  }, [status])
  const { data, isPending: summaryPending } = useExpenseSummary()
  const summary = data?.reportData?.summary
  const trends = data?.reportData?.trends ?? []

  const { failing, paths: failingPaths } = useApiFailure()

  /*
   * A failed load is not a settled zero. `apiDataOr` resolves a tagged, empty
   * payload with `status: 'success'`, so neither `isPending` nor the query
   * status can tell "the request failed" from "the period held no spend" — only
   * the failure signal can. It is matched against this page's own paths so a
   * failure on another screen cannot relabel a summary that did answer.
   */
  const summaryUnavailable =
    !summaryPending &&
    (summary === undefined || Object.keys(summary).length === 0) &&
    (isDegradedApiPayload(data) || (failing && failingPaths.includes(EXPENSE_SUMMARY_ENDPOINT)))

  const {
    data: listData,
    isPending: listPending,
  } = useApiEndpoint<ExpenseListPayload>(
    ['expense', 'list', tab],
    EXPENSE_LIST_ENDPOINT[tab] ?? EXPENSE_LIST_ENDPOINT.All,
    { method: 'POST' },
  )
  /**
   * The list request for the *selected tab* failed (the mock answers the three
   * uncaptured reports with a 502 and the client resolves a tagged fallback).
   * Scoped to this tab on purpose: the shared toolbar guard fires on any
   * failure on the route, so once one tab's request failed it would keep
   * telling the user "data did not load" on a tab whose list did answer - and
   * on this page that is a different statement, because `All` is genuinely
   * empty while `Fuel Expense` etc. are uncaptured.
   */
  const listFailed = isDegradedApiPayload(listData)
  const mapped = useMemo(() => expenseRows(listData).map(toExpenseRow), [listData])
  /** The tab filters the fetched report by expense type; `All` keeps everything. */
  const rows = useMemo(() => {
    const bucket = TAB_BUCKET[tab]
    if (!bucket) return mapped
    return mapped.filter((row) => {
      const value = expenseBucket(row.expenseType)
      return value === null || value === bucket
    })
  }, [mapped, tab])

  /**
   * The visible tab's own report failed and produced nothing. `listFailed`
   * reads the tag on the fallback; `failing` covers the same failure when it is
   * only visible through the monitor. Both are scoped to this tab's path, so a
   * tab whose report did answer keeps its captured-empty copy.
   */
  const transactionsUnavailable =
    !listPending &&
    rows.length === 0 &&
    (listFailed ||
      (failing && failingPaths.includes(EXPENSE_LIST_ENDPOINT[tab] ?? EXPENSE_LIST_ENDPOINT.All)))

  /**
   * Every captured transaction report is empty, so the date-range, vehicle and
   * group-by selectors can only change their own state. When one of them is
   * set, the empty state says the rows are filtered rather than silently
   * keeping the copy for an unfiltered period.
   */
  const filtersActive =
    (dateRange.length > 0 && dateRange[0] !== 'Today') ||
    vehicles.length > 0 ||
    (groupBy.length > 0 && groupBy[0] !== 'None')

  /** Mirrors the grid search so the export matches the visible rows. */
  const visibleRows = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return rows
    const digits = needle.replace(/[^\d.]/g, '')
    return rows.filter((row) => {
      const haystack = [row.refId, row.vehicleNo, row.date, row.expenseType, row.description, row.amount]
        .join(' ')
        .toLowerCase()
      return haystack.includes(needle) || (digits !== '' && row.amount.replace(/[^\d.]/g, '').includes(digits))
    })
  }, [rows, query])

  /**
   * `NeoSearchTools`' download button exports whatever view `NeoTable` published,
   * and a mounted grid publishes its view even when it renders zero rows. The
   * captured transaction reports contain no rows, so letting that click through
   * wrote a header-only `S.No,Expense RefId,…` file under a page reporting
   * ₹26,486.84 — a silent, valid-looking export of nothing. Refuse in the capture
   * phase, before the toolbar writes the file, and say why; this is the same
   * zero-row rule the boarding-history export follows. The toolbar's only
   * interactive control is the download button.
   */
  const onToolbarClickCapture = (event: ReactMouseEvent<HTMLDivElement>) => {
    const button = (event.target as Element | null)?.closest('button')
    if (!button) return
    const view = currentTableExport()
    const exportable = view ? view.rows.length > 0 : visibleRows.length > 0
    if (exportable) return
    event.preventDefault()
    event.stopPropagation()
    setStatus('No rows to export')
  }

  /**
   * The table is empty because the transaction report was never captured, not
   * because the period was free: the totals above come from the summary
   * endpoint. Say that in the empty area instead of claiming the period held no
   * spending, and name the rows ("transaction") rather than the money. When the
   * list request actually failed, the area names the failure: a rejected
   * request captured nothing, it did not prove the period was empty.
   */
  /* Name the endpoint that failed. "The request failed" alone left the user
     unable to tell a 502 on the selected category from a failure on another
     screen, and this page has three uncaptured category endpoints plus an
     empty `All`. */
  const listEndpoint = EXPENSE_LIST_ENDPOINT[tab] ?? EXPENSE_LIST_ENDPOINT.All

  const emptyNote = transactionsUnavailable
    ? summaryUnavailable
      ? `The expense summary (${EXPENSE_SUMMARY_ENDPOINT}) and transaction request (${listEndpoint}) failed, so no totals or rows are available.`
      : `The transaction request (${listEndpoint}) failed, so no rows are available for this period; the totals above come from the captured expense summary.`
    : summaryUnavailable
      ? `The expense summary request (${EXPENSE_SUMMARY_ENDPOINT}) failed, so the totals above are unavailable; no transaction rows were captured for this period.`
      : `Summary totals come from the captured expense summary; no transaction rows were captured for ${listEndpoint}.`

  /**
   * A zero-row or failed view cannot be exported, and the toolbar's own reason
   * is only announced through an `sr-only` node. Keep the same sentence on
   * screen so the disabled download is explained to sighted users too, and so
   * the reason survives as long as the refusal does.
   */
  const exportRefusal = listPending
    ? ''
    : transactionsUnavailable
      ? `Export unavailable — the report request failed (${listEndpoint}).`
      : visibleRows.length === 0
        ? 'Nothing to export — this view has no rows.'
        : ''

  const emptyRows = (headline: string) => (
    <>
      <span className="block">{headline}</span>
      <span className="block text-small text-default-400" style={{ marginTop: 4 }}>
        {emptyNote}
      </span>
    </>
  )

  const emptyHeadline = transactionsUnavailable
    ? 'Expense transactions are unavailable — the request failed.'
    : query.trim()
      ? `No expense transaction rows match “${query.trim()}”`
      : filtersActive
        ? `No ${tab === 'All' ? 'expense' : tab.toLowerCase()} transaction rows match the selected filters`
        : tab === 'All'
          ? 'No expense transaction rows were captured for this period'
          : `No ${tab.toLowerCase()} transaction rows were captured for this period`

  const exportCsv = () => {
    // Fallback path (NeoSearchTools normally exports the published grid view).
    // Derive the file from the same column definitions the grid renders, so a
    // column can never be present in the header and missing from the export.
    if (visibleRows.length === 0) {
      setStatus('No rows to export')
      return
    }
    const view = {
      headers: columns.map((column) => column.header),
      rows: visibleRows.map((row) =>
        columns.map((column) => nodeText(column.cell(row)).replace(/\s+/g, ' ').trim()),
      ),
    }
    downloadTableCsv(view, EXPENSES_CSV)
    setStatus(`Exported ${visibleRows.length} expense records`)
  }

  const total = summary?.totalExpense ?? 0
  const fuel = summary?.fuelExpense ?? 0
  const maintenance = summary?.maintenanceExpense ?? 0
  const misc = summary?.miscExpense ?? 0

  const pct = (value: number) => (total > 0 ? ((value / total) * 100).toFixed(1) : '0.0')

  /**
   * The summary request paints the money header; before it answers every tile
   * used to print a measured-looking ₹0.00 / 0.0%. Show a loading mark instead
   * so the header cannot claim "no spend" while the request is in flight — and,
   * once the request has failed, a dash instead of the same settled zero: a
   * failed load is unknown, not a total of zero.
   */
  const moneyText = (value: number) => (summaryPending ? '…' : summaryUnavailable ? '—' : money(value))
  const pctText = (value: number) => (summaryPending ? '…' : summaryUnavailable ? '—' : `${pct(value)}%`)
  const pctNumber = (value: number) =>
    summaryPending || summaryUnavailable ? 0 : Number.parseFloat(pct(value))

  const series = useMemo(() => {
    const build = (key: 'totalExpense' | 'fuelExpense' | 'maintenanceExpense' | 'miscExpense') => {
      const buckets = new Array(12).fill(0)
      for (const trend of trends) {
        buckets[fiscalBucket(trend.date)] = trend[key] ?? 0
      }
      return buckets
    }
    return [
      { name: 'Total Expenses', data: build('totalExpense') },
      { name: 'Fuel', data: build('fuelExpense') },
      { name: 'Maintenance', data: build('maintenanceExpense') },
      { name: 'Miscellaneous', data: build('miscExpense') },
    ]
  }, [trends])

  const reduceMotion = useReducedMotion()

  const options = useMemo<ApexOptions>(
    () => ({
      chart: {
        type: 'area',
        toolbar: { show: false },
        zoom: { enabled: false },
        /* Draw the lines in once on mount; later series updates (fiscal-year
           switch) repaint without the entrance sweep. */
        animations: {
          enabled: !reduceMotion,
          speed: 900,
          animateGradually: { enabled: false },
          dynamicAnimation: { enabled: false },
        },
        fontFamily: 'Helvetica, Arial, sans-serif',
      },
      colors: ['#1E90FF', '#FF7700', '#F7C94C', '#4CAF50'],
      dataLabels: { enabled: false },
      stroke: { curve: 'smooth', width: 2 },
      fill: {
        type: 'gradient',
        gradient: { shadeIntensity: 0.9, opacityFrom: 0.9, opacityTo: 0.4, stops: [0, 100] },
      },
      grid: {
        borderColor: '#e0e0e0',
        strokeDashArray: 0,
        xaxis: { lines: { show: false } },
        yaxis: { lines: { show: true } },
      },
      xaxis: {
        categories: MONTHS,
        labels: { style: { colors: '#373d3f', fontSize: '12px', fontFamily: 'Helvetica, Arial, sans-serif' } },
        axisBorder: { show: false },
        axisTicks: { show: true, height: 6, borderType: 'solid', colors: '#e0e0e0' },
      },
      yaxis: {
        min: 0,
        max: 28000,
        tickAmount: 3,
        labels: {
          formatter: (value: number) => `${Math.round(value / 1000)}K`,
          style: { colors: '#373d3f', fontSize: '11px', fontFamily: 'Helvetica, Arial, sans-serif' },
        },
      },
      legend: {
        show: true,
        position: 'bottom',
        fontSize: '12px',
        fontFamily: 'Helvetica, Arial, sans-serif',
        labels: { colors: '#373d3f' },
        itemMargin: { horizontal: 5, vertical: 4 },
      },
      tooltip: { y: { formatter: (value: number) => money(value) } },
    }),
    [reduceMotion],
  )

  const columns = useMemo<NeoColumn<ExpenseRow>[]>(
    () => [
      { id: 'sno', header: 'S.No', cell: (r) => r.sno },
      {
        id: 'expenseRefId',
        header: 'Expense RefId',
        cell: (r) => r.refId,
        filterText: (r) => r.refId,
      },
      {
        id: 'vehicleNo',
        header: 'Vehicle No',
        cell: (r) => r.vehicleNo,
        filterText: (r) => r.vehicleNo,
      },
      { id: 'datestring', header: 'Date', cell: (r) => r.date, filterText: (r) => r.date },
      {
        id: 'expenseName',
        header: 'Expense Type',
        cell: (r) => r.expenseType,
        filterText: (r) => r.expenseType,
      },
      {
        id: 'description',
        header: 'Description / Type',
        cell: (r) => r.description,
        filterText: (r) => r.description,
      },
      {
        id: 'amount',
        header: 'Amount',
        cell: (r) => r.amount,
        /* Search matches both the rendered “₹1,500.00” and a plain “1500”. */
        filterText: (r) => `${r.amount} ${r.amount.replace(/[^\d.]/g, '')}`,
        align: 'right',
      },
      /* The reference calls this column "Uploaded Files"; keep the internal id
         stable so the CSV/export wiring and saved column state do not change. */
      { id: 'documents', header: 'Uploaded Files', cell: () => '' },
    ],
    [],
  )

  return (
    <div className="flex min-h-[calc(100vh-63px)] w-full flex-col p-5">
      {/* At 390px three no-wrap filter triggers, the percentage rows' fixed
          content and the 373px-wide toolbar pushed the document 126px past the
          viewport. Wrap/contain them at phone widths only; 1440 is unchanged. */}
      <style>{`
        @media (max-width: 1023px) {
          /* The 12-column overview only has room for it above tablet width: at
             768 the KPI cell collapsed to ~160px (55px tiles, money wrapping to
             84px tall) and the percentage column overflowed the card by 16px;
             at 390 the tiles were 8px wide, the chart ~90px and every KPI row
             wrapped one glyph per line. Stack the three cards and let the row
             height follow their content. */
          #expense-overview-grid {
            grid-template-columns: minmax(0, 1fr) !important;
            grid-template-rows: none !important;
          }
          #expense-overview-grid > * {
            grid-column: 1 / -1 !important;
          }
          /* A tile half the card wide cannot host a 200px popover without the
             card's overflow-hidden cutting it off; let it use the tile. Its
             label/amount rows are justify-between and cannot fit 125px, so
             let the amount drop under the label instead of spilling past the
             box (measured 43px at 390). */
          #expense-kpi-grid [role="dialog"] {
            min-width: 0 !important;
          }
          #expense-kpi-grid [role="dialog"] > div {
            flex-wrap: wrap;
            gap: 2px 8px;
          }
        }
        /* A breakdown is absolutely positioned under its tile; on the bottom row
           it extends past the animated wrapper, which must clip only while the
           section is collapsed (a click there closes the breakdown first). */
        #expense-overview:has([role="dialog"]) {
          overflow: visible;
        }
        @media (max-width: 640px) {
          #expense-filters { flex-wrap: wrap; }
          #expense-filters > div { width: auto; flex: 1 1 8rem; }
          #expense-percent-list > div { flex-wrap: wrap; }
          #expense-toolbar { min-width: 0; max-width: 100%; overflow-x: auto; }
          /* Four flexible tabs need ~277px but the strip offers 268px, so the
             last one was clipped by overflow-hidden. Wrap them instead. */
          #expense-tabs { flex-wrap: wrap; }
          #expense-tabs > button { flex: 1 1 8rem; }
        }
      `}</style>
      <div className="mb-2 flex-row">
        <h2 className="text-2xl">Expenses</h2>
      </div>

      <div className="bg-white p-3">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="text-xl font-normal">Overview of Fleet Operational Costs</h3>
          <button
            type="button"
            className="-mt-2 transition-opacity hover:opacity-80"
            title={collapsed ? 'Expand' : 'Collapse'}
            aria-label="Collapse details"
            aria-expanded={!collapsed}
            aria-controls="expense-overview"
            onClick={() => setCollapsed((prev) => !prev)}
          >
            <span style={{ fontSize: 14 }}>{collapsed ? '▼' : '▲'}</span>
          </button>
        </div>

        <div
          id="expense-overview"
          className="overflow-hidden transition-all duration-500 ease-in-out"
          style={{ maxHeight: collapsed ? 0 : 1000, opacity: collapsed ? 0 : 1 }}
        >
          <div className="flex justify-end">
            <div className="relative" style={{ width: 240 }}>
              <SelectButton
                height={48}
                label="This Financial Year"
                icon={<CalendarIcon />}
                single
                selected={range}
                options={['Today', 'This Week', 'This Month', 'This Financial Year', 'Custom Range']}
                onSelect={(option) => {
                  setRange(option ? [option] : [])
                  if (!option) return
                  if (option === 'Custom Range') {
                    setRangeNotice(
                      'Custom Range is not available in this captured build — the summary replays a single captured financial-year response, so no custom dates can be requested here.',
                    )
                  } else if (option !== 'This Financial Year') {
                    setRangeNotice(
                      'The captured summary always covers the full financial year (2026-2027); shorter ranges cannot be requested in this build.',
                    )
                  } else {
                    setRangeNotice('')
                  }
                }}
              />
            </div>
          </div>

          {rangeNotice ? (
            <p role="status" className="mt-2 text-right text-xs text-gray-600">
              {rangeNotice}
            </p>
          ) : null}

          <div
            id="expense-overview-grid"
            className="mt-2 grid gap-2"
            style={{ gridTemplateColumns: 'repeat(12, minmax(0, 1fr))', gridTemplateRows: '249px' }}
          >
            <div id="expense-kpi-grid" className="grid grid-cols-2 gap-2" style={{ gridColumn: 'span 3 / span 3' }}>
              <StatTile
                label="Total"
                value={moneyText(total)}
                icon="/images/cash.svg"
                detail={[
                  ['Fuel', moneyText(fuel)],
                  ['Maintenance', moneyText(maintenance)],
                  ['Miscellaneous', moneyText(misc)],
                  ['Total', moneyText(total)],
                ]}
              />
              <StatTile
                label="Fuel"
                value={moneyText(fuel)}
                icon="/images/fuel_yellow.svg"
                detail={[
                  ['Share of spend', pctText(fuel)],
                  ['Financial year', '2026-2027'],
                ]}
              />
              <StatTile
                label="Maintenance"
                value={moneyText(maintenance)}
                icon="/images/service_yellow.svg"
                detail={[
                  ['Share of spend', pctText(maintenance)],
                  ['Financial year', '2026-2027'],
                ]}
              />
              <StatTile
                label="Miscellaneous"
                value={moneyText(misc)}
                icon="/images/miscellaneous_yellow.svg"
                detail={[
                  ['Share of spend', pctText(misc)],
                  ['Financial year', '2026-2027'],
                ]}
              />
            </div>

            <div
              className="rounded-lg border bg-white p-2 shadow-sm"
              style={{ gridColumn: 'span 6 / span 6' }}
            >
              <div style={{ height: 200 }}>
                <style>{'.expense-chart .apexcharts-canvas{min-height:0 !important;}'}</style>
                {summaryPending ? (
                  <div
                    className="flex h-[200px] w-full items-center justify-center text-sm text-gray-500"
                    role="status"
                  >
                    Loading the captured expense summary…
                  </div>
                ) : summaryUnavailable ? (
                  <div
                    className="flex h-[200px] w-full items-center justify-center text-sm text-gray-500"
                    role="status"
                  >
                    The expense summary is unavailable — the request failed
                    ({EXPENSE_SUMMARY_ENDPOINT}).
                  </div>
                ) : (
                  <Chart className="expense-chart" options={options} series={series} type="area" height={200} />
                )}
              </div>
              <p className="text-center font-medium" style={{ marginTop: 7 }}>
                Summary for 2026-2027
              </p>
            </div>

            <div id="expense-percent-list" className="flex flex-col gap-4" style={{ gridColumn: 'span 3 / span 3' }}>
              <PercentRow
                value={pctText(fuel)}
                label="Fuel Expenses"
                color="#FF7700"
                percent={pctNumber(fuel)}
                icon="/images/fuel_FF7700.svg"
                first
              />
              <PercentRow
                value={pctText(maintenance)}
                label="Maintenance Expenses"
                color="#FFC727"
                percent={pctNumber(maintenance)}
                icon="/images/service_yellow.svg"
              />
              <PercentRow
                value={pctText(misc)}
                label="Miscellaneous Expenses"
                color="#3DD598"
                percent={pctNumber(misc)}
                icon="/images/miscellaneous.svg"
              />
            </div>
          </div>
        </div>
      </div>

      <div className="mt-2 w-full bg-white p-2">
        <div
          id="expense-tabs"
          className="flex gap-1 overflow-hidden rounded-xl border border-gray-200 p-1"
          role="tablist"
          aria-label="Expense categories"
          onKeyDown={onTabKey}
        >
          {EXPENSE_TABS.map((item, index) => (
            <button
              key={item}
              id={`expense-tab-${index}`}
              ref={(element) => {
                tabRefs.current[index] = element
              }}
              type="button"
              role="tab"
              aria-selected={tab === item}
              aria-controls="expense-tabpanel"
              tabIndex={tab === item ? 0 : -1}
              onClick={() => setTab(item)}
              className={`flex-1 rounded-xl py-2 text-sm font-medium transition-colors ${
                tab === item ? 'bg-black text-white' : ''
              }`}
            >
              {item}
            </button>
          ))}
        </div>

        <div
          id="expense-tabpanel"
          role="tabpanel"
          aria-labelledby={`expense-tab-${EXPENSE_TABS.findIndex((item) => item === tab)}`}
          className="-ml-1 mt-1 rounded-md p-2"
        >
          <div id="expense-filters" className="flex gap-2">
            <div className="relative h-10 w-40">
              <SelectButton
                height={40}
                label="Today"
                icon={<CalendarIcon />}
                single
                selected={dateRange}
                options={['Today', 'Yesterday', 'This Week', 'This Month', 'This Financial Year']}
                onSelect={(option) => setDateRange(option ? [option] : [])}
              />
            </div>
            <div className="relative h-10 w-60">
              <SelectButton
                height={40}
                label="Select Vehicles"
                icon={<BusIcon />}
                selected={vehicles}
                options={['01_TN 00 XX 0000', '01_TN 00 XX 0001', '01_TN 00 XX 0002']}
                onSelect={(option) =>
                  setVehicles((prev) =>
                    option && prev.includes(option) ? prev.filter((item) => item !== option) : option ? [...prev, option] : [],
                  )
                }
              />
            </div>
            <div className="relative h-10 w-40">
              <SelectButton
                height={40}
                label="Group by"
                icon={<LayersIcon />}
                single
                selected={groupBy}
                options={['None', 'Vehicle', 'Expense Type', 'Date']}
                onSelect={(option) => setGroupBy(option ? [option] : [])}
              />
            </div>
          </div>

          <div className="flex-1 p-2">
            <div className="flex w-full flex-col gap-2">
              <div className="flex w-full flex-col gap-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center justify-between" />
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-small text-default-400">
                    Total Data : {listPending ? '…' : transactionsUnavailable ? '—' : rows.length}
                  </span>
                  <div
                    id="expense-toolbar"
                    className="flex items-center justify-between"
                    onClickCapture={onToolbarClickCapture}
                  >
                    <NeoSearchTools
                      value={query}
                      onChange={setQuery}
                      showAdd
                      addTitle="Add expense is not available in this demo build"
                      onDownload={exportCsv}
                      onExported={(count) =>
                        setStatus(count === 0 ? 'No rows to export' : `Exported ${count} expense records`)
                      }
                      exportBlocked={listFailed}
                      downloadLabel="Download expenses as CSV"
                      exportFilename={EXPENSES_CSV}
                    />
                  </div>
                </div>
              </div>

              {/* The grid publishes a zero-row view, so the toolbar's download
                  is disabled. The reason used to exist only in an `sr-only`
                  node; repeat it on screen for as long as the refusal holds. */}
              {exportRefusal ? (
                <p role="status" className="text-small text-default-400">
                  {exportRefusal}
                </p>
              ) : null}

              <div className="flex">
                <div className="flex-grow" style={{ minWidth: 0 }}>
                  <NeoTable
                    label="Expense transactions"
                    rows={rows}
                    columns={columns}
                    rowKey={(row) => row.id}
                    query={query}
                    pageSize={20}
                    height={720}
                    /* Until the captured list settles, "no rows" is not an
                       assertion this page can make. */
                    loading={listPending}
                    empty={emptyRows(emptyHeadline)}
                  />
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
          className="fixed z-50 rounded-lg bg-black px-4 py-2 text-sm text-white shadow-lg"
          style={{ right: 24, bottom: 24 }}
          onClick={() => setStatus('')}
        >
          {status}
        </div>
      ) : null}
    </div>
  )
}

function StatTile({
  label,
  value,
  icon,
  detail,
}: {
  label: string
  value: string
  icon: string
  detail: Array<[string, string]>
}) {
  const [open, setOpen] = useState(false)
  const tileRef = useRef<HTMLDivElement | null>(null)

  // Same dismissal contract as the filter listboxes: Escape and an outside
  // pointerdown close the breakdown, and Escape hands focus back to the tile.
  // Without this a breakdown stays open and covers the tile beside it.
  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      setOpen(false)
      tileRef.current?.focus()
    }
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null
      if (!target) return
      if (tileRef.current?.contains(target)) return
      setOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onPointerDown, true)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onPointerDown, true)
    }
  }, [open])

  return (
    <div
      ref={tileRef}
      role="button"
      tabIndex={0}
      aria-label={`${label} details`}
      aria-expanded={open}
      onClick={() => setOpen((prev) => !prev)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          setOpen((prev) => !prev)
        }
      }}
      className="relative rounded-lg border p-2 shadow-sm transition-colors duration-200 hover:bg-gray-50"
    >
      <div className="mb-2 flex items-center gap-2">
        <img src={icon} alt={label} className="h-4 w-4" />
        <span className="min-w-0 break-words text-sm font-medium text-gray-600">{label}</span>
      </div>
      <p className="text-xl font-semibold text-gray-900">
        <span className="block whitespace-normal break-words">{value}</span>
      </p>
      {open ? (
        <div
          role="dialog"
          aria-label={`${label} breakdown`}
          className="absolute left-0 top-full z-30 mt-1 flex w-full flex-col gap-1 rounded-md border bg-white p-3 shadow-lg"
          style={{ minWidth: 200 }}
          onClick={(event) => event.stopPropagation()}
        >
          <p className="text-sm font-semibold text-gray-900">{label}</p>
          {detail.map(([key, amount]) => (
            <div key={key} className="flex items-center justify-between gap-4 text-xs text-gray-600">
              <span>{key}</span>
              <span className="font-medium text-gray-900">{amount}</span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  )
}

function PercentRow({
  value,
  label,
  color,
  percent,
  icon,
  first,
}: {
  value: string
  label: string
  color: string
  percent: number
  icon: string
  first?: boolean
}) {
  const circumference = 2 * Math.PI * 30
  const offset = circumference * (1 - Math.max(0, Math.min(100, percent)) / 100)
  return (
    <div
      className={`flex items-center gap-4 rounded-lg border bg-white p-1 shadow-sm ${first ? '' : '-mt-3'}`}
    >
      <div className="flex flex-col items-center space-y-4">
        <div className="relative" style={{ width: 64, height: 64 }}>
          <svg className="-rotate-90 transform" width="64" height="64">
            <circle stroke={color} strokeOpacity="0.2" fill="transparent" strokeWidth="4" r="30" cx="32" cy="32" />
            <circle
              stroke={color}
              fill="transparent"
              strokeWidth="4"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={offset}
              r="30"
              cx="32"
              cy="32"
              className="neo-chart-ring"
              style={{ '--neo-chart-circumference': `${circumference}` } as CSSProperties}
            />
          </svg>
          <div className="absolute inset-0 flex items-center justify-center">
            <img src={icon} alt="Service" className="h-5 w-5" />
          </div>
        </div>
      </div>
      <div>
        <p className="text-xl font-semibold text-gray-900">{value}</p>
        <p className="text-sm text-gray-600">{label}</p>
      </div>
    </div>
  )
}

function SelectButton({
  label,
  height,
  icon,
  options,
  selected = [],
  single = false,
  onSelect,
}: {
  label: string
  height: number
  icon: ReactNode
  options: string[]
  selected?: string[]
  single?: boolean
  onSelect: (option: string | null) => void
}) {
  const [open, setOpen] = useState(false)
  /** Roving highlight: exactly one option carries tabIndex 0 while open. */
  const [activeIndex, setActiveIndex] = useState(-1)
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const listboxRef = useRef<HTMLDivElement | null>(null)
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([])
  const listId = useId()
  const summary = selected.length === 0 ? label : selected.length === 1 ? selected[0] : `${selected.length} selected`

  /**
   * Opening always parks the roving highlight on the committed option (or the
   * first one). The effect below then moves DOM focus there, which is what
   * makes ArrowUp/ArrowDown/Home/End work without a mouse.
   */
  const openList = () => {
    const selectedIndex = options.findIndex((option) => selected.includes(option))
    setActiveIndex(selectedIndex >= 0 ? selectedIndex : 0)
    setOpen(true)
  }

  useEffect(() => {
    if (!open || activeIndex < 0) return
    optionRefs.current[activeIndex]?.focus()
  }, [open, activeIndex])

  const commit = (index: number) => {
    const option = options[index]
    if (!option) return
    onSelect(single && selected.includes(option) ? null : option)
    if (single) {
      setOpen(false)
      triggerRef.current?.focus()
    }
  }

  const step = (delta: 1 | -1) => {
    const last = options.length - 1
    setActiveIndex((prev) => (prev < 0 ? (delta > 0 ? 0 : last) : (prev + delta + options.length) % options.length))
  }

  /**
   * Tab must not be trapped inside the popup: close it and hand focus to the
   * next tabbable control after the trigger, skipping the options that are
   * still mounted during this event.
   */
  const tabOut = (backwards: boolean) => {
    const from = triggerRef.current
    const skip = listboxRef.current
    setOpen(false)
    if (!from) return
    const candidates = Array.from(
      document.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
      ),
    ).filter(
      (element) =>
        element !== skip &&
        !skip?.contains(element) &&
        element.tabIndex !== -1 &&
        element.getClientRects().length > 0,
    )
    const index = candidates.indexOf(from)
    if (index < 0) return
    const next = candidates[index + (backwards ? -1 : 1)]
    if (next) next.focus()
    else from.focus()
  }

  const onListKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!options.length) return
    switch (event.key) {
      case 'Tab':
        event.preventDefault()
        tabOut(event.shiftKey)
        break
      case 'ArrowDown':
        event.preventDefault()
        step(1)
        break
      case 'ArrowUp':
        event.preventDefault()
        step(-1)
        break
      case 'Home':
        event.preventDefault()
        setActiveIndex(0)
        break
      case 'End':
        event.preventDefault()
        setActiveIndex(options.length - 1)
        break
      case 'Enter':
      case ' ':
        event.preventDefault()
        commit(activeIndex)
        break
      default:
        break
    }
  }

  // Dismissal for a listbox popover: Escape and an outside pointerdown. Both
  // are handled without a full-viewport click catcher, so a click on any other
  // control reaches that control instead of being swallowed while the popover
  // happens to be open.
  useEffect(() => {
    if (!open) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      event.preventDefault()
      setOpen(false)
      triggerRef.current?.focus()
    }
    const onPointerDown = (event: PointerEvent) => {
      const target = event.target as Node | null
      if (!target) return
      if (listboxRef.current?.contains(target) || triggerRef.current?.contains(target)) return
      setOpen(false)
    }
    document.addEventListener('keydown', onKeyDown)
    document.addEventListener('pointerdown', onPointerDown, true)
    return () => {
      document.removeEventListener('keydown', onKeyDown)
      document.removeEventListener('pointerdown', onPointerDown, true)
    }
  }, [open])

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={listId}
        aria-label={`${label} filter`}
        onClick={() => (open ? setOpen(false) : openList())}
        onKeyDown={(event) => {
          // Enter/Space already activate the button natively (onClick). The
          // arrows open the list (mouse users land back on the trigger after a
          // click) and, when it is already open, walk the highlight.
          if (event.key === 'Tab' && open) {
            // Never leave an orphaned popup behind a keyboard Tab.
            setOpen(false)
            return
          }
          if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return
          event.preventDefault()
          if (!open) {
            openList()
            return
          }
          step(event.key === 'ArrowDown' ? 1 : -1)
        }}
        className="relative inline-flex w-full items-center rounded-medium border-2 border-default-200 bg-white px-3 shadow-sm transition-opacity hover:opacity-80"
        style={{ height, gap: 12 }}
      >
        <div
          className="inline-flex h-full items-center box-border"
          style={{ width: 'calc(100% - 24px)', gap: 6, minHeight: 16 }}
        >
          {icon}
          <span
            className="w-full truncate text-start"
            style={{
              fontSize: height >= 48 ? 16 : 14,
              lineHeight: height >= 48 ? '24px' : '20px',
              fontWeight: 400,
              /* No value picked yet reads as placeholder grey, exactly like the
                 reference's text-foreground-500 trigger value. */
              color: selected.length === 0 ? '#71717a' : '#000',
            }}
          >
            {summary}
          </span>
        </div>
        {/* Like the reference selector icon: absolutely placed at end-3. */}
        <svg
          aria-hidden="true"
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{
            position: 'absolute',
            right: 12,
            top: '50%',
            marginTop: -8,
            width: 16,
            height: 16,
            transform: open ? 'rotate(180deg)' : undefined,
            transition: 'transform 0.15s linear',
          }}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {open ? (
        <div
          ref={listboxRef}
          id={listId}
          role="listbox"
          aria-label={`${label} options`}
          aria-multiselectable={!single}
          onKeyDown={onListKeyDown}
          className="absolute z-30 flex flex-col gap-0.5 overflow-auto rounded-md border bg-white p-1 shadow-lg"
          style={{ left: 0, right: 0, top: height + 6, maxHeight: 260 }}
        >
          {options.map((option, index) => {
            const active = selected.includes(option)
            return (
              <button
                key={option}
                ref={(element) => {
                  optionRefs.current[index] = element
                }}
                type="button"
                role="option"
                aria-selected={active}
                tabIndex={index === activeIndex ? 0 : -1}
                onClick={() => commit(index)}
                className="flex items-center justify-between gap-2 rounded px-2 py-1 text-left text-sm transition-colors hover:opacity-80"
                style={{
                  backgroundColor:
                    index === activeIndex
                      ? 'rgba(33, 150, 243, 0.2)'
                      : active
                        ? 'rgba(33, 150, 243, 0.12)'
                        : undefined,
                }}
              >
                <span className="truncate">{option}</span>
                {active ? <span aria-hidden="true">✓</span> : null}
              </button>
            )
          })}
        </div>
      ) : null}
    </>
  )
}

/* The three filter triggers use FontAwesome / Material glyphs painted in the
   brand navy (#1e2a44), not grey strokes — see the captured reference markup. */

function CalendarIcon() {
  return (
    <svg width={16} height={16} viewBox="0 0 448 512" fill="#1e2a44">
      <path d="M0 464c0 26.5 21.5 48 48 48h352c26.5 0 48-21.5 48-48V192H0v272zm320-196c0-6.6 5.4-12 12-12h40c6.6 0 12 5.4 12 12v40c0 6.6-5.4 12-12 12h-40c-6.6 0-12-5.4-12-12v-40zm0 128c0-6.6 5.4-12 12-12h40c6.6 0 12 5.4 12 12v40c0 6.6-5.4 12-12 12h-40c-6.6 0-12-5.4-12-12v-40zM192 268c0-6.6 5.4-12 12-12h40c6.6 0 12 5.4 12 12v40c0 6.6-5.4 12-12 12h-40c-6.6 0-12-5.4-12-12v-40zm0 128c0-6.6 5.4-12 12-12h40c6.6 0 12 5.4 12 12v40c0 6.6-5.4 12-12 12h-40c-6.6 0-12-5.4-12-12v-40zM64 268c0-6.6 5.4-12 12-12h40c6.6 0 12 5.4 12 12v40c0 6.6-5.4 12-12 12H76c-6.6 0-12-5.4-12-12v-40zm0 128c0-6.6 5.4-12 12-12h40c6.6 0 12 5.4 12 12v40c0 6.6-5.4 12-12 12H76c-6.6 0-12-5.4-12-12v-40zM400 64h-48V16c0-8.8-7.2-16-16-16h-32c-8.8 0-16 7.2-16 16v48H160V16c0-8.8-7.2-16-16-16h-32c-8.8 0-16 7.2-16 16v48H48C21.5 64 0 85.5 0 112v48h448v-48c0-26.5-21.5-48-48-48z" />
    </svg>
  )
}

function BusIcon() {
  return (
    <svg width={24} height={24} viewBox="0 0 24 24" fill="#1e2a44">
      <path fill="none" d="M0 0h24v24H0z" />
      <path d="M4 16c0 .88.39 1.67 1 2.22V20c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h8v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1.78c.61-.55 1-1.34 1-2.22V6c0-3.5-3.58-4-8-4s-8 .5-8 4v10zm3.5 1c-.83 0-1.5-.67-1.5-1.5S6.67 14 7.5 14s1.5.67 1.5 1.5S8.33 17 7.5 17zm9 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm1.5-6H6V6h12v5z" />
    </svg>
  )
}

function LayersIcon() {
  return (
    <svg width={16} height={16} viewBox="0 0 512 512" fill="#1e2a44">
      <path d="M12.41 148.02l232.94 105.67c6.8 3.09 14.49 3.09 21.29 0l232.94-105.67c16.55-7.51 16.55-32.52 0-40.03L266.65 2.31a25.607 25.607 0 0 0-21.29 0L12.41 107.98c-16.55 7.51-16.55 32.53 0 40.04zm487.18 88.28l-58.09-26.33-161.64 73.27c-7.56 3.43-15.59 5.17-23.86 5.17s-16.29-1.74-23.86-5.17L70.51 209.97l-58.1 26.33c-16.55 7.5-16.55 32.5 0 40l232.94 105.59c6.8 3.08 14.49 3.08 21.29 0L499.59 276.3c16.55-7.5 16.55-32.5 0-40zm0 127.8l-57.87-26.23-161.86 73.37c-7.56 3.43-15.59 5.17-23.86 5.17s-16.29-1.74-23.86-5.17L70.29 337.87 12.41 364.1c-16.55 7.5-16.55 32.5 0 40l232.94 105.59c6.8 3.08 14.49 3.08 21.29 0L499.59 404.1c16.55-7.5 16.55-32.5 0-40z" />
    </svg>
  )
}
