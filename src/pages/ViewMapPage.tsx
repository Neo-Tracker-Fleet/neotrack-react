import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { useRouteReference, useRoutes, type RouteRow } from '@/api/data'
import { isDegradedApiPayload } from '@/api/fallbacks'
import { ensureGoogleMaps } from '@/lib/googleMaps'

/**
 * /routeplan/view-on-map — matches the reference layout: a full-bleed Google
 * Map with the routes list floating on top.
 *
 * The map is a real Google Maps instance (tiles, drag, wheel zoom, Street View
 * and satellite via `hybrid`), loaded through the shared SDK loader. The route
 * line and boarding-stop pins come from the captured `/api/route/reference`
 * fixture, which does carry coordinates — so they are genuinely drawn, then
 * the viewport is fitted to them. There is no live vehicle feed: the bus icon
 * marks the captured frame centre, not a moving vehicle. Ticking a route in
 * the list adds a label (the per-route list payload has no coordinates, so no
 * per-route geometry can be drawn).
 *
 * The disclosure above the map says all of that in the page itself.
 */

/** Reference colour ramp, indexed by position in the routes response. */
const ROUTE_COLORS = [
  '#D11919', '#19D16F', '#1947D1', '#D18A19', '#8A19D1', '#19C7D1',
  '#D1198A', '#9AD119', '#D14F19', '#195FD1', '#B319D1', '#19D19A',
]

const PAGE_SIZE = 10

/** Longest lat,lng string the search box accepts (disclosed under the input). */
const MAX_COORDINATE_LENGTH = 60

/**
 * The reference capture covered a fixed geographic window (the Coimbatore
 * campus cluster). The map is live now, but the coordinate search keeps the
 * same acceptance box as before: coordinates outside it are refused rather
 * than silently snapping to the centre, and the UI states the bounds so nobody
 * has to guess why a point was rejected.
 */
const MAP_BOUNDS = { north: 10.9538, south: 10.925, west: 76.945, east: 76.995 }

/** Where the reference screenshot was centred (the captured address cluster). */
const MAP_CENTER = { lat: 10.9394, lng: 76.97 }
const MAP_ZOOM = 15

/** Natural pixel size of the reference frame; used for the stage height. */
const MAP_FRAME = { width: 1325, height: 777 }

interface MapPoint {
  lat: number
  lng: number
}

const BOUNDS_LABEL = `${MAP_BOUNDS.south.toFixed(3)}–${MAP_BOUNDS.north.toFixed(3)}° N, ${MAP_BOUNDS.west.toFixed(3)}–${MAP_BOUNDS.east.toFixed(3)}° E`

/** The coordinate search only accepts points inside the reference bounds. */
function insideCaptureBounds(lat: number, lng: number) {
  return lat >= MAP_BOUNDS.south && lat <= MAP_BOUNDS.north && lng >= MAP_BOUNDS.west && lng <= MAP_BOUNDS.east
}

function formatCoordinate(value: number) {
  return value.toFixed(5)
}

function pad2(value: number) {
  return value < 10 ? `0${value}` : String(value)
}

function formatTime(ms?: number) {
  if (!ms) return ''
  const d = new Date(ms)
  const hours = d.getHours()
  const suffix = hours < 12 ? 'AM' : 'PM'
  const h12 = hours % 12 === 0 ? 12 : hours % 12
  return `${pad2(h12)}:${pad2(d.getMinutes())} ${suffix}`
}

function isCoordinate(value: string) {
  return /^-?\d+(\.\d+)?$/.test(value.trim())
}

/** Numeric syntax is not enough: a latitude of 999 is not a place on Earth. */
function inRange(value: string, limit: number) {
  const number = Number.parseFloat(value)
  return Number.isFinite(number) && Math.abs(number) <= limit
}

