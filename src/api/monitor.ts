/**
 * API instrumentation store (singleton).
 *
 * This is the only sink for request telemetry. It is fed exclusively from
 * `src/api/client.ts` (never from pages or components), which keeps the app
 * code free of monitoring concerns and guarantees one record per fetch attempt.
 *
 * Design constraints:
 *  - Singleton across module reloads / HMR via `globalThis`.
 *  - Persisted to `sessionStorage` so `/monitor` survives a reload of the tab.
 *  - Bounded (ring buffers) so a long session cannot grow without limit.
 *  - Never throws: instrumentation must not be able to break the application.
 */

/** Why a request failed. Aborts are tracked separately from real failures. */
export type FailureKind = 'http' | 'network' | 'aborted'

export interface ApiRequestRecord {
  /** Monotonic id within the current session. */
  id: number
  /** HTTP method, uppercase. */
  method: string
  /** Pathname only, e.g. `/api/dashboard`. */
  path: string
  /** Pathname + search, e.g. `/api/dashboard?userid=…`. */
  url: string
  /** Captured fixture filename, `MISS` when none matched, or `live-backend`. */
  fixture: string
  /**
   * How the mock answered: `data`, `failure`, `echo`, `missing`, `corrupt`,
   * `unreadable`, `manifest-missing`, or `live` for a real backend. Absent in
   * records persisted by an older build.
   */
  captureKind?: string
  /** HTTP status; `0` means the request never completed (network error/abort). */
  status: number
  /** Round-trip duration in milliseconds. */
  durationMs: number
  /** Completion time, ms epoch. */
  timestamp: number
  /**
   * Classified failure cause. `http` = the server answered >= 400,
   * `network` = fetch rejected (DNS/offline/CORS), `aborted` = the caller
   * cancelled the request. Absent for successful responses.
   */
  failure?: FailureKind
  /** Human-readable failure message: the thrown error or `HTTP <status>`. */
  error?: string
}

export interface EndpointStats {
  /** Aggregate key: `METHOD /api/path`. */
  key: string
  method: string
  path: string
  fixture: string
  /** Total requests observed for this endpoint (not just the recent window). */
  hits: number
  /** Failed requests excluding aborts: `httpErrors + networkErrors`. */
  errors: number
  /** Requests the caller cancelled; kept out of `errors` and the health badge. */
  aborted: number
  /** Responses with status >= 400. */
  httpErrors: number
  /** Requests whose fetch rejected (offline, DNS, connection refused, …). */
  networkErrors: number
  misses: number
  avgMs: number
  minMs: number
  maxMs: number
  /** Nearest-rank percentiles over the retained duration samples. */
  p50Ms: number
  p95Ms: number
  lastStatus: number
  lastAt: number
  /** Cause of the most recent failure, if any. */
  lastFailure?: FailureKind
  /** Message of the most recent failure, if any. */
  lastError?: string
}

export interface MonitorSnapshot {
  /** Recent requests, oldest first. */
  requests: ApiRequestRecord[]
  endpoints: EndpointStats[]
  /** Requests dropped from the bounded recent log. */
  overflow: number
  /** Lifetime requests in this tab session (sum of endpoint hits). */
  totalRequests: number
  /** Lifetime failures excluding aborts (`totalHttpErrors + totalNetworkErrors`). */
  totalErrors: number
  /** Lifetime HTTP >= 400 responses. */
  totalHttpErrors: number
  /** Lifetime non-abort fetch rejections. */
  totalNetworkErrors: number
  /** Lifetime caller cancellations — not counted as failures. */
  totalAborted: number
  /** Lifetime fixture misses. */
  totalMisses: number
  /** Version counter, bumped on every mutation (for external stores). */
  version: number
  /** ms epoch when this tab's monitor was created/reset. */
  startedAt: number
}

/** Bounded recent log. */
export const MAX_REQUESTS = 300
/** Bounded latency samples kept per endpoint for percentile maths. */
export const MAX_SAMPLES = 200

