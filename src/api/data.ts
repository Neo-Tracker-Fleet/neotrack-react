import { useQuery } from '@tanstack/react-query'
import { apiDataSafe } from './fallbacks'
import { DEFAULT_INSTITUTE_ID, DEFAULT_USER_ID } from './queries'

export interface VehicleRow {
  vehicleName: string
  model?: string
  category?: string
  shortName?: string
  vehicleId: string
  fuelType?: string
  seatingCapacity?: string
  registrationNumber?: string
  driver?: string
  mappedUserCount?: number
  updatedDt?: number
  [key: string]: unknown
}

export interface VehiclesPayload {
  vehicles: VehicleRow[]
}

export function useVehicles() {
  return useQuery({
    queryKey: ['vehicles', 'list'],
    queryFn: () => apiDataSafe<VehiclesPayload>(`/api/vehicles/list?userId=${DEFAULT_USER_ID}`),
  })
}

export interface UserRow {
  userId: string
  name?: string
  userName?: string
  userType?: string
  userRole?: string
  parentName?: string
  className?: string
  sectionName?: string
  admissionNo?: string
  phone?: string
  gender?: string
  pickup?: Array<{ name?: string; trackerid?: string }>
  drop?: Array<{ name?: string; trackerid?: string }>
  transport?: number
  [key: string]: unknown
}

export interface UsersPayload {
  users: UserRow[]
  columns?: unknown[]
}

export function useUsers() {
  return useQuery({
    queryKey: ['users', 'list'],
    queryFn: () => apiDataSafe<UsersPayload>('/api/users/list', { method: 'POST' }),
  })
}

export interface RouteRow {
  routeId: string
  routeName: string
  vehicleName?: string
  users?: number
  stops?: number
  totalDistance?: number
  startTime?: number
  endTime?: number
  tripType?: number
  activeOnDays?: string
  [key: string]: unknown
}

export interface RoutesPayload {
  summary?: {
    pickup?: { routes?: number; boardingPoints?: number; studentMapped?: number }
    drop?: { routes?: number; boardingPoints?: number; studentMapped?: number }
    routeEfficiency?: { routeDistanceEfficiency?: number; avgTimeEfficiency?: number }
  }
  reportData: RouteRow[]
}

export function useRoutes() {
  return useQuery({
    queryKey: ['routes', 'list'],
    queryFn: () => apiDataSafe<RoutesPayload>('/api/routes/list'),
  })
}

export interface ExpenseTrend {
  date: number
  totalExpense: number
  fuelExpense: number
  maintenanceExpense: number
  miscExpense: number
}

export interface ExpensePayload {
  reportData?: {
    summary?: {
      totalExpense?: number
      fuelExpense?: number
      maintenanceExpense?: number
      miscExpense?: number
    }
    trends?: ExpenseTrend[]
  }
}

export function useExpenseSummary() {
  return useQuery({
    queryKey: ['expense', 'summary'],
    queryFn: () =>
      apiDataSafe<ExpensePayload>(`/api/fleet/expense/summary?loginUserId=${DEFAULT_USER_ID}`, {
        method: 'POST',
      }),
  })
}

export interface ExpenseSettingsPayload {
  vendors?: Array<{ id: string; name?: string }>
  fuelStations?: Array<{ id: string; name?: string }>
  repairExpenseTypes?: Array<{ id: string; name?: string }>
  otherExpenseTypes?: Array<{ id: string; name?: string }>
}

export function useExpenseSettings() {
  return useQuery({
    queryKey: ['expense', 'settings'],
    queryFn: () => apiDataSafe<ExpenseSettingsPayload>(`/api/expense/settings/list?loginUserId=${DEFAULT_USER_ID}`),
  })
}

export interface ReportCard {
  name?: string
  category?: string
  opted?: boolean
}

export function useReportProperties() {
  return useQuery({
    queryKey: ['reports', 'properties'],
    queryFn: () => apiDataSafe<{ reportCards?: ReportCard[] }>(`/api/reports/properties?instituteId=${DEFAULT_INSTITUTE_ID}`),
  })
}

