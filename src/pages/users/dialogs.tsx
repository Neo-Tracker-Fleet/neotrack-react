import { useEffect, useRef, useState } from 'react'
import { useUserSwipeReport, type SwipeRow, type UserRow } from '@/api/data'
import { useDialogA11y } from './useDialogA11y'

function CloseGlyph({ size = 24 }: { size?: number }) {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      focusable="false"
      height={size}
      role="presentation"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2"
      viewBox="0 0 24 24"
      width={size}
    >
      <path d="M18 6L6 18M6 6l12 12" />
    </svg>
  )
}

/* ------------------------------------------------------------------ *
 * RFID Reset — 896px wide modal, two-column read-only summary with an
 * RFID input in the last cell.
 * ------------------------------------------------------------------ */

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="mb-5 w-1/2">
      <label className="text-sm font-medium mb-2 block text-gray-500">{label}</label>
      <label className="text-sm text-gray-900 mb-2 block font-semibold">{value}</label>
    </div>
  )
}

export function ResetRfidDialog({
  user,
  onClose,
  onSave,
  opener,
}: {
  user: UserRow
  onClose: () => void
  onSave: (rfid: string) => void
  opener?: HTMLElement | null
}) {
  const [rfid, setRfid] = useState('')
  const [error, setError] = useState('')
  const rfidRef = useRef<HTMLInputElement | null>(null)
  const surfaceRef = useDialogA11y<HTMLElement>(onClose, opener, '#rfid')
  const text = (value: unknown) => (typeof value === 'string' && value.trim() ? value : 'NA')

  /*
   * Saving an empty field used to close the dialog and toast "RFID unchanged",
   * which is a write that reports success but changes nothing. The field is now
   * required, length-bounded, and character-checked before anything is written;
   * the message is tied to the input and focus goes back to it.
   */
  const RFID_MAX = 64
  const submit = () => {
    const value = rfid.trim()
    if (!value) {
      setError('Enter the RFID code before saving.')
      rfidRef.current?.focus()
      return
    }
    if (!new RegExp(`^[A-Za-z0-9_-]{1,${RFID_MAX}}$`).test(value)) {
      setError(`RFID codes are 1–${RFID_MAX} letters, digits, dashes or underscores.`)
      rfidRef.current?.focus()
      return
    }
    setError('')
    onSave(value)
  }

  return (
    <>
      <div
        className="z-50 w-screen h-screen fixed inset-0"
        style={{
          backgroundColor: 'rgba(0, 0, 0, 0.3)',
          backdropFilter: 'blur(12px) saturate(1.5)',
          WebkitBackdropFilter: 'blur(12px) saturate(1.5)',
        }}
        onClick={onClose}
      />
      <div
        className="flex w-screen fixed inset-0 z-50 overflow-x-auto justify-center items-end sm:items-center"
        style={{ ['--visual-viewport-height' as string]: '900px' }}
        onClick={(event) => {
          if (event.target === event.currentTarget) onClose()
        }}
      >
        <section
          ref={surfaceRef}
          role="dialog"
          aria-modal="true"
          aria-label="RFID Reset"
          tabIndex={-1}
          className="flex flex-col relative z-50 w-full box-border bg-content1 outline-none mx-1 my-1 sm:mx-6 sm:my-16 max-w-4xl rounded-large shadow-small overflow-y-hidden"
        >
          <button
            role="button"
            aria-label="Close"
            className="absolute appearance-none select-none top-1 end-1 p-2 text-foreground-500 rounded-full z-50"
            style={{ background: 'transparent' }}
            onClick={onClose}
          >
            <CloseGlyph size={16} />
          </button>
          <div className="flex flex-1 flex-col gap-3 p-4">
            <div className="my-5 px-4">
              <h3 className="text-2xl">RFID Reset</h3>
            </div>
            <form
              className="px-3"
              onSubmit={(event) => {
                event.preventDefault()
                submit()
              }}
            >
              <div className="py-2">
                <div className="flex-row px-3">
                  <div className="flex flex-wrap">
                    <Field label="Parent Name" value={text(user.parentName)} />
                    <Field label="Student Name" value={text(user.name)} />
                    <Field label="Phone Number" value={text(user.phone)} />
                    <Field label="Class" value={text(user.className)} />
                    <Field label="Old RFID No" value={text(user.rfid)} />
                    <div className="w-1/2">
                      <label htmlFor="rfid" className="block text-gray-500">RFID No</label>
                      <div className="w-full py-2">
                        <div className="relative w-full inline-flex flex-row items-center px-3 gap-3 border-default-200 h-12 min-h-12 rounded-large border-2 shadow-none">
                          <input
                            ref={rfidRef}
                            id="rfid"
                            name="rfid"
                            aria-label="Enter RFID"
                            aria-invalid={error ? true : undefined}
                            aria-describedby={error ? 'rfid-error' : undefined}
                            aria-required="true"
                            maxLength={RFID_MAX}
                            placeholder="Enter RFID"
                            type="text"
                            value={rfid}
                            onChange={(event) => {
                              setRfid(event.target.value)
                              if (error) setError('')
                            }}
                            className="w-full font-normal bg-transparent outline-none placeholder:text-foreground-500 text-medium text-black"
                          />
                        </div>
                        {error ? (
                          <p id="rfid-error" role="alert" className="mt-1 text-xs text-red-600">
                            {error}
                          </p>
                        ) : null}
                      </div>
                    </div>
                  </div>
                </div>
                <div className="mt-2 flex items-center justify-end p-4">
                  <button
                    type="button"
                    className="z-0 group relative inline-flex items-center justify-center box-border appearance-none select-none whitespace-nowrap font-normal subpixel-antialiased overflow-hidden px-6 min-w-24 h-12 gap-3 bg-neo-white text-neo-black border-2 rounded-medium text-small"
                    onClick={onClose}
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    className="z-0 group relative inline-flex items-center justify-center box-border appearance-none select-none whitespace-nowrap font-normal subpixel-antialiased overflow-hidden px-6 min-w-24 h-12 gap-3 bg-neo-black text-neo-white rounded-medium text-small mx-5"
                  >
                    Save
                  </button>
                </div>
              </div>
            </form>
          </div>
        </section>
      </div>
    </>
  )
}