const GLOBAL_KEY = '__neoApiMonitorState__'
const SESSION_KEY = 'neo.api.monitor.v1'

/**
 * Payload version. Bumped from 1 to 2 when failures gained a cause and aborts
 * stopped counting as errors: version 1 payloads only carry a combined error
 * counter, so restoring them would show "Degraded" for cancellations the current
 * code deliberately excludes, with no way to split the total. Discarding one
 * session of dev telemetry is preferable to displaying numbers we know are
 * misattributed.
 */
const SCHEMA_VERSION = 2

interface InternalEndpointStats extends EndpointStats {
  samples: number[]
}

interface MonitorState {
  recent: ApiRequestRecord[]
  endpoints: Map<string, InternalEndpointStats>
  listeners: Set<() => void>
  nextId: number
  version: number
  overflow: number
  startedAt: number
}

interface PersistedState {
  schemaVersion: number
  recent: ApiRequestRecord[]
  endpoints: InternalEndpointStats[]
  nextId: number
  overflow: number
  startedAt: number
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === 'object'
}

function toFiniteNumber(value: unknown, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

/**
 * Capture kinds that mean "the request was not answered with usable data".
 * They belong in the coverage-gap list even when the fixture file matched,
 * because an echo or a corrupt file is just as unusable as a 404.
 */
const UNUSABLE_CAPTURE_KINDS = new Set([
  'missing',
  'failure',
  'echo',
  'corrupt',
  'unreadable',
  'manifest-missing',
])

function isFailureKind(value: unknown): value is FailureKind {
  return value === 'http' || value === 'network' || value === 'aborted'
}

/**
 * Cause of a completed-but-failed request, for callers and restored snapshots
 * that carry no explicit classification. A real HTTP status is authoritative;
 * status 0 means the fetch never produced a response, and only the error text
 * can distinguish a caller cancellation from a transport failure.
 */
function deriveFailure(status: number, error: string | undefined): FailureKind | undefined {
  if (status >= 400) return 'http'
  if (status !== 0) return undefined
  return error && /abort/i.test(error) ? 'aborted' : 'network'
}

function sanitizeRecord(value: unknown): ApiRequestRecord | null {
  if (!isRecord(value)) return null
  const method = typeof value.method === 'string' ? value.method.toUpperCase() : ''
  const path = typeof value.path === 'string' ? value.path : ''
  if (!method || !path) return null
  const status = toFiniteNumber(value.status, 0)
  const error = typeof value.error === 'string' ? value.error : undefined
  return {
    id: toFiniteNumber(value.id, 0),
    method,
    path,
    url: typeof value.url === 'string' ? value.url : path,
    fixture: typeof value.fixture === 'string' ? value.fixture : 'unknown',
    captureKind: typeof value.captureKind === 'string' ? value.captureKind : undefined,
    status,
    durationMs: Math.max(0, toFiniteNumber(value.durationMs, 0)),
    timestamp: toFiniteNumber(value.timestamp, 0),
    // Records written before the cause was tracked still get an honest label
    // from their status and message rather than showing a blank cause.
    failure: isFailureKind(value.failure) ? value.failure : deriveFailure(status, error),
    error,
  }
}

function sanitizeEndpoint(value: unknown): InternalEndpointStats | null {
  if (!isRecord(value)) return null
  const method = typeof value.method === 'string' ? value.method.toUpperCase() : ''
  const path = typeof value.path === 'string' ? value.path : ''
  if (!method || !path) return null
  const samples = Array.isArray(value.samples)
    ? value.samples
        .map((sample) => (typeof sample === 'number' && Number.isFinite(sample) ? Math.max(0, sample) : null))
        .filter((sample): sample is number => sample !== null)
        .slice(-MAX_SAMPLES)
    : []
  const httpErrors = Math.max(0, toFiniteNumber(value.httpErrors, 0))
  const networkErrors = Math.max(0, toFiniteNumber(value.networkErrors, 0))
  const lastStatus = toFiniteNumber(value.lastStatus, 0)
  const lastError = typeof value.lastError === 'string' ? value.lastError : undefined
  return {
    key: typeof value.key === 'string' ? value.key : `${method} ${path}`,
    method,
    path,
    fixture: typeof value.fixture === 'string' ? value.fixture : 'unknown',
    hits: Math.max(0, toFiniteNumber(value.hits, 0)),
    // Older snapshots stored one combined counter; keep that total as `errors`
    // so a reload does not silently lose historical failures.
    errors: Math.max(httpErrors + networkErrors, Math.max(0, toFiniteNumber(value.errors, 0))),
    aborted: Math.max(0, toFiniteNumber(value.aborted, 0)),
    httpErrors,
    networkErrors,
    misses: Math.max(0, toFiniteNumber(value.misses, 0)),
    avgMs: Math.max(0, toFiniteNumber(value.avgMs, 0)),
    minMs: Math.max(0, toFiniteNumber(value.minMs, 0)),
    maxMs: Math.max(0, toFiniteNumber(value.maxMs, 0)),
    p50Ms: Math.max(0, toFiniteNumber(value.p50Ms, 0)),
    p95Ms: Math.max(0, toFiniteNumber(value.p95Ms, 0)),
    lastStatus,
    lastAt: toFiniteNumber(value.lastAt, 0),
    lastFailure: isFailureKind(value.lastFailure) ? value.lastFailure : deriveFailure(lastStatus, lastError),
    lastError,
    samples,
  }
}

function loadPersisted(): Partial<PersistedState> {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY)
    if (!raw) return {}
    const parsed: unknown = JSON.parse(raw)
    if (!isRecord(parsed) || parsed.schemaVersion !== SCHEMA_VERSION) return {}
    const recent = Array.isArray(parsed.recent)
      ? parsed.recent
          .map(sanitizeRecord)
          .filter((entry): entry is ApiRequestRecord => entry !== null)
          .slice(-MAX_REQUESTS)
      : []
    const endpoints = Array.isArray(parsed.endpoints)
      ? parsed.endpoints
          .map(sanitizeEndpoint)
          .filter((entry): entry is InternalEndpointStats => entry !== null)
      : []
    return {
      recent,
      endpoints,
      nextId: Math.max(1, toFiniteNumber(parsed.nextId, recent.length + 1)),
      overflow: Math.max(0, toFiniteNumber(parsed.overflow, 0)),
      startedAt: toFiniteNumber(parsed.startedAt, Date.now()),
    }
  } catch {
    return {}
  }
}

