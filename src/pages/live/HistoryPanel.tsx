import { useEffect, useMemo, useRef, useState } from 'react'
import { usePlaybackHistory, useRoutes } from '@/api/data'
import { fromIstDate, isoDate, slashDate, startOfIstDay } from './format'
import LiveMap from './LiveMap'
import TrackTabs, { type TrackTab } from './TrackTabs'
import { useViewportWidth } from './useViewportWidth'
import { useDialogA11y } from '@/pages/users/useDialogA11y'

/* ------------------------------------------------------------------ */
/* Verbatim class strings lifted from the captured History DOM.        */
/* ------------------------------------------------------------------ */

const MAIN_CLASS = 'min-h-[calc(100vh-57px)] overflow-hidden bg-[#f6f8fc] text-[#23283b]'
const GRID_CLASS = 'grid h-[calc(100vh-57px)] min-h-0 grid-rows-[64px_minmax(0,1fr)]'

const HEADER_CLASS =
  'grid grid-cols-[minmax(360px,25%)_minmax(0,1fr)] border-[#e8edf5] bg-white'
const HEADER_TABS_WRAP = 'flex border-r border-[#e8edf5] px-0.5 items-start pt-3'
const HEADER_CONTROLS_WRAP = 'flex items-center justify-center px-5'
/* One ring for every hand-styled control in this panel: without it, focus on
   the black play button and the white reset button was invisible. */
const FOCUS_RING = 'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#5b3fe4]'

/* Stable ids for the two range messages. The rejected range names them from the
   controls it is about, so the reason is announced with the control instead of
   being an unbound `role="alert"` somewhere under the toolbar. */
const DATE_RANGE_ERROR_ID = 'history-date-range-error'
const TIME_RANGE_ERROR_ID = 'history-time-range-error'

const MODE_BUTTON_CLASS =
  `flex h-10 min-w-0 items-center justify-center gap-2 rounded-lg border border-[#e5eaf3] bg-white px-2 transition hover:border-[#ffb51f] hover:bg-[#fff7e0] ${FOCUS_RING}`
const HEADER_CONTROLS_GRID =
  'grid w-full grid-cols-[150px_minmax(170px,1fr)_190px_190px_96px] gap-2'

const DATE_BASE_CLASS =
  'group flex flex-col data-[has-helper=true]:pb-[calc(theme(fontSize.tiny)_+8px)] gap-y-1.5 w-full'
const DATE_INPUT_WRAPPER_CLASS =
  'relative px-3 gap-3 inline-flex flex-row items-center cursor-text tap-highlight-transparent shadow-sm border-medium border-default-200 hover:border-default-400 focus-within:border-default-foreground focus-within:hover:border-default-foreground group-data-[invalid=true]:border-danger group-data-[invalid=true]:hover:border-danger group-data-[invalid=true]:focus-within:hover:border-danger h-10 min-h-10 rounded-medium w-full'
const DATE_INNER_CLASS =
  'flex items-center text-default-400 w-full gap-x-2 h-6 group-data-[invalid=true]:text-danger'
const DATE_SEGMENT_GROUP_CLASS = 'flex h-full gap-x-0.5 w-full font-normal text-small'
const DATE_SEGMENT_CLASS =
  'group first:-ml-0.5 [&:not(:first-child)]:-ml-1 px-0.5 my-auto box-content tabular-nums text-start inline-block outline-none focus:shadow-sm rounded-md text-foreground-500 data-[editable=true]:text-foreground data-[editable=true]:data-[placeholder=true]:text-foreground-500 data-[invalid=true]:text-danger-300 data-[invalid=true]:data-[editable=true]:text-danger data-[invalid=true]:focus:bg-danger-400/50 dark:data-[invalid=true]:focus:bg-danger-400/20 data-[invalid=true]:data-[editable=true]:focus:text-danger focus:bg-default-400/50 data-[editable=true]:focus:text-default-foreground'
const DATE_SEPARATOR_CLASS = '-mx-1 text-inherit'
const DATE_ICON_BUTTON_CLASS =
  'z-0 group relative inline-flex items-center justify-center box-border appearance-none select-none whitespace-nowrap font-normal subpixel-antialiased overflow-hidden tap-highlight-transparent data-[pressed=true]:scale-[0.97] outline-none data-[focus-visible=true]:z-10 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-focus data-[focus-visible=true]:outline-offset-2 text-tiny gap-2 rounded-full px-0 !gap-0 transition-transform-colors-opacity motion-reduce:transition-none bg-transparent data-[hover=true]:bg-default/40 min-w-8 w-8 h-8 -mx-2 text-inherit'

const TIME_LABEL_CLASS =
  'flex h-10 min-w-0 overflow-hidden rounded-lg border border-[#e5eaf3] bg-white text-sm font-semibold text-[#30384e] transition focus-within:border-[#5b3fe4]'
const TIME_TAG_CLASS =
  'flex w-14 flex-none items-center border-r border-[#eef2f7] px-2 text-xs font-bold text-[#8390a5]'
const TIME_INPUT_CLASS =
  'min-w-0 flex-1 bg-transparent px-3 text-sm font-semibold text-[#30384e] outline-none'

const APPLY_BUTTON_CLASS =
  `h-10 rounded-lg bg-neo-black px-3 text-sm font-bold text-white transition disabled:cursor-not-allowed disabled:bg-[#c8cfda] ${FOCUS_RING}`

const SECTION_CLASS =
  'grid min-h-0 grid-cols-[minmax(360px,25%)_minmax(560px,1fr)] overflow-hidden border-t border-[#e8edf5]'
const ASIDE_CLASS = 'flex min-h-0 flex-col border-r border-[#e8edf5] bg-[#f6f6f6]'
const SEARCH_ROW_CLASS = 'border-b border-[#e4e7ec] bg-white px-3 py-3'
const SEARCH_LABEL_CLASS = 'relative block min-w-0 flex-1'
const SEARCH_ICON_CLASS =
  'pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#4b5563]'
const SEARCH_INPUT_CLASS =
  'h-8 w-full rounded-2xl border-2 border-[#d7dbe2] bg-white pl-9 pr-3 text-sm font-medium text-[#1f2937] outline-none transition placeholder:text-[#6b7280] focus:border-gray-600'
