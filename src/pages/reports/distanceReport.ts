/**
 * Data access + formatting helpers for the report detail overlay.
 *
 * The detail view deliberately talks to the captured API directly (plain
 * `fetch` + `.json()`) instead of growing the shared data hooks — the payload
 * shape is report-specific and only the distance report is wired up today.
 */

export interface ReportColumn {
  uid: string
  name: string
}

export type ReportRow = Record<string, string | number>

export interface ReportSummary {
  total: number
  scheduled: number
  unScheduled: number
}

export interface TrendPoint {
  time: number
  scheduled: number
  unScheduled: number
}

export interface ReportInsight {
  title: string
  content: string
}

export interface DistanceReport {
  summary: ReportSummary | null
  trends: TrendPoint[]
  insights: ReportInsight[]
  rows: ReportRow[]
  columns: ReportColumn[]
}

export function emptyDistanceReport(): DistanceReport {
  return { summary: null, trends: [], insights: [], rows: [], columns: [] }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function toNumber(value: unknown): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

function toText(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

function readColumns(input: unknown): ReportColumn[] {
  if (!Array.isArray(input)) return []
  const columns: ReportColumn[] = []
  for (const entry of input) {
    if (!isRecord(entry)) continue
    const uid = toText(entry.uid)
    const name = toText(entry.name)
    if (uid) columns.push({ uid, name: name || uid })
  }
  return columns
}

function readRows(input: unknown, columns: ReportColumn[]): ReportRow[] {
  if (!Array.isArray(input)) return []
  const rows: ReportRow[] = []
  for (const entry of input) {
    if (!isRecord(entry)) continue
    const row: ReportRow = {}
    for (const column of columns) {
      const value = entry[column.uid]
      row[column.uid] =
        typeof value === 'number' || typeof value === 'string' ? value : ''
    }
    // Keep `name` even when the server omits a `name` column definition, so
    // the row renders a stable identity alongside the searchable columns.
    if (row.name === undefined) {
      row.name = typeof entry.name === 'string' ? entry.name : ''
    }
    rows.push(row)
  }
  return rows
}

function readSummary(input: unknown): ReportSummary | null {
  if (!isRecord(input)) return null
  return {
    total: toNumber(input.total),
    scheduled: toNumber(input.scheduled),
    unScheduled: toNumber(input.unScheduled),
  }
}

function readTrends(input: unknown): TrendPoint[] {
  if (!Array.isArray(input)) return []
  const trends: TrendPoint[] = []
  for (const entry of input) {
    if (!isRecord(entry)) continue
    trends.push({
      time: toNumber(entry.time),
      scheduled: toNumber(entry.scheduled),
      unScheduled: toNumber(entry.unScheduled),
    })
  }
  return trends
}

function readInsights(input: unknown): ReportInsight[] {
  if (!Array.isArray(input)) return []
  const insights: ReportInsight[] = []
  for (const entry of input) {
    if (!isRecord(entry)) continue
    const title = toText(entry.title)
    const content = toText(entry.content)
    if (title || content) insights.push({ title, content })
  }
  return insights
}

export function parseDistanceReport(payload: unknown): DistanceReport {
  if (!isRecord(payload)) return emptyDistanceReport()
  const data = isRecord(payload.data) ? payload.data : {}
  const statistics = isRecord(data.statistics) ? data.statistics : {}
  const columns = readColumns(data.columns)
  return {
    summary: readSummary(statistics.summary),
    trends: readTrends(statistics.trends),
    insights: readInsights(statistics.distanceReportInsights),
    rows: readRows(data.reportData, columns),
    columns,
  }
}

export async function fetchDistanceReport(signal?: AbortSignal): Promise<DistanceReport> {
  const response = await fetch('/api/reports/distance/v2', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({}),
    signal,
  })
  if (!response.ok) {
    throw new Error(`Distance report request failed with ${response.status}`)
  }
  const payload: unknown = await response.json()
  return parseDistanceReport(payload)
}

const NUMBER_FORMAT = new Intl.NumberFormat('en-US', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/** `1400.01` -> `1,400.01`; missing values render as an em dash. */
export function formatKm(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '—'
  return NUMBER_FORMAT.format(value)
}

export function cellText(row: ReportRow, column: ReportColumn): string {
  const value = row[column.uid]
  if (typeof value === 'number') return Number.isFinite(value) ? String(value) : ''
  if (typeof value === 'string') return value
  return ''
}

function escapeCsvCell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

export function buildCsv(columns: ReportColumn[], rows: ReportRow[]): string {
  const lines = [columns.map((column) => escapeCsvCell(column.name)).join(',')]
  for (const row of rows) {
    lines.push(columns.map((column) => escapeCsvCell(cellText(row, column))).join(','))
  }
  return lines.join('\r\n')
}

/** Triggers a real browser download via a Blob URL. */
export function downloadCsv(filename: string, csv: string): void {
  const blob = new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.rel = 'noopener'
  anchor.style.display = 'none'
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 2000)
}
