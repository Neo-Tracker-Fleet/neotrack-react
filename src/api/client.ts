/**
 * Thin fetch wrapper. All app code talks to the real URLs the original site
 * used (`/api/dashboard?userid=...`).
 *
 * Two modes, chosen at build time:
 *  - No `VITE_API_BASE`  → the mock API (MSW) answers those paths from the
 *    captured JSON in `public/mock-api/`. No auth header is ever sent.
 *  - `VITE_API_BASE` set → requests go to the real backend unchanged; when
 *    `VITE_API_TOKEN` is also set, every request carries `Authorization: Bearer`.
 *
 * See `docs/BACKEND.md` for the switch-over checklist.
 */

import { recordApiRequest, type FailureKind } from './monitor'

/** Real backend origin, normalized (trimmed, no trailing slash). Empty ⇒ mock mode. */
export const API_BASE = (import.meta.env.VITE_API_BASE ?? '').trim().replace(/\/+$/, '')

/**
 * Bearer token, only used alongside a real `VITE_API_BASE`. Kept empty in mock
 * mode so the captured API never receives (or needs) credentials.
 */
export const API_TOKEN = API_BASE ? (import.meta.env.VITE_API_TOKEN ?? '').trim() : ''

/** `true` when requests are answered by MSW instead of a real backend. */
export const USE_MOCK_API = API_BASE === ''

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly path: string,
    /** Parsed response body when the server returned JSON (or the raw text). */
    readonly body?: unknown,
  ) {
    super(message)
    this.name = 'ApiError'
  }
}

export interface ApiEnvelope<T> {
  status?: string
  message?: string
  data: T
}

const JSON_CONTENT_TYPES = 'application/json'
const FETCH_MARKER = '__neoApiFetchInstrumented__'

/**
 * A request that never answers would leave React Query pending forever, which
 * renders as a permanent spinner. Abort well after any plausible round trip so
 * the caller gets an `ApiError` (and `apiDataSafe` an empty state) instead.
 */
const REQUEST_TIMEOUT_MS = 20_000

/**
 * Does this request belong to the app's API?
 *
 * In mock mode every API call is `/api/...` on the dev origin. A real backend
 * may instead be mounted under a prefix (`VITE_API_BASE=https://host/backend`),
 * so also accept anything under that base path. Non-API traffic (fixtures,
 * HMR, images, MSW's own worker) is left alone.
 */
function isApiRequestUrl(url: URL): boolean {
  if (url.pathname.startsWith('/api/')) return true
  if (!API_BASE) return false
  try {
    const base = new URL(API_BASE, window.location.origin)
    if (url.origin !== base.origin) return false
    const prefix = base.pathname.endsWith('/') ? base.pathname : `${base.pathname}/`
    return url.pathname.startsWith(prefix)
  } catch {
    return false
  }
}

/**
 * Install the one and only telemetry hook: a pass-through wrapper around
 * `window.fetch` that records requests whose path starts with `/api/`.
 *
 * Why wrap fetch instead of only recording inside `request()`? The wrapper is
 * still the only place that writes telemetry, but it also sees requests made by
 * the mock layer, devtools probes or any future caller that bypasses
 * `apiGet`/`apiData` (e.g. `fetch('/api/__probe__')`). Non-API fetches are
 * forwarded untouched. Guarded by a global marker so HMR / repeated imports
 * cannot stack wrappers.
 */