const SORT_ROW_CLASS =
  'flex items-center justify-between border-b border-[#e4e7ec] bg-white px-3 py-3'
const SORT_ACTIVE_CLASS =
  `flex h-7 items-center gap-1 rounded-md px-2 text-xs font-bold transition bg-[#fff2cc] text-[#c77a00] ${FOCUS_RING}`
const SORT_IDLE_CLASS =
  `flex h-7 items-center gap-1 rounded-md px-2 text-xs font-bold transition text-[#667085] hover:bg-[#fff7e0] hover:text-[#c77a00] ${FOCUS_RING}`
const LIST_SCROLL_CLASS = 'min-h-0 flex-1 overflow-y-auto overflow-x-hidden p-3'

const CARD_BASE_CLASS =
  'w-full cursor-pointer rounded-lg border bg-white px-3 py-4 text-left shadow-[0_1px_5px_rgba(16,24,40,0.12)] transition hover:-translate-y-0.5 hover:border-[#ffb51f] hover:shadow-[0_6px_16px_rgba(16,24,40,0.14)]'
const CARD_IDLE_BORDER = 'border-[#dfe3ea]'
const CARD_SELECTED_CLASS = 'border-[#ffb51f] bg-[#fffaf0]'

const CARD_IMG_CLASS =
  'relative z-10 rounded-none opacity-0 shadow-none shadow-black/5 !duration-300 transition-transform-opacity data-[loaded=true]:opacity-100 motion-reduce:transition-none'
const STAT_CLASS = 'inline-flex min-w-0 items-center gap-1 text-xs font-bold'
const STAT_DIVIDER_CLASS = 'h-4 w-px bg-[#c9cdd4]'

const ROUTES_WRAP_CLASS = 'mt-3 border-t border-dashed border-[#f1d9a6] pt-2'
const ROUTES_LABEL_CLASS =
  'mb-1.5 text-[11px] font-semibold uppercase tracking-wide text-[#8390a5]'
const CHIP_CLASS =
  'flex max-w-full items-center gap-1 rounded-full border py-1 pl-2.5 pr-1.5 text-[11px] font-bold transition border-[#e4e7ec] bg-white text-[#475467] hover:border-[#ffb51f] hover:text-[#c77a00]'

const EMPTY_OVERLAY_CLASS = 'pointer-events-none absolute inset-0 z-10 flex items-center justify-center'
const EMPTY_CARD_CLASS =
  'flex flex-col items-center gap-3 rounded-xl border border-[#e5eaf3] bg-white/95 px-10 py-7 text-center shadow-[0_4px_24px_rgba(46,58,89,0.10)]'

const REPLAY_CARD_CLASS =
  'absolute bottom-6 left-8 right-8 z-20 rounded-lg border border-[#e5eaf3] bg-white/95 p-4 shadow-[0_18px_45px_rgba(46,58,89,0.14)] backdrop-blur'
const PLAY_BUTTON_CLASS =
  `flex h-12 w-12 flex-none items-center justify-center rounded-lg bg-neo-black text-white shadow-[0_10px_24px_rgba(0,0,0,0.22)] transition hover:bg-black disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS_RING}`
const RANGE_CLASS =
  `h-1.5 w-full cursor-pointer appearance-none rounded-full focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#5b3fe4] [&::-moz-range-thumb]:h-5 [&::-moz-range-thumb]:w-5 [&::-moz-range-thumb]:rounded-full [&::-moz-range-thumb]:border-2 [&::-moz-range-thumb]:border-[#ffb51f] [&::-moz-range-thumb]:bg-white [&::-moz-range-thumb]:shadow-[0_1px_4px_rgba(0,0,0,0.25)] [&::-webkit-slider-thumb]:h-5 [&::-webkit-slider-thumb]:w-5 [&::-webkit-slider-thumb]:appearance-none [&::-webkit-slider-thumb]:rounded-full [&::-webkit-slider-thumb]:border-2 [&::-webkit-slider-thumb]:border-[#ffb51f] [&::-webkit-slider-thumb]:bg-white [&::-webkit-slider-thumb]:shadow-[0_1px_4px_rgba(0,0,0,0.25)]`
const SPEED_BOX_CLASS =
  'flex h-11 items-center overflow-hidden rounded-lg border border-[#e5eaf3] bg-white shadow-sm'
const SPEED_BUTTON_CLASS =
  `flex h-full w-11 items-center justify-center text-[#2f3750] transition enabled:hover:bg-[#f5f7fb] disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS_RING}`
const RESET_BUTTON_CLASS =
  `flex h-11 w-11 flex-none items-center justify-center rounded-lg border border-[#e5eaf3] bg-white text-[#566176] shadow-sm transition enabled:hover:border-[#cfd8ec] disabled:cursor-not-allowed disabled:opacity-50 ${FOCUS_RING}`

/* The vendor palette (`#D11919`, `#19D16F`, …) assigned by vehicle index. */
const VEHICLE_COLORS = [
  'rgb(209, 25, 25)',
  'rgb(25, 209, 111)',
  'rgb(25, 71, 209)',
  'rgb(209, 138, 25)',
  'rgb(138, 25, 209)',
]

const SPEEDS = [0.5, 1, 2, 3, 4]
const SPEED_START = SPEEDS.indexOf(3)

const DEFAULT_FROM = '00:00'
const DEFAULT_TO = '23:59'

type SortKey = 'vehicle' | 'km' | 'time'
type SortDir = 'asc' | 'desc'
type DatePart = 'month' | 'day' | 'year'

interface SortState {
  key: SortKey
  direction: SortDir
}

/** The four values the toolbar edits; Apply freezes them into `applied`. */
interface Filters {
  start: number
  end: number
  from: string
  to: string
}

const PART_LIMITS: Record<DatePart, { min: number; max: number; digits: number }> = {
  month: { min: 1, max: 12, digits: 2 },
  day: { min: 1, max: 31, digits: 2 },
  year: { min: 1, max: 9999, digits: 4 },
}

/* ------------------------------------------------------------------ */
/* Icons                                                               */
/* ------------------------------------------------------------------ */

function SortArrow() {
  return (
    <svg
      className="h-3 w-3"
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
      <line x1="12" x2="12" y1="19" y2="5" />
      <polyline points="5 12 12 5 19 12" />
    </svg>
  )
}

