import { http, HttpResponse } from 'msw'

/**
 * Mock API: replay the captured fixture that matches the request.
 *
 * The captures in `public/mock-api/` are raw recordings, so a matched file is
 * not necessarily a usable response. This handler classifies each body and
 * answers honestly:
 *
 *  - a captured response        → 200 with the captured bytes
 *  - a captured failure envelope → 200 with the captured bytes, flagged `failure`
 *  - a captured *request echo*   → 502 with an explanatory envelope, never data
 *  - no capture for this request → 404 with the path + search that missed
 *
 * The classification matters because `apiDataSafe` renders an empty state on
 * any rejection. Without it, an echo or a 400 body would be handed to pages as
 * if it were a successful payload and the screen would look plausible but be
 * wrong. Every response also carries `X-Mock-Capture` so the app's monitor can
 * name the fixture a request was answered from (or `MISS` when none matched).
 */

interface MockEntry {
  method: string
  file: string
  bytes?: number
}

type Manifest = Record<string, MockEntry>

/** Header the client reads to label a request with the fixture that served it. */
const CAPTURE_HEADER = 'X-Mock-Capture'
/** Additional header: how the fixture body was classified (data/failure/echo). */
const KIND_HEADER = 'X-Mock-Capture-Kind'

const RECAPTURE_HINT =
  'Add the response to neotrack_offline/_backend-data and re-run `npm run mock:api`.'

/**
 * Keys that only appear in a captured *request* body. A fixture whose top-level
 * keys are all from this set, and that has no `data` envelope, is the request
 * the original site sent — not the response it received.
 */
const REQUEST_FIELDS = new Set([
  'userId',
  'userid',
  'loginUserId',
  'instituteId',
  'insId',
  'institute_id',
  'clientId',
  'appType',
  'pageNumber',
  'itemsPerPage',
  'searchBy',
  'sortColumn',
  'sortValue',
  'filterColumn',
  'filterValue',
  'filters',
  'offset',
  'filterType',
  'staffClassId',
  'trackerId',
  'from',
  'to',
])

let manifestPromise: Promise<Manifest> | null = null
const bodyCache = new Map<string, Promise<string>>()

function loadManifest(): Promise<Manifest> {
  if (!manifestPromise) {
    manifestPromise = fetch('/mock-api/manifest.json')
      .then(async (response) => {
        if (!response.ok) {
          throw new Error(`mock manifest request failed (${response.status}) — run \`npm run mock:api\``)
        }
        const parsed: unknown = await response.json()
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          throw new Error('mock manifest is not a JSON object — run `npm run mock:api`')
        }
        return parsed as Manifest
      })
      .catch((error: unknown) => {
        // Never cache a failed load: the dev server or the manifest may be
        // restored while the tab stays open.
        manifestPromise = null
        throw error
      })
  }
  return manifestPromise
}

function loadBody(file: string): Promise<string> {
  let cached = bodyCache.get(file)
  if (!cached) {
    cached = fetch(`/mock-api/data/${file}`)
      .then(async (response) => {
        if (!response.ok) throw new Error(`fixture ${file} is not served (${response.status})`)
        const text = await response.text()
        // The Vite dev server answers unknown paths with index.html (200), so a
        // missing fixture is only detectable by looking at the body.
        if (!looksLikeJson(text)) throw new Error(`fixture ${file} is not JSON (missing or corrupt)`)
        return text
      })
      .catch((error: unknown) => {
        bodyCache.delete(file)
        throw error
      })
    bodyCache.set(file, cached)
  }
  return cached
}

function looksLikeJson(text: string): boolean {
  const trimmed = text.trim()
  if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) return false
  try {
    JSON.parse(trimmed)
    return true
  } catch {
    return false
  }
}

function canonicalSearch(search: string): string {
  if (!search) return ''
  const params = new URLSearchParams(search)
  params.sort()
  return `?${params.toString()}`
}

interface ResolvedEntry {
  key: string
  entry: MockEntry
}

/**
 * Resolve a request to a capture.
 *
 * Exact/canonical query matches win. A capture without a query string is a
 * generic capture for the path and may answer a query-less or queried request.
 * A path-only fallback across *different* query strings is refused: serving the
 * capture for `trackerId=353201…` to a request for `trackerId=1`, or for one
 * user to another, is silently wrong data — a 404 is the honest answer.
 */
