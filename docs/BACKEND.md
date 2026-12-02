# Backend integration (Neo Track)

The app never talks to a bespoke client SDK: UI code calls the same `/api/*` URLs
the original site used, through a thin wrapper in `src/api/client.ts`. Two modes
are selected at build time by `VITE_API_BASE`.

```
src/api/client.ts       fetch wrapper: API_BASE + auth header + error shape
src/api/data.ts         every page query hook (queries/apiDataSafe)
src/api/queries.ts      shared query hooks (dashboard/profile/user/history)
src/api/fallbacks.ts    shape-correct empty payloads for failed requests
src/api/monitor.ts      request telemetry store (singleton)
src/api/useApiMonitor.ts hooks: live telemetry, query-cache snapshot, fixtures
src/api/fixtures.ts     mock manifest loader + file verification
src/mocks/handlers.ts   MSW resolver (mock mode only)
```

## Modes

### 1. Mock mode — default, `VITE_API_BASE` unset

- `USE_MOCK_API === true`; `src/main.tsx` starts the MSW worker before React
  renders (`public/mockServiceWorker.js`).
- `src/mocks/handlers.ts` registers one catch-all handler `http.all('/api/*')`
  and resolves each request against `public/mock-api/manifest.json`.
- No `Authorization` header is ever sent (`API_TOKEN` is forced to `''`).
- Matched fixture files are returned with an `X-Mock-Capture: <file>` header.

### 2. Real backend mode — `VITE_API_BASE` set

```bash
# .env.local  (gitignored)
VITE_API_BASE=https://api.example.com
VITE_API_TOKEN=...            # optional; sent as `Authorization: Bearer …`
```

- `USE_MOCK_API === false`; MSW is not started at all.
- Requests go to `${VITE_API_BASE}${path}` with the original paths unchanged.
- Latency, status codes and payload shapes are whatever the backend returns; the
  same monitor (`/monitor`) is the fastest way to see what breaks.

`VITE_API_BASE` is trimmed and stripped of trailing slashes. A path prefix is
supported (`VITE_API_BASE=https://host/backend`); the client will request
`https://host/backend/api/...` and the monitor still records those calls.

### 3. Google Maps — `VITE_GOOGLE_MAPS_API_KEY`

`/routeplan/view-on-map` and `/live` are the only two surfaces that load the
Google Maps SDK (`src/lib/googleMaps.ts`, a single-injection loader). The key is
read from `VITE_GOOGLE_MAPS_API_KEY` at build time; it is not committed. When it
is unset the loader rejects with a readable message and both pages display it,
so an unconfigured build is never mistaken for a map that silently failed to
paint. Restrict the key by HTTP referrer in Google Cloud before use.

## Fixture pipeline

```
neotrack_offline/_backend-data/     raw captures — REAL PII (gitignored, read-only)
        │
        ▼  npm run mock:api   (scripts/build-mock-api-raw.mjs, keeps data verbatim)
        │  npm run mock:safe  (scripts/build-mock-api.mjs, redacts PII)
        ▼
public/mock-api/data/<file>.json    response bodies      (generated; public copy redacted)
public/mock-api/manifest.json       "path?query" -> { method, file, bytes }
        │
        ▼  MSW (src/mocks/handlers.ts)
        ▼  src/api/client.ts    unwraps { status, data, message }
        ▼  TanStack Query       src/api/data.ts, src/api/queries.ts
```

`public/mock-api/` is generated and gitignored in the working repository: a
fresh clone of the private source has no fixtures until `npm run mock:api` (or
`mock:safe`) is run. This public repository instead commits a **redacted**
snapshot (stable pseudonyms, masked identifiers, translated coordinates) so the
deployed build has data out of the box. After regenerating, run the redaction
pass before publishing — never commit the raw capture.

### How a request resolves to a fixture

`respond()` in `src/mocks/handlers.ts` picks the first match in this order:

1. `pathname + canonical search` — query params sorted alphabetically, so
   `?b=2&a=1` and `?a=1&b=2` hit the same fixture.
2. `pathname + raw search`.
3. `pathname` only.
4. First manifest entry with the same `pathname` **and** the same HTTP method.