/* ------------------------------------------------------------------ *
 * Additional captured endpoints. These wire the exact fixture URLs in
 * public/mock-api/manifest.json so pages can render real captured data
 * instead of hard-coded placeholders.
 * ------------------------------------------------------------------ */

/** Report-style payload: `{ reportData: [...], columns: [...] }`. */
export interface ReportTablePayload<T = Record<string, unknown>> {
  reportData?: T[]
  columns?: Array<{ uid?: string; name?: string; type?: string }>
}

export interface OperatorPayload {
  operators?: Array<Record<string, unknown>>
  categories?: Array<{ categoryId?: number; categoryName?: string }>
}

/** `GET /api/operators?instituteId=…` — operator + vehicle category taxonomy. */
export function useOperators() {
  return useQuery({
    queryKey: ['operators', DEFAULT_INSTITUTE_ID],
    queryFn: () => apiDataSafe<OperatorPayload>(`/api/operators?instituteId=${DEFAULT_INSTITUTE_ID}`),
  })
}

/** `POST /api/drivers/list` — driver directory. */
export function useDrivers() {
  return useQuery({
    queryKey: ['drivers', 'list'],
    queryFn: () => apiDataSafe<ReportTablePayload & Record<string, unknown>>('/api/drivers/list', {
      method: 'POST',
    }),
  })
}

export interface TripRow {
  tripStart?: number
  tripEnd?: number
  status?: number
  routeId?: number
  routeName?: string
  tripType?: number
}

export interface TripsPayload {
  vehicles?: Array<{
    vehicleName?: string
    totalTrips?: number
    completedTrips?: number
    trips?: TripRow[]
  }>
}

/** `GET /api/trips?userId=…&instituteId=…` — per-vehicle trip timeline. */
export function useTrips() {
  return useQuery({
    queryKey: ['trips', DEFAULT_USER_ID],
    queryFn: () =>
      apiDataSafe<TripsPayload>(`/api/trips?userId=${DEFAULT_USER_ID}&instituteId=${DEFAULT_INSTITUTE_ID}`),
  })
}

export interface FuelSummaryPayload {
  fuelSensorSummary?: {
    fuelOpted?: boolean
    fuelRefilling?: { totalLitres?: number; totalVehicles?: number; affectedVehicles?: number }
    lowFuel?: { totalVehicles?: number; lowFuelVehicles?: number; fuelLimit?: number }
    fuelDrop?: { totalLitres?: number; totalVehicles?: number; affectedVehicles?: number }
  }
}

/** `POST /api/fuel/summary` — fuel sensor rollup. */
export function useFuelSummary() {
  return useQuery({
    queryKey: ['fuel', 'summary'],
    queryFn: () => apiDataSafe<FuelSummaryPayload>('/api/fuel/summary', { method: 'POST' }),
  })
}

/** `POST /api/operation/history` — audit log of institute operations. */
export function useOperationHistory() {
  return useQuery({
    queryKey: ['operation', 'history'],
    queryFn: () => apiDataSafe<ReportTablePayload>('/api/operation/history', { method: 'POST' }),
  })
}

/** `POST /api/announcements` — institute announcements. */
export function useAnnouncements() {
  return useQuery({
    queryKey: ['announcements'],
    queryFn: () => apiDataSafe<Record<string, unknown>>('/api/announcements', { method: 'POST' }),
  })
}

/** `GET /api/deactivate/tracker/list` — temporarily deactivated trackers. */
export function useDeactivatedTrackers() {
  return useQuery({
    queryKey: ['deactivate', 'tracker', 'list'],
    queryFn: () => apiDataSafe<ReportTablePayload>('/api/deactivate/tracker/list'),
  })
}

export interface MappedDetailsPayload {
  userDetails?: string[]
  vehicleDetails?: string[]
}

