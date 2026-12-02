# Neo Track — React + TypeScript rewrite

A component-by-component rewrite of the captured Neo Track fleet dashboard
(`../neotrack_offline`, which is read-only reference material). The goal is
**visual parity** with the original build plus real, working interactions —
not screenshots of it.

- 18 routes, all backed by real React components
- Every card action (18 detail dialogs), tab, filter, pager, wizard and header
  overlay is clickable
- Data comes from the API the original site called; in development it is
  answered from captured fixtures by MSW
- A built-in API monitor at `/monitor` shows every request, its fixture match,
  latency percentiles and coverage gaps

## Quick start

```powershell
npm install
npm run dev          # http://localhost:5173
```

No environment variables are needed for the default (mock) mode.

```powershell
npm run typecheck    # tsc --noEmit
npm run build        # typecheck + production bundle
```

## Routes

| Route | Page |
| --- | --- |
| `/dashboard` | KPI cards, charts, dialogs |
| `/live` | Live map, trips, history |
| `/vehicles`, `/vehicles/:id/view/vehicle-details` | Vehicle list + detail tabs |
| `/drivers` | Driver list |
| `/users`, `/users/:id/view/user-details` | User list + detail |
| `/routeplan`, `/routeplan/view-on-map` | Route planning + map view |
| `/reports` | Report tabs |
| `/expensereports` | Expense reports |
| `/operations`, `/operations/temp-vehicle-assign`, `/operations/disable-tracking`, `/operations/announcements` | Operations |
| `/fleet` | Fleet settings |
| `/deviationsettings` | Deviation thresholds |
| `/monitor` | API monitor (outside the app shell) |

## Data layer

`src/api/client.ts` is the only place that talks to the network.

- **Mock mode** (default): `VITE_API_BASE` unset → relative `/api/*` requests
  are intercepted by MSW and answered from `public/mock-api/data/`, indexed by
  `public/mock-api/manifest.json`. This is a *captured* backend: request paths
  are matched exactly, query strings are ignored.
- **Live mode**: set `VITE_API_BASE` (and optionally `VITE_API_TOKEN`) in
  `.env.local`; mocking is skipped and the real backend is called.
- **Maps**: `/routeplan/view-on-map` and `/live` load the Google Maps SDK with
  `VITE_GOOGLE_MAPS_API_KEY`. No key is committed; when it is unset both pages
  say so on screen rather than showing an empty frame.

See `docs/BACKEND.md` for the capture → fixture pipeline and the switch-over
checklist.

> **PII:** the fixtures were captured from a real tenant. The copy committed
> here is **redacted**: person, route, stop and vehicle names are replaced with
> stable pseudonyms, phone numbers, emails, admission numbers, RFID/UHF ids and
> addresses are masked, the institute name is replaced, and every latitude and
> longitude is translated by one fixed offset so route and trail shapes survive
> while the real locations do not. Structure, row counts and totals are
> untouched, so every screen renders as the QA report measures it.
>
> The unredacted capture stays out of this repository. If you add fixtures,
> follow the same rules: never commit real names, contact details or exact
> coordinates.

## API monitoring

Every request is recorded into a browser-wide singleton
(`src/api/monitor.ts`, persisted in `sessionStorage`) and rendered at
`/monitor`: per-endpoint hit/error/miss counts, p50/p95 latency, recent request
log, query-cache view and a list of fixtures that were requested but never
captured. Reset clears both memory and `sessionStorage`.

The instrumentation lives only in the API client, so no page component knows
about it.

## Parity verification

Each page is compared against the original build with the same procedure:

1. Render both at 1440 × 900 in Microsoft Edge, full page.
2. Diff per-pixel at an RGB distance threshold of 24.
3. Report the differing-pixel percentage, the offending horizontal bands and
   the `documentElement.scrollHeight` of both sides. A page is "done" below
   0.05 % differing pixels with identical heights; the remaining allowance is
   font antialiasing only.

The app pins the same charting stack as the original — ApexCharts 3.54.1 with
`react-apexcharts` 1.4.1 — so chart geometry and legend rasterisation match
(see `docs/APEX-V3-MIGRATION.md`).

Current per-page numbers: `docs/STATUS.md`. Method and hard rules:
`docs/PARITY_PLAYBOOK.md`. Stream ownership: `docs/ROSTER.md`. Functional QA:
`docs/QA-REPORT.md`.

## Layout

```
src/
  api/          fetch client, hooks, types, monitor singleton, fixtures helpers
  app/          AppShell (sidebar + header), header overlays, query client
  components/   NeoCard, NeoTable, NeoSearch, NeoPageTitle, ListPage
  pages/        one file per route (+ operations/)
  monitoring/   DebugBadge (the ?debug=1 entry point to /monitor)
  mocks/        MSW handlers
  data/         static content copied from the original build
public/
  api fixtures, icons, images, fonts, compiled CSS from the original build
```

The original compiled Tailwind CSS is reused as-is for fidelity; layout
geometry and colours that Tailwind's arbitrary-value classes would normally
express are set with inline styles.
