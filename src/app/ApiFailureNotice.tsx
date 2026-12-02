import { useState } from 'react'
import { useLocation } from 'react-router-dom'
import { useApiFailure, retryFailedApiQueries } from '@/components/apiFailure'

/**
 * Shell-level data-failure notice.
 *
 * The captured build degrades quietly: `apiDataOr` resolves a shape-correct
 * empty payload, so a dead backend renders `Total … : 0` and `No Rows To Show`
 * with no hint that the requests failed. The failure itself is not lost —
 * `src/api/monitor.ts` records every attempt and React Query keeps a failed
 * query in `status === 'error'` — so the shell can surface it once, above the
 * routed content, without any page having to branch on loading or error state.
 *
 * Copy rules:
 *  - name *what* failed: the account identity (`/api/profile`) is separate from
 *    the screen's data, because a failed profile does not empty a table and a
 *    failed table does not explain a missing institution;
 *  - only claim "tables may be empty" on screens that actually render data
 *    tables (settings/reports/live/map routes do not — see `TABLE_FREE_ROUTES`);
 *  - never imply Retry can recover a deterministic capture miss: an echoed,
 *    missing or corrupt fixture answers the same way every time, so Retry is
 *    dropped and the notice says retrying cannot help.
 *
 * Rendering rules: invisible while every request succeeds, dismissible per
 * failure set, and it disappears on its own once a later attempt for the same
 * path succeeds. Styling is inline so the notice cannot depend on which
 * Tailwind utilities happened to be in the captured CSS.
 */

/**
 * Routes whose screens render cards, maps, wizards or detail rows rather than
 * one of the captured data grids, so "Tables may be empty" would be a claim the
 * screen cannot honour. Audited against `App.tsx`:
 *
 *  - `/live` (Live/Trips/History tabs) — map, counters, Trips/History card
 *    lists; no `<table>` anywhere in `src/pages/live/**`;
 *  - `/reports`, `/operations` (incl. its wizard sub-routes),
 *    `/deviationsettings` — settings/report cards, no data grid;
 *  - `/routeplan/view-on-map` — the routes list is checkbox rows on a map, not
 *    a grid;
 *  - `/users/:id/view/user-details` — vehicle rows are plain `div`s.
 *
 * `/fleet` is deliberately absent: `ExpenseSettingsPage` does render a settings
 * `<table>` for its paginated list, but the page issues no `/api/*` data request
 * at all, so `dataFailing` never becomes true there and the table sentence
 * cannot render either way. It is left as a table route so the set stays
 * literally "routes that render no grid".
 *
 * Also absent because they render a grid: `/dashboard` (tables), `/vehicles`,
 * `/drivers`, `/users`, `/routeplan`, `/expensereports` (`NeoTable`),
 * `/vehicles/:id/view/vehicle-details` (trips `<table>`).
 */
const TABLE_FREE_ROUTES =
  /^\/(live|reports|operations|deviationsettings|routeplan\/view-on-map|users\/[^/]+\/view\/user-details)(\/|$)/

export function ApiFailureNotice() {
  const { failing, signature, requests, identityFailing, dataFailing, retriable } = useApiFailure()
  const { pathname } = useLocation()
  const [dismissed, setDismissed] = useState('')

  if (!failing || dismissed === signature) return null

  const tables = !TABLE_FREE_ROUTES.test(pathname)
  const deterministic = requests.some((request) => request.deterministic)

  let headline: string
  if (identityFailing && dataFailing) {
    headline = 'Institution details and some page data could not be loaded.'
  } else if (identityFailing) {
    headline = 'Institution details could not be loaded — the account header is unavailable.'
  } else {
    headline = 'Some page data could not be loaded.'
  }

  const detail = requests.length > 0 ? `Failed: ${requests.map((request) => request.path).join(', ')}` : ''

  const tableNote = dataFailing && tables ? ' Tables may be empty.' : ''
  const retryNote = !retriable
    ? ' Retrying cannot help: this captured build has no usable response for these requests.'
    : deterministic
      ? ' Some of these have no usable capture, so retrying only re-sends them.'
      : ''

  return (
    <div
      role="status"
      aria-live="polite"
      style={{
        position: 'fixed',
        top: 72,
        left: '50%',
        transform: 'translateX(-50%)',
        zIndex: 40,
        display: 'flex',
        alignItems: 'center',
        gap: 12,
        maxWidth: 'min(560px, calc(100vw - 32px))',
        padding: '8px 12px',
        borderRadius: 8,
        background: '#111827',
        color: '#ffffff',
        boxShadow: '0 8px 24px rgba(0, 0, 0, 0.25)',
        fontSize: 13,
        lineHeight: '20px',
      }}
    >
      <span style={{ display: 'flex', flexDirection: 'column', gap: 2, minWidth: 0 }}>
        <span>
          {headline}
          {tableNote}
          {retryNote}
        </span>
        {detail ? (
          <span style={{ fontSize: 11, lineHeight: '15px', opacity: 0.75 }}>{detail}</span>
        ) : null}
      </span>
      {retriable ? (
        <button
          type="button"
          title="Request the failed data again without reloading the page"
          style={{
            padding: '2px 8px',
            borderRadius: 6,
            border: 0,
            background: '#ffffff',
            color: '#111827',
            fontSize: 12,
            fontWeight: 600,
            cursor: 'pointer',
            flexShrink: 0,
          }}
          onClick={() => void retryFailedApiQueries()}
        >
          Retry
        </button>
      ) : null}
      <button
        type="button"
        aria-label="Dismiss notice"
        title="Dismiss notice"
        style={{
          padding: '2px 6px',
          border: 0,
          borderRadius: 6,
          background: 'transparent',
          color: '#ffffff',
          fontSize: 14,
          lineHeight: '20px',
          cursor: 'pointer',
          flexShrink: 0,
        }}
        onClick={() => setDismissed(signature)}
      >
        <span aria-hidden="true">✕</span>
      </button>
    </div>
  )
}
