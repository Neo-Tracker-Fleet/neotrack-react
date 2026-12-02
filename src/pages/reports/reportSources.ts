/**
 * Registry of the captured payload each `/reports` row can open.
 *
 * Every entry below points at a response that actually exists in
 * `public/mock-api/data` and is served by the mock API. Rows whose screen was
 * never captured (the fixture on disk is the request echo or the endpoint does
 * not exist) are listed as `unavailable` so the list can say so out loud
 * instead of pretending to open something.
 *
 * Shaping rules:
 *  - `{ data: { columns, reportData } }` is the shape almost every captured
 *    report uses; those pass through `parseCapturedTable` untouched, with cells
 *    formatted according to the column `type` the server sent.
 *  - Anything else (the alcohol report nests vehicles -> trips) gets a small
 *    adapter that only re-shapes captured fields.
 *  - Nothing is invented: no summary tile, row or insight is computed unless
 *    the payload itself contains the numbers.
 */

import type { ReportColumn, ReportInsight, ReportRow } from './distanceReport'
import { DEFAULT_USER_ID } from '@/api/queries'

export interface ReportRequest {
  method: 'GET' | 'POST'
  path: string
}

export type ReportSource =
  /** Full-screen distance view with summary tiles, trends and insights. */
  | { kind: 'distance' }
  /** Generic captured-table view. */
  | { kind: 'table'; request: ReportRequest; adapter?: 'alcohol' }
  /** No captured response exists for this screen. */
  | { kind: 'unavailable'; reason: string }

export interface ReportStat {
  label: string
  value: string
}

export interface ReportTable {
  columns: ReportColumn[]
  rows: ReportRow[]
  summary: ReportStat[]
  insights: ReportInsight[]
  /** Message the captured server sent, e.g. `No data available.` */
  message: string
  /** The captured response itself was a failure envelope (4xx body). */
  failed: boolean
}

export const EMPTY_REPORT_TABLE: ReportTable = {
  columns: [],
  rows: [],
  summary: [],
  insights: [],
  message: '',
  failed: false,
}

const POST = (path: string): ReportRequest => ({ method: 'POST', path })
const GET = (path: string): ReportRequest => ({ method: 'GET', path })

const NOT_CAPTURED =
  'This view was not captured in this build, so there is no data to show.'

