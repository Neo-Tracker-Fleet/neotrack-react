import { useEffect, useMemo, useRef, useState } from 'react'
import type { FocusEvent, FormEvent } from 'react'
import { useRoutes, useUsers, useVehicles } from '../../api/data'
import { isDegradedApiPayload } from '../../api/fallbacks'
import { Breadcrumb, LargeButton, RequestFailure, SearchField, Select, logActivity } from './operations-ui'
import type { SelectOption } from './operations-ui'

const TYPE_OPTIONS: SelectOption[] = [
  { label: 'General', value: 'general' },
  { label: 'Route Change', value: 'route-change' },
  { label: 'Vehicle Change', value: 'vehicle-change' },
  { label: 'Holiday', value: 'holiday' },
  { label: 'Emergency', value: 'emergency' },
]

const CARD_CLASS =
  'flex flex-col relative overflow-hidden h-auto text-foreground box-border bg-content1 outline-none data-[focus-visible=true]:z-10 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-focus data-[focus-visible=true]:outline-offset-2 shadow-small rounded-small transition-transform-background motion-reduce:transition-none mb-5'
const CARD_HEADER_CLASS =
  'flex p-3 z-10 w-full justify-start items-center shrink-0 overflow-inherit color-inherit subpixel-antialiased rounded-t-small'
const TH_CLASS =
  'group/th px-3 h-10 align-middle bg-default-100 whitespace-nowrap text-foreground-500 text-tiny font-semibold first:rounded-s-lg last:rounded-e-lg data-[sortable=true]:cursor-pointer data-[hover=true]:text-foreground-400 outline-none data-[focus-visible=true]:z-10 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-focus data-[focus-visible=true]:outline-offset-2 text-start cursor-pointer'
const TD_CLASS = 'group/td px-3 h-12 align-middle text-small text-foreground whitespace-nowrap'

