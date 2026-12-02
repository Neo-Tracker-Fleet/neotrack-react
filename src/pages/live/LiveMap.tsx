import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties } from 'react'
import { useRouteReference } from '@/api/data'
import { useVehicleHistory } from '@/api/queries'
import { ensureGoogleMaps } from '../../lib/googleMaps'
import { FLEET_OVERVIEW_WIDTH, SHOW_ALL_WIDTH, type LiveMapState } from './mapAssets'
import {
  EMPTY_VIEW,
  PICKUP_BUS_ICON,
  STOP_ICON,
  boundsOf,
  buildStops,
  buildTrail,
  type GeoBounds,
  type GeoPoint,
  type StopPoint,
} from './liveMapLayers'

const SHOW_ALL_LABEL_CLASS =
  'relative text-foreground select-none text-medium transition-colors-opacity before:transition-width motion-reduce:transition-none'
const CHECK_SPAN_CLASS =
  "relative inline-flex items-center justify-center flex-shrink-0 overflow-hidden before:content-[''] before:absolute before:inset-0 before:border-solid before:border-2 before:box-border before:border-default after:content-[''] after:absolute after:inset-0 after:scale-50 after:opacity-0 after:origin-center group-data-[selected=true]:after:scale-100 group-data-[selected=true]:after:opacity-100 group-data-[hover=true]:before:bg-default-100 outline-none group-data-[focus-visible=true]:z-10 group-data-[focus-visible=true]:ring-2 group-data-[focus-visible=true]:ring-focus group-data-[focus-visible=true]:ring-offset-2 group-data-[focus-visible=true]:ring-offset-background after:bg-primary after:text-primary-foreground text-primary-foreground w-5 h-5 me-2 rounded-[calc(theme(borderRadius.medium)*0.6)] before:rounded-[calc(theme(borderRadius.medium)*0.6)] after:rounded-[calc(theme(borderRadius.medium)*0.6)] before:transition-colors group-data-[pressed=true]:scale-95 transition-transform after:transition-transform-opacity after:!ease-linear after:!duration-200 motion-reduce:transition-none"
const CHECK_INPUT_CLASS =
  '[--cursor-hit-x:8px] font-inherit text-[100%] leading-[1.15] m-0 p-0 overflow-visible box-border absolute top-0 start-[calc(var(--cursor-hit-x)*-1)] w-[calc(100%+var(--cursor-hit-x)*2)] h-full opacity-[0.0001] z-[1] cursor-pointer disabled:cursor-default'
const SWITCH_SPAN_CLASS =
  'px-1 relative inline-flex items-center justify-start flex-shrink-0 overflow-hidden bg-default-200 rounded-full outline-none group-data-[focus-visible=true]:z-10 group-data-[focus-visible=true]:ring-2 group-data-[focus-visible=true]:ring-focus group-data-[focus-visible=true]:ring-offset-2 group-data-[focus-visible=true]:ring-offset-background group-data-[selected=true]:bg-success group-data-[selected=true]:text-success-foreground w-10 h-6 transition-background'
const SWITCH_KNOB_CLASS =
  'z-10 flex items-center justify-center bg-white shadow-small rounded-full origin-right pointer-events-none w-4 h-4 text-tiny group-data-[selected=true]:ms-4 transition-all group-data-[pressed=true]:w-5 group-data-[selected]:group-data-[pressed]:ml-3'

/** Google's own control chrome, reproduced so the stage keeps its 40px rhythm. */
const CONTROL_BUTTON_STYLE: CSSProperties = {
  width: 40,
  height: 40,
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  background: '#fff',
  color: '#5f6368',
  boxShadow: '0 1px 4px rgba(0,0,0,0.3)',
  cursor: 'pointer',
  lineHeight: 1,
}

const CONTROL_LABEL_STYLE: CSSProperties = {
  ...CONTROL_BUTTON_STYLE,
  width: 'auto',
  minWidth: 99,
  padding: '0 10px',
  gap: 6,
  fontSize: 12,
  fontWeight: 600,
  letterSpacing: 0.2,
}

