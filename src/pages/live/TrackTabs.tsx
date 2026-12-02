/** The Live / Trips / History segmented control used by the track screen. */

import { useEffect, useRef } from 'react'

export type TrackTab = 'live' | 'trips' | 'history'

const TAB_BASE =
  'z-0 group relative inline-flex items-center justify-center box-border appearance-none select-none whitespace-nowrap font-normal subpixel-antialiased overflow-hidden tap-highlight-transparent data-[pressed=true]:scale-[0.97] outline-none data-[focus-visible=true]:z-10 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-focus data-[focus-visible=true]:outline-offset-2 px-3 min-w-16 h-8 text-tiny gap-2 [&>svg]:max-w-[theme(spacing.8)] transition-transform-colors-opacity motion-reduce:transition-none data-[hover=true]:opacity-hover flex-1 cursor-pointer rounded-lg shadow-none'

const TABS: Array<{ id: TrackTab; label: string }> = [
  { id: 'live', label: 'Live' },
  { id: 'trips', label: 'Trips' },
  { id: 'history', label: 'History' },
]

/**
 * The rail lives *inside* the panel it selects (each of the three screens owns
 * its own copy of the 64px header), so a switch unmounts the tab that was just
 * activated and focus falls back to `<body>` — after which Arrow/Home/End do
 * nothing because no tab is focused any more. The repair therefore has to be
 * flagged here, outside the component: the flag must outlive the remount that
 * destroys this very tablist.
 */
let restoreTabFocus = false

interface TrackTabsProps {
  tab: TrackTab
  onTab: (next: TrackTab) => void
}

/**
 * These are real `tab`s over one of three sibling screens, not links: the URL
 * stays `/live` for all three. `aria-current="page"` was therefore the wrong
 * semantic (and left assistive tech with nothing selected), so the rail is a
 * `tablist` with roving `tabindex` and Arrow/Home/End activation.
 *
 * Only the active screen is mounted (the parent swaps whole panels), so only
 * the selected tab can name a panel that actually exists: `aria-controls` is
 * therefore emitted for the selected tab alone instead of pointing the other
 * two at ids that are not in the document.
 */
export default function TrackTabs({ tab, onTab }: TrackTabsProps) {
  const selectedRef = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    if (!restoreTabFocus) return
    restoreTabFocus = false
    // Runs after the replacement panel has committed, so this is the newly
    // mounted copy of the selected tab.
    selectedRef.current?.focus()
  }, [tab])

  const activate = (next: TrackTab) => {
    if (next === tab) return
    restoreTabFocus = true
    onTab(next)
  }

  const onKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    const keys = ['ArrowRight', 'ArrowLeft', 'Home', 'End']
    if (!keys.includes(event.key)) return
    event.preventDefault()
    const list = event.currentTarget.parentElement
    if (!list) return
    const buttons = Array.from(list.querySelectorAll<HTMLButtonElement>('[role="tab"]'))
    const index = buttons.indexOf(event.currentTarget)
    if (index === -1) return
    const nextIndex =
      event.key === 'ArrowRight'
        ? (index + 1) % buttons.length
        : event.key === 'ArrowLeft'
          ? (index - 1 + buttons.length) % buttons.length
          : event.key === 'Home'
            ? 0
            : buttons.length - 1
    const next = buttons[nextIndex]
    next.focus()
    next.click()
  }

  return (
    <div
      role="tablist"
      aria-label="Track views"
      className="mx-auto mt-2 flex w-[95%] gap-1 overflow-hidden rounded-xl border border-gray-200 bg-white p-0.5"
    >
      {TABS.map(({ id, label }) => {
        const selected = tab === id
        return (
          <button
            key={id}
            ref={selected ? selectedRef : undefined}
            type="button"
            id={`track-tab-${id}`}
            role="tab"
            aria-selected={selected}
            aria-controls={selected ? `track-panel-${id}` : undefined}
            tabIndex={selected ? 0 : -1}
            className={`${TAB_BASE} ${
              selected ? 'bg-black text-white' : 'bg-white text-default-foreground'
            }`}
            onClick={() => activate(id)}
            onKeyDown={onKeyDown}
          >
            {label}
          </button>
        )
      })}
    </div>
  )
}