function createState(): MonitorState {
  const saved = loadPersisted()
  const endpoints = new Map<string, InternalEndpointStats>()
  for (const endpoint of saved.endpoints ?? []) endpoints.set(endpoint.key, endpoint)
  const recent = saved.recent ?? []
  return {
    recent,
    endpoints,
    listeners: new Set(),
    nextId: saved.nextId ?? recent.length + 1,
    version: recent.length,
    overflow: saved.overflow ?? 0,
    startedAt: saved.startedAt ?? Date.now(),
  }
}

function getState(): MonitorState {
  const globalStore = globalThis as unknown as Record<string, MonitorState | undefined>
  if (!globalStore[GLOBAL_KEY]) globalStore[GLOBAL_KEY] = createState()
  return globalStore[GLOBAL_KEY] as MonitorState
}

/** One store per tab, shared by client.ts, the hook and the monitor page. */
const state = getState()

function persist(): void {
  try {
    const payload: PersistedState = {
      schemaVersion: SCHEMA_VERSION,
      recent: state.recent,
      endpoints: Array.from(state.endpoints.values()),
      nextId: state.nextId,
      overflow: state.overflow,
      startedAt: state.startedAt,
    }
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(payload))
  } catch {
    // Private mode / quota / SSR: monitoring is best-effort only.
  }
}

let persistScheduled = false