/** `POST /api/mappedDetails` — name lists for filter dropdowns. */
export function useMappedDetails() {
  return useQuery({
    queryKey: ['mapped', 'details'],
    queryFn: () => apiDataSafe<MappedDetailsPayload>('/api/mappedDetails', { method: 'POST' }),
  })
}

/** `GET /api/credits` — route-plan credit balance. */
export function useCredits() {
  return useQuery({
    queryKey: ['credits'],
    queryFn: () => apiDataSafe<{ credits?: number }>('/api/credits'),
  })
}

export interface DocumentSummaryRow {
  regNo?: string
  vehicleName?: string
  trackerId?: string
  validUpto?: number
  documentNumber?: string
  issuerName?: string
  status?: number
  updatedDt?: number
  [key: string]: unknown
}

/** `POST /api/insurance/summary` — insurance documents per vehicle. */
export function useInsuranceSummary() {
  return useQuery({
    queryKey: ['documents', 'insurance'],
    queryFn: () => apiDataSafe<ReportTablePayload<DocumentSummaryRow>>('/api/insurance/summary', {
      method: 'POST',
    }),
  })
}

/** `POST /api/pollution/summary` — pollution-control documents per vehicle. */
export function usePollutionSummary() {
  return useQuery({
    queryKey: ['documents', 'pollution'],
    queryFn: () => apiDataSafe<ReportTablePayload<DocumentSummaryRow>>('/api/pollution/summary', {
      method: 'POST',
    }),
  })
}

/** `POST /api/permit/summary` — permits per vehicle. */
export function usePermitSummary() {
  return useQuery({
    queryKey: ['documents', 'permit'],
    queryFn: () => apiDataSafe<ReportTablePayload<DocumentSummaryRow>>('/api/permit/summary', {
      method: 'POST',
    }),
  })
}

/** One sampled point of the reference route polyline (`refRouteDetails`). */
export interface RouteReferencePoint {
  lat?: number
  lon?: number
  ti?: number
}

export interface RouteReferenceBoarding {
  lat?: number
  lon?: number
  type?: number
  bpId?: number
  bpName?: string
  bpTime?: number
  users?: Array<Record<string, unknown>>
}

/** `POST /api/route/reference` — boardings + users for the route-plan map. */
export function useRouteReference() {
  return useQuery({
    queryKey: ['route', 'reference'],
    queryFn: () =>
      apiDataSafe<{ userBoardings?: RouteReferenceBoarding[]; refRouteDetails?: RouteReferencePoint[] }>(
        '/api/route/reference',
        {
          method: 'POST',
        },
      ),
  })
}

export interface RoutePlanCreditOverviewPayload {
  summary?: {
    usageBreakDowns?: Array<{ name?: string; usage?: number }>
    creditOverview?: { usedCredits?: number; remaining?: number }
  }
  reportData?: unknown[]
}

/** `POST /api/routePlans/credit/overview` — route-plan credit usage. */
export function useRoutePlanCreditOverview() {
  return useQuery({
    queryKey: ['routePlans', 'credit', 'overview'],
    queryFn: () => apiDataSafe<RoutePlanCreditOverviewPayload>('/api/routePlans/credit/overview', {
      method: 'POST',
    }),
  })
}

/** `GET /api/routePlans/list` — saved route plans. */
export function useRoutePlans() {
  return useQuery({
    queryKey: ['routePlans', 'list'],
    queryFn: () => apiDataSafe<ReportTablePayload>('/api/routePlans/list'),
  })
}

/** `POST /api/attendance/inconsistency/detailView` — attendance mismatches. */
export function useAttendanceInconsistency() {
  return useQuery({
    queryKey: ['attendance', 'inconsistency'],
    queryFn: () =>
      apiDataSafe<ReportTablePayload>('/api/attendance/inconsistency/detailView', { method: 'POST' }),
  })
}

