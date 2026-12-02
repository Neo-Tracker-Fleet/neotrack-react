import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { DETAIL_CSS } from './detailCss'
import {
  CLEAR_ICON,
  CLOSE_PATH,
  DOWNLOAD_ICON,
  GRID_ICON,
  INSIGHT_BADGE,
  SCHEDULED_ICON,
  SEARCH_ICON,
  SUMMARY_BADGE,
  TOTAL_ICON,
  TRENDS_BADGE,
  UNSCHEDULED_ICON,
} from './detailIcons'
import {
  buildCsv,
  cellText,
  downloadCsv,
  emptyDistanceReport,
  fetchDistanceReport,
  formatKm,
  type DistanceReport,
  type ReportColumn,
  type ReportInsight,
  type TrendPoint,
} from './distanceReport'

interface ReportDetailProps {
  /** Group heading from the reports list, e.g. `Performance Reports`. */
  groupTitle: string
  /** Row title from the reports list, e.g. `Distance`. */
  reportTitle: string
  onClose: () => void
}

const THEME_CLASSES =
  'ag-theme-params-1 ag-theme-buttonStyle-1 ag-theme-columnDropStyle-2 ag-theme-checkboxStyle-3 ag-theme-iconSet-4 ag-theme-tabStyle-5 ag-theme-inputStyle-6'

const THEME_STYLE: CSSProperties & Record<'--ag-internal-row-border-width', string> = {
  '--ag-internal-row-border-width': '1px',
  height: 'auto',
}

const HEADER_HEIGHT = 48
const HEADER_CONTAINER_HEIGHT = 49
const ROW_HEIGHT = 42
const TREND_PAGE_SIZE = 7

const TREND_LABEL = new Intl.DateTimeFormat('en-US', { month: 'short', day: 'numeric' })

function trendLabel(time: number): string {
  if (!Number.isFinite(time) || time <= 0) return ''
  return TREND_LABEL.format(new Date(time))
}

interface ColumnLayout {
  column: ReportColumn
  left: number
  width: number
}

/**
 * Percentage-based column widths keep the whole table visible at any width
 * while giving the vehicle-name column roughly twice the room of the numeric
 * day columns.
 */
function layoutColumns(columns: ReportColumn[]): ColumnLayout[] {
  if (columns.length === 0) return []
  const weights = columns.map((column) => (column.uid === 'name' ? 2 : 1))
  const totalWeight = weights.reduce((total, weight) => total + weight, 0)
  let cursor = 0
  return columns.map((column, index) => {
    const width = (weights[index] / totalWeight) * 100
    const layout = { column, left: cursor, width }
    cursor += width
    return layout
  })
}

