import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { useQueryClient, type QueryClient, type QueryCache } from '@tanstack/react-query'
import {
  getMonitorSnapshot,
  getMonitorVersion,
  subscribeToMonitor,
  type MonitorSnapshot,
} from './monitor'
import {
  clearFixtureManifestCache,
  loadFixtureManifest,
  type FixtureLoadResult,
} from './fixtures'

/**
 * Live view of the request store. Re-renders whenever `client.ts` records a
 * request or the monitor is cleared.
 */
export function useApiMonitor(): MonitorSnapshot {
  const version = useSyncExternalStore(subscribeToMonitor, getMonitorVersion, getMonitorVersion)
  return useMemo(() => getMonitorSnapshot(), [version])
}

export type QueryStateLabel = 'loading' | 'fresh' | 'stale' | 'error'

export interface QueryCacheRow {
  /** Serialized query key, e.g. `["dashboard","FpIlVJE"]`. */
  key: string
  state: QueryStateLabel
  fetchStatus: string
  observers: number
  /** ms epoch of the last successful/attempted fetch. */
  updatedAt: number
  error?: string
}

/** Per-`QueryClient` revision counter, shared by every mounted consumer. */
interface CacheStore {
  subscribe: (listener: () => void) => () => void
  getVersion: () => number
}

const cacheStores = new WeakMap<QueryClient, CacheStore>()

/**
 * Cache events that can change a row of the monitor table.
 *
 * `observerResultsUpdated` is deliberately absent: React Query fires it from
 * `observer.setOptions()` every time a component mounts or re-renders, so
 * during a `startTransition` route change it fires continuously. Reacting to it
 * pushed a synchronous store update into the still-mounted monitor, which
 * restarted the transition, which re-rendered the new route, which fired the
 * event again — a livelock that only ended when React's transition lane
 * expired ~5 s later. Nothing the monitor displays changes on that event, so
 * ignoring it is both correct and enough to break the loop.
 */
const ROW_CHANGING_EVENTS = new Set([
  'added',
  'removed',
  'updated',
  'observerAdded',
  'observerRemoved',
])

/** Rows the monitor renders, flattened into a comparable signature. */
function cacheSignature(queryClient: QueryClient): string {
  return queryClient
    .getQueryCache()
    .getAll()
    .map((query) => {
      const state = query.state
      const error = state.error instanceof Error ? state.error.message : ''
      return [
        query.queryHash,
        state.status,
        state.fetchStatus,
        state.dataUpdatedAt,
        query.getObserversCount(),
        query.isStale() ? 'stale' : 'fresh',
        error,
      ].join('|')
    })
    .join('\n')
}

/**
 * Version counters instead of `setState`. React Query notifies cache listeners
 * synchronously — sometimes while React is rendering a *different* component
 * (e.g. a route transition), which makes a direct `setRows()` warn with
 * "Cannot update a component while rendering a different component".
 * An external store is the supported way to publish those updates: the cache
 * listener only bumps a number, and `useSyncExternalStore` schedules the
 * re-render itself.
 */
function getCacheStore(queryClient: QueryClient): CacheStore {
  const existing = cacheStores.get(queryClient)
  if (existing) return existing

  let version = 0
  const listeners = new Set<() => void>()
  let unsubscribeCache: (() => void) | null = null
  let interval: number | null = null
  let scheduled = false
  let signature = ''

  const flush = () => {
    scheduled = false
    // Rows are snapshotted from the cache; skip the re-render when the
    // snapshot is unchanged (e.g. a refetch that returned the same payload).
    const next = cacheSignature(queryClient)
    if (next === signature) return
    signature = next
    version += 1
    for (const listener of listeners) {
      try {
        listener()
      } catch {
        // A broken subscriber must not stop the others.
      }
    }
  }

  /**
   * React Query notifies cache listeners synchronously, and it sometimes does
   * so while React is rendering another component (a route transition calling
   * `useQuery`). Notifying an external store at that moment makes React warn
   * "Cannot update a component while rendering a different component", so
   * coalesce into a macrotask — the monitor does not need sub-frame latency.
   *
   * Events that cannot change a row are dropped outright: see
   * `ROW_CHANGING_EVENTS` for why subscribing to all of them stalled the
   * `/monitor` → app route transition for ~5 s.
   */
  const bump = (event?: { type?: string }) => {
    if (event?.type && !ROW_CHANGING_EVENTS.has(event.type)) return
    if (scheduled) return
    scheduled = true
    setTimeout(flush, 0)
  }

  const store: CacheStore = {
    subscribe(listener) {
      listeners.add(listener)
      if (listeners.size === 1) {
        unsubscribeCache = queryClient.getQueryCache().subscribe(bump)
        // Poll so fresh → stale transitions appear without a refetch.
        interval = window.setInterval(bump, 1500)
      }
      return () => {
        listeners.delete(listener)
        if (listeners.size === 0) {
          unsubscribeCache?.()
          unsubscribeCache = null
          if (interval !== null) {
            window.clearInterval(interval)
            interval = null
          }
        }
      }
    },
    getVersion: () => version,
  }

  cacheStores.set(queryClient, store)
  return store
}

function readQueryCache(cache: QueryCache): QueryCacheRow[] {
  return cache.getAll().map((query) => {
    const state = query.state
    let label: QueryStateLabel
    if (state.status === 'pending') label = 'loading'
    else if (state.status === 'error') label = 'error'
    else if (query.isStale()) label = 'stale'
    else label = 'fresh'

    return {
      key: JSON.stringify(query.queryKey),
      state: label,
      fetchStatus: state.fetchStatus,
      observers: query.getObserversCount(),
      updatedAt: state.dataUpdatedAt,
      error: state.error instanceof Error ? state.error.message : undefined,
    }
  })
}

/**
 * React-Query cache snapshot: one row per cached query with a
 * fresh / stale / loading / error classification and observer count.
 */
export function useQueryCache(): QueryCacheRow[] {
  const queryClient = useQueryClient()
  const store = getCacheStore(queryClient)
  const version = useSyncExternalStore(store.subscribe, store.getVersion, store.getVersion)
  return useMemo(
    // `version` is the invalidation signal; the cache object itself is stable.
    () => readQueryCache(queryClient.getQueryCache()),
    [queryClient, version],
  )
}

/**
 * Loads the generated mock manifest for the Fixtures tab. Returns `null` while
 * loading; a failed load is a diagnostic object, never an exception.
 */
export function useFixtureManifest(enabled = true): {
  result: FixtureLoadResult | null
  reload: () => void
} {
  const [result, setResult] = useState<FixtureLoadResult | null>(null)
  const [revision, setRevision] = useState(0)

  useEffect(() => {
    if (!enabled) return
    let alive = true
    loadFixtureManifest(revision > 0).then((next) => {
      if (alive) setResult(next)
    })
    return () => {
      alive = false
    }
  }, [revision, enabled])

  const reload = () => {
    clearFixtureManifestCache()
    setResult(null)
    setRevision((value) => value + 1)
  }

  return { result, reload }
}
