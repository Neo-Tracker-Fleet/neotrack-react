import { useCallback, useEffect, useMemo, useState } from 'react'
import { useDashboard } from '@/api/queries'
import { useRoutes } from '@/api/data'
import type { VehicleView } from '@/api/types'
import { useApiFailure } from '@/components/apiFailure'
import { useGrayscaleText } from '@/app/grayscaleText'
import HistoryPanel from './live/HistoryPanel'
import LiveMap from './live/LiveMap'
import LiveMapHeader from './live/LiveMapHeader'
import LiveRail, { type LiveFilter } from './live/LiveRail'
import LiveTimeline from './live/LiveTimeline'
import TripsPanel from './live/TripsPanel'
import type { TrackTab } from './live/TrackTabs'
import { useViewportWidth } from './live/useViewportWidth'

/**
 * Track screen (`/live`).
 *
 * The reference build renders three sibling screens behind one tab rail:
 *
 *  - **Live**  — left rail with the counter tabs + vehicle cards, map on the right
 *                with the "Show All Vehicle" / "Fleet Overview" chips as real DOM.
 *  - **Trips** — the same rail but its scroll body is a search row plus five trip
 *                accordions; the map is a snapshot that already has its chips baked in.
 *  - **History** — a completely different layout (its own `main` / `header` / `section`
 *                grid, date-range toolbar, per-vehicle replay cards).
 *
 * Live and Trips share the `aside + section` frame; History owns its whole page.
 */
const TRACK_TABS: TrackTab[] = ['live', 'trips', 'history']

/** The rail is the screen's primary navigation, so it has to be addressable:
 *  `/live#trips` used to open on Live, and going to another route and pressing
 *  Back always returned to Live, dropping the tab the reader was on. */
