/**
 * Mock-fixture loader and inspector.
 *
 * The dev mock API is driven by two generated files:
 *   public/mock-api/manifest.json   — request key -> { method, file, bytes }
 *   public/mock-api/data/<file>     — the captured response body
 *
 * Both are gitignored (they contain captured tenant data). This module loads
 * and inspects them for `/monitor` without ever importing the data into the
 * source tree. Every function is failure-tolerant: a missing manifest, a 404
 * body or an offline backend returns a diagnostic instead of throwing.
 */

export interface FixtureEntry {
  method: string
  file: string
  bytes?: number
}

export type FixtureManifest = Record<string, FixtureEntry>

export interface FixtureLoadResult {
  ok: boolean
  /** Total regular files referenced by the manifest. */
  entries: FixtureManifest
  count: number
  totalBytes: number
  error?: string
  /** ms epoch when the manifest was read. */
  loadedAt: number
}

export interface FixtureVerifyResult {
  checked: number
  total: number
  /** Files the manifest references that the dev server could not serve. */
  missing: string[]
  error?: string
}

const MANIFEST_URL = '/mock-api/manifest.json'
const DATA_PREFIX = '/mock-api/data/'
const VERIFY_CONCURRENCY = 10

let manifestPromise: Promise<FixtureLoadResult> | null = null

function emptyResult(error: string): FixtureLoadResult {
  return { ok: false, entries: {}, count: 0, totalBytes: 0, error, loadedAt: Date.now() }
}

function isEntry(value: unknown): value is FixtureEntry {
  if (!value || typeof value !== 'object') return false
  const entry = value as Record<string, unknown>
  return typeof entry.method === 'string' && typeof entry.file === 'string'
}

async function fetchManifest(): Promise<FixtureLoadResult> {
  try {
    const response = await fetch(MANIFEST_URL, { cache: 'no-cache' })
    if (!response.ok) {
      return emptyResult(
        response.status === 404
          ? 'No manifest found — run `npm run mock:api` to generate public/mock-api/.'
          : `Manifest request failed (${response.status}).`,
      )
    }

    const raw: unknown = await response.json()
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return emptyResult('Manifest is not a JSON object.')
    }

    const entries: FixtureManifest = {}
    let totalBytes = 0
    for (const [key, value] of Object.entries(raw as Record<string, unknown>)) {
      if (!isEntry(value)) continue
      entries[key] = {
        method: value.method.toUpperCase(),
        file: value.file,
        bytes: typeof value.bytes === 'number' ? value.bytes : undefined,
      }
      if (typeof value.bytes === 'number') totalBytes += value.bytes
    }

    return {
      ok: true,
      entries,
      count: Object.keys(entries).length,
      totalBytes,
      loadedAt: Date.now(),
    }
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    return emptyResult(`Could not read the fixture manifest: ${reason}`)
  }
}

/** Load (and memoize) the fixture manifest. Never rejects. */
export function loadFixtureManifest(force = false): Promise<FixtureLoadResult> {
  if (force || !manifestPromise) manifestPromise = fetchManifest()
  return manifestPromise
}

/** Reset the memoized manifest (used by the monitor's refresh action). */
export function clearFixtureManifestCache(): void {
  manifestPromise = null
}

function canonicalSearch(search: string): string {
  if (!search) return ''
  const params = new URLSearchParams(search)
  params.sort()
  return `?${params.toString()}`
}

/**
 * Mirror `src/mocks/handlers.ts` resolution order exactly:
 *   1. exact path + canonical search
 *   2. exact path + raw search
 *   3. path only
 * then, for the same pathname + method:
 *   - a single query-less capture may answer any request for the path;
 *   - a query-less request may be answered by the only captured variant;
 *   - otherwise no match. Serving one tenant's/vehicle's capture to a request
 *     for another is silently wrong data, which the handler refuses too.
 */
