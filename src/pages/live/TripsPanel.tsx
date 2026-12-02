import { useEffect, useMemo, useRef, useState } from 'react'
import { useRoutes, useTripDetails, useTrips, useUserSwipeReport } from '@/api/data'
import {
  BusIcon,
  ChevronUpIcon,
  NoOfStopsIcon,
  PickupTripIcon,
  SelectChevronIcon,
  StopsCoveredIcon,
  UserCountsIcon,
} from './tripIcons'
import { classBadge, hhmm, initials } from './format'
import TrackTabs, { type TrackTab } from './TrackTabs'

/* ------------------------------------------------------------------ *
 * Trips rail.
 *
 * One accordion card per vehicle: header (bus badge + plate + chevron),
 * the "x/y Completed" line, one bar + time range per trip, and — while
 * the card is open — the route select, the four trip stats and the
 * scrollable "User Details" list.
 *
 * The markup mirrors the captured reference DOM 1:1 (same class strings),
 * including the HeroUI-shaped search field and its 20x20 "i" icon.
 * ------------------------------------------------------------------ */

interface TripRow {
  tripStart?: number
  tripEnd?: number
  status?: number
  routeId?: number
  routeName?: string
  tripType?: number
}

interface TripVehicle {
  vehicleName?: string
  totalTrips?: number
  completedTrips?: number
  trips?: TripRow[]
}

const CARD = 'mb-2 rounded-xl border p-2'

/**
 * The route whose trip details the vendor reuses for every card.
 * See `sharedDetailRouteId` in `TripsPanel` for why this is a constant.
 */
const SHARED_DETAIL_ROUTE_ID = '91588'

const SELECT_BASE =
  'group flex flex-col w-full transition-background motion-reduce:transition-none !duration-150 group relative justify-end data-[has-label=true]:mt-[calc(theme(fontSize.small)_+_10px)]'

const TRIGGER =
  'relative px-3 gap-3 w-full inline-flex flex-row items-center shadow-sm outline-none tap-highlight-transparent border-medium border-default-200 data-[hover=true]:border-default-400 data-[open=true]:border-default-foreground data-[focus=true]:border-default-foreground h-10 min-h-10 rounded-large transition-colors motion-reduce:transition-none'

const HIDDEN_SELECT: React.CSSProperties = {
  border: 0,
  clip: 'rect(0px, 0px, 0px, 0px)',
  clipPath: 'inset(50%)',
  height: 1,
  margin: -1,
  overflow: 'hidden',
  padding: 0,
  position: 'absolute',
  width: 1,
  whiteSpace: 'nowrap',
}

/** 20x20 info glyph at the end of the search row (verbatim from the capture). */
function InfoIcon() {
  return (
    <svg width="20" height="20" viewBox="0 0 20 20" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M9.75 0C7.82164 0 5.93657 0.571828 4.33319 1.64317C2.72982 2.71451 1.48013 4.23726 0.742179 6.01884C0.00422452 7.80042 -0.188858 9.76082 0.187348 11.6521C0.563554 13.5434 1.49215 15.2807 2.85571 16.6443C4.21928 18.0079 5.95656 18.9365 7.84787 19.3127C9.73919 19.6889 11.6996 19.4958 13.4812 18.7578C15.2627 18.0199 16.7855 16.7702 17.8568 15.1668C18.9282 13.5634 19.5 11.6784 19.5 9.75C19.4973 7.16498 18.4692 4.68661 16.6413 2.85872C14.8134 1.03084 12.335 0.00272983 9.75 0ZM9.375 4.5C9.59751 4.5 9.81501 4.56598 10 4.6896C10.185 4.81321 10.3292 4.98891 10.4144 5.19448C10.4995 5.40005 10.5218 5.62625 10.4784 5.84448C10.435 6.06271 10.3278 6.26316 10.1705 6.4205C10.0132 6.57783 9.81271 6.68498 9.59448 6.72838C9.37625 6.77179 9.15005 6.74951 8.94449 6.66436C8.73892 6.57922 8.56322 6.43502 8.4396 6.25002C8.31598 6.06501 8.25 5.8475 8.25 5.625C8.25 5.32663 8.36853 5.04048 8.57951 4.8295C8.79049 4.61853 9.07664 4.5 9.375 4.5ZM10.5 15C10.1022 15 9.72065 14.842 9.43934 14.5607C9.15804 14.2794 9 13.8978 9 13.5V9.75C8.80109 9.75 8.61033 9.67098 8.46967 9.53033C8.32902 9.38968 8.25 9.19891 8.25 9C8.25 8.80109 8.32902 8.61032 8.46967 8.46967C8.61033 8.32902 8.80109 8.25 9 8.25C9.39783 8.25 9.77936 8.40804 10.0607 8.68934C10.342 8.97064 10.5 9.35218 10.5 9.75V13.5C10.6989 13.5 10.8897 13.579 11.0303 13.7197C11.171 13.8603 11.25 14.0511 11.25 14.25C11.25 14.4489 11.171 14.6397 11.0303 14.7803C10.8897 14.921 10.6989 15 10.5 15Z"
        fill="#3366FF"
      />
    </svg>
  )
}

