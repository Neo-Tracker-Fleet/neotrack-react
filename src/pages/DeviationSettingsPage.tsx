import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

interface DeviationCard {
  key: string
  title: string
  subtitle: string
  icon: string
  min: number
  max: number
  value: number
  suffix: string
  minLabel: string
  maxLabel: string
}

const INITIAL: DeviationCard[] = [
  {
    key: 'speed',
    title: 'Speed Deviation',
    subtitle: 'Monitor vehicle speed violations',
    icon: '/icons/speed.svg',
    min: 40,
    max: 100,
    value: 60,
    suffix: 'km/h',
    minLabel: '40 km/h',
    maxLabel: '100 km/h',
  },
  {
    key: 'distance',
    title: 'Distance Deviation',
    subtitle: 'Monitor vehicle distance violations',
    icon: '/icons/distance.svg',
    min: 50,
    max: 300,
    value: 100,
    suffix: 'kms',
    minLabel: '50 kms',
    maxLabel: '300 kms',
  },
  {
    key: 'fuel',
    title: 'Fuel Deviation',
    subtitle: 'Monitor vehicle fuel violations',
    icon: '/images/fuel_yellow.svg',
    min: 20,
    max: 100,
    value: 20,
    suffix: '%',
    minLabel: '20%',
    maxLabel: '100%',
  },
]

type Values = Record<string, number>
type Switches = Record<string, boolean>

/** Thumb diameter of the UA range control; its travel is inset by half at each end. */
const RANGE_THUMB = 16

/**
 * The capture has no write endpoint for these limits, so a save can only stay in
 * this tab. Nothing is written to localStorage either: the defaults come back as
 * soon as the page is reloaded or left, and the copy around the Save button has
 * to say exactly that instead of pretending a server (or storage) was written.
 */
const defaultValues = (): Values => Object.fromEntries(INITIAL.map((card) => [card.key, card.value]))
const defaultSwitches = (): Switches => Object.fromEntries(INITIAL.map((card) => [card.key, true]))

const snapshot = (record: Record<string, unknown>) => JSON.stringify(record)

/**
 * Deviation Settings (`/deviationsettings`).
 *
 * Three slider cards, each with an "Enable Notifications" switch. The reference
 * markup keeps that switch block `hidden`, so in this rebuild it renders as a
 * real, visible, keyboard-operable switch instead of an invisible control.
 * Values only become savable once they differ from the last applied state, and
 * a save stays in this tab (there is no write endpoint and no storage).
 */
