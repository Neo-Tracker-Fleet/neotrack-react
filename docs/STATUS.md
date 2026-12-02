# Parity status (living doc — coordinator writes only)

Edge (`channel="msedge"`), 1440×900, full page, threshold 24. `scrollH` must
match. "Done" = ≤0.05 %, acceptable only when the remainder is proven AA.

Sweep after the **ApexCharts 3.54.1** swap (`docs/APEX-V3-MIGRATION.md`):

| page | pct | scrollH | owner | state |
| --- | --- | --- | --- | --- |
| dashboard | **0.014 %** | 2033/2033 | dashboard-dialogs | accepted at rest; v3 removed the 756 px legend band. 16 px left (two 8 px runs at y=955/967) |
| live | **0.118 %** | 900/900 | live-page | map snapshot recaptured (was 0.424 %); see below. Trips 0.275 %, History 0.005 % |
| vehicles | **0.019 %** | 908/908 | list-pages | accepted; one toolbar band (151 px) left |
| vehicle-detail | **0.000 %** | 900/900 | list-pages | accepted |
| drivers | **0.002 %** | 908/908 | list-pages | accepted; single pager-text band |
| users | **0.007 %** | 908/908 | expenses-users | accepted; the 1001 px header-AA block is gone (see below) |
| user-detail | **0.000 %** | 900/900 | expenses-users | accepted |
| routeplan | **0.006 %** | 1223/1223 | routeplan | accepted (8 px pager glyph AA) |
| viewmap | **0.006 %** | 921/921 | viewmap | accepted |
| reports | **0.000 %** | 2310/2310 | reports | accepted; detail view in progress |
| expensereports | **0.022 %** | 1415/1415 | expenses-users | accepted; v3 removed the 1078 px baseline + 980 px legend bands |
| operations | **0.001 %** | 900/900 | operations | **accepted**; 79/79 interaction checks pass |
| operations/temp-vehicle-assign | **1.083 %** | 900/900 | operations | **accepted, intentional**: the reference's dead backend renders `No Vehicles Found`; ours lists the 5 fixture vehicles (real flow, wizard click-through works) |
| operations/disable-tracking | **0.065 %** | 917/917 | operations | **accepted, time-dependent**: only band is the default Date Range, `11/30–12/6` in the capture vs `12/1–12/7` today |
| operations/announcements | **0.000 %** | 928/928 | operations | **accepted**; class-filter dialog, submit |
| fleet | **0.019 %** | 900/900 | list-pages | accepted; three repeated label bands (63/63/68 px) |
| deviationsettings | **0.000 %** | 900/900 | — | accepted |

## ApexCharts v3 — applied

`apexcharts@3.54.1` + `react-apexcharts@1.4.1`, `node_modules/.vite` cleared,
dev server restarted. No chart option changed; the expense donut `offsetY`
(-5.5) still lands correctly under v3.

## Table header AA — solved (was: 0.118 % on `users`)

`NeoTable` renders `<th>` with `position: sticky`, which Chromium promotes into
its own composited layer, and a composited layer gets **grayscale** AA. The
reference's ag-Grid header lives in a separate non-scrolling viewport and keeps
subpixel (LCD) AA.

The fix is one declaration, not a restructure: `translateZ(0)` on the header
cell forces the layer explicitly, and the glyphs are then rasterised with the
same subpixel coverage as the reference. `will-change`, `isolation`,
`scrollbar-width`, `overflow`, opts of the scroller and `opacity` on the `th`
background were all measured and are inert; keeping `<th>` sticky is required
for the pinned-column header on a grid that really does scroll sideways.

| page | before | after |
| --- | --- | --- |
| users | 0.118 % | **0.007 %** |
| drivers | 0.030 % | **0.002 %** |
| vehicles | 0.027 % | 0.019 % |
| fleet | 0.019 % | 0.019 % |
| routeplan | 0.012 % | 0.006 % |

