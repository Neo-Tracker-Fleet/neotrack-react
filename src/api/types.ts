/** Domain types. Shapes taken from the captured responses in neotrack_offline/_backend-data. */

export type Json = Record<string, unknown>

export interface VehicleLocation {
  /** ms epoch of the last fix */
  ti: number
  /** Sanitized fixtures intentionally omit precise coordinates. */
  lat?: number
  lon?: number
  /** speed */
  sp: number
  /** distance since ignition? (metres) */
  di: number
  /** course / heading */
  co: number
}

export interface VehicleDetail {
  clientId: string
  shortName: string
  name: string
  trackerStatus: number
  userMessage: string
  status: number
  location: VehicleLocation
  /** metres */
  distance: number
  onTripData: Json
  driverNumber?: string
  tripTimingOnTrip: boolean
}

export interface DashboardData {
  details: VehicleDetail[]
  instituteId: number
}

export interface ProfileMeta {
  userid: string
  userName: string
  name: string
  phone?: string
  insId: number
  insLat?: number
  insLng?: number
  currency?: string
  customerType?: number
  mdvrSession?: string
  liveOnly?: boolean
  [key: string]: unknown
}

export interface ProfileData {
  usersMeta: ProfileMeta[]
}

export interface UserRecord {
  userId: string
  name: string
  gender?: string
  parentName?: string
  phone?: string
  userPhone?: string
  email?: string
  className?: string
  sectionName?: string
  admissionNo?: string
  rfidNo?: string
  vehicles?: string[]
  emergencyNo?: string
  userRole?: string
  userType?: string
  image?: string
  dob?: string
  empStopName?: string
  empCategoryName?: string
  transport?: number
  secondaryNumber?: string
  userSecondaryNumber?: string
  uhfId?: string
  hasBp?: boolean
  [key: string]: unknown
}

/** Derived, UI-facing vehicle status (only from data we actually have). */
export type FleetState = 'moving' | 'stopped' | 'offline'

export interface VehicleView extends VehicleDetail {
  state: FleetState
  lastSeenMs: number
}