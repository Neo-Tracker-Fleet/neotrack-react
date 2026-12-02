import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { useProfile } from '@/api/queries'
import { useApiFailure } from '@/components/apiFailure'
import { SIDEBAR_ICONS } from '@/components/icons/sidebarIcons'
import { GrayscaleTextProvider } from './grayscaleText'
import { ApiFailureNotice } from './ApiFailureNotice'
import { CreditsModal, ProfileMenu, SwitchUserPopover } from './HeaderOverlays'
import { useViewportWidth } from '@/pages/live/useViewportWidth'

interface NavItem {
  to: string
  label: string
  /** Routes that light this item up without being a child path. */
  match?: RegExp
}

const NAV: NavItem[] = [
  { to: '/live', label: 'Track' },
  { to: '/dashboard', label: 'Dashboard' },
  { to: '/expensereports', label: 'Expenses' },
  { to: '/vehicles', label: 'Vehicles' },
  { to: '/drivers', label: 'Drivers' },
  { to: '/users', label: 'Users' },
  { to: '/routeplan', label: 'Routes' },
  { to: '/reports', label: 'Reports' },
  { to: '/operations', label: 'More', match: /^\/(operations|fleet|deviationsettings)/ },
]

/**
 * The shell owns the document's only <h1>: every page titles itself with an
 * <h2>, so without this the outline starts below level 1 and assistive tech
 * has no top-level heading to announce.
 */
const PAGE_TITLES: Array<[RegExp, string]> = [
  [/^\/live\/?$/, 'Live Tracking'],
  [/^\/dashboard\/?$/, 'Dashboard'],
  [/^\/vehicles\/[^/]+\/view\/vehicle-details\/?$/, 'Vehicle Details'],
  [/^\/vehicles\/?$/, 'Vehicles'],
  [/^\/drivers\/?$/, 'Drivers'],
  [/^\/users\/[^/]+\/view\/user-details\/?$/, 'User Details'],
  [/^\/users\/?$/, 'Users'],
  [/^\/routeplan\/view-on-map\/?$/, 'Route Plan — View on Map'],
  [/^\/routeplan\/?$/, 'Route Plan'],
  [/^\/reports\/?$/, 'Reports'],
  [/^\/expensereports\/?$/, 'Expense Reports'],
  [/^\/operations\/temp-vehicle-assign\/?$/, 'Temporary Vehicle Assignment'],
  [/^\/operations\/disable-tracking\/?$/, 'Disable Tracking'],
  [/^\/operations\/announcements\/?$/, 'Announcements'],
  [/^\/operations\/?$/, 'Operations'],
  [/^\/fleet\/?$/, 'Expense Settings'],
  [/^\/deviationsettings\/?$/, 'Deviation Settings'],
]

/**
 * Title for the shell's single <h1>. Unmatched paths only ever render the
 * catch-all NotFoundPage, so the fallback names that page rather than the
 * product brand.
 */
function pageTitle(pathname: string): string {
  const match = PAGE_TITLES.find(([pattern]) => pattern.test(pathname))
  /* The catch-all page repeats this wording as its visible heading, and a
     screen reader then heard the same sentence twice. Naming the path here
     keeps the shell's h1 informative and stops the duplication. */
  return match ? match[1] : `Page not available: ${pathname}`
}