/** `POST /api/fleet/allExpenses/dateGrouped?loginUserId=…`. */
export function useExpenseDateGrouped() {
  return useQuery({
    queryKey: ['expense', 'date-grouped'],
    queryFn: () =>
      apiDataSafe<Record<string, unknown>>(
        `/api/fleet/allExpenses/dateGrouped?loginUserId=${DEFAULT_USER_ID}`,
        { method: 'POST' },
      ),
  })
}

/** `POST /api/fleet/allExpenses/vehicleGrouped?loginUserId=…`. */
export function useExpenseVehicleGrouped() {
  return useQuery({
    queryKey: ['expense', 'vehicle-grouped'],
    queryFn: () =>
      apiDataSafe<Record<string, unknown>>(
        `/api/fleet/allExpenses/vehicleGrouped?loginUserId=${DEFAULT_USER_ID}`,
        { method: 'POST' },
      ),
  })
}

export interface UserVehicleRoute {
  routeId?: number
  routeName?: string
  type?: number
  startTime?: number
  endTime?: number
  activeOnDays?: string
  bpId?: number
  bpName?: string
  bpLat?: number
  bpLng?: number
  bpTime?: number
}

export interface UserVehiclesPayload {
  reportData?: Array<{
    id?: string
    name?: string
    clientId?: string
    vehicleTripType?: number
    routes?: UserVehicleRoute[]
  }>
}

/** `GET /api/user/vehiclesWithBps?userId=…` — a user's vehicles + routes + stops. */
export function useUserVehiclesWithBps(userId: string | null) {
  return useQuery({
    queryKey: ['user', 'vehiclesWithBps', userId],
    enabled: Boolean(userId),
    queryFn: () => apiDataSafe<UserVehiclesPayload>(`/api/user/vehiclesWithBps?userId=${userId}`),
  })
}

/** `GET /api/vehicles/read/copy?trackerId=…` — full vehicle record. */
export function useVehicleReadCopy(trackerId: string | null) {
  return useQuery({
    queryKey: ['vehicle', 'read-copy', trackerId],
    enabled: Boolean(trackerId),
    queryFn: () =>
      apiDataSafe<Record<string, unknown>>(`/api/vehicles/read/copy?trackerId=${trackerId}`),
  })
}

/* ------------------------------------------------------------------ *
 * Live page sources. These are the exact endpoints the original Track
 * screen calls when it renders the Trips cards and the History replay.
 * ------------------------------------------------------------------ */

/** One student-on-a-route row from `POST /api/reports/tripanalysis/routePlan/v2`. */
export interface RoutePlanAnalysisRow {
  userId: string
  name: string
  studentClass: string
  admissionNo?: string
  phone?: string
  route: string
  vehicleName: string
  startTime: number
  endTime: number
  tripType: 'Onward' | 'Return' | string
  bpName: string
  bpTime: number
  latitude?: number
  longitude?: number
  bpSeqNum?: number
}

/** `POST /api/reports/tripanalysis/routePlan/v2` — students per route + stop. */
export function useRoutePlanAnalysis() {
  return useQuery({
    queryKey: ['tripanalysis', 'routePlan', 'v2'],
    queryFn: () =>
      apiDataSafe<ReportTablePayload<RoutePlanAnalysisRow>>(
        '/api/reports/tripanalysis/routePlan/v2',
        { method: 'POST' },
      ),
  })
}

/** One trip from `POST /api/reports/trips/v2`. */
export interface TripReportRow {
  date: number
  vehicleName: string
  tripName: string
  tripStartTime: number
  tripEndTime: number
  tripType: number
  tripTypeStr: string
  tripStatus: number
  tripStatusStr: string
  distance: number
  coveredPercentage: number
  bpCount: number
  coveredBpCount: number
}

/** `POST /api/reports/trips/v2` — per-vehicle trip list with stop counts. */
export function useTripReportV2() {
  return useQuery({
    queryKey: ['reports', 'trips', 'v2'],
    queryFn: () =>
      apiDataSafe<ReportTablePayload<TripReportRow>>('/api/reports/trips/v2', { method: 'POST' }),
  })
}