/**
 * Coalesce the `sessionStorage` write. Every request used to serialise the
 * whole store (up to 300 records + every endpoint's 200 latency samples),
 * which is wasted work when ten concurrent requests land in the same frame -
 * notably while "Verify files" reels off 564 HEAD/GET checks. A 200 ms delay
 * is still far shorter than any human reload, and `resetMonitorStore` clears
 * storage synchronously.
 */
function schedulePersist(): void {
  if (persistScheduled) return
  persistScheduled = true
  setTimeout(() => {
    persistScheduled = false
    persist()
  }, 200)
}

function notify(): void {
  state.version += 1
  for (const listener of state.listeners) {
    try {
      listener()
    } catch {
      // A broken subscriber must not stop the others.
    }
  }
}

let notifyScheduled = false

/**
 * React can be mid-render when a fetch resolves (for example while a route
 * transition mounts a component that starts a query). Calling an external
 * store listener synchronously then makes React warn about setState during
 * render. Defer the notification to a macrotask: a timer callback can never
 * run inside React's synchronous commit/render work, and `/monitor` does not
 * need sub-frame latency. Persistence is coalesced separately (see
 * `schedulePersist`).
 */
function scheduleNotify(): void {
  if (notifyScheduled) return
  notifyScheduled = true
  const flush = () => {
    notifyScheduled = false
    notify()
  }
  setTimeout(flush, 0)
}

/** Nearest-rank percentile over an unsorted sample list. */
export function percentile(samples: readonly number[], p: number): number {
  if (samples.length === 0) return 0
  const sorted = [...samples].sort((a, b) => a - b)
  const rank = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1))
  return Math.round(sorted[rank])
}

function touchEndpoint(
  method: string,
  path: string,
  fixture: string,
  captureKind: string | undefined,
  status: number,
  durationMs: number,
  timestamp: number,
  failure: FailureKind | undefined,
  errorText: string | undefined,
): void {
  const key = `${method.toUpperCase()} ${path}`
  let stats = state.endpoints.get(key)
  if (!stats) {
    stats = {
      key,
      method,
      path,
      fixture,
      hits: 0,
      errors: 0,
      aborted: 0,
      httpErrors: 0,
      networkErrors: 0,
      misses: 0,
      avgMs: 0,
      minMs: durationMs,
      maxMs: durationMs,
      p50Ms: durationMs,
      p95Ms: durationMs,
      lastStatus: status,
      lastAt: timestamp,
      samples: [],
    }
    state.endpoints.set(key, stats)
  }

  stats.hits += 1
  stats.fixture = fixture
  stats.lastStatus = status
  stats.lastAt = timestamp
  stats.minMs = Math.min(stats.minMs, durationMs)
  stats.maxMs = Math.max(stats.maxMs, durationMs)
  stats.avgMs = Math.round(stats.avgMs + (durationMs - stats.avgMs) / stats.hits)
  if (captureKind ? UNUSABLE_CAPTURE_KINDS.has(captureKind) : fixture === 'MISS') {
    stats.misses += 1
  }

  // Derive the cause for callers that carry no explicit classification: an
  // HTTP status is authoritative, status 0 without an abort marker is a
  // transport failure. Aborts are their own bucket so a cancelled report does
  // not turn the badge red.
  const kind = failure ?? deriveFailure(status, errorText)
  if (kind === 'aborted') {
    stats.aborted += 1
  } else if (kind === 'http') {
    stats.httpErrors += 1
    stats.errors += 1
  } else if (kind === 'network') {
    stats.networkErrors += 1
    stats.errors += 1
  }
  if (kind) {
    stats.lastFailure = kind
    stats.lastError = errorText ?? stats.lastError
  }

  stats.samples.push(durationMs)
  if (stats.samples.length > MAX_SAMPLES) stats.samples.splice(0, stats.samples.length - MAX_SAMPLES)
  stats.p50Ms = percentile(stats.samples, 50)
  stats.p95Ms = percentile(stats.samples, 95)
}

/**
 * Record one completed API request. Called only by `src/api/client.ts`.
 * Safe from anywhere: never throws.
 */