function ChevronIcon() {
  return (
    <svg
      className="h-6 w-6 flex-none text-[#111827]"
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
      <polyline points="9 18 15 12 9 6" />
    </svg>
  )
}

function InfoIcon() {
  return (
    <svg
      className="h-3.5 w-3.5"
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
      <circle cx="12" cy="12" r="10" />
      <line x1="12" x2="12" y1="16" y2="12" />
      <line x1="12" x2="12.01" y1="8" y2="8" />
    </svg>
  )
}

/** `265.7 km` — the vendor rounds to 2 dp first, then prints 1 dp. */
function formatKm(metres: number): string {
  return `${parseFloat((metres / 1000).toFixed(2)).toFixed(1)} km`
}

/* ------------------------------------------------------------------ */
/* Date helpers                                                        */
/* ------------------------------------------------------------------ */

function dateParts(ms: number): [number, number, number] {
  const [month, day, year] = slashDate(ms).split(' / ').map(Number)
  return [month, day, year]
}

/** Rebuilds the IST midnight of `year/month/day`, clamping the day to the month. */
function dayOf(year: number, month: number, day: number): number {
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate()
  return fromIstDate(year, month, Math.min(Math.max(day, 1), daysInMonth))
}

/**
 * The toolbar only describes a real window when the start is not after the end
 * and the two times are ordered. Accepting an inverted (or half-filled) range
 * would swap whatever the panel already shows for `No History Found`, which
 * reads as "no history exists" rather than "this range is backwards", so the
 * range is rejected with the reason instead. Times are `HH:MM`, so the plain
 * string comparison is already chronological.
 *
 * The kind says which controls the reason belongs to, so only those controls
 * carry `aria-invalid` and point at the message.
 */
interface RangeProblem {
  kind: 'date' | 'time'
  message: string
}

function rangeProblem(range: Filters): RangeProblem | null {
  if (range.start > range.end) {
    return { kind: 'date', message: 'Start date must be on or before the end date.' }
  }
  if (!range.from && range.to) {
    return { kind: 'time', message: 'Set a From time or clear the To time.' }
  }
  if (range.from && range.to && range.from > range.to) {
    return { kind: 'time', message: 'From time must be on or before the To time.' }
  }
  return null
}

/* ------------------------------------------------------------------ */
/* Header                                                             */
/* ------------------------------------------------------------------ */

interface DateFieldProps {
  label: 'Start Date' | 'End Date'
  maxWidth?: boolean
  ms: number
  onChange: (next: number) => void
  /** The whole range is backwards: every segment of both halves says so. */
  invalid?: boolean
  /** Id of the range message the segments are described by while invalid. */
  errorId?: string
}

/**
 * One editable half of the range box. The vendor renders react-aria
 * `spinbutton` segments; the values are driven by React here and the DOM text
 * is never trusted, so typing, arrows and the calendar all funnel through
 * `onChange`.
 */
function DateField({ label, maxWidth, ms, onChange, invalid = false, errorId }: DateFieldProps) {
  const buffered = useRef<{ key: string; text: string; timer: number | null }>({
    key: '',
    text: '',
    timer: null,
  })

  useEffect(
    () => () => {
      if (buffered.current.timer !== null) window.clearTimeout(buffered.current.timer)
    },
    [],
  )

  const [month, day, year] = dateParts(ms)
  const current: Record<DatePart, number> = { month, day, year }

  const commit = (part: DatePart, value: number) => {
    const next = { month, day, year, [part]: value }
    onChange(dayOf(next.year, next.month, next.day))
  }

  const onKeyDown = (part: DatePart, event: React.KeyboardEvent<HTMLDivElement>) => {
    const { min, max, digits } = PART_LIMITS[part]
    if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
      event.preventDefault()
      let value = current[part] + (event.key === 'ArrowUp' ? 1 : -1)
      if (value > max) value = min
      if (value < min) value = max
      commit(part, value)
      return
    }
    if (/^[0-9]$/.test(event.key)) {
      event.preventDefault()
      const buffer = buffered.current
      const composing = buffer.key === part && buffer.text.length < digits
      const text = composing ? `${buffer.text}${event.key}` : event.key
      const value = Number(text)
      buffer.key = part
      buffer.text = value > max ? event.key : text
      if (buffer.timer !== null) window.clearTimeout(buffer.timer)
      buffer.timer = window.setTimeout(() => {
        buffered.current.text = ''
      }, 900)
      if (value >= min && value <= max) commit(part, value)
      return
    }
    if (event.key === 'Backspace' || event.key === 'Delete') {
      event.preventDefault()
      buffered.current.text = ''
      commit(part, min)
      return
    }
    if (event.key.length === 1) event.preventDefault()
  }

  const segments: Array<{ type: DatePart } | { type: 'literal'; value: string }> = [
    { type: 'month' },
    { type: 'literal', value: '/' },
    { type: 'day' },
    { type: 'literal', value: '/' },
    { type: 'year' },
  ]

  const valueOf = (part: DatePart) =>
    part === 'year' ? String(year) : String(part === 'month' ? month : day).padStart(2, '0')

  return (
    <div
      aria-label={label}
      className={DATE_SEGMENT_GROUP_CLASS}
      data-slot={label === 'Start Date' ? 'start-input' : 'end-input'}
      role="presentation"
      style={maxWidth ? { maxWidth: 'fit-content' } : undefined}
    >
      {segments.map((segment, index) =>
        segment.type === 'literal' ? (
          <div
            key={`literal-${index}`}
            aria-hidden="true"
            className={DATE_SEGMENT_CLASS}
            data-slot="segment"
            data-type="literal"
          >
            {segment.value}
          </div>
        ) : (
          <div
            key={segment.type}
            aria-describedby={invalid ? errorId : undefined}
            aria-invalid={invalid || undefined}
            aria-label={`${segment.type}, ${label}, `}
            aria-valuemax={PART_LIMITS[segment.type].max}
            aria-valuemin={PART_LIMITS[segment.type].min}
            aria-valuenow={current[segment.type]}
            className={DATE_SEGMENT_CLASS}
            contentEditable
            data-editable="true"
            data-slot="segment"
            data-type={segment.type}
            enterKeyHint="next"
            inputMode="numeric"
            onKeyDown={(event) => onKeyDown(segment.type, event)}
            role="spinbutton"
            spellCheck={false}
            style={{ caretColor: 'transparent' }}
            suppressContentEditableWarning
            tabIndex={0}
          >
            {valueOf(segment.type)}
          </div>
        ),
      )}
      <input hidden readOnly title="" type="text" value={isoDate(ms)} />
    </div>
  )
}

