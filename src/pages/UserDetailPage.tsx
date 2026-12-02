import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { apiDataSafe, isDegradedApiPayload } from '@/api/fallbacks'
import { useUsers } from '@/api/data'
import { useUser } from '@/api/queries'
import { useDialogA11y } from './users/useDialogA11y'

/** Only used for a direct visit to the bare detail path (no :id segment). */
const FALLBACK_USER_ID = 'VljbZjf'

function useUserVehicles(userId: string) {
  return useQuery({
    queryKey: ['user-vehicles', userId],
    /* `apiDataSafe`, not `apiData`: a rejected request used to leave `vehRes`
       undefined, which the page then rendered as "No vehicle mapped to this
       user." The safe variant resolves a failure to a tagged empty payload so
       the failure branch below can tell an outage apart from an empty mapping. */
    queryFn: () => apiDataSafe<{ reportData?: Array<{ name: string; vehicleTripType?: number }> }>(`/api/user/vehiclesWithBps?userId=${userId}`),
  })
}

function Field({ label, value, loading = false }: { label: string; value?: string; loading?: boolean }) {
  return (
    <div className="col-span-4 py-0 lg:col-span-1">
      <div className="flex flex-col gap-1">
        <label className="block text-xs font-medium text-gray-600">{label}</label>
        <div className="font-semibold">
          {/*
           * While the request is in flight the value is not known yet, so a
           * placeholder is shown instead of `NA`. `NA` stays the fallback once
           * loading has finished, which is the honest signal for a genuinely
           * absent field. The bar is 1rem tall, inside the same line box the
           * text occupies, so the row does not jump when the value arrives.
           */}
          {loading ? (
            <span data-loading="true" aria-hidden="true" className="inline-block h-4 w-24 rounded bg-gray-200" />
          ) : (
            <span className="break-words text-small">{value || 'NA'}</span>
          )}
        </div>
      </div>
    </div>
  )
}

function VehicleRow({ vehicle, tripType, loading = false }: { vehicle?: string; tripType?: string; loading?: boolean }) {
  return (
    <div className="grid w-full grid-cols-1 gap-5 border-b border-default-100 pb-2 lg:grid-cols-4">
      <Field label="Vehicle No" value={vehicle} loading={loading} />
      <Field label="Trip Type" value={tripType} loading={loading} />
    </div>
  )
}

/*
 * The captured build never shipped a vehicle or stop pick-list, so the only
 * honest source for these dialogs is the data the API actually returned for
 * this user: `vehiclesWithBps.reportData[].name` for vehicles and each mapped
 * route's `bpName` for boarding points. Nothing is invented; when the capture
 * has no rows the dialog says so instead of offering made-up options.
 */

type ProfileFieldKey =
  | 'name'
  | 'gender'
  | 'dob'
  | 'parentName'
  | 'userPhone'
  | 'secondaryNumber'
  | 'email'
  | 'admissionNo'
  | 'className'
  | 'sectionName'
  | 'rfidNo'
  | 'uhfId'

/*
 * The two validation messages are the wording the captured screen used, so the
 * text stays byte-identical. Each one also owns a stable id: the field that
 * caused it advertises the message through `aria-describedby`, so a screen
 * reader hears the reason when focus lands on the input instead of only seeing
 * an alert appear somewhere in the dialog.
 */
const NAME_REQUIRED = 'Name is required.'
const EMAIL_INVALID = 'Enter a valid email address.'
const NAME_ERROR_ID = 'edit-name-error'
const EMAIL_ERROR_ID = 'edit-email-error'

const PROFILE_FIELDS: Array<{ key: ProfileFieldKey; label: string; type?: string }> = [
  { key: 'name', label: 'Name' },
  { key: 'gender', label: 'Gender' },
  { key: 'dob', label: 'Date of Birth', type: 'date' },
  { key: 'parentName', label: 'Parent Name' },
  { key: 'userPhone', label: 'Phone Number' },
  { key: 'secondaryNumber', label: 'Secondary Number' },
  { key: 'email', label: 'Email', type: 'email' },
  { key: 'admissionNo', label: 'Admission No' },
  { key: 'className', label: 'Class' },
  { key: 'sectionName', label: 'Section' },
  { key: 'rfidNo', label: 'RFID No' },
  { key: 'uhfId', label: 'UHF No' },
]