The same run also fixed the shared pager: `letterSpacing: '0.002px'` on the
panel (the reference's run sits on the fractional-advance grid) and `opacity:
0.5` on the disabled arrow `<svg>` (ag-Grid stacks button 0.5 × icon 0.5 =
0.25, which is what the reference actually rasterises).

## Live map snapshot — recaptured (0.456 % → 0.118 %)

The map is a captured raster by design (the offline reference build does the
same). The old `clean-live.png` was 964×777 — one column short of the 964.8125 px
map box, and captured at a moment when Google had placed several POI labels
differently, which cost 0.708 % of the map area.

The reference is **deterministic**: three fresh loads of `/live.html` at 1440×900
diffed **0–1 px** against each other, so exactness is achievable. The snapshot is
now a 965×777 crop `(475,117)-(1440,894)` of a full-page Edge screenshot of the
reference taken with only the two floating cards hidden (`Show All Vehicle`
`[872,125,1043,167]`, `Fleet Overview` `[1212,121,1432,169]`; walk up from the
leaf span until `position: absolute`, then `visibility: hidden`). A cross-
correlation over ±6 px confirmed the raster is aligned at offset (0,0), so the
residual is not a shift.

What is left on `/live` (0.118 %) is not map data: it is AA polarity on the
`Show All Vehicle` label (the reference chip paints ClearType, ours grayscale —
the reference renders the chips in an opaque-white sibling layer *outside*
`.gm-style`, ours inside it above the `<img>`), sub-pixel placement of the
`On Trip / Completed / Not In Trip` rail labels, and the `Maps` tab run. One
stream is on it.

## Dashboard modals — biggest remaining fidelity gap (in progress)

At rest the page is pixel-perfect, but every counter opens the wrong dialog.
Reference: HeroUI modal **1024×892 at x=208 y=4**, title + right-aligned tab
strip (`All / Active Policies / Expired Policies / No Data`) + search with a
`clear input` button + `Total Data : 2` + pager `1 to 2 of 2. Page 1 of 1` + a
real table (`Vehicle | Institute | RegNo | Valid Upto | Document Number | Issuer
Name | Status`). Ours: a 760×208 generic "Details" table with different columns
and no rows — **74.4 %** of the viewport differs. A dedicated stream is
rebuilding all 18 dialogs.

## Coordinator work (no page owner touched)

- **Dashboard**: every counter is a real opener (SummaryStat / RingStat via
  `CardActionContext`). 27/27 controls open+close, 18 distinct dialogs.
- **Router**: v7 future flags → the 2 dev warnings per route are gone.
- **Favicon**: linked → `/images/logo.svg`; the `/favicon.ico` 404 is gone.
- **API monitor**: rewired to `@/api/monitor` via `useApiMonitor`; p50/p95,
  Fixtures tab (564 files / 2.91 MB, verify 564/564), Coverage gaps, filter.
  DebugBadge persists `?debug=1`; "Back to app" is an SPA `<Link>`.
- **Legacy monitor removed**: `src/monitoring/store.ts` and `useMonitor.ts`
  deleted after the rewrite; `src/monitoring/` now holds only `DebugBadge.tsx`.
- **Parity harness**: `tools/parity/compare.py` (+ README, requirements).
  Edge-only, prints pct/scrollH/bands, writes `summary.json`.
- **ApexCharts v3** migration applied and re-swept.
- Verified interactions: users filter popover + Add User modal, expenses
  group-by/date selects, routeplan column filter (Apply/Clear, "R01" → 2 rows)
  + View On Map navigation, live tabs/chips + search, deviation sliders + Save
  toast, reports search/tabs/wheel-expand.

## Pending, by stream

- **dashboard-dialogs**: 18 counter modals to reference geometry/content.
- **overlay-parity**: `/users` filter popover + Add User modal, vehicle-detail 5
  tabs, user-detail tabs/modals.
- **reports**: report-detail screen behind card click.
- **chrome-motion**: header overlays + transition timings.
- **qa-functional**: interaction suite across 18 routes.
- **operations history dialog — done**: `OperationHistoryModal` went 0.0779 % →
  **0.0111 %** (no diff band above 3 px/row). What was actually wrong, all in
  `src/pages/operations/operations-ui.tsx`:
  - the reference masks carry `<style>* { vector-effect: non-scaling-stroke }</style>`
    (added to `agGlyph` and a new `FILTER_GLYPH`; `FilterGlyph` is now a masked
    `<span>`, not an `<svg>`);
  - the header needs the 2×14.4 px `rgba(24,29,31,0.15)` resize grip per column;
  - the title icon is `alignSelf: flex-start`; the grid is `borderRadius: 8`
    (ag-root-wrapper's radius shows at the bottom corners because the paging
    panel does not cover them — 6 left 12 px of corner diff);
  - the page-size picker insets its value 8 px, not 9 (button x810.98,
    value x819.98, caret x835.98 — 1 px of it was 94 px of text diff);
  - `PAGER_TEXT` letter-spacing for the run.
- **shared components (coordinator)**: pager text AA — the chevron glyphs were
  proven already identical (replacing our inline `<svg>` with the reference's
  exact `mask-image` data URI changed **0 pixels** on both `/users` and
  `/vehicles`), so no win is available there. The remaining `/vehicles` band
  (151 px) is the `NeoSearch` empty-state run: glyph origins match, but the
  native `placeholder` rasterises ~1/3 px off and `letter-spacing` on the
  `<input>` has no effect on it (measured) — one stream is trying a hand-rendered
  span instead, revert-if-not-better.
