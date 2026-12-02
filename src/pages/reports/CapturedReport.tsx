/**
 * Read-only overlay for every report whose screen was captured but which does
 * not have a bespoke layout (that is only `Distance`, see `ReportDetail`).
 *
 * It renders exactly what the captured API returned: the column list the
 * server sent, the rows, the summary numbers and the insights. Nothing is
 * derived or invented, and large captures are truncated on screen (with an
 * explicit "showing first N of M" note) instead of freezing the page — the
 * CSV export always contains every row.
 */

import { useEffect, useId, useMemo, useRef, useState } from 'react'
import { buildCsv, downloadCsv, type ReportRow } from './distanceReport'
import {
  EMPTY_REPORT_TABLE,
  fetchReportTable,
  reportSlug,
  type ReportSource,
  type ReportTable,
} from './reportSources'

type TableSource = Extract<ReportSource, { kind: 'table' }>

interface CapturedReportProps {
  groupTitle: string
  reportTitle: string
  source: TableSource
  onClose: () => void
}

/** Rows rendered before the user asks for more. */
const ROW_CAP = 300
const ROW_STEP = 300

/**
 * The captured API's `message` is server copy, not UI copy. Rendered verbatim it
 * produced nine spellings of the same emptiness (`No data available.` and
 * `No data available`) and, for the fuel analytics overlay, the raw
 * `No fuel calibration assigned to this vehicle` sentence. Every empty table now
 * gets one authored sentence; the one captured message that carries a real
 * distinction is re-phrased instead of dropped.
 */
const EMPTY_COPY = 'No rows to show.'
const AUTHORED_EMPTY_COPY: Record<string, string> = {
  '/api/reports/fuel/singleVehicle': 'This vehicle has no fuel calibration yet.',
}

function displayCell(value: ReportRow[string] | undefined): string {
  if (value === undefined || value === '') return '—'
  return String(value)
}

function rowMatches(row: ReportRow, columns: ReportTable['columns'], needle: string): boolean {
  if (!needle) return true
  for (const column of columns) {
    if (String(row[column.uid] ?? '').toLowerCase().includes(needle)) return true
  }
  return false
}

