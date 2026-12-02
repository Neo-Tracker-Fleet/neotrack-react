import { useMemo } from 'react'
import { useTripTimeline, type TripTimelineStop } from '@/api/data'
import { hhmm } from './format'

/* ------------------------------------------------------------------ *
 * Verbatim class strings (captured from the reference Timeline view).
 * ------------------------------------------------------------------ */

const STOP_NAME = 'font-medium dark:text-white text-base text-neo-black'
const STOP_STAMP = 'font-medium dark:text-white text-xs text-neo-black'
const CARD_STAMP = 'font-medium dark:text-white text-sm text-neo-black'
const STUDENT = 'font-medium dark:text-white text-base text-neo-black'

const TIMELINE_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** `Nov 26, 07:40 AM` — the timeline's stamp format (IST, like `format.ts`). */
function stamp(ms?: number): string {
  if (!ms) return 'N/A'
  const d = new Date(ms + (5 * 60 + 30) * 60 * 1000)
  return `${TIMELINE_MONTHS[d.getUTCMonth()]} ${String(d.getUTCDate()).padStart(2, '0')}, ${hhmm(ms)}`
}

function ClockIcon() {
  return (
    <svg
      fill="none"
      height="1em"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
      width="1em"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path d="M0 0h24v24H0z" fill="none" stroke="none" />
      <path
        d="M16 6.072a8 8 0 1 1 -11.995 7.213l-.005 -.285l.005 -.285a8 8 0 0 1 11.995 -6.643zm-4 2.928a1 1 0 0 0 -1 1v3l.007 .117a1 1 0 0 0 .993 .883h2l.117 -.007a1 1 0 0 0 .883 -.993l-.007 -.117a1 1 0 0 0 -.993 -.883h-1v-2l-.007 -.117a1 1 0 0 0 -.993 -.883z"
        fill="currentColor"
        strokeWidth="0"
      />
      <path
        d="M6.412 3.191a1 1 0 0 1 1.273 1.539l-.097 .08l-2.75 2a1 1 0 0 1 -1.273 -1.54l.097 -.08l2.75 -2z"
        fill="currentColor"
        strokeWidth="0"
      />
      <path
        d="M16.191 3.412a1 1 0 0 1 1.291 -.288l.106 .067l2.75 2a1 1 0 0 1 -1.07 1.685l-.106 -.067l-2.75 -2a1 1 0 0 1 -.22 -1.397z"
        fill="currentColor"
        strokeWidth="0"
      />
    </svg>
  )
}

function TickIcon({ ok }: { ok: boolean }) {
  return ok ? (
    <svg
      className="h-5 w-5 text-green-500"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
    </svg>
  ) : (
    <svg
      className="h-5 w-5 text-red-500"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      viewBox="0 0 24 24"
      xmlns="http://www.w3.org/2000/svg"
    >
      <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
    </svg>
  )
}

/**
 * One stop on the timeline.
 *
 * The reference alternates sides: even stops put the stop label left of the
 * rail and the student card right; odd stops mirror the whole row with
 * `flex-row-reverse` (and swap the label column's alignment).
 */
function StopRow({ stop, index }: { stop: TripTimelineStop; index: number }) {
  const reverse = index % 2 === 1
  const reached = Boolean(stop.reachedDateTime)

  return (
    <div
      className={`relative flex w-full items-start justify-center gap-5 px-3 py-5 ${
        reverse ? 'flex-row-reverse' : ''
      }`}
    >
      {/* Stop label column */}
      <div className={`flex min-w-[40%] flex-col px-3 ${reverse ? 'items-start' : 'items-end'}`}>
        <div className="flex items-center gap-1">
          <label className={STOP_NAME} title={stop.name}>
            {stop.name}
          </label>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-neo-black">
            <ClockIcon />
          </span>
          <label className={STOP_STAMP}>{stamp(stop.reachedDateTime)}</label>
        </div>
      </div>

      {/* Rail dot + connector */}
      <div className="relative flex flex-col items-center">
        <div className="relative flex h-6 w-6 justify-center rounded-full bg-black">
          <div className={`mt-[25%] h-2/4 w-2/4 rounded-full ${reached ? 'bg-neo-yellow' : 'bg-danger'}`} />
        </div>
        <div id="active-line" className="absolute left-1/2 top-6 h-[50px] w-0.5 -translate-x-1/2 bg-neo-black" />
      </div>

      {/* Student card */}
      <div
        className="flex flex-col relative overflow-hidden h-auto text-foreground box-border bg-content1 outline-none shadow-small rounded-small transition-transform-background motion-reduce:transition-none min-w-[40%] p-3"
        tabIndex={-1}
      >
        <div className="flex items-center gap-1 py-1">
          <span className="text-neo-black">
            <ClockIcon />
          </span>
          <label className={CARD_STAMP}>{stamp(stop.reachedDateTime)}</label>
        </div>
        <div className="grid grid-cols-1">
          {(stop.users ?? []).map((u) => (
            <div key={u.name} className="flex items-center space-x-2">
              <TickIcon ok={Boolean(u.swipe)} />
              <label className={STUDENT}>{u.name}</label>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

/**
 * The Live tab's **Timeline** body.
 *
 * Toggling the Maps/Timeline segmented control replaces the map canvas with a
 * vertical flow of stop cards. Each stop is a black rail dot with a
 * timestamped label on one side and the students who tap in there on the other.
 * The header band (tabs, route picker, legends) is owned by `LiveMapHeader`.
 */
export default function LiveTimeline({ routeId }: { routeId: string | number | null | undefined }) {
  const { data } = useTripTimeline(routeId)
  const stops = useMemo(() => data ?? [], [data])

  return (
    <div className="h-full max-h-[600px] w-full overflow-auto overflow-y-auto p-5 xl:max-h-[800px]">
      {stops.map((stop, i) => (
        <StopRow key={`${stop.name ?? 'stop'}-${i}`} stop={stop} index={i} />
      ))}
    </div>
  )
}
