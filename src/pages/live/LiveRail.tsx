import { useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import type { VehicleView } from '@/api/types'
import { useApiFailure } from '@/components/apiFailure'
import { since } from './format'
import TrackTabs, { type TrackTab } from './TrackTabs'

const STAT_TAB =
  'z-0 w-full px-3 py-1 flex group relative justify-center items-center cursor-pointer transition-opacity tap-highlight-transparent data-[disabled=true]:cursor-not-allowed data-[disabled=true]:opacity-30 data-[hover-unselected=true]:opacity-disabled outline-none data-[focus-visible=true]:z-10 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-focus data-[focus-visible=true]:outline-offset-2 text-small rounded-none h-12'

type Filter = 'All' | 'On Trip' | 'Completed' | 'Not In Trip'

export type LiveFilter = Filter

const FILTERS: Array<{ id: Filter; badge: string }> = [
  { id: 'All', badge: 'bg-default text-default-foreground' },
  { id: 'On Trip', badge: 'bg-primary text-primary-foreground' },
  { id: 'Completed', badge: 'bg-success text-success-foreground' },
  { id: 'Not In Trip', badge: 'bg-warning text-warning-foreground' },
]

interface LiveRailProps {
  tab: TrackTab
  onTab: (next: TrackTab) => void
  vehicles: VehicleView[]
  /** True while `GET /api/dashboard` is still in flight (no vehicles yet). */
  loading?: boolean
  /** Reports the active counter tab so the map can swap to that capture. */
  onFilter?: (next: LiveFilter) => void
  filter?: LiveFilter
  /** Controlled card selection; the Timeline picker follows the selected card. */
  selectedId?: string | null
  onSelect?: (clientId: string) => void
  /** Stacked layout (< 1200px): full-width rail above the map. */
  compact?: boolean
}

/** The Live tab: tabs, All/On Trip/Completed/Not In Trip counters, search + cards. */
export default function LiveRail({
  tab,
  onTab,
  vehicles,
  loading = false,
  filter: filterProp,
  onFilter,
  selectedId,
  onSelect,
  compact = false,
}: LiveRailProps) {
  const [filterState, setFilterState] = useState<Filter>('All')
  const filter = filterProp ?? filterState
  const setFilter = (next: Filter) => {
    setFilterState(next)
    onFilter?.(next)
  }
  const [query, setQuery] = useState('')
  const [selectedState, setSelectedState] = useState<string | null>(null)
  const selected = selectedId ?? selectedState
  const selectVehicle = (clientId: string) => {
    setSelectedState(clientId)
    onSelect?.(clientId)
  }
  const [notice, setNotice] = useState('')
  /* `opacity-0 hover:!opacity-100` has no focus variant in this build's CSS and
     the `data-[focus-visible=true]` utilities never fire, so a focused clear
     button stayed invisible. Paint it from real keyboard-focus state. */
  const [clearFocus, setClearFocus] = useState(false)
  const searchRef = useRef<HTMLInputElement | null>(null)

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 3200)
    return () => clearTimeout(timer)
  }, [notice])

  const counts = useMemo(
    () => ({
      All: vehicles.length,
      'On Trip': vehicles.filter((v) => v.state === 'moving').length,
      Completed: 0,
      'Not In Trip': vehicles.filter((v) => v.state !== 'moving').length,
    }),
    [vehicles],
  )

  // A failed `/api/dashboard` still resolves the tagged empty fallback, so an
  // empty `vehicles` array on top of a failing request means "unknown", not
  // "this fleet has no vehicles". The shell banner names the failure; these
  // counters must not contradict it with settled zeroes.
  const { failing } = useApiFailure()
  const vehiclesUnavailable = failing && vehicles.length === 0
  /**
   * A load in flight may not render a settled zero: in flight the count is
   * unknown (`…`), after a failure it stays unknown (`—`), and only a settled
   * success may print a number.
   */
  const counterLabel = (value: number) => (loading ? '…' : vehiclesUnavailable ? '—' : value)

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    return vehicles.filter((v) => {
      if (q && !v.name.toLowerCase().includes(q)) return false
      if (filter === 'On Trip') return v.state === 'moving'
      if (filter === 'Not In Trip') return v.state !== 'moving'
      if (filter === 'Completed') return false
      return true
    })
  }, [vehicles, filter, query])

  /**
   * Left/Right walk the counter tabs, as a single-tab-stop tablist should.
   * Home/End jump to the first/last tab, matching the vehicle-detail tablist.
   */
  const onTabKey = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const handled = ['ArrowRight', 'ArrowLeft', 'Home', 'End']
    if (!handled.includes(event.key)) return
    event.preventDefault()
    const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]'))
    const current = buttons.findIndex((button) => button === document.activeElement)
    const from = current < 0 ? FILTERS.findIndex((item) => item.id === filter) : current
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? FILTERS.length - 1
          : (from + (event.key === 'ArrowRight' ? 1 : FILTERS.length - 1)) % FILTERS.length
    setFilter(FILTERS[next].id)
    buttons[next]?.focus()
  }

  return (
    <aside
      className="w-6/6 flex h-full min-w-[360px] flex-col border-l border-r border-gray-200 bg-white md:w-3/12"
      style={
        compact
          ? {
              // The parent switches to a column below 1200px, so the rail can
              // no longer be 360px wide: it fills the content width and keeps a
              // capped, scrollable height above the map.
              width: '100%',
              minWidth: 0,
              height: 'min(46vh, 380px)',
              flex: '0 0 auto',
            }
          : undefined
      }
    >
      <div className="sticky top-0 py-3">
        <TrackTabs tab={tab} onTab={onTab} />

        <div className="mt-2 flex w-[99%] items-center justify-center overflow-y-auto rounded-xl bg-gray-100 p-1">
          <div aria-label="Options" className="inline-flex" data-slot="base">
            <div
              aria-label="Options"
              aria-orientation="horizontal"
              className="flex h-fit flex-nowrap overflow-x-scroll scrollbar-hide dark:bg-transparent rounded-none gap-0 w-full items-center p-2 bg-gray-100"
              data-slot="tabList"
              role="tablist"
              onKeyDown={onTabKey}
            >
              {FILTERS.map(({ id, badge }) => {
                const active = filter === id
                return (
                  <button
                    key={id}
                    aria-selected={active}
                    className={STAT_TAB}
                    data-selected={active ? 'true' : 'false'}
                    data-slot="tab"
                    role="tab"
                    tabIndex={active ? 0 : -1}
                    type="button"
                    onClick={() => setFilter(id)}
                  >
                    {active ? (
                      <span
                        className="absolute z-0 h-[2px] bottom-0 shadow-[0_1px_0px_0_rgba(0,0,0,0.05)] rounded-none w-full bg-neo-green"
                        data-slot="cursor"
                        style={{ opacity: 1 }}
                      />
                    ) : null}
                    {/* The reference rasterises these labels with grayscale AA, and
                        the page-level grayscale context already supplies that.
                        Promoting the label into a nested layer as well made Chromium
                        snap each glyph origin to a whole pixel, so every stem landed
                        ~1/3 px off the reference's fractional origin (measured:
                        the y=135..143 band was 409 px with the extra layer and 0 px
                        without it). Keep the label un-promoted. */}
                    <div
                      className="relative z-10 whitespace-nowrap transition-colors text-default-500 group-data-[selected=true]:text-neo-green"
                      data-slot="tabContent"
                    >
                      <div className="flex flex-col items-center justify-center">
                        <span className="text-xs text-neo-black">{id}</span>
                        <div
                          className={`relative max-w-fit min-w-min inline-flex items-center justify-between box-border whitespace-nowrap px-1 h-6 text-tiny rounded-full mb-2 mt-1 ${badge}`}
                        >
                          {/* Do not print "0" before the capture lands — that is
                              indistinguishable from a genuinely empty fleet,
                              and a failed request never settles a count. */}
                          <span className="flex-1 text-inherit font-normal px-1">{counterLabel(counts[id])}</span>
                        </div>
                      </div>
                    </div>
                  </button>
                )
              })}
            </div>
          </div>
        </div>

        <div className="mt-1 flex items-center justify-center gap-2 p-1">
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
                    onChange={(e) => setQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Escape' && query) {
                        e.preventDefault()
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
            aria-label="Filter vehicles"
            title="Advanced filters are not available in this captured build"
            className="group relative inline-flex items-center justify-center box-border appearance-none select-none whitespace-nowrap font-normal overflow-hidden tap-highlight-transparent data-[pressed=true]:scale-[0.97] outline-none data-[focus-visible=true]:z-10 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-focus data-[focus-visible=true]:outline-offset-2 text-tiny gap-2 rounded-small px-0 !gap-0 transition-transform-colors-opacity motion-reduce:transition-none bg-transparent text-default-foreground data-[hover=true]:bg-default/40 min-w-8 h-8 z-10 subpixel-antialiased w-1 flex-none"
            data-slot="trigger"
            type="button"
            onClick={() => setNotice('Advanced filters are not available in this captured build.')}
          >
            <div className="relative shadow-black/5 shadow-none rounded-large" style={{ maxWidth: 'fit-content' }}>
              <img
                alt="filter"
                className="relative z-10 opacity-0 shadow-black/5 data-[loaded=true]:opacity-100 shadow-none transition-transform-opacity motion-reduce:transition-none !duration-300 h-6 w-6 rounded-none"
                data-loaded="true"
                src="/icons/filter.svg"
              />
            </div>
          </button>
        </div>
      </div>

      <div className="flex-grow overflow-y-auto bg-[#F4F4F4]" style={{ height: 'calc(100% - 194px)' }}>
        {loading ? (
          <div className="m-3 rounded-small bg-content1 p-3 text-sm text-neo-gray shadow-small" role="status">
            Loading vehicles…
          </div>
        ) : visible.length === 0 ? (
          <div className="m-3 rounded-small bg-content1 p-3 text-sm text-neo-gray shadow-small" role="status">
            {vehicles.length === 0
              ? vehiclesUnavailable
                ? 'No vehicles — the live vehicle request failed.'
                : 'No vehicles in the captured live payload.'
              : query.trim()
                ? `No vehicles match “${query.trim()}”.`
                : `No ${filter.toLowerCase()} vehicles.`}
          </div>
        ) : null}
        {visible.map((vehicle) => {
          const active = selected ? selected === vehicle.clientId : visible[0]?.clientId === vehicle.clientId
          return (
            <div key={vehicle.clientId}>
              <div
                role="button"
                tabIndex={0}
                // Selection was only painted (ring + tint), so screen readers
                // could not tell which vehicle the map is showing.
                aria-pressed={active}
                aria-label={vehicle.name ?? undefined}
                className={`flex flex-col relative overflow-hidden h-auto text-foreground box-border outline-none data-[focus-visible=true]:z-10 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-focus data-[focus-visible=true]:outline-offset-2 rounded-small transition-transform-background motion-reduce:transition-none m-3 cursor-pointer p-2 ${
                  active
                    ? 'bg-neo-yellow/5 shadow-md ring-1 ring-neo-yellow'
                    : 'bg-content1 shadow-small ring-1 ring-transparent hover:shadow-sm hover:ring-1 hover:ring-gray-200'
                }`}
                onClick={() => selectVehicle(vehicle.clientId)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') selectVehicle(vehicle.clientId)
                }}
              >
                <div className="flex">
                  <div className="grow">
                    <div className="flex flex-col">
                      <div className="flex w-full flex-col">
                        <div className="flex basis-full flex-row items-center gap-1">
                          <p className="w-7/12 truncate p-2 px-2 text-sm font-bold text-neo-black" title={vehicle.name}>
                            {vehicle.name}
                          </p>
                          <p className="w-5/12 text-end text-xs">{since(vehicle.location?.ti)}</p>
                        </div>
                        <div />
                        <div className="flex justify-between">
                          <div className="flex items-center gap-1">
                            <div className="relative shadow-black/5 shadow-none rounded-none" style={{ maxWidth: 'fit-content' }}>
                              <img
                                alt="Distance"
                                className="relative z-10 opacity-0 shadow-black/5 data-[loaded=true]:opacity-100 shadow-none transition-transform-opacity motion-reduce:transition-none !duration-300 rounded-none"
                                data-loaded="true"
                                src="/icons/distance.svg"
                              />
                            </div>
                            <div className="flex items-center whitespace-nowrap">
                              <span className="text-xs font-bold">
                                {((vehicle.distance ?? 0) / 1000).toFixed(2)} kms
                              </span>
                            </div>
                          </div>
                          <div className="flex items-center gap-1">
                            <div className="relative shadow-black/5 shadow-none rounded-none" style={{ maxWidth: 'fit-content' }}>
                              <img
                                alt="speed"
                                className="relative z-10 opacity-0 shadow-black/5 data-[loaded=true]:opacity-100 shadow-none transition-transform-opacity motion-reduce:transition-none !duration-300 rounded-none"
                                data-loaded="true"
                                src="/icons/vehicleSpeed.svg"
                              />
                            </div>
                            <div className="flex items-center whitespace-nowrap">
                              <span className="text-xs font-bold">{vehicle.location?.sp ?? 0} kph</span>
                              <span className="flex items-center text-xs text-neo-gray">
                                <span className="mx-1">|</span>
                                <div className="relative max-w-fit min-w-min inline-flex items-center justify-between box-border whitespace-nowrap px-1 h-6 text-tiny rounded-small bg-transparent text-danger">
                                  <span className="flex-1 text-inherit font-normal px-1">Offline</span>
                                </div>
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="flex flex-none items-center text-lg font-bold">
                    <svg
                      fill="currentColor"
                      height="1em"
                      stroke="currentColor"
                      strokeWidth="0"
                      viewBox="0 0 1024 1024"
                      width="1em"
                      xmlns="http://www.w3.org/2000/svg"
                    >
                      <path d="M271.653 1023.192c-8.685 0-17.573-3.432-24.238-10.097-13.33-13.33-13.33-35.144 0-48.474L703.67 508.163 254.08 58.573c-13.33-13.331-13.33-35.145 0-48.475 13.33-13.33 35.143-13.33 48.473 0L776.38 483.925c13.33 13.33 13.33 35.143 0 48.473l-480.492 480.694c-6.665 6.665-15.551 10.099-24.236 10.099z" />
                    </svg>
                  </div>
                </div>
              </div>
            </div>
          )
        })}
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