The manifest method must equal the request method, so a `POST /api/users/read`
never falls through to a captured `GET`. When nothing matches, MSW returns
`404 { status: 'error', message, hint }` and the monitor marks it as a **miss**
(coverage gap), not as a successful call.

## Data access and failure behaviour

- `apiGet<T>` throws `ApiError` (status + parsed body) for non-2xx responses.
- `apiData<T>` additionally unwraps `{ status, data, message }` envelopes.
- `apiDataOr<T>(path, fallback)` never rejects.
- `apiDataSafe<T>(path)` (`src/api/fallbacks.ts`) = `apiDataOr` with a
  per-endpoint factory from its `FALLBACKS` map, e.g. `{ reportData: [], columns: [] }`.

Every query hook in `data.ts` / `queries.ts` (33 + 4) uses `apiDataSafe`, so a
missing fixture or a dead backend produces an **empty but correctly shaped**
payload and the page renders its empty state. The failure is still recorded by
the instrumentation (it appears as an error and/or a miss on `/monitor`), and a
`console.warn('[api] <path> failed; using fallback data …')` is logged in dev.
Add an entry to `FALLBACKS` when you introduce a new endpoint shape.

## Request instrumentation

There is exactly **one** writer of telemetry: the fetch wrapper installed by
`src/api/client.ts` (`installFetchInstrumentation()`).

- Wraps `window.fetch` once, guarded by `globalThis.__neoApiFetchInstrumented__`
  so HMR cannot stack wrappers.
- Records calls whose path starts with `/api/`, or — in real-backend mode — with
  the configured `VITE_API_BASE` path prefix. Everything else (`/mock-api/...`,
  assets, HMR) passes through unrecorded.
- Runs in the main thread, so the React store sees every request, including ones
  that do not go through `apiGet` (for example a direct `fetch('/api/…')` probe).
- Records `method`, `path`, `url`, `fixture` (`X-Mock-Capture` header, `MISS`
  when mock mode had no match, `live-backend` in real mode), `status`
  (`0` = no response), `durationMs` (measured until the response headers
  arrive, i.e. time-to-first-byte for that call), `timestamp`, and — for
  failures — `failure` plus the message in `error`:
  `http` with `HTTP <status> <text>` when the response is not `ok`,
  `aborted` when fetch rejects with `AbortError`/`TimeoutError` (a caller
  signal or `REQUEST_TIMEOUT_MS`), otherwise `network` with the thrown message.
  The cause is taken from the error object, never guessed from the mock.

`src/api/monitor.ts` is the sink:

- Singleton stored on `globalThis.__neoApiMonitorState__` (one per tab).
- Bounded: last 300 requests (`MAX_REQUESTS`), 200 latency samples per endpoint
  (`MAX_SAMPLES`); drops are counted as `overflow`.
- Aggregates per `METHOD /api/path`: hits, misses, avg/min/max, p50/p95
  (nearest-rank over the retained samples), last status, last activity, and
  failures split into `httpErrors` / `networkErrors` / `aborted`. `errors` is
  `httpErrors + networkErrors` — a cancellation is **not** a failure.
- Persisted to `sessionStorage` under `neo.api.monitor.v1`; the payload carries
  `schemaVersion` (currently `2`) and a mismatch is discarded rather than
  re-labelled, because version 1 only stored one combined error counter and
  cannot distinguish an abort from an outage. Loads are sanitized; storage
  failures are ignored.
- `resetMonitorStore()` clears memory **and** removes the storage key, so a
  reload cannot resurrect cleared data.
- Notifications are coalesced into a macrotask: React Query and fetch callbacks
  can fire while React is rendering another component, and a synchronous
  external-store notify would warn "Cannot update a component while rendering
  a different component".

Hooks in `src/api/useApiMonitor.ts`:

| Hook | Returns |
| --- | --- |
| `useApiMonitor()` | `requests`, `endpoints`, per-cause totals, `overflow`, `version`, `startedAt` |
| `useQueryCache()` | one row per cached query (key, fresh/stale/loading/error, fetch status, observers, updated at) |
| `useFixtureManifest(enabled?)` | manifest summary + `reload()` |