export default function ViewMapPage() {
  const { data, refetch, isPending, isError, isFetching } = useRoutes()
  const rows = useMemo<RouteRow[]>(() => data?.reportData ?? [], [data])
  const { data: referenceData } = useRouteReference()
  const [searchParams] = useSearchParams()
  const focusRouteId = searchParams.get('route') ?? ''

  /**
   * `apiDataSafe` resolves an empty payload when the request fails, so a dead
   * backend looks like a legitimately empty route list. The degraded tag is what
   * separates "no routes" from "the routes request failed".
   */
  const loading = isPending && !data
  const loadFailed = isError || isDegradedApiPayload(data)

  /**
   * The reference route and its boarding stops do carry coordinates in the
   * captured fixtures, so they can be drawn for real. The per-route list
   * payload does not, which is why ticking a route only adds a label.
   */
  const routePath = useMemo<MapPoint[]>(() => {
    const points: MapPoint[] = []
    for (const point of referenceData?.refRouteDetails ?? []) {
      if (typeof point.lat === 'number' && typeof point.lon === 'number') {
        points.push({ lat: point.lat, lng: point.lon })
      }
    }
    return points
  }, [referenceData])

  const boardingStops = useMemo<Array<MapPoint & { name: string }>>(() => {
    const stops: Array<MapPoint & { name: string }> = []
    for (const stop of referenceData?.userBoardings ?? []) {
      if (typeof stop.lat === 'number' && typeof stop.lon === 'number') {
        stops.push({ lat: stop.lat, lng: stop.lon, name: stop.bpName ?? 'Boarding stop' })
      }
    }
    return stops
  }, [referenceData])

  const [mapType, setMapType] = useState<'roadmap' | 'satellite'>('roadmap')
  const [latLng, setLatLng] = useState('')
  const [marker, setMarker] = useState<MapPoint | null>(null)
  const [error, setError] = useState('')
  const [selected, setSelected] = useState<string[]>([])
  const [fullscreenNote, setFullscreenNote] = useState('')

  const mapRef = useRef<HTMLDivElement>(null)
  const mapHostRef = useRef<HTMLDivElement>(null)
  const mapInstanceRef = useRef<google.maps.Map | null>(null)
  const pinOverlayRef = useRef<PinOverlayHandle | null>(null)
  const vehicleMarkerRef = useRef<google.maps.Marker | null>(null)
  /* Read by the geometry effect so a search pin set before the route fixture
     arrives is not stolen by the initial fitBounds. */
  const markerPointRef = useRef<MapPoint | null>(null)
  const [mapReady, setMapReady] = useState(false)
  const [mapLoadError, setMapLoadError] = useState('')
  const [isFullscreen, setIsFullscreen] = useState(false)

  /**
   * The stage keeps the reference frame's proportions so the floating panels
   * land where they do in the capture. The map itself is no longer scaled: it
   * fills the stage at 100% and Google renders its own tiles at that size.
   */
  const [frameWidth, setFrameWidth] = useState(MAP_FRAME.width)
  useEffect(() => {
    const element = mapRef.current
    if (!element) return
    const measure = () => setFrameWidth(element.clientWidth)
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    return () => observer.disconnect()
  }, [])

  const stageHeight = Math.round(MAP_FRAME.height * Math.min(1, frameWidth / MAP_FRAME.width))
  /* Below the reference width the floating panels would cover the whole map,
     so the same controls are laid out underneath the stage as real buttons. */
  const compact = frameWidth < 1025

  /**
   * Create exactly one map per mount. StrictMode runs this effect twice in
   * development: the cleanup removes the map and empties the host node, so the
   * second run starts from a blank container instead of stacking two maps.
   */
  useEffect(() => {
    let cancelled = false
    const host = mapHostRef.current
    if (!host) return

    void ensureGoogleMaps()
      .then(() => {
        const maps = window.google?.maps
        if (!maps) throw new Error('Google Maps loaded without a maps namespace.')
        if (cancelled) return
        const node = mapHostRef.current
        if (!node) return
        /* Defensive: a previous instance may have left panes behind. */
        node.replaceChildren()
        const map = new maps.Map(node, {
          center: MAP_CENTER,
          zoom: MAP_ZOOM,
          mapTypeId: 'roadmap',
          mapTypeControl: false,
          fullscreenControl: false,
          streetViewControl: true,
          zoomControl: true,
          clickableIcons: false,
          gestureHandling: 'greedy',
          backgroundColor: '#e5e3df',
        })
        mapInstanceRef.current = map
        /* QA handle: the page's own state is React state, so the probe needs a
           way to read centre/zoom/mapType straight from the map instance. */
        window.__neoMap = map

        vehicleMarkerRef.current = new maps.Marker({
          position: MAP_CENTER,
          map,
          icon: '/icons/routePlan/pickupBus.svg',
          title: 'Captured vehicle position',
          optimized: false,
          zIndex: 5,
        })

        setMapLoadError('')
        setMapReady(true)
      })
      .catch((reason: unknown) => {
        if (cancelled) return
        setMapLoadError(reason instanceof Error ? reason.message : 'The Google Maps script could not be loaded.')
      })

    return () => {
      cancelled = true
      pinOverlayRef.current?.setMap(null)
      pinOverlayRef.current = null
      vehicleMarkerRef.current?.setMap(null)
      vehicleMarkerRef.current = null
      const map = mapInstanceRef.current
      mapInstanceRef.current = null
      if (map) {
        const maps = window.google?.maps
        if (maps) maps.event.clearInstanceListeners(map)
      }
      if (window.__neoMap === map) delete window.__neoMap
      setMapReady(false)
      if (host) host.replaceChildren()
    }
  }, [])

  /* Keep the Google map type in sync with the page's Map/Satellite switch. */
  useEffect(() => {
    if (!mapReady) return
    mapInstanceRef.current?.setMapTypeId(mapType === 'satellite' ? 'hybrid' : 'roadmap')
  }, [mapType, mapReady])

  /* Place, move, or remove the coordinate pin. */
  useEffect(() => {
    const map = mapInstanceRef.current
    markerPointRef.current = marker
    if (!map || !mapReady) return
    if (!marker) {
      pinOverlayRef.current?.setMap(null)
      pinOverlayRef.current = null
      return
    }
    if (!pinOverlayRef.current) {
      const maps = window.google?.maps
      if (!maps) return
      pinOverlayRef.current = createPinOverlay(maps, marker)
      pinOverlayRef.current.setMap(map)
    } else {
      pinOverlayRef.current.setPoint(marker)
    }
    map.panTo(marker)
  }, [marker, mapReady])

  /**
   * Draw the captured reference route once the fixture arrives, with a marker
   * per boarding stop, and open the map on the route's own bounds. This is
   * captured geometry, not live tracking: no position updates, no animation.
   */
  useEffect(() => {
    const map = mapInstanceRef.current
    const maps = window.google?.maps
    if (!map || !maps || !mapReady || routePath.length < 2) return

    const polyline = new maps.Polyline({
      path: routePath,
      map,
      geodesic: false,
      strokeColor: '#F5A524',
      strokeOpacity: 0.95,
      strokeWeight: 4,
      zIndex: 3,
    })

    const stopMarkers = boardingStops.map(
      (stop) =>
        new maps.Marker({
          position: { lat: stop.lat, lng: stop.lng },
          map,
          title: stop.name,
          icon: { url: '/icons/routePlan/createMarker.svg', scaledSize: new maps.Size(12, 16) },
          optimized: false,
          zIndex: 6,
        }),
    )

    if (!markerPointRef.current) {
      const bounds = new maps.LatLngBounds()
      for (const point of routePath) bounds.extend(point)
      map.fitBounds(bounds, { top: 40, right: 40, bottom: 40, left: 40 })
    }

    return () => {
      polyline.setMap(null)
      for (const stop of stopMarkers) stop.setMap(null)
    }
  }, [routePath, boardingStops, mapReady])

  useEffect(() => {
    const onChange = () => {
      setIsFullscreen(document.fullscreenElement === mapRef.current)
      const map = mapInstanceRef.current
      const maps = window.google?.maps
      if (!map || !maps) return
      /* The fullscreen element is laid out at viewport size after this event;
         wait one frame, then make Google re-measure and keep the same centre. */
      requestAnimationFrame(() => {
        maps.event.trigger(map, 'resize')
        const center = map.getCenter()
        if (center) map.setCenter(center)
      })
    }
    document.addEventListener('fullscreenchange', onChange)
    return () => document.removeEventListener('fullscreenchange', onChange)
  }, [])

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen()
      } else if (mapRef.current?.requestFullscreen) {
        await mapRef.current.requestFullscreen()
      } else {
        setFullscreenNote('This browser does not expose the Fullscreen API.')
        return
      }
      setFullscreenNote('')
    } catch {
      /* Fullscreen can be refused (permissions, embedded frame). Say so instead
         of leaving a button that appears to do nothing. */
      setFullscreenNote('The browser blocked fullscreen here. Use the browser’s own full-screen shortcut instead.')
    }
  }

  const colors = useMemo(() => {
    const map: Record<string, string> = {}
    rows.forEach((row, index) => {
      map[row.routeId] = ROUTE_COLORS[index] ?? '#999'
    })
    return map
  }, [rows])

  const toggleRow = useCallback((routeId: string) => {
    setSelected((current) =>
      current.includes(routeId) ? current.filter((id) => id !== routeId) : [...current, routeId],
    )
  }, [])

  const toggleShown = useCallback((ids: string[], everyShownSelected: boolean) => {
    setSelected((current) =>
      everyShownSelected
        ? current.filter((id) => !ids.includes(id))
        : [...new Set([...current, ...ids])],
    )
  }, [])

  const clearSelection = useCallback(() => setSelected([]), [])

  const reloadRoutes = useCallback(() => {
    setSelected([])
    void refetch()
  }, [refetch])

  /**
   * Repeated submissions are idempotent: the pin is a single state value, and
   * re-entering the same coordinate leaves it untouched. (The old handler
   * deleted the pin when the button was pressed a second time.)
   */
  const latLngRef = useRef<HTMLInputElement>(null)

  /**
   * Every invalid coordinate left focus on the Search button, so a keyboard
   * user got no signal about which control was wrong: the message was on
   * screen but the caret was somewhere else. Focus the field the message is
   * about, the way the other forms do.
   */
  const rejectCoordinate = (message: string) => {
    setError(message)
    latLngRef.current?.focus()
  }

  const submitLatLng = () => {
    if (latLng.trim() === '') {
      rejectCoordinate('Enter a latitude and longitude, e.g. 10.9400,76.9700.')
      return
    }
    const parts = latLng.trim().split(',').map((part) => part.trim())
    if (parts.length !== 2 || parts[0] === '' || parts[1] === '') {
      rejectCoordinate('Invalid format. Enter latitude and longitude separated by a comma, e.g. 10.9400,76.9700.')
      return
    }
    if (!isCoordinate(parts[0]) || !isCoordinate(parts[1])) {
      rejectCoordinate('Invalid coordinates. Use numbers only: lat,lng')
      return
    }
    if (!inRange(parts[0], 90) || !inRange(parts[1], 180)) {
      rejectCoordinate('Latitude must be −90 to 90 and longitude −180 to 180.')
      return
    }
    const lat = Number.parseFloat(parts[0])
    const lng = Number.parseFloat(parts[1])
    if (!insideCaptureBounds(lat, lng)) {
      rejectCoordinate(
        `Outside the map area this search accepts (${BOUNDS_LABEL}). Pan the map to that point, or enter coordinates inside that box.`,
      )
      return
    }
    setError('')
    setMarker((current) => (current && current.lat === lat && current.lng === lng ? current : { lat, lng }))
  }

  const clearMarker = () => {
    setMarker(null)
    setError('')
  }

  /**
   * Floated over the capture at full width (the reference position); laid out
   * above it once the frame is too narrow to hold a 271px form without covering
   * the map's own controls.
   */
  const compactButtonStyle = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    minWidth: 92,
    height: 36,
    padding: '0 12px',
    borderRadius: 8,
    border: '1px solid rgba(17, 24, 28, 0.25)',
    background: 'rgba(255, 255, 255, 0.95)',
    color: 'rgb(17, 24, 28)',
    fontSize: 12,
    cursor: 'pointer',
  } as const

  const coordinateForm = (
    <form
      className={
        compact
          ? 'flex flex-wrap items-start gap-2'
          : 'absolute top-2 flex items-center gap-2 bg-opacity-90'
      }
      aria-label="Place a pin by coordinate"
      noValidate
      style={
        compact
          ? { padding: '8px 8px 0' }
          : { left: '50%', transform: 'translateX(-50%)', maxWidth: 'calc(100% - 16px)', zIndex: 30 }
      }
      onSubmit={(event) => {
        event.preventDefault()
        submitLatLng()
      }}
    >
      <div className="relative">
        <input
          ref={latLngRef}
          aria-label="Latitude and longitude"
          className="rounded-lg bg-white p-1 text-sm"
          type="text"
          value={latLng}
          maxLength={MAX_COORDINATE_LENGTH}
          onChange={(event) => { setLatLng(event.target.value); setError('') }}
          placeholder="Enter lat,lng"
          required
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'latlng-error latlng-limit' : 'latlng-limit'}
          title={error}
          style={error ? { boxShadow: '0 0 0 1px #dc2626' } : undefined}
        />
        <div
          className={
            compact
              ? 'mt-1 flex flex-col gap-1'
              : 'absolute left-0 top-full z-10 mt-1 flex flex-col gap-1'
          }
        >
          {error ? (
            <p
              id="latlng-error"
              role="alert"
              style={{
                margin: 0,
                maxWidth: 360,
                borderRadius: 4,
                background: '#fff',
                padding: '2px 6px',
                fontSize: 11,
                lineHeight: '15px',
                color: '#dc2626',
                boxShadow: '0 1px 4px rgba(0,0,0,0.2)',
              }}
            >
              {error}
            </p>
          ) : null}
          <p
            id="latlng-limit"
            style={{
              margin: 0,
              width: 'fit-content',
              borderRadius: 4,
              background: 'rgba(255,255,255,0.92)',
              padding: '2px 6px',
              fontSize: 10,
              lineHeight: '14px',
              color: 'rgb(75, 85, 99)',
              boxShadow: '0 1px 3px rgba(0,0,0,0.15)',
            }}
          >
            {`${latLng.length}/${MAX_COORDINATE_LENGTH} characters · decimal degrees only`}
          </p>
        </div>
      </div>
      <div className="flex items-center gap-1">
        <button
          type="submit"
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            minWidth: 64,
            height: 32,
            padding: '0 12px',
            borderRadius: 8,
            background: 'rgb(245, 165, 36)',
            color: 'rgb(0, 0, 0)',
            fontSize: 12,
            lineHeight: '16px',
            fontWeight: 400,
            whiteSpace: 'nowrap',
            border: 0,
            cursor: 'pointer',
            transition: 'opacity 150ms ease',
            /* The reference button is a composited layer, so its label is
               grayscale-antialiased; a paint layer reproduces that. */
            filter: 'opacity(1)',
          }}
          onMouseEnter={(event) => { event.currentTarget.style.opacity = '0.9' }}
          onMouseLeave={(event) => { event.currentTarget.style.opacity = '1' }}
        >
          Search
        </button>
        {marker ? (
          <button
            type="button"
            onClick={clearMarker}
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              justifyContent: 'center',
              height: 32,
              padding: '0 10px',
              borderRadius: 8,
              border: '1px solid rgba(17, 24, 28, 0.25)',
              background: 'rgba(255, 255, 255, 0.95)',
              color: 'rgb(17, 24, 28)',
              fontSize: 12,
              cursor: 'pointer',
            }}
          >
            Clear pin
          </button>
        ) : null}
      </div>
    </form>
  )

  return (
    <>
      <div className="mb-2 flex items-center justify-between px-3">
        <nav aria-label="Breadcrumbs">
          <ol className="flex flex-wrap list-none rounded-small">
            <li className="flex items-center">
              <Link
                to="/routeplan"
                className="flex gap-1 items-center whitespace-nowrap text-small no-underline"
                style={{ color: 'rgba(17, 24, 28, 0.5)' }}
              >
                Active Routes
              </Link>
              <span
                aria-hidden="true"
                className="px-1"
                style={{ color: 'rgba(17, 24, 28, 0.5)', fontSize: 16 }}
              >
                <Chevron />
              </span>
            </li>
            <li className="flex items-center">
              <span
                aria-current="page"
                className="flex gap-1 items-center whitespace-nowrap text-small"
                style={{ color: 'rgb(17, 24, 28)' }}
              >
                View on Map
              </span>
            </li>
          </ol>
        </nav>
      </div>

      {/* Provenance: the single place that says out loud what this screen is. */}
      <div className="px-3 pb-2">
        <p
          id="map-provenance"
          role="note"
          style={{
            margin: 0,
            maxWidth: 1120,
            padding: '6px 10px',
            borderRadius: 8,
            border: '1px solid rgb(253, 230, 138)',
            background: 'rgb(255, 251, 235)',
            color: 'rgb(69, 46, 6)',
            fontSize: 12,
            lineHeight: '18px',
          }}
        >
          <strong>Live Google basemap, captured route data.</strong>{' '}
          {`The map below is a real Google Maps tile map: you can pan, wheel-zoom, open Street View with the Pegman and switch to satellite with the controls on it or the Map/Satellite buttons over it (Map data ©2026 Google). The orange route line and its stop pins are drawn from the captured reference fixture (POST /api/route/reference) — genuine coordinates, but a recording, not live tracking: no vehicle position updates. The Routes List, its filters and the route labels also come from captured fixtures; that per-route payload has no coordinates, so ticking a route adds a label rather than a per-route line. Live vehicle tracking is not available, and this page does not plan or recalculate routes. The coordinate box places one pin from what you type, inside the reference bounds ${BOUNDS_LABEL}; coordinates outside that box are refused.`}
        </p>
      </div>

      {loadFailed && !loading ? (
        <div
          role="alert"
          style={{
            display: 'flex',
            alignItems: 'center',
            flexWrap: 'wrap',
            gap: 12,
            margin: '0 12px 8px',
            padding: '8px 10px',
            borderRadius: 8,
            border: '1px solid rgb(254, 202, 202)',
            background: 'rgb(254, 242, 242)',
            color: 'rgb(153, 27, 27)',
            fontSize: 12,
          }}
        >
          <span style={{ flex: '1 1 320px' }}>
            The routes request failed, so the Routes List and route labels are unavailable. The live map below
            is unaffected.
          </span>
          <button
            type="button"
            onClick={() => { void refetch() }}
            disabled={isFetching}
            style={{
              minWidth: 72,
              height: 28,
              padding: '0 12px',
              borderRadius: 6,
              border: '1px solid rgb(153, 27, 27)',
              background: isFetching ? 'rgb(254, 226, 226)' : 'rgb(255, 255, 255)',
              color: 'rgb(153, 27, 27)',
              fontSize: 12,
              cursor: isFetching ? 'progress' : 'pointer',
            }}
          >
            {isFetching ? 'Retrying…' : 'Retry'}
          </button>
        </div>
      ) : null}

      <div className="flex w-full flex-col" style={{ minHeight: 'calc(100vh - 63px)' }}>
        {compact ? coordinateForm : null}
        <div
          ref={mapRef}
          className="relative w-full overflow-hidden"
          style={{ height: stageHeight, background: '#e5e3df' }}
        >
          {/*
            Google owns this node: it appends its own panes and canvas here.
            React must never render children into it, or the two would fight.
          */}
          <div
            ref={mapHostRef}
            data-live-map="true"
            aria-label="Live Google map of the Coimbatore campus area"
            style={{ position: 'absolute', inset: 0 }}
          />

          {mapLoadError ? (
            <p
              role="alert"
              style={{
                position: 'absolute',
                left: '50%',
                top: '50%',
                transform: 'translate(-50%, -50%)',
                zIndex: 20,
                margin: 0,
                padding: '10px 14px',
                maxWidth: 420,
                borderRadius: 8,
                background: 'rgba(255, 255, 255, 0.96)',
                border: '1px solid rgb(254, 202, 202)',
                boxShadow: '0 1px 6px rgba(0, 0, 0, 0.25)',
                fontSize: 12,
                lineHeight: '18px',
                color: 'rgb(153, 27, 27)',
              }}
            >
              {`${mapLoadError} The map needs to reach maps.googleapis.com; check the network connection and that the API key is allowed for this origin. The Routes List and route labels still work.`}
            </p>
          ) : null}

          {!mapReady && !mapLoadError ? (
            <p
              role="status"
              aria-live="polite"
              style={{
                position: 'absolute',
                left: '50%',
                top: '50%',
                transform: 'translate(-50%, -50%)',
                zIndex: 20,
                margin: 0,
                padding: '8px 14px',
                borderRadius: 999,
                background: 'rgba(255, 255, 255, 0.95)',
                boxShadow: '0 1px 6px rgba(0, 0, 0, 0.25)',
                fontSize: 13,
                color: 'rgb(17, 24, 28)',
              }}
            >
              Loading the live map…
            </p>
          ) : null}

          {compact ? null : (
            <MapViewControls
              isFullscreen={isFullscreen}
              mapType={mapType}
              onFullscreen={() => { void toggleFullscreen() }}
              onMapType={setMapType}
            />
          )}

          {compact ? null : (
            <RoutesPanel
              rows={rows}
              colors={colors}
              focusRouteId={focusRouteId}
              selected={selected}
              onToggleRow={toggleRow}
              onToggleShown={toggleShown}
              onReload={reloadRoutes}
              loading={loading}
              loadFailed={loadFailed}
              retrying={isFetching}
              onRetry={() => { void refetch() }}
            />
          )}

          {compact ? null : (
            <MapLabels
              rows={rows}
              selected={selected}
              colors={colors}
              loading={loading}
              loadFailed={loadFailed}
              onClear={clearSelection}
            />
          )}

          {compact ? null : coordinateForm}

          {/* Not a visual element of the reference, but the only way to read out
              that the capture changed without looking at the image. */}
          <p
            role="status"
            style={{
              position: 'absolute',
              width: 1,
              height: 1,
              margin: -1,
              padding: 0,
              overflow: 'hidden',
              clip: 'rect(0, 0, 0, 0)',
              whiteSpace: 'nowrap',
              border: 0,
            }}
          >
            {`Showing the ${mapType === 'roadmap' ? 'street map' : 'satellite'} view.`}
          </p>

          {loading ? (
            <p
              role="status"
              aria-live="polite"
              style={{
                position: 'absolute',
                left: '50%',
                top: '50%',
                transform: 'translate(-50%, -50%)',
                zIndex: 20,
                margin: 0,
                padding: '8px 14px',
                borderRadius: 999,
                background: 'rgba(255, 255, 255, 0.95)',
                boxShadow: '0 1px 6px rgba(0, 0, 0, 0.25)',
                fontSize: 13,
                color: 'rgb(17, 24, 28)',
              }}
            >
              Loading the routes list…
            </p>
          ) : null}

          {isFullscreen ? (
            <div
              style={{
                position: 'absolute',
                right: 16,
                bottom: 16,
                padding: '6px 10px',
                borderRadius: 6,
                background: 'rgba(255,255,255,0.9)',
                color: 'rgb(17, 24, 28)',
                fontSize: 12,
                boxShadow: '0 1px 4px rgba(0,0,0,0.3)',
              }}
            >
              Press Esc to exit fullscreen
            </div>
          ) : null}

          {fullscreenNote ? (
            <p
              role="status"
              style={{
                position: 'absolute',
                right: 16,
                top: 60,
                maxWidth: 260,
                margin: 0,
                padding: '6px 10px',
                borderRadius: 6,
                background: 'rgba(255,255,255,0.95)',
                color: 'rgb(153, 27, 27)',
                fontSize: 11,
                lineHeight: '15px',
                boxShadow: '0 1px 4px rgba(0,0,0,0.3)',
              }}
            >
              {fullscreenNote}
            </p>
          ) : null}
        </div>

        {compact ? (
          <div className="px-2 pt-2">
            <div
              role="group"
              aria-label="Map view controls"
              className="flex flex-wrap items-center gap-2"
            >
              <button
                type="button"
                onClick={() => { void toggleFullscreen() }}
                aria-pressed={isFullscreen}
                style={compactButtonStyle}
              >
                {isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
              </button>
              <button
                type="button"
                aria-pressed={mapType === 'roadmap'}
                onClick={() => setMapType('roadmap')}
                style={compactButtonStyle}
              >
                Street map
              </button>
              <button
                type="button"
                aria-pressed={mapType === 'satellite'}
                onClick={() => setMapType('satellite')}
                style={compactButtonStyle}
              >
                Satellite
              </button>
            </div>
            <p
              style={{
                margin: '6px 0 0',
                fontSize: 11,
                lineHeight: '16px',
                color: 'rgb(75, 85, 99)',
              }}
            >
              The zoom, compass, Pegman and Street View controls on the map are Google Maps' own and are fully
              interactive. Use the buttons here to switch between street and satellite, or to go fullscreen.
            </p>
          </div>
        ) : null}

        {compact ? (
          <div className="px-2 pt-2">
            <RoutesPanel
              compact
              rows={rows}
              colors={colors}
              focusRouteId={focusRouteId}
              selected={selected}
              onToggleRow={toggleRow}
              onToggleShown={toggleShown}
              onReload={reloadRoutes}
              loading={loading}
              loadFailed={loadFailed}
              retrying={isFetching}
              onRetry={() => { void refetch() }}
            />
          </div>
        ) : null}

        {compact ? (
          <MapLabels
            compact
            rows={rows}
            selected={selected}
            colors={colors}
            loading={loading}
            loadFailed={loadFailed}
            onClear={clearSelection}
          />
        ) : null}
      </div>
    </>
  )
}

