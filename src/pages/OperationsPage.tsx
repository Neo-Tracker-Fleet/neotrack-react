import { useEffect, useState, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import {
  ActivityHistory,
  OperationHistoryModal,
  readActivityLog,
  type ActivityEntry,
} from './operations/operations-ui'

/*
 * Survives the remount caused by a ?tabid change, so focus can be returned to
 * the tab the user just chose.
 */
const restoreTabFocus = { current: null as 'operations' | 'settings' | null }

const CARDS = [
  {
    title: 'Temporary Vehicle Assignment',
    description:
      'Assign a temporary backup vehicle in case of breakdown or other reasons. The original vehicle remains unchanged.',
    note: 'Quick reassignment',
    icon: '/icons/operations/bus.svg',
    noteIcon: '/icons/operations/bus-people.svg',
    href: '/operations/temp-vehicle-assign',
  },
  {
    title: 'Disable Vehicle Tracking',
    description: 'Temporarily disable tracking of a vehicle for maintenance or other purposes.',
    note: 'Manage tracking status',
    icon: '/icons/operations/disable-tracking.svg',
    noteIcon: '/icons/operations/disable-tracking-settings.svg',
    href: '/operations/disable-tracking',
  },
  {
    title: 'Announcements',
    description: 'Create and manage announcements for all transport users.',
    note: 'Broadcast messages',
    icon: '/icons/operations/announcement.svg',
    noteIcon: '/icons/operations/announcement-broadcast.svg',
    href: '/operations/announcements',
  },
]

/**
 * Settings hub cards. The reference renders these before the operations grid
 * is even visible (`?tabid=settings`), so they carry their own icon + footnote.
 */
const SETTINGS_CARDS = [
  {
    title: 'Deviation Settings',
    description: 'Configure speed and distance deviation limits for fleet monitoring',
    note: '3 limits',
    icon: '/icons/Deviation_Settings.svg',
    iconSize: 25,
    noteIcon: '/images/setting_deviation.svg',
    href: '/deviationsettings',
  },
  {
    title: 'Expense Settings',
    description: 'Configure vendor list, approved fuel stations, expense categories',
    note: '4 master data',
    icon: '/icons/setting_cash.svg',
    iconSize: 32,
    noteIcon: '/images/setting_expense.svg',
    href: '/fleet',
  },
]

export default function OperationsPage() {
  const [params, setParams] = useSearchParams()
  const [historyOpen, setHistoryOpen] = useState(false)
  /*
   * This card used to be a hardcoded "No recent activity" block even when the
   * "View all history" modal on the same page listed entries (announcements,
   * tracking changes). Read the same log the modal reads, and refresh it when
   * the modal closes so a submission made elsewhere shows up immediately.
   */
  const [activity, setActivity] = useState<ActivityEntry[]>(() => readActivityLog())

  /*
   * The selected tab is URL state, not component state. It used to be seeded
   * from `?tabid=settings` once and then drift away from the address bar:
   * clicking "Operations" switched the view but left `?tabid=settings` behind,
   * so reloading silently jumped back to Settings. Deriving it from the query
   * string keeps the tab strip, the URL and a reload in agreement, and makes
   * either tab bookmarkable.
   */
  const tab: 'operations' | 'settings' = params.get('tabid') === 'settings' ? 'settings' : 'operations'

  const setTab = (id: 'operations' | 'settings') => {
    // Changing ?tabid remounts the page, which throws focus to <body>. The
    // effect below puts focus back on the tab the user just chose.
    restoreTabFocus.current = id
    setParams(id === 'settings' ? { tabid: 'settings' } : {}, { replace: true })
  }

  useEffect(() => {
    const wanted = restoreTabFocus.current
    if (!wanted) return
    restoreTabFocus.current = null
    document.getElementById(`more-tab-${wanted}`)?.focus()
  }, [tab])

  /*
   * A tablist is one stop in the tab order: arrows move between the tabs,
   * Home/End jump to the ends, and the tab you land on becomes selected.
   * This is the same pattern the vehicle-detail tabs use.
   */
  const onTabKey = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const keys = ['ArrowRight', 'ArrowLeft', 'Home', 'End']
    if (!keys.includes(event.key)) return
    event.preventDefault()
    const ids = ['operations', 'settings'] as const
    const current = ids.indexOf(tab)
    let next = current
    if (event.key === 'Home') next = 0
    else if (event.key === 'End') next = ids.length - 1
    else next = (current + (event.key === 'ArrowRight' ? 1 : ids.length - 1) + ids.length) % ids.length
    setTab(ids[next])
    const buttons = Array.from(event.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]'))
    buttons[next]?.focus()
  }

  return (
    <div className="flex min-h-[calc(100vh-63px)] w-full flex-col p-5">
      <div className="flex-row px-3">
        <h2 className="text-2xl">More</h2>
      </div>
      <div className="w-full p-2">
        <div
          className="flex gap-1 overflow-hidden rounded-xl border border-gray-200 bg-white p-1"
          role="tablist"
          aria-label="More sections"
          onKeyDown={onTabKey}
        >
          {(['operations', 'settings'] as const).map((id) => {
            const selected = tab === id
            return (
              <button
                key={id}
                type="button"
                id={`more-tab-${id}`}
                role="tab"
                aria-selected={selected}
                aria-controls={`more-panel-${id}`}
                tabIndex={selected ? 0 : -1}
                onClick={() => setTab(id)}
                className={`flex-1 rounded-xl py-2 text-sm font-medium transition-colors ${
                  selected ? 'bg-black text-white' : 'hover:bg-gray-50'
                }`}
              >
                {id === 'operations' ? 'Operations' : 'Settings'}
              </button>
            )
          })}
        </div>
        <div className="mt-2 flex flex-col gap-2">
          {/*
            Both panels stay mounted and are hidden with `hidden`, so each
            tab's aria-controls resolves to a real element. A tab whose
            aria-controls points at nothing is a broken relationship for AT.
            The inline `display` is required: `hidden` alone loses to the `flex`
            utility (equal specificity, later in the sheet), which left the
            inactive panel visible and rendered both card grids at once.
          */}
          <div
            role="tabpanel"
            id="more-panel-operations"
            aria-labelledby="more-tab-operations"
            tabIndex={-1}
            hidden={tab !== 'operations'}
            style={{ display: tab === 'operations' ? 'flex' : 'none' }}
            className="flex-col gap-2"
          >
            <div className="grid grid-cols-1 items-stretch gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {CARDS.map((card) => (
                <Link key={card.title} className="flex items-center" title={card.title} to={card.href}>
                  <div className="flex h-full flex-col rounded-xl border border-gray-200 bg-white p-5 shadow-sm transition-shadow duration-200 hover:shadow-md">
                    <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFC7271A]">
                      <img alt={card.title} width={25} height={25} src={card.icon} />
                    </div>
                    <div className="mb-3">
                      <h3 className="mb-2 text-lg font-semibold text-gray-900">{card.title}</h3>
                      <p className="text-sm text-gray-500">{card.description}</p>
                    </div>
                    <div className="mt-auto flex items-center gap-1 text-xs text-gray-500">
                      <span
                        className="mr-2 h-4 w-4 flex-shrink-0 bg-gray-500"
                        style={{
                          maskImage: `url(${card.noteIcon})`,
                          WebkitMaskImage: `url(${card.noteIcon})`,
                          maskSize: 'contain',
                          WebkitMaskSize: 'contain',
                          maskRepeat: 'no-repeat',
                          WebkitMaskRepeat: 'no-repeat',
                          maskPosition: 'center center',
                          WebkitMaskPosition: 'center center',
                        }}
                      />
                      {card.note}
                    </div>
                  </div>
                </Link>
              ))}
            </div>
            <div className="flex w-full flex-col gap-2">
              <ActivityHistory
                title="Recent Activity History"
                items={activity.slice(0, 3).map((entry) => ({
                  id: entry.id,
                  title: entry.operation,
                  subtitle: `${entry.message} · ${entry.date}`,
                }))}
                onViewAll={() => setHistoryOpen(true)}
              />
              <p className="px-1 text-xs text-gray-500" role="status">
                This log lives in this browser&apos;s local storage: it survives reloads and restarts, is shared by every
                operations tool, and is never sent to a server.
              </p>
            </div>
          </div>
          <div
            role="tabpanel"
            id="more-panel-settings"
            aria-labelledby="more-tab-settings"
            tabIndex={-1}
            hidden={tab !== 'settings'}
            style={{ display: tab === 'settings' ? 'flex' : 'none' }}
            className="flex-col gap-2"
          >
            <div className="grid grid-cols-1 items-stretch gap-3 sm:grid-cols-2 lg:grid-cols-3">
              {SETTINGS_CARDS.map((card) => (
                <Link key={card.title} className="flex items-center" title={card.title} to={card.href}>
                  <div className="flex h-full flex-col rounded-xl border border-gray-200 bg-white p-5 shadow-sm transition-shadow duration-200 hover:shadow-md">
                    <div className="mb-2 flex h-10 w-10 items-center justify-center rounded-xl bg-[#FFC7271A]">
                      <img alt={card.title} width={card.iconSize} height={card.iconSize} src={card.icon} />
                    </div>
                    <div className="mb-3">
                      <h3 className="mb-2 text-lg font-semibold text-gray-900">{card.title}</h3>
                      <p className="text-sm text-gray-500">{card.description}</p>
                    </div>
                    <div className="mt-auto flex items-center gap-1 text-xs text-gray-500">
                      <img alt={card.title} className="mr-2" width={16} height={16} src={card.noteIcon} />
                      <span>{card.note}</span>
                    </div>
                  </div>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </div>
      <OperationHistoryModal
        open={historyOpen}
        onClose={() => {
          setHistoryOpen(false)
          setActivity(readActivityLog())
        }}
      />
    </div>
  )
}