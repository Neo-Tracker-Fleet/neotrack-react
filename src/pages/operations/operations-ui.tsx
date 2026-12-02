import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent, ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useDialogA11y } from '@/pages/users/useDialogA11y'

/* -------------------------------------------------------------------------- */
/* Breadcrumb                                                                  */
/* -------------------------------------------------------------------------- */

const BREADCRUMB_ITEM_CLASS =
  'flex gap-1 items-center cursor-pointer whitespace-nowrap line-clamp-1 tap-highlight-transparent outline-none data-[focus-visible=true]:z-10 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-focus data-[focus-visible=true]:outline-offset-2 text-foreground/50 text-small hover:opacity-80 active:opacity-disabled transition-opacity no-underline'
const BREADCRUMB_CURRENT_CLASS =
  'flex gap-1 items-center whitespace-nowrap line-clamp-1 tap-highlight-transparent outline-none data-[focus-visible=true]:z-10 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-focus data-[focus-visible=true]:outline-offset-2 text-small no-underline cursor-default transition-opacity text-foreground'

export function Breadcrumb({ current, className = 'flex-row px-3' }: { current: string; className?: string }) {
  return (
    <div className={className}>
      <nav data-slot="base" aria-label="Breadcrumbs">
        <ol data-slot="list" className="flex flex-wrap list-none rounded-small">
          <li data-slot="base" className="flex items-center">
            <Link to="/operations" data-slot="item" className={BREADCRUMB_ITEM_CLASS}>
              Operations
            </Link>
            <span data-slot="separator" aria-hidden="true" className="px-1 rtl:rotate-180 text-foreground/50">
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
            </span>
          </li>
          <li data-slot="base" className="flex items-center">
            <span
              data-slot="item"
              data-current="true"
              className={BREADCRUMB_CURRENT_CLASS}
              /* The current crumb is plain text, not a disabled link: it stays
                 labelled by `aria-current` and no longer claims to be a link
                 that cannot be followed. */
              aria-current="page"
            >
              {current}
            </span>
          </li>
        </ol>
      </nav>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* Search field (NextUI Input clone)                                           */
/* -------------------------------------------------------------------------- */

const INPUT_WRAPPER_CLASS =
  'relative w-full inline-flex tap-highlight-transparent flex-row items-center gap-3 border-default-200 h-8 min-h-8 px-2 rounded-large transition-background !duration-150 transition-colors motion-reduce:transition-none border-2 shadow-none data-[hover=true]:border-gray-600 group-data-[focus=true]:border-gray-600'
const INPUT_CLASS =
  'w-full font-normal bg-transparent !outline-none placeholder:text-foreground-500 focus-visible:outline-none data-[has-start-content=true]:ps-1.5 data-[has-end-content=true]:pe-1.5 file:cursor-pointer file:bg-transparent file:border-0 autofill:bg-transparent bg-clip-text text-small peer pe-6 input-search-cancel-button-none text-black'

export function SearchField({
  value,
  onChange,
  onEnter,
  className = 'w-full',
  placeholder = 'Search...',
  id,
}: {
  value: string
  onChange: (next: string) => void
  onEnter?: () => void
  className?: string
  placeholder?: string
  id?: string
}) {
  return (
    <div
      className={`group flex flex-col data-[hidden=true]:hidden relative justify-end data-[has-label=true]:mt-[calc(theme(fontSize.small)_+_8px)] ${className}`}
      data-slot="base"
      data-filled={value.length > 0}
      data-filled-within={value.length > 0}
    >
      <div data-slot="main-wrapper" className="h-full flex flex-col">
        <div data-slot="input-wrapper" className={INPUT_WRAPPER_CLASS} style={{ cursor: 'text' }}>
          <div data-slot="inner-wrapper" className="inline-flex w-full items-center h-full box-border">
            <svg aria-hidden="true" fill="none" focusable="false" height="1em" role="presentation" viewBox="0 0 24 24" width="1em">
              <path
                d="M11.5 21C16.7467 21 21 16.7467 21 11.5C21 6.25329 16.7467 2 11.5 2C6.25329 2 2 6.25329 2 11.5C2 16.7467 6.25329 21 11.5 21Z"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
              />
              <path
                d="M22 22L20 20"
                stroke="currentColor"
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth="2"
              />
            </svg>
            <input
              data-slot="input"
              data-has-start-content="true"
              className={INPUT_CLASS}
              aria-label={placeholder}
              placeholder={placeholder}
              id={id}
              type="text"
              value={value}
              title=""
              onChange={(event) => onChange(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && onEnter) onEnter()
              }}
            />
            <button
              type="button"
              tabIndex={-1}
              aria-label="clear input"
              data-slot="clear-button"
              onClick={() => onChange('')}
              className="p-2 -m-2 z-10 absolute end-3 start-auto pointer-events-none appearance-none select-none opacity-0 hover:!opacity-100 cursor-pointer active:!opacity-70 rounded-full outline-none transition-[opacity,transform] motion-reduce:transition-none"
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
  )
}

/* -------------------------------------------------------------------------- */
/* react-select clone                                                          */
/* -------------------------------------------------------------------------- */

export interface SelectOption {
  label: string
  value: string
}

const CONTROL_STYLE = {
  alignItems: 'center',
  backgroundColor: 'hsl(0, 0%, 100%)',
  borderColor: 'rgb(212, 212, 216)',
  borderRadius: 12,
  borderStyle: 'solid',
  borderWidth: 2,
  boxSizing: 'border-box' as const,
  cursor: 'default',
  display: 'flex',
  flexWrap: 'wrap' as const,
  justifyContent: 'space-between',
  minHeight: 48,
  height: 48,
  outline: '0 !important',
  position: 'relative' as const,
  transition: 'all 100ms',
  padding: '0 12px',
  fontSize: 14,
  lineHeight: 1.5,
  color: 'rgb(17, 24, 39)',
}

const PLACEHOLDER_STYLE = {
  color: 'rgb(107, 114, 128)',
  gridArea: '1 / 1 / 2 / 3',
  marginLeft: 2,
  marginRight: 2,
  fontSize: 14,
  lineHeight: 1.5,
  pointerEvents: 'none' as const,
  boxSizing: 'border-box' as const,
}

/* A padded query (`"  01_TN  "`) must still find its row, so the needle is
   trimmed before it is matched against the labels. A whitespace-only query is
   not a filter at all and leaves every option visible. */
function filterOptions(options: SelectOption[], queryText: string): SelectOption[] {
  const needle = queryText.trim().toLowerCase()
  if (!needle) return options
  return options.filter((option) => option.label.toLowerCase().includes(needle))
}

export function Select({
  options,
  placeholder,
  value,
  onChange,
  name,
  wrapHidden = false,
  emptyText = 'No options',
  ariaLabel,
  invalid = false,
  errorId,
}: {
  options: SelectOption[]
  placeholder: string
  value: string
  onChange: (next: string) => void
  name: string
  wrapHidden?: boolean
  emptyText?: string
  ariaLabel?: string
  invalid?: boolean
  errorId?: string
}) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState('')
  /* The keyboard highlight is an index into `filtered`. */
  const [activeIndex, setActiveIndex] = useState(-1)
  const inputRef = useRef<HTMLInputElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const selected = options.find((option) => option.value === value)
  const filtered = filterOptions(options, query)

  /* Clamp while reading so a late option update can never point
     `aria-activedescendant` at a node that is no longer rendered. */
  const highlightedIndex = filtered.length === 0 ? -1 : Math.min(Math.max(activeIndex, 0), filtered.length - 1)
  const listboxId = `select-${name}-listbox`
  const optionId = (index: number) => `select-${name}-option-${index}`

  useEffect(() => {
    if (!open) return
    const onPointerDown = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false)
        setQuery('')
        setActiveIndex(-1)
      }
    }
    document.addEventListener('mousedown', onPointerDown)
    return () => document.removeEventListener('mousedown', onPointerDown)
  }, [open])

  useEffect(() => {
    if (open) inputRef.current?.focus()
  }, [open])

  const close = () => {
    setOpen(false)
    setQuery('')
    setActiveIndex(-1)
  }

  /* Focus the trigger, open the listbox and highlight the selected option (or
     the first one). Opening never steps past that option, so repeated
     ArrowDown/ArrowUp presses land on predictable option numbers. */
  const openWithHighlight = () => {
    setQuery('')
    setOpen(true)
    const selectedIndex = options.findIndex((option) => option.value === value)
    setActiveIndex(options.length === 0 ? -1 : selectedIndex < 0 ? 0 : selectedIndex)
    inputRef.current?.focus()
  }

  const choose = (option: SelectOption) => {
    onChange(option.value)
    close()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      if (!open) return
      /* Close without committing; the trigger keeps focus and the value. */
      event.preventDefault()
      event.stopPropagation()
      close()
      return
    }
    if (event.key === 'Tab') {
      if (open) close()
      return
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open) {
        openWithHighlight()
        return
      }
      if (filtered.length === 0) return
      const step = event.key === 'ArrowDown' ? 1 : -1
      setActiveIndex((previous) => {
        const base = previous < 0 ? (step === 1 ? -1 : 0) : previous
        return (base + step + filtered.length) % filtered.length
      })
      return
    }
    if (event.key === 'Home' || event.key === 'End') {
      event.preventDefault()
      if (!open) openWithHighlight()
      if (filtered.length > 0) setActiveIndex(event.key === 'Home' ? 0 : filtered.length - 1)
      return
    }
    if (event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      if (!open) {
        openWithHighlight()
        return
      }
      const option = filtered[highlightedIndex]
      if (option) choose(option)
    }
  }

  const hidden = <input type="hidden" value={value} name={name} style={{}} />

  return (
    <div
      ref={containerRef}
      className="css-b62m3t-container"
      style={{ position: 'relative', boxSizing: 'border-box' }}
      onKeyDown={(event) => {
        if (event.key === 'Escape') {
          setOpen(false)
          setQuery('')
          setActiveIndex(-1)
        }
      }}
    >
      <span className="css-7pg0cj-a11yText" />
      <span aria-live="polite" aria-atomic="false" aria-relevant="additions text" role="log" className="css-7pg0cj-a11yText" />
      <div
        className="css-9sba2z-control"
        onMouseDown={(event) => event.preventDefault()}
        onClick={() => {
          if (open) inputRef.current?.focus()
          else openWithHighlight()
        }}
        style={CONTROL_STYLE}
      >
        <div
          className="css-hlgwow"
          style={{
            alignItems: 'center',
            display: 'grid',
            flex: '1 1 0%',
            flexWrap: 'wrap',
            position: 'relative',
            overflow: 'hidden',
            boxSizing: 'border-box',
            padding: '2px 8px',
            gridTemplateColumns: '1fr 1fr',
          }}
        >
          {selected ? (
            <div
              style={{
                gridArea: '1 / 1 / 2 / 3',
                marginLeft: 2,
                marginRight: 2,
                fontSize: 14,
                lineHeight: '1.42857',
                color: 'inherit',
                boxSizing: 'border-box',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {selected.label}
            </div>
          ) : query ? null : (
            <div className="css-1yvp3rm-placeholder" style={PLACEHOLDER_STYLE} id={`select-${name}-placeholder`}>
              {placeholder}
            </div>
          )}
          <div
            className="css-19bb58m"
            style={{
              alignItems: 'center',
              display: 'grid',
              flex: '1 1 auto',
              gridArea: '1 / 1 / 2 / 3',
              gridTemplateColumns: '0px auto',
              margin: 2,
              padding: '2px 0',
              boxSizing: 'border-box',
            }}
          >
            <input
              ref={inputRef}
              id={`select-${name}-input`}
              className=""
              autoCapitalize="none"
              autoComplete="off"
              autoCorrect="off"
              spellCheck={false}
              tabIndex={0}
              aria-autocomplete="list"
              aria-expanded={open}
              aria-haspopup="listbox"
              aria-controls={open ? listboxId : undefined}
              aria-activedescendant={open && highlightedIndex >= 0 ? optionId(highlightedIndex) : undefined}
              role="combobox"
              aria-label={ariaLabel ?? placeholder}
              aria-invalid={invalid || undefined}
              /* The placeholder span only exists while nothing is selected or
                 typed (above). Referencing its id unconditionally left a broken
                 IDREF on every select once it had a value, so the hint is only
                 described while the hint is actually rendered. */
              aria-describedby={
                [errorId, !selected && !query ? `select-${name}-placeholder` : undefined]
                  .filter(Boolean)
                  .join(' ') || undefined
              }
              type="text"
              value={query}
              onChange={(event) => {
                const next = event.target.value
                const nextFiltered = filterOptions(options, next)
                setQuery(next)
                setOpen(true)
                setActiveIndex(nextFiltered.length === 0 ? -1 : 0)
              }}
              onKeyDown={onKeyDown}
              onBlur={(event) => {
                const next = event.relatedTarget
                if (next instanceof Node && containerRef.current?.contains(next)) return
                close()
              }}
              style={{
                color: 'inherit',
                background: '0px center',
                opacity: 1,
                width: '100%',
                gridArea: '1 / 2',
                font: 'inherit',
                minWidth: 2,
                border: 0,
                margin: 0,
                outline: 0,
                padding: 0,
              }}
            />
          </div>
        </div>
        <div className="css-1wy0on6" style={{ alignItems: 'center', alignSelf: 'stretch', display: 'flex', flexShrink: 0 }}>
          <span className="css-1hyfx7x" />
          <div
            className="css-xt3fe7-indicatorContainer"
            aria-hidden="true"
            style={{ color: 'rgb(107, 114, 128)', display: 'flex', padding: 8, transition: 'color 150ms' }}
          >
            <svg height="20" width="20" viewBox="0 0 20 20" aria-hidden="true" focusable="false" className="css-8mmkcg" style={{ fill: 'currentColor' }}>
              <path d="M4.516 7.548c0.436-0.446 1.043-0.481 1.576 0l3.908 3.747 3.908-3.747c0.533-0.481 1.141-0.446 1.574 0 0.436 0.445 0.408 1.197 0 1.615-0.406 0.418-4.695 4.502-4.695 4.502-0.217 0.223-0.502 0.335-0.787 0.335s-0.57-0.112-0.789-0.335c0 0-4.287-4.084-4.695-4.502s-0.436-1.17 0-1.615z" />
            </svg>
          </div>
        </div>
      </div>
      {open && (
        <div
          role="listbox"
          id={listboxId}
          aria-label={ariaLabel ?? placeholder}
          className="css-1dt0kq2-menu"
          style={{
            position: 'absolute',
            top: '100%',
            left: 0,
            width: '100%',
            zIndex: 50,
            marginTop: 8,
            padding: '4px 0',
            backgroundColor: '#fff',
            borderRadius: 10,
            boxShadow: '0 0 0 1px rgba(0,0,0,0.1), 0 4px 11px rgba(0,0,0,0.1)',
            maxHeight: 220,
            overflowY: 'auto',
          }}
        >
          {filtered.length === 0 ? (
            <div
              role="presentation"
              className="css-9x5mqu"
              style={{ padding: '8px 12px', fontSize: 16, lineHeight: '24px', textAlign: 'center', color: '#999' }}
            >
              {emptyText}
            </div>
          ) : (
            filtered.map((option, index) => (
              <div
                key={option.value}
                id={optionId(index)}
                tabIndex={-1}
                role="option"
                aria-selected={option.value === value}
                className="css-qr46ko"
                onMouseDown={(event) => event.preventDefault()}
                onClick={() => choose(option)}
                style={{
                  padding: '8px 12px',
                  fontSize: 16,
                  lineHeight: '24px',
                  color: 'inherit',
                  cursor: 'default',
                  backgroundColor:
                    index === highlightedIndex
                      ? 'hsl(0, 0%, 90%)'
                      : option.value === value
                        ? 'hsl(0, 0%, 95%)'
                        : undefined,
                }}
              >
                {option.label}
              </div>
            ))
          )}
        </div>
      )}
      {wrapHidden ? <div>{hidden}</div> : hidden}
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* Date range field (react-aria DateRangePicker clone)                         */
/* -------------------------------------------------------------------------- */

const SEGMENT_CLASS =
  'group first:-ml-0.5 [&:not(:first-child)]:-ml-1 px-0.5 my-auto box-content tabular-nums text-start inline-block outline-none focus:shadow-sm rounded-md text-foreground-500 data-[editable=true]:text-foreground data-[editable=true]:data-[placeholder=true]:text-foreground-500 data-[invalid=true]:text-danger-300 data-[invalid=true]:data-[editable=true]:text-danger data-[invalid=true]:focus:bg-danger-400/50 dark:data-[invalid=true]:focus:bg-danger-400/20 dark:data-[invalid=true]:data-[editable=true]:focus:text-danger focus:bg-default-400/50 data-[editable=true]:focus:text-default-foreground'

const DATE_WRAPPER_CLASS =
  'relative px-3 inline-flex cursor-text tap-highlight-transparent shadow-sm border-medium border-default-200 hover:border-default-400 focus-within:border-default-foreground focus-within:hover:border-default-foreground min-h-10 rounded-medium flex-col items-start justify-center gap-0 w-full h-14 py-2'

function Segment({
  value,
  min,
  max,
  length,
  label,
  onCommit,
}: {
  value: string
  min: number
  max: number
  length: 2 | 4
  label: string
  onCommit: (next: string) => void
}) {
  const commit = (element: HTMLDivElement) => {
    const digits = element.textContent?.replace(/\D/g, '') ?? ''
    let numeric = Number(digits || 0)
    if (!Number.isFinite(numeric)) numeric = min
    numeric = Math.min(max, Math.max(min, numeric))
    const next = String(numeric).padStart(length, '0')
    element.textContent = String(numeric)
    onCommit(next)
  }
  return (
    <div
      role="spinbutton"
      aria-valuenow={Number(value)}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-label={label}
      contentEditable
      suppressContentEditableWarning
      spellCheck={false}
      autoCorrect="off"
      inputMode="numeric"
      tabIndex={0}
      className={SEGMENT_CLASS}
      data-editable="true"
      data-slot="segment"
      data-type={label}
      style={{ caretColor: 'transparent' }}
      onBlur={(event) => commit(event.currentTarget)}
      onFocus={(event) => {
        const range = document.createRange()
        range.selectNodeContents(event.currentTarget)
        const selection = window.getSelection()
        selection?.removeAllRanges()
        selection?.addRange(range)
      }}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur()
      }}
    >
      {String(Number(value))}
    </div>
  )
}

function DateInput({
  label,
  value,
  onChange,
  maxWidth,
  invalid,
  errorId,
}: {
  label: 'Start Date' | 'End Date'
  value: { month: string; day: string; year: string }
  onChange: (next: { month: string; day: string; year: string }) => void
  maxWidth?: boolean
  invalid?: boolean
  errorId?: string
}) {
  return (
    <div
      data-slot={label === 'Start Date' ? 'start-input' : 'end-input'}
      role="group"
      aria-label={label}
      /* The ordering error is about this whole field, so the group carries both
         the invalid state and the id of the message, and is focusable so the
         page can move the user onto it after a rejected submit. It is ALWAYS
         focusable (tabindex -1 is never a tab stop): gating this on `invalid`
         meant the first rejected submit called focus() on a div that was not
         yet focusable, so focus stayed on Submit and only a second submit
         landed on the field. */
      aria-invalid={invalid || undefined}
      aria-describedby={errorId}
      tabIndex={-1}
      data-value={`${value.year}-${value.month}-${value.day}`}
      className="flex h-full gap-x-0.5 w-full font-normal text-small"
      style={maxWidth ? { maxWidth: 'fit-content' } : undefined}
    >
      <Segment
        value={value.month}
        min={1}
        max={12}
        length={2}
        label="month"
        onCommit={(month) => onChange({ ...value, month })}
      />
      <div aria-hidden="true" className={SEGMENT_CLASS} data-slot="segment" data-type="literal">
        /
      </div>
      <Segment value={value.day} min={1} max={31} length={2} label="day" onCommit={(day) => onChange({ ...value, day })} />
      <div aria-hidden="true" className={SEGMENT_CLASS} data-slot="segment" data-type="literal">
        /
      </div>
      <Segment
        value={value.year}
        min={1}
        max={9999}
        length={4}
        label="year"
        onCommit={(year) => onChange({ ...value, year })}
      />
      <input hidden type="text" value={`${value.year}-${value.month}-${value.day}`} title="" readOnly />
    </div>
  )
}

export interface DateParts {
  month: string
  day: string
  year: string
}

export function dateParts(date: Date): DateParts {
  return {
    month: String(date.getMonth() + 1).padStart(2, '0'),
    day: String(date.getDate()).padStart(2, '0'),
    year: String(date.getFullYear()),
  }
}

/**
 * Composes the ISO value the three segments stand for, or `null` when the typed
 * triple is not a real calendar date (`02/31`, `13/01`, `29/02/2027`).
 *
 * Each segment only clamps on its own (the day stops at 31), so the parts alone
 * cannot prove a date exists: the composed triple is rebuilt as a real `Date`
 * and read back, and any part that moved means the input was impossible.
 */
export function composeIsoDate(parts: DateParts): string | null {
  const year = Number(parts.year)
  const month = Number(parts.month)
  const day = Number(parts.day)
  if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)) return null
  if (year < 1 || month < 1 || month > 12 || day < 1 || day > 31) return null
  /* `setFullYear` keeps a typed `0026` in year 26 instead of letting the
     two-digit `new Date(y, m, d)` constructor map it into the 1900s. */
  const date = new Date(0)
  date.setHours(0, 0, 0, 0)
  date.setFullYear(year, month - 1, day)
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