Both hooks publish through an external store (a version counter), for the same
reason. `useQueryCache` subscribes only to cache events that can change a row
(`added`, `removed`, `updated`, `observerAdded`, `observerRemoved`) and compares
a row signature before notifying. React Query emits `observerResultsUpdated`
from `observer.setOptions()` on every mount/re-render, so reacting to it made a
`startTransition` route change (leaving `/monitor`) restart itself until React's
transition lane expired — a ~5 s stall on the way to `/dashboard`.

`src/api/fixtures.ts` loads `/mock-api/manifest.json` (memoized, never throws)
and can verify coverage: `verifyFixtureFiles(manifest, onProgress, signal)`
HEAD-checks every referenced file with 10 concurrent requests and returns the
missing ones. The optional `signal` stops the sweep early — `/monitor` aborts it
on unmount and when "← Back to app" is clicked.

## `/monitor`

Reachable from the floating badge, which appears when the URL has `?debug=1`
and then stays for the tab session (`sessionStorage: neo.debug.badge`). The page
is a normal react-router route, so navigating back to the app keeps the
TanStack Query cache intact.

- KPI tiles: total requests, endpoints, errors (with the HTTP/network split), aborted,
  fixture misses, p50, p95. The health badge reads `No checks run yet` until at
  least one request has completed — an empty log is never "Healthy" — and
  cancellations alone do not make it green either.
- **Endpoints** — per-endpoint aggregates incl. p50/p95, min/max, last status,
  last error (cause badge + message) and last activity.
- **Recent requests** — bounded log, newest first: `#`, time, method, URL,
  fixture, status, cause, error message, duration.
- **Query cache** — cached queries with fresh/stale/loading/error state.
- **Fixtures** — manifest count/size/load time, request→file table, reload, and
  `Verify files` (reports how many of the referenced fixture files are served).
- **Coverage gaps** — endpoints with a fixture miss or a failed request, split by
  cause (misses, HTTP errors, network errors, aborts) with the last error text.
- A filter box narrows all tables by path, URL, fixture key or file.
- `Reset` clears the store and the persisted copy.

## Adding or fixing an endpoint

1. Capture the response into `neotrack_offline/_backend-data/` (never edit it).
2. Re-run `npm run mock:api` (local) or `npm run mock:safe` (shareable).
3. Call the endpoint from a hook in `src/api/data.ts` / `queries.ts` via
   `apiDataSafe`; add a matching entry to `FALLBACKS` if the shape is new.
4. Load the page, open `/monitor`, confirm the endpoint shows `200`, `MISS 0`,
   and that `Verify files` reports every file served.
5. If the page renders but looks wrong, compare the fixture against the UI:
   `MISS > 0` means no capture; `Errors > 0` means a non-2xx/network failure.

## Switch-over checklist (mock → real backend)

1. Put `VITE_API_BASE` (and `VITE_API_TOKEN` if needed) in `.env.local`.
2. `npm run dev` — the console prints `[api] VITE_API_BASE is set (…); using the
   real backend.` and MSW is skipped.
3. Walk every route with `/monitor` open: `Fixture` column should read
   `live-backend`, statuses 2xx, `Fixture misses` 0.
4. 401/403 means the token is missing, expired, or the backend needs a cookie.
5. Compare payload shapes with the captured fixtures and update
   `src/api/types.ts` (and `FALLBACKS`) where the live API differs.
6. Watch the **Query cache** tab: a permanently `error` row is the query that
   needs attention; pages will show empty states rather than blank screens.
7. `npx tsc --noEmit` and `npm run build` must pass.
8. Never ship a build whose `public/mock-api/` still contains real PII.

## PII

`neotrack_offline/_backend-data/` and a fresh `public/mock-api/` capture contain
real names, phone numbers, RFID tags, admission numbers and vehicle tracker ids.
They are gitignored in the private source repository. Do not commit them, do not
publish a build produced from `mock:api`, and do not copy captured records into
source files. The snapshot committed in this public repository is redacted:
person/route/stop/vehicle names are stable pseudonyms, phones, emails, admission
numbers, RFID/UHF ids and addresses are masked, the institute name is replaced,
and every latitude/longitude is translated by one fixed offset. A handful of
single-id constants already exist in the UI (e.g. `DEFAULT_USER_ID` in
`src/api/queries.ts` and the demo ids on the detail pages); they are placeholders
that keep the mock routes resolvable — don't add more, and don't add bulk data.
