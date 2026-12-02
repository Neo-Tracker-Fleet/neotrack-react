import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { useLocation } from 'react-router-dom'
import { getMonitorVersion, getRecentRequests, subscribeToMonitor, type ApiRequestRecord } from '@/api/monitor'
import { isDegradedApiPayload } from '@/api/fallbacks'
import { queryClient } from '@/app/queryClient'

/**
 * One read-only definition of "the captured data is not loading", shared by the
 * shell notice (`ApiFailureNotice`) and the toolbar export guard (`NeoSearch`).
 *
 * Two independent sources say the same thing and neither is page-specific:
 *  - `src/api/monitor.ts` records every `/api/**` attempt. An attempt that
 *    never completed (`status === 0`, network error/abort) or that came back
 *    `>= 400` is a failure. Only the *latest* attempt per path counts, so a
 *    later success retires the failure without clearing the monitor's log.
 *    Failures are additionally scoped to the current SPA location: a path that
 *    failed on a screen the user has already left (or the shell's always-mounted
 *    profile query, which never remounts) must not keep a banner over a page
 *    whose own queries are healthy. The monitor keeps the full history for
 *    `/monitor`; this hook only reports what is relevant to the visible route.
 *  - React Query holds the payload the *visible* screens are rendering. A
 *    failed request still resolves a tagged, empty fallback (`status:
 *    'success'`, see `api/fallbacks.ts`), so the tag - not just `status:
 *    'error'` - is what identifies a failed load. Only queries with a mounted
 *    observer are counted, for the same route-scoping reason: `/users` keeps
 *    its degraded payload cached for `gcTime` after the user moves to
 *    `/vehicles`, but it must not hold the banner over the vehicles screen.
 *
 * Nothing here issues a request and nothing renders unless a failure exists.
 */

/**
 * When the current SPA location was entered. Seeded at module load so a hard
 * reload also forgets failures persisted in `sessionStorage` from the previous
 * page: only attempts made (or completed) after the page the user is looking at
 * was entered can describe it.
 */
let routeEpoch = Date.now()
let routePathname = ''

/** Advance the epoch when the location changes; a no-op while it stays put. */
function enterRoute(pathname: string): number {
  if (pathname !== routePathname) {
    routePathname = pathname
    routeEpoch = Date.now()
  }
  return routeEpoch
}

/**
 * Capture outcomes that no amount of retrying can turn into data: no fixture
 * matched, the fixture is a request echo, is corrupt/unreadable, or is a
 * captured failure envelope. Retry re-sends the same URL, which the mock
 * answers from the same unusable capture, so the notice must not offer it as
 * if it could recover.
 *
 * The classification only applies to answers the mock actually produced
 * (`failure: 'http'`). A request that never reached a response (`network`) is
 * also tagged `missing` by `client.ts` because no fixture can describe an
 * offline backend, but it is genuinely transient: the same URL may answer on
 * the next attempt, so it stays retriable.
 */
const DETERMINISTIC_CAPTURE_KINDS = new Set([
  'missing',
  'failure',
  'echo',
  'corrupt',
  'unreadable',
  'manifest-missing',
])

export interface ApiFailureRequest {
  path: string
  /** HTTP status; `0` when the fetch never completed. */
  status: number
  /** How the mock answered, when it recorded a classification. */
  captureKind?: string
  /** Why the attempt failed: `http` (a response), `network`, or `aborted`. */
  failure?: string
  /** `true` when re-requesting the same path cannot succeed in this build. */
  deterministic: boolean
}

/**
 * Failing requests for the current route, latest attempt per path, sorted.
 * One entry per path, so a path that failed and then succeeded is absent.
 */
export function failingApiRequests(): ApiFailureRequest[] {
  const latest = new Map<string, ApiRequestRecord>()
  for (const record of getRecentRequests()) {
    latest.set(record.path, record)
  }

  const failed: ApiFailureRequest[] = []
  for (const [path, record] of latest) {
    const attemptFailed = record.status === 0 || record.status >= 400
    if (!attemptFailed || record.timestamp < routeEpoch) continue
    failed.push({
      path,
      status: record.status,
      captureKind: record.captureKind,
      failure: record.failure,
      deterministic:
        record.failure !== 'network' &&
        record.failure !== 'aborted' &&
        Boolean(record.captureKind && DETERMINISTIC_CAPTURE_KINDS.has(record.captureKind)),
    })
  }
  return failed.sort((a, b) => a.path.localeCompare(b.path))
}