const WEEKDAYS = ['S', 'M', 'T', 'W', 'T', 'F', 'S']
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]

function dayNumber(parts: DateParts): number {
  return Number(parts.year) * 10000 + Number(parts.month) * 100 + Number(parts.day)
}

export function DateRangeField({
  start,
  end,
  onStart,
  onEnd,
  label = 'Date Range',
  invalid = false,
  errorId,
}: {
  start: DateParts
  end: DateParts
  onStart: (next: DateParts) => void
  onEnd: (next: DateParts) => void
  label?: string
  invalid?: boolean
  errorId?: string
}) {
  const [calendarOpen, setCalendarOpen] = useState(false)
  const [cursor, setCursor] = useState(() => {
    const year = Number(start.year) || new Date().getFullYear()
    const month = (Number(start.month) || new Date().getMonth() + 1) - 1
    return { year, month }
  })
  const [pickingEnd, setPickingEnd] = useState(false)
  const dateRangeRef = useRef<HTMLDivElement>(null)
  const calendarButtonRef = useRef<HTMLButtonElement>(null)
  const prevMonthRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    if (!calendarOpen) return
    /* This is a non-modal dialog, but focus still has to enter it: opening the
       popover used to leave focus on the Calendar trigger, so the announced
       "Choose date range" dialog was unreachable without extra Tabs. */
    prevMonthRef.current?.focus()
    const onPointerDown = (event: MouseEvent) => {
      if (dateRangeRef.current && !dateRangeRef.current.contains(event.target as Node)) {
        setCalendarOpen(false)
      }
    }
    /* The grid is unmounted on close, so the focused cell would disappear and
       drop focus on <body>; hand it back to the trigger instead. */
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key !== 'Escape') return
      setCalendarOpen(false)
      calendarButtonRef.current?.focus()
    }
    document.addEventListener('mousedown', onPointerDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mousedown', onPointerDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [calendarOpen])

  const openCalendar = () => {
    const year = Number(start.year) || new Date().getFullYear()
    const month = (Number(start.month) || new Date().getMonth() + 1) - 1
    setCursor({ year, month })
    setPickingEnd(false)
    setCalendarOpen((prev) => !prev)
  }

  const pickDay = (year: number, month: number, day: number) => {
    const next: DateParts = {
      year: String(year),
      month: String(month + 1).padStart(2, '0'),
      day: String(day).padStart(2, '0'),
    }
    if (pickingEnd && dayNumber(next) >= dayNumber(start)) {
      onEnd(next)
      setPickingEnd(false)
      setCalendarOpen(false)
      /* The picked day button unmounts with the popover. */
      calendarButtonRef.current?.focus()
      return
    }
    onStart(next)
    if (dayNumber(next) > dayNumber(end)) onEnd(next)
    setPickingEnd(true)
  }

  const firstWeekday = new Date(cursor.year, cursor.month, 1).getDay()
  const daysInMonth = new Date(cursor.year, cursor.month + 1, 0).getDate()
  const daysInPrevMonth = new Date(cursor.year, cursor.month, 0).getDate()
  const cells: Array<{ year: number; month: number; day: number; muted: boolean }> = []
  for (let index = 0; index < 42; index += 1) {
    const offset = index - firstWeekday + 1
    if (offset < 1) {
      const month = cursor.month === 0 ? 11 : cursor.month - 1
      const year = cursor.month === 0 ? cursor.year - 1 : cursor.year
      cells.push({ year, month, day: daysInPrevMonth + offset, muted: true })
    } else if (offset > daysInMonth) {
      const month = cursor.month === 11 ? 0 : cursor.month + 1
      const year = cursor.month === 11 ? cursor.year + 1 : cursor.year
      cells.push({ year, month, day: offset - daysInMonth, muted: true })
    } else {
      cells.push({ year: cursor.year, month: cursor.month, day: offset, muted: false })
    }
  }

  const shiftMonth = (delta: number) => {
    setCursor((prev) => {
      const next = new Date(prev.year, prev.month + delta, 1)
      return { year: next.getFullYear(), month: next.getMonth() }
    })
  }

  const startNumber = dayNumber(start)
  const endNumber = dayNumber(end)

  return (
    <div data-slot="base" className="group flex flex-col w-full" ref={dateRangeRef} style={{ position: 'relative' }}>
      <div
        id="date-range-input"
        role="group"
        data-slot="input-wrapper"
        className={DATE_WRAPPER_CLASS}
      >
        <span data-slot="label" className="block subpixel-antialiased text-default-600 w-full text-tiny cursor-text">
          {label}
        </span>
        <div data-slot="inner-wrapper" className="flex items-center text-default-400 w-full gap-x-2 h-6">
          <DateInput label="Start Date" value={start} onChange={onStart} maxWidth invalid={invalid} errorId={errorId} />
          <span data-slot="separator" className="-mx-1 text-inherit" aria-hidden="true" role="separator">
            -
          </span>
          <DateInput label="End Date" value={end} onChange={onEnd} invalid={invalid} errorId={errorId} />
          <button
            className="z-0 group relative inline-flex items-center justify-center box-border appearance-none select-none whitespace-nowrap font-normal subpixel-antialiased overflow-hidden tap-highlight-transparent data-[pressed=true]:scale-[0.97] outline-none text-tiny gap-2 rounded-full px-0 !gap-0 transition-transform-colors-opacity motion-reduce:transition-none bg-transparent data-[hover=true]:bg-default/40 min-w-8 w-8 h-8 -mx-2 text-inherit"
            type="button"
            ref={calendarButtonRef}
            aria-label="Calendar"
            aria-haspopup="dialog"
            aria-expanded={calendarOpen}
            data-slot="selector-button"
            onClick={openCalendar}
          >
            <svg
              aria-hidden="true"
              fill="none"
              focusable="false"
              height="1em"
              role="presentation"
              viewBox="0 0 24 24"
              width="1em"
              data-slot="selector-icon"
              className="text-lg text-inherit pointer-events-none flex-shrink-0"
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
      {calendarOpen ? (
        <div
          role="dialog"
          aria-modal="false"
          aria-label="Choose date range"
          className="absolute left-0 z-40 rounded-xl bg-white shadow-lg"
          style={{
            top: '100%',
            marginTop: 4,
            width: 258,
            padding: '10px 12px 12px',
            boxShadow: '0 0 0 1px rgba(0, 0, 0, 0.05), 0 4px 18px rgba(0, 0, 0, 0.12)',
          }}
        >
          <div className="mb-2 flex items-center justify-between">
            <button
              type="button"
              aria-label="Previous month"
              ref={prevMonthRef}
              onClick={() => shiftMonth(-1)}
              className="inline-flex h-7 w-7 items-center justify-center rounded-full text-gray-500 hover:bg-gray-100"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="m15 18-6-6 6-6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
            <span aria-live="polite" className="text-sm font-medium text-gray-900">
              {MONTH_NAMES[cursor.month]} {cursor.year}
            </span>
            <button
              type="button"
              aria-label="Next month"
              onClick={() => shiftMonth(1)}
              className="inline-flex h-7 w-7 items-center justify-center rounded-full text-gray-500 hover:bg-gray-100"
            >
              <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="2">
                <path d="m9 18 6-6-6-6" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </button>
          </div>
          <div
            className="grid gap-y-1 text-center text-xs font-medium text-gray-400"
            style={{ gridTemplateColumns: 'repeat(7, 1fr)' }}
          >
            {WEEKDAYS.map((weekday, index) => (
              <span key={`${weekday}-${index}`}>{weekday}</span>
            ))}
          </div>
          <div className="mt-1 grid gap-y-1 text-center text-sm" style={{ gridTemplateColumns: 'repeat(7, 1fr)' }}>
            {cells.map((cell) => {
              const number = cell.year * 10000 + cell.month * 100 + cell.day
              const isStart = number === startNumber
              const isEnd = number === endNumber
              const inRange = number > startNumber && number < endNumber
              return (
                <button
                  key={`${cell.year}-${cell.month}-${cell.day}`}
                  type="button"
                  aria-pressed={isStart || isEnd}
                  onClick={() => pickDay(cell.year, cell.month, cell.day)}
                  className={`mx-auto flex h-8 w-8 items-center justify-center rounded-full transition-colors ${
                    isStart || isEnd
                      ? 'bg-[#006FEE] text-white'
                      : inRange
                        ? 'bg-blue-50 text-gray-900'
                        : cell.muted
                          ? 'text-gray-300 hover:bg-gray-50'
                          : 'text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  {cell.day}
                </button>
              )
            })}
          </div>
        </div>
      ) : null}
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* Comment textarea (NextUI Textarea clone)                                    */
/* -------------------------------------------------------------------------- */

const TEXTAREA_WRAPPER_CLASS =
  'relative w-full inline-flex tap-highlight-transparent flex-row items-center shadow-sm px-3 gap-3 border-medium border-default-200 data-[hover=true]:border-default-400 group-data-[focus=true]:border-default-foreground h-10 min-h-10 rounded-medium !h-auto transition-background !duration-150 transition-colors motion-reduce:transition-none py-2'

export function CommentField({
  value,
  onChange,
  label = 'Comment',
  name = 'comment',
  placeholder = 'Enter your comment here',
  error,
  maxLength,
}: {
  value: string
  onChange: (next: string) => void
  label?: string
  name?: string
  placeholder?: string
  error?: string
  maxLength?: number
}) {
  return (
    <div className="group flex flex-col data-[hidden=true]:hidden w-full" data-slot="base" data-has-label="true">
      <label
        data-slot="label"
        className="z-10 pointer-events-none origin-top-left flex-shrink-0 rtl:origin-top-right subpixel-antialiased block text-small text-foreground-500 relative will-change-auto !duration-200 !ease-out motion-reduce:transition-none transition-[transform,color,left,opacity] pb-1.5 pe-2 max-w-full text-ellipsis overflow-hidden"
        htmlFor={`${name}-field`}
        style={{ color: '#11181C' }}
      >
        {label}
      </label>
      <div data-slot="input-wrapper" className={TEXTAREA_WRAPPER_CLASS} data-has-multiple-rows="true" style={{ cursor: 'text' }}>
        <div data-slot="inner-wrapper" className="inline-flex w-full h-full box-border items-start">
          <textarea
            data-slot="input"
            className="w-full font-normal bg-transparent !outline-none placeholder:text-foreground-500 focus-visible:outline-none file:cursor-pointer file:bg-transparent file:border-0 autofill:bg-transparent bg-clip-text text-small resize-none transition-height !duration-100 motion-reduce:transition-none pe-0"
            aria-label={label}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? `${name}-error` : undefined}
            name={name}
            placeholder={placeholder}
            id={`${name}-field`}
            title=""
            maxLength={maxLength}
            style={{ height: '60px' }}
            value={value}
            onChange={(event) => onChange(event.target.value)}
          />
        </div>
      </div>
      {error ? (
        <p id={`${name}-error`} role="alert" className="mt-1 text-sm text-red-500">
          {error}
        </p>
      ) : null}
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* Wizard strip                                                                */
/* -------------------------------------------------------------------------- */

export function WizardSteps({ steps, current }: { steps: string[]; current: number }) {
  /* Three labelled steps plus 40px connectors need 618px on one line. Below
     that the row wraps, and the connectors collapse (they are pure decoration)
     so two steps still fit a 390px viewport instead of pushing the document
     348px wide. Both values resolve to the captured ones from 640px up. */
  const connectorWidth = 'min(40px, max(0px, 100vw - 640px))'
  const connectorInset = 'min(16px, max(0px, (100vw - 640px) / 2))'
  return (
    <div className="flex items-center gap-6 p-5" style={{ flexWrap: 'wrap', rowGap: 12 }}>
      {steps.map((step, index) => {
        const active = index === current
        return (
          <div key={step} className="flex items-center" style={{ minWidth: 0 }}>
            <div
              className={`flex h-8 w-8 items-center justify-center rounded-full border-2 text-sm font-medium transition-colors ${
                active ? 'border-yellow-400 bg-yellow-400 text-white' : 'border-gray-300 bg-gray-100 text-gray-500'
              }`}
            >
              {index + 1}
            </div>
            <span className={active ? 'ml-2 text-sm font-semibold text-black' : 'ml-2 text-sm text-gray-500'}>{step}</span>
            {index < steps.length - 1 ? (
              <div
                className="h-px bg-gray-300"
                style={{ width: connectorWidth, marginLeft: connectorInset, marginRight: connectorInset }}
              />
            ) : null}
          </div>
        )
      })}
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* Empty state                                                                 */
/* -------------------------------------------------------------------------- */

export function EmptyState({ title, description }: { title: string; description: string }) {
  return (
    <div className="mt-10 flex flex-col items-center justify-center gap-4 rounded-lg p-6 shadow-lg">
      <div className="flex h-20 w-20 items-center justify-center rounded-full bg-gray-200">
        <svg width="35" height="35" viewBox="0 0 48 48" fill="none" xmlns="http://www.w3.org/2000/svg">
          <path
            d="M4.79987 0L1.74012 3.0603L8.2801 9.60023H4.79987C2.14908 9.60023 0 12.9491 0 14.4001V38.4003C0 41.0511 2.14908 43.2002 4.79987 43.2002V48H9.85952V43.2002H23.9999V48H29.0596V43.1737C31.5871 43.036 33.6002 40.9618 33.6002 38.3998V34.9196L44.2806 45.6004L47.3409 42.5522L4.79987 0ZM7.19952 38.4003C5.87412 38.4003 4.79929 37.3255 4.79929 36.0001C4.79929 34.6748 5.87355 33.5999 7.19952 33.5999C8.52491 33.5999 9.59974 34.6742 9.59974 36.0001C9.59974 37.3255 8.52548 38.4003 7.19952 38.4003ZM26.4001 38.4003C25.0742 38.4003 23.9999 37.3255 23.9999 36.0001C23.9999 34.6748 25.0742 33.5999 26.4001 33.5999C27.7261 33.5999 28.8004 34.6742 28.8004 36.0001C28.7998 37.3255 27.7255 38.4003 26.4001 38.4003ZM4.79987 28.8001V16.8003H15.4802L27.4802 28.8001H4.79987Z"
            fill="#6D6D6D"
          />
          <path
            d="M33.5998 0C27.4723 0 22.2294 3.84827 20.1535 9.25348L24.0853 13.1841C24.6861 8.46378 28.7187 4.79983 33.5998 4.79983C38.8928 4.79983 43.1996 9.1066 43.1996 14.4001C43.1996 19.2799 39.5367 23.3125 34.8175 23.9139L38.7488 27.8445C44.1529 25.768 48 20.5264 48 14.4001C48 6.45987 41.5401 0 33.5998 0Z"
            fill="#6D6D6D"
          />
          <path d="M31.1989 7.20003V16.8003H40.7992V12.0004H35.9993V7.20003H31.1989Z" fill="#6D6D6D" />
        </svg>
      </div>
      <div className="flex flex-col items-center justify-center gap-0">
        <p className="text-xl font-semibold text-gray-800">{title}</p>
        <p className="text-md font-semibold text-gray-500">{description}</p>
      </div>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* Inline request failure                                                      */
/* -------------------------------------------------------------------------- */

/*
 * `apiDataSafe` resolves a failed request to an empty, tagged payload, so a
 * screen that only renders `isLoading` and then the data shows a failed request
 * as a settled empty result. This is the companion for that empty branch: it
 * names the request as failed instead of letting the page state a fact about
 * the build, and offers the same in-place retry the shell banner does.
 */
export function RequestFailure({
  message,
  onRetry,
  id,
  className = '',
}: {
  message: string
  onRetry: () => void
  id?: string
  className?: string
}) {
  return (
    <div id={id} className={`flex flex-wrap items-center gap-2 text-sm text-red-500 ${className}`}>
      {/* The live region stays on the message; the Retry control is not content
          that should be announced with it. */}
      <span role="alert">{message}</span>
      <button
        type="button"
        onClick={onRetry}
        className="rounded border border-gray-300 px-2 py-0.5 text-xs font-medium text-gray-700 transition-colors hover:bg-gray-50"
      >
        Retry
      </button>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* Buttons                                                                     */
/* -------------------------------------------------------------------------- */

const BUTTON_BASE =
  'z-0 group relative inline-flex items-center justify-center box-border appearance-none select-none whitespace-nowrap font-normal subpixel-antialiased overflow-hidden tap-highlight-transparent data-[pressed=true]:scale-[0.97] outline-none px-3 min-w-16 h-8 text-tiny gap-2 rounded-small [&>svg]:max-w-[theme(spacing.8)] transition-transform-colors-opacity motion-reduce:transition-none'

export function SmallButton({
  children,
  disabled,
  variant = 'black',
  className = '',
  onClick,
  type = 'button',
}: {
  children: ReactNode
  disabled?: boolean
  variant?: 'black' | 'outline'
  className?: string
  onClick?: () => void
  type?: 'button' | 'submit'
}) {
  const style =
    variant === 'outline'
      ? 'bg-neo-white text-neo-black border-2 border-neo-black-400'
      : 'bg-neo-black text-neo-white'
  const disabledStyle = disabled ? 'bg-[#eaeaea] text-[#000] opacity-50 border-neo-black-400 border-2 cursor-not-allowed pointer-events-none' : ''
  return (
    <button
      className={`${BUTTON_BASE} ${disabled ? disabledStyle : style} ${className}`}
      data-disabled={disabled ? 'true' : undefined}
      type={type}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  )
}

const LARGE_BUTTON_BASE =
  'z-0 group relative inline-flex items-center justify-center box-border appearance-none select-none whitespace-nowrap font-normal subpixel-antialiased overflow-hidden tap-highlight-transparent data-[pressed=true]:scale-[0.97] outline-none data-[focus-visible=true]:z-10 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-focus data-[focus-visible=true]:outline-offset-2 px-6 min-w-24 h-12 gap-3 [&>svg]:max-w-[theme(spacing.8)] transition-transform-colors-opacity motion-reduce:transition-none data-[hover=true]:opacity-hover text-small rounded-medium'

export function LargeButton({
  children,
  variant = 'black',
  className = '',
  onClick,
  type = 'button',
  disabled = false,
}: {
  children: ReactNode
  variant?: 'black' | 'outline'
  className?: string
  onClick?: () => void
  type?: 'button' | 'submit'
  disabled?: boolean
}) {
  const style = variant === 'outline' ? 'bg-neo-white text-neo-black border-neo-black-400 border-2' : 'bg-neo-black text-neo-white'
  return (
    <button
      className={`${LARGE_BUTTON_BASE} ${style} ${className} disabled:cursor-not-allowed disabled:opacity-50`}
      type={type}
      onClick={onClick}
      disabled={disabled}
    >
      {children}
    </button>
  )
}

/* -------------------------------------------------------------------------- */
/* Recent activity card                                                        */
/* -------------------------------------------------------------------------- */
export function ActivityHistory({
  title = 'Recent Activity History',
  items,
  onViewAll,
}: {
  title?: string
  items?: Array<{ id: string; title: string; subtitle?: string }>
  onViewAll?: () => void
}) {
  return (
    <div className="rounded-lg bg-white p-4 shadow">
      <h2 className="mb-3 text-lg font-semibold">{title}</h2>
      <ul className="space-y-3">
        {items && items.length > 0 ? (
          items.map((item) => (
            <li key={item.id} className="rounded-lg p-3 transition hover:bg-gray-50">
              <div className="flex flex-col items-center justify-center gap-2">
                <img src="/icons/routePlan/history.svg" className="h-6 w-6" alt="activity" />
                <div className="flex flex-col items-center">
                  <p className="text-sm font-semibold text-gray-500">{item.title}</p>
                  {item.subtitle ? <p className="text-xs text-gray-500">{item.subtitle}</p> : null}
                </div>
              </div>
            </li>
          ))
        ) : (
          <li className="rounded-lg p-3 transition hover:bg-gray-50">
            <div className="flex flex-col items-center justify-center gap-2">
              <div className="relative shadow-black/5 shadow-none rounded-large" style={{ maxWidth: 'fit-content' }}>
                <img
                  src="/icons/routePlan/history.svg"
                  className="relative z-10 shadow-black/5 shadow-none transition-transform-opacity motion-reduce:transition-none !duration-300 rounded-large h-6 w-6"
                  alt="no-activity"
                  data-loaded="true"
                />
              </div>
              <div className="flex flex-col items-center">
                <p className="text-sm font-semibold text-gray-500">No recent activity</p>
                <p className="text-xs text-gray-500">Your recent activities will be listed here when available.</p>
              </div>
            </div>
          </li>
        )}
      </ul>
      <button
        className="mt-4 text-sm font-medium text-blue-600 hover:underline"
        type="button"
        aria-haspopup="dialog"
        onClick={onViewAll}
      >
        View all history
      </button>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/* Operation history log + modal                                               */
/* -------------------------------------------------------------------------- */

const ACTIVITY_KEY = 'neotrack.operations.history'

export interface ActivityEntry {
  id: string
  date: string
  operation: string
  message: string
  actionBy: string
}

export function readActivityLog(): ActivityEntry[] {
  try {
    const raw = window.localStorage.getItem(ACTIVITY_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    return Array.isArray(parsed) ? (parsed as ActivityEntry[]) : []
  } catch {
    return []
  }
}

export function logActivity(operation: string, message: string, actionBy = 'Admin') {
  try {
    const entry: ActivityEntry = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      date: new Date().toLocaleString('en-GB', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      }),
      operation,
      message,
      actionBy,
    }
    const next = [entry, ...readActivityLog()].slice(0, 200)
    window.localStorage.setItem(ACTIVITY_KEY, JSON.stringify(next))
  } catch {
    /* storage unavailable — history simply stays empty */
  }
}

const HISTORY_COLUMNS = [
  { key: 'date', label: 'DATE' },
  { key: 'operation', label: 'OPERATION' },
  { key: 'message', label: 'MESSAGE' },
  { key: 'actionBy', label: 'ACTION BY' },
] as const

type HistoryColumnKey = (typeof HISTORY_COLUMNS)[number]['key']

/* The reference grid is ag-Grid, whose pager/filter glyphs are 16x16 masked
   24px-stroke icons painted with `background-color`. Reproduce them verbatim so
   rasterisation matches instead of using text glyphs. */
const agGlyph = (body: string) =>
  `url("data:image/svg+xml,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" fill="none" stroke-linecap="round" stroke-linejoin="round" stroke="black" stroke-width="1.5" viewBox="0 0 24 24"><style>* { vector-effect: non-scaling-stroke; }</style>${body}</svg>`,
  )}")`

const FILTER_GLYPH = agGlyph('<path d="M3 6h18"/><path d="M7 12h10"/><path d="M10 18h4"/>')

const PAGER_GLYPHS = {
  first: agGlyph('<path d="m17 18-6-6 6-6"/><path d="M7 6v12"/>'),
  previous: agGlyph('<path d="m15 18-6-6 6-6"/>'),
  next: agGlyph('<path d="m9 18 6-6-6-6"/>'),
  last: agGlyph('<path d="m7 18 6-6-6-6"/><path d="M17 6v12"/>'),
} as const

const CARET_GLYPH = `url("data:image/svg+xml,${encodeURIComponent(
  '<svg xmlns="http://www.w3.org/2000/svg" fill="black" viewBox="0 0 32 32"><path d="M7.334 10.667 16 21.334l8.667-10.667H7.334Z"/></svg>',
)}")`

const HISTORY_PAGE_SIZES = [10, 20, 50, 100] as const

/* See the note at the dialog body: a not-fully-opaque element makes Chromium drop
   ClearType for the text it paints, which is how the reference modal rasterises. */
const GRAYSCALE_AA = { opacity: 0.9999 } as const

/* The reference pager inherits a fractional advance from ag-Grid's own text
   layers; without it Chromium quantises our glyph origins to whole pixels and
   every stem lands ~1/3 px off. A sub-hundredth letter-spacing pushes the run
   onto the same subpixel grid (measured: 343 -> 198 differing pixels). */
const PAGER_TEXT = {
  fontSize: 14,
  lineHeight: '19px',
  color: '#181d1f',
  letterSpacing: '0.004px',
} as const

const MASK_ICON_STYLE = {
  width: 16,
  height: 16,
  flex: 'none',
  backgroundColor: '#181d1f',
  maskSize: 'contain',
  WebkitMaskSize: 'contain',
  maskRepeat: 'no-repeat',
  WebkitMaskRepeat: 'no-repeat',
  maskPosition: 'center',
  WebkitMaskPosition: 'center',
} as const

function FilterGlyph() {
  return (
    <span
      aria-hidden="true"
      style={{
        ...MASK_ICON_STYLE,
        maskImage: FILTER_GLYPH,
        WebkitMaskImage: FILTER_GLYPH,
      }}
    />
  )
}

function PagerGlyph({
  glyph,
  label,
  disabled,
  onClick,
}: {
  glyph: string
  label: string
  disabled: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      style={{
        ...MASK_ICON_STYLE,
        maskImage: glyph,
        WebkitMaskImage: glyph,
        /* ag-Grid stacks two 50 % layers here (the paging button and its icon), so a
           disabled arrow lands at 25 % over the panel fill. */
        opacity: disabled ? 0.25 : 1,
        border: 0,
        padding: 0,
        cursor: disabled ? 'default' : 'pointer',
      }}
    />
  )
}

/* The surface is mounted only while the dialog is open, so `useDialogA11y` can
   capture the opener and place focus when it appears. Element, attributes and
   styling are unchanged; the shared hook now owns the focus loop and Escape. */
function OperationHistorySurface({
  onRequestClose,
  children,
}: {
  onRequestClose: () => void
  children: ReactNode
}) {
  const surfaceRef = useDialogA11y<HTMLElement>(onRequestClose)
  return (
    <section
      ref={surfaceRef}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-labelledby="operation-history-title"
      data-open="true"
      className="relative flex h-full max-h-full w-full max-w-5xl flex-col overflow-hidden bg-white text-left shadow-xl"
      style={{ borderRadius: 14, outline: 'none' }}
      onClick={(event) => event.stopPropagation()}
    >
      {children}
    </section>
  )
}

export function OperationHistoryModal({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [rows, setRows] = useState<ActivityEntry[]>([])
  const [search, setSearch] = useState('')
  const [pageSize, setPageSize] = useState(20)
  const [page, setPage] = useState(0)
  const [hidden, setHidden] = useState<HistoryColumnKey[]>([])
  const [columnsOpen, setColumnsOpen] = useState(false)
  const [pageSizeOpen, setPageSizeOpen] = useState(false)
  const [notice, setNotice] = useState('')
  const columnsButtonRef = useRef<HTMLButtonElement>(null)
  const pageSizeButtonRef = useRef<HTMLButtonElement>(null)
  /** The control that opened the dialog — focus belongs back there on close. */
  const openerRef = useRef<HTMLElement | null>(null)
  /** Distinguishes "closed after being open" from the initial closed mount. */
  const wasOpenRef = useRef(false)

  useEffect(() => {
    if (open) {
      wasOpenRef.current = true
      openerRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
      return
    }
    /* This effect also runs on the initial `open: false` mount. Restoring focus
       there focused the fallback "View all history" trigger before the user had
       interacted, so the first Tab went nowhere. Only a real close restores. */
    if (!wasOpenRef.current) return
    wasOpenRef.current = false
    const opener = openerRef.current
    /* The dialog focuses its own Close button in a child effect, which runs
       before this one — so `openerRef` can already point at a node that
       unmounted with the dialog. Fall back to the history trigger itself. */
    const fallback =
      Array.from(document.querySelectorAll<HTMLElement>('button')).find(
        (button) => button.textContent?.trim() === 'View all history',
      ) ?? null
    const target = opener && document.contains(opener) ? opener : fallback
    if (!target) return
    openerRef.current = null
    /* The global modal-background observer lifts `inert` one commit after the
       dialog unmounts, so focus is retried on the next frame. Without this the
       focus fell to <body> and the history button was unreachable by keyboard. */
    const frame = requestAnimationFrame(() => {
      if (!document.contains(target)) return
      target.focus()
      if (document.activeElement !== target) requestAnimationFrame(() => target.focus())
    })
    return () => cancelAnimationFrame(frame)
  }, [open])

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 2400)
    return () => clearTimeout(timer)
  }, [notice])

  useEffect(() => {
    if (!open) return
    setRows(readActivityLog())
    setSearch('')
    setPage(0)
    setColumnsOpen(false)
    setPageSizeOpen(false)
    setNotice('')
  }, [open])

  /* Escape closes the top-most popup first, then the dialog. Either way focus
     lands on a control that is still mounted, never on <body>. */
  const requestClose = () => {
    if (columnsOpen) {
      setColumnsOpen(false)
      columnsButtonRef.current?.focus()
      return
    }
    if (pageSizeOpen) {
      setPageSizeOpen(false)
      pageSizeButtonRef.current?.focus()
      return
    }
    onClose()
  }

  if (!open) return null

  const query = search.trim().toLowerCase()
  const filtered = query
    ? rows.filter((row) =>
        `${row.date} ${row.operation} ${row.message} ${row.actionBy}`.toLowerCase().includes(query),
      )
    : rows
  const pageCount = filtered.length === 0 ? 0 : Math.ceil(filtered.length / pageSize)
  const currentPage = pageCount === 0 ? 0 : Math.min(page, pageCount - 1)
  const start = currentPage * pageSize
  const visibleRows = filtered.slice(start, start + pageSize)
  const end = visibleRows.length === 0 ? 0 : start + visibleRows.length
  const columns = HISTORY_COLUMNS.filter((column) => !hidden.includes(column.key))
  /* The export used to stay live with zero rows and only a 2.4s toast said no
     file had been written. Bind the reason to the control: disabled, labelled
     and described, with the wording on screen for as long as it applies. */
  const exportReason =
    filtered.length === 0 ? 'Nothing to export — no rows in this view.' : ''
  const exportReasonId = 'operation-history-export-reason'

  const exportCsv = () => {
    // Export the columns the grid is showing right now: hiding MESSAGE through
    // the Columns menu must remove it from the file too.
    if (filtered.length === 0) {
      setNotice('No rows to export')
      return
    }
    const header = columns.map((column) => `"${column.label}"`).join(',')
    const body = filtered.map((row) =>
      columns.map((column) => `"${String(row[column.key]).replace(/"/g, '""')}"`).join(','),
    )
    const blob = new Blob([[header, ...body].join('\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'operation-history.csv'
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  return (
    <div
      className="fixed inset-0"
      style={{ zIndex: 1000 }}
      onClick={onClose}
      role="presentation"
    >
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          background: 'rgba(0, 0, 0, 0.3)',
          backdropFilter: 'blur(12px) saturate(1.5)',
          WebkitBackdropFilter: 'blur(12px) saturate(1.5)',
        }}
      />
      <div
        style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'stretch',
          justifyContent: 'center',
          padding: 8,
          /* The reference modal wrapper keeps framer-motion's identity matrix, which
             promotes the subtree into its own layer; text inside therefore rasterises
             with grayscale antialiasing instead of ClearType. Same hint here. */
          transform: 'translateZ(0)',
        }}
      >
      <OperationHistorySurface onRequestClose={requestClose}>
        <button
          type="button"
          aria-label="Close"
          onClick={onClose}
          className="absolute inline-flex items-center justify-center transition-colors"
          style={{ top: 4, right: 4, width: 50, height: 50 }}
        >
          <svg viewBox="0 0 1024 1024" width="34" height="34" fill="#71717a" aria-hidden="true">
            <path d="M512 64c247.4 0 448 200.6 448 448S759.4 960 512 960 64 759.4 64 512 264.6 64 512 64Zm127.978 274.82-.034.006c-.023.007-.042.018-.083.059L512 466.745l-127.86-127.86c-.042-.041-.06-.052-.084-.059a.118.118 0 0 0-.07 0c-.022.007-.041.018-.082.059l-45.02 45.019c-.04.04-.05.06-.058.083a.118.118 0 0 0 0 .07l.01.022a.268.268 0 0 0 .049.06L466.745 512l-127.86 127.862c-.041.04-.052.06-.059.083a.118.118 0 0 0 0 .07c.007.022.018.041.059.082l45.019 45.02c.04.04.06.05.083.058a.118.118 0 0 0 .07 0c.022-.007.041-.018.082-.059L512 557.254l127.862 127.861c.04.041.06.052.083.059a.118.118 0 0 0 .07 0c.022-.007.041-.018.082-.059l45.02-45.019c.04-.04.05-.06.058-.083a.118.118 0 0 0 0-.07l-.01-.022a.268.268 0 0 0-.049-.06L557.254 512l127.861-127.86c.041-.042.052-.06.059-.084a.118.118 0 0 0 0-.07c-.007-.022-.018-.041-.059-.082l-45.019-45.02c-.04-.04-.06-.05-.083-.058a.118.118 0 0 0-.07 0Z" />
          </svg>
        </button>

        {/* The reference modal rasterises its text with grayscale antialiasing (its
            content is painted into a non-opaque composited layer), while our page keeps
            ClearType. Chromium drops subpixel AA for any element that is not fully
            opaque, so the text-bearing containers below carry `GRAYSCALE_AA`. 0.9999 is
            colour-invisible (255 -> 254.97 still rounds to 255) and makes the glyphs match
            the reference pixel for pixel. */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            height: '100%',
            minHeight: 0,
            padding: 44,
            gap: 8,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, height: 28, flex: 'none', ...GRAYSCALE_AA }}>
            {/* The reference renders this at 20x20 with 8px top padding inside a 28px row;
                the artwork therefore occupies a 20x12 box and is stretched to fill it. */}
            <img
              src="/icons/filter.svg"
              alt=""
              style={{
                width: 20,
                height: 20,
                paddingTop: 8,
                boxSizing: 'border-box',
                display: 'block',
                alignSelf: 'flex-start',
              }}
            />
            <h3
              id="operation-history-title"
              style={{ fontSize: 20, lineHeight: '28px', fontWeight: 400, color: '#11181c', margin: 0 }}
            >
              Manage Operation History
            </h3>
          </div>

          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              height: 32,
              flex: 'none',
            }}
          >
            <span style={{ fontSize: 14, lineHeight: '20px', color: '#a1a1aa', ...GRAYSCALE_AA }}>Total data : {filtered.length}</span>
            <div style={{ display: 'flex', alignItems: 'center', flex: 'none' }}>
              <div style={{ width: 279.75, padding: '0 20px' }}>
                <SearchField
                  value={search}
                  onChange={(next) => {
                    setSearch(next)
                    setPage(0)
                  }}
                  className="w-full"
                />
              </div>
              <button
                type="button"
                aria-label={exportReason ? `Export as CSV — ${exportReason}` : 'Export as CSV'}
                aria-describedby={exportReason ? exportReasonId : undefined}
                title={exportReason || 'Export as CSV'}
                disabled={Boolean(exportReason)}
                onClick={exportCsv}
                style={{
                  width: 38,
                  height: 22,
                  marginLeft: 8.6,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  border: 0,
                  padding: 0,
                  background: 'transparent',
                  color: '#000',
                  cursor: exportReason ? 'not-allowed' : 'pointer',
                  opacity: exportReason ? 0.4 : 1,
                }}
              >
                <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" fill="currentColor" aria-hidden="true">
                  <path d="M6.864 10.159a.651.651 0 0 1 .46-1.112H9.93v-5.21a.651.651 0 0 1 1.302 0v5.21h2.605a.65.65 0 0 1 .46 1.112l-3.255 3.255a.65.65 0 0 1-.922 0L6.864 10.16Zm10.879 2.144a.651.651 0 0 0-.651.65v4.559H4.068v-4.558a.651.651 0 1 0-1.302 0v4.558a1.302 1.302 0 0 0 1.302 1.302h13.024a1.302 1.302 0 0 0 1.302-1.302v-4.558a.651.651 0 0 0-.651-.651Z" />
                </svg>
              </button>
              {exportReason ? (
                <span
                  id={exportReasonId}
                  role="status"
                  style={{ marginLeft: 8, fontSize: 12, lineHeight: '16px', color: '#6b7280' }}
                >
                  {exportReason}
                </span>
              ) : null}
              <div style={{ position: 'relative', marginLeft: 8.6 }}>
                <button
                  ref={columnsButtonRef}
                  type="button"
                  aria-label="Columns"
                  title="Columns"
                  aria-expanded={columnsOpen}
                  onClick={() => setColumnsOpen((prev) => !prev)}
                  style={{
                    width: 38,
                    height: 22,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    border: 0,
                    padding: 0,
                    background: 'transparent',
                    cursor: 'pointer',
                  }}
                >
                  <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 15 14" fill="currentColor" aria-hidden="true">
                    <path
                      fillRule="evenodd"
                      clipRule="evenodd"
                      d="M2.25 0C1.14543 0 0.25 0.89543 0.25 2V12C0.25 13.1046 1.14543 14 2.25 14H12.25C13.3546 14 14.25 13.1046 14.25 12V2C14.25 0.895431 13.3546 0 12.25 0H2.25ZM4.25 5.5V8.5H1.75V5.5H4.25ZM1.75 9.5V12C1.75 12.2761 1.97386 12.5 2.25 12.5H4.25V9.5H1.75ZM5.25 9.5V12.5H8.25V9.5H5.25ZM9.25 9.5V12.5H12.25C12.5261 12.5 12.75 12.2761 12.75 12V9.5H9.25ZM9.25 8.5V5.5H12.75V8.5H9.25ZM8.25 5.5H5.25V8.5H8.25V5.5ZM3.5 3.5C3.91421 3.5 4.25 3.16421 4.25 2.75C4.25 2.33579 3.91421 2 3.5 2H2.5C2.08579 2 1.75 2.33579 1.75 2.75C1.75 3.16421 2.08579 3.5 2.5 3.5H3.5ZM7.5 3.5C7.91421 3.5 8.25 3.16421 8.25 2.75C8.25 2.33579 7.91421 2 7.5 2H6C5.58579 2 5.25 2.33579 5.25 2.75C5.25 3.16421 5.58579 3.5 6 3.5H7.5ZM12.75 2.75C12.75 3.16421 12.4142 3.5 12 3.5H10C9.58579 3.5 9.25 3.16421 9.25 2.75C9.25 2.33579 9.58579 2 10 2H12C12.4142 2 12.75 2.33579 12.75 2.75Z"
                      fill="#464F60"
                    />
                  </svg>
                </button>
                {columnsOpen ? (
                  <div
                    className="absolute right-0 top-full z-20 mt-1 w-44 rounded-lg border border-gray-200 bg-white p-2 shadow-lg"
                    style={{ top: 26 }}
                  >
                    <p className="px-2 pb-1 text-xs font-semibold uppercase text-gray-500">Columns</p>
                    {HISTORY_COLUMNS.map((column) => (
                      <label key={column.key} className="flex cursor-pointer items-center gap-2 rounded px-2 py-1 text-sm hover:bg-gray-50">
                        <input
                          type="checkbox"
                          checked={!hidden.includes(column.key)}
                          onChange={() =>
                            setHidden((prev) =>
                              prev.includes(column.key)
                                ? prev.filter((key) => key !== column.key)
                                : [...prev, column.key],
                            )
                          }
                        />
                        {column.label}
                      </label>
                    ))}
                  </div>
                ) : null}
              </div>
            </div>
          </div>

          <div
            role="table"
            aria-label="Operation history"
            style={{
              flex: '1 1 0',
              minHeight: 0,
              display: 'flex',
              flexDirection: 'column',
              border: '1px solid #dcdddd',
              /* ag-root-wrapper radius (8px) is visible at the bottom corners
                 because the paging panel does not cover them. */
              borderRadius: 8,
              overflow: 'hidden',
              background: '#fff',
              fontFamily: '"IBM Plex Sans", -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Oxygen-Sans, Ubuntu',
            }}
          >
            <div
              role="row"
              style={{
                height: 49,
                flex: 'none',
                display: 'flex',
                background: '#fafafb',
                borderBottom: '1px solid #d8d9da',
              }}
            >
              {columns.map((column) => (
                <div
                  key={column.key}
                  role="columnheader"
                  style={{
                    width: 180,
                    flex: 'none',
                    display: 'flex',
                    alignItems: 'center',
                    padding: '0 15px 0 16px',
                    borderRight: '1px solid #d8d9da',
                    position: 'relative',
                    ...GRAYSCALE_AA,
                  }}
                >
                  {/* The reference grid draws a 2x14 column-resize grip at the right of
                      every header cell: rgba(24,29,31,0.15) over the header fill. */}
                  <span
                    aria-hidden="true"
                    style={{
                      position: 'absolute',
                      right: 0,
                      top: '50%',
                      width: 2,
                      height: 14.4,
                      marginTop: -7.2,
                      background: 'rgba(24, 29, 31, 0.15)',
                      pointerEvents: 'none',
                    }}
                  />
                  <span style={{ fontSize: 14, fontWeight: 500, color: '#181d1f', whiteSpace: 'nowrap' }}>
                    {column.label}
                  </span>
                  <span style={{ marginLeft: 'auto', display: 'inline-flex' }}>
                    <FilterGlyph />
                  </span>
                </div>
              ))}
            </div>
            <div role="rowgroup" style={{ flex: '1 1 0', minHeight: 0, overflow: 'auto', position: 'relative' }}>
              {visibleRows.length === 0 ? (
                <div
                  style={{
                    position: 'absolute',
                    inset: 0,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    fontSize: 14,
                    color: '#181d1f',
                    ...GRAYSCALE_AA,
                  }}
                >
                  No Rows To Show
                </div>
              ) : (
                visibleRows.map((row) => (
                  <div key={row.id} role="row" style={{ display: 'flex', height: 40, borderBottom: '1px solid #eef0f2' }}>
                    {columns.map((column) => (
                      <div
                        key={column.key}
                        role="cell"
                        style={{
                          width: 180,
                          flex: 'none',
                          padding: '0 16px',
                          display: 'flex',
                          alignItems: 'center',
                          fontSize: 14,
                          color: '#181d1f',
                          overflow: 'hidden',
                          whiteSpace: 'nowrap',
                          textOverflow: 'ellipsis',
                        }}
                      >
                        {row[column.key]}
                      </div>
                    ))}
                  </div>
                ))
              )}
            </div>

            <div
              style={{
                height: 42,
                flex: 'none',
                borderTop: '1px solid #dcdddd',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'flex-end',
                paddingRight: 16,
                ...GRAYSCALE_AA,
              }}
            >
              <span style={PAGER_TEXT}>Page Size:</span>
              <div style={{ position: 'relative', marginLeft: 8 }}>
                <button
                  ref={pageSizeButtonRef}
                  type="button"
                  aria-label="Page Size"
                  aria-expanded={pageSizeOpen}
                  aria-haspopup="listbox"
                  onClick={() => setPageSizeOpen((prev) => !prev)}
                  style={{
                    width: 50,
                    height: 32,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    /* ag-Grid's picker field insets its value 8px (measured on the
                       reference: button x810.98, value x819.98, caret x835.98). */
                    padding: '0 8px',
                    border: '1px solid rgba(24, 29, 31, 0.15)',
                    borderRadius: 5,
                    background: '#fff',
                    fontSize: 14,
                    color: '#181d1f',
                    cursor: 'pointer',
                  }}
                >
                  <span style={{ lineHeight: '19px', letterSpacing: PAGER_TEXT.letterSpacing }}>{pageSize}</span>
                  <span
                    aria-hidden="true"
                    style={{
                      ...MASK_ICON_STYLE,
                      maskImage: CARET_GLYPH,
                      WebkitMaskImage: CARET_GLYPH,
                    }}
                  />
                </button>
                {pageSizeOpen ? (
                  <div
                    role="listbox"
                    aria-label="Page Size"
                    style={{
                      position: 'absolute',
                      bottom: '100%',
                      left: 0,
                      marginBottom: 4,
                      width: 100,
                      padding: '4px 0',
                      background: '#fff',
                      border: '1px solid rgba(24, 29, 31, 0.15)',
                      borderRadius: 5,
                      boxShadow: '0 2px 8px rgba(0, 0, 0, 0.12)',
                      zIndex: 20,
                    }}
                  >
                    {HISTORY_PAGE_SIZES.map((size) => (
                      <button
                        key={size}
                        type="button"
                        role="option"
                        aria-selected={size === pageSize}
                        onClick={() => {
                          setPageSize(size)
                          setPage(0)
                          setPageSizeOpen(false)
                          /* The option unmounts with the popup; return focus to
                             the button instead of letting it fall to <body>. */
                          pageSizeButtonRef.current?.focus()
                        }}
                        style={{
                          display: 'block',
                          width: '100%',
                          textAlign: 'left',
                          padding: '6px 10px',
                          border: 0,
                          fontSize: 14,
                          color: '#181d1f',
                          background: size === pageSize ? '#eef0f2' : 'transparent',
                          cursor: 'pointer',
                        }}
                      >
                        {size}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
              {/* With no rows the range and page counters have no honest value:
                  `0 to 0 of 0` and `Page 0 of 0` claim a pagination state that
                  does not exist. Say "No rows" and neutralise the page counter,
                  the same wording the shared grid uses. */}
              {filtered.length === 0 ? (
                <span style={{ ...PAGER_TEXT, marginLeft: 32 }}>No rows</span>
              ) : (
                <span style={{ ...PAGER_TEXT, marginLeft: 32 }}>
                  <span style={{ fontWeight: 500 }}>{start + 1}</span> to{' '}
                  <span style={{ fontWeight: 500 }}>{end}</span> of{' '}
                  <span style={{ fontWeight: 500 }}>{filtered.length}</span>
                </span>
              )}
              <div style={{ marginLeft: 32, display: 'flex', alignItems: 'center', gap: 12 }}>
                <PagerGlyph
                  glyph={PAGER_GLYPHS.first}
                  label="First Page"
                  disabled={currentPage === 0}
                  onClick={() => setPage(0)}
                />
                <PagerGlyph
                  glyph={PAGER_GLYPHS.previous}
                  label="Previous Page"
                  disabled={currentPage === 0}
                  onClick={() => setPage(Math.max(0, currentPage - 1))}
                />
                {pageCount === 0 ? (
                  <span style={PAGER_TEXT} aria-hidden="true">
                    —
                  </span>
                ) : (
                  <span style={PAGER_TEXT}>
                    Page <span style={{ fontWeight: 500 }}>{currentPage + 1}</span> of{' '}
                    <span style={{ fontWeight: 500 }}>{pageCount}</span>
                  </span>
                )}
                <PagerGlyph
                  glyph={PAGER_GLYPHS.next}
                  label="Next Page"
                  disabled={pageCount === 0 || currentPage >= pageCount - 1}
                  onClick={() => setPage(Math.min(pageCount - 1, currentPage + 1))}
                />
                <PagerGlyph
                  glyph={PAGER_GLYPHS.last}
                  label="Last Page"
                  disabled={pageCount === 0 || currentPage >= pageCount - 1}
                  onClick={() => setPage(pageCount - 1)}
                />
              </div>
            </div>
          </div>
        </div>
        {notice ? (
          <div
            role="status"
            aria-live="polite"
            style={{
              position: 'fixed',
              right: 24,
              bottom: 24,
              zIndex: 1100,
              borderRadius: 8,
              background: '#000',
              color: '#fff',
              padding: '8px 16px',
              fontSize: 14,
              boxShadow: '0 8px 24px rgba(0, 0, 0, 0.25)',
            }}
          >
            {notice}
          </div>
        ) : null}
      </OperationHistorySurface>
      </div>
    </div>
  )
}


/* -------------------------------------------------------------------------- */
/* Mobile app preview                                                          */
/* -------------------------------------------------------------------------- */

export function MobilePreview() {
  return (
    <div className="mt-2 flex flex-col items-center" style={{ maxWidth: '100%', minWidth: 0 }}>
      <p className="mb-1 text-2xl font-bold text-black" style={{ maxWidth: '100%', textAlign: 'center' }}>
        Mobile App Preview
      </p>
      <p className="text-md mb-5 text-gray-500" style={{ maxWidth: '100%', textAlign: 'center' }}>
        How parents will see this on their mobile app
      </p>
      <div className="relative mb-3 h-[500px] w-[300px] overflow-hidden" style={{ maxWidth: '100%' }}>
        <div
          className="absolute left-1/2 top-[30%] z-10 w-52 -translate-x-1/2 rounded-2xl bg-white p-2 text-white shadow-md"
          style={{ maxWidth: '100%' }}
        >
          <div className="flex flex-col items-center justify-center gap-2">
            <div className="relative h-[25px] w-[150px]">
              <img
                alt="Neotrack Logo"
                loading="lazy"
                decoding="async"
                className="object-contain"
                src="/images/logo.svg"
                style={{ position: 'absolute', height: '100%', width: '100%', inset: 0, color: 'transparent' }}
              />
            </div>
            <img
              alt="empty_location"
              loading="lazy"
              width="25"
              height="25"
              decoding="async"
              src="/icons/operations/location_empty_blue 1.svg"
              style={{ color: 'transparent' }}
            />
            <p className="text-sm font-semibold text-red-500">Tracking is not available</p>
            <p className="whitespace-normal break-normal p-1 text-center text-sm font-semibold text-gray-500 [overflow-wrap:anywhere]" />
          </div>
        </div>
        <img
          alt="Mobile Screen"
          loading="lazy"
          width="300"
          height="500"
          decoding="async"
          className="h-[500px] w-[300px] object-contain"
          src="/images/disable_tacking_mobile.svg"
          style={{ color: 'transparent', maxWidth: '100%', height: 'auto' }}
        />
      </div>
    </div>
  )
}
