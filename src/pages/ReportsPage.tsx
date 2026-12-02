import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import type { KeyboardEvent as ReactKeyboardEvent, MouseEvent as ReactMouseEvent } from 'react'
import CapturedReport from './reports/CapturedReport'
import ReportDetail from './reports/ReportDetail'
import UncapturedReport from './reports/UncapturedReport'
import { sourceFor } from './reports/reportSources'

const TABS = [
  { label: 'Performance', svg: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"></path><path d="M18 17V9"></path><path d="M13 17V5"></path><path d="M8 17v-3"></path></svg>' },
  { label: 'Attendance', svg: '<svg stroke="currentColor" fill="currentColor" stroke-width="0" viewBox="0 0 256 256" class="h-5 w-5" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg"><path d="M227.79,52.62l-96-32a11.85,11.85,0,0,0-7.58,0l-96,32A12,12,0,0,0,20,63.37,6.05,6.05,0,0,0,20,64v80a12,12,0,0,0,24,0V80.65l23.71,7.9a67.92,67.92,0,0,0,18.42,85A100.36,100.36,0,0,0,46,209.44a12,12,0,1,0,20.1,13.11C80.37,200.59,103,188,128,188s47.63,12.59,61.95,34.55a12,12,0,1,0,20.1-13.11,100.36,100.36,0,0,0-40.18-35.92,67.92,67.92,0,0,0,18.42-85l39.5-13.17a12,12,0,0,0,0-22.76Zm-99.79-8L186.05,64,128,83.35,70,64ZM172,120A44,44,0,1,1,90.94,96.29l33.27,11.09a11.89,11.89,0,0,0,7.58,0l33.27-11.09A43.85,43.85,0,0,1,172,120Z"></path></svg>' },
  { label: 'RFID', svg: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7V5a2 2 0 0 1 2-2h2"></path><path d="M17 3h2a2 2 0 0 1 2 2v2"></path><path d="M21 17v2a2 2 0 0 1-2 2h-2"></path><path d="M7 21H5a2 2 0 0 1-2-2v-2"></path><path d="M7 12h10"></path></svg>' },
  { label: 'Campus', svg: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"></path><circle cx="9" cy="7" r="4"></circle><path d="M22 21v-2a4 4 0 0 0-3-3.87"></path><path d="M16 3.13a4 4 0 0 1 0 7.75"></path></svg>' },
  { label: 'Log', svg: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6h13M8 12h13M8 18h13"></path><path d="M3 6h.01M3 12h.01M3 18h.01"></path></svg>' },
  { label: 'Alert', svg: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"></path></svg>' },
  { label: 'Hardware', svg: '<svg stroke="currentColor" fill="currentColor" stroke-width="0" viewBox="0 0 24 24" class="h-5 w-5" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg"><path fill="none" d="M0 0h24v24H0z"></path><path d="M4 16c0 .88.39 1.67 1 2.22V20c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1h8v1c0 .55.45 1 1 1h1c.55 0 1-.45 1-1v-1.78c.61-.55 1-1.34 1-2.22V6c0-3.5-3.58-4-8-4s-8 .5-8 4v10zm3.5 1c-.83 0-1.5-.67-1.5-1.5S6.67 14 7.5 14s1.5.67 1.5 1.5S8.33 17 7.5 17zm9 0c-.83 0-1.5-.67-1.5-1.5s.67-1.5 1.5-1.5 1.5.67 1.5 1.5-.67 1.5-1.5 1.5zm1.5-6H6V6h12v5z"></path></svg>' },
  { label: 'Fuel', svg: '<svg stroke="currentColor" fill="currentColor" stroke-width="0" viewBox="0 0 16 16" class="h-5 w-5" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg"><path d="M3 2.5a.5.5 0 0 1 .5-.5h5a.5.5 0 0 1 .5.5v5a.5.5 0 0 1-.5.5h-5a.5.5 0 0 1-.5-.5v-5Z"></path><path d="M1 2a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v8a2 2 0 0 1 2 2v.5a.5.5 0 0 0 1 0V8h-.5a.5.5 0 0 1-.5-.5V4.375a.5.5 0 0 1 .5-.5h1.495c-.011-.476-.053-.894-.201-1.222a.97.97 0 0 0-.394-.458c-.184-.11-.464-.195-.9-.195a.5.5 0 0 1 0-1c.564 0 1.034.11 1.412.336.383.228.634.551.794.907.295.655.294 1.465.294 2.081v3.175a.5.5 0 0 1-.5.501H15v4.5a1.5 1.5 0 0 1-3 0V12a1 1 0 0 0-1-1v4h.5a.5.5 0 0 1 0 1H.5a.5.5 0 0 1 0-1H1V2Zm9 0a1 1 0 0 0-1-1H3a1 1 0 0 0-1 1v13h8V2Z"></path></svg>' },
  { label: 'Route Plan', svg: '<svg stroke="currentColor" fill="none" stroke-width="2" viewBox="0 0 24 24" stroke-linecap="round" stroke-linejoin="round" class="h-5 w-5" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg"><path stroke="none" d="M0 0h24v24H0z" fill="none"></path><path d="M3 17h4v4h-4z"></path><path d="M17 3h4v4h-4z"></path><path d="M11 19h5.5a3.5 3.5 0 0 0 0 -7h-8a3.5 3.5 0 0 1 0 -7h4.5"></path></svg>' },
  { label: 'Trip Insights', svg: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 6h13M8 12h13M8 18h13"></path><path d="M3 6h.01M3 12h.01M3 18h.01"></path></svg>' },
]

const GROUPS: { title: string; items: { title: string; desc: string }[] }[] = [
  {
    title: 'Performance Reports',
    items: [
      { title: 'Distance', desc: 'Total miles/kilometers traveled by the vehicle over a specified time period, providing insights into usage patterns and maintenance needs.' },
      { title: 'Speed', desc: 'Average and maximum velocity at which the vehicle travels, useful for analyzing driving behavior and compliance with speed regulations' },
      { title: 'Trips', desc: 'Individual journeys made by the vehicle from start to end points, quantifying frequency of use and typical travel patterns' },
      { title: 'Safety Risk Report', desc: 'Highlights unsafe driving events such as, over-speeding, sudden acceleration and harsh braking during trips and Helps improve driver safety, reduce risks, and ensure a safer journey for passengers.' },
    ],
  },
  {
    title: 'Bus Attendance Reports',
    items: [
      { title: 'Overview', desc: 'Overview data on passenger boarding events across the entire bus fleet, tracking card swipes and entry transactions.' },
      { title: 'All Bus Swipes', desc: 'Comprehensive data on passenger boarding events across the entire bus fleet, tracking card swipes and entry transactions.' },
      { title: 'Trip attendance', desc: 'Track passenger attendance for onward and return trips, including pickup and drop details, vehicle information, swipe status, and wrong swipes.' },
      { title: 'User Swipes', desc: 'Number of access control interactions performed by users with assigned RFID cards, tracking entry/exit patterns, and facility usage.' },
      { title: 'CTT', desc: 'Number of student boarding and drop interactions recorded by the caretaker through CTT device, capturing pickup/drop time, assigned vehicle, and route details for both onward and return trips.' },
    ],
  },
  {
    title: 'RFID Reports',
    items: [
      { title: 'Wrong Swipes', desc: 'Identifies and categorizes invalid or mismatched RFID swipes to detect configuration or usage errors.' },
    ],
  },
  {
    title: 'Campus Attendance Reports',
    items: [
      { title: 'Overview', desc: 'Overview logs campus attendance via UHF/biometric swipes with user identity' },
      { title: 'User Swipes (UHF & Biometric)', desc: 'Logs campus attendance via UHF/biometric swipes with user identity, timing, and entry/exit tracking.' },
      { title: 'Canteen Report', desc: 'Monitors canteen access using UHF swipe data, capturing canteen timings, eligibility status, etc.' },
      { title: 'Gate Attendance', desc: 'The report related to a system that monitors or tracks the pickup activities of a guardian or a designated person.' },
      { title: 'Visitor Report', desc: 'The Visitor Report is related to a system that monitors and tracks visitor entry, exit, and campus presence, including guardian visits, walk-in visitors, and pickup activities.' },
    ],
  },
  {
    title: 'Log Reports',
    items: [
      { title: 'Travel Log', desc: 'Comprehensive record of all vehicle journeys, capturing start/end locations, timestamps, Avg.speed and distances traveled.' },
      { title: 'RFID', desc: 'Check vehicle entry and exit logs.Make sure RFID swipes are assigned correctly.' },
      { title: 'Biometric', desc: 'Check campus attendance records.Make sure biometric logs are assigned correctly.' },
      { title: 'User Histories', desc: 'Chronological records of individual user interactions and activities within the system, capturing patterns of engagement and usage over time.' },
      { title: 'User Credentials', desc: 'Authentication information that verifies identity and grants appropriate system access, typically consisting of usernames and passwords or other verification factors.' },
      { title: 'Capacity Utilization', desc: 'Analyzes vehicle usage efficiency by tracking user counts and trip-type distribution per route.' },
      { title: 'Speed Breach', desc: 'Records speed violations per vehicle to monitor and enforce safe driving behavior.' },
      { title: 'UHF Records', desc: 'Records student scan data with UHF RFID, including date, location, and basic student info for tracking.' },
    ],
  },
  {
    title: 'Alert Reports',
    items: [
      { title: 'Notification', desc: 'Provides a detailed record of all notifications sent through the system, helping you track alerts, monitor communication activity, and review delivery history.' },
      { title: 'Announcement History', desc: 'Shows the complete history of announcements shared in the system, making it easy to review past messages, communication timelines, and important updates.' },
      { title: 'Alert History', desc: 'Provides a detailed history of vehicle and driver alerts generated by the system, helping you monitor driving behaviour, track route and trip events, and review safety incidents.' },
      { title: 'Alcohol Test Report', desc: 'Shows the breath alcohol test result for every trip of the day, highlighting blocked engines, missed tests and caution levels by vehicle and driver.' },
    ],
  },
  {
    title: 'Hardware Status Reports',
    items: [
      { title: 'Biometric', desc: 'This report helps you see which fingerprint or face recognition devices are active and which require maintenance.' },
      { title: 'UHF', desc: 'This report helps you see which long-range RFID scanners (UHF) are working properly and which ones may need attention.' },
    ],
  },
  {
    title: 'Fuel Reports',
    items: [
      { title: 'Fuel Consumption', desc: 'Provides a fleet-level view of fuel usage across all vehicles for the selected period, helping monitor overall consumption, filling, theft, mileage, and fuel-related activity.' },
      { title: 'Fuel Analytics', desc: 'Provides a more detailed, vehicle-specific view for one selected vehicle, including fuel trend, current fuel level, mileage, and estimated driving range.' },
    ],
  },
  {
    title: 'Route Plan Reports',
    items: [
      { title: 'Boarding Point Assignment', desc: 'Displays user boarding point assignment details including route, vehicle, timing, active days, and location coordinates.' },
    ],
  },
  {
    title: 'Trip Insights',
    items: [
      { title: 'Distance Report', desc: 'Displays the total distance travelled by vehicles during the selected period, including trip and operational movement.' },
      { title: 'Trip Summary', desc: 'Provides an overall operational overview including trips, vehicles, occupancy, distance travelled, and key transport performance metrics.' },
    ],
  },
]

/**
 * Reports page ? mirrors the original structure exactly:
 * px-10 py-10 wrapper, text-2xl title, full-width search, sticky tab strip
 * and a two-column grid of h-96 report group cards.
 */
export default function ReportsPage() {
  const [hovered, setHovered] = useState<string | null>(null)
  /** The tab the user last activated. `hovered` is pointer-driven styling and
      must not double as selection: it made every tab announce aria-selected
      ="false" at rest and follow the mouse. */
  const [selectedTab, setSelectedTab] = useState<string | null>(null)
  const [activeCard, setActiveCard] = useState<string | null>(null)
  const [scrollable, setScrollable] = useState<Record<string, boolean>>({})
  const [query, setQuery] = useState('')
  const [openReport, setOpenReport] = useState<{ group: string; report: string } | null>(null)
  const groupRefs = useRef<Record<string, HTMLDivElement | null>>({})
  const ringTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined)
  const triggerRef = useRef<HTMLElement | null>(null)
  const restoreScrollRef = useRef(0)
  const restoreTabRef = useRef<string | null>(null)
  const shouldRestoreRef = useRef(false)

  const groups = useMemo(() => {
    const needle = query.trim().toLowerCase()
    return GROUPS.map((group, index) => ({
      ...group,
      index,
      items: needle
        ? group.items.filter((item) => item.title.toLowerCase().includes(needle))
        : group.items,
    })).filter((group) => group.items.length > 0)
  }, [query])

  /* "Overview" and "Biometric" each appear in two groups, so the launch
     buttons shared an accessible name. Disambiguate only the repeats. */
  const duplicateTitles = useMemo(() => {
    const counts = new Map<string, number>()
    for (const group of GROUPS) {
      for (const item of group.items) counts.set(item.title, (counts.get(item.title) ?? 0) + 1)
    }
    return new Set(Array.from(counts).filter(([, count]) => count > 1).map(([title]) => title))
  }, [])

  const visibleTabs = useMemo(
    () =>
      TABS.map((tab, index) => ({ tab, index, title: GROUPS[index].title })).filter(({ index }) =>
        groups.some((group) => group.index === index),
      ),
    [groups],
  )

  const openSource = useMemo(
    () => (openReport ? sourceFor(openReport.group, openReport.report) : null),
    [openReport],
  )

  /*
   * The rail selects a group, but the search box can hide the group that is
   * selected. Keeping that title would leave zero tabs `aria-current` and every
   * tab `tabindex="-1"`, i.e. the rail vanished from the keyboard. Fall back to
   * the first group still on screen.
   */
  const selectedTitle = visibleTabs.some((tab) => tab.title === selectedTab)
    ? selectedTab
    : visibleTabs[0]?.title

  useLayoutEffect(() => {
    const next: Record<string, boolean> = {}
    Object.entries(groupRefs.current).forEach(([title, el]) => {
      if (el) next[title] = el.scrollHeight > el.clientHeight + 1
    })
    setScrollable(next)
  }, [query])

  useEffect(() => () => clearTimeout(ringTimer.current), [])

  // Tab click: highlight + scroll, plus a 1.5s ring around the target card.
  const jump = (title: string) => {
    setHovered(title)
    setSelectedTab(title)
    setActiveCard(title)
    const el = groupRefs.current[title]
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
    clearTimeout(ringTimer.current)
    ringTimer.current = setTimeout(() => {
      setActiveCard((current) => (current === title ? null : current))
    }, 1500)
  }

  // Wheel on a scrollable card: expand it and bring it to the top (no ring).
  const expand = (title: string) => {
    setHovered(title)
    const el = groupRefs.current[title]
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  // Every row opens an overlay. Distance keeps its bespoke view; captured
  // screens use the generic table; the rows that were never captured open an
  // explicit "not captured" panel instead of a toast that disappears.
  const openDetail = (
    event: ReactMouseEvent<HTMLButtonElement> | ReactKeyboardEvent<HTMLButtonElement>,
    groupTitle: string,
    itemTitle: string,
  ) => {
    triggerRef.current = event.currentTarget
    restoreScrollRef.current = window.scrollY
    restoreTabRef.current = hovered
    setOpenReport({ group: groupTitle, report: itemTitle })
  }

  const closeDetail = () => {
    shouldRestoreRef.current = true
    setOpenReport(null)
  }

  // Give focus back to the row that opened the dialog and put the list back at
  // the exact scroll offset it had before the overlay took over.
  useEffect(() => {
    if (openReport || !shouldRestoreRef.current) return
    shouldRestoreRef.current = false
    window.scrollTo(0, restoreScrollRef.current)
    triggerRef.current?.focus({ preventScroll: true })
    // Opening a full-screen overlay moves the mouse off the report cards,
    // which clears their hover state. Put the highlighted tab back.
    setHovered(restoreTabRef.current)
  }, [openReport])

  return (
    <div className="flex min-h-[calc(100vh-63px)] w-full flex-col px-10 py-10">
      {/* At 390px the ten category buttons' min-content widths pushed the page
          224px past the viewport. The rail wraps instead (and stops sticking,
          so a four-row rail cannot cover the list); the 1440 layout is
          untouched. Scoped by id so no other screen is affected. */}
      <style>{`
        @media (max-width: 640px) {
          #reports-rail-shell { position: static; }
          #reports-rail { flex-wrap: wrap; }
          #reports-rail > button { flex: 1 0 28%; }
          #reports-grid { grid-template-columns: minmax(0, 1fr); }
          #reports-grid > div { min-width: 0; }
        }
      `}</style>
      <div className="mb-2 flex-row px-3">
        <h2 className="text-2xl">Reports</h2>
      </div>
      <div className="p-4">
        <input
          aria-label="Search reports"
          placeholder="Search..."
          className="w-full rounded border px-2 py-1"
          type="text"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </div>
      {visibleTabs.length > 0 ? (
        <div
          id="reports-rail-shell"
          className="sticky top-14 z-30 mx-4 rounded-xl border border-gray-300 bg-white p-1 shadow-md"
        >
          <div
            id="reports-rail"
            className="flex gap-2 bg-white p-2"
            role="group"
            aria-label="Report categories"
            onKeyDown={(event) => {
              const keys = ['ArrowRight', 'ArrowLeft', 'Home', 'End']
              if (!keys.includes(event.key)) return
              const list = event.currentTarget
              const tabs = Array.from(list.querySelectorAll<HTMLButtonElement>('button[data-report-category]'))
              if (tabs.length === 0) return
              event.preventDefault()
              const current = tabs.indexOf(document.activeElement as HTMLButtonElement)
              const from = current === -1 ? 0 : current
              const next =
                event.key === 'ArrowRight'
                  ? (from + 1) % tabs.length
                  : event.key === 'ArrowLeft'
                    ? (from - 1 + tabs.length) % tabs.length
                    : event.key === 'Home'
                      ? 0
                      : tabs.length - 1
              tabs[next].focus()
              tabs[next].click()
            }}
          >
            {visibleTabs.map(({ tab, index, title }) => {
              // The first visible category is the implicit selection until the
              // user activates another one.
              const selected = selectedTitle === title
              return (
                <button
                  key={tab.label}
                  type="button"
                  data-report-category={index}
                  id={`report-tab-${index}`}
                  /* This rail scrolls to a group; it does not switch panels, and
                     every group is always on screen. `role="tab"` promised a tab
                     panel that never existed, so it is a group of in-page jump
                     buttons with the current target marked. */
                  aria-current={selected ? 'true' : undefined}
                  onClick={() => jump(title)}
                  className={`my-1 flex flex-1 flex-col items-center gap-1 rounded-lg border py-1 transition-colors ${
                    hovered === title
                      ? 'border-amber-500 bg-amber-50 text-amber-500'
                      : 'border-gray-200 bg-gray-50 text-black hover:border-amber-500'
                  }`}
                >
                  <span dangerouslySetInnerHTML={{ __html: tab.svg }} />
                  <span className="text-xs font-medium">{tab.label}</span>
                </button>
              )
            })}
          </div>
        </div>
      ) : null}
      <div className="flex-row">
        <div className="p-3">
          <div id="reports-grid" className="grid grid-cols-2 gap-2 p-1">
            {groups.map((group) => {
              const expanded = scrollable[group.title] !== false && hovered === group.title
              const ring = activeCard === group.title
              const ringShadow = ring
                ? '0 0 0 2px #fff, 0 0 0 3px #facc15'
                : 'rgba(0,0,0,0) 0px 0px 0px 0px, rgba(0,0,0,0) 0px 0px 0px 0px'
              const cardShadow = expanded
                ? '0 20px 25px -5px rgba(0,0,0,0.1), 0 8px 10px -6px rgba(0,0,0,0.1)'
                : 'rgba(0,0,0,0.02) 0px 0px 5px 0px, rgba(0,0,0,0.06) 0px 2px 10px 0px, rgba(0,0,0,0.3) 0px 0px 1px 0px'
              const needsShadow = expanded || ring
              return (
                <div
                  key={group.title}
                  id={`report-group-${group.index}`}
                  className={`relative ${expanded ? '' : 'h-96 min-h-96'}`}
                >
                  <div
                    ref={(node) => {
                      groupRefs.current[group.title] = node
                    }}
                    onWheel={() => {
                      if (scrollable[group.title] !== false && hovered !== group.title) {
                        expand(group.title)
                      }
                    }}
                    onMouseLeave={() => setHovered(null)}
                    style={
                      needsShadow
                        ? {
                            boxShadow: `${ringShadow}, ${cardShadow}`,
                            zIndex: expanded ? 20 : undefined,
                            maxHeight: expanded ? '90vh' : undefined,
                          }
                        : undefined
                    }
                    className={`relative min-h-96 scroll-mt-48 overflow-hidden overflow-y-auto rounded-small bg-white p-4 shadow-small ${
                      scrollable[group.title] ? 'transition-all duration-300 ease-in-out' : ''
                    } ${expanded ? 'z-20' : 'h-96'}`}
                  >
                    <h3 className="mb-2 text-xl font-semibold">{group.title}</h3>
                    <ul>
                      {group.items.map((item, index) => (
                        <li key={item.title} className="mb-1">
                          <button
                            type="button"
                            title={item.desc}
                            aria-label={
                              // Several captured titles already end in
                              // "Report"; appending it again produced
                              // "Open Safety Risk Report report".
                              `${/report$/i.test(item.title) ? `Open ${item.title}` : `Open ${item.title} report`}${
                                duplicateTitles.has(item.title) ? ` (${group.title})` : ''
                              }`
                            }
                            aria-haspopup="dialog"
                            onClick={(event) => openDetail(event, group.title, item.title)}
                            onKeyDown={(event) => {
                              if (event.key === 'Enter' || event.key === ' ') {
                                event.preventDefault()
                                openDetail(event, group.title, item.title)
                              }
                            }}
                            className={`flex min-h-16 w-full cursor-pointer items-center justify-between text-left transition-colors duration-200 hover:bg-gray-100 ${
                              index % 2 === 1 ? 'bg-gray-100' : 'bg-white'
                            }`}
                          >
                          <div className="flex w-full items-center gap-2 p-4">
                            <div className="rounded-full bg-yellow-300 p-2">
                              <BusGlyph />
                            </div>
                            <div className="flex w-full flex-col gap-1">
                              <span className="text-sm font-semibold">{item.title}</span>
                              <p className="text-xs text-gray-600">{item.desc}</p>
                            </div>
                          </div>
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )
            })}
            {groups.length === 0 ? <p className="text-gray-600">No reports found</p> : null}
          </div>
        </div>
      </div>
      {openReport && openSource?.kind === 'distance' ? (
        <ReportDetail
          groupTitle={openReport.group}
          reportTitle={openReport.report}
          onClose={closeDetail}
        />
      ) : null}

      {openReport && openSource?.kind === 'table' ? (
        <CapturedReport
          groupTitle={openReport.group}
          reportTitle={openReport.report}
          source={openSource}
          onClose={closeDetail}
        />
      ) : null}

      {openReport && openSource?.kind === 'unavailable' ? (
        <UncapturedReport
          groupTitle={openReport.group}
          reportTitle={openReport.report}
          reason={openSource.reason}
          onClose={closeDetail}
        />
      ) : null}
    </div>
  )
}

const BUS_SVG =
  '<svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="lucide lucide-bus"><path d="M8 6v6"></path><path d="M15 6v6"></path><path d="M2 12h19.6"></path><path d="M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3"></path><circle cx="7" cy="18" r="2"></circle><path d="M9 18h5"></path><circle cx="16" cy="18" r="2"></circle></svg>'

function BusGlyph() {
  return <span dangerouslySetInnerHTML={{ __html: BUS_SVG }} />
}