/** One vehicle rollup from `POST /api/playback/history`. */
export interface PlaybackHistoryRow {
  clientId: string
  name: string
  distance: number
  runningTime: number
  event?: Array<{ harshBraking?: number; acceleration?: number; overSpeed?: number }>
}

/** `POST /api/playback/history` — distance + running time per vehicle. */
export function usePlaybackHistory() {
  return useQuery({
    queryKey: ['playback', 'history'],
    queryFn: () =>
      apiDataSafe<ReportTablePayload<PlaybackHistoryRow>>('/api/playback/history', { method: 'POST' }),
  })
}

/** One student swipe rollup from `POST /api/reports/user/rfidSwipes/v2`. */
export interface SwipeRow {
  userId: string
  name: string
  studentClass: string
  studentSection?: string
  status?: string
  onwardPick?: Array<{ swipe: number; location?: string }>
  onwardDrop?: Array<{ swipe: number; location?: string }>
  returnPick?: Array<{ swipe: number; location?: string }>
  returnDrop?: Array<{ swipe: number; location?: string }>
}

/** `POST /api/reports/user/rfidSwipes/v2` — boarding/drop swipe timestamps. */
export function useUserSwipeReport() {
  return useQuery({
    queryKey: ['reports', 'user', 'rfidSwipes', 'v2'],
    queryFn: () =>
      apiDataSafe<ReportTablePayload<SwipeRow>>('/api/reports/user/rfidSwipes/v2', { method: 'POST' }),
  })
}

/* ------------------------------------------------------------------ *
 * Trip detail / timeline. Both are keyed by routeId and power the Trips
 * panel cards: `details` supplies the boarding-point swipe order (which is
 * also the student-list order the vendor prints), `timeline` supplies the
 * per-stop reach times used by the map timeline tab.
 * ------------------------------------------------------------------ */

export interface TripDetailSwipe {
  userId: string
  startSwipe: number
  endSwipe: number
}

export interface TripDetailBp {
  bpId: number
  bpCovered: boolean
  swipes?: TripDetailSwipe[]
}

export interface TripDetailsPayload {
  info?: TripDetailBp[]
}

/** `GET /api/trip/details?routeId=…` — boarding points + per-student swipes. */
export function useTripDetails(routeId: string | number | null | undefined) {
  return useQuery({
    queryKey: ['trip', 'details', String(routeId ?? '')],
    enabled: routeId != null && String(routeId) !== '',
    queryFn: () =>
      apiDataSafe<TripDetailsPayload>(
        `/api/trip/details?routeId=${routeId}&userId=${DEFAULT_USER_ID}&instituteId=${DEFAULT_INSTITUTE_ID}`,
      ),
  })
}

export interface TripTimelineUser {
  name?: string
  swipe?: boolean
  swipedDateTime?: number
}

export interface TripTimelineStop {
  name?: string
  altName?: string
  reachedDateTime?: number
  users?: TripTimelineUser[]
}

/** `GET /api/trip/timeline?routeId=…` — stop-by-stop timeline for one trip. */
export function useTripTimeline(routeId: string | number | null | undefined) {
  return useQuery({
    queryKey: ['trip', 'timeline', String(routeId ?? '')],
    enabled: routeId != null && String(routeId) !== '',
    queryFn: () =>
      apiDataSafe<TripTimelineStop[]>(
        `/api/trip/timeline?routeId=${routeId}&instituteId=${DEFAULT_INSTITUTE_ID}`,
      ),
  })
}

/**
 * Generic escape hatch: query any captured endpoint by its exact fixture URL
 * (see public/mock-api/manifest.json). Pages for report families can use this
 * until a dedicated, typed hook exists.
 */
export function useApiEndpoint<T = Record<string, unknown>>(
  key: readonly unknown[],
  path: string,
  init?: RequestInit,
) {
  return useQuery({
    queryKey: key,
    queryFn: () => apiDataSafe<T>(path, init),
  })
}