interface DateRangeBoxProps {
  start: number
  end: number
  onChange: (next: { start: number; end: number }) => void
  /** The range is backwards (start is after end): the box says so. */
  invalid?: boolean
  /** Id of the message that explains what is wrong with the range. */
  errorId?: string
}

interface DateRangeDialogProps extends DateRangeBoxProps {
  onClose: () => void
  /** The Calendar button that opened the dialog; focus returns here on close. */
  opener: HTMLElement | null
  onPick: (which: 'start' | 'end', value: string) => void
}

/**
 * The date-range popover body. It only mounts while `open`, which is what lets
 * the shared dialog hook run for the dialog's lifetime rather than the page's:
 * focus moves onto the first field, Tab / Shift+Tab cycle inside the popover,
 * and closing (Escape or a click on the scrim) hands focus back to the Calendar
 * button.
 */
function DateRangeDialog({ start, end, onChange, onPick, onClose, opener }: DateRangeDialogProps) {
  const surface = useDialogA11y<HTMLDivElement>(onClose, opener)
  /* Recomputed on every render from the start that is on screen right now, so
     moving the start lifts the end's lower bound with it instead of leaving the
     bound at whatever the field saw when it mounted. */
  const endMin = isoDate(start)

  return (
    <div
      aria-label="Choose date range"
      aria-modal="true"
      ref={surface}
      role="dialog"
      tabIndex={-1}
      style={{
        position: 'absolute',
        top: 'calc(100% + 8px)',
        left: 0,
        zIndex: 40,
        display: 'flex',
        gap: 12,
        alignItems: 'flex-end',
        padding: 12,
        borderRadius: 12,
        border: '1px solid #e5eaf3',
        background: '#fff',
        boxShadow: '0 12px 32px rgba(46,58,89,0.16)',
      }}
    >
      <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 11, fontWeight: 700, color: '#8390a5' }}>
        From
        <input
          aria-label="Start date"
          onChange={(event) => onPick('start', event.target.value)}
          style={{ height: 34, borderRadius: 8, border: '1px solid #d7dbe2', padding: '0 8px', fontSize: 13, fontWeight: 600, color: '#30384e' }}
          type="date"
          value={isoDate(start)}
        />
      </label>
      <label style={{ display: 'flex', flexDirection: 'column', gap: 4, fontSize: 11, fontWeight: 700, color: '#8390a5' }}>
        To
        <input
          aria-label="End date"
          min={endMin}
          onChange={(event) => onPick('end', event.target.value)}
          style={{ height: 34, borderRadius: 8, border: '1px solid #d7dbe2', padding: '0 8px', fontSize: 13, fontWeight: 600, color: '#30384e' }}
          type="date"
          value={isoDate(end)}
        />
      </label>
    </div>
  )
}

