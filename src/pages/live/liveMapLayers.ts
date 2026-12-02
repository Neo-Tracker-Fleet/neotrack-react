/**
 * Geometry for the real Google Map on the Live screen.
 *
 * This module is deliberately free of React and of the Maps SDK: it turns the
 * captured fixtures into plain coordinates, so the component can create the
 * overlays and the numbers stay testable (`window.__neoLiveMap` reports the
 * lengths that came out of here).
 *
 * Nothing here invents a position. A point is used only when the payload carries
 * finite `lat`/`lon`; everything else is dropped, and an empty result means the
 * map falls back to its default view rather than to a made-up trail.
 */

export interface GeoPoint {
  lat: number
  lng: number
}

/** A dropped-in point plus the source fields that are useful as a label. */
export interface StopPoint extends GeoPoint {
  label: string
}

const MAX_STOP_MARKERS = 20

function isFiniteCoordinate(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value)
}

/**
 * The vehicle trail, in capture order.
 *
 * The fixture is a ~13k-point trace; consecutive points that repeat the exact
 * same coordinate (parked vehicles emit these) carry no geometry and are folded
 * out. Order is preserved, and the last point is the vehicle's last reported
 * position — that is what the bus marker pins.
 */
export function buildTrail(
  points: ReadonlyArray<{ lat?: number; lon?: number }> | undefined,
): GeoPoint[] {
  if (!points?.length) return []
  const trail: GeoPoint[] = []
  for (const point of points) {
    if (!isFiniteCoordinate(point.lat) || !isFiniteCoordinate(point.lon)) continue
    const previous = trail[trail.length - 1]
    if (previous && previous.lat === point.lat && previous.lng === point.lon) continue
    trail.push({ lat: point.lat, lng: point.lon })
  }
  return trail
}

/**
 * Boarding stops as markers, spread evenly over the payload when it is larger
 * than the marker budget — a 400-stop route would otherwise bury the trail in
 * pins, and the first/last stops are the two that must survive the sample.
 */
export function buildStops(
  boardings: ReadonlyArray<{ lat?: number; lon?: number; bpName?: string }> | undefined,
): StopPoint[] {
  const valid: StopPoint[] = []
  for (const boarding of boardings ?? []) {
    if (!isFiniteCoordinate(boarding.lat) || !isFiniteCoordinate(boarding.lon)) continue
    const label = boarding.bpName?.trim() || 'Boarding stop'
    const previous = valid[valid.length - 1]
    if (previous && previous.lat === boarding.lat && previous.lng === boarding.lon) continue
    valid.push({ lat: boarding.lat, lng: boarding.lon, label })
  }
  if (valid.length <= MAX_STOP_MARKERS) return valid

  const sampled: StopPoint[] = []
  const step = (valid.length - 1) / (MAX_STOP_MARKERS - 1)
  for (let index = 0; index < MAX_STOP_MARKERS; index += 1) {
    sampled.push(valid[Math.round(index * step)])
  }
  return sampled
}

export interface GeoBounds {
  north: number
  south: number
  east: number
  west: number
}

/** Plain bounding box, or `null` when there is nothing to frame. */
export function boundsOf(points: ReadonlyArray<GeoPoint>): GeoBounds | null {
  if (!points.length) return null
  let north = points[0].lat
  let south = points[0].lat
  let east = points[0].lng
  let west = points[0].lng
  for (const point of points) {
    if (point.lat > north) north = point.lat
    if (point.lat < south) south = point.lat
    if (point.lng > east) east = point.lng
    if (point.lng < west) west = point.lng
  }
  return { north, south, east, west }
}

/**
 * Default viewport when the captured trace is empty. This is a country-level
 * camera, not a vehicle position: no marker or polyline is drawn on it, and the
 * on-screen caption says the trace is missing.
 */
export const EMPTY_VIEW = {
  center: { lat: 20.5937, lng: 78.9629 },
  zoom: 5,
} as const

/** Marker geometry for the two SVG assets the route-plan map already ships. */
export const PICKUP_BUS_ICON = {
  url: '/icons/routePlan/pickupBus.svg',
  width: 35,
  height: 26,
} as const

export const STOP_ICON = {
  url: '/icons/routePlan/createMarker.svg',
  width: 12,
  height: 16,
} as const
