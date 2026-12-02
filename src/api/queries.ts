import { useQuery } from '@tanstack/react-query'
import { apiDataSafe } from './fallbacks'
import type { DashboardData, ProfileData, UserRecord, VehicleView, FleetState } from './types'

export const DEFAULT_USER_ID = 'FpIlVJE'
export const DEFAULT_INSTITUTE_ID = 1439

export function useDashboard(userId: string = DEFAULT_USER_ID) {
  return useQuery({
    queryKey: ['dashboard', userId],
    queryFn: () => apiDataSafe<DashboardData>(`/api/dashboard?userid=${userId}`),
    select: (data): VehicleView[] =>
      (data?.details ?? []).map((v) => ({ ...v, state: deriveState(v), lastSeenMs: v.location?.ti ?? 0 })),
  })
}

export function useProfile() {
  return useQuery({
    queryKey: ['profile'],
    queryFn: () => apiDataSafe<ProfileData>('/api/profile?appType=2'),
  })
}

export interface HistoryPoint {
  ti: number
  lat: number
  lon: number
  sp?: number
  di?: number
  co?: number
  fu?: number
  ig?: boolean
}

/**
 * Captured trip trace for the selected vehicle (`POST /api/vehicle/history`).
 * The original Live page feeds this into its map polyline, so the offline
 * build reproduces the same trail over the captured map tile.
 */
export function useVehicleHistory() {
  return useQuery({
    queryKey: ['vehicle-history'],
    queryFn: () =>
      apiDataSafe<HistoryPoint[]>('/api/vehicle/history', {
        method: 'POST',
        body: JSON.stringify({ userId: DEFAULT_USER_ID }),
      }),
  })
}

export function useUser(userId: string | null) {
  return useQuery({
    queryKey: ['user', userId],
    enabled: Boolean(userId),
    queryFn: () => apiDataSafe<UserRecord>(`/api/users/read?userid=${userId}`),
  })
}

/**
 * The captured payload carries `userMessage` (e.g. "Offline (3h 55m)") and a
 * speed. We never invent statuses: offline comes from the label, otherwise
 * moving if there is speed, stopped otherwise.
 */
export function deriveState(v: { userMessage?: string; location?: { sp?: number } }): FleetState {
  if ((v.userMessage ?? '').toLowerCase().includes('offline')) return 'offline'
  if ((v.location?.sp ?? 0) > 1) return 'moving'
  return 'stopped'
}