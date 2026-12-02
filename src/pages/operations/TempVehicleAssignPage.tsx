import { useMemo, useRef, useState } from 'react'
import { useRoutes, useUsers, useVehicles } from '../../api/data'
import type { VehicleRow } from '../../api/data'
import { isDegradedApiPayload } from '../../api/fallbacks'
import {
  Breadcrumb,
  DateRangeField,
  EmptyState,
  RequestFailure,
  SearchField,
  SmallButton,
  WizardSteps,
  composeIsoDate,
  dateParts,
  logActivity,
} from './operations-ui'
import type { DateParts } from './operations-ui'

const STEPS = ['Select Vehicle', 'Select Users', 'Select Temporary Vehicle', 'Duration & Submit']

/* The duration defaults to today through the next week. Both the first render
   and "Start another assignment" read them from here, so a reset cannot leave
   dates from an earlier assignment behind. */
const defaultStart = (): DateParts => dateParts(new Date())
const defaultEnd = (): DateParts => {
  const date = new Date()
  date.setDate(date.getDate() + 6)
  return dateParts(date)
}

const STEP_COPY = [
  {
    title: 'Step 1: Select Vehicle',
    subtitle: 'Select the vehicle that is out of service to assign its users to another vehicle temporarily.',
  },
  {
    title: 'Step 2: Select Users',
    subtitle: 'Select the users that should be temporarily moved to another vehicle.',
  },
  {
    title: 'Step 3: Select Temporary Vehicle',
    subtitle: 'Select the vehicle that will serve the users of the vehicle that is out of service.',
  },
  {
    title: 'Step 4: Duration & Submit',
    subtitle: 'Set the duration of the temporary assignment and submit the request.',
  },
]

function VehicleCard({
  vehicle,
  selected,
  onSelect,
}: {
  vehicle: VehicleRow
  selected: boolean
  onSelect: () => void
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`flex w-full items-center justify-between rounded-lg border-2 px-4 py-3 text-left transition-colors ${
        selected ? 'border-yellow-400 bg-yellow-50' : 'border-gray-200 bg-white hover:bg-gray-50'
      }`}
    >
      <div className="flex flex-col">
        <span className="text-sm font-semibold text-black">{vehicle.vehicleName}</span>
        <span className="text-xs text-gray-500">
          {vehicle.model ?? vehicle.category ?? 'Vehicle'}
          {typeof vehicle.mappedUserCount === 'number' ? ` · ${vehicle.mappedUserCount} users` : ''}
        </span>
      </div>
      <span
        className={`flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-full border-2 ${
          selected ? 'border-yellow-400 bg-yellow-400' : 'border-gray-300 bg-white'
        }`}
      >
        {selected ? <span className="h-1.5 w-1.5 rounded-full bg-white" /> : null}
      </span>
    </button>
  )
}