export default function ReportDetail({ groupTitle, reportTitle, onClose }: ReportDetailProps) {
  const [report, setReport] = useState<DistanceReport>(() => emptyDistanceReport())
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading')
  const [query, setQuery] = useState('')
  const [hiddenColumns, setHiddenColumns] = useState<Record<string, boolean>>({})
  const [insightsOpen, setInsightsOpen] = useState(false)
  const [columnsOpen, setColumnsOpen] = useState(false)
  const [trendPage, setTrendPage] = useState(0)
  /**
   * Export refusals are surfaced in place: the shared table pages use a toast,
   * but this full-screen dialog has no toast host, and silently writing a
   * header-only CSV (or a 3-byte BOM when the request failed) read as real data.
   */
  const [exportNote, setExportNote] = useState('')

  const closeButtonRef = useRef<HTMLButtonElement | null>(null)
  const rootRef = useRef<HTMLDivElement | null>(null)
  const insightsRef = useRef<HTMLDivElement | null>(null)
  const columnsRef = useRef<HTMLDivElement | null>(null)
  const insightsCloseRef = useRef<HTMLButtonElement | null>(null)
  const columnsCloseRef = useRef<HTMLButtonElement | null>(null)
  const viewAllRef = useRef<HTMLButtonElement | null>(null)
  const viewColumnsRef = useRef<HTMLButtonElement | null>(null)
  const countRef = useRef<HTMLSpanElement | null>(null)

  const titleId = useId()
  const insightsTitleId = useId()
  const columnsTitleId = useId()

  useEffect(() => {
    const controller = new AbortController()
    setStatus('loading')
    fetchDistanceReport(controller.signal)
      .then((next) => {
        if (controller.signal.aborted) return
        setReport(next)
        setStatus('ready')
      })
      .catch(() => {
        if (controller.signal.aborted) return
        setReport(emptyDistanceReport())
        setStatus('error')
      })
    return () => controller.abort()
  }, [])

  // Lock the page behind the overlay without losing its scroll offset: pinning
  // the body keeps the list visually in place instead of snapping to the top,
  // and the cleanup puts the page back exactly where it was.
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

  // Move focus into the dialog as soon as it opens.
  useEffect(() => {
    closeButtonRef.current?.focus()
  }, [])

  const closeInsights = useCallback(() => {
    setInsightsOpen(false)
  }, [])

  const closeColumns = useCallback(() => {
    setColumnsOpen(false)
  }, [])

  // Escape closes the topmost layer first, then the report itself.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Tab') {
        // The report viewer is aria-modal, so Tab must not walk out onto the
        // page behind the overlay (it used to reach Retry / Dismiss notice).
        // Insights / View Columns are stacked on top of it behind their own
        // scrim, so while either is open the trap belongs to that panel — a
        // viewer-scoped trap let Tab reach the controls the scrim covers.
        const surface = columnsOpen
          ? columnsRef.current
          : insightsOpen
            ? insightsRef.current
            : rootRef.current
        if (!surface) return
        const items = Array.from(
          surface.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
          ),
        ).filter((element) => element.getClientRects().length > 0)
        if (items.length === 0) return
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
      if (columnsOpen) {
        event.preventDefault()
        closeColumns()
        return
      }
      if (insightsOpen) {
        event.preventDefault()
        closeInsights()
        return
      }
      event.preventDefault()
      onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [columnsOpen, insightsOpen, closeColumns, closeInsights, onClose])

  // Closing a stacked panel must not restore focus synchronously: at that
  // instant the panel is still mounted, so the shared inert observer still
  // marks the viewer background (the panel's in-dialog trigger included)
  // inert. `focus()` on an inert button is a no-op, focus falls to <body>, and
  // the observer's own restore then hands it to the page-level opener that
  // launched the whole report — outside the still-open aria-modal viewer.
  // Wait until the panel has unmounted and the observer has released the inert
  // attributes, then return focus to the in-dialog trigger.
  const insightsWasOpen = useRef(false)
  const columnsWasOpen = useRef(false)

  useEffect(() => {
    if (insightsOpen) {
      insightsWasOpen.current = true
      insightsCloseRef.current?.focus()
      return
    }
    if (!insightsWasOpen.current) return
    insightsWasOpen.current = false
    const frame = requestAnimationFrame(() => viewAllRef.current?.focus())
    return () => cancelAnimationFrame(frame)
  }, [insightsOpen])

  useEffect(() => {
    if (columnsOpen) {
      columnsWasOpen.current = true
      columnsCloseRef.current?.focus()
      return
    }
    if (!columnsWasOpen.current) return
    columnsWasOpen.current = false
    const frame = requestAnimationFrame(() => viewColumnsRef.current?.focus())
    return () => cancelAnimationFrame(frame)
  }, [columnsOpen])

  const visibleColumns = useMemo(
    () => report.columns.filter((column) => !hiddenColumns[column.uid]),
    [report.columns, hiddenColumns],
  )

  const filteredRows = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return report.rows
    // Match every column the table actually renders, using the same text the
    // cells display, so numeric amounts and dates are searchable too.
    return report.rows.filter((row) =>
      visibleColumns.some((column) => cellText(row, column).trim().toLowerCase().includes(needle)),
    )
  }, [report.rows, query, visibleColumns])

  const columnLayout = useMemo(() => layoutColumns(visibleColumns), [visibleColumns])

  const trendPages = Math.max(1, Math.ceil(report.trends.length / TREND_PAGE_SIZE))
  const currentTrendPage = Math.min(trendPage, trendPages - 1)
  const trendPoints = report.trends.slice(
    currentTrendPage * TREND_PAGE_SIZE,
    currentTrendPage * TREND_PAGE_SIZE + TREND_PAGE_SIZE,
  )

  const bodyHeight = Math.max(filteredRows.length, 1) * ROW_HEIGHT

  // Every filtered row is rendered on a single page, so the pager below must
  // report exactly that instead of hardcoding "Page 1 of 1" even when the
  // search matched nothing.
  const totalPages = filteredRows.length === 0 ? 0 : 1
  const currentPage = totalPages === 0 ? 0 : 1

  const toggleColumn = (uid: string) => {
    setHiddenColumns((current) => {
      const next = { ...current }
      if (next[uid]) delete next[uid]
      else next[uid] = true
      const remaining = report.columns.filter((column) => !next[column.uid])
      if (remaining.length === 0) return current
      return next
    })
  }

  const handleDownload = () => {
    // Refusing beats writing an empty file: zero matching rows is a legitimate
    // empty state, but a 3-byte BOM on a failed request looked like an export.
    if (status === 'error') {
      setExportNote('Export unavailable — the report request failed.')
      return
    }
    if (filteredRows.length === 0) {
      setExportNote('Nothing to export — this view has no rows.')
      return
    }
    const csv = buildCsv(visibleColumns, filteredRows)
    /* The filename carries the category as well as the title: the Performance
       "Distance" row and the Trip Insights "Distance Report" row both reduced
       to `distance-report.csv`, so the second export silently overwrote the
       first in Downloads. Category + title is unique across the whole list. */
    const slugOf = (value: string) =>
      value
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '')
    const fileName = `${slugOf(groupTitle) || 'report'}-${slugOf(reportTitle).replace(/-report$/, '') || 'report'}-report.csv`
    downloadCsv(fileName, csv)
    setExportNote(`Exported ${filteredRows.length} row${filteredRows.length === 1 ? '' : 's'} to ${fileName}`)
  }

  const exportBlocked = status === 'error' || filteredRows.length === 0
  const loading = status === 'loading'
  /**
   * One refusal wording, shared with the captured-table overlays: a disabled
   * download must explain itself, and `title=` alone is not announced. While the
   * request is in flight there is nothing to refuse yet, so no reason is
   * published and the button is described by its label only.
   */
  const exportRefusal = loading
    ? ''
    : status === 'error'
      ? 'Export unavailable — the report request failed.'
      : filteredRows.length === 0
        ? 'Nothing to export — this view has no rows.'
        : ''
  const exportReasonId = `${titleId}-export-reason`

  const summary = report.summary
  /**
   * An in-flight request starts from `emptyDistanceReport()`, so every row and
   * column count here is 0 until the payload lands. That is the same shape as
   * a settled empty report, but it is *unknown*: printing "No rows to show." or
   * an empty row count while the request is still running claims a failure or an
   * empty report the response has not reported yet. Only a settled request may
   * speak; in flight the overlay keeps its existing loading copy.
   */
  const emptyMessage =
    status === 'error'
      ? 'Unable to load report data.'
      : loading
        ? 'Loading report…'
        : filteredRows.length === 0
          ? report.rows.length === 0
            ? 'No rows to show.'
            : 'No matching rows.'
          : ''

  /**
   * An empty grid is ambiguous on its own. Say what the capture held, and say
   * it only once the request has settled — in flight the counts below are the
   * empty initial shape, not evidence about the response.
   */
  const provenance =
    status === 'error'
      ? 'The request failed before a response could be read, so no rows, totals or trends were captured for this view.'
      : loading
        ? ''
        : report.rows.length === 0
          ? `The captured response contained ${report.columns.length} ${
              report.columns.length === 1 ? 'column' : 'columns'
            } and no rows. This build replays a single captured response, so rows cannot be requested for another period.`
          : filteredRows.length === 0
            ? 'Every captured row is hidden by the current search. Clear the search to see them again.'
            : ''

  return (
    <div
      ref={rootRef}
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
          stroke="currentColor"
          fill="currentColor"
          viewBox="0 0 1024 1024"
          height={32}
          width={32}
          aria-hidden="true"
          focusable="false"
          dangerouslySetInnerHTML={{ __html: CLOSE_PATH }}
        />
      </button>

      <div className="flex flex-col gap-3 p-4">
        <div className="flex min-h-[calc(100vh-63px)] px-5 py-5">
          <div className="flex-1 p-2">
            <div className="flex w-full flex-col gap-2">
              <div className="flex w-full flex-col gap-2">
                <div className="flex items-center justify-between">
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
                  <div />
                </div>

                <div className="flex h-[200px] items-stretch justify-between gap-2">
                  <div className="flex h-full w-[40%] flex-col items-center gap-2 rounded-lg border border-gray-300 p-2">
                    <div className="flex items-center gap-2">
                      <svg
                        width={13}
                        height={13}
                        viewBox="0 0 13 13"
                        fill="none"
                        aria-hidden="true"
                        dangerouslySetInnerHTML={{ __html: SUMMARY_BADGE }}
                      />
                      <span className="text-lg font-semibold text-gray-800">Summary</span>
                    </div>
                    <div className="flex w-full items-center justify-between gap-1">
                      <StatTile
                        label="Total"
                        value={summary?.total}
                        tone="#EDF0FD"
                        circle="#0A6BC2"
                        icon={
                          <svg
                            width={20}
                            height={20}
                            viewBox="0 0 20 20"
                            fill="none"
                            aria-hidden="true"
                            dangerouslySetInnerHTML={{ __html: TOTAL_ICON }}
                          />
                        }
                      />
                      <StatTile
                        label="Scheduled"
                        value={summary?.scheduled}
                        tone="#E9F7F0"
                        circle="#349C42"
                        icon={
                          <svg
                            width={24}
                            height={24}
                            viewBox="0 0 24 24"
                            fill="none"
                            aria-hidden="true"
                            dangerouslySetInnerHTML={{ __html: SCHEDULED_ICON }}
                          />
                        }
                      />
                      <StatTile
                        label="Unscheduled"
                        value={summary?.unScheduled}
                        tone="#FFF3E5"
                        circle="#FF8400"
                        icon={
                          <svg
                            width={23}
                            height={25}
                            viewBox="0 0 23 25"
                            fill="none"
                            aria-hidden="true"
                            dangerouslySetInnerHTML={{ __html: UNSCHEDULED_ICON }}
                          />
                        }
                      />
                    </div>
                  </div>

                  <div className="flex h-full w-[30%] flex-col items-center justify-center rounded-lg border border-gray-300 p-2">
                    <div className="flex items-center gap-2">
                      <svg
                        width={13}
                        height={13}
                        viewBox="0 0 13 13"
                        fill="none"
                        aria-hidden="true"
                        dangerouslySetInnerHTML={{ __html: TRENDS_BADGE }}
                      />
                      <span className="text-lg font-semibold text-gray-800">Trends</span>
                    </div>
                    <div className="flex w-full">
                      <div className="flex w-full flex-col">
                        <div style={{ minHeight: 135 }}>
                          <TrendChart points={trendPoints} loading={loading} failed={status === 'error'} />
                        </div>
                        <div className="flex items-center justify-between">
                          <button
                            type="button"
                            disabled={currentTrendPage === 0}
                            onClick={() => setTrendPage((page) => Math.max(0, page - 1))}
                            aria-label="Previous trend page"
                            className="flex items-center gap-1 rounded bg-gray-200 px-2 py-1 text-sm disabled:opacity-50"
                          >
                            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true">
                              <line x1="20" y1="12" x2="4" y2="12" strokeWidth={2} strokeLinecap="round" />
                              <line x1="10" y1="6" x2="4" y2="12" strokeWidth={2} strokeLinecap="round" />
                              <line x1="10" y1="18" x2="4" y2="12" strokeWidth={2} strokeLinecap="round" />
                            </svg>
                            Prev
                          </button>
                          <span className="text-xs text-gray-600">
                            {loading
                              ? 'Page … of …'
                              : status === 'error'
                                ? 'Page — of —'
                                : `Page ${currentTrendPage + 1} of ${trendPages}`}
                          </span>
                          <button
                            type="button"
                            disabled={currentTrendPage >= trendPages - 1}
                            onClick={() => setTrendPage((page) => Math.min(trendPages - 1, page + 1))}
                            aria-label="Next trend page"
                            className="flex items-center gap-1 rounded bg-gray-200 px-2 py-1 text-sm disabled:opacity-50"
                          >
                            Next
                            <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" aria-hidden="true">
                              <line x1="4" y1="12" x2="20" y2="12" strokeWidth={2} strokeLinecap="round" />
                              <line x1="14" y1="6" x2="20" y2="12" strokeWidth={2} strokeLinecap="round" />
                              <line x1="14" y1="18" x2="20" y2="12" strokeWidth={2} strokeLinecap="round" />
                            </svg>
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>

                  <div className="flex h-full w-[30%] flex-col items-center gap-4 rounded-lg border border-gray-300 p-2">
                    <div className="flex w-full items-center justify-between">
                      <div />
                      <div className="flex items-center gap-1">
                        <svg
                          width={20}
                          height={20}
                          viewBox="0 0 20 20"
                          fill="none"
                          aria-hidden="true"
                          dangerouslySetInnerHTML={{ __html: INSIGHT_BADGE }}
                        />
                        <span className="text-lg font-semibold text-gray-800">Insights</span>
                      </div>
                      <button
                        ref={viewAllRef}
                        type="button"
                        onClick={() => setInsightsOpen(true)}
                        className="cursor-pointer items-end rounded-lg bg-white p-1 text-sm font-medium text-blue-600 hover:bg-gray-100 hover:underline"
                      >
                        view all
                      </button>
                    </div>
                    <div className="ml-2 flex w-full flex-col gap-1 overflow-auto" style={{ minHeight: 0 }}>
                      {report.insights.map((insight) => (
                        <div key={insight.title} className="flex flex-col gap-2 rounded-lg">
                          <span className="text-md font-bold text-black">{insight.title}</span>
                          <span className="text-sm font-medium text-gray-600">{insight.content}</span>
                        </div>
                      ))}
                      {report.insights.length === 0 ? (
                        <span className="text-sm font-medium text-gray-600">
                          {loading
                            ? 'Loading insights…'
                            : status === 'error'
                              ? 'Insights unavailable — the request failed.'
                              : 'No insights available.'}
                        </span>
                      ) : null}
                    </div>
                  </div>
                </div>
              </div>

              <div className="rounded-lg border border-gray-300" style={{ padding: 8 }}>
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    gap: 8,
                    padding: '0 0 8px',
                  }}
                >
                  {/* The count is derived from the loaded rows, so it has no
                      number until the request settles — `0` here would be a
                      settled claim the payload has not made yet. */}
                  <span className="text-sm text-gray-400">
                    {status === 'loading' ? 'Total Data : …' : status === 'error' ? 'Total Data : —' : `Total Data : ${filteredRows.length}`}
                  </span>
                  <div className="flex items-center" style={{ gap: 8 }}>
                    <div style={{ position: 'relative', width: 240 }}>
                      <span
                        style={{
                          position: 'absolute',
                          left: 10,
                          top: '50%',
                          transform: 'translateY(-50%)',
                          color: '#6b7280',
                          display: 'flex',
                          pointerEvents: 'none',
                        }}
                        aria-hidden="true"
                      >
                        <svg
                          width={16}
                          height={16}
                          viewBox="0 0 24 24"
                          fill="none"
                          dangerouslySetInnerHTML={{ __html: SEARCH_ICON }}
                        />
                      </span>
                      <input
                        type="text"
                        aria-label="Search rows"
                        placeholder="Search..."
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        className="w-full rounded-full border-2 border-gray-200 text-sm"
                        style={{
                          height: 32,
                          paddingLeft: 34,
                          paddingRight: 32,
                          background: '#fff',
                          color: '#111827',
                          outline: 'none',
                        }}
                      />
                      {query ? (
                        <button
                          type="button"
                          aria-label="clear input"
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
                          <svg width={16} height={16} viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: CLEAR_ICON }} />
                        </button>
                      ) : null}
                    </div>

                    <button
                      type="button"
                      aria-label={
                        loading
                          ? 'Download CSV — loading report data'
                          : exportRefusal
                            ? `Download CSV — ${exportRefusal}`
                            : 'Download CSV'
                      }
                      aria-describedby={exportRefusal ? exportReasonId : undefined}
                      disabled={exportBlocked}
                      title={
                        loading
                          ? 'Download CSV — loading report data'
                          : exportRefusal || 'Download CSV'
                      }
                      onClick={handleDownload}
                      className="cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
                      style={{ display: 'flex', background: 'transparent', border: 'none', padding: 2, color: '#111827' }}
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width={22}
                        height={22}
                        viewBox="0 0 22 22"
                        fill="currentColor"
                        aria-hidden="true"
                        dangerouslySetInnerHTML={{ __html: DOWNLOAD_ICON }}
                      />
                    </button>

                    {/* The refusal must be readable without a click: the button is
                        truly `disabled` while blocked, so a click-time note would
                        never appear. Publish the reason as soon as export is
                        impossible, and point the button at it with
                        `aria-describedby` — a `title` is not announced. The
                        wording is the captured-table overlays' wording, and the
                        node stays mounted while the button is disabled, so the
                        reference always resolves. */}
                    {!loading && (exportRefusal || exportNote) ? (
                      <span id={exportReasonId} role="status" className="text-xs text-gray-600">
                        {exportRefusal || exportNote}
                      </span>
                    ) : null}

                    <button
                      ref={viewColumnsRef}
                      type="button"
                      aria-label="View Columns"
                      aria-expanded={columnsOpen}
                      onClick={() => setColumnsOpen(true)}
                      className="cursor-pointer"
                      style={{ display: 'flex', background: 'transparent', border: 'none', padding: 2, color: '#464F60' }}
                    >
                      <svg
                        xmlns="http://www.w3.org/2000/svg"
                        width={22}
                        height={22}
                        viewBox="0 0 15 14"
                        fill="currentColor"
                        aria-hidden="true"
                        dangerouslySetInnerHTML={{ __html: GRID_ICON }}
                      />
                    </button>
                  </div>
                </div>

                <div className="ag-theme-alpine" style={{ width: '100%' }}>
                  <div className={THEME_CLASSES} style={THEME_STYLE}>
                    <style dangerouslySetInnerHTML={{ __html: DETAIL_CSS }} />

                    <div
                      className="ag-root ag-unselectable ag-layout-normal"
                      role="grid"
                      aria-colcount={visibleColumns.length}
                      aria-rowcount={loading ? -1 : filteredRows.length + 1}
                      style={{ width: '100%', height: 'auto', overflow: 'visible' }}
                    >
                      <div
                        className="ag-header ag-pivot-off ag-header-allow-overflow"
                        role="presentation"
                        style={{ height: HEADER_CONTAINER_HEIGHT, minHeight: HEADER_CONTAINER_HEIGHT }}
                      >
                        {/* Presentation only while it is not focusable: a
                            `tabIndex` would keep the node in the accessibility
                            tree and flatten the header's row/columnheader
                            children, which axe reports as
                            `aria-required-children` on the parent grid. */}
                        <div className="ag-header-viewport" role="presentation">
                          <div className="ag-header-container" role="rowgroup" style={{ width: '100%' }}>
                            <div
                              className="ag-header-row ag-header-row-column"
                              role="row"
                              aria-rowindex={1}
                              style={{ height: HEADER_HEIGHT, width: '100%' }}
                            >
                              {columnLayout.map(({ column, left, width }, index) => (
                                <div
                                  key={column.uid}
                                  role="columnheader"
                                  aria-colindex={index + 1}
                                  className={`ag-header-cell ag-header-cell-wrap-text ag-focus-managed${
                                    index === 0 ? ' ag-column-first' : ''
                                  }${index === columnLayout.length - 1 ? ' ag-column-last' : ''}`}
                                  style={{
                                    left: `${left}%`,
                                    width: `${width}%`,
                                    top: 0,
                                    height: HEADER_HEIGHT,
                                  }}
                                >
                                  <div className="ag-header-cell-comp-wrapper" role="presentation">
                                    <div className="ag-cell-label-container" role="presentation">
                                      <span className="ag-header-icon ag-header-cell-filter-button" aria-hidden="true">
                                        <span className="ag-icon ag-icon-filter" role="presentation" />
                                      </span>
                                      <div className="ag-header-cell-label" role="presentation">
                                        <span className="ag-header-cell-text">{column.name}</span>
                                      </div>
                                    </div>
                                  </div>
                                  <div className="ag-header-cell-resize" role="presentation" aria-hidden="true" />
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      </div>

                      <div className="ag-body ag-layout-normal" role="presentation" style={{ height: bodyHeight }}>
                        <div
                          className="ag-body-viewport ag-layout-normal"
                          role="presentation"
                          style={{ height: bodyHeight }}
                        >
                          <div
                            className="ag-center-cols-container"
                            role="rowgroup"
                            style={{ width: '100%', height: bodyHeight }}
                          >
                            {filteredRows.map((row, rowIndex) => (
                              <div
                                key={`${String(row.name)}-${rowIndex}`}
                                role="row"
                                aria-rowindex={rowIndex + 2}
                                className={`ag-row ${rowIndex % 2 === 1 ? 'ag-row-odd' : 'ag-row-even'} ag-row-no-focus ag-row-level-0 ag-row-position-absolute${
                                  rowIndex === filteredRows.length - 1 ? ' ag-row-last' : ''
                                }`}
                                style={{
                                  top: rowIndex * ROW_HEIGHT,
                                  height: ROW_HEIGHT,
                                  width: '100%',
                                }}
                              >
                                {columnLayout.map(({ column, left, width }, columnIndex) => (
                                  <div
                                    key={column.uid}
                                    role="gridcell"
                                    aria-colindex={columnIndex + 1}
                                    className={`ag-cell ag-cell-not-inline-editing ag-cell-normal-height allow-text-select ag-cell-value${
                                      columnIndex === 0 ? ' ag-column-first' : ''
                                    }${columnIndex === columnLayout.length - 1 ? ' ag-column-last' : ''}`}
                                    style={{ left: `${left}%`, width: `${width}%` }}
                                  >
                                    {cellText(row, column)}
                                  </div>
                                ))}
                              </div>
                            ))}

                            {emptyMessage ? (
                              <div
                                className="text-sm text-gray-600"
                                style={{
                                  position: 'absolute',
                                  inset: 0,
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: 4,
                                  padding: 16,
                                  textAlign: 'center',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                }}
                              >
                                <span>{emptyMessage}</span>
                                {provenance ? (
                                  <span className="text-xs text-gray-500">{provenance}</span>
                                ) : null}
                              </div>
                            ) : null}
                          </div>
                        </div>
                      </div>
                    </div>

                    <div
                      className="ag-paging-panel ag-unselectable ag-focus-managed"
                      style={{ gap: 16, paddingRight: 8 }}
                    >
                      {/* The row summary used to read `1 to 5 of 5` and collapsed
                          to a bare `0 to 0 of 0` behind a filter, with no status
                          role, so this overlay never announced how many rows it
                          was showing. It now speaks the authored `Showing N of M`;
                          a failed request leaves it blank instead of claiming an
                          empty result it never received. The grid renders every
                          filtered row on a single page, so the pager controls stay
                          inert; the node is focusable (`tabIndex={-1}`) for parity
                          with the captured-table overlays, which land focus on
                          their count after paging. */}
                      <span
                        ref={countRef}
                        role="status"
                        tabIndex={-1}
                        className="ag-paging-row-summary-panel outline-none"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
                      >
                        {loading
                          ? '…'
                          : status !== 'ready'
                            ? ''
                            : filteredRows.length === 0
                              ? 'No rows to show'
                              : `Showing ${filteredRows.length} of ${report.rows.length}`}
                      </span>
                      <span
                        className="ag-paging-page-summary-panel"
                        role="presentation"
                        style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}
                      >
                        <div className="ag-button ag-paging-button ag-disabled" role="button" aria-label="First Page" aria-disabled="true">
                          <span className="ag-icon ag-icon-first" role="presentation" />
                        </div>
                        <div className="ag-button ag-paging-button ag-disabled" role="button" aria-label="Previous Page" aria-disabled="true">
                          <span className="ag-icon ag-icon-previous" role="presentation" />
                        </div>
                        <span className="ag-paging-description" style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                          {/* `Page 0 of 0` is the pager's rendering of an empty
                              grid; in flight the page count is unknown, not 0,
                              and after a failed request it is unknown too — a
                              dash rather than a settled "0 of 0". */}
                          <span>Page</span>
                          <span className="ag-paging-number">
                            {loading ? '…' : status === 'error' ? '—' : currentPage}
                          </span>
                          <span>of</span>
                          <span className="ag-paging-number">
                            {loading ? '…' : status === 'error' ? '—' : totalPages}
                          </span>
                        </span>
                        <div className="ag-button ag-paging-button ag-disabled" role="button" aria-label="Next Page" aria-disabled="true">
                          <span className="ag-icon ag-icon-next" role="presentation" />
                        </div>
                        <div className="ag-button ag-paging-button ag-disabled" role="button" aria-label="Last Page" aria-disabled="true">
                          <span className="ag-icon ag-icon-last" role="presentation" />
                        </div>
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {insightsOpen || columnsOpen ? (
        <div
          aria-hidden="true"
          onClick={() => {
            if (columnsOpen) closeColumns()
            if (insightsOpen) closeInsights()
          }}
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 60,
            background: 'rgba(15, 23, 42, 0.3)',
          }}
        />
      ) : null}

      {insightsOpen ? (
        <div
          ref={insightsRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={insightsTitleId}
          className="flex flex-col bg-white shadow-xl"
          style={{
            position: 'fixed',
            top: 0,
            right: 0,
            height: '100%',
            width: 384,
            zIndex: 70,
          }}
        >
          <div className="flex items-center justify-between border-b p-4">
            <h4 id={insightsTitleId} className="text-lg font-semibold text-gray-800">
              Insights
            </h4>
            <button
              ref={insightsCloseRef}
              type="button"
              aria-label="Close insights"
              onClick={closeInsights}
              className="cursor-pointer"
              style={{
                display: 'flex',
                padding: 6,
                borderRadius: 9999,
                color: '#4b5563',
                background: 'transparent',
                border: 'none',
              }}
            >
              <svg
                stroke="currentColor"
                fill="currentColor"
                viewBox="0 0 1024 1024"
                height={20}
                width={20}
                aria-hidden="true"
                dangerouslySetInnerHTML={{ __html: CLOSE_PATH }}
              />
            </button>
          </div>
          <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
            {report.insights.map((insight: ReportInsight) => (
              <div key={insight.title} className="flex flex-col gap-2">
                <span className="text-md font-bold text-black">{insight.title}</span>
                <span className="text-sm font-medium text-gray-600">{insight.content}</span>
              </div>
            ))}
            {report.insights.length === 0 ? (
              <span className="text-sm font-medium text-gray-600">
                {status === 'error'
                  ? 'Insights unavailable — the request failed.'
                  : 'No insights available.'}
              </span>
            ) : null}
          </div>
        </div>
      ) : null}

      {columnsOpen ? (
        <div
          ref={columnsRef}
          role="dialog"
          aria-modal="true"
          aria-labelledby={columnsTitleId}
          className="flex flex-col bg-white shadow-xl"
          style={{
            position: 'fixed',
            top: 0,
            right: 0,
            height: '100%',
            width: 384,
            zIndex: 70,
          }}
        >
          <div className="flex items-center justify-between border-b p-4">
            <h4 id={columnsTitleId} className="text-lg font-semibold text-gray-800">
              View Columns
            </h4>
            <button
              ref={columnsCloseRef}
              type="button"
              aria-label="Close column selector"
              onClick={closeColumns}
              className="cursor-pointer"
              style={{
                display: 'flex',
                padding: 6,
                borderRadius: 9999,
                color: '#4b5563',
                background: 'transparent',
                border: 'none',
              }}
            >
              <svg
                stroke="currentColor"
                fill="currentColor"
                viewBox="0 0 1024 1024"
                height={20}
                width={20}
                aria-hidden="true"
                dangerouslySetInnerHTML={{ __html: CLOSE_PATH }}
              />
            </button>
          </div>
          <div className="flex flex-1 flex-col gap-1 overflow-y-auto p-4">
            {report.columns.map((column) => {
              const visible = !hiddenColumns[column.uid]
              return (
                <label
                  key={column.uid}
                  className="flex cursor-pointer items-center gap-2 rounded p-2 hover:bg-gray-100"
                >
                  <input
                    type="checkbox"
                    checked={visible}
                    onChange={() => toggleColumn(column.uid)}
                    style={{ cursor: 'pointer' }}
                  />
                  <span className="text-sm text-gray-800">{column.name}</span>
                </label>
              )
            })}
            {report.columns.length === 0 ? (
              <span className="text-sm text-gray-600">
                {loading ? 'Loading report…' : 'Columns are not available.'}
              </span>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  )
}

interface StatTileProps {
  label: string
  value: number | null | undefined
  tone: string
  circle: string
  icon: ReactNode
}

function StatTile({ label, value, tone, circle, icon }: StatTileProps) {
  return (
    <div
      className="flex w-1/3 flex-col items-center justify-center gap-2 rounded-lg border border-gray-300 p-4"
      style={{ background: tone }}
    >
      <div className="flex h-10 w-10 items-center justify-center rounded-full" style={{ background: circle }}>
        {icon}
      </div>
      <span className="text-sm font-medium text-gray-600">{label}</span>
      <span className="text-md font-bold text-gray-800">
        {formatKm(value)} <span className="text-xs text-gray-600">kms</span>
      </span>
    </div>
  )
}

function TrendChart({ points, loading = false, failed = false }: { points: TrendPoint[]; loading?: boolean; failed?: boolean }) {
  // No points yet is the in-flight shape as well as the settled empty one; only
  // the settled request may say the trends are empty.
  if (points.length === 0) {
    return (
      <div className="flex h-[120px] items-center justify-center text-xs text-gray-600">
        {loading ? 'Loading report…' : failed ? 'Trends unavailable — the request failed.' : 'No trend data'}
      </div>
    )
  }

  const width = 383
  const height = 150
  const plotLeft = 34
  const plotRight = 379
  const plotTop = 10
  const plotBottom = 120

  const peak = points.reduce((max, point) => Math.max(max, point.scheduled + point.unScheduled), 0)
  const axisMax = Math.max(100, Math.ceil((peak * 1.2) / 100) * 100)
  const step = (plotRight - plotLeft) / points.length
  const barWidth = Math.min(26, step * 0.55)
  const ticks = [0, axisMax / 2, axisMax]
  const y = (value: number) => plotBottom - (value / axisMax) * (plotBottom - plotTop)

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width="100%"
      height={height}
      role="img"
      aria-label="Distance trends chart"
      style={{ display: 'block' }}
    >
      <title>Distance trends</title>
      {ticks.map((tick) => (
        <g key={tick}>
          <line x1={plotLeft} x2={plotRight} y1={y(tick)} y2={y(tick)} stroke="#e5e7eb" strokeWidth={1} />
          <text x={plotLeft - 4} y={y(tick) + 3} textAnchor="end" fontSize={9} fill="#6b7280">
            {`${Math.round(tick)} km`}
          </text>
        </g>
      ))}
      {points.map((point, index) => {
        const center = plotLeft + step * (index + 0.5)
        const x = center - barWidth / 2
        const scheduledTop = y(point.scheduled)
        const unscheduledTop = y(point.scheduled + point.unScheduled)
        return (
          <g key={point.time}>
            {point.scheduled > 0 ? (
              <rect
                x={x}
                y={scheduledTop}
                width={barWidth}
                height={Math.max(0, plotBottom - scheduledTop)}
                fill="#349C42"
                className="neo-chart-bar-up"
                style={{ animationDelay: `${index * 45}ms` }}
              />
            ) : null}
            {point.unScheduled > 0 ? (
              <rect
                x={x}
                y={unscheduledTop}
                width={barWidth}
                height={Math.max(0, scheduledTop - unscheduledTop)}
                fill="#FF8400"
                className="neo-chart-bar-up"
                style={{ animationDelay: `${index * 45}ms` }}
              />
            ) : null}
            <text x={center} y={plotBottom + 16} textAnchor="middle" fontSize={9} fill="#6b7280">
              {trendLabel(point.time)}
            </text>
          </g>
        )
      })}
    </svg>
  )
}