function resolveEntry(manifest: Manifest, method: string, url: URL): ResolvedEntry | null {
  const wanted = method.toUpperCase()
  const exactKeys = [url.pathname + canonicalSearch(url.search), url.pathname + url.search]
  if (!url.search) exactKeys.push(url.pathname)

  for (const key of exactKeys) {
    const entry = manifest[key]
    if (entry && entry.method.toUpperCase() === wanted) return { key, entry }
  }

  const samePath = Object.entries(manifest).filter(([key, entry]) => {
    if (entry.method.toUpperCase() !== wanted) return false
    try {
      return new URL(key, url.origin).pathname === url.pathname
    } catch {
      return false
    }
  })
  if (samePath.length === 0) return null

  const searches = new Set(
    samePath.map(([key]) => {
      try {
        return new URL(key, url.origin).search
      } catch {
        return ''
      }
    }),
  )
  // One generic capture for the path — safe to use for any query.
  if (searches.size === 1 && searches.has('')) {
    const [key, entry] = samePath[0]
    return { key, entry }
  }
  // Query-less request, exactly one captured variant — the tenant default.
  if (!url.search && searches.size === 1) {
    const [key, entry] = samePath[0]
    return { key, entry }
  }
  return null
}

type BodyKind = 'data' | 'failure' | 'echo' | 'corrupt'

interface Classification {
  kind: BodyKind
  parsed: unknown
  message?: string
}

function classify(body: string): Classification {
  let parsed: unknown
  try {
    parsed = JSON.parse(body) as unknown
  } catch {
    return {
      kind: 'corrupt',
      parsed: body,
      message: 'captured fixture is not valid JSON',
    }
  }

  if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
    const record = parsed as Record<string, unknown>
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
          : 'captured response reported a failure'
      return { kind: 'failure', parsed, message }
    }

    const keys = Object.keys(record)
    if (!('data' in record) && keys.length > 0 && keys.every((key) => REQUEST_FIELDS.has(key))) {
      return {
        kind: 'echo',
        parsed,
        message: 'captured fixture is the request echo, not a response body',
      }
    }
  }

  return { kind: 'data', parsed }
}

async function respond(request: Request): Promise<Response> {
  const url = new URL(request.url)

  if (!url.pathname.startsWith('/api/')) {
    return HttpResponse.json({ status: 'error', message: 'Not an API route' }, { status: 404 })
  }

  const requested = `${request.method.toUpperCase()} ${url.pathname}${url.search}`
  let manifest: Manifest
  try {
    manifest = await loadManifest()
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    return HttpResponse.json(
      { status: 'error', message: `Mock manifest unavailable: ${reason}`, path: url.pathname },
      { status: 500, headers: { [KIND_HEADER]: 'manifest-missing' } },
    )
  }

  const resolved = resolveEntry(manifest, request.method, url)
  if (!resolved) {
    return HttpResponse.json(
      {
        status: 'error',
        message: `No captured response for ${requested}`,
        path: url.pathname,
        search: url.search,
        hint: RECAPTURE_HINT,
      },
      { status: 404, headers: { [KIND_HEADER]: 'missing' } },
    )
  }

  let body: string
  try {
    body = await loadBody(resolved.entry.file)
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    return HttpResponse.json(
      {
        status: 'error',
        message: `Fixture ${resolved.entry.file} could not be loaded: ${reason}`,
        path: url.pathname,
        search: url.search,
        hint: RECAPTURE_HINT,
      },
      { status: 500, headers: { [CAPTURE_HEADER]: resolved.entry.file, [KIND_HEADER]: 'unreadable' } },
    )
  }

  const classification = classify(body)

  if (classification.kind === 'echo') {
    return HttpResponse.json(
      {
        status: 'error',
        message: `${url.pathname} was captured as its request echo; the endpoint's response was never captured.`,
        path: url.pathname,
        search: url.search,
        request: classification.parsed,
        hint: RECAPTURE_HINT,
      },
      { status: 502, headers: { [CAPTURE_HEADER]: resolved.entry.file, [KIND_HEADER]: 'echo' } },
    )
  }

  if (classification.kind === 'corrupt') {
    return HttpResponse.json(
      {
        status: 'error',
        message: `Fixture ${resolved.entry.file} is not valid JSON: ${classification.message ?? 'parse error'}`,
        path: url.pathname,
        search: url.search,
        hint: RECAPTURE_HINT,
      },
      { status: 502, headers: { [CAPTURE_HEADER]: resolved.entry.file, [KIND_HEADER]: 'corrupt' } },
    )
  }

  // A captured response or a captured failure envelope: replay the captured
  // bytes so the caller sees exactly what the backend said.
  //
  // Failure envelopes (`{status:"fail"|"error", message}`) are replayed with
  // HTTP 200 on purpose: the captures do not record an HTTP status, and this
  // API reports failures in the body. The app reads that body status
  // (`VehicleDetailPage`, `reportSources.fetchReportTable`), so forcing a 4xx
  // here would replace the backend's message with an empty fallback. The
  // `X-Mock-Capture-Kind: failure` header still marks the response as
  // unusable, so /monitor counts it as a coverage gap.
  return new HttpResponse(body, {
    status: 200,
    headers: {
      'Content-Type': 'application/json',
      [CAPTURE_HEADER]: resolved.entry.file,
      [KIND_HEADER]: classification.kind,
    },
  })
}

export const handlers = [http.all('/api/*', async ({ request }) => respond(request))]
