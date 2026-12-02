# Agent Roster — one owner per file

Coordinators: the parent agent owns the dashboard and dispatches work.
Never edit a file owned by another stream. Put cross-stream needs in
`docs/HANDOFF.md` (append only).

| # | Stream | Owns (exclusive write) | Target |
| --- | --- | --- | --- |
| 1 | live-map | `src/pages/live/**`, `src/pages/LiveMapPage.tsx`, `public/images/maps/**` | live ≤ 0.60 % |
| 2 | expenses-users | `src/pages/ExpensesPage.tsx`, `src/pages/UsersPage.tsx`, `src/pages/UserDetailPage.tsx`, `src/components/expense*` | expensereports ≤ 0.20, users ≤ 0.10 |
| 3 | routeplan | `src/pages/RoutePlanPage.tsx`, `src/pages/routeplan/**` | ≤ 0.10 % |
| 4 | viewmap | `src/pages/ViewMapPage.tsx`, `src/pages/viewmap/**` | ≤ 0.08 % |
| 5 | reports | `src/pages/ReportsPage.tsx`, `src/pages/reports/**` | ≤ 0.10 % |
| 6 | list-pages | `src/pages/VehiclesPage.tsx`, `VehicleDetailPage.tsx`, `DriversPage.tsx`, `FleetPage.tsx` | each ≤ 0.06 % |
| 7 | chrome-motion | `src/app/AppShell.tsx`, `src/app/HeaderOverlays.tsx`, `src/index.css`, `src/app/nav*` | chrome ≤ 0.02 %, interactions real |
| 8 | operations | `src/pages/operations/**`, `src/pages/Operations*.tsx` | keep 0.00 %, interactions real |
| 9 | qa-functional | `docs/QA-REPORT.md` only (read-only everywhere else) | 18/18 routes, 0 console errors |
| 10 | backend-monitor | `src/api/**`, `src/pages/MonitorPage.tsx`, `docs/BACKEND.md` | working monitoring, no visual regression |
| — | dashboard | `src/pages/DashboardPage.tsx` (+ its local components) | ≤ 0.10 % |

Shared files (`src/components/NeoTable.tsx`, `NeoSearch.tsx`, `NeoCard.tsx`,
`NeoPageTitle.tsx`): request changes via `docs/HANDOFF.md`, owner is the
coordinator.

## Dispatch policy — waves of 5

- At most **5 streams run at a time** (owner directive).
- Wave 1 (parity): live-map, routeplan, viewmap, reports, list-pages.
- Wave 2 (finish/verify): chrome-motion, operations, qa-functional,
  backend-monitor, apex-probe.
- Only when a wave-1 stream reports is the next wave-2 stream resumed; when a
  wave-2 stream reports, any leftover bands spawn a new agent with the same
  file ownership.
- When a stream reports done, the coordinator re-checks its diff and either
  accepts it or sends a follow-up to the **same** session. A finished agent is
  never left idle if another stream is behind: the coordinator hands it
  leftover bands from a lagging page **only** when that page's owner has
  finished, so file ownership never overlaps.
- If a stream stalls > 15 min with no file changes, the coordinator splits its
  remaining bands into a new session with the same ownership.