/** Paths whose most recent attempt failed on the current route, sorted. */
export function failingApiPaths(): string[] {
  return failingApiRequests().map((request) => request.path)
}

/**
 * Queries the mounted screens are rendering that ended in `status: 'error'`.
 * A *degraded* success payload is deliberately not counted here: the shell's
 * profile query never remounts, so a single failed load would otherwise keep
 * the banner over every screen for the rest of the session. Degraded payloads
 * are still healed (see `queryClient`, `retryFailedApiQueries`) and the monitor
 * still reports the failed attempt for the route that made it.
 */
function failingQueryCount(): number {
  let count = 0
  for (const query of queryClient.getQueryCache().getAll()) {
    if (query.getObserversCount() === 0) continue
    if (query.state.status === 'error') count += 1
  }
  return count
}

export interface ApiFailureState {
  /** `true` while at least one API path (or query) on this route is failing. */
  failing: boolean
  /** Paths whose most recent attempt failed on this route, sorted, for diagnostics. */
  paths: string[]
  /** Same failures with their status and capture classification. */
  requests: ApiFailureRequest[]
  /** `true` when the account identity (`/api/profile`) is among the failures. */
  identityFailing: boolean
  /** `true` when any non-identity request (or query) is failing. */
  dataFailing: boolean
  /** `true` when at least one failure could conceivably heal by re-requesting. */
  retriable: boolean
  /** Changes when the failure set changes; used to key a dismissal. */
  signature: string
}

export function useApiFailure(): ApiFailureState {
  const { pathname } = useLocation()
  // A version counter keeps the external-store snapshot a stable primitive.
  const version = useSyncExternalStore(subscribeToMonitor, getMonitorVersion, getMonitorVersion)
  const [queryErrors, setQueryErrors] = useState(failingQueryCount)

  useEffect(() => {
    const cache = queryClient.getQueryCache()
    // React Query notifies its cache listeners synchronously, and adding the
    // observers a newly routed page needs can happen while that page renders.
    // Deferring the state update keeps React from seeing a render-phase update
    // of the *previous* route's subscribers; coalescing makes it one update per
    // batch of cache events.
    let queued = false
    const sync = () => {
      if (queued) return
      queued = true
      queueMicrotask(() => {
        queued = false
        setQueryErrors(failingQueryCount())
      })
    }
    return cache.subscribe(sync)
  }, [])

  return useMemo(() => {
    enterRoute(pathname)
    const requests = failingApiRequests()
    const paths = requests.map((request) => request.path)
    return {
      failing: paths.length > 0 || queryErrors > 0,
      paths,
      requests,
      identityFailing: requests.some((request) => request.path === '/api/profile'),
      dataFailing: requests.some((request) => request.path !== '/api/profile') || queryErrors > 0,
      // A React Query `error` has no capture classification, so it stays
      // retriable: the next attempt may reach a working response.
      retriable: requests.some((request) => !request.deterministic) || queryErrors > 0,
      signature: `${paths.join('|')}#${queryErrors}`,
    }
    // `pathname` re-evaluates the epoch; `version` refreshes on new attempts.
  }, [version, queryErrors, pathname])
}

/**
 * Re-issue every mounted query that is still degraded or errored.
 *
 * The shell banner's Retry control should call this instead of reloading the
 * tab: only the failed data needs retrying. `refetchQueries` with a predicate
 * skips healthy, fresh queries, so pressing Retry on a page that has partly
 * recovered does not re-download data it already holds.
 */
export async function retryFailedApiQueries(): Promise<void> {
  await queryClient.refetchQueries({
    type: 'active',
    predicate: (query) =>
      query.getObserversCount() > 0 &&
      (query.state.status === 'error' || isDegradedApiPayload(query.state.data)),
  })
}