const SOURCES: Record<string, ReportSource> = {
  'Performance Reports::Distance': { kind: 'distance' },
  'Performance Reports::Speed': { kind: 'table', request: POST('/api/reports/speed/v2') },
  'Performance Reports::Trips': { kind: 'table', request: POST('/api/reports/trips/v2') },
  'Performance Reports::Safety Risk Report': {
    kind: 'table',
    request: POST('/api/reports/safetyRisk'),
  },

  'Bus Attendance Reports::Overview': { kind: 'unavailable', reason: NOT_CAPTURED },
  'Bus Attendance Reports::All Bus Swipes': {
    kind: 'table',
    request: POST('/api/reports/vehicle/rfidSwipes/v2'),
  },
  'Bus Attendance Reports::Trip attendance': { kind: 'unavailable', reason: NOT_CAPTURED },
  'Bus Attendance Reports::User Swipes': {
    kind: 'table',
    request: POST('/api/reports/user/rfidSwipes/v2'),
  },
  'Bus Attendance Reports::CTT': { kind: 'table', request: POST('/api/reports/ctt') },

  'RFID Reports::Wrong Swipes': {
    kind: 'table',
    request: POST('/api/reports/wrongSwipes/v2'),
  },

  'Campus Attendance Reports::Overview': { kind: 'unavailable', reason: NOT_CAPTURED },
  'Campus Attendance Reports::User Swipes (UHF & Biometric)': {
    kind: 'table',
    request: POST('/api/reports/campusAttendance/v2'),
  },
  'Campus Attendance Reports::Canteen Report': { kind: 'unavailable', reason: NOT_CAPTURED },
  'Campus Attendance Reports::Gate Attendance': {
    kind: 'table',
    request: POST('/api/reports/gateAttendance'),
  },
  'Campus Attendance Reports::Visitor Report': { kind: 'unavailable', reason: NOT_CAPTURED },

  'Log Reports::Travel Log': { kind: 'table', request: POST('/api/reports/travelLog/v2') },
  'Log Reports::RFID': { kind: 'table', request: POST('/api/reports/rfidLogs') },
  'Log Reports::Biometric': {
    kind: 'table',
    request: POST('/api/reports/biometricRecord/v2'),
  },
  'Log Reports::User Histories': {
    kind: 'table',
    request: POST('/api/reports/user/histories/v2'),
  },
  'Log Reports::User Credentials': {
    kind: 'table',
    request: POST('/api/reports/user/credentials/v2'),
  },
  'Log Reports::Capacity Utilization': {
    kind: 'table',
    request: POST('/api/reports/capacityUtilization/v2'),
  },
  'Log Reports::Speed Breach': {
    kind: 'table',
    request: POST('/api/reports/speedBreach/v2'),
  },
  'Log Reports::UHF Records': { kind: 'table', request: POST('/api/reports/uhfRecord/v2') },

  'Alert Reports::Notification': {
    kind: 'table',
    request: POST('/api/reports/notifications/v2'),
  },
  'Alert Reports::Announcement History': {
    kind: 'table',
    request: POST('/api/reports/announcements/v2'),
  },
  'Alert Reports::Alert History': {
    kind: 'table',
    request: POST('/api/reports/fleet/alerts'),
  },
  'Alert Reports::Alcohol Test Report': {
    kind: 'table',
    request: POST('/api/reports/alcoholConsumption'),
    adapter: 'alcohol',
  },

  'Hardware Status Reports::Biometric': {
    kind: 'table',
    request: GET(`/api/reports/biometric/status/v2?loginUserId=${DEFAULT_USER_ID}`),
  },
  'Hardware Status Reports::UHF': {
    kind: 'table',
    request: GET(`/api/reports/uhf/status/v2?loginUserId=${DEFAULT_USER_ID}`),
  },

  'Fuel Reports::Fuel Consumption': {
    kind: 'table',
    request: POST('/api/reports/fuel/consolidate'),
  },
  'Fuel Reports::Fuel Analytics': {
    kind: 'table',
    request: POST('/api/reports/fuel/singleVehicle'),
  },

  'Route Plan Reports::Boarding Point Assignment': {
    kind: 'table',
    request: POST('/api/reports/tripanalysis/routePlan/v2'),
  },

  'Trip Insights::Distance Report': { kind: 'distance' },
  'Trip Insights::Trip Summary': {
    kind: 'table',
    request: POST('/api/reports/tripanalysis/trip/v2'),
  },
}

export function reportKey(groupTitle: string, reportTitle: string): string {
  return `${groupTitle}::${reportTitle}`
}

/**
 * Every row in `GROUPS` has an entry; a missing one is treated as "not
 * captured" rather than silently falling back to a scroll-to-group no-op.
 */
export function sourceFor(groupTitle: string, reportTitle: string): ReportSource {
  const source = SOURCES[reportKey(groupTitle, reportTitle)]
  if (source) return source
  console.warn(`[reports] no source registered for ${reportKey(groupTitle, reportTitle)}`)
  return { kind: 'unavailable', reason: NOT_CAPTURED }
}

/* ------------------------------------------------------------------ */
/* Payload shaping                                                     */
/* ------------------------------------------------------------------ */

interface CaptureColumn {
  uid: string
  name: string
  type: string
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function toText(value: unknown): string {
  return typeof value === 'string' ? value : ''
}

const DATE_FORMAT = new Intl.DateTimeFormat('en-US', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
})

const DATETIME_FORMAT = new Intl.DateTimeFormat('en-US', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
})

const TIME_FORMAT = new Intl.DateTimeFormat('en-US', {
  hour: 'numeric',
  minute: '2-digit',
})

const STAT_FORMAT = new Intl.NumberFormat('en-US', { maximumFractionDigits: 2 })

const TIME_TYPES = new Set(['Date', 'Datetime', 'Time'])

function formatTimestamp(value: number, type: string): string {
  if (value <= 0) return ''
  const date = new Date(value)
  if (type === 'Date') return DATE_FORMAT.format(date)
  if (type === 'Datetime') return DATETIME_FORMAT.format(date)
  return TIME_FORMAT.format(date)
}