function installFetchInstrumentation(): void {
  if (typeof window === 'undefined' || typeof window.fetch !== 'function') return
  const marker = globalThis as unknown as Record<string, unknown>
  if (marker[FETCH_MARKER]) return

  const originalFetch = window.fetch.bind(window)
  const instrumented: typeof window.fetch = async (input, init) => {
    let requestUrl: string
    let method: string
    try {
      requestUrl =
        typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
      method = (init?.method ?? (input instanceof Request ? input.method : 'GET')).toUpperCase()
    } catch {
      return originalFetch(input, init)
    }

    let parsed: URL
    try {
      parsed = new URL(requestUrl, window.location.origin)
    } catch {
      return originalFetch(input, init)
    }
    if (!isApiRequestUrl(parsed)) return originalFetch(input, init)

    const startedAt = performance.now()
    const url = `${parsed.pathname}${parsed.search}`
    const path = parsed.pathname

    try {
      const response = await originalFetch(input, init)
      const capture = response.headers.get('X-Mock-Capture')
      const captureKind = response.headers.get('X-Mock-Capture-Kind') ?? (USE_MOCK_API ? 'missing' : 'live')
      // A non-2xx/3xx answer is an HTTP failure with a real status, not a
      // fixture gap. The body belongs to the caller (`apiGet` parses it), so
      // record only the status line rather than consuming the stream.
      const httpFailure = !response.ok
      recordApiRequest({
        method,
        path,
        url,
        fixture: capture ?? (USE_MOCK_API ? 'MISS' : 'live-backend'),
        captureKind,
        status: response.status,
        durationMs: performance.now() - startedAt,
        failure: httpFailure ? 'http' : undefined,
        error: httpFailure
          ? `HTTP ${response.status}${response.statusText ? ` ${response.statusText}` : ''}`
          : undefined,
      })
      return response
    } catch (error) {
      const reason = error instanceof Error ? error.message : String(error)
      const name = error instanceof Error ? error.name : ''
      // `AbortError` covers both a caller's AbortSignal and our timeout; the
      // monitor keeps cancellations out of the failure totals either way.
      const failure: FailureKind =
        name === 'AbortError' || name === 'TimeoutError' || /abort/i.test(reason) ? 'aborted' : 'network'
      recordApiRequest({
        method,
        path,
        url,
        fixture: USE_MOCK_API ? 'MISS' : 'live-backend',
        captureKind: USE_MOCK_API ? 'missing' : 'live',
        status: 0,
        durationMs: performance.now() - startedAt,
        failure,
        error: reason,
      })
      throw error
    }
  }

  window.fetch = instrumented
  marker[FETCH_MARKER] = true
}

installFetchInstrumentation()

/** Merge caller headers with the defaults the app relies on. */
function buildHeaders(init: RequestInit): Headers {
  const headers = new Headers(init.headers)

  if (!headers.has('Accept')) headers.set('Accept', JSON_CONTENT_TYPES)

  // Only advertise a JSON body when there actually is one. FormData/Blob bodies
  // must keep the content type the browser assigns them.
  const body = init.body
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData
  const isBlob = typeof Blob !== 'undefined' && body instanceof Blob
  if (body != null && !isFormData && !isBlob && !headers.has('Content-Type')) {
    headers.set('Content-Type', JSON_CONTENT_TYPES)
  }

  // Auth is opt-in and only exists in real-backend mode (API_TOKEN is '' for mock).
  if (API_TOKEN && !headers.has('Authorization')) {
    headers.set('Authorization', `Bearer ${API_TOKEN}`)
  }

  return headers
}

/** Pull a human-readable message out of a failed response, plus the raw body. */
async function parseError(response: Response, path: string): Promise<{ message: string; body: unknown }> {
  const fallback = `Request failed (${response.status}) for ${path}`

  let text = ''
  try {
    text = await response.text()
  } catch {
    return { message: fallback, body: undefined }
  }
  if (!text) return { message: fallback, body: undefined }

  try {
    const parsed = JSON.parse(text) as Record<string, unknown> | null
    if (parsed && typeof parsed === 'object') {
      for (const key of ['message', 'error', 'detail']) {
        const value = parsed[key]
        if (typeof value === 'string' && value.trim()) {
          return { message: value.trim(), body: parsed }
        }
      }
      return { message: fallback, body: parsed }
    }
  } catch {
    // Not JSON; fall through and use the raw text when it looks like a message.
  }

  const trimmed = text.trim()
  return {
    message: trimmed && trimmed.length <= 300 ? trimmed : fallback,
    body: trimmed || undefined,
  }
}

