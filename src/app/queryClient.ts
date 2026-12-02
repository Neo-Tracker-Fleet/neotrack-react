import { QueryClient } from '@tanstack/react-query'
import { isDegradedApiPayload } from '@/api/fallbacks'

/**
 * How long a successfully loaded response stays fresh. Kept at a minute so
 * SPA navigation between screens reuses the cache instead of re-querying.
 */
const HEALTHY_STALE_TIME = 60_000

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      /**
       * `apiDataSafe` resolves an empty payload when a request fails, so a
       * dead backend still caches a `success`. That payload is tagged as
       * degraded (`fallbacks.isDegradedApiPayload`); treating it as always
       * stale is what makes an outage self-heal — remounting the route or
       * refocusing the window refetches, and the tag is gone once the request
       * succeeds, so a healthy response returns to the normal 60s window and
       * navigation does not generate repeat requests.
       */
      staleTime: (query) => (isDegradedApiPayload(query.state.data) ? 0 : HEALTHY_STALE_TIME),
      gcTime: 5 * 60_000,
      // Bounded: retried once when a queryFn does throw, never a background loop.
      retry: 1,
      // Stale queries (including every degraded payload above) re-attempt when
      // their screen is mounted again or the tab regains focus.
      refetchOnMount: true,
      refetchOnWindowFocus: true,
    },
  },
})