/** The travel log sends `Duration` in milliseconds: `26366000` -> `7h 19m`. */
function formatDuration(value: number): string {
  if (value <= 0) return ''
  const totalMinutes = Math.round(value / 60000)
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  if (hours === 0) return `${minutes}m`
  return minutes === 0 ? `${hours}h` : `${hours}h ${minutes}m`
}

function formatNumber(value: number): string {
  if (Number.isInteger(value)) return String(value)
  return value.toFixed(2)
}

/** `SwipeLocations` cells are arrays of `{ swipe, location }`. */
function formatSwipeLocations(value: unknown[]): string {
  const times: string[] = []
  for (const entry of value) {
    if (!isRecord(entry)) continue
    if (typeof entry.swipe === 'number') {
      const time = formatTimestamp(entry.swipe, 'Time')
      if (time) times.push(time)
    }
  }
  return times.join(', ')
}

/** `SwipeTimings` cells are arrays of `{ vehicle, swipes[] }`. */
function formatSwipeTimings(value: unknown[]): string {
  const parts: string[] = []
  for (const entry of value) {
    if (!isRecord(entry)) continue
    const vehicle = toText(entry.vehicle)
    const swipes = Array.isArray(entry.swipes) ? entry.swipes.length : 0
    if (!vehicle) continue
    parts.push(swipes > 1 ? `${vehicle} (${swipes} swipes)` : vehicle)
  }
  return parts.join(', ')
}

/** `Locations` cells are arrays of `"lat, lng"` strings. */
function formatLocations(value: unknown[]): string {
  const points = value.filter((entry): entry is string => typeof entry === 'string')
  if (points.length === 0) return ''
  if (points.length === 1) return points[0]
  return `${points[0]} (+${points.length - 1} more)`
}

function formatCell(value: unknown, type: string): string {
  if (typeof value === 'number') {
    if (!Number.isFinite(value)) return ''
    if (TIME_TYPES.has(type)) return formatTimestamp(value, type)
    if (type === 'Duration') return formatDuration(value)
    return formatNumber(value)
  }
  if (typeof value === 'string') return value
  if (typeof value === 'boolean') return value ? 'Yes' : 'No'
  if (Array.isArray(value)) {
    if (type === 'SwipeTimings') return formatSwipeTimings(value)
    if (type === 'Locations') return formatLocations(value)
    return formatSwipeLocations(value)
  }
  return ''
}

function readColumns(input: unknown): CaptureColumn[] {
  if (!Array.isArray(input)) return []
  const columns: CaptureColumn[] = []
  for (const entry of input) {
    if (!isRecord(entry)) continue
    const uid = toText(entry.uid)
    if (!uid) continue
    columns.push({ uid, name: toText(entry.name) || uid, type: toText(entry.type) })
  }
  return columns
}

function readRows(input: unknown, columns: CaptureColumn[]): ReportRow[] {
  if (!Array.isArray(input)) return []
  const rows: ReportRow[] = []
  for (const entry of input) {
    if (!isRecord(entry)) continue
    const row: ReportRow = {}
    for (const column of columns) {
      row[column.uid] = formatCell(entry[column.uid], column.type)
    }
    rows.push(row)
  }
  return rows
}

/** `highRisk` -> `High risk`, `totalVehicle` -> `Total vehicle`. */
function humanizeLabel(key: string): string {
  const spaced = key.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/_/g, ' ')
  return spaced.charAt(0).toUpperCase() + spaced.slice(1).toLowerCase()
}

function readStats(input: unknown): ReportStat[] {
  if (!isRecord(input)) return []
  const stats: ReportStat[] = []
  for (const [key, value] of Object.entries(input)) {
    if (typeof value !== 'number' || !Number.isFinite(value)) continue
    stats.push({ label: humanizeLabel(key), value: STAT_FORMAT.format(value) })
  }
  return stats
}