export function recordApiRequest(
  record: Omit<ApiRequestRecord, 'id' | 'timestamp' | 'captureKind'> & {
    timestamp?: number
    captureKind?: string
  },
): void {
  try {
    const method = record.method.toUpperCase()
    const path = record.path || '/'
    const durationMs = Math.max(0, Math.round(record.durationMs))
    const timestamp = record.timestamp ?? Date.now()
    const entry: ApiRequestRecord = {
      id: state.nextId++,
      method,
      path,
      url: record.url || path,
      fixture: record.fixture || 'unknown',
      captureKind: record.captureKind,
      status: record.status,
      durationMs,
      timestamp,
      failure: record.failure,
      error: record.error,
    }

    state.recent.push(entry)
    if (state.recent.length > MAX_REQUESTS) {
      state.overflow += state.recent.length - MAX_REQUESTS
      state.recent.splice(0, state.recent.length - MAX_REQUESTS)
    }

    touchEndpoint(
      method,
      path,
      entry.fixture,
      entry.captureKind,
      entry.status,
      durationMs,
      timestamp,
      entry.failure,
      entry.error,
    )
    schedulePersist()
    scheduleNotify()
  } catch {
    // Monitoring must never break the app.
  }
}

function endpointStats(): EndpointStats[] {
  return Array.from(state.endpoints.values())
    .map(({ samples: _samples, ...stats }) => ({ ...stats }))
    .sort((a, b) => b.lastAt - a.lastAt)
}

/** Immutable-ish snapshot used by `/monitor`. */
export function getMonitorSnapshot(): MonitorSnapshot {
  let totalRequests = 0
  let totalErrors = 0
  let totalHttpErrors = 0
  let totalNetworkErrors = 0
  let totalAborted = 0
  let totalMisses = 0
  for (const stats of state.endpoints.values()) {
    totalRequests += stats.hits
    totalErrors += stats.errors
    totalHttpErrors += stats.httpErrors
    totalNetworkErrors += stats.networkErrors
    totalAborted += stats.aborted
    totalMisses += stats.misses
  }
  return {
    requests: state.recent.slice(),
    endpoints: endpointStats(),
    overflow: state.overflow,
    totalRequests,
    totalErrors,
    totalHttpErrors,
    totalNetworkErrors,
    totalAborted,
    totalMisses,
    version: state.version,
    startedAt: state.startedAt,
  }
}

/** Recent-request ring buffer, oldest first. */
export function getRecentRequests(): ApiRequestRecord[] {
  return state.recent.slice()
}

/** Per-endpoint aggregates, most recently active first. */
export function getEndpointStats(): EndpointStats[] {
  return endpointStats()
}

/** Endpoints that were requested but matched no fixture. */
export function getCoverageGaps(): EndpointStats[] {
  return endpointStats().filter((endpoint) => endpoint.misses > 0)
}

export function getRequestCount(): number {
  let total = 0
  for (const stats of state.endpoints.values()) total += stats.hits
  return total
}

/** Monotonic version — changes on every recorded request or reset. */
export function getMonitorVersion(): number {
  return state.version
}

export function getMonitorStartedAt(): number {
  return state.startedAt
}

/** Subscribe to store changes. Returns an unsubscribe function. */
export function subscribeToMonitor(listener: () => void): () => void {
  state.listeners.add(listener)
  return () => {
    state.listeners.delete(listener)
  }
}

/**
 * Clear the monitor: recent log, aggregates, counters, and the persisted
 * sessionStorage copy (so a reload does not resurrect cleared data).
 */
export function resetMonitorStore(): void {
  try {
    state.recent.length = 0
    state.endpoints.clear()
    state.overflow = 0
    state.nextId = 1
    state.startedAt = Date.now()
    try {
      sessionStorage.removeItem(SESSION_KEY)
    } catch {
      // ignore
    }
    scheduleNotify()
  } catch {
    // Monitoring must never break the app.
  }
}