/**
 * Labels for the routes ticked in the list. This is the real, visible result of
 * the checkboxes: the route payload has no coordinates, so the map cannot draw
 * route lines — the honest output is a legend of what is selected.
 */
function MapLabels({
  rows,
  selected,
  colors,
  loading,
  loadFailed,
  onClear,
  compact = false,
}: {
  rows: RouteRow[]
  selected: string[]
  colors: Record<string, string>
  loading: boolean
  loadFailed: boolean
  onClear: () => void
  compact?: boolean
}) {
  const labelled = useMemo(() => rows.filter((row) => selected.includes(row.routeId)), [rows, selected])
  return (
    <section
      aria-labelledby="map-labels-heading"
      style={{
        position: compact ? 'static' : 'absolute',
        right: compact ? undefined : 16,
        bottom: compact ? undefined : 96,
        margin: compact ? '8px 8px 0' : undefined,
        zIndex: 10,
        width: compact ? 'auto' : 288,
        maxHeight: compact ? 'none' : 'calc(100% - 170px)',
        overflowY: compact ? 'visible' : 'auto',
        padding: '8px 10px',
        borderRadius: 8,
        background: 'rgba(255, 255, 255, 0.94)',
        boxShadow: '0 1px 4px rgba(0, 0, 0, 0.2)',
        fontSize: 12,
        color: 'rgb(17, 24, 28)',
      }}
    >
      <h2 id="map-labels-heading" style={{ margin: 0, fontSize: 13, fontWeight: 600 }}>
        Route labels on this map
      </h2>
      {loading ? (
        <p role="status" style={{ margin: '6px 0 0', color: 'rgb(75, 85, 99)' }}>
          Loading routes…
        </p>
      ) : loadFailed ? (
        <p style={{ margin: '6px 0 0', color: 'rgb(153, 27, 27)' }}>
          Route labels are unavailable because the routes request failed.
        </p>
      ) : labelled.length === 0 ? (
        <p style={{ margin: '6px 0 0', color: 'rgb(75, 85, 99)', lineHeight: '16px' }}>
          No routes labelled. Tick a route in the Routes List to add its label here — the map draws the captured
          reference route and its stops, but the per-route payload has no coordinates, so it cannot draw a line
          for each route.
        </p>
      ) : (
        <ul style={{ listStyle: 'none', margin: '6px 0 0', padding: 0, display: 'flex', flexDirection: 'column', gap: 6 }}>
          {labelled.map((row) => (
            <li key={row.routeId} style={{ display: 'flex', alignItems: 'flex-start', gap: 6 }}>
              <span
                aria-hidden="true"
                style={{
                  width: 10,
                  height: 10,
                  marginTop: 3,
                  borderRadius: 999,
                  flexShrink: 0,
                  background: colors[row.routeId] ?? '#999',
                }}
              />
              <span>
                <span style={{ fontWeight: 600 }}>{row.routeName}</span>
                <span style={{ display: 'block', color: 'rgb(107, 114, 128)', lineHeight: '16px' }}>
                  {`${row.vehicleName ?? 'No vehicle'} · ${row.stops ?? 0} stops · ${formatTime(row.startTime)}–${formatTime(row.endTime)}`}
                </span>
              </span>
            </li>
          ))}
        </ul>
      )}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginTop: 8 }}>
        <span style={{ fontSize: 10, color: 'rgb(107, 114, 128)' }}>
          {`${labelled.length} of ${rows.length} route${rows.length === 1 ? '' : 's'} labelled`}
        </span>
        {labelled.length > 0 ? (
          <button
            type="button"
            onClick={onClear}
            style={{
              padding: '2px 8px',
              borderRadius: 6,
              border: '1px solid rgba(17, 24, 28, 0.25)',
              background: '#fff',
              color: 'rgb(17, 24, 28)',
              fontSize: 11,
              cursor: 'pointer',
            }}
          >
            Clear labels
          </button>
        ) : null}
      </div>
    </section>
  )
}