function tabFromHash(): TrackTab {
  const raw = window.location.hash.replace(/^#/, '').toLowerCase()
  return (TRACK_TABS as string[]).includes(raw) ? (raw as TrackTab) : 'live'
}

export default function LivePage() {
  const [tab, setTab] = useState<TrackTab>(() => tabFromHash())

  useEffect(() => {
    const sync = () => setTab(tabFromHash())
    window.addEventListener('hashchange', sync)
    window.addEventListener('popstate', sync)
    return () => {
      window.removeEventListener('hashchange', sync)
      window.removeEventListener('popstate', sync)
    }
  }, [])

  /* `replaceState`, not `pushState`: the rail is a view switch inside one page,
     and the app's other in-page switchers also keep history depth at one entry
     per route. */
  const selectTab = useCallback((next: TrackTab) => {
    setTab(next)
    const { pathname, search } = window.location
    history.replaceState(null, '', next === 'live' ? `${pathname}${search}` : `${pathname}${search}#${next}`)
  }, [])

  /** Live and Trips are the screens the reference paints with grayscale AA. */
  useGrayscaleText(tab !== 'history')

  if (tab === 'history') {
    return <HistoryPanel tab={tab} onTab={selectTab} />
  }

  return tab === 'live' ? (
    <LiveScreen tab={tab} onTab={selectTab} />
  ) : (
    <TripsScreen tab={tab} onTab={selectTab} />
  )
}

function LiveScreen({ tab, onTab }: { tab: TrackTab; onTab: (next: TrackTab) => void }) {
  const { data, isPending } = useDashboard()
  const vehicles: VehicleView[] = data ?? []
  const { data: routesPayload } = useRoutes()
  const { paths: failingPaths } = useApiFailure()
  const dashboardFailed = failingPaths.includes('/api/dashboard')
  /**
   * The spinner ring prints the vehicle count. A failed dashboard resolves the
   * empty fallback, so `vehicles.length` would print a settled `0` that reads
   * as "this fleet is empty". In flight the count is unknown (`…`) and after a
   * failed load the ring is removed entirely: a dashed ring with `—` still
   * looks like a control that is merely mid-load. The map note states the
   * failure in words instead. Only a settled response prints a number.
   */
  const dashboardUnavailable = !isPending && dashboardFailed && vehicles.length === 0
  const ringCount: number | string = isPending ? '…' : dashboardUnavailable ? '—' : vehicles.length
  const [mapTab, setMapTab] = useState<'maps' | 'timeline'>('maps')
  const [satellite, setSatellite] = useState(false)
  const [filter, setFilter] = useState<LiveFilter>('All')
  const [showAll, setShowAll] = useState(false)
  const [fleetOn, setFleetOn] = useState(false)

  /**
   * The Timeline picker lists the routes of the vehicle selected in the rail.
   * The reference defaults to the first card (`01_TN 00 XX 0000`, `R01_M_T01`);
   * scoping to the *last* vehicle listed the wrong route family.
   */
  const [selectedVehicleId, setSelectedVehicleId] = useState<string | null>(null)
  const selectedVehicle =
    vehicles.find((vehicle) => vehicle.clientId === selectedVehicleId) ?? vehicles[0]
  const selectedVehicleName = selectedVehicle?.name
  const routes = useMemo(() => {
    const all = routesPayload?.reportData ?? []
    const scoped = selectedVehicleName ? all.filter((r) => r.vehicleName === selectedVehicleName) : []
    return (scoped.length ? scoped : all).map((r) => ({
      routeId: r.routeId,
      routeName: r.routeName,
    }))
  }, [routesPayload, selectedVehicleName])

  const [routeId, setRouteId] = useState<string | number | null>(null)
  const activeRoute = routeId ?? routes[0]?.routeId ?? null

  /* The compiled stylesheet does not ship `md:flex-1`, so below 1024px the
     rail stayed 360px wide and the map section kept a 459px min-content width:
     at 390px the document measured 850px wide. Below 1200px the two panes
     stack instead — the rail keeps its own scroll area above a full-width map. */
  const viewportWidth = useViewportWidth()
  const stacked = viewportWidth < 1200

  return (
    <div
      role="tabpanel"
      id="track-panel-live"
      aria-labelledby="track-tab-live"
      className="flex w-full"
      style={
        stacked
          ? { flexDirection: 'column', height: 'auto', minHeight: 'calc(100vh - 63px)' }
          : { height: 'calc(100vh - 63px)' }
      }
    >
      <LiveRail
        tab={tab}
        onTab={onTab}
        vehicles={vehicles}
        loading={isPending}
        filter={filter}
        onFilter={setFilter}
        selectedId={selectedVehicleId}
        onSelect={setSelectedVehicleId}
        compact={stacked}
      />

      <section
        className="h-full md:flex-1"
        style={
          stacked
            ? { flex: '0 0 auto', minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column' }
            : { minWidth: 0 }
        }
      >
        {/* The shell owns the only `h1` (sr-only, the page name). Every route
            repeats that name as an `h2` so the outline starts where the other
            screens start; this map has no painted title of its own. */}
        <h2 className="sr-only">Live Tracking</h2>
        <LiveMapHeader
          variant="live"
          tab={mapTab}
          onTab={setMapTab}
          count={ringCount}
          countLoading={isPending}
          countUnavailable={dashboardUnavailable}
          routes={routes}
          routeId={activeRoute}
          onRoute={setRouteId}
          compact={stacked}
        />
        {mapTab === 'timeline' ? (
          <div style={stacked ? { flex: '1 1 auto', minHeight: 0 } : undefined}>
            <LiveTimeline routeId={activeRoute} />
          </div>
        ) : (
          <div
            style={
              stacked
                ? {
                    /* The capture is 965×777. The map plane scales to the box
                       width, so its height is width × 777/965; if the wrapper
                       kept the leftover flex height instead, the bottom of the
                       plane (and Google's zoom/location controls baked into
                       it) was clipped by `overflow: hidden` on a page that
                       could not scroll. Size the wrapper to the same aspect
                       ratio and let the page scroll to it. */
                    width: '100%',
                    aspectRatio: '965 / 777',
                    flex: '0 0 auto',
                  }
                : { height: 'calc(100% - 60px)' }
            }
          >
            <LiveMap
              state={satellite ? 'satellite' : 'live'}
              chips
              dataUnavailable={dashboardUnavailable}
              fleetOn={fleetOn}
              onFleet={setFleetOn}
              onSatellite={setSatellite}
              onShowAll={setShowAll}
              showAll={showAll}
            />
          </div>
        )}
      </section>
    </div>
  )
}

function TripsScreen({ tab, onTab }: { tab: TrackTab; onTab: (next: TrackTab) => void }) {
  const [mapTab, setMapTab] = useState<'maps' | 'timeline'>('maps')
  const viewportWidth = useViewportWidth()
  const stacked = viewportWidth < 1200

  return (
    <div
      role="tabpanel"
      id="track-panel-trips"
      aria-labelledby="track-tab-trips"
      className="flex w-full"
      style={
        stacked
          ? { flexDirection: 'column', height: 'auto', minHeight: 'calc(100vh - 63px)' }
          : { height: 'calc(100vh - 63px)' }
      }
    >
      {/* Trips renders its accordions before the map section, so the sr-only
          page-level `h2` has to sit at the top of the panel: without it the
          first heading in the document was the accordion's `h3 "User Details"`,
          breaking the h1 → h2 → h3 order. */}
      <h2 className="sr-only">Live Tracking</h2>
      <TripsPanel tab={tab} onTab={onTab} compact={stacked} />

      <section
        className="h-full md:flex-1"
        style={
          stacked
            ? { flex: '0 0 auto', minWidth: 0, minHeight: 0, display: 'flex', flexDirection: 'column' }
            : { minWidth: 0 }
        }
      >
        <LiveMapHeader variant="trips" tab={mapTab} onTab={setMapTab} compact={stacked} />
        <div
          style={
            stacked
              ? { width: '100%', aspectRatio: '965 / 777', flex: '0 0 auto' }
              : { height: 'calc(100% - 60px)' }
          }
        >
          <LiveMap state="trips" />
        </div>
      </section>
    </div>
  )
}