/**
 * `current` is the last crumb. It carries the reason on the states where the
 * requested user is missing or could not be loaded, so the trail never claims
 * "User Details" for a record that is not there.
 */
function Breadcrumb({ current }: { current: string }) {
  return (
    <div className="mb-5 flex-row">
      <nav data-slot="base" aria-label="Breadcrumbs">
        <ol data-slot="list" className="flex flex-wrap list-none rounded-small">
          <li data-slot="base" className="flex items-center">
            <Link
              to="/users"
              data-slot="item"
              className="flex gap-1 items-center cursor-pointer whitespace-nowrap line-clamp-1 tap-highlight-transparent outline-none data-[focus-visible=true]:z-10 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-focus data-[focus-visible=true]:outline-offset-2 text-foreground/50 text-small hover:opacity-80 active:opacity-disabled transition-opacity no-underline"
            >
              Users
            </Link>
            <span data-slot="separator" aria-hidden="true" className="px-1 rtl:rotate-180 text-foreground/50">
              <svg aria-hidden="true" fill="none" focusable="false" height="1em" role="presentation" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" viewBox="0 0 24 24" width="1em">
                <path d="m9 18 6-6-6-6" />
              </svg>
            </span>
          </li>
          <li data-slot="base" className="flex items-center">
            <span data-slot="item" data-current="true" className="flex gap-1 items-center whitespace-nowrap line-clamp-1 text-small no-underline cursor-default text-foreground" aria-current="page">
              {current}
            </span>
          </li>
        </ol>
      </nav>
    </div>
  )
}