function RoutesPanel({
  rows,
  colors,
  focusRouteId,
  selected,
  onToggleRow,
  onToggleShown,
  onReload,
  loading,
  loadFailed,
  retrying,
  onRetry,
  compact = false,
}: {
  rows: RouteRow[]
  colors: Record<string, string>
  focusRouteId: string
  selected: string[]
  onToggleRow: (routeId: string) => void
  onToggleShown: (ids: string[], everyShownSelected: boolean) => void
  onReload: () => void
  loading: boolean
  loadFailed: boolean
  retrying: boolean
  onRetry: () => void
  compact?: boolean
}) {
  const [drawerOpen, setDrawerOpen] = useState(
    /* The 384px panel over a 326px frame at 390 leaves no usable map, so the
       list starts collapsed on phone widths; the header's drawer toggle is the
       documented way to open it. */
    () => typeof window === 'undefined' || window.matchMedia('(min-width: 641px)').matches,
  )
  const [searchOpen, setSearchOpen] = useState(true)
  const [query, setQuery] = useState('')
  const [page, setPage] = useState(1)
  const handledFocusRef = useRef('')
  const focusRowRef = useRef<HTMLDivElement | null>(null)

  /** `/routeplan/view-on-map?route=<id>` opens the list on that route. */
  useEffect(() => {
    if (!focusRouteId || focusRouteId === handledFocusRef.current) return
    const index = rows.findIndex((row) => String(row.routeId) === focusRouteId)
    if (index < 0) return
    handledFocusRef.current = focusRouteId
    setQuery('')
    setPage(Math.floor(index / PAGE_SIZE) + 1)
    setDrawerOpen(true)
    if (!selected.includes(rows[index].routeId)) onToggleRow(rows[index].routeId)
  }, [focusRouteId, rows, selected, onToggleRow])

  /** Keep the focused route visible inside the list's own 384px scroller. */
  useEffect(() => {
    if (!focusRouteId) return
    focusRowRef.current?.scrollIntoView?.({ block: 'nearest' })
  }, [focusRouteId, page, rows])

  const focusResolved = !focusRouteId || rows.some((row) => String(row.routeId) === focusRouteId)
  const focusUnknown = Boolean(focusRouteId) && rows.length > 0 && !focusResolved

  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return rows
    return rows.filter((row) => (row.routeName ?? '').toLowerCase().includes(needle))
  }, [rows, query])

  const pageCount = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE))
  const pageRows = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE
    return filtered.slice(start, start + PAGE_SIZE)
  }, [filtered, page])
  const rangeEnd = Math.min(page * PAGE_SIZE, filtered.length)

  const allShownSelected = pageRows.length > 0 && pageRows.every((row) => selected.includes(row.routeId))
  /** Some-but-not-all is a third state; a plain `checked` boolean cannot show it. */
  const someShownSelected = !allShownSelected && pageRows.some((row) => selected.includes(row.routeId))

  const reload = () => {
    setPage(1)
    onReload()
  }

  const changeQuery = (value: string) => {
    setQuery(value)
    setPage(1)
  }

  /* 384px is the capture width. Below ~430px the panel was clipped by the
     map's `overflow-hidden`: the Reload and search controls and the pager sat
     past the viewport edge and could not be clicked. */
  return (
    <div
      className={
        compact
          ? 'rounded bg-white p-2 shadow-md'
          : 'absolute left-4 top-2 z-10 w-96 rounded bg-white bg-opacity-90 p-2 shadow-md'
      }
      style={{
        transform: 'translateZ(0)',
        maxWidth: compact ? '100%' : 'min(384px, calc(100% - 32px))',
      }}
    >
      <div className="flex flex-col gap-2">
        <div className="flex flex-col gap-2 border-b px-4 py-2">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-sm font-semibold text-gray-700">Routes List</h2>
            <div className="flex items-center space-x-3">
              <button
                type="button"
                aria-label={searchOpen ? 'Close Search' : 'Search Routes'}
                title={searchOpen ? 'Close Search' : 'Search Routes'}
                className="text-gray-600 hover:text-gray-800"
                onClick={() => {
                  if (searchOpen) {
                    changeQuery('')
                    setSearchOpen(false)
                  } else {
                    setDrawerOpen(true)
                    setSearchOpen(true)
                  }
                }}
              >
                {searchOpen ? <CloseIcon /> : <SearchIcon className="h-5 w-5" />}
              </button>
              <button
                type="button"
                aria-label="Toggle route list drawer"
                aria-expanded={drawerOpen}
                title="Open Drawer"
                className="text-gray-600 hover:text-gray-800"
                onClick={() => setDrawerOpen((open) => !open)}
              >
                <DrawerIcon />
              </button>
              <button
                type="button"
                onClick={reload}
                className="flex items-center justify-center p-0 hover:bg-gray-100"
                aria-label="Reload Routes"
                title="Reload Routes"
              >
                <ReloadIcon />
              </button>
            </div>
          </div>
          {searchOpen ? (
            <div className="relative">
              <SearchIcon className="pointer-events-none absolute left-2 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
              <input
                aria-label="Search route name"
                value={query}
                onChange={(event) => changeQuery(event.target.value)}
                placeholder="Search route name"
                className="focus:border-black-500 hover:border-black-800 h-8 w-full rounded-lg border border-gray-200 bg-white pl-8 pr-2 text-sm text-gray-700 outline-none"
              />
            </div>
          ) : null}
        </div>
      </div>

      {drawerOpen ? (
        <div className="flex flex-col">
          {focusUnknown ? (
            /* A bookmark to a route that is no longer in the capture used to
               look like the page had simply ignored the link: no row was
               highlighted and nothing said why. */
            <p
              role="status"
              className="mx-1 mb-2 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-800 ring-1 ring-inset ring-amber-200"
            >
              {`No captured route has id “${focusRouteId}”. Showing the full route list instead.`}
            </p>
          ) : null}
          <div className="flex flex-col gap-2">
            <div className="sticky  ml-1">
              <RouteCheckbox
                checked={allShownSelected}
                indeterminate={someShownSelected}
                onChange={() => onToggleShown(pageRows.map((row) => row.routeId), allShownSelected)}
                label="Select all routes shown"
              />
              <span className="text-sm font-medium">Select Shown</span>
            </div>
            <div className="flex items-center">
              {loading ? (
                <p role="status" className="text-center text-sm text-gray-500">
                  Loading routes…
                </p>
              ) : loadFailed ? (
                <div className="flex w-full flex-col items-start gap-2 px-1">
                  <p className="text-sm text-red-700">Routes could not be loaded, so there is nothing to list.</p>
                  <button
                    type="button"
                    onClick={onRetry}
                    disabled={retrying}
                    style={{
                      padding: '4px 12px',
                      borderRadius: 6,
                      border: '1px solid rgb(153, 27, 27)',
                      background: '#fff',
                      color: 'rgb(153, 27, 27)',
                      fontSize: 12,
                      cursor: retrying ? 'progress' : 'pointer',
                    }}
                  >
                    {retrying ? 'Retrying…' : 'Retry'}
                  </button>
                </div>
              ) : filtered.length > 0 ? (
                <div className="w-full">
                  <div className="p-1">
                    <div className="max-h-96 overflow-y-auto">
                      <div className="space-y-4 ">
                        {pageRows.map((row) => (
                          <div
                            className={`border-b pb-2 ${
                              String(row.routeId) === focusRouteId ? 'rounded bg-amber-50 ring-1 ring-amber-300' : ''
                            }`}
                            key={row.routeId}
                            data-route-id={String(row.routeId)}
                            ref={String(row.routeId) === focusRouteId ? focusRowRef : undefined}
                          >
                            <label className="flex cursor-pointer items-start space-x-2">
                              <RouteCheckbox
                                className="mt-1"
                                checked={selected.includes(row.routeId)}
                                onChange={() => onToggleRow(row.routeId)}
                                label={`Show ${row.routeName ?? 'route'}`}
                              />
                              <div className="flex flex-col">
                                <div className="flex items-center space-x-2">
                                  <span
                                    className="inline-block h-3 w-3 rounded-full"
                                    style={{ backgroundColor: colors[row.routeId] || '#999' }}
                                  />
                                  <span className="text-sm font-semibold">{row.routeName}</span>
                                </div>
                                <p className="text-xs text-gray-500">{row.vehicleName}</p>
                                <span className="mt-1 text-xs text-gray-500">
                                  {`${row.stops ?? 0} Stops | ${row.users ?? 0} Users | ${formatTime(row.startTime)} - ${formatTime(row.endTime)} `}
                                </span>
                                <span className="text-xs text-gray-500">
                                  {`${row.maleUsers ?? 0} Male | ${row.femaleUsers ?? 0} Female`}
                                </span>
                                {Number(row.requestedLeave ?? 0) > 0 ? (
                                  <span className="mt-1 inline-flex w-fit items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-medium text-amber-700 ring-1 ring-inset ring-amber-200">
                                    <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                                    {`${row.requestedLeave} ${Number(row.requestedLeave) === 1 ? 'user' : 'users'} requested to skip boarding today`}
                                  </span>
                                ) : null}
                              </div>
                            </label>
                          </div>
                        ))}
                      </div>
                    </div>
                    <div className="flex w-full flex-row items-center justify-between gap-2 ">
                      <div>
                        <span className="text-xs ">{(page - 1) * PAGE_SIZE + 1} - {rangeEnd} of {filtered.length}</span>
                      </div>
                      <div>
                        <Pagination page={page} pageCount={pageCount} onChange={setPage} />
                      </div>
                    </div>
                  </div>
                </div>
              ) : (
                <p className="text-center text-sm text-gray-500">
                  {query.trim() ? 'No route names match your search.' : 'No routes available.'}
                </p>
              )}
            </div>
            {selected.length > 0 ? (
              <p role="status" className="mt-2 rounded border border-amber-200 bg-amber-50 px-2 py-1 text-[11px] text-amber-800">
                {`${selected.length} route${selected.length === 1 ? '' : 's'} labelled in the “Route labels on this map” panel. The routes payload has no coordinates, so the drawn line is the captured reference route, not per-route geometry.`}
              </p>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  )
}

function Pagination({ page, pageCount, onChange }: { page: number; pageCount: number; onChange: (page: number) => void }) {
  const pages: Array<number | string> = []
  if (pageCount <= 10) {
    for (let i = 1; i <= pageCount; i += 1) pages.push(i)
  } else if (page <= 9) {
    for (let i = 1; i <= 10; i += 1) pages.push(i)
    pages.push('...', pageCount)
  } else if (page === 10) {
    for (let i = 1; i <= 11; i += 1) pages.push(i)
    pages.push('...', pageCount)
  } else if (page >= pageCount - 2) {
    for (let i = 1; i <= 5; i += 1) pages.push(i)
    pages.push('...')
    for (let i = pageCount - 6; i <= pageCount; i += 1) pages.push(i)
  } else {
    for (let i = 1; i <= 5; i += 1) pages.push(i)
    pages.push('...')
    for (let i = page - 3; i <= page + 1; i += 1) pages.push(i)
    pages.push('...', pageCount)
  }

  return (
    <>
      {pages.map((value, index) =>
        value === '...' ? (
          <span className=" text-gray-600" key={`dots-${index}`}>...</span>
        ) : (
          <button
            type="button"
            key={value}
            onClick={() => onChange(value as number)}
            aria-current={page === value ? 'page' : undefined}
            className={`rounded-md px-1 py-1 text-xs ${page === value ? 'bg-blue-600 text-white' : 'text-gray-900 hover:bg-gray-100'}`}
          >
            {value}
          </button>
        ),
      )}
    </>
  )
}

/**
 * Static equivalent of the HeroUI checkbox used by the reference: a 16x16 box
 * with a 2px neutral border, a primary-blue fill and a white tick. The visuals
 * are inline so the unchecked state matches the reference to the pixel.
 */
function RouteCheckbox({
  checked,
  indeterminate,
  onChange,
  className,
  label,
}: {
  checked: boolean
  /** Some-but-not-all selection: paints a dash and exposes `aria-checked="mixed"`. */
  indeterminate?: boolean
  onChange: () => void
  className?: string
  /**
   * Accessible name. The visual checkbox is transparent, so without a name a
   * screen reader announces "checkbox" with no indication of which route it
   * toggles. Row checkboxes sit inside a <label> with the route details, so
   * they fall back to that text; the "Select Shown" box has no wrapping label
   * and must pass one explicitly.
   */
  label?: string
}) {
  const [hovered, setHovered] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  /**
   * `indeterminate` is a DOM property, not an attribute, so React cannot render
   * it — it has to be assigned to the node. Without this the select-all box
   * showed a plain unchecked square while some rows were ticked.
   */
  useEffect(() => {
    if (inputRef.current) inputRef.current.indeterminate = Boolean(indeterminate)
  }, [indeterminate, checked])
  /**
   * The input is painted at `opacity: 0.0001`, so the global `:focus-visible`
   * outline lands on an element that is invisible. HeroUI's
   * `focus-within:ring-*` utilities are not part of this build's captured CSS,
   * so the ring is driven from real state and painted inline on the label,
   * which is the only visible part of the control.
   */
  const [focusVisible, setFocusVisible] = useState(false)
  const filled = checked || Boolean(indeterminate)
  return (
    <label
      className={`group relative max-w-fit inline-flex items-center justify-start cursor-pointer select-none rounded-md p-2 -m-2 ${className ?? ''}`}
      style={focusVisible ? { outline: '2px solid #006fee', outlineOffset: 2 } : undefined}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      <input
        ref={inputRef}
        type="checkbox"
        aria-label={label}
        aria-checked={indeterminate ? 'mixed' : undefined}
        checked={checked}
        onChange={onChange}
        onFocus={(event) => {
          // Pointer focus on a checkbox is not `:focus-visible`; keyboard focus is.
          setFocusVisible(event.currentTarget.matches(':focus-visible'))
        }}
        onBlur={() => setFocusVisible(false)}
        style={{
          position: 'absolute',
          top: 0,
          left: -8,
          width: 'calc(100% + 16px)',
          height: '100%',
          margin: 0,
          padding: 0,
          opacity: 0.0001,
          zIndex: 1,
          cursor: 'pointer',
          appearance: 'none',
          WebkitAppearance: 'none',
        }}
      />
      <span
        aria-hidden="true"
        className="relative inline-flex items-center justify-center flex-shrink-0 overflow-hidden"
        style={{ width: 16, height: 16, marginRight: 8, borderRadius: 4.8 }}
      >
        <span
          style={{
            position: 'absolute',
            inset: 0,
            boxSizing: 'border-box',
            border: '2px solid rgb(212, 212, 216)',
            borderRadius: 4.8,
            background: hovered && !filled ? 'rgb(244, 244, 245)' : 'transparent',
            transition: 'background-color 150ms ease',
          }}
        />
        <span
          style={{
            position: 'absolute',
            inset: 0,
            borderRadius: 4.8,
            background: 'rgb(0, 111, 238)',
            transform: filled ? 'scale(1)' : 'scale(0.5)',
            opacity: filled ? 1 : 0,
            transition: 'transform 200ms linear, opacity 200ms linear',
          }}
        />
        <svg
          aria-hidden="true"
          role="presentation"
          viewBox="0 0 17 18"
          style={{
            position: 'relative',
            zIndex: 10,
            width: 12,
            height: 8,
            color: '#fff',
            opacity: checked && !indeterminate ? 1 : 0,
            transition: 'opacity 200ms linear',
            pointerEvents: 'none',
          }}
        >
          <polyline
            fill="none"
            points="1 9 7 14 15 4"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </svg>
        <span
          style={{
            position: 'absolute',
            zIndex: 10,
            width: 8,
            height: 2,
            borderRadius: 1,
            background: '#fff',
            opacity: indeterminate ? 1 : 0,
            transition: 'opacity 200ms linear',
            pointerEvents: 'none',
          }}
        />
      </span>
    </label>
  )
}

interface PinOverlayHandle {
  setMap(map: google.maps.Map | null): void
  setPoint(point: MapPoint): void
}

/**
 * The coordinate pin is a real `google.maps.OverlayView`: Google calls `draw()`
 * on every pan/zoom, and the pin is projected from its lat/lng to map pixels.
 * The element keeps `data-testid="coordinate-marker"` so the QA probes can find
 * it and compare its anchor with the projected pixel.
 *
 * The class is created inside a factory because it extends a value off the
 * global `google` object, which does not exist until the loader resolves.
 */
function createPinOverlay(maps: typeof google.maps, initial: MapPoint): PinOverlayHandle {
  class CoordinatePin extends maps.OverlayView {
    private point: MapPoint = initial
    private container: HTMLDivElement | null = null
    private label: HTMLSpanElement | null = null

    setPoint(point: MapPoint) {
      this.point = point
      this.renderLabel()
      this.draw()
    }

    onAdd(): void {
      const container = document.createElement('div')
      container.dataset.testid = 'coordinate-marker'
      container.setAttribute('role', 'img')
      container.style.position = 'absolute'
      container.style.width = '16px'
      container.style.height = '21px'
      container.style.transform = 'translate(-50%, -100%)'
      container.style.transformOrigin = '50% 100%'
      container.style.pointerEvents = 'none'
      container.style.zIndex = '10'

      const icon = document.createElement('img')
      icon.src = '/icons/routePlan/createMarker.svg'
      icon.alt = ''
      icon.width = 16
      icon.height = 21
      icon.draggable = false
      icon.style.display = 'block'

      const label = document.createElement('span')
      label.style.position = 'absolute'
      label.style.left = '50%'
      label.style.top = '-16px'
      label.style.transform = 'translateX(-50%)'
      label.style.whiteSpace = 'nowrap'
      label.style.borderRadius = '4px'
      label.style.background = 'rgba(255,255,255,0.95)'
      label.style.padding = '1px 5px'
      label.style.fontSize = '10px'
      label.style.color = 'rgb(17, 24, 28)'
      label.style.boxShadow = '0 1px 3px rgba(0,0,0,0.25)'

      container.append(icon, label)
      this.container = container
      this.label = label
      this.renderLabel()
      this.getPanes()?.floatPane.appendChild(container)
      this.draw()
    }

    draw(): void {
      const container = this.container
      if (!container) return
      const projection = this.getProjection()
      if (!projection) return
      const latLng = new maps.LatLng(this.point.lat, this.point.lng)
      const pixel = projection.fromLatLngToDivPixel(latLng)
      if (!pixel) return
      container.style.left = `${pixel.x}px`
      container.style.top = `${pixel.y}px`
    }

    onRemove(): void {
      this.container?.remove()
      this.container = null
      this.label = null
    }

    private renderLabel() {
      const text = `${formatCoordinate(this.point.lat)}, ${formatCoordinate(this.point.lng)}`
      if (this.label) this.label.textContent = text
      this.container?.setAttribute('aria-label', `Marker at ${text}`)
    }
  }

  return new CoordinatePin()
}

/** Floating controls over the live map: fullscreen and the two base layers. */
function MapViewControls({
  isFullscreen,
  mapType,
  onFullscreen,
  onMapType,
}: {
  isFullscreen: boolean
  mapType: 'roadmap' | 'satellite'
  onFullscreen: () => void
  onMapType: (mapType: 'roadmap' | 'satellite') => void
}) {
  const buttonStyle = {
    display: 'inline-flex',
    alignItems: 'center',
    justifyContent: 'center',
    height: 28,
    padding: '0 10px',
    borderRadius: 6,
    border: '1px solid rgba(17, 24, 28, 0.25)',
    background: 'rgb(255, 255, 255)',
    color: 'rgb(17, 24, 28)',
    fontSize: 11,
    lineHeight: '14px',
    cursor: 'pointer',
  } as const
  return (
    <div
      role="group"
      aria-label="Map view controls"
      style={{
        position: 'absolute',
        left: 12,
        bottom: 12,
        zIndex: 25,
        display: 'flex',
        flexWrap: 'wrap',
        gap: 6,
        padding: 4,
        borderRadius: 8,
        background: 'rgba(255, 255, 255, 0.92)',
        boxShadow: '0 1px 4px rgba(0, 0, 0, 0.3)',
      }}
    >
      <button
        type="button"
        aria-label="Toggle fullscreen view"
        aria-pressed={isFullscreen}
        onClick={onFullscreen}
        style={buttonStyle}
      >
        {isFullscreen ? 'Exit fullscreen' : 'Fullscreen'}
      </button>
      <button
        type="button"
        aria-label="Show street map"
        aria-pressed={mapType === 'roadmap'}
        onClick={() => onMapType('roadmap')}
        style={buttonStyle}
      >
        Street map
      </button>
      <button
        type="button"
        aria-label="Show satellite imagery"
        aria-pressed={mapType === 'satellite'}
        onClick={() => onMapType('satellite')}
        style={buttonStyle}
      >
        Satellite
      </button>
    </div>
  )
}

function Chevron() {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      focusable="false"
      height="1em"
      role="presentation"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="1.5"
      viewBox="0 0 24 24"
      width="1em"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="m9 18 6-6-6-6" />
    </svg>
  )
}

function CloseIcon() {
  return (
    <svg stroke="currentColor" fill="currentColor" strokeWidth="0" viewBox="0 0 512 512" className="h-5 w-5" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">
      <path d="m289.94 256 95-95A24 24 0 0 0 351 127l-95 95-95-95a24 24 0 0 0-34 34l95 95-95 95a24 24 0 1 0 34 34l95-95 95 95a24 24 0 0 0 34-34z" />
    </svg>
  )
}

function SearchIcon({ className }: { className?: string }) {
  return (
    <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" className={className ?? 'h-5 w-5'} height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">
      <circle cx="11" cy="11" r="8" />
      <line x1="21" y1="21" x2="16.65" y2="16.65" />
    </svg>
  )
}

function DrawerIcon() {
  return (
    <svg stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" className="h-5 w-5" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">
      <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
      <line x1="9" y1="3" x2="9" y2="21" />
    </svg>
  )
}

function ReloadIcon() {
  return (
    <svg stroke="currentColor" fill="currentColor" strokeWidth="0" viewBox="0 0 512 512" className="h-5 w-5 text-gray-600" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">
      <path fill="none" strokeLinecap="round" strokeMiterlimit="10" strokeWidth="32" d="m400 148-21.12-24.57A191.43 191.43 0 0 0 240 64C134 64 48 150 48 256s86 192 192 192a192.09 192.09 0 0 0 181.07-128" />
      <path d="M464 97.42V208a16 16 0 0 1-16 16H337.42c-14.26 0-21.4-17.23-11.32-27.31L436.69 86.1C446.77 76 464 83.16 464 97.42z" />
    </svg>
  )
}