function UserCard({ name, selected, onSelect }: { name: string; selected: boolean; onSelect: () => void }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      className={`flex w-full items-center justify-between rounded-lg border-2 px-4 py-3 text-left transition-colors ${
        selected ? 'border-yellow-400 bg-yellow-50' : 'border-gray-200 bg-white hover:bg-gray-50'
      }`}
    >
      <span className="text-sm font-semibold text-black">{name}</span>
      <span
        className={`flex h-5 w-5 flex-shrink-0 items-center justify-center rounded-sm border-2 ${
          selected ? 'border-yellow-400 bg-yellow-400 text-white' : 'border-gray-300 bg-white'
        }`}
      >
        {selected ? (
          <svg aria-hidden="true" viewBox="0 0 17 18" className="h-3 w-4">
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
    </button>
  )
}

export default function TempVehicleAssignPage() {
  const { data: vehiclesData, refetch: refetchVehicles } = useVehicles()
  const { data: usersData } = useUsers()
  const { data: routesData } = useRoutes()
  /* A failed `/api/vehicles/list` resolves an empty, tagged payload. Rendering
     only the empty state below told the user to "clear filters or refresh" when
     the request had failed and no filter was involved. */
  const vehiclesFailed = isDegradedApiPayload(vehiclesData)

  const [step, setStep] = useState(0)
  const [search, setSearch] = useState('')
  const [vehicleId, setVehicleId] = useState('')
  const [userIds, setUserIds] = useState<string[]>([])
  const [tempVehicleId, setTempVehicleId] = useState('')
  const [start, setStart] = useState<DateParts>(defaultStart)
  const [end, setEnd] = useState<DateParts>(defaultEnd)
  const [submitted, setSubmitted] = useState(false)
  const submittedRef = useRef(false)

  const vehicles = vehiclesData?.vehicles ?? []
  const routes = routesData?.reportData ?? []
  const users = usersData?.users ?? []

  const query = search.trim().toLowerCase()
  const visibleVehicles = useMemo(() => {
    // An empty query means "no filter applied" — show every vehicle. Filtering
    // to nothing until the user types hid the whole fleet behind an empty state.
    if (!query) return vehicles
    return vehicles.filter((vehicle) =>
      `${vehicle.vehicleName} ${vehicle.model ?? ''} ${vehicle.registrationNumber ?? ''}`.toLowerCase().includes(query),
    )
  }, [vehicles, query])

  const selectedVehicle = vehicles.find((vehicle) => vehicle.vehicleId === vehicleId)
  const availableTempVehicles = vehicles.filter((vehicle) => vehicle.vehicleId !== vehicleId)
  const selectedUserIds = userIds

  /* The step used to list `users.slice(0, 12)` — the first twelve names of the
     global directory, whatever vehicle was chosen. A user is mapped to a
     vehicle through the tracker id on their pickup or drop stop, so scope the
     list to the selected vehicle and show every match (the panel scrolls). */
  const mappedUsers = useMemo(() => {
    if (!vehicleId) return []
    const belongsToVehicle = (stops?: Array<{ trackerid?: string }>) =>
      Array.isArray(stops) && stops.some((stop) => stop.trackerid === vehicleId)
    return users.filter((user) => belongsToVehicle(user.pickup) || belongsToVehicle(user.drop))
  }, [users, vehicleId])

  /* The duration is free text in the reference's date segments, so a typed range
     can end before it starts. Block the submit instead of recording a backwards
     assignment in the activity log. */
  const toDayNumber = (parts: DateParts) =>
    Number(parts.year) * 10000 + Number(parts.month) * 100 + Number(parts.day)
  /* The segments clamp one part at a time, so `31/02` still holds digits; a
     composed day that is not a real calendar date must not be submitted. */
  const dateInvalid = composeIsoDate(start) === null || composeIsoDate(end) === null
  const dateRangeInvalid = toDayNumber(start) > toDayNumber(end)

  const canAdvance =
    step === 0 ? Boolean(vehicleId) : step === 1 ? selectedUserIds.length > 0 : step === 2 ? Boolean(tempVehicleId) : true
  const canSubmit = step !== 3 || (!submitted && !dateInvalid && !dateRangeInvalid)

  const resetFlow = () => {
    setStep(0)
    setSearch('')
    setVehicleId('')
    setUserIds([])
    setTempVehicleId('')
    /* A new assignment starts from the default week, not the previous range. */
    setStart(defaultStart())
    setEnd(defaultEnd())
    /* Re-arm the submit guard for the next assignment. */
    submittedRef.current = false
    setSubmitted(false)
  }

  return (
    <div className="flex min-h-[calc(100vh-63px)] w-full flex-col px-5 py-3">
      <Breadcrumb current="Temporary Vehicle Assignment" />

      <WizardSteps steps={STEPS} current={step} />

      <div className="flex items-center bg-white p-3">
        <div className="max-h-[400px] w-full overflow-y-auto">
          <div className="flex w-full flex-col gap-2">
            <div className="flex w-full flex-row items-center justify-between">
              <div className="flex flex-col">
                <h2 className="text-md font-bold ">{STEP_COPY[step].title}</h2>
                <p className="text-sm text-gray-500">{STEP_COPY[step].subtitle}</p>
              </div>
              {step === 0 ? (
                <div className="flex items-center justify-between">
                  <SearchField
                    value={search}
                    onChange={setSearch}
                    className="w-[100%] px-5"
                    placeholder="Search..."
                  />
                </div>
              ) : null}
            </div>

            {step === 0 ? (
              vehiclesFailed ? (
                <div className="pt-2">
                  <RequestFailure
                    message="The vehicles request failed, so the fleet cannot be listed."
                    onRetry={() => void refetchVehicles()}
                  />
                </div>
              ) : visibleVehicles.length > 0 ? (
                <div className="flex w-full flex-col gap-2 pt-2">
                  {visibleVehicles.map((vehicle) => (
                    <VehicleCard
                      key={vehicle.vehicleId}
                      vehicle={vehicle}
                      selected={vehicle.vehicleId === vehicleId}
                      onSelect={() => {
                        setVehicleId(vehicle.vehicleId)
                        setUserIds([])
                        setTempVehicleId('')
                      }}
                    />
                  ))}
                </div>
              ) : (
                <EmptyState
                  title="No Vehicles Found"
                  description="We couldn’t find any vehicles with the selected filters. Clear filters or refresh to try again."
                />
              )
            ) : null}

            {step === 1 ? (
              mappedUsers.length > 0 ? (
                <div className="flex w-full flex-col gap-2 pt-2">
                  <p className="text-sm text-gray-500">
                    {mappedUsers.length} user{mappedUsers.length === 1 ? '' : 's'} mapped to{' '}
                    {selectedVehicle?.vehicleName ?? 'this vehicle'}
                  </p>
                  {mappedUsers.map((user) => (
                    <UserCard
                      key={user.userId}
                      name={user.name ?? user.userName ?? user.userId}
                      selected={selectedUserIds.includes(user.userId)}
                      onSelect={() =>
                        setUserIds((current) =>
                          current.includes(user.userId)
                            ? current.filter((id) => id !== user.userId)
                            : [...current, user.userId],
                        )
                      }
                    />
                  ))}
                </div>
              ) : (
                <EmptyState title="No Users Found" description="This vehicle does not have any users mapped to it." />
              )
            ) : null}

            {step === 2 ? (
              availableTempVehicles.length > 0 ? (
                <div className="flex w-full flex-col gap-2 pt-2">
                  {availableTempVehicles.map((vehicle) => (
                    <VehicleCard
                      key={vehicle.vehicleId}
                      vehicle={vehicle}
                      selected={vehicle.vehicleId === tempVehicleId}
                      onSelect={() => setTempVehicleId(vehicle.vehicleId)}
                    />
                  ))}
                </div>
              ) : (
                <EmptyState title="No Vehicles Found" description="There are no other vehicles available for reassignment." />
              )
            ) : null}

            {step === 3 ? (
              <div className="flex w-full flex-col gap-3 pt-2">
                <div className="flex flex-col gap-1">
                  <h3 className="text-sm font-semibold text-black">Assignment Summary</h3>
                  <p className="text-sm text-gray-500">
                    {selectedVehicle?.vehicleName ?? 'Selected vehicle'} ·{' '}
                    {selectedUserIds.length > 0 ? `${selectedUserIds.length} users` : 'No users selected'} ·{' '}
                    {availableTempVehicles.find((vehicle) => vehicle.vehicleId === tempVehicleId)?.vehicleName ??
                      'No temporary vehicle'}
                  </p>
                  {routes.length > 0 ? (
                    <p className="text-xs text-gray-500">{routes.length} routes available to continue service.</p>
                  ) : null}
                </div>
                <div className="max-w-md">
                  <DateRangeField
                    start={start}
                    end={end}
                    onStart={setStart}
                    onEnd={setEnd}
                    label="Duration"
                    invalid={dateInvalid || dateRangeInvalid}
                    errorId={
                      dateInvalid
                        ? 'temp-assign-date-error'
                        : dateRangeInvalid
                          ? 'temp-assign-range-error'
                          : undefined
                    }
                  />
                </div>
                {dateInvalid ? (
                  <p id="temp-assign-date-error" role="alert" className="text-sm text-red-500">
                    Enter a valid date.
                  </p>
                ) : dateRangeInvalid ? (
                  <p id="temp-assign-range-error" role="alert" className="text-sm text-red-500">
                    End date must be on or after the start date.
                  </p>
                ) : null}
                {submitted ? (
                  <div role="status">
                    <p className="text-sm font-semibold text-green-600">
                      Assignment recorded in this browser's activity log only — it survives a reload but is not sent to a server.
                    </p>
                    <p className="mt-1 text-sm text-gray-500">
                      No write endpoint was captured for this action, so nothing was sent to a server; the assignment is recorded in this browser's activity log only.
                    </p>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>
      </div>

      <div className="flex justify-end">
        <SmallButton
          variant="outline"
          className="mt-2"
          disabled={step === 0}
          onClick={() => setStep((current) => Math.max(0, current - 1))}
        >
          Prev
        </SmallButton>
        <SmallButton
          className="mx-5 mt-2"
          disabled={!canAdvance || !canSubmit}
          onClick={() => {
            if (step === 3) {
              if (submitted || dateInvalid || dateRangeInvalid) return
              /* Two clicks (or two submit events) in one tick used to log the same
                 assignment twice, because both handlers ran before `submitted`
                 applied. The ref blocks the second one immediately. */
              if (submittedRef.current) return
              submittedRef.current = true
              const tempName =
                availableTempVehicles.find((vehicle) => vehicle.vehicleId === tempVehicleId)?.vehicleName ?? tempVehicleId
              logActivity(
                'Temporary Vehicle Assignment',
                `${selectedVehicle?.vehicleName ?? vehicleId} → ${tempName} for ${selectedUserIds.length} user(s), ${start.day}/${start.month}/${start.year} to ${end.day}/${end.month}/${end.year}`,
              )
              setSubmitted(true)
              return
            }
            setStep((current) => Math.min(STEPS.length - 1, current + 1))
          }}
        >
          {step === 3 ? 'Submit' : 'Next'}
        </SmallButton>
      </div>
      {step === 3 && submitted ? (
        <div className="flex justify-end">
          <button
            type="button"
            className="text-sm font-medium text-blue-600 hover:underline"
            onClick={resetFlow}
          >
            Start another assignment
          </button>
        </div>
      ) : null}
    </div>
  )
}