/** Payload the QA probes read from `window.__neoLiveMap`. */
interface LiveMapQaHandle {
  map: google.maps.Map
  /** Points in the rendered polyline path (`Polyline.getPath().length`). */
  trailPointCount: number
  /** Boarding-stop markers only (excluding the vehicle marker). */
  stopMarkerCount: number
  /** Every marker on the map, including the current/last-position bus. */
  markerCount: number
  getCenter(): google.maps.LatLngLiteral
  getZoom(): number
  getBounds(): GeoBounds | null
}

type QaWindow = Window & { __neoLiveMap?: LiveMapQaHandle }

interface LiveOverlays {
  map: google.maps.Map
  polyline: google.maps.Polyline
  stops: google.maps.Marker[]
  vehicle: google.maps.Marker | null
}

interface LiveMapProps {
  /** Which camera style the map opens in (`satellite` ⇒ Google hybrid). */
  state: LiveMapState
  /** Draw the app chips as real DOM (Live tab only). */
  chips?: boolean
  showAll?: boolean
  onShowAll?: (next: boolean) => void
  fleetOn?: boolean
  onFleet?: (next: boolean) => void
  onSatellite?: (satellite: boolean) => void
  /** Overlay content drawn above the map but below the map controls. */
  children?: React.ReactNode
  /**
   * `true` when the live-vehicle request failed and no positions/count could be
   * read; the caption then names the missing data instead of letting a blank
   * overlay look healthy.
   */
  dataUnavailable?: boolean
}

/**
 * The tracking map stage.
 *
 * The outer box is the same element the captured build used — same size, same
 * radius, same `overflow: hidden` — but its contents are now a real
 * `google.maps.Map` instead of a PNG snapshot. Everything painted above it
 * (chips, caption, zoom/fullscreen/map-type controls, `children`) stays real
 * absolutely-positioned DOM, and the controls that map onto a Maps API call are
 * wired to it.
 *
 * The basemap is live: pan, wheel zoom, street/satellite and fullscreen are all
 * Google tiles rendered in the browser. The overlaid positions and route are
 * NOT live tracking — they come from the captured `POST /api/vehicle/history`
 * trace and `POST /api/route/reference` stops. The caption says so in place.
 */