export default function UserDetailPage() {
  // The route is /users/:id/view/user-details — without this the page always
  // rendered the first captured user, whichever row was clicked.
  const { id } = useParams<{ id: string }>()
  const requestedId = id ?? FALLBACK_USER_ID
  const { data: userRes, isPending, refetch: refetchUser } = useUser(requestedId)
  // The vehicle mapping is a second request: it can still be in flight after the
  // profile settles, and an empty `reportData` while it loads must not be read
  // as "this user has no vehicle".
  const { data: vehRes, isPending: vehiclesPending, refetch: refetchVehicles } = useUserVehicles(requestedId)
  /* The mock answers an uncaptured id with a 404, which `apiDataSafe` turns into
     an empty fallback — indistinguishable from a real outage by payload shape
     alone. The captured user list is the source of truth for which ids exist;
     without it the page reported "not found" for a failed request. */
  const { data: rosterRes, isPending: rosterPending, refetch: refetchRoster } = useUsers()
  const rosterIds = useMemo(() => {
    const rows = rosterRes?.users ?? []
    return new Set(rows.map((row) => String(row.userId ?? '')).filter((value) => value !== ''))
  }, [rosterRes])
  const rosterKnown = rosterIds.size > 0
  const rosterFailed = isDegradedApiPayload(rosterRes)
  const profileFailed = isDegradedApiPayload(userRes)
  const vehiclesFailed = isDegradedApiPayload(vehRes)
  const profileMatches = !profileFailed && userRes?.userId === requestedId
  // Only the roster can prove the id is absent; a failed roster proves nothing.
  const unknownUser = !rosterPending && rosterKnown && !rosterIds.has(requestedId)
  /* Why the page cannot show this user. `null` while it can. Each text is the
     actual cause — never "no records" for a request that did not answer. */
  const identityFailure = (() => {
    if (unknownUser) return null
    if (rosterPending || isPending) return null
    if (rosterFailed && !profileMatches) {
      return 'The captured user list could not be loaded, so this id could not be checked against it.'
    }
    if (profileFailed) {
      return `The request for this user's details failed (GET /api/users/read), so no profile is shown.`
    }
    if (!profileMatches) {
      return 'The response for this id did not identify the requested user, so it is not shown.'
    }
    return null
  })()
  const [retrying, setRetrying] = useState(false)
  const retryUser = () => {
    setRetrying(true)
    void Promise.allSettled([refetchUser(), refetchRoster(), refetchVehicles()]).then(() => setRetrying(false))
  }
  const u = profileMatches ? userRes : undefined
  const reportData = (vehRes?.reportData ?? []) as Array<{
    name: string
    routes?: Array<{ type: number; bpName?: string }>
  }>
  const rows: Array<{ vehicle: string; tripType: string }> = []
  for (const v of reportData) {
    const routes = v.routes && v.routes.length ? v.routes : [{ type: 0 }]
    for (const r of routes) rows.push({ vehicle: v.name, tripType: r.type === 1 ? 'Drop' : 'Pickup' })
  }

  const vehicleOptions = useMemo(() => {
    const names: string[] = []
    for (const v of reportData) {
      if (v.name && !names.includes(v.name)) names.push(v.name)
    }
    return names
  }, [reportData])

  const stopOptions = useMemo(() => {
    const names: string[] = []
    for (const v of reportData) {
      for (const r of v.routes ?? []) {
        if (r.bpName && !names.includes(r.bpName)) names.push(r.bpName)
      }
    }
    return names
  }, [reportData])

  const [overrides, setOverrides] = useState<Record<string, string>>({})
  const [transportOverride, setTransportOverride] = useState<boolean | null>(null)
  const [mappedRows, setMappedRows] = useState<Array<{ vehicle: string; tripType: string }> | null>(null)
  const [editOpen, setEditOpen] = useState(false)
  const [vehicleOpen, setVehicleOpen] = useState(false)
  const [stopsOpen, setStopsOpen] = useState(false)
  const [draft, setDraft] = useState<Record<string, string>>({})
  const [draftTransport, setDraftTransport] = useState(true)
  const [draftRows, setDraftRows] = useState<Array<{ vehicle: string; tripType: string }>>([])
  const [activeStops, setActiveStops] = useState<string[]>([])
  const [draftStops, setDraftStops] = useState<string[]>([])
  const [editError, setEditError] = useState('')
  const [toast, setToast] = useState('')
  const editButtonRef = useRef<HTMLButtonElement | null>(null)
  // A failed Save has to hand focus to the field it is complaining about —
  // otherwise the message is announced while the caret stays on Save.
  const nameInputRef = useRef<HTMLInputElement | null>(null)
  const emailInputRef = useRef<HTMLInputElement | null>(null)
  const vehicleButtonRef = useRef<HTMLButtonElement | null>(null)
  const stopsButtonRef = useRef<HTMLButtonElement | null>(null)

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(''), 2600)
    return () => clearTimeout(timer)
  }, [toast])

  const current = (key: ProfileFieldKey): string => {
    const value = overrides[key] ?? (key === 'userPhone' ? u?.userPhone ?? u?.phone : u?.[key])
    return typeof value === 'string' ? value : ''
  }
  const effectiveRows = mappedRows ?? rows
  const transport = transportOverride === null ? Boolean(u?.transport) : transportOverride
  const transportText = transport ? 'Yes' : 'No'

  const openEdit = () => {
    const next: Record<string, string> = {}
    for (const field of PROFILE_FIELDS) next[field.key] = current(field.key)
    setDraft(next)
    setDraftTransport(transport)
    setEditError('')
    setEditOpen(true)
  }

  const validateEdit = (): string => {
    const messages: string[] = []
    if (!(draft.name ?? '').trim()) messages.push(NAME_REQUIRED)
    const email = (draft.email ?? '').trim()
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) messages.push(EMAIL_INVALID)
    return messages.join(' ')
  }

  /*
   * Every invalid field is reported, not just the first: the dialog used to
   * announce only "Name is required." and then block again on the email, which
   * made a two-problem form feel like an infinite loop. Each message owns an id
   * and the matching input points back at it.
   *
   * The messages are re-derived from the draft on every render, so correcting a
   * field clears its own message and aria-invalid immediately. They used to be
   * frozen into the `editError` string captured at submit time, so a fixed
   * field kept announcing its error.
   */
  const editAttempted = editError !== ''
  const nameError = editAttempted && !(draft.name ?? '').trim() ? NAME_REQUIRED : ''
  const emailError = (() => {
    if (!editAttempted) return ''
    const email = (draft.email ?? '').trim()
    return email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ? EMAIL_INVALID : ''
  })()

  /** Focus the first field the message is about (Name before Email). */
  const focusInvalidField = (error: string) => {
    if (error.includes(NAME_REQUIRED)) nameInputRef.current?.focus()
    else if (error.includes(EMAIL_INVALID)) emailInputRef.current?.focus()
  }

  const openVehicle = () => {
    setDraftRows(
      effectiveRows.length
        ? effectiveRows.map((row) => ({ ...row }))
        : vehicleOptions.length
          ? [{ vehicle: vehicleOptions[0], tripType: 'Pickup' }]
          : [],
    )
    setVehicleOpen(true)
  }

  // A stale or mistyped link must not masquerade as a real person. The captured
  // dataset has no record for `requestedId`, so say so and offer a way back.
  if (unknownUser) {
    return (
      <div className="flex min-h-[calc(100vh-63px)] w-full flex-col p-5">
        {/* The not-found state keeps the same breadcrumb trail as the real page
            so the user can still see where they are and walk back up. The last
            crumb carries the reason instead of claiming "User Details". */}
        <Breadcrumb current="User not found" />
        <div className="rounded-2xl border border-default-100 bg-[#FFFFFF] p-10 text-center">
          <h2 className="text-base font-semibold text-gray-800">No captured record for this user id.</h2>
          <p className="mt-2 text-sm text-gray-600">
            <span className="font-mono">{requestedId}</span> is not one of the users in the captured list, so there
            are no details to show.
          </p>
          <p className="mt-1 text-xs text-gray-500">Nothing was loaded for this id; this is not an empty profile.</p>
          <Link
            to="/users"
            className="mt-4 inline-block rounded-md bg-black px-3 py-1 text-sm text-white transition-opacity hover:opacity-80"
          >
            Back to users
          </Link>
        </div>
      </div>
    )
  }

  if (identityFailure) {
    /* A failed request is not "no data". The cause and a retry stay visible so
       the page cannot be mistaken for a settled, empty profile. */
    return (
      <div className="flex min-h-[calc(100vh-63px)] w-full flex-col p-5">
        <Breadcrumb current="Not loaded" />
        <div className="rounded-2xl border border-default-100 bg-[#FFFFFF] p-10 text-center">
          <h2 className="text-base font-semibold text-gray-800">This user could not be loaded.</h2>
          <p role="alert" className="mx-auto mt-2 max-w-xl text-sm text-red-700">
            {identityFailure}
          </p>
          <p className="mt-1 text-xs text-gray-500">
            Requested id: <span className="font-mono">{requestedId}</span>
          </p>
          <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={retryUser}
              disabled={retrying}
              className="rounded-md border border-black px-3 py-1 text-sm text-black transition-colors hover:bg-black hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              {retrying ? 'Retrying…' : 'Retry'}
            </button>
            <Link
              to="/users"
              className="rounded-md bg-black px-3 py-1 text-sm text-white transition-opacity hover:opacity-80"
            >
              Back to users
            </Link>
          </div>
        </div>
      </div>
    )
  }

  return (
    <div className="flex min-h-[calc(100vh-63px)] w-full flex-col p-5">
      <Breadcrumb current="User Details" />

      <p className="mb-4 text-xs text-gray-500">
        Edits to details, vehicle mapping and stops apply to this page only — this captured build has no write
        endpoint, so nothing is saved and changes are lost when you reload or leave the page.
      </p>

      <div className="w-full flex-row">
        <div className="flex flex-col relative overflow-hidden h-auto text-foreground box-border outline-none data-[focus-visible=true]:z-10 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-focus data-[focus-visible=true]:outline-offset-2 rounded-small transition-transform-background motion-reduce:transition-none mb-6 bg-transparent shadow-none" tabIndex={-1}>
          <div className="relative flex w-full flex-auto flex-col place-content-inherit align-items-inherit h-auto break-words text-left overflow-y-auto subpixel-antialiased border-collapse rounded-2xl bg-transparent p-0">
            <div className="flex flex-col relative overflow-hidden h-auto text-foreground box-border outline-none data-[focus-visible=true]:z-10 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-focus data-[focus-visible=true]:outline-offset-2 shadow-medium transition-transform-background motion-reduce:transition-none rounded-2xl border border-default-100 bg-[#FFFFFF] shadow-transparent">
              <div className="p-3 z-10 w-full shrink-0 overflow-inherit color-inherit subpixel-antialiased rounded-t-large flex items-center justify-between px-6 py-5">
                <h2 className="text-base font-semibold">User Details</h2>
                <button ref={editButtonRef} onClick={openEdit} className="z-0 group relative inline-flex items-center justify-center box-border appearance-none select-none whitespace-nowrap font-normal subpixel-antialiased overflow-hidden tap-highlight-transparent data-[pressed=true]:scale-[0.97] outline-none data-[focus-visible=true]:z-10 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-focus data-[focus-visible=true]:outline-offset-2 gap-3 !gap-0 transition-transform-colors-opacity motion-reduce:transition-none w-12 h-12 data-[hover=true]:opacity-hover text-neo-white px-unit-7 min-w-unit-28 h-unit-12 text-small gap-unit-4 rounded-medium min-w-0 bg-transparent p-0 shadow-none hover:bg-transparent" type="button" aria-label="Edit">
                  <svg width="18" height="18" viewBox="0 0 22 22" fill="white" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" focusable="false" tabIndex={-1}>
                    <path d="M13.6798 3.67182L18.1554 8.16907L6.82725 19.5514L2.35426 15.0559L13.6798 3.67182ZM21.5511 2.58682L19.5553 0.581402C19.3719 0.397133 19.1539 0.250912 18.9139 0.151137C18.6738 0.0513625 18.4164 0 18.1564 0C17.8965 0 17.6391 0.0513625 17.399 0.151137C17.159 0.250912 16.941 0.397133 16.7576 0.581402L14.846 2.5026L19.3211 6.99985L21.5511 4.75896C21.8386 4.47061 22 4.08005 22 3.67289C22 3.26573 21.8386 2.87517 21.5511 2.58682ZM0.0124994 21.3772C-0.00655972 21.4618 -0.00378469 21.5498 0.0205631 21.6329C0.0449109 21.7161 0.0900299 21.7917 0.151669 21.8526C0.213309 21.9135 0.28944 21.9578 0.37289 21.9811C0.45634 22.0045 0.544362 22.0062 0.628663 21.9861L5.61555 20.7709L1.14256 16.2737L0.0124994 21.3772Z" fill="black" />
                  </svg>
                </button>
              </div>
              <div className="relative flex w-full p-3 flex-auto flex-col place-content-inherit align-items-inherit h-auto break-words text-left overflow-y-auto subpixel-antialiased px-6 pb-6 pt-2">
                <div className="grid w-full grid-cols-1 gap-6 lg:grid-cols-[auto,1fr]">
                  <div className="flex items-start justify-start">
                    <div className="grid w-full grid-cols-1 gap-1">
                      <div className="col-span-1 py-2 lg:col-span-1">
                        <div className="flex h-32 w-32 items-center justify-center rounded-2xl border-2 border-solid border-default-200 bg-default-50 p-1">
                          <img src="/images/avatar.png" alt="Profile" className="h-full w-full rounded-xl object-cover text-xs" />
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="grid w-full grid-cols-4 gap-4" aria-busy={isPending}>
                    <Field label="Name" value={current('name')} loading={isPending} />
                    <Field label="Gender" value={current('gender')} loading={isPending} />
                    <Field label="Date of Birth" value={current('dob')} loading={isPending} />
                    <Field label="Parent Name" value={current('parentName')} loading={isPending} />
                    <Field label="Phone Number" value={current('userPhone')} loading={isPending} />
                    <Field label="Secondary Number" value={current('secondaryNumber')} loading={isPending} />
                    <Field label="Email" value={current('email')} loading={isPending} />
                    <Field label="Admission No" value={current('admissionNo')} loading={isPending} />
                    <Field label="Class" value={current('className')} loading={isPending} />
                    <Field label="Section" value={current('sectionName')} loading={isPending} />
                    <Field label="RFID No" value={current('rfidNo')} loading={isPending} />
                    <Field label="UHF No" value={current('uhfId')} loading={isPending} />
                    <Field label="Transport user" value={transportText} loading={isPending} />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="w-full flex-row">
        <div className="flex flex-col relative overflow-hidden h-auto text-foreground box-border outline-none data-[focus-visible=true]:z-10 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-focus data-[focus-visible=true]:outline-offset-2 rounded-small transition-transform-background motion-reduce:transition-none mb-5 bg-transparent shadow-none" tabIndex={-1}>
          <div className="relative flex w-full flex-auto flex-col place-content-inherit align-items-inherit h-auto break-words text-left overflow-y-auto subpixel-antialiased border-collapse rounded-2xl bg-transparent p-0">
            <div className="flex flex-col relative overflow-hidden h-auto text-foreground box-border outline-none data-[focus-visible=true]:z-10 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-focus data-[focus-visible=true]:outline-offset-2 shadow-medium transition-transform-background motion-reduce:transition-none rounded-2xl border border-default-100 bg-[#FFFFFF] shadow-transparent">
              <div className="p-3 z-10 w-full shrink-0 overflow-inherit color-inherit subpixel-antialiased rounded-t-large flex flex-wrap items-center justify-between gap-y-2 px-6 py-5">
                <h3 className="text-base font-semibold">Vehicle Mapping Details</h3>
                <div className="flex items-center gap-2">
                  <button ref={stopsButtonRef} onClick={() => { setDraftStops([...activeStops]); setStopsOpen(true) }} className="z-0 group relative inline-flex items-center justify-center box-border appearance-none select-none whitespace-nowrap subpixel-antialiased overflow-hidden tap-highlight-transparent data-[pressed=true]:scale-[0.97] outline-none data-[focus-visible=true]:z-10 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-focus data-[focus-visible=true]:outline-offset-2 min-w-16 gap-2 [&amp;&gt;svg]:max-w-[theme(spacing.8)] transition-transform-colors-opacity motion-reduce:transition-none data-[hover=true]:opacity-hover bg-neo-white h-8 rounded-lg border border-green-600 px-3 text-xs font-medium text-green-700 hover:bg-green-50" type="button">
                    Change Stops
                  </button>
                  <button ref={vehicleButtonRef} onClick={openVehicle} className="z-0 group relative inline-flex items-center justify-center box-border appearance-none select-none whitespace-nowrap subpixel-antialiased overflow-hidden tap-highlight-transparent data-[pressed=true]:scale-[0.97] outline-none data-[focus-visible=true]:z-10 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-focus data-[focus-visible=true]:outline-offset-2 min-w-16 gap-2 [&amp;&gt;svg]:max-w-[theme(spacing.8)] transition-transform-colors-opacity motion-reduce:transition-none data-[hover=true]:opacity-hover bg-neo-white h-8 rounded-lg border border-green-600 px-3 text-xs font-medium text-green-700 hover:bg-green-50" type="button" aria-label="Edit vehicle mapping details">
                    Change Vehicle
                  </button>
                </div>
              </div>
              <div className="relative flex w-full p-3 flex-auto flex-col place-content-inherit align-items-inherit h-auto break-words text-left overflow-y-auto subpixel-antialiased px-6 pb-6 pt-2">
                <div className="flex flex-col gap-6" aria-busy={vehiclesPending}>
                  {vehiclesPending ? (
                    // Same row geometry as a mapped vehicle, so nothing moves when
                    // the mapping arrives and the empty copy is never shown early.
                    <VehicleRow loading />
                  ) : vehiclesFailed ? (
                    /* A failed mapping request is not "no vehicle mapped". */
                    <div className="flex flex-col items-start gap-2">
                      <p role="alert" className="text-sm text-red-700">
                        The vehicle mapping request failed (GET /api/user/vehiclesWithBps), so this user&rsquo;s
                        vehicles are not shown. This is not an empty mapping.
                      </p>
                      <button
                        type="button"
                        onClick={retryUser}
                        disabled={retrying}
                        className="rounded-md border border-black px-3 py-1 text-xs font-medium transition-colors hover:bg-black hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {retrying ? 'Retrying…' : 'Retry'}
                      </button>
                    </div>
                  ) : effectiveRows.length === 0 ? (
                    <p className="text-sm text-gray-500">No vehicle mapped to this user.</p>
                  ) : (
                    effectiveRows.map((r, i) => (
                      <VehicleRow key={`${r.vehicle}-${i}`} vehicle={r.vehicle} tripType={r.tripType} />
                    ))
                  )}
                  {activeStops.length > 0 ? (
                    <p className="text-sm text-gray-600">
                      <span className="text-xs font-medium text-gray-600">Boarding Points: </span>
                      {activeStops.join(', ')}
                    </p>
                  ) : null}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {editOpen ? (
        <Modal title="Edit User Details" onClose={() => setEditOpen(false)} opener={editButtonRef.current}>
          <div className="grid grid-cols-2 gap-3">
            {PROFILE_FIELDS.map((field) => {
              const error = field.key === 'name' ? nameError : field.key === 'email' ? emailError : ''
              return (
                <label key={field.key} className="flex flex-col gap-1 text-xs text-gray-600">
                  {field.label}
                  <input
                    ref={field.key === 'name' ? nameInputRef : field.key === 'email' ? emailInputRef : undefined}
                    type={field.type ?? 'text'}
                    aria-label={field.label}
                    aria-invalid={error ? true : undefined}
                    aria-describedby={
                      error ? (field.key === 'name' ? NAME_ERROR_ID : EMAIL_ERROR_ID) : undefined
                    }
                    value={draft[field.key] ?? ''}
                    onChange={(event) => setDraft((prev) => ({ ...prev, [field.key]: event.target.value }))}
                    className="rounded border px-2 py-1 text-sm text-black"
                  />
                </label>
              )
            })}
            <label className="col-span-2 flex items-center gap-2 text-sm text-gray-700">
              <input
                type="checkbox"
                checked={draftTransport}
                onChange={(event) => setDraftTransport(event.target.checked)}
              />
              Transport user
            </label>
          </div>
          {nameError || emailError ? (
            <div role="alert" className="mt-3 flex flex-col gap-0.5 text-sm text-red-600">
              {nameError ? <p id={NAME_ERROR_ID}>{nameError}</p> : null}
              {emailError ? <p id={EMAIL_ERROR_ID}>{emailError}</p> : null}
            </div>
          ) : null}
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" onClick={() => setEditOpen(false)} className="rounded-md border px-3 py-1 text-sm transition-colors hover:bg-gray-50">
              Cancel
            </button>
            <button
              type="button"
              onClick={() => {
                const error = validateEdit()
                if (error) {
                  setEditError(error)
                  focusInvalidField(error)
                  return
                }
                setOverrides(draft)
                setTransportOverride(draftTransport)
                setEditOpen(false)
                setToast('User details updated for this visit — no write endpoint exists in this captured build, so nothing was saved')
              }}
              className="rounded-md bg-black px-3 py-1 text-sm text-white transition-opacity hover:opacity-80"
            >
              Save
            </button>
          </div>
        </Modal>
      ) : null}

      {vehicleOpen ? (
        <Modal title="Change Vehicle Mapping" onClose={() => setVehicleOpen(false)} opener={vehicleButtonRef.current}>
          <div className="flex flex-col gap-2">
            {vehiclesFailed ? (
              <p role="alert" className="text-sm text-red-700">
                The vehicle mapping request failed (GET /api/user/vehiclesWithBps), so there is no vehicle list to
                map from. This is not an empty vehicle list.
              </p>
            ) : vehicleOptions.length === 0 ? (
              <p className="text-sm text-gray-500">No vehicles were captured for this user, so a mapping cannot be added.</p>
            ) : null}
            {draftRows.map((row, index) => (
              <div key={index} className="flex items-end gap-2">
                <label className="flex flex-1 flex-col gap-1 text-xs text-gray-600">
                  Vehicle No
                  <select
                    aria-label={`Vehicle ${index + 1}`}
                    value={row.vehicle}
                    onChange={(event) =>
                      setDraftRows((prev) => prev.map((item, i) => (i === index ? { ...item, vehicle: event.target.value } : item)))
                    }
                    className="rounded border px-2 py-1 text-sm text-black"
                  >
                    {(vehicleOptions.includes(row.vehicle) ? vehicleOptions : [row.vehicle, ...vehicleOptions]).map((vehicle) => (
                      <option key={vehicle} value={vehicle}>
                        {vehicle}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-1 flex-col gap-1 text-xs text-gray-600">
                  Trip Type
                  <select
                    aria-label={`Trip type ${index + 1}`}
                    value={row.tripType}
                    onChange={(event) =>
                      setDraftRows((prev) => prev.map((item, i) => (i === index ? { ...item, tripType: event.target.value } : item)))
                    }
                    className="rounded border px-2 py-1 text-sm text-black"
                  >
                    <option value="Pickup">Pickup</option>
                    <option value="Drop">Drop</option>
                  </select>
                </label>
                <button
                  type="button"
                  aria-label={`Remove vehicle row ${index + 1}`}
                  onClick={() => setDraftRows((prev) => prev.filter((_, i) => i !== index))}
                  className="rounded-md border px-3 py-1 text-sm transition-colors hover:bg-gray-50"
                >
                  Remove
                </button>
              </div>
            ))}
            <button
              type="button"
              disabled={vehicleOptions.length === 0}
              onClick={() => setDraftRows((prev) => [...prev, { vehicle: vehicleOptions[0], tripType: 'Pickup' }])}
              className="self-start rounded-md border px-3 py-1 text-xs transition-colors hover:bg-gray-50 disabled:opacity-30"
            >
              + Add mapping
            </button>
          </div>
          <div className="mt-4 flex justify-end gap-2">
            <button type="button" onClick={() => setVehicleOpen(false)} className="rounded-md border px-3 py-1 text-sm transition-colors hover:bg-gray-50">
              Cancel
            </button>
            <button
              type="button"
              disabled={draftRows.length === 0}
              onClick={() => {
                setMappedRows(draftRows)
                setVehicleOpen(false)
                setToast('Vehicle mapping updated for this visit — no write endpoint exists in this captured build, so nothing was saved')
              }}
              className="rounded-md bg-black px-3 py-1 text-sm text-white transition-opacity hover:opacity-80 disabled:opacity-30"
            >
              Save
            </button>
          </div>
        </Modal>
      ) : null}

      {stopsOpen ? (
        <Modal title="Change Stops" onClose={() => setStopsOpen(false)} opener={stopsButtonRef.current}>
          {stopOptions.length === 0 ? (
            <p className="text-sm text-gray-500">
              No boarding points were captured for this user, so the stop catalog is unavailable.
            </p>
          ) : (
            <ul className="flex flex-col gap-1">
              {stopOptions.map((stop) => (
                <li key={stop}>
                  <label className="flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm transition-colors hover:bg-gray-50">
                    <input
                      type="checkbox"
                      checked={draftStops.includes(stop)}
                      onChange={(event) =>
                        setDraftStops((prev) => (event.target.checked ? [...prev, stop] : prev.filter((item) => item !== stop)))
                      }
                    />
                    {stop}
                  </label>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-3 flex items-center justify-between">
            <span className="text-xs text-gray-500">{draftStops.length} stop(s) selected</span>
            <div className="flex gap-2">
              <button type="button" onClick={() => setStopsOpen(false)} className="rounded-md border px-3 py-1 text-sm transition-colors hover:bg-gray-50">
                Cancel
              </button>
              <button
                type="button"
                disabled={draftStops.length === 0}
                onClick={() => {
                  setActiveStops(draftStops)
                  setStopsOpen(false)
                  setToast(`${draftStops.length} stop(s) updated for this visit — no write endpoint exists in this captured build, so nothing was saved`)
                }}
                className="rounded-md bg-black px-3 py-1 text-sm text-white transition-opacity hover:opacity-80 disabled:opacity-30"
              >
                Save
              </button>
            </div>
          </div>
        </Modal>
      ) : null}

      {toast ? (
        <div role="status" aria-live="polite" className="fixed z-50 max-w-sm rounded-lg bg-black px-4 py-2 text-sm text-white shadow-lg" style={{ right: 24, bottom: 24 }}>
          {toast}
        </div>
      ) : null}
    </div>
  )
}

function Modal({
  title,
  onClose,
  opener,
  children,
}: {
  title: string
  onClose: () => void
  opener?: HTMLElement | null
  children: ReactNode
}) {
  const surfaceRef = useDialogA11y<HTMLDivElement>(onClose, opener)

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(17, 24, 28, 0.45)' }}
      onClick={onClose}
      role="presentation"
    >
      <div
        ref={surfaceRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className="flex w-full flex-col rounded-lg border bg-white shadow-lg"
        style={{ maxWidth: 560, maxHeight: '85vh' }}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b px-4 py-3">
          <h3 className="text-base font-semibold">{title}</h3>
          <button type="button" aria-label="Close" onClick={onClose} className="rounded px-2 py-1 text-sm transition-opacity hover:opacity-80">
            ✕
          </button>
        </div>
        <div className="overflow-y-auto p-4 text-sm">{children}</div>
      </div>
    </div>
  )
}
