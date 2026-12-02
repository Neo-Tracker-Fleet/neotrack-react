const TAB_BASE =
  'z-0 w-full px-3 py-1 flex group relative justify-center items-center cursor-pointer transition-opacity tap-highlight-transparent data-[disabled=true]:cursor-not-allowed data-[disabled=true]:opacity-30 data-[hover-unselected=true]:opacity-disabled outline-none data-[focus-visible=true]:z-10 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-focus data-[focus-visible=true]:outline-offset-2 h-7 text-tiny rounded-small'
const TAB_CONTENT =
  'relative z-10 whitespace-nowrap transition-colors text-default-500 group-data-[selected=true]:text-warning-foreground'
const TABLIST =
  'flex p-1 h-fit gap-2 items-center flex-nowrap overflow-x-scroll scrollbar-hide bg-default-100 rounded-medium'
const PILL =
  'relative max-w-fit min-w-min inline-flex items-center justify-between box-border whitespace-nowrap border-medium border-default bg-transparent px-1 h-6 text-tiny rounded-none border-none text-black mt-1 cursor-default'

/** Stable ids for the Maps/Timeline tabs and the strip they swap. */
const VIEW_PANEL_ID = 'live-view-panel'
const viewTabId = (id: 'maps' | 'timeline') => `live-view-${id}`