/* ------------------------------------------------------------------ *
 * Boarding History — full-screen dialog: 79px header with the student
 * chip, a 340px list column and the map pane. The capture has no
 * boarding data, so every pill shows the same empty state.
 * ------------------------------------------------------------------ */

const BP_TABS = [
  { key: 'all', label: 'All', badge: 'bg-[#FBC02D]' },
  { key: 'current', label: 'Current', badge: 'bg-[#009759]' },
  { key: 'history', label: 'History', badge: 'bg-default-400' },
] as const

interface BoardingSwipe {
  at: number
  day: string
  date: string
  time: string
  kind: string
  location: string
}

const SWIPE_FIELDS: Array<[keyof SwipeRow, string]> = [
  ['onwardPick', 'Onward pickup'],
  ['onwardDrop', 'Onward drop'],
  ['returnPick', 'Return pickup'],
  ['returnDrop', 'Return drop'],
]

/** Flatten a student's four swipe buckets into one chronological list. */
function flattenSwipes(record?: SwipeRow): BoardingSwipe[] {
  if (!record) return []
  const rows: BoardingSwipe[] = []
  for (const [field, kind] of SWIPE_FIELDS) {
    const events = record[field]
    if (!Array.isArray(events)) continue
    for (const event of events) {
      if (!event || typeof event.swipe !== 'number') continue
      const when = new Date(event.swipe)
      rows.push({
        at: event.swipe,
        day: when.toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }),
        date: when.toLocaleDateString('en-IN'),
        time: when.toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', hour12: true }),
        kind,
        location: event.location ? String(event.location).replace('_', ', ') : '—',
      })
    }
  }
  return rows.sort((a, b) => a.at - b.at)
}