export default function DeviationSettingsPage() {
  const navigate = useNavigate()
  const [values, setValues] = useState<Values>(defaultValues)
  const [baseline, setBaseline] = useState<Values>(defaultValues)
  const [notifications, setNotifications] = useState<Switches>(defaultSwitches)
  const [switchBaseline, setSwitchBaseline] = useState<Switches>(defaultSwitches)
  const [appliedAt, setAppliedAt] = useState<string | null>(null)
  const [toast, setToast] = useState('')
  /* Keyboard focus is painted on the visible track; the real input is transparent. */
  const [focusedSwitch, setFocusedSwitch] = useState<string | null>(null)

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(''), 4000)
    return () => clearTimeout(timer)
  }, [toast])

  /**
   * The reference places the value chips with a rounded pixel offset
   * (`left: 198px`, `left: 118.8px`), so each track width is measured rather
   * than expressed as a percentage of the container. Every card is observed —
   * a single shared ref only ever measured the last card in the grid.
   */
  const trackRefs = useRef(new Map<string, HTMLDivElement>())
  const [trackWidths, setTrackWidths] = useState<Record<string, number>>({})

  useLayoutEffect(() => {
    const tracks = Array.from(trackRefs.current.entries())
    if (tracks.length === 0) return
    const measure = () => {
      setTrackWidths((prev) => {
        const next: Record<string, number> = {}
        let changed = false
        for (const [key, track] of tracks) {
          next[key] = track.clientWidth
          if (prev[key] !== next[key]) changed = true
        }
        return changed ? next : prev
      })
    }
    measure()
    const observer = new ResizeObserver(measure)
    for (const [, track] of tracks) observer.observe(track)
    return () => observer.disconnect()
  }, [])

  const dirty =
    snapshot(values) !== snapshot(baseline) ||
    snapshot(notifications) !== snapshot(switchBaseline)

  /* Cancel discards the pending edits and returns to the Settings tab. */
  const cancel = () => {
    setValues({ ...baseline })
    setNotifications({ ...switchBaseline })
    navigate('/operations?tabid=settings')
  }

  const save = () => {
    /* A clean Save still answers, so the control is never a silent no-op. */
    if (!dirty) {
      setToast('No changes to save')
      return
    }
    const stamp = new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })
    setBaseline({ ...values })
    setSwitchBaseline({ ...notifications })
    setAppliedAt(stamp)
    setToast(
      `Deviation limits applied for this visit at ${stamp} — kept in this tab only, not saved to a server; they reset on reload.`,
    )
  }

  return (
    <div className="flex w-full flex-col p-5" style={{ minHeight: 'calc(100vh - 63px)' }}>
      <div className="mb-2 flex-row">
        <h2 className="text-2xl">Deviation Settings</h2>
        <p className="text-sm text-gray-500">
          Limits and notification switches are kept on this page only — nothing is stored, so the
          defaults return when you leave or reload this page. Nothing is sent to a server.
        </p>
      </div>
      <div className="mb-4 flex-row">
        <nav aria-label="Breadcrumbs">
          <ol className="flex flex-wrap list-none rounded-small">
            <li className="flex items-center">
              <Link
                to="/operations"
                className="flex items-center gap-1 whitespace-nowrap text-small no-underline transition-opacity duration-150 hover:opacity-80"
                style={{ color: 'rgba(17, 24, 28, 0.5)' }}
              >
                More
              </Link>
              <span aria-hidden="true" className="px-1" style={{ color: 'rgba(17, 24, 28, 0.5)' }}>
                <Chevron />
              </span>
            </li>
            <li className="flex items-center">
              <Link
                to="/operations?tabid=settings"
                className="flex items-center gap-1 whitespace-nowrap text-small no-underline transition-opacity duration-150 hover:opacity-80"
                style={{ color: 'rgba(17, 24, 28, 0.5)' }}
              >
                Settings
              </Link>
              <span aria-hidden="true" className="px-1" style={{ color: 'rgba(17, 24, 28, 0.5)' }}>
                <Chevron />
              </span>
            </li>
            <li className="flex items-center">
              <span aria-current="page" className="flex items-center gap-1 whitespace-nowrap text-small text-foreground">
                Deviation Settings
              </span>
            </li>
          </ol>
        </nav>
      </div>

      {/* Two slider cards side by side in the 1440 capture; one per row below
          `sm` so the 12px gutter and the switch row stop pushing the card — and
          with it the document — past a 390px viewport. */}
      <div className="grid grid-cols-1 items-stretch gap-3 sm:grid-cols-2">
        {INITIAL.map((card) => {
          const value = values[card.key]
          const pct = ((value - card.min) / (card.max - card.min)) * 100
          /* Centre the chip over the thumb, not the raw track fraction: a range
             thumb travels from half a thumb in to width minus half a thumb, so
             ignoring that inset (plus the old `ml-3`) left it ~12px off. */
          const trackWidth = trackWidths[card.key] ?? 0
          const chipLeft = `${Math.round((RANGE_THUMB / 2 + (pct / 100) * Math.max(trackWidth - RANGE_THUMB, 0)) * 10) / 10}px`
          const enabled = notifications[card.key]
          return (
            <div key={card.key} className="flex h-full flex-col rounded-xl border border-gray-200 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-3">
                {card.key === 'fuel' ? (
                  <FuelIcon />
                ) : (
                  /* Decorative: the heading beside it already names the card. */
                  <img src={card.icon} alt="" className="h-7 w-7 shrink-0" />
                )}
                <div style={{ minWidth: 0 }}>
                  <h3
                    id={`${card.key}-title`}
                    className="text-lg font-semibold text-gray-900"
                    style={{ overflowWrap: 'anywhere' }}
                  >
                    {card.title}
                  </h3>
                  <p className="text-sm text-gray-500" style={{ overflowWrap: 'anywhere' }}>
                    {card.subtitle}
                  </p>
                </div>
              </div>

              <div className="mt-8 flex flex-1 items-center justify-center">
                <div
                  className="relative w-full"
                  ref={(element) => {
                    if (element) trackRefs.current.set(card.key, element)
                    else trackRefs.current.delete(card.key)
                  }}
                >
                  <div
                    className="absolute -top-6 w-12 rounded-md bg-black text-center text-white shadow-md"
                    style={{ left: chipLeft, transform: 'translateX(-50%)' }}
                  >
                    {value}
                  </div>
                  <input
                    min={card.min}
                    max={card.max}
                    step={5}
                    value={value}
                    aria-label={`${card.title} limit`}
                    aria-valuetext={`${value}${card.suffix === '%' ? '' : ' '}${card.suffix}`}
                    onChange={(event) =>
                      setValues((prev) => ({ ...prev, [card.key]: Number(event.target.value) }))
                    }
                    className="h-4 w-full cursor-pointer rounded-full accent-black"
                    type="range"
                  />
                  <div className="flex justify-between text-sm text-gray-500">
                    <span>{card.minLabel}</span>
                    <span>{card.maxLabel}</span>
                  </div>
                </div>
              </div>

              {/*
                The reference renders this notification block but keeps the
                wrapper `hidden`. A hidden switch is not usable, so it is shown
                here as a real control: the checkbox stays the focusable,
                `role="switch"` element and the track paints the state and ring.
              */}
              <div className="mt-auto flex flex-wrap items-center gap-3 pt-6">
                <label
                  htmlFor={`${card.key}-notifications`}
                  className="relative inline-flex shrink-0 cursor-pointer select-none items-center"
                >
                  <input
                    id={`${card.key}-notifications`}
                    type="checkbox"
                    role="switch"
                    checked={enabled}
                    aria-checked={enabled}
                    aria-labelledby={`${card.key}-notifications-label ${card.key}-title`}
                    data-deviation={card.key}
                    onFocus={() => setFocusedSwitch(card.key)}
                    onBlur={() => setFocusedSwitch((current) => (current === card.key ? null : current))}
                    onChange={(event) =>
                      setNotifications((prev) => ({ ...prev, [card.key]: event.target.checked }))
                    }
                    style={{
                      position: 'absolute',
                      inset: 0,
                      width: '100%',
                      height: '100%',
                      margin: 0,
                      padding: 0,
                      opacity: 0,
                      cursor: 'pointer',
                      zIndex: 1,
                    }}
                  />
                  <span
                    aria-hidden="true"
                    data-switch-track={card.key}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'flex-start',
                      width: 48,
                      height: 28,
                      padding: 4,
                      borderRadius: 999,
                      background: enabled ? '#15803d' : '#4b5563',
                      boxShadow: 'inset 0 0 0 1px rgba(0, 0, 0, 0.2)',
                      transition: 'background-color 150ms ease',
                      outline: focusedSwitch === card.key ? '2px solid #0066cc' : 'none',
                      outlineOffset: 2,
                    }}
                  >
                    <span
                      style={{
                        display: 'block',
                        width: 20,
                        height: 20,
                        borderRadius: '50%',
                        background: '#ffffff',
                        boxShadow: '0 1px 2px rgba(0, 0, 0, 0.45)',
                        transform: enabled ? 'translateX(20px)' : 'translateX(0)',
                        transition: 'transform 150ms ease',
                      }}
                    />
                  </span>
                </label>
                <label
                  id={`${card.key}-notifications-label`}
                  htmlFor={`${card.key}-notifications`}
                  className="cursor-pointer select-none text-base font-medium text-gray-900"
                  style={{ minWidth: 0, overflowWrap: 'anywhere' }}
                >
                  Enable Notifications
                </label>
              </div>
            </div>
          )
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-end gap-5">
        <button
          type="button"
          onClick={cancel}
          title="Discard unsaved changes and return to Settings"
          className="inline-flex h-12 items-center justify-center rounded-medium border-2 border-neo-black-400 bg-neo-white px-6 text-small text-neo-black transition-opacity duration-150 hover:opacity-80"
          style={{ minWidth: 96 }}
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={save}
          /* Deliberately not `disabled` and not `aria-disabled`: a clean-state
             press has to be able to answer "No changes to save", so the control
             stays operable and simply dims. A disabled button would also drop
             focus to <body> the moment a save makes the form clean. */
          title={dirty ? 'Save deviation limits' : 'No changes to save'}
          className="inline-flex h-12 items-center justify-center rounded-medium bg-neo-black px-6 text-small text-neo-white transition-colors duration-150"
          style={{
            minWidth: 96,
            opacity: dirty ? 1 : 0.5,
            cursor: dirty ? 'pointer' : 'not-allowed',
          }}
        >
          {appliedAt && !dirty ? 'Applied' : 'Save'}
        </button>
      </div>

      {appliedAt ? (
        <p className="mt-3 text-sm text-gray-600">
          Applied at {appliedAt} for this visit only — not stored, so these values reset when you leave
          or reload this page. Nothing was sent to a server.
        </p>
      ) : null}

      {toast ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed z-50 rounded-lg bg-black px-4 py-2 text-sm text-white shadow-lg"
          style={{ right: 24, bottom: 24, maxWidth: 'calc(100vw - 48px)' }}
          onClick={() => setToast('')}
        >
          {toast}
        </div>
      ) : null}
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
    >
      <path d="m9 18 6-6-6-6" />
    </svg>
  )
}