function readInsightList(input: unknown): ReportInsight[] {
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

/** Insights live under differently named keys per report (…ReportInsights). */
function readInsights(
  data: Record<string, unknown>,
  statistics: Record<string, unknown>,
): ReportInsight[] {
  const insights = readInsightList(data.insights)
  for (const [key, value] of Object.entries(statistics)) {
    if (!key.toLowerCase().includes('insight')) continue
    insights.push(...readInsightList(value))
  }
  return insights
}

function toPublicColumns(columns: CaptureColumn[]): ReportColumn[] {
  return columns.map(({ uid, name }) => ({ uid, name }))
}

const ALCOHOL_COLUMNS: ReportColumn[] = [
  { uid: 'vehicleName', name: 'VEHICLE' },
  { uid: 'driverName', name: 'DRIVER' },
  { uid: 'tripName', name: 'TRIP' },
  { uid: 'scheduledTime', name: 'SCHEDULED' },
  { uid: 'testTime', name: 'TESTED' },
  { uid: 'level', name: 'LEVEL' },
  { uid: 'status', name: 'STATUS' },
]

/** The alcohol report nests `vehicles[].trips[]`; flatten it into one table. */
function parseAlcoholReport(data: Record<string, unknown>): {
  columns: ReportColumn[]
  rows: ReportRow[]
} {
  const vehicles = Array.isArray(data.vehicles) ? data.vehicles : []
  const rows: ReportRow[] = []
  for (const vehicle of vehicles) {
    if (!isRecord(vehicle)) continue
    const trips = Array.isArray(vehicle.trips) ? vehicle.trips : []
    for (const trip of trips) {
      if (!isRecord(trip)) continue
      rows.push({
        vehicleName: toText(vehicle.vehicleName),
        driverName: toText(trip.driverName) || toText(vehicle.driverName),
        tripName: toText(trip.tripName),
        scheduledTime: formatCell(trip.scheduledTime, 'Time'),
        testTime: formatCell(trip.testTime, 'Time'),
        level: formatCell(trip.level, 'Number'),
        status: humanizeLabel(toText(trip.status)),
      })
    }
  }
  return { columns: ALCOHOL_COLUMNS, rows }
}

/**
 * Turn a captured payload into a table view. `payload` is the parsed JSON body,
 * so it may be a success envelope, a failure envelope (the captured server
 * answering 4xx), or a bare table.
 */
export function parseCapturedTable(
  payload: unknown,
  adapter?: 'alcohol',
): ReportTable {
  if (!isRecord(payload)) return { ...EMPTY_REPORT_TABLE, failed: true }

  /* A recorded *request echo* (`{from, to, filters}`) has no envelope at all.
     Parsed as a table it produced zero columns and zero rows, so the overlay
     presented "no rows" as a settled result for a report that never ran. Mark
     it failed so the view says the request did not produce a response. */
  if (!('data' in payload) && !('status' in payload) && !('code' in payload)) {
    return { ...EMPTY_REPORT_TABLE, failed: true }
  }

  const data = isRecord(payload.data) ? payload.data : {}
  const statistics = isRecord(data.statistics) ? data.statistics : {}
  const message = toText(payload.message)
  const status = toText(payload.status).toLowerCase()
  const code = typeof payload.code === 'number' ? payload.code : 200
  const failed = status === 'fail' || status === 'error' || code >= 400

  if (adapter === 'alcohol') {
    const { columns, rows } = parseAlcoholReport(data)
    return {
      columns,
      rows,
      summary: readStats(statistics.summary),
      insights: readInsights(data, statistics),
      message: message || (rows.length === 0 ? 'No data available.' : ''),
      failed,
    }
  }

  const columns = readColumns(data.columns)
  return {
    columns: toPublicColumns(columns),
    rows: readRows(data.reportData, columns),
    summary: readStats(statistics.summary),
    insights: readInsights(data, statistics),
    message,
    failed,
  }
}

/**
 * Fetch a captured report. A failure envelope is returned as data (so the view
 * can quote the server's message); only an unreadable body rejects.
 */
export async function fetchReportTable(
  source: Extract<ReportSource, { kind: 'table' }>,
  signal?: AbortSignal,
): Promise<ReportTable> {
  const { method, path } = source.request
  const response = await fetch(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    body: method === 'POST' ? JSON.stringify({}) : undefined,
    signal,
  })

  let payload: unknown = null
  try {
    payload = await response.json()
  } catch {
    payload = null
  }

  if (!response.ok && !isRecord(payload)) {
    throw new Error(`Report request failed with ${response.status}`)
  }
  return parseCapturedTable(payload, source.adapter)
}

export function reportSlug(reportTitle: string): string {
  const slug = reportTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    // Titles that already carry "Report" produced
    // "alcohol-test-report-report.csv".
    .replace(/-report$/, '')
  return slug || 'report'
}