async function request(path: string, init: RequestInit = {}): Promise<Response> {
  // Telemetry lives in installFetchInstrumentation() above: every /api request
  // is recorded there, whether it originates here or from a direct fetch call.
  //
  // The timeout only applies when the caller supplied no signal of its own — a
  // caller-managed abort (e.g. a cancelled report) must keep its own semantics.
  const timeoutController = init.signal ? null : new AbortController()
  const signal = init.signal ?? timeoutController?.signal
  const timer = timeoutController
    ? setTimeout(() => timeoutController.abort(), REQUEST_TIMEOUT_MS)
    : null
  try {
    return await fetch(`${API_BASE}${path}`, { ...init, signal, headers: buildHeaders(init) })
  } catch (error) {
    if (timeoutController?.signal.aborted) {
      throw new ApiError(
        `Request timed out after ${REQUEST_TIMEOUT_MS / 1000}s for ${path}`,
        0,
        path,
      )
    }
    const reason = error instanceof Error ? error.message : String(error)
    throw new ApiError(`Network error for ${path}: ${reason}`, 0, path)
  } finally {
    if (timer !== null) clearTimeout(timer)
  }
}

export async function apiGet<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await request(path, init)

  if (!response.ok) {
    const { message, body } = await parseError(response, path)
    throw new ApiError(message, response.status, path, body)
  }

  // 204 / empty bodies are valid for an action endpoint.
  const text = await response.text()
  if (!text) return undefined as T

  try {
    return JSON.parse(text) as T
  } catch {
    // A truncated/garbled body is a failure, not `undefined` data: name it so
    // the fallback log and /monitor show why the screen is empty.
    throw new ApiError(
      `Malformed JSON response (${text.length} bytes) for ${path}`,
      response.status,
      path,
      text.slice(0, 300),
    )
  }
}

/** Returns the `data` field when the response is wrapped in `{ status, data, message }`. */
export async function apiData<T>(path: string, init?: RequestInit): Promise<T> {
  const body = await apiGet<ApiEnvelope<T> | T>(path, init)

  // This API reports some failures in the body with HTTP 200 (`{status:"fail"}`),
  // sometimes alongside a `data` field. Returning that as `T` would hand a page
  // a failure typed as its payload (empty tables that look loaded, `undefined`
  // fields everywhere), so fail the way an HTTP error would. `apiDataSafe` then
  // resolves to the shape-correct empty payload; pages that need the backend's
  // own wording read the body themselves (e.g. `reportSources.fetchReportTable`).
  if (body && typeof body === 'object' && !Array.isArray(body)) {
    const record = body as Record<string, unknown>
    const statusText = typeof record.status === 'string' ? record.status.toLowerCase() : ''
    const code = typeof record.code === 'number' ? record.code : Number(record.code)
    const failed =
      statusText === 'fail' ||
      statusText === 'failure' ||
      statusText === 'error' ||
      (Number.isFinite(code) && code >= 400)
    if (failed) {
      const message =
        typeof record.message === 'string' && record.message.trim()
          ? record.message.trim()
          : `Body-level failure for ${path}`
      throw new ApiError(
        message,
        Number.isFinite(code) && code >= 400 && code <= 599 ? code : 200,
        path,
        body,
      )
    }
  }

  if (body && typeof body === 'object' && 'data' in (body as Record<string, unknown>)) {
    return (body as ApiEnvelope<T>).data
  }

  return body as T
}

/**
 * `apiData` with a guaranteed value. A missing fixture / failed request is
 * recorded by the instrumentation above, then resolved to `fallback` instead
 * of rejecting — pages render an empty state rather than blanking out.
 *
 * Accept a factory so callers can hand back a fresh object each time.
 */
export async function apiDataOr<T>(
  path: string,
  fallback: T | (() => T),
  init?: RequestInit,
): Promise<T> {
  try {
    return await apiData<T>(path, init)
  } catch (error) {
    if (import.meta.env.DEV) {
      const reason = error instanceof Error ? error.message : String(error)
      console.warn(`[api] ${path} failed; using fallback data (${reason})`)
    }
    return typeof fallback === 'function' ? (fallback as () => T)() : fallback
  }
}