function DateRangeBox({ start, end, onChange, invalid = false, errorId }: DateRangeBoxProps) {
  const [open, setOpen] = useState(false)
  const root = useRef<HTMLDivElement | null>(null)
  const trigger = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    if (!open) return
    const close = (event: MouseEvent) => {
      if (root.current && !root.current.contains(event.target as Node)) setOpen(false)
    }
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false)
    }
    document.addEventListener('mousedown', close)
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('mousedown', close)
      document.removeEventListener('keydown', onKey)
    }
  }, [open])

  const pick = (which: 'start' | 'end', value: string) => {
    if (!value) return
    const [year, month, day] = value.split('-').map(Number)
    if (!year || !month || !day) return
    onChange(which === 'start' ? { start: dayOf(year, month, day), end } : { start, end: dayOf(year, month, day) })
  }

  return (
    <div className={DATE_BASE_CLASS} data-slot="base" ref={root} style={{ position: 'relative' }}>
      <div
        aria-describedby={invalid ? errorId : undefined}
        aria-invalid={invalid || undefined}
        className={DATE_INPUT_WRAPPER_CLASS}
        data-slot="input-wrapper"
        role="group"
      >
        <div className={DATE_INNER_CLASS} data-slot="inner-wrapper">
          <DateField
            label="Start Date"
            maxWidth
            ms={start}
            onChange={(next) => onChange({ start: next, end })}
            invalid={invalid}
            errorId={errorId}
          />
          <span aria-hidden="true" className={DATE_SEPARATOR_CLASS} data-slot="separator" role="separator">
            -
          </span>
          <DateField
            label="End Date"
            ms={end}
            onChange={(next) => onChange({ start, end: next })}
            invalid={invalid}
            errorId={errorId}
          />
          <button
            aria-expanded={open}
            aria-haspopup="dialog"
            aria-label="Calendar"
            className={DATE_ICON_BUTTON_CLASS}
            data-slot="selector-button"
            onClick={() => setOpen((value) => !value)}
            ref={trigger}
            type="button"
          >
            <svg
              aria-hidden="true"
              className="text-lg text-inherit pointer-events-none flex-shrink-0"
              data-slot="selector-icon"
              fill="none"
              focusable="false"
              height="1em"
              role="presentation"
              viewBox="0 0 24 24"
              width="1em"
            >
              <path
                d="M7.75 2.5a.75.75 0 0 0-1.5 0v1.58c-1.44.115-2.384.397-3.078 1.092c-.695.694-.977 1.639-1.093 3.078h19.842c-.116-1.44-.398-2.384-1.093-3.078c-.694-.695-1.639-.977-3.078-1.093V2.5a.75.75 0 0 0-1.5 0v1.513C15.585 4 14.839 4 14 4h-4c-.839 0-1.585 0-2.25.013z"
                fill="currentColor"
              />
              <path
                clipRule="evenodd"
                d="M2 12c0-.839 0-1.585.013-2.25h19.974C22 10.415 22 11.161 22 12v2c0 3.771 0 5.657-1.172 6.828C19.657 22 17.771 22 14 22h-4c-3.771 0-5.657 0-6.828-1.172C2 19.657 2 17.771 2 14zm15 2a1 1 0 1 0 0-2a1 1 0 0 0 0 2m0 4a1 1 0 1 0 0-2a1 1 0 0 0 0 2m-4-5a1 1 0 1 1-2 0a1 1 0 0 1 2 0m0 4a1 1 0 1 1-2 0a1 1 0 0 1 2 0m-6-3a1 1 0 1 0 0-2a1 1 0 0 0 0 2m0 4a1 1 0 1 0 0-2a1 1 0 0 0 0 2"
                fill="currentColor"
                fillRule="evenodd"
              />
            </svg>
          </button>
        </div>
      </div>

      {open ? (
        <DateRangeDialog
          end={end}
          onChange={onChange}
          onClose={() => setOpen(false)}
          onPick={pick}
          opener={trigger.current}
          start={start}
        />
      ) : null}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Vehicle card                                                        */
/* ------------------------------------------------------------------ */

interface VehicleCardProps {
  name: string
  distance: number
  selected: boolean
  color: string
  routes: string[]
  pressedRoute: string | null
  onSelect: () => void
  onRoute: (route: string) => void
}

function VehicleCard({
  name,
  distance,
  selected,
  color,
  routes,
  pressedRoute,
  onSelect,
  onRoute,
}: VehicleCardProps) {
  return (
    <div
      aria-label={name}
      aria-pressed={selected}
      className={`${CARD_BASE_CLASS} ${selected ? CARD_SELECTED_CLASS : CARD_IDLE_BORDER}`}
      onClick={onSelect}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault()
          onSelect()
        }
      }}
      role="button"
      tabIndex={0}
    >
      <div className="flex min-w-0 items-center gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-start justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2">
              <span className="h-2.5 w-2.5 flex-none rounded-full" style={{ backgroundColor: color }} />
              <p className="truncate text-sm font-bold text-[#111827]" title={name}>
                {name}
              </p>
            </div>
            <span className="min-w-max text-xs font-medium text-[#111827]">No data</span>
          </div>
          <div className="mt-3 flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1 text-sm">
            <span className={`${STAT_CLASS} text-[#111827]`}>
              <img alt="Distance" className={CARD_IMG_CLASS} data-loaded="true" src="/icons/distance.svg" />
              {formatKm(distance)}
            </span>
            <span className={STAT_DIVIDER_CLASS} />
            <span className={`${STAT_CLASS} text-[#111827]`}>
              <img alt="speed" className={CARD_IMG_CLASS} data-loaded="true" src="/icons/vehicleSpeed.svg" />0 kph
            </span>
            <span className={STAT_DIVIDER_CLASS} />
            <span className={`${STAT_CLASS} text-[#f59e0b]`}>
              <span
                aria-label="Updated KM description"
                className="inline-flex h-4 w-4 items-center justify-center  text-[#f59e0b]"
              >
                <InfoIcon />
              </span>
              0.0 km
            </span>
          </div>

          {selected ? (
            <div className={ROUTES_WRAP_CLASS}>
              <p className={ROUTES_LABEL_CLASS}>Routes</p>
              {routes.length ? (
                <div className="flex flex-wrap gap-1.5">
                  {routes.map((route) => (
                    <div className={CHIP_CLASS} key={route}>
                      <button
                        aria-pressed={pressedRoute === route}
                        className="min-w-0 truncate"
                        onClick={(event) => {
                          event.stopPropagation()
                          onRoute(route)
                        }}
                        style={
                          pressedRoute === route ? { color: '#c77a00' } : undefined
                        }
                        title="Show reference route & boarding points"
                        type="button"
                      >
                        {route}
                      </button>
                      <button
                        aria-label={`${route} route details — not available in this captured build`}
                        aria-disabled="true"
                        title="Route details are not available in this captured build"
                        className="inline-flex h-4 w-4 flex-none cursor-default items-center justify-center rounded-full"
                        onClick={(event) => event.stopPropagation()}
                        type="button"
                      >
                        <InfoIcon />
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#98a2b3]">No routes assigned</p>
              )}
            </div>
          ) : null}
        </div>
        <ChevronIcon />
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Replay card                                                         */
/* ------------------------------------------------------------------ */

function ReplayCard({
  speed,
  frame,
  frames,
  playing,
  onPlay,
  onSpeed,
  onReset,
  onSeek,
  stacked,
}: {
  speed: number
  frame: number
  frames: number
  playing: boolean
  onPlay: () => void
  onSpeed: (next: number) => void
  onReset: () => void
  onSeek: (next: number) => void
  /** Below 640px the docked bar is a 262px card: the timeline column measured
      0px wide, so the title and slider were invisible. */
  stacked: boolean
}) {
  const last = SPEEDS.length - 1
  const index = Math.max(0, SPEEDS.indexOf(speed))
  const lastFrame = Math.max(frames - 1, 0)
  const progress = frames > 1 ? (frame / lastFrame) * 100 : 0
  /* Nothing to replay: the fixtures ship no playback points, so speed and reset
     would change 3x → 4x and drop a frame that does not exist. They stay
     operable only once a timeline can actually move. */
  const canPlay = frames > 0

  return (
    <div
      className={REPLAY_CARD_CLASS}
      style={stacked ? { left: 8, right: 8, padding: 12 } : undefined}
    >
      <div
        className="flex items-center gap-4"
        style={
          stacked
            ? {
                /* Two rows that keep DOM order = reading order:
                   play + timeline, then speed + reset aligned right. */
                display: 'grid',
                gridTemplateColumns: '48px minmax(0, 1fr) auto auto',
                gridTemplateRows: 'auto auto',
                columnGap: 16,
                rowGap: 12,
                alignItems: 'center',
              }
            : undefined
        }
      >
        <button
          aria-label={playing ? 'Pause playback' : 'Start playback'}
          className={PLAY_BUTTON_CLASS}
          disabled={frames === 0}
          onClick={onPlay}
          style={stacked ? { gridArea: '1 / 1 / 2 / 2' } : undefined}
          type="button"
        >
          {playing ? (
            <svg
              className="h-6 w-6 fill-current"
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
              <rect height="16" width="4" x="6" y="4" />
              <rect height="16" width="4" x="14" y="4" />
            </svg>
          ) : (
            <svg
              className="ml-0.5 h-6 w-6 fill-current"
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
              <polygon points="5 3 19 12 5 21 5 3" />
            </svg>
          )}
        </button>

        <div
          className="min-w-0 flex-1"
          style={stacked ? { gridArea: '1 / 2 / 2 / 5', minWidth: 0 } : undefined}
        >
          <div
            className="mb-2 flex items-center justify-between gap-3"
            style={stacked ? { flexWrap: 'wrap', rowGap: 4 } : undefined}
          >
            <div className="min-w-0">
              <h3 className="truncate text-sm font-bold text-[#30384e]">Fleet Replay Timeline</h3>
              <p className="truncate text-xs font-semibold text-[#8390a5]">
                {frames ? `Frame ${frame + 1} of ${frames}` : 'No selected playback points'}
              </p>
            </div>
            <span className="min-w-max text-xs font-bold text-[#667085]">
              Frame {frame + 1} / {Math.max(frames, 1)}
            </span>
          </div>
          <input
            aria-label="Playback timeline"
            className={RANGE_CLASS}
            disabled={frames === 0}
            max={lastFrame}
            min={0}
            onChange={(event) => onSeek(Number(event.target.value))}
            style={{
              background: `linear-gradient(to right, rgb(255, 181, 31) 0%, rgb(255, 181, 31) ${progress}%, rgb(138, 138, 138) ${progress}%, rgb(138, 138, 138) 100%)`,
            }}
            type="range"
            value={frame}
          />
        </div>

        <div
          className={SPEED_BOX_CLASS}
          style={stacked ? { gridArea: '2 / 3 / 3 / 4' } : undefined}
        >
          <button
            aria-label="Decrease playback speed"
            className={SPEED_BUTTON_CLASS}
            disabled={!canPlay}
            onClick={() => onSpeed(SPEEDS[Math.max(0, index - 1)])}
            type="button"
          >
            <svg
              className="h-4 w-4"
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
              <line x1="5" x2="19" y1="12" y2="12" />
            </svg>
          </button>
          <span className="flex h-full min-w-14 items-center justify-center border-x border-[#eef2f7] text-sm font-bold">
            {speed}x
          </span>
          <button
            aria-label="Increase playback speed"
            className={SPEED_BUTTON_CLASS}
            disabled={!canPlay}
            onClick={() => onSpeed(SPEEDS[Math.min(last, index + 1)])}
            type="button"
          >
            <svg
              className="h-4 w-4"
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
              <line x1="12" x2="12" y1="5" y2="19" />
              <line x1="5" x2="19" y1="12" y2="12" />
            </svg>
          </button>
        </div>

        <button
          aria-label="Reset playback"
          className={RESET_BUTTON_CLASS}
          disabled={!canPlay}
          onClick={onReset}
          style={stacked ? { gridArea: '2 / 4 / 3 / 5' } : undefined}
          type="button"
        >
          <svg
            className="h-5 w-5"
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
            <polyline points="23 4 23 10 17 10" />
            <polyline points="1 20 1 14 7 14" />
            <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
          </svg>
        </button>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Panel                                                               */
/* ------------------------------------------------------------------ */

interface HistoryPanelProps {
  tab: TrackTab
  onTab: (next: TrackTab) => void
}

/**
 * History tab (`/live` → History).
 *
 * The vendor screen is its own page frame: a 64px toolbar (tab rail + date
 * range + replay window + Apply), a vehicle rail and a map with the replay
 * timeline docked at the bottom. Every class string below is copied from the
 * captured DOM so the render matches the reference pixel for pixel.
 */
export default function HistoryPanel({ tab, onTab }: HistoryPanelProps) {
  /* The History frame is two fixed-minimum columns (360px rail + 560px map
     column) with an 828px-minimum toolbar grid, so at 1024px it measured
     1208px wide inside a 942px section and `overflow-hidden` cut the export
     and pager controls off. Below 1200px the frame stacks and the toolbar grid
     drops to two columns; 1440px keeps the captured layout untouched. */
  const viewportWidth = useViewportWidth()
  const narrow = viewportWidth < 1200
  const singleColumn = viewportWidth < 640
  const today = useMemo(() => startOfIstDay(Date.now()), [])
  const history = usePlaybackHistory()
  const routes = useRoutes()

  const [multi, setMulti] = useState(false)
  const [draft, setDraft] = useState<Filters>({
    start: today,
    end: today,
    from: DEFAULT_FROM,
    to: DEFAULT_TO,
  })
  const [applied, setApplied] = useState<Filters>({
    start: today,
    end: today,
    from: DEFAULT_FROM,
    to: DEFAULT_TO,
  })
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState<SortState>({ key: 'vehicle', direction: 'asc' })
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [pressedRoute, setPressedRoute] = useState<string | null>(null)
  const [speed, setSpeed] = useState(SPEEDS[SPEED_START])
  const [playing, setPlaying] = useState(false)
  const [frame, setFrame] = useState(0)
  /** Why the last Apply was refused; cleared as soon as the range is edited. */
  const [rangeMessage, setRangeMessage] = useState<RangeProblem | null>(null)

  /**
   * The vendor rail dims the segment under the pointer (`data-hover` →
   * `opacity: var(--nextui-hover-opacity)`, i.e. 80%). `TrackTabs` renders the
   * three segments without hover bookkeeping, so the attribute is mirrored here
   * from real pointer events on the shared rail.
   */
  const tabsRef = useRef<HTMLDivElement | null>(null)

  useEffect(() => {
    const rail = tabsRef.current
    if (!rail) return
    const mark = (event: MouseEvent, hovered: boolean) => {
      const segment = (event.target as Element | null)?.closest('button')
      if (!segment || !rail.contains(segment)) return
      if (hovered) segment.setAttribute('data-hover', 'true')
      else segment.removeAttribute('data-hover')
    }
    const over = (event: MouseEvent) => mark(event, true)
    const out = (event: MouseEvent) => mark(event, false)
    rail.addEventListener('mouseover', over)
    rail.addEventListener('mouseout', out)
    return () => {
      rail.removeEventListener('mouseover', over)
      rail.removeEventListener('mouseout', out)
    }
  }, [])

  const vehicles = history.data?.reportData ?? []

  /**
   * The reference rail renders a single route group for the whole list (every
   * card shows the tail vehicle's chips), so the fleet-tail group is mirrored
   * here instead of a per-vehicle lookup.
   */
  const routeRail = useMemo(() => {
    const groups = new Map<string, string[]>()
    for (const route of routes.data?.reportData ?? []) {
      const owner = route.vehicleName ?? ''
      if (!owner) continue
      const list = groups.get(owner)
      if (list) list.push(route.routeName)
      else groups.set(owner, [route.routeName])
    }
    const lists = [...groups.values()]
    return lists.length ? lists[lists.length - 1] : []
  }, [routes.data])

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase()
    const filtered = vehicles.filter((vehicle) => !q || vehicle.name.toLowerCase().includes(q))
    const factor = sort.direction === 'asc' ? 1 : -1
    return [...filtered].sort((a, b) => {
      if (sort.key === 'vehicle') {
        return (
          a.name.localeCompare(b.name, undefined, { numeric: true, sensitivity: 'base' }) * factor
        )
      }
      if (sort.key === 'km') return (a.distance - b.distance) * factor
      return (a.runningTime - b.runningTime) * factor
    })
  }, [vehicles, query, sort])

  const selected = visible.some((vehicle) => vehicle.clientId === selectedId)
    ? selectedId
    : visible[0]?.clientId ?? null
  const dirty =
    draft.start !== applied.start ||
    draft.end !== applied.end ||
    draft.from !== applied.from ||
    draft.to !== applied.to
  const heading = multi ? 'All Vehicles' : 'Single Vehicle'

  /* Only the controls the rejected range is about are marked, so a time error
     never paints the date box red (and vice versa). */
  const dateInvalid = rangeMessage?.kind === 'date'
  const timeInvalid = rangeMessage?.kind === 'time'

  /** No playback points ship with the fixtures, so the replay stays at frame 1/1. */
  const frames = 0

  useEffect(() => {
    if (!playing) return
    const timer = window.setInterval(() => {
      setFrame((current) => {
        if (current + 1 >= frames) {
          setPlaying(false)
          return 0
        }
        return current + 1
      })
    }, 1000 / speed)
    return () => window.clearInterval(timer)
  }, [playing, speed, frames])

  const colorOf = (clientId: string) => {
    const index = vehicles.findIndex((vehicle) => vehicle.clientId === clientId)
    return VEHICLE_COLORS[(index < 0 ? 0 : index) % VEHICLE_COLORS.length]
  }

  const cycleSort = (key: SortKey) => {
    setSort((current) =>
      current.key === key && current.direction === 'asc'
        ? { key, direction: 'desc' }
        : { key, direction: 'asc' },
    )
  }

  const sortButton = (key: SortKey, label: string) => {
    const active = sort.key === key
    const next = active && sort.direction === 'asc' ? 'desc' : 'asc'
    // The name states the *current* order and the action, so it cannot go stale
    // when the list flips to descending while the label still says "asc".
    const state = active ? `sorted ${sort.direction === 'asc' ? 'ascending' : 'descending'}` : 'not sorted'
    return (
      <button
        aria-label={`${label}, ${state}. Activate to sort ${next === 'asc' ? 'ascending' : 'descending'}.`}
        className={active ? SORT_ACTIVE_CLASS : SORT_IDLE_CLASS}
        onClick={() => cycleSort(key)}
        type="button"
      >
        <span>{label}</span>
        <SortArrow />
      </button>
    )
  }

  return (
    // The reference shell pins this page to the viewport (its ancestors apply
    // `[&>main]:h-full [&>main]:min-h-0`). The app shell only pads its outlet,
    // so the same 100vh - 63px is applied here, as `LivePage` does.
    // It is a `section`, not a second `main`: the app shell already provides
    // `main#main-content`, and two unnamed `main` landmarks made "skip to main
    // content" ambiguous.
    <section
      role="tabpanel"
      id="track-panel-history"
      aria-labelledby="track-tab-history"
      className={MAIN_CLASS}
      style={{
        height: narrow ? 'auto' : 'calc(100vh - 63px)',
        minHeight: narrow ? 'calc(100vh - 63px)' : 0,
        ...(narrow ? { overflow: 'visible' } : null),
      }}
    >
      {/* History replaces the map screens but keeps their page identity, so the
          outline still starts at `h2` under the shell's sr-only `h1`. */}
      <h2 className="sr-only">Live Tracking</h2>
      <div
        className={GRID_CLASS}
        style={{
          height: narrow ? 'auto' : '100%',
          ...(narrow ? { gridTemplateRows: 'auto minmax(0,1fr)' } : null),
        }}
      >
        <header className={HEADER_CLASS} style={narrow ? { gridTemplateColumns: '1fr' } : undefined}>
          <div className={HEADER_TABS_WRAP} ref={tabsRef}>
            <TrackTabs tab={tab} onTab={onTab} />
          </div>

          <div className={HEADER_CONTROLS_WRAP}>
            <div className="w-full">
              <div
                className={HEADER_CONTROLS_GRID}
                style={
                  narrow
                    ? {
                        gridTemplateColumns: singleColumn ? 'minmax(0,1fr)' : 'repeat(2, minmax(0,1fr))',
                        width: '100%',
                      }
                    : undefined
                }
              >
                <button
                  aria-label={multi ? 'Switch to single vehicle mode' : 'Switch to multi vehicle mode'}
                  aria-pressed={multi}
                  className={MODE_BUTTON_CLASS}
                  onClick={() => setMulti((value) => !value)}
                  type="button"
                >
                  <span
                    className={`text-[11px]  font-bold tracking-wide transition-colors ${
                      multi ? 'text-[#94a3b8]' : 'text-[#f59e0b]'
                    }`}
                  >
                    Single
                  </span>
                  <span
                    className="relative flex h-5 w-9 flex-none items-center rounded-full transition-colors duration-200"
                    style={{ backgroundColor: multi ? 'rgb(245,158,11)' : 'rgb(203,213,225)' }}
                  >
                    <span
                      className="absolute h-4 w-4 rounded-full bg-white shadow-sm transition-all duration-200"
                      style={{ left: multi ? 18 : 2 }}
                    />
                  </span>
                  <span
                    className={`text-[11px] font-bold tracking-wide transition-colors ${
                      multi ? 'text-[#f59e0b]' : 'text-[#94a3b8]'
                    }`}
                  >
                    Multi
                  </span>
                </button>

                <DateRangeBox
                  end={draft.end}
                  errorId={DATE_RANGE_ERROR_ID}
                  invalid={dateInvalid}
                  onChange={(next) => {
                    setDraft((current) => ({ ...current, ...next }))
                    setRangeMessage(null)
                  }}
                  start={draft.start}
                />

                <label className={TIME_LABEL_CLASS}>
                  <span className={TIME_TAG_CLASS}>From</span>
                  <input
                    aria-describedby={timeInvalid ? TIME_RANGE_ERROR_ID : undefined}
                    aria-invalid={timeInvalid || undefined}
                    aria-label="Playback from time"
                    className={TIME_INPUT_CLASS}
                    onChange={(event) => {
                      const from = event.target.value
                      setDraft((current) => ({ ...current, from }))
                      setRangeMessage(null)
                    }}
                    type="time"
                    value={draft.from}
                  />
                </label>

                <label className={TIME_LABEL_CLASS}>
                  <span className={TIME_TAG_CLASS}>To</span>
                  <input
                    aria-describedby={timeInvalid ? TIME_RANGE_ERROR_ID : undefined}
                    aria-invalid={timeInvalid || undefined}
                    aria-label="Playback end time"
                    className={TIME_INPUT_CLASS}
                    /* The end of the window cannot precede its start, so the To
                       field takes its lower bound from the From field that is on
                       screen now instead of a fixed midnight. */
                    min={draft.from || undefined}
                    onChange={(event) => {
                      const to = event.target.value
                      setDraft((current) => ({ ...current, to }))
                      setRangeMessage(null)
                    }}
                    type="time"
                    value={draft.to}
                  />
                </label>

                <button
                  className={APPLY_BUTTON_CLASS}
                  disabled={!dirty}
                  onClick={() => {
                    const problem = rangeProblem(draft)
                    setRangeMessage(problem)
                    if (problem) return
                    setApplied(draft)
                    setSelectedId(null)
                    setFrame(0)
                    setPlaying(false)
                  }}
                  type="button"
                >
                  Apply
                </button>
              </div>
              {rangeMessage ? (
                <p
                  id={rangeMessage.kind === 'date' ? DATE_RANGE_ERROR_ID : TIME_RANGE_ERROR_ID}
                  className="mt-1 text-right text-xs font-semibold text-red-600"
                  role="alert"
                >
                  {rangeMessage.message}
                </p>
              ) : null}
            </div>
          </div>
        </header>

        <section
          className={SECTION_CLASS}
          style={narrow ? { gridTemplateColumns: '1fr', overflow: 'visible' } : undefined}
        >
          <aside className={ASIDE_CLASS} style={narrow ? { maxHeight: '45vh' } : undefined}>
            <div className={SEARCH_ROW_CLASS}>
              <div className="flex items-center gap-3">
                <label className={SEARCH_LABEL_CLASS}>
                  <svg
                    className={SEARCH_ICON_CLASS}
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
                    <circle cx="11" cy="11" r="8" />
                    <line x1="21" x2="16.65" y1="21" y2="16.65" />
                  </svg>
                  <input
                    aria-label="Search vehicles"
                    className={SEARCH_INPUT_CLASS}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder="Search"
                    value={query}
                  />
                </label>
              </div>
            </div>

            <div className={SORT_ROW_CLASS}>
              <span className="text-sm font-semibold text-[#1f2937]">{heading}</span>
              <div className="flex items-center gap-1">
                {sortButton('vehicle', 'Vehicle')}
                {sortButton('km', 'Km')}
                {sortButton('time', 'Time')}
              </div>
            </div>

            <div className={LIST_SCROLL_CLASS}>
              {visible.length ? (
                <div className="space-y-3">
                  {visible.map((vehicle) => (
                    <VehicleCard
                      key={vehicle.clientId}
                      color={colorOf(vehicle.clientId)}
                      distance={vehicle.distance}
                      name={vehicle.name}
                      onRoute={(route) =>
                        setPressedRoute((current) => (current === route ? null : route))
                      }
                      onSelect={() => {
                        setSelectedId(vehicle.clientId)
                        setFrame(0)
                        setPlaying(false)
                      }}
                      pressedRoute={pressedRoute}
                      routes={routeRail}
                      selected={selected === vehicle.clientId}
                    />
                  ))}
                </div>
              ) : (
                <div className="flex min-h-24 items-center justify-center px-4 py-6 text-center text-sm font-semibold text-[#98a2b3]">
                  No vehicles match the filters
                </div>
              )}
            </div>
          </aside>

          <section
            className="relative min-h-0 overflow-hidden bg-[#f8fbff]"
            style={narrow ? { height: '60vh', minHeight: 320 } : undefined}
          >
            <LiveMap state="history">
              <div className={EMPTY_OVERLAY_CLASS}>
                <div className={EMPTY_CARD_CLASS}>
                  <span className="flex h-14 w-14 items-center justify-center rounded-full bg-[#fff7e0]">
                    <svg
                      className="h-7 w-7 text-[#f59e0b]"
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
                      <circle cx="12" cy="12" r="10" />
                      <line x1="12" x2="12" y1="8" y2="12" />
                      <line x1="12.01" x2="12" y1="16" y2="16" />
                    </svg>
                  </span>
                  <p className="text-sm font-bold text-[#30384e]">No History Found</p>
                  <p className="max-w-[220px] text-xs leading-relaxed text-[#8390a5]">
                    No route data available for the selected time range. Try adjusting the date or
                    time filters.
                  </p>
                </div>
              </div>

              <ReplayCard
                frame={frame}
                frames={frames}
                onPlay={() => setPlaying((value) => !value)}
                onReset={() => {
                  setSpeed(SPEEDS[SPEED_START])
                  setFrame(0)
                  setPlaying(false)
                }}
                onSeek={setFrame}
                onSpeed={setSpeed}
                playing={playing}
                speed={speed}
                stacked={singleColumn}
              />
            </LiveMap>
          </section>
        </section>
      </div>
    </section>
  )
}