export function AppShell() {
  const { pathname } = useLocation()
  const profile = useProfile()
  const institute = profile.data?.usersMeta?.[0]
  /**
   * On a failed `/api/profile` the fallback payload has no `usersMeta`. The
   * header used to substitute a hardcoded school name and phone number, which
   * showed an identity the request never returned. Name the gap instead: no
   * captured institution exists until the profile request actually succeeds.
   */
  const institutionName = institute?.name ?? null
  const institutionPhone = institute?.phone
  const headerInstitution = institutionName ?? (profile.isPending ? 'Loading institution…' : 'Institution unavailable')

  /**
   * The compiled stylesheet ships only some of the `md:`/`lg:` utilities the
   * captured header uses, so the header used to keep its 1440px split at every
   * width: at 768 the nav was 61px wide and at 390 it was 31px, with the logo
   * squashed and nav labels reduced to empty names.
   *
   * Below 1100px the shell switches to a fixed 64px icon rail and the header
   * split, the nav and `main` are aligned to it in one pass. 1100px is also the
   * width at which the 150px logo stops fitting the 16% brand column (it needs
   * 174px including padding). Everything at or above 1100px keeps the captured
   * classes and geometry.
   */
  const viewportWidth = useViewportWidth()
  const compactShell = viewportWidth < 1100
  /**
   * Just above the compact breakpoint the rail is still only 8% wide, and the
   * captured `mx-4` margins leave a 39px link at 1100px — narrower than the
   * 62px "Dashboard" label, so labels came back at `lg:` already clipped.
   * Shrink the side margins until the rail is wide enough for them. From
   * 1390px the captured `mx-4` geometry fits (62.2px link for the 62px label)
   * and is left untouched.
   */
  const tightNav = viewportWidth >= 1100 && viewportWidth < 1390
  /* The institution name and phone are decorative next to the avatar; below
     640px they are what pushes the "Switch User" label out of its own box. */
  const narrowHeader = viewportWidth < 640

  /**
   * The data-failure banner is `position: fixed; top: 72` and used to overlay
   * the routed page: at 390px it is ~156px tall because its text wraps, so it
   * covered the tab row completely. The banner cannot be moved from here, but
   * the shell can reserve the height it occupies, which keeps the page below
   * it. The no-failure case keeps the captured 56px offset untouched.
   */
  const { failing: apiFailing } = useApiFailure()
  const noticeSlotRef = useRef<HTMLDivElement>(null)
  const [noticeHeight, setNoticeHeight] = useState(0)

  useLayoutEffect(() => {
    if (!apiFailing) {
      setNoticeHeight(0)
      return
    }
    const slot = noticeSlotRef.current
    if (!slot) return
    const measure = () => {
      const banner = slot.querySelector<HTMLElement>('[role="status"]')
      const next = banner ? banner.getBoundingClientRect().height : 0
      setNoticeHeight((current) => (Math.abs(current - next) < 0.5 ? current : next))
    }
    measure()
    const resizeObserver = new ResizeObserver(measure)
    if (slot.firstElementChild) resizeObserver.observe(slot.firstElementChild)
    // Dismissing the banner removes it from the slot; give the space back.
    const mutationObserver = new MutationObserver(measure)
    mutationObserver.observe(slot, { childList: true })
    window.addEventListener('resize', measure)
    return () => {
      resizeObserver.disconnect()
      mutationObserver.disconnect()
      window.removeEventListener('resize', measure)
    }
  }, [apiFailing])

  /**
   * Three real overlays live behind the header buttons. The reference keeps
   * all three mounted-on-demand, so they never affect the default paint.
   */
  const [switchUser, setSwitchUser] = useState(false)
  const [profileMenu, setProfileMenu] = useState(false)
  const [credits, setCredits] = useState(false)

  /**
   * Logout and institution switching have no backend in this captured build.
   * Rather than silently closing the popover, both report what actually
   * happened so the header actions are never dead ends.
   */
  const [notice, setNotice] = useState('')
  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 3200)
    return () => clearTimeout(timer)
  }, [notice])

  // Shell toasts are page-independent: never carry one onto the next route.
  useEffect(() => {
    setNotice('')
  }, [pathname])

  /**
   * Screens opt into grayscale text AA through this context. The value is
   * applied on the first paint of the route, because Chromium decides text
   * rasterisation when a layer is first painted.
   */
  const [trackGrayscale, setTrackGrayscale] = useState(true)
  const grayscaleText = trackGrayscale && pathname.startsWith('/live')

  const institutions = (profile.data?.usersMeta ?? []).map((meta) => ({
    id: String(meta.insId),
    name: meta.name,
  }))

  return (
    <div className="min-h-screen bg-[#F7F8FA]">
      {/* First tab stop: jumps the 13-link global chrome and lands on <main>. */}
      <a className="neo-skip-link" href="#main-content">
        Skip to main content
      </a>
      {/* Top header — same split/classes as the original Next.js shell. */}
      <header className="fixed top-0 left-0 z-30 flex w-full">
        <div
          className="w-[14%] md:w-[8%] lg:w-[16%] xl:w-[14%]"
          style={compactShell ? { width: 64 } : undefined}
        >
          <div className="flex h-14 border-b-1 border-r-1 bg-[#F7F8FA]" style={{ height: 53 }}>
            <NavLink
              className="flex items-center justify-center gap-2 p-3 lg:justify-start"
              to="/live"
              aria-label="Neotrack — go to Track"
            >
              {/* The link, not the artwork, is the control: alt text named the
                  image ("Neotrack Logo") instead of where the link goes. */}
              <img
                alt=""
                src={compactShell ? '/images/IconLogo.svg' : '/images/logo.svg'}
                style={
                  compactShell
                    ? { width: 32, height: 32, objectFit: 'contain' }
                    : { width: 150, height: 28 }
                }
              />
            </NavLink>
          </div>
        </div>
        <div
          className="w-[86%] bg-[#F7F8FA] md:w-[92%] lg:w-[84%] xl:w-[86%]"
          style={compactShell ? { width: 'calc(100% - 64px)' } : undefined}
        >
          <div className="flex h-14 items-center justify-between border-b-1 p-2" style={{ height: 53 }}>
            <div
              className="hidden items-center gap-2 px-2 text-xs lg:flex"
              style={compactShell ? { display: 'none' } : undefined}
            >
              <p className="text-xs">
                Switch to older classic version of the application{' '}
                <a
                  className="underline"
                  href="https://classic.neotrack.ai"
                  target="_blank"
                  rel="noreferrer"
                  title="Please click here"
                  aria-label="Click here to open the older classic version of the application"
                >
                  Click here
                </a>
              </p>
            </div>
            <div className="flex w-full items-center justify-end gap-6">
              <div className="relative">
                <button
                  aria-expanded={credits}
                  aria-haspopup="dialog"
                  aria-label="Credits overview, 0 credits"
                  className="flex items-center gap-1 rounded-2xl border border-yellow-500 bg-yellow-100 p-1 px-3 text-black"
                  type="button"
                  onClick={() => setCredits(true)}
                >
                  <img alt="" aria-hidden="true" className="h-6 w-6 rounded-large" src="/icons/routePlan/routePlancoin.svg" />
                  <span className="text-sm font-bold">0</span>
                </button>
              </div>

              <div className="relative">
                <button
                  aria-expanded={switchUser}
                  aria-haspopup="dialog"
                  className="flex items-center gap-2 rounded-md bg-warning p-1 px-2 text-black"
                  style={{
                    // Reference trigger state (HeroUI):
                    // `aria-expanded:scale-[0.97] aria-expanded:opacity-70`.
                    zIndex: 10,
                    transform: switchUser ? 'scale(0.97)' : 'none',
                    opacity: switchUser ? 0.7 : 1,
                    // The label must not wrap or be clipped when the header
                    // gets narrow; below 640px the neighbouring profile block
                    // drops its text, which is what frees the room.
                    whiteSpace: 'nowrap',
                    flexShrink: 0,
                  }}
                  type="button"
                  onClick={() => {
                    setProfileMenu(false)
                    setSwitchUser((open) => !open)
                  }}
                >
                  <img alt="" aria-hidden="true" className="h-4 w-4" src="/icons/filter.svg" />
                  Switch User
                </button>
                <SwitchUserPopover
                  institutions={institutions}
                  open={switchUser}
                  onClose={() => setSwitchUser(false)}
                  onFilter={(institutionId) => {
                    setSwitchUser(false)
                    const picked = institutions.find((item) => item.id === institutionId)
                    setNotice(
                      picked && picked.id === String(institute?.insId)
                        ? `Already viewing ${picked.name}.`
                        : `Captured data covers ${institutions[0]?.name ?? 'this institution'} only, so the view is unchanged.`,
                    )
                  }}
                />
              </div>

              <div className="relative" style={{ display: 'flex' }}>
                <button
                  aria-expanded={profileMenu}
                  aria-haspopup="dialog"
                  aria-label={narrowHeader ? 'Account menu' : undefined}
                  className="inline-flex items-center justify-center gap-2 rounded-small"
                  style={{
                    transition: 'transform 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
                    transform: profileMenu ? 'scale(0.97)' : 'none',
                    opacity: profileMenu ? 0.7 : 1,
                    flexShrink: 0,
                  }}
                  type="button"
                  onClick={() => {
                    setSwitchUser(false)
                    setProfileMenu((open) => !open)
                  }}
                >
                  <span className="flex h-8 w-8 items-center justify-center overflow-hidden rounded-full bg-default">
                    <img alt="" aria-hidden="true" className="h-full w-full object-cover" src="/icons/user.svg" />
                  </span>
                  <div
                    className="inline-flex flex-col items-start"
                    style={narrowHeader ? { display: 'none' } : undefined}
                  >
                    <span className="text-small text-inherit">{headerInstitution}</span>
                    {institutionPhone ? (
                      <span className="text-tiny text-foreground-400">{institutionPhone}</span>
                    ) : null}
                  </div>
                </button>
                <ProfileMenu
                  institution={institutionName}
                  open={profileMenu}
                  phone={institutionPhone}
                  onClose={() => setProfileMenu(false)}
                  onLogout={() => {
                    setProfileMenu(false)
                    setNotice('Logout is not available in this captured build.')
                  }}
                />
              </div>
            </div>
          </div>
        </div>
      </header>

      {/* Failure banner slot. Its fixed-position child is measured so the page
          area can reserve exactly the height the banner covers. */}
      <div ref={noticeSlotRef}>
        <ApiFailureNotice />
      </div>

      {/* Sidebar */}
      <nav
        aria-label="Main"
        className="fixed top-14 h-[calc(100vh-3.5rem)] w-[8%]"
        style={{ zIndex: 1, ...(compactShell ? { width: 64 } : null) }}
      >
        <div className="flex h-[calc(100vh-64px)] flex-col border-r-1 bg-neo-black p-2 text-sm">
          <div className="my-2 flex min-h-0 flex-1 flex-col gap-2 overflow-y-auto overflow-x-hidden">
            {NAV.map((item) => {
              // The reference lights an item for its own route *and* every
              // nested route (vehicle/user detail, route on-map, operations/*).
              const active =
                pathname === item.to || pathname.startsWith(`${item.to}/`) || Boolean(item.match?.test(pathname))
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  /* The visible label is `hidden … lg:block`, so below 1024px
                     every icon link computed to an empty accessible name. */
                  aria-label={item.label}
                  /* `NavLink` only emits `aria-current` when its own matcher
                     says the link is active, which is false for the mounted
                     children of a `match`-based entry: `/fleet` and
                     `/deviationsettings` light "More" up but announced no
                     current page. The active test is already computed here,
                     so a plain `Link` keeps the two in sync. */
                  aria-current={active ? 'page' : undefined}
                  className={`mx-4 flex flex-col items-center justify-center gap-1 border-b border-gray-600 pb-2 lg:justify-start ${
                    active ? 'text-neo-yellow' : 'text-neo-white'
                  }`}
                  style={
                    /* The compact rail is 64px and the captured `mx-4` leaves an
                       8px-wide link around a 24px icon, so the whole rail was a
                       row of sub-target hit areas. The same 2px inset keeps the
                       1100-1389 band's labels inside the 8% rail; from 1390px
                       the captured `mx-4` geometry fits and is untouched. */
                    compactShell || tightNav ? { marginLeft: 2, marginRight: 2 } : undefined
                  }
                >
                  <span
                    className="inline-flex items-center justify-center"
                    dangerouslySetInnerHTML={{ __html: SIDEBAR_ICONS[item.label] }}
                  />
                  {/* The label is `hidden md:text-xs lg:block`, so `lg:` turns
                      it back on at 1024 while the compact icon rail lasts until
                      1100. In that 76px band the 62px "Dashboard" label was
                      clipped to "ashboar". Hide it with the same breakpoint that
                      controls the rail; at 1100+ the captured layout is intact. */}
                  <span className="hidden md:text-xs lg:block" style={compactShell ? { display: 'none' } : undefined}>
                    {item.label}
                  </span>
                </Link>
              )
            })}
          </div>
        </div>
      </nav>

      {/* Page area */}
      <GrayscaleTextProvider value={setTrackGrayscale}>
        <div
          className="bg-[#F7F8FA]"
          style={{
            paddingTop: apiFailing && noticeHeight > 0 ? 72 + noticeHeight + 8 : 56,
            ...(grayscaleText ? { willChange: 'transform' } : null),
          }}
        >
          {/* `<main>` is the routed-content landmark; it carries the same
              single class the wrapper div had, so nothing reflows. It is the
              skip link's target, so it is focusable but not a tab stop. */}
          <main
            id="main-content"
            tabIndex={-1}
            className="ml-[8%]"
            /* The fixed header is 53px tall; without a scroll margin the skip
               link lands the focused `main` underneath it. */
            style={{ scrollMarginTop: 56, ...(compactShell ? { marginLeft: 64 } : null) }}
          >
            <h1 className="sr-only">{pageTitle(pathname)}</h1>
            <Outlet />
          </main>
        </div>
      </GrayscaleTextProvider>

      <CreditsModal open={credits} onClose={() => setCredits(false)} />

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
    </div>
  )
}