export default function LiveMap({
  state,
  chips = false,
  showAll = false,
  onShowAll,
  fleetOn = false,
  onFleet,
  onSatellite,
  children,
  dataUnavailable = false,
}: LiveMapProps) {
  /* The chips below used to sit over captured pixels; their behaviours are real
     app state, and the inline toast explains a state change instead of a dead
     control. */
  const [notice, setNotice] = useState('')
  /* HeroUI's `group-data-[focus-visible=true]:ring-*` utilities never fire: the
     captured markup never sets `data-focus-visible`. Track keyboard focus on
     the (invisible) inputs and paint the ring inline on the visible shapes. */
  const [showAllFocus, setShowAllFocus] = useState(false)
  const [fleetFocus, setFleetFocus] = useState(false)
  const timer = useRef<number | null>(null)

  useEffect(
    () => () => {
      if (timer.current !== null) window.clearTimeout(timer.current)
    },
    [],
  )

  const explain = (message: string) => {
    if (timer.current !== null) window.clearTimeout(timer.current)
    setNotice(message)
    timer.current = window.setTimeout(() => setNotice(''), 3200)
  }

  /* ---------------------------------------------------------------- data */

  /* Both hooks resolve through the app's MSW-backed client, so the trail and
     the boarding stops are the captured fixtures — never read from `public/`. */
  const { data: history } = useVehicleHistory()
  const { data: routeReference } = useRouteReference()
  const trail = useMemo(() => buildTrail(history), [history])
  const stopPoints = useMemo(() => buildStops(routeReference?.userBoardings), [routeReference])

  /* --------------------------------------------------------------- map */

  const stageRef = useRef<HTMLDivElement>(null)
  const mapHostRef = useRef<HTMLDivElement>(null)
  const mapRef = useRef<google.maps.Map | null>(null)
  const overlaysRef = useRef<LiveOverlays | null>(null)
  const fittedRef = useRef(false)
  /* Bumped every time a Map instance is constructed. The overlay effect keys on
     it so a StrictMode remount draws the trail onto the *new* instance even
     when the fixture data is unchanged. */
  const [mapEpoch, setMapEpoch] = useState(0)
  const [mapFailure, setMapFailure] = useState('')
  const [mapType, setMapType] = useState<google.maps.MapTypeIdValue>(
    state === 'satellite' ? 'hybrid' : 'roadmap',
  )
  const [expanded, setExpanded] = useState(false)
  const initialMapType = useRef<google.maps.MapTypeIdValue>(
    state === 'satellite' ? 'hybrid' : 'roadmap',
  )

  const clearOverlays = useCallback(() => {
    const overlays = overlaysRef.current
    if (!overlays) return
    overlays.polyline.setMap(null)
    for (const marker of overlays.stops) marker.setMap(null)
    overlays.vehicle?.setMap(null)
    overlaysRef.current = null
  }, [])

  useEffect(() => {
    const host = mapHostRef.current
    if (!host) return
    let disposed = false
    let created: google.maps.Map | null = null

    setMapFailure('')
    ensureGoogleMaps()
      .then(() => {
        if (disposed) return
        /* StrictMode mounts twice; the second mount must not construct a second
           Map inside a node that already has one. */
        host.replaceChildren()
        const map = new google.maps.Map(host, {
          center: { ...EMPTY_VIEW.center },
          zoom: EMPTY_VIEW.zoom,
          mapTypeId: initialMapType.current,
          disableDefaultUI: true,
          gestureHandling: 'greedy',
          keyboardShortcuts: true,
          clickableIcons: false,
          backgroundColor: '#e5e3df',
          minZoom: 2,
          maxZoom: 21,
        })
        created = map
        mapRef.current = map
        fittedRef.current = false
        setMapEpoch((epoch) => epoch + 1)
      })
      .catch((error: unknown) => {
        if (disposed) return
        setMapFailure(error instanceof Error ? error.message : 'The Google Maps SDK failed to load.')
      })

    return () => {
      disposed = true
      clearOverlays()
      if (created) google.maps.event.clearInstanceListeners(created)
      if (mapRef.current === created) mapRef.current = null
      host.replaceChildren()
      fittedRef.current = false
      const qaWindow = window as QaWindow
      if (!created || qaWindow.__neoLiveMap?.map === created) delete qaWindow.__neoLiveMap
    }
  }, [clearOverlays])

  /* Keep the map type in step with the `state` prop (the Live page's switch is
     controlled) and push every local change into the SDK. */
  useEffect(() => {
    setMapType(state === 'satellite' ? 'hybrid' : 'roadmap')
  }, [state])

  useEffect(() => {
    mapRef.current?.setMapTypeId(mapType)
  }, [mapType, mapEpoch])

  /* Google keeps its own viewport in sync with window resizes; this box also
     resizes when the rail stacks at 1200px, so observe the stage itself. */
  useEffect(() => {
    const stage = stageRef.current
    const map = mapRef.current
    if (!stage || !map) return
    let frame = 0
    const observer = new ResizeObserver(() => {
      window.cancelAnimationFrame(frame)
      frame = window.requestAnimationFrame(() => google.maps.event.trigger(map, 'resize'))
    })
    observer.observe(stage)
    return () => {
      observer.disconnect()
      window.cancelAnimationFrame(frame)
    }
  }, [mapEpoch])

  /* Expanding to the viewport changes the stage's size without a window resize;
     Google needs the explicit nudge. */
  useEffect(() => {
    const map = mapRef.current
    if (!map) return
    const frame = window.requestAnimationFrame(() => google.maps.event.trigger(map, 'resize'))
    return () => window.cancelAnimationFrame(frame)
  }, [expanded, mapEpoch])

  useEffect(() => {
    if (!expanded) return
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setExpanded(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [expanded])

  /* ------------------------------------------------------------ overlays */

  useEffect(() => {
    const map = mapRef.current
    if (!map || mapEpoch === 0) return

    clearOverlays()

    const polyline = new google.maps.Polyline({
      path: trail.map((point: GeoPoint) => ({ lat: point.lat, lng: point.lng })),
      map,
      strokeColor: '#FF950D',
      strokeOpacity: 0.9,
      strokeWeight: 4,
      geodesic: false,
      clickable: false,
      zIndex: 2,
    })

    const stops = stopPoints.map(
      (stop: StopPoint) =>
        new google.maps.Marker({
          position: { lat: stop.lat, lng: stop.lng },
          map,
          title: stop.label,
          icon: {
            url: STOP_ICON.url,
            scaledSize: new google.maps.Size(STOP_ICON.width, STOP_ICON.height),
            anchor: new google.maps.Point(STOP_ICON.width / 2, STOP_ICON.height),
          },
          zIndex: 3,
        }),
    )

    const lastPoint = trail[trail.length - 1]
    const vehicle = lastPoint
      ? new google.maps.Marker({
          position: { lat: lastPoint.lat, lng: lastPoint.lng },
          map,
          title: 'Last captured vehicle position',
          icon: {
            url: PICKUP_BUS_ICON.url,
            scaledSize: new google.maps.Size(PICKUP_BUS_ICON.width, PICKUP_BUS_ICON.height),
            anchor: new google.maps.Point(PICKUP_BUS_ICON.width / 2, PICKUP_BUS_ICON.height / 2),
          },
          zIndex: 4,
        })
      : null

    overlaysRef.current = { map, polyline, stops, vehicle }

    const frame = boundsOf([...trail, ...stopPoints])
    if (frame) {
      if (!fittedRef.current) {
        const narrow = (stageRef.current?.clientWidth ?? 0) < 520
        const bounds = new google.maps.LatLngBounds(
          { lat: frame.south, lng: frame.west },
          { lat: frame.north, lng: frame.east },
        )
        map.fitBounds(
          bounds,
          narrow
            ? { top: 64, right: 16, bottom: 64, left: 16 }
            : { top: 88, right: 48, bottom: 56, left: 48 },
        )
        fittedRef.current = true
      }
    } else {
      map.setCenter({ ...EMPTY_VIEW.center })
      map.setZoom(EMPTY_VIEW.zoom)
    }

    /* QA handle: documented for the Playwright probe, read-only by contract. */
    const qa: LiveMapQaHandle = {
      map,
      trailPointCount: polyline.getPath().length,
      stopMarkerCount: stops.length,
      markerCount: stops.length + (vehicle ? 1 : 0),
      getCenter() {
        const center = map.getCenter()
        return center ? { lat: center.lat(), lng: center.lng() } : { ...EMPTY_VIEW.center }
      },
      getZoom() {
        return map.getZoom()
      },
      getBounds() {
        const bounds = map.getBounds()
        return bounds ? bounds.toJSON() : null
      },
    }
    ;(window as QaWindow).__neoLiveMap = qa

    return () => {
      clearOverlays()
      const qaWindow = window as QaWindow
      if (qaWindow.__neoLiveMap?.map === map) delete qaWindow.__neoLiveMap
    }
  }, [clearOverlays, mapEpoch, stopPoints, trail])

  /* ------------------------------------------------------------ controls */

  const zoomBy = (delta: number) => {
    const map = mapRef.current
    if (!map) return
    const next = Math.min(21, Math.max(2, map.getZoom() + delta))
    map.setZoom(next)
  }

  const fitToRoute = () => {
    const map = mapRef.current
    if (!map) return
    const frame = boundsOf([...trail, ...stopPoints])
    if (!frame) {
      map.setCenter({ ...EMPTY_VIEW.center })
      map.setZoom(EMPTY_VIEW.zoom)
      return
    }
    const narrow = (stageRef.current?.clientWidth ?? 0) < 520
    map.fitBounds(
      new google.maps.LatLngBounds(
        { lat: frame.south, lng: frame.west },
        { lat: frame.north, lng: frame.east },
      ),
      narrow ? { top: 64, right: 16, bottom: 64, left: 16 } : { top: 88, right: 48, bottom: 56, left: 48 },
    )
  }

  const satellite = mapType === 'hybrid'

  const toggleSatellite = () => {
    const next = !satellite
    setMapType(next ? 'hybrid' : 'roadmap')
    onSatellite?.(next)
  }

  const stageStyle: CSSProperties = expanded
    ? {
        backgroundColor: '#e5e3df',
        overflow: 'hidden',
        position: 'fixed',
        inset: 0,
        width: '100vw',
        height: '100vh',
        zIndex: 80,
        borderRadius: 0,
      }
    : { backgroundColor: '#e5e3df', overflow: 'hidden' }

  return (
    <div
      ref={stageRef}
      className="gm-style relative h-full w-full"
      role="region"
      aria-label="Map"
      aria-roledescription="map"
      aria-describedby="live-map-note"
      style={stageStyle}
    >
      {/* The live basemap. Google writes its own tiles/panes into this node; the
          app chrome below sits above it as ordinary absolutely-positioned DOM. */}
      <div
        ref={mapHostRef}
        data-live-map="true"
        style={{ position: 'absolute', inset: 0, zIndex: 0 }}
      />

      {/* Google's controls are disabled (`disableDefaultUI`) so this stage keeps
          its own chrome: fullscreen, map type and the zoom stack, all wired to
          the real map instead of the retired snapshot hit boxes. */}
      <button
        type="button"
        aria-label={expanded ? 'Exit fullscreen map' : 'Toggle fullscreen map'}
        aria-pressed={expanded}
        title={expanded ? 'Exit fullscreen (Esc)' : 'Expand the map to the full window'}
        onClick={() => setExpanded((value) => !value)}
        style={{ ...CONTROL_BUTTON_STYLE, position: 'absolute', left: 10, top: 10, zIndex: 7 }}
      >
        <svg
          aria-hidden="true"
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          {expanded ? (
            <>
              <path d="M9 3H3v6" />
              <path d="M3 3l6 6" />
              <path d="M15 21h6v-6" />
              <path d="M21 21l-6-6" />
            </>
          ) : (
            <>
              <path d="M3 9V3h6" />
              <path d="M21 9V3h-6" />
              <path d="M3 15v6h6" />
              <path d="M21 15v6h-6" />
            </>
          )}
        </svg>
      </button>

      <button
        type="button"
        aria-label={satellite ? 'Show street map' : 'Show satellite imagery'}
        aria-pressed={satellite}
        title="Switch between the road map and satellite imagery"
        onClick={toggleSatellite}
        style={{ ...CONTROL_LABEL_STYLE, position: 'absolute', left: 138, top: 10, zIndex: 7 }}
      >
        <span
          aria-hidden="true"
          style={{
            width: 10,
            height: 10,
            borderRadius: 2,
            background: satellite ? '#2f6f3e' : '#c9c3b8',
          }}
        />
        {satellite ? 'Satellite' : 'Map'}
      </button>

      <div
        className="absolute flex flex-col"
        style={{ right: 10, bottom: 10, zIndex: 7 }}
      >
        <button
          type="button"
          aria-label="Zoom in"
          title="Zoom in"
          onClick={() => zoomBy(1)}
          style={{ ...CONTROL_BUTTON_STYLE, borderRadius: '2px 2px 0 0', fontSize: 22 }}
        >
          +
        </button>
        <button
          type="button"
          aria-label="Zoom out"
          title="Zoom out"
          onClick={() => zoomBy(-1)}
          style={{
            ...CONTROL_BUTTON_STYLE,
            borderRadius: '0 0 2px 2px',
            borderTop: '1px solid #e6e6e6',
            fontSize: 22,
          }}
        >
          −
        </button>
        <button
          type="button"
          aria-label="Fit map to the captured route"
          title="Fit the captured route and stops in view"
          onClick={fitToRoute}
          style={{ ...CONTROL_BUTTON_STYLE, borderRadius: 2, marginTop: 8 }}
        >
          <svg
            aria-hidden="true"
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          >
            <path d="M8 3H5a2 2 0 0 0-2 2v3" />
            <path d="M16 3h3a2 2 0 0 1 2 2v3" />
            <path d="M8 21H5a2 2 0 0 1-2-2v-3" />
            <path d="M16 21h3a2 2 0 0 0 2-2v-3" />
            <circle cx="12" cy="12" r="2.5" />
          </svg>
        </button>
      </div>

      {/* Honest caption. The basemap really is live Google tiles; the positions
          are a captured sample, and the strip under the first line states the
          exact fixture counts that were drawn. */}
      <div
        id="live-map-note"
        className="pointer-events-none absolute select-none rounded bg-white/90 px-2 py-1 text-[11px] leading-tight text-gray-600"
        style={{ left: 10, top: 56, maxWidth: 260 }}
      >
        {mapFailure ? (
          <p role="alert" style={{ margin: 0, fontWeight: 600, color: '#b42318' }}>
            The live basemap could not load: {mapFailure}
          </p>
        ) : (
          <p style={{ margin: 0 }}>
            Live Google Maps basemap. Positions and route are a captured sample, not live
            tracking.
          </p>
        )}
        {trail.length ? (
          <p style={{ margin: '4px 0 0' }}>
            {trail.length.toLocaleString('en-IN')} captured GPS points · {stopPoints.length}{' '}
            boarding stops
          </p>
        ) : (
          <p style={{ margin: '4px 0 0' }}>
            No captured GPS trace in this payload — the map shows its default view.
          </p>
        )}
        {dataUnavailable ? (
          <p role="status" style={{ margin: '4px 0 0', fontWeight: 600, color: '#b42318' }}>
            Vehicle positions and counts are unavailable — the live vehicle request failed.
          </p>
        ) : null}
      </div>

      {children}

      {chips ? (
        <>
          {/* ------------------------------------------------------------ */}
          {/* Show All Vehicle                                              */}
          {/* ------------------------------------------------------------ */}
          <div
            className="overflow-hidden h-auto text-foreground box-border bg-content1 outline-none data-[focus-visible=true]:z-10 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-focus data-[focus-visible=true]:outline-offset-2 shadow-small transition-transform-background motion-reduce:transition-none absolute top-2 z-[9] flex flex-col rounded-xl p-2"
            style={{ left: '50%', transform: 'translateX(-50%)', width: SHOW_ALL_WIDTH }}
            tabIndex={-1}
          >
            <label
              className="group relative max-w-fit inline-flex items-center justify-start cursor-pointer tap-highlight-transparent p-2 -m-2 select-none border border-white bg-white checked:border-white checked:bg-white"
              data-selected={showAll ? 'true' : 'false'}
            >
              <input
                aria-label="Show All Vehicle"
                className={CHECK_INPUT_CLASS}
                title=""
                type="checkbox"
                checked={showAll}
                onFocus={(event) => setShowAllFocus(event.currentTarget.matches(':focus-visible'))}
                onBlur={() => setShowAllFocus(false)}
                onChange={(e) => {
                  const next = e.target.checked
                  onShowAll?.(next)
                  explain(
                    next
                      ? 'Only the captured vehicle trace is plotted — no other vehicles in this payload.'
                      : 'Showing the selected vehicle’s captured trace.',
                  )
                }}
              />
              <span
                aria-hidden="true"
                className={CHECK_SPAN_CLASS}
                style={showAllFocus ? { outline: '2px solid #006fee', outlineOffset: 2 } : undefined}
              >
                <svg
                  aria-hidden="true"
                  className="z-10 opacity-0 group-data-[selected=true]:opacity-100 pointer-events-none w-4 h-3 transition-opacity motion-reduce:transition-none"
                  role="presentation"
                  viewBox="0 0 17 18"
                >
                  <polyline
                    fill="none"
                    points="1 9 7 14 15 4"
                    stroke="currentColor"
                    strokeDasharray="22"
                    strokeDashoffset="66"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth="2"
                  />
                </svg>
              </span>
              <span className={SHOW_ALL_LABEL_CLASS}>Show All Vehicle</span>
            </label>
          </div>

          {/* ------------------------------------------------------------ */}
          {/* Fleet Overview                                                */}
          {/* ------------------------------------------------------------ */}
          <div
            className="flex-col overflow-hidden h-auto text-foreground box-border bg-content1 outline-none data-[focus-visible=true]:z-10 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-focus data-[focus-visible=true]:outline-offset-2 shadow-small transition-transform-background motion-reduce:transition-none absolute top-1 right-2 z-[9] flex rounded-xl p-2"
            style={{ width: FLEET_OVERVIEW_WIDTH }}
            tabIndex={-1}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <svg fill="none" height="12" viewBox="0 0 16 12" width="16" xmlns="http://www.w3.org/2000/svg">
                  <path
                    d="M14.3594 11.7703C14.6562 12.0171 15.0719 12.0734 15.425 11.9078C15.7781 11.7421 16 11.389 16 11.0015V1.00152C16 0.614023 15.775 0.260898 15.425 0.0952732C15.075 -0.0703518 14.6594 -0.0172268 14.3594 0.232773L9 4.6984V6.00152V7.30465L14.3594 11.7703ZM8 9.00152V6.00152V2.00152V1.00152C8 0.614023 7.775 0.260898 7.425 0.0952732C7.075 -0.0703518 6.65938 -0.0172268 6.35938 0.232773L0.359375 5.23277C0.13125 5.4234 0 5.70465 0 6.00152C0 6.2984 0.13125 6.57965 0.359375 6.77027L6.35938 11.7703C6.65625 12.0171 7.07188 12.0734 7.425 11.9078C7.77813 11.7421 8 11.389 8 11.0015V9.00152Z"
                    fill="#101010"
                  />
                </svg>
                <div className="text-[16px] font-semibold text-black/85">Fleet Overview</div>
              </div>
              <div className="flex flex-col gap-2 undefined">
                <label className="text-base font-normal text-neo-black" />
                <div className="flex items-center gap-1 text-base">
                  <span className="mr-2" />
                  <label
                    className="group relative max-w-fit inline-flex items-center justify-start cursor-pointer touch-none tap-highlight-transparent select-none rounded-full"
                    data-selected={fleetOn ? 'true' : 'false'}
                  >
                    <input
                      aria-label="Fleet Overview"
                      className={CHECK_INPUT_CLASS}
                      role="switch"
                      type="checkbox"
                      checked={fleetOn}
                      onFocus={(event) => setFleetFocus(event.currentTarget.matches(':focus-visible'))}
                      onBlur={() => setFleetFocus(false)}
                      onChange={(e) => {
                        const next = e.target.checked
                        onFleet?.(next)
                        explain(
                          next
                            ? 'Fleet overview data is not part of the captured payload.'
                            : 'Fleet overview overlay hidden.',
                        )
                      }}
                    />
                    <span
                      aria-hidden="true"
                      className={SWITCH_SPAN_CLASS}
                      style={fleetFocus ? { outline: '2px solid #006fee', outlineOffset: 2 } : undefined}
                    >
                      <span className={SWITCH_KNOB_CLASS} />
                    </span>
                  </label>
                  <span />
                </div>
              </div>
            </div>
          </div>
        </>
      ) : null}

      {notice ? (
        <div
          role="status"
          aria-live="polite"
          className="pointer-events-none absolute z-[10] select-none rounded-lg bg-black px-4 py-2 text-sm text-white shadow-lg"
          style={{ right: 16, bottom: 16 }}
        >
          {notice}
        </div>
      ) : null}
    </div>
  )
}