export default function CapturedReport({
  groupTitle,
  reportTitle,
  source,
  onClose,
}: CapturedReportProps) {
  const [table, setTable] = useState<ReportTable>(EMPTY_REPORT_TABLE)
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [query, setQuery] = useState('')
  const [shown, setShown] = useState(ROW_CAP)
  /* Downloads used to be silent here: the file appeared with no in-app
     confirmation, unlike every list export. */
  const [exportNotice, setExportNotice] = useState('')

  const closeButtonRef = useRef<HTMLButtonElement | null>(null)
  const countRef = useRef<HTMLSpanElement | null>(null)
  const dialogRef = useRef<HTMLDivElement | null>(null)
  const titleId = useId()

  const { method, path } = source.request
  const adapter = source.adapter

  useEffect(() => {
    const controller = new AbortController()
    setStatus('loading')
    fetchReportTable({ kind: 'table', request: { method, path }, adapter }, controller.signal)
      .then((next) => {
        if (controller.signal.aborted) return
        setTable(next)
        setStatus('ready')
      })
      .catch(() => {
        if (controller.signal.aborted) return
        setTable(EMPTY_REPORT_TABLE)
        setStatus('error')
      })
    return () => controller.abort()
  }, [method, path, adapter])

  // Pinning the body keeps the list behind the overlay exactly where it was.
  useEffect(() => {
    const { body, documentElement } = document
    const scrollY = window.scrollY
    const previous = {
      position: body.style.position,
      top: body.style.top,
      left: body.style.left,
      width: body.style.width,
      paddingRight: body.style.paddingRight,
    }
    const scrollbarGap = window.innerWidth - documentElement.clientWidth

    body.style.position = 'fixed'
    body.style.top = `-${scrollY}px`
    body.style.left = '0'
    body.style.width = '100%'
    if (scrollbarGap > 0) body.style.paddingRight = `${scrollbarGap}px`

    return () => {
      body.style.position = previous.position
      body.style.top = previous.top
      body.style.left = previous.left
      body.style.width = previous.width
      body.style.paddingRight = previous.paddingRight
      window.scrollTo(0, scrollY)
    }
  }, [])

  useEffect(() => {
    closeButtonRef.current?.focus()
  }, [])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Tab') {
        // `aria-modal` promises the list behind the overlay is inert, so Tab
        // has to stay inside the dialog. It used to walk straight out to the
        // header nav (`Credits`, `Switch User`) after the last control.
        const surface = dialogRef.current
        if (!surface) return
        const items = Array.from(
          surface.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        ).filter((element) => element.getClientRects().length > 0)
        if (items.length === 0) {
          event.preventDefault()
          surface.focus()
          return
        }
        const firstItem = items[0]
        const lastItem = items[items.length - 1]
        const active = document.activeElement
        if (event.shiftKey && (active === firstItem || !surface.contains(active))) {
          event.preventDefault()
          lastItem.focus()
        } else if (!event.shiftKey && (active === lastItem || !surface.contains(active))) {
          event.preventDefault()
          firstItem.focus()
        }
        return
      }
      if (event.key !== 'Escape') return
      event.preventDefault()
      onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  useEffect(() => {
    setShown(ROW_CAP)
  }, [query])

  const needle = query.trim().toLowerCase()

  const filteredRows = useMemo(
    () => table.rows.filter((row) => rowMatches(row, table.columns, needle)),
    [table.rows, table.columns, needle],
  )

  const visibleRows = filteredRows.slice(0, shown)
  const remaining = filteredRows.length - visibleRows.length
  const firstUid = table.columns[0]?.uid ?? ''

  const handleDownload = () => {
    if (filteredRows.length === 0) return
    // The CSV mirrors the rendered grid exactly, including the em dash it shows
    // for blank optional cells; writing the raw empty string made 835 cells in
    // All Bus Swipes disagree with what the user sees.
    const displayedRows = filteredRows.map((row) => {
      const next: ReportRow = {}
      for (const column of table.columns) next[column.uid] = displayCell(row[column.uid])
      return next
    })
    /* Category + title, for the same reason as the Distance overlay: several
       groups reuse a bare title ("Overview", "RFID", "Biometric") and a
       title-only slug lets one export overwrite another in Downloads. */
    const fileName = `${reportSlug(groupTitle)}-${reportSlug(reportTitle)}-report.csv`
    downloadCsv(fileName, buildCsv(table.columns, displayedRows))
    setExportNotice(`Exported ${displayedRows.length} row${displayedRows.length === 1 ? '' : 's'} to ${fileName}`)
  }

  const authoredEmpty = AUTHORED_EMPTY_COPY[path]

  const emptyMessage =
    status === 'error'
      ? 'Unable to load report data.'
      : table.failed
        ? authoredEmpty ?? 'The report request failed, so there are no rows to show.'
        : table.rows.length === 0
          ? authoredEmpty ?? EMPTY_COPY
          : filteredRows.length === 0
            ? 'No matching rows.'
            : ''

  /**
   * What the capture actually contained. An empty grid is ambiguous on its own:
   * eight reports were captured with columns but zero rows, one captured a 4xx
   * failure envelope, and `All` on the expenses page is genuinely empty. Without
   * this line the same "No rows to show." claimed all three were the same
   * settled empty dataset. Only a settled request may describe the capture.
   */
  const provenance =
    status === 'loading'
      ? ''
      : status === 'error'
        ? 'The report request failed before a response could be read, so no rows were captured for this view.'
        : table.failed
          ? authoredEmpty
            ? 'The captured response reports a specific failure reason and returned no rows, so there is nothing to show for this view.'
            : 'The captured response reports a failure and returned no rows. This is a failed request, not an empty period.'
          : table.rows.length === 0
            ? `The captured response contained ${
                table.columns.length === 1 ? '1 column' : `${table.columns.length} columns`
              } and no rows. Nothing was hidden by a filter; this build replays a single captured response, so rows cannot be requested for another period.`
            : ''

  const countText =
    status === 'loading'
      ? 'Loading…'
      : table.failed
        ? 'No captured rows — the report request failed'
        : filteredRows.length === 0
          ? needle
            ? 'No matching rows'
            : 'No rows captured'
          : `Showing ${filteredRows.length} of ${table.rows.length} captured rows`

  // A disabled download must say why, not just drop out of reach: the refusal
  // used to be visible only as in-grid text, which is not announced.
  const exportBlockedReason =
    status === 'error' || table.failed
      ? 'Export unavailable — the report request failed.'
      : status === 'loading'
        ? 'Export unavailable — the report is still loading.'
        : filteredRows.length === 0
          ? 'Nothing to export — this view has no rows.'
          : ''
  const exportReasonId = `${titleId}-export-reason`
  /* A stale success ("Exported 470 rows …") must not keep sitting next to a
     fresh refusal after a search narrowed the view to nothing — the two lines
     contradicted each other. Suppress the success line as soon as the control
     is blocked; the refusal below is the only status then. */
  const exportNoticeText = exportBlockedReason ? '' : exportNotice

  return (
    <div
      ref={dialogRef}
      className="fixed inset-0 overflow-y-auto bg-white"
      style={{ zIndex: 50 }}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <button
        ref={closeButtonRef}
        type="button"
        aria-label="Close report"
        onClick={onClose}
        className="cursor-pointer"
        style={{
          position: 'fixed',
          top: 8,
          right: 8,
          zIndex: 5,
          padding: 8,
          borderRadius: 9999,
          color: '#4b5563',
          background: 'transparent',
          border: 'none',
        }}
      >
        <svg
          viewBox="0 0 24 24"
          height={32}
          width={32}
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          aria-hidden="true"
          focusable="false"
        >
          <path d="M18 6 6 18" />
          <path d="m6 6 12 12" />
        </svg>
      </button>

      <div className="flex flex-col gap-3 p-4">
        <div className="flex min-h-[calc(100vh-63px)] px-5 py-5">
          <div className="flex-1 p-2">
            <div className="flex w-full flex-col gap-3">
              <div className="flex items-center gap-2">
                <svg
                  width={20}
                  height={20}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={2}
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <path d="M4 6h16" />
                  <path d="M7 12h10" />
                  <path d="M10 18h4" />
                </svg>
                <h3 id={titleId} className="text-xl">
                  {`${groupTitle} ( ${reportTitle} )`}
                </h3>
              </div>

              {table.summary.length > 0 ? (
                <section
                  aria-label="Summary"
                  className="flex flex-wrap items-center gap-3 rounded-lg border border-gray-300 p-3"
                >
                  <span className="text-lg font-semibold text-gray-800">Summary</span>
                  {table.summary.map((stat) => (
                    <div
                      key={stat.label}
                      className="flex min-w-32 flex-col rounded-lg border border-gray-200 bg-gray-50 px-3 py-2"
                    >
                      <span className="text-xs font-medium uppercase tracking-wide text-gray-500">
                        {stat.label}
                      </span>
                      <span className="text-lg font-semibold text-gray-800">{stat.value}</span>
                    </div>
                  ))}
                </section>
              ) : null}

              {table.insights.length > 0 ? (
                <section
                  aria-label="Insights"
                  className="flex flex-col gap-2 rounded-lg border border-gray-300 p-3"
                >
                  <span className="text-lg font-semibold text-gray-800">Insights</span>
                  <div className="flex flex-col gap-2" style={{ maxHeight: 180, overflowY: 'auto' }}>
                    {table.insights.map((insight, index) => (
                      <div key={`${insight.title}-${index}`} className="flex flex-col">
                        <span className="text-sm font-bold text-black">{insight.title}</span>
                        <span className="text-sm text-gray-600">{insight.content}</span>
                      </div>
                    ))}
                  </div>
                </section>
              ) : null}

              <div className="rounded-lg border border-gray-300" style={{ padding: 8 }}>
                <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
                  <span className="text-sm text-gray-500">
                    {status === 'loading'
                      ? 'Total Data : …'
                      : status === 'error' || table.failed
                        ? 'Total Data : —'
                        : `Total Data : ${filteredRows.length}`}
                  </span>
                  <div className="flex items-center gap-2">
                    <div className="relative" style={{ width: 240 }}>
                      <input
                        type="text"
                        aria-label="Search rows"
                        placeholder="Search..."
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        className="w-full rounded-full border-2 border-gray-200 text-sm"
                        style={{
                          height: 32,
                          paddingLeft: 12,
                          paddingRight: 32,
                          background: '#fff',
                          color: '#111827',
                          outline: 'none',
                        }}
                      />
                      {query ? (
                        <button
                          type="button"
                          aria-label="Clear search"
                          onClick={() => setQuery('')}
                          className="cursor-pointer"
                          style={{
                            position: 'absolute',
                            right: 8,
                            top: '50%',
                            transform: 'translateY(-50%)',
                            display: 'flex',
                            color: '#6b7280',
                            background: 'transparent',
                            border: 'none',
                            padding: 0,
                          }}
                        >
                          <svg
                            width={16}
                            height={16}
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth={2}
                            strokeLinecap="round"
                            aria-hidden="true"
                          >
                            <path d="M18 6 6 18" />
                            <path d="m6 6 12 12" />
                          </svg>
                        </button>
                      ) : null}
                    </div>

                    <button
                      type="button"
                      aria-label={exportBlockedReason ? `Download CSV — ${exportBlockedReason}` : 'Download CSV'}
                      aria-describedby={exportBlockedReason ? exportReasonId : undefined}
                      title={exportBlockedReason || 'Download CSV'}
                      disabled={Boolean(exportBlockedReason)}
                      onClick={handleDownload}
                      className="cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
                      style={{
                        display: 'flex',
                        background: 'transparent',
                        border: 'none',
                        padding: 2,
                        color: '#111827',
                      }}
                    >
                      <svg
                        width={22}
                        height={22}
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth={2}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                      >
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                        <path d="m7 10 5 5 5-5" />
                        <path d="M12 15V3" />
                      </svg>
                    </button>
                  </div>
                </div>

                {/* Visible when it explains a disabled control, sr-only (but
                    still resolvable via aria-describedby) otherwise. In the
                    Speed overlay this refusal used to be announced but never
                    seen, unlike the Distance overlay's status line. */}
                <span
                  id={exportReasonId}
                  role="status"
                  className={exportBlockedReason ? 'block px-1 pt-1 text-xs text-gray-600' : 'sr-only'}
                >
                  {exportBlockedReason}
                </span>

                {/* Export outcome is announced and shown, including success —
                    this overlay used to download a file with no feedback. */}
                <span role="status" className={exportNoticeText ? 'block px-1 pt-1 text-xs text-green-700' : 'sr-only'}>
                  {exportNoticeText}
                </span>

                {status !== 'ready' || table.columns.length === 0 ? (
                  <>
                    <div className="flex min-h-40 flex-col items-center justify-center gap-1 px-3 text-center text-sm text-gray-600">
                      <span>{status === 'loading' ? 'Loading report…' : emptyMessage}</span>
                      {provenance ? (
                        <span className="text-xs text-gray-500">{provenance}</span>
                      ) : null}
                    </div>
                    {/* The no-column captures (fuel analytics answers a failure
                        envelope with an empty `data`) used to end here with no
                        row count at all, so the dialog had no `role="status"`
                        line while every other empty report did. */}
                    {status === 'ready' ? (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-sm text-gray-600">
                        <span ref={countRef} role="status" tabIndex={-1} className="outline-none">
                          {countText}
                        </span>
                      </div>
                    ) : null}
                  </>
                ) : (
                  <>
                    <div
                      className="overflow-auto rounded border border-gray-200"
                      style={{ maxHeight: '60vh' }}
                    >
                      <table className="min-w-max border-collapse text-left text-sm">
                        <thead className="sticky top-0 z-10 bg-gray-100 text-xs uppercase tracking-wide text-gray-600">
                          <tr>
                            {table.columns.map((column) => (
                              <th
                                key={column.uid}
                                scope="col"
                                className="whitespace-nowrap border-b border-gray-300 px-3 py-2 font-semibold"
                              >
                                {column.name}
                              </th>
                            ))}
                          </tr>
                        </thead>
                        <tbody>
                          {visibleRows.map((row, rowIndex) => (
                            <tr
                              key={`${String(row[firstUid] ?? '')}-${rowIndex}`}
                              className={rowIndex % 2 === 1 ? 'bg-gray-50' : 'bg-white'}
                            >
                              {table.columns.map((column) => (
                                <td
                                  key={column.uid}
                                  className="whitespace-nowrap border-b border-gray-100 px-3 py-2 text-gray-800"
                                >
                                  {displayCell(row[column.uid])}
                                </td>
                              ))}
                            </tr>
                          ))}
                        </tbody>
                      </table>
                      {emptyMessage ? (
                        <div className="flex min-h-20 flex-col items-center justify-center gap-1 px-3 py-4 text-center text-sm text-gray-600">
                          <span>{emptyMessage}</span>
                          {provenance ? (
                            <span className="text-xs text-gray-500">{provenance}</span>
                          ) : null}
                        </div>
                      ) : null}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2 pt-2 text-sm text-gray-600">
                      <span ref={countRef} role="status" tabIndex={-1} className="outline-none">
                        {table.failed
                          ? 'No captured rows — the report request failed'
                          : filteredRows.length === 0
                            ? needle
                              ? 'No matching rows'
                              : 'No rows captured'
                            : `Showing ${visibleRows.length} of ${filteredRows.length} captured rows`}
                      </span>
                      {remaining > 0 ? (
                        <button
                          type="button"
                          onClick={() => {
                            setShown((current) => current + ROW_STEP)
                            // The button unmounts when the last row is shown, so
                            // focus has to land on the count it just updated
                            // instead of falling back to <body>.
                            window.requestAnimationFrame(() => countRef.current?.focus())
                          }}
                          className="rounded border border-gray-300 bg-white px-3 py-1 font-medium text-gray-800 hover:bg-gray-100"
                        >
                          {`Show ${Math.min(ROW_STEP, remaining)} more rows`}
                        </button>
                      ) : null}
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