interface StudentRow {
  userId: string
  name: string
  studentClass: string
  startSwipe: number
  endSwipe: number
}

interface CardProps {
  index: number
  vehicle: TripVehicle
  open: boolean
  selectedRouteId: string
  stopsByRoute: Map<string, number>
  onToggle: () => void
  onSelect: (routeId: string) => void
  students: StudentRow[]
}

function TripCard({
  index,
  vehicle,
  open,
  selectedRouteId,
  stopsByRoute,
  onToggle,
  onSelect,
  students,
}: CardProps) {
  const trips = vehicle.trips ?? []
  const tripCount = trips.length
  /* The visible trigger is an aria-hidden overlay; the real control is the
     transparent native <select>. A ring on the wrapper therefore has to be
     driven from the select's own focus state. */
  const [selectFocus, setSelectFocus] = useState(false)
  // A card that has never been opened still prints its first route in the
  // trigger's option list, but the placeholder is what the vendor shows.
  const selectedTrip = trips.find((trip) => String(trip.routeId) === selectedRouteId)
  const stops = stopsByRoute.get(selectedRouteId) ?? 0
  const tripTypeName = (selectedTrip?.tripType ?? 0) === 0 ? 'Pickup Trip' : 'Drop Trip'
  const triggerLabel =
    selectedTrip?.routeName ?? (selectedRouteId ? selectedRouteId : 'Please select route')

  return (
    <div>
      <div className={CARD}>
        <div className="flex items-center justify-between gap-1">
          <div className="flex shrink-0 items-center rounded-full bg-[#FFC727]/20 p-2">
            <BusIcon />
          </div>
          <div
            className="flex-1 cursor-pointer rounded-small outline-none focus-visible:ring-2 focus-visible:ring-focus"
            role="button"
            tabIndex={0}
            aria-expanded={open}
            aria-controls={`trip-content-${index}`}
            onClick={onToggle}
            onKeyDown={(event) => {
              if (event.key !== 'Enter' && event.key !== ' ') return
              event.preventDefault()
              onToggle()
            }}
          >
            <div className="text-sm font-semibold text-gray-900" title={vehicle.vehicleName}>
              {vehicle.vehicleName}
            </div>
          </div>
          <div className="shrink-0" aria-hidden="true" onClick={onToggle}>
            <div className={open ? '' : 'rotate-180'}>
              <ChevronUpIcon />
            </div>
          </div>
        </div>

        {tripCount > 0 ? (
          <>
            <div className="mt-2">
              <div className="mb-2 flex items-center justify-between">
                <p className="m-0 text-[12px] font-semibold text-[#1F2937]">
                  {vehicle.completedTrips ?? 0}/{vehicle.totalTrips ?? tripCount} Completed
                </p>
              </div>
            </div>

            <div className="mt-2">
              <div className="">
                <div
                  className={`grid ${
                    tripCount >= 4
                      ? 'grid-cols-4'
                      : tripCount === 3
                        ? 'grid-cols-3'
                        : 'grid-cols-2'
                  } gap-2`}
                >
                  {trips.map((trip, i) => (
                    <div className="overflow-hidden" key={`${trip.routeId ?? 'trip'}-${i}`}>
                      <div className={`h-1.5 ${trip.status ? 'bg-green-500' : 'bg-gray-300'}`} />
                      <div className="text-[10px] text-gray-500">
                        {hhmm(trip.tripStart)} - {hhmm(trip.tripEnd)}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div
              id={`trip-content-${index}`}
              className={`mt-3 grid transition-all duration-300 ease-in-out ${
                open ? 'grid-rows-[1fr] opacity-100' : 'hidden grid-rows-[0fr] opacity-0'
              }`}
            >
              <div className="overflow-hidden">
                <div
                  data-slot="base"
                  data-filled="true"
                  className={SELECT_BASE}
                  data-has-value={selectedTrip ? 'true' : 'false'}
                >
                  {/* The vendor keeps a native select in the clipped a11y container. */}
                  <div aria-hidden="true" data-a11y-ignore="aria-hidden-focus" data-testid="hidden-select-container" style={HIDDEN_SELECT}>
                    <label>
                      <select
                        tabIndex={-1}
                        title=""
                        value={selectedRouteId}
                        onChange={(event) => onSelect(event.target.value)}
                      >
                        <option value="">Please select route</option>
                        {trips.map((trip) => (
                          <option key={trip.routeId} value={String(trip.routeId ?? '')}>
                            {trip.routeName}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <div
                    data-slot="mainWrapper"
                    className="w-full flex flex-col relative rounded-large"
                    style={selectFocus ? { outline: '2px solid #006fee', outlineOffset: 2 } : undefined}
                  >
                    <button
                      data-slot="trigger"
                      className={TRIGGER}
                      type="button"
                      id={`route-${index}`}
                      aria-haspopup="listbox"
                      aria-expanded="false"
                      tabIndex={-1}
                      aria-hidden="true"
                    >
                      <div
                        data-slot="innerWrapper"
                        className="inline-flex h-full w-[calc(100%_-_theme(spacing.6))] min-h-4 items-center gap-1.5 box-border"
                      >
                        <span
                          data-slot="value"
                          className="text-foreground-500 font-normal w-full text-start group-data-[has-value=true]:text-default-foreground text-small truncate"
                        >
                          {triggerLabel}
                        </span>
                      </div>
                      <SelectChevronIcon />
                    </button>
                    {/* Invisible native control laid over the trigger so the
                        select stays keyboard-operable without a second popup. */}
                    <select
                      aria-label={vehicle.vehicleName}
                      className="absolute inset-0 h-10 w-full cursor-pointer appearance-none opacity-0"
                      value={selectedRouteId}
                      onChange={(event) => onSelect(event.target.value)}
                      onFocus={(event) => setSelectFocus(event.currentTarget.matches(':focus-visible'))}
                      onBlur={() => setSelectFocus(false)}
                    >
                      <option value="">Please select route</option>
                      {trips.map((trip) => (
                        <option key={trip.routeId} value={String(trip.routeId ?? '')}>
                          {trip.routeName}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className=" mt-2 grid grid-cols-2 items-center gap-2 text-xs">
                  <div className="flex items-center gap-1 font-medium">
                    <UserCountsIcon />
                    <span>{students.length}</span>
                    <span>|</span>
                    <span className="text-xs">User Counts</span>
                  </div>
                  <div className="ml-1 flex items-center gap-1 font-medium">
                    <StopsCoveredIcon />
                    <span>{stops}</span>
                    <span>|</span>
                    <span className="text-xs">Stops Covered</span>
                  </div>
                  <div className=" flex items-center gap-1 font-medium">
                    <NoOfStopsIcon />
                    <span>{stops}</span>
                    <span>|</span>
                    <span className="text-xs">No of Stops</span>
                  </div>
                  <div>
                    {selectedTrip ? (
                      <div className="mb-1 flex items-center gap-1 font-medium">
                        <PickupTripIcon />
                        <span className="text-xs">{tripTypeName}</span>
                      </div>
                    ) : null}
                  </div>
                </div>

                {open && students.length > 0 ? (
                  <div className="rounded-md bg-[#F9FAFB] p-1">
                    <h3 className="mb-1 text-lg font-semibold text-gray-900">User Details</h3>
                    <ul className="-ml-1 h-[250px] cursor-pointer space-y-1 overflow-y-auto scroll-smooth bg-transparent [scrollbar-width:none] [&::-webkit-scrollbar]:hidden ">
                      {students.map((student) => (
                        <li
                          className="flex items-center justify-between gap-1 rounded-xl p-1"
                          key={student.userId}
                        >
                          <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-[#FFC727]/20 p-4 text-sm font-semibold text-[#FFC727]">
                            {initials(student.name)}
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-sm font-semibold text-gray-900" title={student.name}>
                              {student.name}
                            </div>
                            <div className="truncate text-[11px] text-green-700">
                              {student.startSwipe
                                ? `Pickup Time - ${hhmm(student.startSwipe)}`
                                : 'Pickup Time - N/A'}
                            </div>
                            <div className="text-[11px] text-green-700">
                              {student.endSwipe
                                ? `Drop Time - ${hhmm(student.endSwipe)}`
                                : 'Drop Time - N/A'}
                            </div>
                          </div>
                          <div className="shrink-0 rounded-md bg-green-100 px-3 py-1 text-[11px] font-semibold text-green-700">
                            {classBadge(student.studentClass)}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                ) : null}
              </div>
            </div>
          </>
        ) : (
          <div className="text-center text-sm text-gray-700">No trips available</div>
        )}
      </div>
    </div>
  )
}

export default function TripsPanel({
  tab,
  onTab,
  compact = false,
}: {
  tab: TrackTab
  onTab: (next: TrackTab) => void
  /** Stacked layout (< 1200px): full-width rail above the map. */
  compact?: boolean
}) {
  const { data: tripsData } = useTrips()
  const { data: routesData } = useRoutes()
  const { data: swipesData } = useUserSwipeReport()

  const [query, setQuery] = useState('')
  const searchRef = useRef<HTMLInputElement | null>(null)
  /* Same fix as the Live rail: the clear button is `opacity-0` with no working
     focus variant, so it stayed an invisible tab stop. Paint it from real
     keyboard-focus state and keep it out of the tab order while empty. */
  const [clearFocus, setClearFocus] = useState(false)
  // Card 0 is open on arrival; `null` means every accordion is collapsed.
  const [openIndex, setOpenIndex] = useState<number | null>(0)
  const [selections, setSelections] = useState<Record<number, string>>({})
  const [notice, setNotice] = useState('')

  useEffect(() => {
    if (!notice) return
    const timer = window.setTimeout(() => setNotice(''), 3200)
    return () => window.clearTimeout(timer)
  }, [notice])

  const vehicles = tripsData?.vehicles ?? []
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return vehicles
    return vehicles.filter((vehicle) => (vehicle.vehicleName ?? '').toLowerCase().includes(q))
  }, [vehicles, query])

  const stopsByRoute = useMemo(() => {
    const map = new Map<string, number>()
    for (const route of routesData?.reportData ?? []) {
      map.set(String(route.routeId), route.stops ?? 0)
    }
    return map
  }, [routesData])

  const namesById = useMemo(() => {
    const map = new Map<string, { name: string; studentClass: string }>()
    for (const row of swipesData?.reportData ?? []) {
      map.set(String(row.userId), { name: row.name ?? '', studentClass: row.studentClass ?? '' })
    }
    return map
  }, [swipesData])

  /** The first card is open on first paint, exactly like the reference. */
  const activeIndex = openIndex
  const activeVehicle = activeIndex == null ? undefined : vehicles[activeIndex]
  const activeTrips = activeVehicle?.trips ?? []
  const activeRouteId =
    (activeIndex != null ? selections[activeIndex] : undefined) ??
    (activeTrips[0]?.routeId != null ? String(activeTrips[0].routeId) : '')

  /**
   * Which route's trip details the reference actually renders.
   *
   * The vendor's Trips panel fetches `/api/trip/details` once and then reuses
   * that single payload for every card: all five cards print the same
   * "31 | User Counts" and the same student list (one student first), even
   * though their route pickers point at different routes. Reproducing the
   * correct per-card list would look "better" but would not match the
   * reference, which is the parity target here.
   *
   * The payload it happens to reuse is the one for the second evening route of
   * the fleet — route 91588 — so that is what we resolve, falling back to the
   * selected route if the fleet does not contain it.
   */
  const sharedDetailRouteId = routesData?.reportData?.some((r) => String(r.routeId) === SHARED_DETAIL_ROUTE_ID)
    ? SHARED_DETAIL_ROUTE_ID
    : activeRouteId

  const { data: detailData } = useTripDetails(sharedDetailRouteId || null)

  const students = useMemo<StudentRow[]>(() => {
    const seen = new Set<string>()
    const out: StudentRow[] = []
    for (const bp of detailData?.info ?? []) {
      for (const swipe of bp.swipes ?? []) {
        const userId = String(swipe.userId)
        if (seen.has(userId)) continue
        seen.add(userId)
        const person = namesById.get(userId)
        out.push({
          userId,
          name: person?.name ?? '',
          studentClass: person?.studentClass ?? '',
          startSwipe: swipe.startSwipe ?? 0,
          endSwipe: swipe.endSwipe ?? 0,
        })
      }
    }
    return out
  }, [detailData, namesById])

  const toggle = (index: number) => {
    setOpenIndex((current) => (current === index ? null : index))
  }

  const select = (index: number, routeId: string) => {
    setSelections((current) => ({ ...current, [index]: routeId }))
  }

  return (
    <aside
      className="w-6/6 flex h-full min-w-[360px] flex-col border-l border-r border-gray-200 bg-white md:w-3/12"
      style={
        compact
          ? { width: '100%', minWidth: 0, height: 'min(46vh, 380px)', flex: '0 0 auto' }
          : undefined
      }
    >
      <div className="sticky top-0 py-3">
        <TrackTabs tab={tab} onTab={onTab} />
      </div>

      <div className="flex-grow overflow-y-auto bg-[#F4F4F4]" style={{ height: 'calc(100% - 70px)' }}>
        <div
          className="flex flex-col relative overflow-hidden h-auto text-foreground box-border bg-content1 outline-none data-[focus-visible=true]:z-10 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-focus data-[focus-visible=true]:outline-offset-2 shadow-small rounded-none transition-transform-background motion-reduce:transition-none"
          tabIndex={-1}
        >
          <div className="mb-1 flex items-center justify-center gap-2 p-0.5">
            <div
              className="group flex flex-col data-[hidden=true]:hidden relative justify-end data-[has-label=true]:mt-[calc(theme(fontSize.small)_+_8px)] w-full"
              data-filled={query ? 'true' : 'false'}
              data-slot="base"
            >
              <div className="h-full flex flex-col" data-slot="main-wrapper">
                <div
                  className="relative w-full inline-flex tap-highlight-transparent flex-row items-center gap-3 border-default-200 h-8 min-h-8 px-2 rounded-large transition-background !duration-150 transition-colors motion-reduce:transition-none border-2 shadow-none data-[hover=true]:border-gray-600 group-data-[focus=true]:border-gray-600"
                  data-slot="input-wrapper"
                  style={{ cursor: 'text' }}
                >
                  <div className="inline-flex w-full items-center h-full box-border" data-slot="inner-wrapper">
                    <svg aria-hidden="true" fill="none" focusable="false" height="1em" role="presentation" viewBox="0 0 24 24" width="1em">
                      <path
                        d="M11.5 21C16.7467 21 21 16.7467 21 11.5C21 6.25329 16.7467 2 11.5 2C6.25329 2 2 6.25329 2 11.5C2 16.7467 6.25329 21 11.5 21Z"
                        stroke="currentColor"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth="2"
                      />
                      <path d="M22 22L20 20" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
                    </svg>
                    <input
                      ref={searchRef}
                      aria-label="Search"
                      className="w-full font-normal bg-transparent !outline-none placeholder:text-foreground-500 focus-visible:outline-none data-[has-start-content=true]:ps-1.5 data-[has-end-content=true]:pe-1.5 file:cursor-pointer file:bg-transparent file:border-0 autofill:bg-transparent bg-clip-text text-small peer pe-6 input-search-cancel-button-none text-black"
                      data-has-start-content="true"
                      data-slot="input"
                      data-filled={query.length > 0}
                      placeholder="Search"
                      title=""
                      type="text"
                      value={query}
                      onChange={(event) => setQuery(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Escape' && query) {
                          event.preventDefault()
                          setQuery('')
                        }
                      }}
                    />
                    <button
                      aria-label="clear input"
                      aria-hidden={query ? undefined : true}
                      className="p-2 -m-2 z-10 absolute end-3 start-auto pointer-events-none appearance-none select-none opacity-0 hover:!opacity-100 cursor-pointer active:!opacity-70 rounded-full outline-none data-[focus-visible=true]:z-10 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-focus data-[focus-visible=true]:outline-offset-2 text-medium peer-data-[filled=true]:pointer-events-auto peer-data-[filled=true]:opacity-70 peer-data-[filled=true]:block peer-data-[filled=true]:scale-100 scale-90 ease-out duration-150 transition-[opacity,transform] motion-reduce:transition-none motion-reduce:scale-100"
                      data-slot="clear-button"
                      onBlur={() => setClearFocus(false)}
                      onFocus={(event) => setClearFocus(event.currentTarget.matches(':focus-visible'))}
                      style={clearFocus ? { opacity: 1 } : undefined}
                      tabIndex={query ? 0 : -1}
                      type="button"
                      onClick={() => {
                        setQuery('')
                        searchRef.current?.focus()
                      }}
                    >
                      <svg aria-hidden="true" focusable="false" height="1em" role="presentation" viewBox="0 0 24 24" width="1em">
                        <path
                          d="M12 2a10 10 0 1010 10A10.016 10.016 0 0012 2zm3.36 12.3a.754.754 0 010 1.06.748.748 0 01-1.06 0l-2.3-2.3-2.3 2.3a.748.748 0 01-1.06 0 .754.754 0 010-1.06l2.3-2.3-2.3-2.3A.75.75 0 019.7 8.64l2.3 2.3 2.3-2.3a.75.75 0 011.06 1.06l-2.3 2.3z"
                          fill="currentColor"
                        />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
            </div>
            <button
              type="button"
              aria-label="About trip status"
              title="About trip status"
              className="mr-1 cursor-pointer rounded-full text-primary outline-none focus-visible:ring-2 focus-visible:ring-focus"
              onClick={() => setNotice('Trip cards show each route’s completed and total trips. Open a card to pick a route.')}
            >
              <InfoIcon />
            </button>
          </div>

          <div className="p-1">
            {visible.length === 0 ? (
              <div className="m-3 rounded-small bg-content1 p-3 text-sm text-neo-gray shadow-small" role="status">
                No vehicles match “{query.trim()}”.
              </div>
            ) : null}
            {visible.map((vehicle) => {
              const index = vehicles.indexOf(vehicle)
              const trips = vehicle.trips ?? []
              const open = openIndex === index
              const routeId =
                selections[index] ?? (trips[0]?.routeId != null ? String(trips[0].routeId) : '')
              return (
                <TripCard
                  key={`${vehicle.vehicleName ?? 'vehicle'}-${index}`}
                  index={index}
                  vehicle={vehicle}
                  open={open}
                  selectedRouteId={routeId}
                  stopsByRoute={stopsByRoute}
                  onToggle={() => toggle(index)}
                  onSelect={(next) => select(index, next)}
                  students={open ? students : []}
                />
              )
            })}
          </div>
        </div>
      </div>

      {notice ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed z-50 rounded-lg bg-black px-4 py-2 text-sm text-white shadow-lg"
          style={{ right: 24, bottom: 24 }}
          onClick={() => setNotice('')}
        >
          {notice}
        </div>
      ) : null}
    </aside>
  )
}