function MapsTimelineTabs({
  tab,
  onTab,
  timelineDisabled,
  compact = false,
}: {
  tab: 'maps' | 'timeline'
  onTab: (t: 'maps' | 'timeline') => void
  timelineDisabled?: boolean
  compact?: boolean
}) {
  return (
    <div className="w-1/4" style={compact ? { width: 'auto', flexShrink: 0 } : undefined}>
      <div className="inline-flex py-3" data-slot="base">
        <div
          aria-label="Map view"
          aria-orientation="horizontal"
          className={TABLIST}
          data-slot="tabList"
          role="tablist"
          onKeyDown={(event) => {
            const isArrow = event.key === 'ArrowRight' || event.key === 'ArrowLeft'
            const isJump = event.key === 'Home' || event.key === 'End'
            if (!isArrow && !isJump) return
            event.preventDefault()
            const tabs = Array.from(
              event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]:not([disabled])'),
            )
            if (!tabs.length) return
            if (isJump) {
              const target = event.key === 'Home' ? tabs[0] : tabs[tabs.length - 1]
              target.click()
              target.focus()
              return
            }
            const at = tabs.findIndex((tab) => tab === document.activeElement)
            const step = event.key === 'ArrowRight' ? 1 : tabs.length - 1
            const next = tabs[(at + step) % tabs.length]
            next.click()
            next.focus()
          }}
        >
          {(
            [
              { id: 'maps', label: 'Maps', key: '1' },
              { id: 'timeline', label: 'Timeline', key: '2' },
            ] as const
          ).map(({ id, label, key }) => {
            const selected = tab === id
            const disabled = id === 'timeline' && timelineDisabled
            return (
              <button
                key={id}
                id={viewTabId(id)}
                aria-selected={selected}
                aria-disabled={disabled ? 'true' : undefined}
                className={TAB_BASE}
                data-disabled={disabled ? 'true' : undefined}
                data-key={key}
                data-selected={selected}
                data-slot="tab"
                disabled={disabled}
                role="tab"
                tabIndex={selected ? 0 : -1}
                title={disabled ? 'Timeline is not available for trip routes in this captured build' : undefined}
                type="button"
                onClick={() => !disabled && onTab(id)}
              >
                {selected ? (
                  <span
                    className="absolute z-0 inset-0 rounded-small bg-warning text-warning-foreground"
                    data-slot="cursor"
                    style={{ opacity: 1 }}
                  />
                ) : null}
                <div className={TAB_CONTENT} data-slot="tabContent">
                  <div className="flex flex-col">
                    <span>{label}</span>
                  </div>
                </div>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}

function LiveLegend({ compact = false }: { compact?: boolean }) {
  return (
    <div className="flex" style={compact ? { flexWrap: 'wrap', rowGap: 4 } : undefined}>
      <div className={PILL}>
        <span className="w-2 h-2 ml-1 rounded-full bg-danger" />
        <span className="flex-1 text-inherit font-normal px-1">5min+</span>
      </div>
      <div className={PILL}>
        <span className="w-2 h-2 ml-1 rounded-full bg-warning" />
        <span className="flex-1 text-inherit font-normal px-1">3min+</span>
      </div>
      <div className={PILL}>
        <span className="w-2 h-2 ml-1 rounded-full bg-primary" />
        <span className="flex-1 text-inherit font-normal px-1">&lt;3min</span>
      </div>
      <div className={PILL}>
        <span
          className="flex relative justify-center items-center box-border overflow-hidden align-middle z-0 outline-none data-[focus-visible=true]:z-10 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-focus data-[focus-visible=true]:outline-offset-2 text-tiny bg-default text-default-foreground rounded-full flex-shrink-0 w-4 h-4"
          tabIndex={-1}
        >
          <img
            alt="JW"
            className="flex object-cover w-full h-full transition-opacity !duration-500 opacity-0 data-[loaded=true]:opacity-100"
            data-loaded="true"
            src="/images/boarding_change.png"
          />
        </span>
        <span className="flex-1 text-inherit font-normal px-1 pl-0.5">Stop</span>
      </div>
      <p />
      <p />
      <p />
      <p />
    </div>
  )
}

/**
 * The 28×28 slot to the right of the legend.
 *
 * The reference renders the count ring only while the vehicle request is in
 * flight; once it settles the slot stays as an empty `h-7 w-7` spacer. Our
 * first build always spun the ring, so `/live` looked permanently loading even
 * after the dashboard had resolved.
 */
function VehicleSpinner({ count, loading }: { count: number | string; loading: boolean }) {
  if (!loading) return <div className="h-7 w-7" />
  return (
    <div className="h-7 w-7">
      <div aria-label="Loading" className="relative inline-flex flex-col items-center justify-center gap-0">
        <div className="relative flex h-7 w-7">
          <i className="absolute w-full h-full rounded-full animate-spinner-ease-spin border-solid border-t-transparent border-l-transparent border-r-transparent border-3 border-b-success" />
          <i className="absolute w-full h-full rounded-full opacity-75 animate-spinner-linear-spin border-dotted border-t-transparent border-l-transparent border-r-transparent border-3 border-b-success" />
        </div>
        <span className="dark:text-foreground-dark font-regular text-medium text-foreground">
          <span className="absolute left-[37%] top-[13%] text-xs">{count}</span>
        </span>
      </div>
    </div>
  )
}

interface LiveMapHeaderProps {
  variant: 'live' | 'trips'
  tab: 'maps' | 'timeline'
  onTab: (t: 'maps' | 'timeline') => void
  /** Vehicle count printed inside the loading ring; `—`/`…` while unknown. */
  count?: number | string
  /** True only while the dashboard request is in flight (ring, then spacer). */
  countLoading?: boolean
  /**
   * `true` when the dashboard request failed and no vehicles could be read.
   * The ring is then removed rather than showing a dashed `—` that still
   * looks like a spinner about to settle; the map region names the failure.
   */
  countUnavailable?: boolean
  /** Timeline only: the routes offered by the route picker. */
  routes?: Array<{ routeId: string | number; routeName: string }>
  routeId?: string | number | null
  onRoute?: (id: string) => void
  /** Stacked layout (< 1200px): let the strip wrap instead of overflowing. */
  compact?: boolean
}

/** The strip above the map: Maps/Timeline tabs + the tab-specific legend. */
export default function LiveMapHeader({
  variant,
  tab,
  onTab,
  count = 3,
  countLoading = false,
  countUnavailable = false,
  routes = [],
  routeId,
  onRoute,
  compact = false,
}: LiveMapHeaderProps) {
  /* The captured strip is one nowrap row. Below 1200px it is wider than the
     content column, so the row wraps instead of pushing the document wider. */
  const rowStyle = compact ? { flexWrap: 'wrap' as const, rowGap: 4 } : undefined
  // The Timeline view swaps the legend set and adds a route picker.
  if (tab === 'timeline') {
    const selected =
      routes.find((r) => String(r.routeId) === String(routeId ?? routes[0]?.routeId))?.routeName ??
      'Please select route'
    return (
      <div className="border-b border-gray-200 bg-neo-white py-0">
        <div className="flex items-center justify-between px-5" style={rowStyle}>
          <MapsTimelineTabs tab={tab} onTab={onTab} compact={compact} />
          <div className="w-full gap-1" id="PlayBackHistory">
            {/* One panel, swapped in place: both tabs point their label at this
                strip, so it carries `aria-labelledby` rather than the tabs
                claiming an `aria-controls` panel of their own. */}
            <div
              id={VIEW_PANEL_ID}
              aria-labelledby={viewTabId('timeline')}
              className="flex justify-end"
              role="tabpanel"
            >
              <div className="flex w-full max-w-sm items-center gap-2">
                <div
                  className="group flex flex-col w-full relative justify-end transition-background motion-reduce:transition-none !duration-150"
                  data-filled="true"
                  data-slot="base"
                >
                  <div className="w-full flex flex-col" data-slot="mainWrapper">
                    <div className="relative w-full rounded-large focus-within:ring-2 focus-within:ring-focus">
                      <button
                        className="relative gap-3 w-full inline-flex flex-row items-center shadow-sm outline-none tap-highlight-transparent border-medium border-default-200 data-[hover=true]:border-default-400 h-8 min-h-8 px-2 rounded-large transition-colors motion-reduce:transition-none border-none bg-gray-500/50"
                        type="button"
                        aria-label="routes"
                        aria-haspopup="listbox"
                        tabIndex={-1}
                        aria-hidden="true"
                      >
                        <div
                          className="inline-flex h-full w-[calc(100%_-_theme(spacing.6))] min-h-4 items-center gap-1.5 box-border"
                          data-slot="innerWrapper"
                        >
                          <span
                            className="text-foreground-500 font-normal w-full text-start group-data-[has-value=true]:text-default-foreground text-small truncate"
                            data-slot="value"
                          >
                            {selected}
                          </span>
                        </div>
                        <svg
                          aria-hidden="true"
                          className="absolute end-3 w-4 h-4 transition-transform duration-150 ease motion-reduce:transition-none"
                          fill="none"
                          height="1em"
                          stroke="currentColor"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          strokeWidth="1.5"
                          viewBox="0 0 24 24"
                          width="1em"
                        >
                          <path d="m6 9 6 6 6-6" />
                        </svg>
                      </button>
                      <select
                        aria-label="routes"
                        className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
                        value={String(routeId ?? routes[0]?.routeId ?? '')}
                        onChange={(e) => onRoute?.(e.target.value)}
                      >
                        {routes.length === 0 ? <option value="">No routes available</option> : null}
                        {routes.map((r) => (
                          <option key={r.routeId} value={String(r.routeId)}>
                            {r.routeName}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              </div>
              <div className="col-span-2 flex items-center justify-end">
                <div className="flex">
                  <p />
                  <p />
                  <p />
                  <p />
                  <div className={PILL}>
                    <span className="w-2 h-2 ml-1 rounded-full bg-warning" />
                    <span className="flex-1 text-inherit font-normal px-1">Arrived at stop</span>
                  </div>
                  <div className={PILL}>
                    <span className="w-2 h-2 ml-1 rounded-full bg-danger" />
                    <span className="flex-1 text-inherit font-normal px-1">Not arrived at stop</span>
                  </div>
                  <div className={PILL}>
                    <span
                      className="flex relative justify-center items-center box-border overflow-hidden align-middle z-0 text-tiny bg-default text-default-foreground rounded-full flex-shrink-0 w-4 h-4"
                      tabIndex={-1}
                    >
                      <img alt="JW" className="flex object-cover w-full h-full" data-loaded="true" src="/images/tick.png" />
                    </span>
                    <span className="flex-1 text-inherit font-normal px-1 pl-0.5">Card tapped</span>
                  </div>
                  <div className={PILL}>
                    <span
                      className="flex relative justify-center items-center box-border overflow-hidden align-middle z-0 text-tiny bg-default text-default-foreground rounded-full flex-shrink-0 w-4 h-4"
                      tabIndex={-1}
                    >
                      <img alt="JW" className="flex object-cover w-full h-full" data-loaded="true" src="/images/wrong.png" />
                    </span>
                    <span className="flex-1 text-inherit font-normal px-1 pl-0.5">Card not tapped</span>
                  </div>
                </div>
                {countUnavailable ? null : <VehicleSpinner count={count} loading={countLoading} />}
              </div>
            </div>
          </div>
        </div>
      </div>
    )
  }

  if (variant === 'trips') {
    return (
      <div className="border-b border-gray-200 bg-neo-white py-0">
        <div className="flex items-center justify-between px-5" style={rowStyle}>
          <MapsTimelineTabs tab={tab} onTab={onTab} timelineDisabled compact={compact} />
          <div className="w-full gap-1" id="PlayBackHistory">
            <div className="flex justify-end">
              <div className="flex w-full max-w-sm items-center gap-2" />
            </div>
          </div>
          {/* Timeline is disabled on this variant, so the panel always carries
              the Maps tab's legend. */}
          <div
            id={VIEW_PANEL_ID}
            aria-labelledby={viewTabId('maps')}
            className="flex w-3/4 items-center justify-end"
            style={compact ? { width: '100%', flexWrap: 'wrap', justifyContent: 'flex-start', rowGap: 4 } : undefined}
            role="tabpanel"
          >
            <div className="mr-2 flex items-center gap-1 text-[13px] font-medium">
              <div className="relative shadow-black/5 shadow-none rounded-large" style={{ maxWidth: 'fit-content' }}>
                <img
                  alt="Boarding Point Covered"
                  className="relative z-10 opacity-0 shadow-black/5 data-[loaded=true]:opacity-100 shadow-none transition-transform-opacity motion-reduce:transition-none !duration-300 h-6 w-6 items-center rounded-none"
                  data-loaded="true"
                  src="/images/bpcoverd.svg"
                />
              </div>
              <span>Boarding Point Covered</span>
            </div>
            <div className="flex items-center gap-1 text-[13px] font-medium">
              <div className="relative shadow-black/5 shadow-none rounded-large" style={{ maxWidth: 'fit-content' }}>
                <img
                  alt="Boarding Point Uncovered"
                  className="relative z-10 opacity-0 shadow-black/5 data-[loaded=true]:opacity-100 shadow-none transition-transform-opacity motion-reduce:transition-none !duration-300 h-6 w-6 items-center rounded-none"
                  data-loaded="true"
                  src="/images/bpuncoverd.svg"
                />
              </div>
              <span>Boarding Point Uncovered</span>
            </div>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="border-b border-gray-200 bg-neo-white py-0">
      <div className="flex items-center justify-between px-5" style={rowStyle}>
        <MapsTimelineTabs tab={tab} onTab={onTab} compact={compact} />
        <div className="w-full gap-1" id="PlayBackHistory">
          <div
            id={VIEW_PANEL_ID}
            aria-labelledby={viewTabId('maps')}
            className="flex justify-end"
            role="tabpanel"
          >
            <div className="flex w-full max-w-sm items-center gap-2" />
            <div className="col-span-2 flex items-center justify-end">
              <LiveLegend compact={compact} />
              {countUnavailable ? null : <VehicleSpinner count={count} loading={countLoading} />}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