export default function AnnouncementsPage() {
  const { data: vehiclesData } = useVehicles()
  const { data: routesData } = useRoutes()
  const { data: usersData, isLoading: usersLoading, refetch: refetchUsers } = useUsers()
  const vehicles = vehiclesData?.vehicles ?? []
  const routes = routesData?.reportData ?? []
  const users = usersData?.users ?? []
  /* `apiDataSafe` resolves a failed request to an empty, tagged payload. Without
     this flag the table called that failed load "No users were captured for this
     build", and the confirmation printed "(0)" as the real directory size. */
  const usersFailed = isDegradedApiPayload(usersData)
  /* The captured classes include padded duplicates ("JR KG" and "JR KG "), which
     listed the same class twice in the filter. Normalise once and dedupe. */
  const classOptions = Array.from(
    new Set(
      users
        .map((user) => user.className?.trim())
        .filter((name): name is string => Boolean(name)),
    ),
  ).sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }))

  const [vehicleId, setVehicleId] = useState('')
  const [routeId, setRouteId] = useState('')
  const [type, setType] = useState('')
  const [message, setMessage] = useState('')
  const [typeError, setTypeError] = useState('')
  const [messageError, setMessageError] = useState('')
  const [submitted, setSubmitted] = useState(false)
  /* What the recorded entry actually says, frozen at submit time. The users
     table can recover after a Retry, but the announcement was logged with the
     audience known at submit time, so the confirmation must not re-describe it. */
  const [submittedAudience, setSubmittedAudience] = useState('')
  /* Ref mirrors `submitted` so two submit events in the same tick cannot both
     see the pre-update state and log the announcement twice. */
  const submittedRef = useRef(false)
  const formRef = useRef<HTMLFormElement | null>(null)
  const messageRef = useRef<HTMLTextAreaElement | null>(null)
  const [pageSize, setPageSize] = useState('10')
  const [page, setPage] = useState(1)
  const [search, setSearch] = useState('')
  const [filterOpen, setFilterOpen] = useState(false)
  const [filterSearch, setFilterSearch] = useState('')
  const [classFilter, setClassFilter] = useState<string[]>([])
  /* Recipients are recorded in the local activity log, so the row checkboxes
     must do something. They used to be rendered `disabled` with no reason and
     the submit ignored them, which made the whole column a dead control. */
  const [recipientIds, setRecipientIds] = useState<string[]>([])
  const filterWrapRef = useRef<HTMLDivElement | null>(null)
  const filterButtonRef = useRef<HTMLButtonElement | null>(null)
  const filterPanelRef = useRef<HTMLDivElement | null>(null)

  // The class panel is a non-modal popover: it has no backdrop and an outside
  // click dismisses it, so it does not claim `aria-modal`. It is still a real
  // dialog, so opening it must move focus inside (otherwise the panel appears
  // with 23 tabbable controls while a screen reader is told nothing), and
  // Escape, Close or a click outside must dismiss it and hand focus back to
  // the trigger.
  useEffect(() => {
    if (!filterOpen) return
    filterPanelRef.current?.focus()
    const dismiss = () => {
      setFilterOpen(false)
      filterButtonRef.current?.focus()
    }
    const onPointerDown = (event: PointerEvent) => {
      if (filterWrapRef.current && !filterWrapRef.current.contains(event.target as Node)) {
        setFilterOpen(false)
        // The pointer target takes focus after this capture-phase handler, so
        // hand focus back to the trigger on the next task.
        window.setTimeout(() => filterButtonRef.current?.focus(), 0)
      }
    }
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') dismiss()
    }
    document.addEventListener('pointerdown', onPointerDown, true)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('pointerdown', onPointerDown, true)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [filterOpen])

  /* Tabbing out of the non-modal panel must dismiss it, otherwise it stays
     floating over the table while focus is somewhere else entirely. */
  const onFilterBlur = (event: FocusEvent<HTMLDivElement>) => {
    if (!filterOpen) return
    if (event.currentTarget.contains(event.relatedTarget as Node | null)) return
    setFilterOpen(false)
  }

  const visibleClasses = classOptions.filter((name) =>
    name.toLowerCase().includes(filterSearch.trim().toLowerCase()),
  )

  // The "Users Details" table used to be a static empty placeholder, so its
  // search, rows-per-page and class filter did nothing. Feed it the users that
  // are already loaded for the announcement form instead.
  const filteredUsers = useMemo(() => {
    const query = search.trim().toLowerCase()
    return users.filter((user) => {
      if (classFilter.length > 0 && !classFilter.includes((user.className ?? '').trim())) return false
      if (!query) return true
      const haystack = `${user.name ?? ''} ${user.userName ?? ''} ${user.className ?? ''} ${user.admissionNo ?? ''}`
      return haystack.toLowerCase().includes(query)
    })
  }, [users, search, classFilter])

  /* The header cells are real buttons, so they sort: first click ascending,
     second descending, third back to the loaded order. */
  const [sort, setSort] = useState<{ key: 'name' | 'className' | 'admissionNo'; dir: 1 | -1 } | null>(null)
  const toggleSort = (key: 'name' | 'className' | 'admissionNo') => {
    setSort((prev) => {
      if (!prev || prev.key !== key) return { key, dir: 1 }
      if (prev.dir === 1) return { key, dir: -1 }
      return null
    })
  }
  const sortedUsers = useMemo(() => {
    if (!sort) return filteredUsers
    const value = (user: (typeof filteredUsers)[number]) => {
      if (sort.key === 'name') return user.name ?? user.userName ?? ''
      if (sort.key === 'className') return (user.className ?? '').trim()
      return user.admissionNo ?? ''
    }
    /* Class values mix numeric grades ("1".."12") with names ("LKG", "XI"), and
       a plain localeCompare puts 10 and 11 before 2. `numeric` compares digit
       runs by value while keeping named classes in lexical order. */
    return [...filteredUsers].sort(
      (a, b) => value(a).localeCompare(value(b), undefined, { numeric: true, sensitivity: 'base' }) * sort.dir,
    )
  }, [filteredUsers, sort])
  const sortMark = (key: 'name' | 'className' | 'admissionNo') =>
    sort?.key === key ? <span aria-hidden="true">{sort.dir === 1 ? '↑' : '↓'}</span> : null

  /* Selection covers everything the table currently shows, across pages, which
     is what the header checkbox promises. */
  const allVisibleSelected =
    sortedUsers.length > 0 && sortedUsers.every((user) => recipientIds.includes(user.userId))
  const someVisibleSelected =
    !allVisibleSelected && sortedUsers.some((user) => recipientIds.includes(user.userId))
  const toggleAllRecipients = () => {
    if (allVisibleSelected) {
      const visibleIds = new Set(sortedUsers.map((user) => user.userId))
      setRecipientIds((current) => current.filter((id) => !visibleIds.has(id)))
      return
    }
    setRecipientIds((current) => Array.from(new Set([...current, ...sortedUsers.map((user) => user.userId)])))
  }
  const toggleRecipient = (id: string) => {
    setRecipientIds((current) =>
      current.includes(id) ? current.filter((value) => value !== id) : [...current, id],
    )
  }

  const pageSizeNumber = Number(pageSize) || 10
  /**
   * The grid used to slice from zero and stop there: with 234 captured users the
   * rows past the page size were unreachable, and nothing on screen said how
   * many existed. Slice from the current page and publish the real total.
   */
  const totalRows = sortedUsers.length
  const totalPages = Math.max(1, Math.ceil(totalRows / pageSizeNumber))
  const currentPage = Math.min(page, totalPages)
  const firstRow = totalRows === 0 ? 0 : (currentPage - 1) * pageSizeNumber + 1
  const lastRow = Math.min(currentPage * pageSizeNumber, totalRows)
  const pagedUsers = sortedUsers.slice((currentPage - 1) * pageSizeNumber, currentPage * pageSizeNumber)

  // A new search/filter/size makes the old page number meaningless.
  useEffect(() => {
    setPage(1)
  }, [search, classFilter, sort, pageSize])

  const submit = (event: FormEvent) => {
    event.preventDefault()
    /* A double-click (or two submit events in one tick) used to log the same
       announcement twice, because both handlers ran before `submitted` applied. */
    if (submittedRef.current) return
    if (!type) {
      setTypeError('Please select type')
      setMessageError('')
      /* A failed submit used to leave focus on Submit; put it on the field the
         message is about instead. */
      formRef.current
        ?.querySelector<HTMLInputElement>('input[name="type"]')
        ?.closest('.css-b62m3t-container')
        ?.querySelector<HTMLInputElement>('input[role="combobox"]')
        ?.focus()
      return
    }
    /* `Please enter message` is the field prompt, so whitespace alone is not a
       message: it used to be logged as the placeholder text `No message provided`. */
    if (!message.trim()) {
      setTypeError('')
      setMessageError('Please enter a message.')
      messageRef.current?.focus()
      return
    }
    submittedRef.current = true
    setTypeError('')
    setMessageError('')
    const vehicleName = vehicles.find((vehicle) => vehicle.vehicleId === vehicleId)?.vehicleName
    const routeName = routes.find((route) => route.routeId === routeId)?.routeName
    const typeLabel = TYPE_OPTIONS.find((option) => option.value === type)?.label ?? type
    /* With nothing ticked the announcement goes to the whole directory, so say
       that in the log entry instead of implying a silent send. */
    const audience =
      recipientIds.length > 0
        ? `${recipientIds.length} selected recipient${recipientIds.length === 1 ? '' : 's'}`
        : usersFailed
          ? 'an audience that could not be determined because the users request failed'
          : `all ${users.length} users in this directory`
    logActivity(
      'Announcement',
      `[${typeLabel}] To ${audience}${vehicleName ? ` · ${vehicleName}` : ''}${routeName ? ` · ${routeName}` : ''}: ${message.trim()}`,
    )
    setSubmittedAudience(audience)
    setSubmitted(true)
  }

  const resetSubmitted = () => {
    submittedRef.current = false
    setSubmitted(false)
  }

  const cancel = () => {
    setVehicleId('')
    setRouteId('')
    setType('')
    setMessage('')
    setTypeError('')
    setMessageError('')
    setRecipientIds([])
    setSubmittedAudience('')
    resetSubmitted()
  }

  return (
    <div className="ann-focus-scope flex min-h-[calc(100vh-63px)] w-full flex-col p-5">
      <style>{`
        /* HeroUI paints the focus ring on the real <input>, which is
           opacity:0.0001 so it can sit over the visible box. The ring was
           therefore invisible on all 11 recipient checkboxes. Paint it on the
           visible sibling instead. */
        .ann-focus-scope input[type='checkbox']:focus-visible + span {
          box-shadow: 0 0 0 2px #ffffff, 0 0 0 4px #006fee;
        }
      `}</style>
      <div className="mb-2 flex-row">
        <h2 className="text-2xl">Announcements</h2>
      </div>
      <Breadcrumb current="Announcements" className="mb-2 flex-row" />

      {/* The form and the recipient table share a row from 1024px up, where the
          captured 1440px two-column split still fits. Below that two columns
          left the table ~151–330px wide inside the card's `overflow-hidden`. */}
      <div className="grid w-full grid-cols-1 flex-row lg:grid-cols-2">
        <div className="">
          <div className={CARD_CLASS} tabIndex={-1}>
            <div className={CARD_HEADER_CLASS} />
            <div className="relative flex w-full p-3 flex-auto flex-col place-content-inherit align-items-inherit h-auto break-words text-left overflow-y-auto subpixel-antialiased min-h-[calc(100vh-180px)]">
              <form ref={formRef} onSubmit={submit} noValidate>
                <div className="grid w-full grid-cols-2 gap-9 max-sm:grid-cols-1">
                  <div className="flex flex-col gap-1">
                    <label htmlFor="select-vehicleId-input">Vehicle (Optional)</label>
                    <Select
                      options={vehicles.map((vehicle) => ({
                        label: vehicle.vehicleName,
                        value: vehicle.vehicleId,
                      }))}
                      placeholder="Select Vehicle"
                      value={vehicleId}
                      onChange={(next) => {
                        setVehicleId(next)
                        resetSubmitted()
                      }}
                      name="vehicleId"
                      wrapHidden
                      ariaLabel="Vehicle"
                    />
                  </div>
                  <div className="flex flex-col gap-1">
                    <label htmlFor="select-routeId-input">Route (Optional)</label>
                    <Select
                      options={routes.map((route) => ({ label: route.routeName, value: route.routeId }))}
                      placeholder="Please select route"
                      value={routeId}
                      onChange={(next) => {
                        setRouteId(next)
                        resetSubmitted()
                      }}
                      name="routeId"
                      wrapHidden
                      ariaLabel="Route"
                    />
                  </div>
                </div>

                <div className="grid w-full grid-cols-2 gap-9 pt-5 max-sm:grid-cols-1">
                  <div className="flex flex-col gap-1">
                    <label htmlFor="select-type-input">Type</label>
                    <Select
                      options={TYPE_OPTIONS}
                      placeholder="Select Type"
                      value={type}
                      onChange={(next) => {
                        setType(next)
                        setTypeError('')
                        resetSubmitted()
                      }}
                      name="type"
                      ariaLabel="Type"
                      invalid={Boolean(typeError)}
                      errorId={typeError ? 'announcement-type-error' : undefined}
                    />
                    {typeError ? (
                      <p id="announcement-type-error" role="alert" className="mt-1 text-xs text-pink-600">
                        {typeError}
                      </p>
                    ) : null}
                  </div>
                </div>

                <div className="grid w-full grid-cols-2 gap-9 pt-5 max-sm:grid-cols-1 hidden">
                  <div className="hidden">
                    <div className="grid w-full grid-cols-1 ">
                      <label className="text-gray-900 dark:text-white mb-1 block text-base font-normal" data-testid="flowbite-label">
                        From Date
                      </label>
                      <input
                        placeholder="Please select from date"
                        autoComplete="off"
                        inputMode="numeric"
                        className="border-neo-gray-100 h-11 min-h-11 w-full rounded-medium border-2 bg-neo-white px-3 pr-11 shadow-none outline-none hover:border-neo-gray"
                        type="text"
                        name="fromDate"
                        defaultValue=""
                      />
                    </div>
                  </div>
                  <div className="hidden">
                    <div className="grid w-full grid-cols-1 ">
                      <label className="text-gray-900 dark:text-white mb-1 block text-base font-normal" data-testid="flowbite-label">
                        To Date
                      </label>
                      <input
                        placeholder="Please select to date"
                        autoComplete="off"
                        inputMode="numeric"
                        className="border-neo-gray-100 h-11 min-h-11 w-full rounded-medium border-2 bg-neo-white px-3 pr-11 shadow-none outline-none hover:border-neo-gray"
                        type="text"
                        name="toDate"
                        defaultValue=""
                      />
                    </div>
                  </div>
                </div>

                <div className="grid w-full grid-cols-2 gap-9 pt-5 max-sm:grid-cols-1 hidden">
                  {['info1', 'info2', 'info3'].map((name) => (
                    <div key={name} className="hidden">
                      <input type="hidden" id={name} name={name} value="" readOnly />
                    </div>
                  ))}
                </div>

                <div className="grid w-full grid-cols-1 gap-9 pt-5 max-sm:grid-cols-1">
                  <p>Message</p>
                </div>
                <div className="grid w-full grid-cols-1 gap-9 pl-5 pt-1 max-sm:grid-cols-1">
                  {type ? (
                    <textarea
                      ref={messageRef}
                      aria-label="Message"
                      aria-invalid={messageError ? true : undefined}
                      aria-describedby={messageError ? 'announcement-message-error' : undefined}
                      name="message"
                      placeholder="Please enter message"
                      maxLength={500}
                      value={message}
                      onChange={(event) => {
                        setMessage(event.target.value)
                        if (event.target.value.trim()) setMessageError('')
                        resetSubmitted()
                      }}
                      className="w-full font-normal bg-transparent !outline-none placeholder:text-foreground-500 focus-visible:outline-none autofill:bg-transparent bg-clip-text text-small resize-none transition-height !duration-100 motion-reduce:transition-none pe-0"
                      style={{ minHeight: 80 }}
                    />
                  ) : (
                    <p />
                  )}
                </div>
                {messageError ? (
                  <p id="announcement-message-error" role="alert" className="mt-1 pl-5 text-xs text-pink-600">
                    {messageError}
                  </p>
                ) : null}

                <div className="flex items-center justify-end p-4">
                  {submitted ? (
                    <div role="status" className="mr-auto">
                      <p className="mt-2 text-sm font-semibold text-green-600">Announcement recorded in this browser's activity log.</p>
                      <p className="mt-1 text-sm text-gray-500">
                        Addressed to {submittedAudience}. No write endpoint was captured for this action, so nothing
                        was sent to a server. The announcement is kept in this browser's activity log, which survives a
                        reload of this tab.
                      </p>
                    </div>
                  ) : null}
                  <LargeButton variant="outline" className="mt-2" onClick={cancel}>
                    Cancel
                  </LargeButton>
                  <LargeButton type="submit" className="mx-5 mt-2" disabled={submitted}>
                    Submit
                  </LargeButton>
                </div>
              </form>
            </div>
          </div>
        </div>

        <div className="ml-2">
          <div className={CARD_CLASS} tabIndex={-1}>
            <div className={CARD_HEADER_CLASS}>
              <span>Users Details</span>
              <span className="ml-2 text-xs font-normal text-gray-500">
                {usersFailed
                  ? 'The users request failed, so recipients cannot be listed. Retry below.'
                  : 'Tick recipients for the announcement — with none ticked it covers every user in this directory.'}
              </span>
            </div>
            <div className="relative flex w-full p-3 flex-auto flex-col place-content-inherit align-items-inherit h-auto break-words text-left overflow-y-auto subpixel-antialiased min-h-[calc(100vh-205px)]">
              <div className="flex-row">
                <div className="flex w-full max-w-screen-xl flex-col gap-2">
                  <div className="flex justify-between">
                    <div className="mt-1 flex items-center justify-center gap-2 sm:max-w-[40%]">
                      <SearchField value={search} onChange={setSearch} className="w-full" />
                    </div>
                    <div className="mb-2 flex items-center justify-end">
                      <label className="flex items-center text-small text-default-400">
                        Rows per page:
                        <select
                          className="ml-2 bg-transparent text-small text-default-400 outline-none"
                          value={pageSize}
                          onChange={(event) => setPageSize(event.target.value)}
                        >
                          <option value="5">5</option>
                          <option value="10">10</option>
                          <option value="15">15</option>
                          <option value="25">25</option>
                          <option value="100">100</option>
                        </select>
                      </label>
                    </div>
                  </div>

                  {/* The captured card clips at its edge, so a narrow viewport
                      lost the last three columns with no way to scroll to them. */}
                  <div className="flex flex-col relative gap-4 w-full border-none shadow-none overflow-x-auto">
                    <table
                      aria-label="Student Details"
                      role="grid"
                      aria-busy={usersLoading ? true : undefined}
                      aria-rowcount={usersFailed ? -1 : sortedUsers.length + 1}
                      aria-colcount={4}
                      tabIndex={-1}
                      className="min-w-full h-auto table-auto w-full"
                    >
                      <thead className="[&>tr]:first:rounded-lg" role="rowgroup">
                        <tr
                          role="row"
                          aria-rowindex={1}
                          className="group/tr outline-none data-[focus-visible=true]:z-10 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-focus data-[focus-visible=true]:outline-offset-2 cursor-default"
                        >
                          <th role="columnheader" aria-colindex={1} tabIndex={-1} className={`${TH_CLASS} !cursor-default`}>
                            <label
                              className="group relative max-w-fit inline-flex items-center justify-start cursor-pointer tap-highlight-transparent p-2 -m-2 select-none"
                              aria-label="Select All"
                            >
                              <input
                                aria-label="Select All"
                                className="[--cursor-hit-x:8px] font-inherit text-[100%] leading-[1.15] m-0 p-0 overflow-visible box-border absolute top-0 start-[calc(var(--cursor-hit-x)*-1)] w-[calc(100%+var(--cursor-hit-x)*2)] h-full opacity-[0.0001] z-[1] cursor-pointer"
                                type="checkbox"
                                checked={allVisibleSelected}
                                ref={(element) => {
                                  if (element) element.indeterminate = someVisibleSelected
                                }}
                                onChange={toggleAllRecipients}
                              />
                              <span
                                aria-hidden="true"
                                className="relative inline-flex items-center justify-center flex-shrink-0 overflow-hidden before:content-[''] before:absolute before:inset-0 before:border-solid before:border-2 before:box-border before:border-default after:content-[''] after:absolute after:inset-0 after:scale-50 after:opacity-0 after:origin-center outline-none after:bg-primary after:text-primary-foreground text-primary-foreground w-5 h-5 me-2 rounded-[calc(theme(borderRadius.medium)*0.6)] before:rounded-[calc(theme(borderRadius.medium)*0.6)] after:rounded-[calc(theme(borderRadius.medium)*0.6)] before:transition-colors transition-transform after:transition-transform-opacity motion-reduce:transition-none"
                                style={{ backgroundColor: allVisibleSelected ? '#006fee' : undefined }}
                              >
                                {allVisibleSelected ? (
                                  <svg
                                    aria-hidden="true"
                                    role="presentation"
                                    viewBox="0 0 17 18"
                                    className="z-10 w-4 h-3"
                                  >
                                    <polyline
                                      fill="none"
                                      points="1 9 7 14 15 4"
                                      stroke="currentColor"
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      strokeWidth="2"
                                    />
                                  </svg>
                                ) : someVisibleSelected ? (
                                  <span className="z-10 h-0.5 w-3 rounded bg-current" />
                                ) : null}
                              </span>
                            </label>
                          </th>
                          <th
                            role="columnheader"
                            aria-colindex={2}
                            tabIndex={-1}
                            className={TH_CLASS}
                            aria-sort={sort?.key === 'name' ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'}
                          >
                            <div className="flex min-w-[140px] items-center gap-2">
                              <button
                                type="button"
                                className="inline-flex items-center gap-1 text-left"
                                onClick={() => toggleSort('name')}
                              >
                                Name
                                {sortMark('name')}
                              </button>
                            </div>
                          </th>
                          <th
                            role="columnheader"
                            aria-colindex={3}
                            tabIndex={-1}
                            className={TH_CLASS}
                            aria-sort={
                              sort?.key === 'className' ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'
                            }
                          >
                            <div className="flex min-w-[140px] items-center gap-2">
                              <button
                                type="button"
                                className="inline-flex items-center gap-1 text-left"
                                onClick={() => toggleSort('className')}
                              >
                                Class
                                {sortMark('className')}
                              </button>
                              <div className="relative" ref={filterWrapRef} onBlur={onFilterBlur}>
                                <button
                                  className="group relative inline-flex items-center justify-center box-border appearance-none select-none whitespace-nowrap font-normal overflow-hidden tap-highlight-transparent data-[pressed=true]:scale-[0.97] outline-none text-tiny gap-2 rounded-small !gap-0 transition-transform-colors-opacity motion-reduce:transition-none bg-transparent text-default-foreground data-[hover=true]:bg-default/40 z-10 aria-expanded:scale-[0.97] aria-expanded:opacity-70 subpixel-antialiased h-7 min-h-7 w-7 min-w-7 flex-none p-0"
                                  type="button"
                                  data-slot="trigger"
                                  ref={filterButtonRef}
                                  aria-haspopup="dialog"
                                  aria-expanded={filterOpen}
                                  aria-controls={filterOpen ? 'announcements-class-panel' : undefined}
                                  aria-label="Filter Class"
                                  onClick={() => setFilterOpen((prev) => !prev)}
                                >
                                  <div className="relative shadow-black/5 shadow-none rounded-large" style={{ maxWidth: 'fit-content' }}>
                                    <img
                                      src="/icons/filter.svg"
                                      className="relative z-10 shadow-black/5 shadow-none transition-transform-opacity motion-reduce:transition-none !duration-300 h-4 w-4 rounded-none"
                                      alt="filter"
                                      data-loaded="true"
                                    />
                                  </div>
                                </button>
                                {filterOpen ? (
                                  <div
                                    ref={filterPanelRef}
                                    id="announcements-class-panel"
                                    role="dialog"
                                    aria-label="Filter by class"
                                    tabIndex={-1}
                                    className="absolute right-0 top-full z-40 mt-2 w-80 rounded-xl bg-white p-4 text-left shadow-lg"
                                    style={{ boxShadow: '0 0 0 1px rgba(0, 0, 0, 0.05), 0 4px 18px rgba(0, 0, 0, 0.12)' }}
                                  >
                                    <div className="mb-3 flex items-center justify-between gap-2">
                                      <span className="text-base font-medium text-gray-900">Class</span>
                                      <div className="flex items-center gap-2">
                                        <button
                                          type="button"
                                          className="rounded-md border border-gray-200 px-2 py-1 text-xs text-gray-700 hover:bg-gray-50"
                                          onClick={() => setClassFilter(classOptions)}
                                        >
                                          Select All
                                        </button>
                                        <button
                                          type="button"
                                          className="rounded-md border border-gray-200 px-2 py-1 text-xs text-gray-700 hover:bg-gray-50"
                                          onClick={() => setClassFilter([])}
                                        >
                                          Deselect All
                                        </button>
                                      </div>
                                    </div>
                                    <SearchField
                                      value={filterSearch}
                                      onChange={setFilterSearch}
                                      className="w-full"
                                      placeholder="Search class..."
                                    />
                                    <div className="mt-2 max-h-40 overflow-y-auto rounded-lg border border-gray-200">
                                      {visibleClasses.length === 0 ? (
                                        <p className="px-3 py-3 text-sm text-gray-500">No results found</p>
                                      ) : (
                                        <ul className="flex flex-col">
                                          {visibleClasses.map((name) => (
                                            <li key={name}>
                                              <label className="flex cursor-pointer items-center gap-2 px-3 py-2 text-sm hover:bg-gray-50">
                                                <input
                                                  type="checkbox"
                                                  checked={classFilter.includes(name)}
                                                  onChange={() =>
                                                    setClassFilter((prev) =>
                                                      prev.includes(name)
                                                        ? prev.filter((item) => item !== name)
                                                        : [...prev, name],
                                                    )
                                                  }
                                                />
                                                {name}
                                              </label>
                                            </li>
                                          ))}
                                        </ul>
                                      )}
                                    </div>
                                    <div className="mt-3 flex justify-end">
                                      <button
                                        type="button"
                                        className="rounded-md border border-gray-200 px-3 py-1.5 text-sm text-gray-700 hover:bg-gray-50"
                                        onClick={() => {
                                          setFilterOpen(false)
                                          // The browser re-focuses the element that was
                                          // clicked after this handler runs, so defer the
                                          // hand-back until the panel is gone.
                                          window.setTimeout(() => filterButtonRef.current?.focus(), 0)
                                        }}
                                      >
                                        Close
                                      </button>
                                    </div>
                                  </div>
                                ) : null}
                              </div>
                            </div>
                          </th>
                          <th
                            role="columnheader"
                            aria-colindex={4}
                            tabIndex={-1}
                            className={TH_CLASS}
                            aria-sort={
                              sort?.key === 'admissionNo' ? (sort.dir === 1 ? 'ascending' : 'descending') : 'none'
                            }
                          >
                            <div className="flex min-w-[140px] items-center gap-2">
                              <button
                                type="button"
                                className="inline-flex items-center gap-1 text-left"
                                onClick={() => toggleSort('admissionNo')}
                              >
                                Admission No
                                {sortMark('admissionNo')}
                              </button>
                            </div>
                          </th>
                        </tr>
                        <tr tabIndex={-1} aria-hidden="true" className="w-px h-px block" style={{ marginLeft: '0.25rem', marginTop: '0.25rem' }} />
                      </thead>
                      <tbody role="rowgroup" data-empty={pagedUsers.length === 0 ? 'true' : 'false'}>
                        {pagedUsers.length === 0 ? (
                          /* The empty message is not a grid row: aria-rowcount counts
                             only the header, so a role="row"/"gridcell" placeholder
                             would make the grid hold two rows against a count of one.
                             Keep the cell presentational (NeoTable renders its empty
                             overlay outside the row structure for the same reason). */
                          <tr role="presentation">
                            <td
                              className="text-foreground-400 align-middle text-center h-40"
                              colSpan={4}
                              role="presentation"
                            >
                              {usersLoading ? (
                                'Loading rows…'
                              ) : usersFailed ? (
                                <RequestFailure
                                  message="The users request failed, so recipient rows are unavailable."
                                  onRetry={() => void refetchUsers()}
                                  className="justify-center"
                                />
                              ) : search && classFilter.length ? (
                                'No rows match your search and the class filter'
                              ) : search ? (
                                'No rows match your search'
                              ) : classFilter.length ? (
                                'No rows match the class filter'
                              ) : (
                                'No users were captured for this build'
                              )}
                            </td>
                          </tr>
                        ) : (
                          pagedUsers.map((user, index) => (
                            <tr
                              key={user.userId}
                              role="row"
                              aria-rowindex={(currentPage - 1) * pageSizeNumber + index + 2}
                              className="group/tr outline-none"
                            >
                              <td role="gridcell" aria-colindex={1} className={TD_CLASS}>
                                <label className="group relative max-w-fit inline-flex items-center justify-start cursor-pointer tap-highlight-transparent p-2 -m-2 select-none">
                                  <input
                                    aria-label={`Select ${user.name ?? user.userName}`}
                                    className="[--cursor-hit-x:8px] font-inherit text-[100%] leading-[1.15] m-0 p-0 overflow-visible box-border absolute top-0 start-[calc(var(--cursor-hit-x)*-1)] w-[calc(100%+var(--cursor-hit-x)*2)] h-full opacity-[0.0001] z-[1] cursor-pointer"
                                    type="checkbox"
                                    checked={recipientIds.includes(user.userId)}
                                    onChange={() => toggleRecipient(user.userId)}
                                  />
                                  <span
                                    aria-hidden="true"
                                    className="relative inline-flex items-center justify-center flex-shrink-0 overflow-hidden before:content-[''] before:absolute before:inset-0 before:border-solid before:border-2 before:box-border before:border-default w-5 h-5 me-2 rounded-[calc(theme(borderRadius.medium)*0.6)] before:rounded-[calc(theme(borderRadius.medium)*0.6)]"
                                    style={{
                                      backgroundColor: recipientIds.includes(user.userId) ? '#006fee' : undefined,
                                    }}
                                  >
                                    {recipientIds.includes(user.userId) ? (
                                      <svg
                                        aria-hidden="true"
                                        viewBox="0 0 17 18"
                                        className="z-10 w-4 h-3 text-white"
                                      >
                                        <polyline
                                          fill="none"
                                          points="1 9 7 14 15 4"
                                          stroke="currentColor"
                                          strokeLinecap="round"
                                          strokeLinejoin="round"
                                          strokeWidth="2"
                                        />
                                      </svg>
                                    ) : null}
                                  </span>
                                </label>
                              </td>
                              <td role="gridcell" aria-colindex={2} className={TD_CLASS}>
                                {user.name ?? user.userName}
                              </td>
                              <td role="gridcell" aria-colindex={3} className={TD_CLASS}>
                                {user.className ?? '-'}
                              </td>
                              <td role="gridcell" aria-colindex={4} className={TD_CLASS}>
                                {user.admissionNo ?? '-'}
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                    <div className="mt-2 flex items-center justify-between px-1 text-small text-default-500">
                      <span className="ag-paging-row-summary-panel" role="status">
                        {usersLoading
                          ? 'Loading…'
                          : usersFailed
                            ? 'Rows unavailable'
                            : totalRows === 0
                              ? 'No rows'
                              : `${firstRow} to ${lastRow} of ${totalRows}`}
                      </span>
                      <div className="flex items-center gap-2">
                        <span className="ag-paging-description" aria-live="polite">
                          {totalRows === 0 ? (
                            <span aria-hidden="true">—</span>
                          ) : (
                            `Page ${currentPage} of ${totalPages}`
                          )}
                        </span>
                        <button
                          type="button"
                          aria-label="First page"
                          className="rounded px-2 py-1 disabled:opacity-40"
                          disabled={currentPage <= 1}
                          onClick={() => setPage(1)}
                        >
                          First
                        </button>
                        <button
                          type="button"
                          aria-label="Previous page"
                          className="rounded px-2 py-1 disabled:opacity-40"
                          disabled={currentPage <= 1}
                          onClick={() => setPage((n) => Math.max(1, n - 1))}
                        >
                          Previous
                        </button>
                        <button
                          type="button"
                          aria-label="Next page"
                          className="rounded px-2 py-1 disabled:opacity-40"
                          disabled={currentPage >= totalPages || totalRows === 0}
                          onClick={() => setPage((n) => Math.min(totalPages, n + 1))}
                        >
                          Next
                        </button>
                        <button
                          type="button"
                          aria-label="Last page"
                          className="rounded px-2 py-1 disabled:opacity-40"
                          disabled={currentPage >= totalPages || totalRows === 0}
                          onClick={() => setPage(totalPages)}
                        >
                          Last
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

    </div>
  )
}