export function findFixture(
  manifest: FixtureManifest,
  method: string,
  requestUrl: string,
): { key: string; entry: FixtureEntry } | null {
  let url: URL
  try {
    url = new URL(requestUrl, 'http://fixture.local')
  } catch {
    return null
  }

  const wantedMethod = method.toUpperCase()
  const exactKeys = [
    url.pathname + canonicalSearch(url.search),
    url.pathname + url.search,
  ]
  if (!url.search) exactKeys.push(url.pathname)

  for (const key of exactKeys) {
    const entry = manifest[key]
    if (entry && entry.method.toUpperCase() === wantedMethod) return { key, entry }
  }

  const samePath = Object.entries(manifest).filter(([key, entry]) => {
    if (entry.method.toUpperCase() !== wantedMethod) return false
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
  if (searches.size === 1 && searches.has('')) return { key: samePath[0][0], entry: samePath[0][1] }
  if (!url.search && searches.size === 1) return { key: samePath[0][0], entry: samePath[0][1] }
  return null
}

/** `true` for a JSON body, `false` for the dev server's HTML fallback, else `null`. */
function servedAsJson(response: Response): boolean | null {
  if (!response.ok) return false
  const type = (response.headers.get('content-type') ?? '').toLowerCase()
  if (type.includes('json')) return true
  if (type.includes('html')) return false
  return null
}

async function fileExists(file: string, signal?: AbortSignal): Promise<boolean> {
  const url = `${DATA_PREFIX}${file}`
  try {
    // The Vite dev server answers unknown paths with `index.html` and HTTP 200,
    // so `response.ok` alone would report every missing fixture as present and
    // the monitor's "Verify files" button would always claim success.
    const head = await fetch(url, { method: 'HEAD', cache: 'force-cache', signal })
    if (head.status !== 405 && head.status !== 501) {
      const headVerdict = servedAsJson(head)
      if (headVerdict !== null) return headVerdict
    }

    // HEAD unsupported (405/501) or its content type was inconclusive: GET.
    const get = await fetch(url, { cache: 'force-cache', signal })
    const getVerdict = servedAsJson(get)
    if (getVerdict !== null) return getVerdict
    const text = await get.text()
    return /^[\s\uFEFF]*[{[]/.test(text)
  } catch {
    return false
  }
}

/**
 * Check that every file referenced by the manifest is actually served.
 * Runs at most `VERIFY_CONCURRENCY` requests at a time; never throws.
 *
 * Pass `signal` to stop early — the monitor aborts the sweep when it unmounts,
 * otherwise 564 in-flight HEAD/GET checks keep hammering the dev server while
 * the route transition is trying to paint the next page.
 */
export async function verifyFixtureFiles(
  manifest: FixtureManifest,
  onProgress?: (checked: number, total: number) => void,
  signal?: AbortSignal,
): Promise<FixtureVerifyResult> {
  const files = Array.from(new Set(Object.values(manifest).map((entry) => entry.file)))
  const total = files.length
  const missing: string[] = []
  let checked = 0
  let cursor = 0

  const worker = async (): Promise<void> => {
    while (cursor < files.length) {
      if (signal?.aborted) return
      const file = files[cursor]
      cursor += 1
      if (!(await fileExists(file, signal))) missing.push(file)
      checked += 1
      try {
        onProgress?.(checked, total)
      } catch {
        // A broken progress callback must not abort verification.
      }
    }
  }

  try {
    const workers = Array.from({ length: Math.min(VERIFY_CONCURRENCY, Math.max(1, total)) }, () => worker())
    await Promise.all(workers)
    if (signal?.aborted) {
      return { checked, total, missing: missing.sort(), error: 'Verification cancelled.' }
    }
    return { checked, total, missing: missing.sort() }
  } catch (error) {
    const reason = error instanceof Error ? error.message : String(error)
    return { checked, total, missing: missing.sort(), error: reason }
  }
}
