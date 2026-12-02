/**
 * Safe data access for pages.
 *
 * A missing fixture (MSW 404), an unreachable backend, a malformed response, or
 * a captured body that reports its own failure (`{status:"fail"}`) must never
 * blank a screen. Every query hook in `data.ts` / `queries.ts` goes through
 * `apiDataSafe`, which resolves to an empty-but-correctly-shaped payload when
 * the request fails. The failure is still recorded by the fetch wrapper and
 * surfaced on `/monitor`, so problems remain observable.
 *
 * A fallback is *tagged* with the path whose request failed. Without the tag a
 * degraded payload is indistinguishable from a legitimately empty result, so
 * React Query caches it as a fresh success for the full `staleTime` and a
 * transient outage can only be cleared by reloading the tab. `queryClient`
 * reads the tag to keep degraded data stale, so remounting the route (or
 * refocusing the window) re-attempts the request.
 *
 * Fallbacks are factories so a page that sorts/derives from the result never
 * mutates a shared singleton.
 */

import { apiDataOr } from './client'

type FallbackFactory = () => unknown

const EMPTY_TABLE = () => ({ reportData: [], columns: [] })

const FALLBACKS: Record<string, FallbackFactory> = {
  '/api/dashboard': () => ({ details: [], instituteId: 0 }),
  '/api/profile': () => ({ usersMeta: [] }),
  '/api/vehicle/history': () => [],
  '/api/users/read': () => ({}),
  '/api/users/list': () => ({ users: [], columns: [] }),
  '/api/vehicles/list': () => ({ vehicles: [] }),
  '/api/vehicles/read/copy': () => ({}),
  '/api/routes/list': () => ({ reportData: [], summary: {} }),
  '/api/fleet/expense/summary': () => ({ reportData: { summary: {}, trends: [] } }),
  '/api/expense/settings/list': () => ({
    vendors: [],
    fuelStations: [],
    repairExpenseTypes: [],
    otherExpenseTypes: [],
  }),
  '/api/reports/properties': () => ({ reportCards: [] }),
  '/api/operators': () => ({ operators: [], categories: [] }),
  '/api/drivers/list': () => ({ reportData: [], columns: [] }),
  '/api/trips': () => ({ vehicles: [] }),
  '/api/fuel/summary': () => ({ fuelSensorSummary: {} }),
  '/api/operation/history': EMPTY_TABLE,
  '/api/announcements': () => ({}),
  '/api/deactivate/tracker/list': EMPTY_TABLE,
  '/api/mappedDetails': () => ({ userDetails: [], vehicleDetails: [] }),
  '/api/credits': () => ({ credits: 0 }),
  '/api/insurance/summary': EMPTY_TABLE,
  '/api/pollution/summary': EMPTY_TABLE,
  '/api/permit/summary': EMPTY_TABLE,
  '/api/route/reference': () => ({ userBoardings: [] }),
  '/api/routePlans/credit/overview': () => ({
    summary: { usageBreakDowns: [], creditOverview: {} },
    reportData: [],
  }),
  '/api/routePlans/list': EMPTY_TABLE,
  '/api/attendance/inconsistency/detailView': EMPTY_TABLE,
  '/api/fleet/allExpenses/dateGrouped': () => ({ reportData: [] }),
  '/api/fleet/allExpenses/vehicleGrouped': () => ({ reportData: [] }),
  '/api/user/vehiclesWithBps': () => ({ reportData: [] }),
  '/api/reports/tripanalysis/routePlan/v2': EMPTY_TABLE,
  '/api/reports/trips/v2': EMPTY_TABLE,
  '/api/playback/history': EMPTY_TABLE,
  '/api/reports/user/rfidSwipes/v2': EMPTY_TABLE,
  '/api/trip/details': () => ({ info: [] }),
  '/api/trip/timeline': () => [],
}

/** Empty payload for an API path (query string ignored). Never throws. */
export function fallbackForApiPath(path: string): unknown {
  const base = path.split('?', 1)[0]
  const factory = FALLBACKS[base]
  return factory ? factory() : {}
}

/**
 * Marks the payload a page renders in place of failed data. `Symbol.for` so a
 * payload cached before an HMR module reload stays recognisable afterwards.
 */
const DEGRADED_PATH = Symbol.for('neo.api.degradedPath')

/**
 * Tag a fallback with the path whose request failed and return it unchanged.
 * The tag is non-enumerable, so rendering, sorting, `Object.keys` and the CSV
 * exporters see exactly the empty shape they always did.
 */
function markDegradedApiPayload<T>(payload: T, path: string): T {
  if (payload !== null && typeof payload === 'object') {
    try {
      Object.defineProperty(payload, DEGRADED_PATH, {
        value: path,
        enumerable: false,
        configurable: true,
      })
    } catch {
      // A frozen payload cannot carry the tag. Its shape still renders and the
      // monitor still records the failure, so nothing is hidden from /monitor.
    }
  }
  return payload
}

/** Path whose request failed to produce `value`, or `null` for loaded data. */
export function degradedApiPath(value: unknown): string | null {
  if (value === null || typeof value !== 'object') return null
  const path = Reflect.get(value, DEGRADED_PATH)
  return typeof path === 'string' ? path : null
}

/** `true` when `value` is the empty stand-in for a request that failed. */
export function isDegradedApiPayload(value: unknown): boolean {
  return degradedApiPath(value) !== null
}

/**
 * `apiData` + a shape-correct fallback. The promise never rejects, so a query
 * hook can always hand React Query a value and the page can render an empty
 * state instead of an error screen. The factory only runs when the request
 * failed, which is where the fallback is tagged as degraded.
 */
export function apiDataSafe<T>(path: string, init?: RequestInit): Promise<T> {
  return apiDataOr<T>(path, () => markDegradedApiPayload(fallbackForApiPath(path) as T, path), init)
}