/** Fuel card artwork is inline in the reference (not an image asset). */
function FuelIcon() {
  return (
    <svg width="25" height="23" viewBox="0 0 32 30" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path
        d="M31.7286 12.4135C31.7286 12.2663 31.6913 12.1211 31.621 11.9923L26.2035 2.05409C25.9694 1.62383 25.428 1.46427 24.9925 1.69601C24.5586 1.92899 24.3973 2.46671 24.6314 2.89697L26.0054 5.41781L24.1959 8.55185C24.073 8.76432 24.0441 9.01657 24.116 9.25036C24.188 9.48415 24.3535 9.67815 24.5747 9.78644L29.7792 12.3401L29.9418 12.6383V19.9158C29.9418 20.9916 29.0595 21.8665 27.9754 21.8665H27.0345C25.9504 21.8665 25.069 20.9916 25.069 19.9158V15.1924C25.069 13.6407 23.7959 12.3782 22.2312 12.3782H20.906V3.13937C20.906 1.40726 19.4865 0 17.741 0H6.07306C4.32638 0 2.90728 1.40767 2.90728 3.13937V28.0903H0.893401C0.399963 28.0903 0 28.4877 0 28.9762C0 29.4647 0.399963 29.8622 0.893401 29.8622H22.4885C22.9811 29.8622 23.3811 29.4647 23.3811 28.9762C23.3811 28.4877 22.9811 28.0903 22.4885 28.0903H20.906V14.1501H22.2308C22.8099 14.1501 23.2818 14.6181 23.2818 15.1924V19.9158C23.2818 21.969 24.9652 23.6384 27.0341 23.6384H27.975C30.0447 23.6384 31.7281 21.969 31.7281 19.9158L31.7286 12.4135ZM26.218 8.61584L27.0055 7.25164L28.3076 9.64124L26.218 8.61584ZM13.8775 22.8123C13.3572 23.4021 12.6561 23.7266 11.9062 23.7266C10.3924 23.7266 9.15943 22.3743 9.15943 20.7135C9.16026 19.2571 11.0132 16.8273 11.3842 16.3556C11.6345 16.0385 12.1767 16.0352 12.4278 16.3556C12.7992 16.8273 14.6526 19.2579 14.6526 20.7135C14.653 21.501 14.3784 22.2471 13.8775 22.8123ZM16.4878 10.1593C16.4878 11.7638 15.1717 13.0698 13.5545 13.0698H9.68017C8.06294 13.0698 6.74601 11.7638 6.74601 10.1593V6.88906C6.74601 5.28451 8.06294 3.97856 9.68017 3.97856H13.5545C15.1717 3.97856 16.4878 5.28451 16.4878 6.88906V10.1593Z"
        fill="#FFC727"
      />
    </svg>
  )
}
