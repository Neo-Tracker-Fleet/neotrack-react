import { useEffect } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClient } from './app/queryClient'
import { AppShell } from './app/AppShell'
import LivePage from './pages/LivePage'
import DashboardPage from './pages/DashboardPage'
import VehiclesPage from './pages/VehiclesPage'
import UsersPage from './pages/UsersPage'
import DriversPage from './pages/DriversPage'
import RoutePlanPage from './pages/RoutePlanPage'
import ReportsPage from './pages/ReportsPage'
import ExpensesPage from './pages/ExpensesPage'
import OperationsPage from './pages/OperationsPage'
import TempVehicleAssignPage from './pages/operations/TempVehicleAssignPage'
import DisableTrackingPage from './pages/operations/DisableTrackingPage'
import AnnouncementsPage from './pages/operations/AnnouncementsPage'
import ExpenseSettingsPage from './pages/ExpenseSettingsPage'
import DeviationSettingsPage from './pages/DeviationSettingsPage'
import ViewMapPage from './pages/ViewMapPage'
import VehicleDetailPage from './pages/VehicleDetailPage'
import UserDetailPage from './pages/UserDetailPage'
import MonitorPage from './pages/MonitorPage'
import NotFoundPage from './pages/NotFoundPage'
import { DebugBadge } from './monitoring/DebugBadge'
import { ModalBackgroundInert } from './app/ModalBackgroundInert'
import { guarded } from './RouteErrorBoundary'

/**
 * Document titles. Every route previously reported the same `Neo Track`, so
 * browser tabs and screen readers could not tell pages apart.
 */
const ROUTE_TITLES: Array<[RegExp, string]> = [
  [/^\/dashboard\/?$/, 'Dashboard'],
  [/^\/live\/?$/, 'Live'],
  [/^\/vehicles\/[^/]+\/view\/vehicle-details\/?$/, 'Vehicle Details'],
  [/^\/vehicles\/?$/, 'Vehicles'],
  [/^\/drivers\/?$/, 'Drivers'],
  [/^\/users\/[^/]+\/view\/user-details\/?$/, 'User Details'],
  [/^\/users\/?$/, 'Users'],
  [/^\/routeplan\/view-on-map\/?$/, 'Route Plan — View on Map'],
  [/^\/routeplan\/?$/, 'Routes Plan'],
  [/^\/reports\/?$/, 'Reports'],
  [/^\/expensereports\/?$/, 'Expense Reports'],
  [/^\/operations\/temp-vehicle-assign\/?$/, 'Temporary Vehicle Assignment'],
  [/^\/operations\/disable-tracking\/?$/, 'Disable Tracking'],
  [/^\/operations\/announcements\/?$/, 'Announcements'],
  [/^\/operations\/?$/, 'Operations'],
  [/^\/fleet\/?$/, 'Fleet Settings'],
  [/^\/deviationsettings\/?$/, 'Deviation Settings'],
  [/^\/monitor\/?$/, 'Monitor'],
]

/** Detail screens use the reference's middot separator, lists use a pipe. */
const MIDDOT_TITLE =
  /^\/(?:vehicles\/[^/]+\/view\/vehicle-details|users\/[^/]+\/view\/user-details|deviationsettings|fleet)\/?$/

function titleFor(pathname: string): string {
  const match = ROUTE_TITLES.find(([pattern]) => pattern.test(pathname))
  if (!match) return 'Page Not Found | Neo Track'
  return `${match[1]} ${MIDDOT_TITLE.test(pathname) ? '·' : '|'} Neo Track`
}

function RouteTitle() {
  const { pathname } = useLocation()

  useEffect(() => {
    document.title = titleFor(pathname)
  }, [pathname])

  return null
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <RouteTitle />
        <ModalBackgroundInert />
        <Routes>
          <Route element={<AppShell />}>
            <Route index element={<Navigate to="/dashboard" replace />} />
            <Route path="live" element={guarded(<LivePage />)} />
            <Route path="dashboard" element={guarded(<DashboardPage />)} />
            <Route path="vehicles" element={guarded(<VehiclesPage />)} />
            <Route path="vehicles/:id/view/vehicle-details" element={guarded(<VehicleDetailPage />)} />
            <Route path="drivers" element={guarded(<DriversPage />)} />
            <Route path="users" element={guarded(<UsersPage />)} />
            <Route path="users/:id/view/user-details" element={guarded(<UserDetailPage />)} />
            <Route path="routeplan" element={guarded(<RoutePlanPage />)} />
            <Route path="routeplan/view-on-map" element={guarded(<ViewMapPage />)} />
            <Route path="reports" element={guarded(<ReportsPage />)} />
            <Route path="expensereports" element={guarded(<ExpensesPage />)} />
            <Route path="operations" element={guarded(<OperationsPage />)} />
            <Route path="operations/temp-vehicle-assign" element={guarded(<TempVehicleAssignPage />)} />
            <Route path="operations/disable-tracking" element={guarded(<DisableTrackingPage />)} />
            <Route path="operations/announcements" element={guarded(<AnnouncementsPage />)} />
            <Route path="fleet" element={guarded(<ExpenseSettingsPage />)} />
            <Route path="deviationsettings" element={guarded(<DeviationSettingsPage />)} />
            <Route path="*" element={guarded(<NotFoundPage />)} />
          </Route>
          <Route path="monitor" element={guarded(<MonitorPage />)} />
        </Routes>
        {/* Floating /monitor entry point — only visible with ?debug=1. */}
        <DebugBadge />
      </BrowserRouter>
    </QueryClientProvider>
  )
}