export function BoardingHistoryDialog({
  user,
  onClose,
  opener,
}: {
  user: UserRow
  onClose: () => void
  opener?: HTMLElement | null
}) {
  const [tab, setTab] = useState<'all' | 'current' | 'history'>('all')
  const [notice, setNotice] = useState('')
  const surfaceRef = useDialogA11y<HTMLElement>(onClose, opener)
  const name = user.name || 'NA'
  const admission = String(user.admissionNo ?? 'NA')

  useEffect(() => {
    if (!notice) return
    const timer = setTimeout(() => setNotice(''), 2400)
    return () => clearTimeout(timer)
  }, [notice])

  /**
   * Boarding rows for this student, read from the captured user-swipe report.
   * The dialog used to hard-code an empty list, which contradicted the fixture:
   * 148 of its 234 students carry real pick/drop swipes. Only a genuinely empty
   * captured row (86 students) may say "No boarding history found".
   */
  const { data: swipeReport, isLoading, isError } = useUserSwipeReport()
  const record = swipeReport?.reportData?.find((row) => row.userId === user.userId)
  const swipes = flattenSwipes(record)
  const latestDay = swipes.length > 0 ? swipes[swipes.length - 1].day : ''
  const tabRows =
    tab === 'all'
      ? swipes
      : tab === 'current'
        ? swipes.filter((swipe) => swipe.day === latestDay)
        : swipes.filter((swipe) => swipe.day !== latestDay)

  /* Name the failure when the request failed, and only claim "nothing to
     export" when the capture really has no swipes for this student. */
  const exportEmptyReason = isError
    ? 'Export unavailable — the boarding history request failed.'
    : isLoading
      ? 'Export unavailable — boarding history is still loading.'
      : tabRows.length === 0
        ? 'Nothing to export — no swipes in this view.'
        : ''

  const handleDownload = () => {
    // Never fabricate a placeholder line: with nothing to export, say so
    // instead of writing a file that looks like a real (but empty) record.
    if (tabRows.length === 0) {
      setNotice(isError ? 'Cannot export: the boarding history request failed.' : 'No rows to export')
      return
    }
    const escape = (value: string) => (/[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value)
    const header = ['Date', 'Time', 'Swipe', 'Location'].map(escape).join(',')
    const body = tabRows.map((row) =>
      [row.date, row.time, row.kind, row.location].map((value) => escape(String(value))).join(','),
    )
    const csv = [header, ...body].join('\r\n')
    const blob = new Blob(['\ufeff', csv], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = 'boarding-history.csv'
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  const tabCounts: Record<'all' | 'current' | 'history', number> = {
    all: swipes.length,
    current: swipes.filter((swipe) => swipe.day === latestDay).length,
    history: swipes.filter((swipe) => swipe.day !== latestDay).length,
  }
  const capturedDays = Array.from(new Set(swipes.map((swipe) => swipe.day)))

  return (
    <>
      <div
        className="z-50 w-screen h-screen fixed inset-0"
        style={{ backgroundColor: 'rgba(0, 0, 0, 0.3)', backdropFilter: 'blur(12px) saturate(1.5)' }}
        onClick={onClose}
      />
      <div
        className="flex w-screen fixed inset-0 z-50 justify-center items-center"
        onClick={(event) => {
          if (event.target === event.currentTarget) onClose()
        }}
      >
        <section
          ref={surfaceRef}
          role="dialog"
          aria-modal="true"
          aria-label="Boarding History"
          tabIndex={-1}
          className="flex flex-col relative z-50 w-full box-border bg-content1 outline-none my-0 mx-0"
          style={{ height: 900, backgroundColor: '#ffffff' }}
        >
          <svg
            role="button"
            aria-label="Close"
            tabIndex={0}
            viewBox="0 0 1024 1024"
            fill="currentColor"
            fillRule="evenodd"
            width={50}
            height={50}
            className="absolute appearance-none select-none top-1 end-1 p-2 text-foreground-500 rounded-full z-50"
            style={{ cursor: 'pointer' }}
            onClick={onClose}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault()
                onClose()
              }
            }}
          >
            <path d="M512 64c247.4 0 448 200.6 448 448S759.4 960 512 960 64 759.4 64 512 264.6 64 512 64Zm127.978 274.82-.034.006c-.023.007-.042.018-.083.059L512 466.745l-127.86-127.86c-.042-.041-.06-.052-.084-.059a.118.118 0 0 0-.07 0c-.022.007-.041.018-.082.059l-45.02 45.019c-.04.04-.05.06-.058.083a.118.118 0 0 0 0 .07l.01.022a.268.268 0 0 0 .049.06L466.745 512l-127.86 127.862c-.041.04-.052.06-.059.083a.118.118 0 0 0 0 .07c.007.022.018.041.059.082l45.019 45.02c.04.04.06.05.083.058a.118.118 0 0 0 .07 0c.022-.007.041-.018.082-.059L512 557.254l127.862 127.861c.04.041.06.052.083.059a.118.118 0 0 0 .07 0c.022-.007.041-.018.082-.059l45.02-45.019c.04-.04.05-.06.058-.083a.118.118 0 0 0 0-.07l-.01-.022a.268.268 0 0 0-.049-.06L557.254 512l127.861-127.86c.041-.042.052-.06.059-.084a.118.118 0 0 0 0-.07c-.007-.022-.018-.041-.059-.082l-45.019-45.02c-.04-.04-.06-.05-.083-.058a.118.118 0 0 0-.07 0Z" />
          </svg>
          <div className="flex flex-1 flex-col gap-3 p-4">
            <div className="flex h-full w-full flex-col overflow-hidden bg-white">
              <div className="flex flex-shrink-0 items-center gap-0 border-b border-default-100 bg-white py-3 pl-5">
                <div className="flex flex-row items-center gap-36">
                  <span className="text-lg font-medium leading-tight">Boarding History</span>
                  <div>
                    <button
                      type="button"
                      title={exportEmptyReason || 'Download the swipes in this view as CSV'}
                      aria-label={
                        exportEmptyReason ? `Download history — ${exportEmptyReason}` : 'Download boarding history as CSV'
                      }
                      aria-describedby={exportEmptyReason ? 'boarding-export-reason' : undefined}
                      disabled={Boolean(exportEmptyReason)}
                      onClick={handleDownload}
                      className="flex-shrink-0 rounded-lg p-1.5 text-default-500 hover:bg-default-100 hover:text-default-700 disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-transparent"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width={22} height={22} fill="currentColor" className="text-black">
                        <path d="M6.864 10.159a.651.651 0 0 1 .46-1.112H9.93v-5.21a.651.651 0 0 1 1.302 0v5.21h2.605a.65.65 0 0 1 .46 1.112l-3.255 3.255a.65.65 0 0 1-.922 0L6.864 10.16Zm10.879 2.144a.651.651 0 0 0-.651.65v4.559H4.068v-4.558a.651.651 0 1 0-1.302 0v4.558a1.302 1.302 0 0 0 1.302 1.302h13.024a1.302 1.302 0 0 0 1.302-1.302v-4.558a.651.651 0 0 0-.651-.651Z" />
                      </svg>
                    </button>
                  </div>
                </div>
                <div className="ml-3 mr-14 flex flex-1 items-center justify-between">
                  <div className="flex items-center gap-1">
                    {BP_TABS.map((item) => {
                      const active = tab === item.key
                      return (
                        <button
                          key={item.key}
                          type="button"
                          aria-pressed={active}
                          className={
                            'flex items-center gap-1 rounded-full border-2 px-3 py-1 text-xs font-medium transition-colors' +
                            (active ? ' border-[#FBC02D] text-black' : ' hover:bg-default-100')
                          }
                          onClick={() => setTab(item.key)}
                        >
                          <span>{item.label}</span>
                          <span className={`rounded-full px-1.5 py-0.5 text-xs font-semibold text-white ${item.badge}`}>
                            {tabCounts[item.key]}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                  <div className="flex items-center gap-2">
                    <div className="group relative flex items-center gap-2 rounded-xl border border-default-200 bg-default-50 px-3 py-2 shadow-sm">
                      <div className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-white">
                        {name.slice(0, 1)}
                      </div>
                      <div className="flex min-w-0 flex-col gap-0.5">
                        <span className="text-sm font-semibold leading-tight text-default-800">{name}</span>
                        <div className="flex items-center gap-2 text-xs leading-none text-black">
                          <span>
                            <span className="text-default-500">Admission No: </span>
                            {admission}
                          </span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
              <div className="flex min-h-0 flex-1">
                <div className="flex w-[340px] flex-shrink-0 flex-col overflow-y-auto border-r border-default-100 bg-default-50">
                  {exportEmptyReason ? (
                    <p
                      id="boarding-export-reason"
                      role="status"
                      className="border-b border-default-100 bg-white px-4 py-2 text-xs text-default-600"
                    >
                      {exportEmptyReason}
                    </p>
                  ) : null}
                  {!isLoading && !isError && capturedDays.length > 0 ? (
                    <p className="border-b border-default-100 bg-white px-4 py-2 text-[11px] text-default-500">
                      Captured swipe data: {capturedDays.join(', ')}.
                    </p>
                  ) : null}
                  {isLoading ? (
                    <p className="px-4 py-10 text-center text-sm text-default-600">Loading boarding history…</p>
                  ) : isError ? (
                    <p className="px-4 py-10 text-center text-sm text-default-600">
                      Boarding history is unavailable — the request failed. Retry from the users table.
                    </p>
                  ) : tabRows.length === 0 ? (
                    <p className="px-4 py-10 text-center text-sm text-default-600">
                      {swipes.length === 0 ? 'No boarding history found' : 'No swipes in this view.'}
                    </p>
                  ) : (
                    <ul className="flex flex-col">
                      {tabRows.map((swipe) => (
                        <li key={`${swipe.at}-${swipe.kind}`} className="border-b border-default-100 bg-white px-4 py-3">
                          <div className="flex items-center justify-between text-xs text-default-500">
                            <span className="font-medium text-default-700">{swipe.kind}</span>
                            <span>{swipe.date}</span>
                          </div>
                          <p className="mt-1 text-sm font-semibold text-default-800">{swipe.time}</p>
                          <p className="mt-0.5 truncate text-xs text-default-500" title={swipe.location}>
                            {swipe.location}
                          </p>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
                <div className="relative flex-1" style={{ backgroundColor: 'rgb(229, 227, 223)' }}>
                  <div className="absolute left-4 top-4 rounded-lg border border-default-100 bg-white px-4 py-3 shadow-md">
                    <p className="mb-2 text-xs font-semibold text-default-700">Legend</p>
                    <div className="flex flex-col gap-1.5">
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: 'rgb(37, 99, 235)' }} />
                        <span className="text-xs text-default-600">Pickup</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="h-2 w-2 rounded-full" style={{ backgroundColor: 'rgb(138, 86, 0)' }} />
                        <span className="text-xs text-default-600">Drop</span>
                      </div>
                    </div>
                  </div>
                  <p className="absolute bottom-4 left-4 max-w-[320px] rounded-lg border border-default-100 bg-white px-3 py-2 text-xs text-default-600">
                    This captured build has no live route map; the swipe coordinates are listed on the left.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
        {notice ? (
          <div
            role="status"
            aria-live="polite"
            className="fixed z-50 rounded-lg bg-black px-4 py-2 text-sm text-white shadow-lg"
            style={{ right: 24, bottom: 24 }}
          >
            {notice}
          </div>
        ) : null}
      </div>
      {/*
       * The capture runs without a Google Maps key, so the reference renders
       * its map placeholder plus the toast the map library raises. Reproduced
       * here as a purely decorative layer so the screen matches the reference.
       */}
      <div
        aria-hidden="true"
        style={{
          position: 'fixed',
          top: 16,
          left: '50%',
          transform: 'translateX(-50%)',
          zIndex: 60,
          width: 350,
          boxSizing: 'border-box',
          display: 'flex',
          alignItems: 'center',
          padding: '8px 10px',
          background: '#ffffff',
          borderRadius: 8,
          boxShadow: '0 3px 10px rgba(0, 0, 0, 0.1), 0 3px 3px rgba(0, 0, 0, 0.05)',
          pointerEvents: 'none',
          color: 'rgb(54, 54, 54)',
        }}
      >
        <span style={{ position: 'relative', flex: 'none', width: 20, height: 20 }}>
          <span
            style={{
              position: 'absolute',
              left: '50%',
              top: '50%',
              width: 20,
              height: 20,
              marginLeft: -10,
              marginTop: -10,
              borderRadius: 10,
              background: 'rgb(255, 75, 75)',
              transform: 'rotate(45deg)',
            }}
          />
          <svg
            style={{ position: 'absolute', left: '50%', top: '50%', marginLeft: -6, marginTop: -6 }}
            width="12"
            height="12"
            viewBox="0 0 12 12"
            fill="none"
          >
            <path d="M1.7 1.7L10.3 10.3M10.3 1.7L1.7 10.3" stroke="#ffffff" strokeWidth="2" />
          </svg>
        </span>
        <div style={{ flex: '1 1 0%', margin: '4px 10px', fontSize: 16, lineHeight: '20.8px' }}>
          We're sorry, a system error has occured. Please try again later
        </div>
      </div>
    </>
  )
}
