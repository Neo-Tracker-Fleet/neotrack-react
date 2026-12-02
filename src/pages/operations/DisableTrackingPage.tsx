import { useRef, useState } from 'react'
import type { FormEvent } from 'react'
import { useVehicles } from '../../api/data'
import { isDegradedApiPayload } from '../../api/fallbacks'
import {
  ActivityHistory,
  Breadcrumb,
  CommentField,
  DateRangeField,
  MobilePreview,
  OperationHistoryModal,
  RequestFailure,
  Select,
  SmallButton,
  composeIsoDate,
  dateParts,
  logActivity,
  readActivityLog,
} from './operations-ui'
import type { ActivityEntry, DateParts } from './operations-ui'

export default function DisableTrackingPage() {
  const { data: vehiclesData, refetch: refetchVehicles } = useVehicles()
  const vehicles = vehiclesData?.vehicles ?? []
  /* A failed `/api/vehicles/list` resolves an empty, tagged payload, which left
     the select showing only its ordinary "Select Vehicle" placeholder — a
     failed load looked exactly like a form nobody had touched yet. */
  const vehiclesFailed = isDegradedApiPayload(vehiclesData)

  const [vehicleId, setVehicleId] = useState('')
  const [start, setStart] = useState<DateParts>(() => dateParts(new Date()))
  const [end, setEnd] = useState<DateParts>(() => {
    const date = new Date()
    date.setDate(date.getDate() + 6)
    return dateParts(date)
  })
  const [comment, setComment] = useState('')
  const [errors, setErrors] = useState<{ vehicle?: string; date?: string; range?: string; comment?: string }>({})
  const [historyOpen, setHistoryOpen] = useState(false)
  const [submitted, setSubmitted] = useState(false)
  const submittedRef = useRef(false)
  const formRef = useRef<HTMLFormElement>(null)
  const [activity, setActivity] = useState<ActivityEntry[]>(() => readActivityLog())

  /* Any edit makes the previous success message stale, and it also re-arms the
     submit guard so the next submission is not swallowed. */
  const resetSubmitted = () => {
    submittedRef.current = false
    setSubmitted(false)
  }

  const submit = (event: FormEvent) => {
    event.preventDefault()
    const nextErrors: { vehicle?: string; date?: string; range?: string; comment?: string } = {}
    if (!vehicleId) nextErrors.vehicle = 'Please select vehicle'
    /* The segments clamp one part at a time, so `02/31` still holds digits;
       the composed triple has to be a real calendar day before it is recorded. */
    const startIso = composeIsoDate(start)
    const endIso = composeIsoDate(end)
    if (!startIso || !endIso) {
      nextErrors.date = 'Enter a valid date.'
    } else if (Number(`${start.year}${start.month}${start.day}`) > Number(`${end.year}${end.month}${end.day}`)) {
      /* The date segments accept typed input, so the range can be entered backwards. */
      nextErrors.range = 'End date must be on or after the start date'
    }
    if (!comment.trim()) nextErrors.comment = 'Please enter a comment'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length > 0) {
      /* The form clears the comment on success, so the very next submit is
         normally invalid: a fresh validation error must not be shown next to
         the still-visible success message. */
      resetSubmitted()
      /* Failed submits used to leave focus on Submit. Hand it to the control
         the error belongs to so the message is not only visual. */
      const focus = (selector: string) => formRef.current?.querySelector<HTMLElement>(selector)?.focus()
      if (nextErrors.vehicle) {
        formRef.current
          ?.querySelector<HTMLInputElement>('input[name="vehicleId"]')
          ?.closest('.css-b62m3t-container')
          ?.querySelector<HTMLInputElement>('input[role="combobox"]')
          ?.focus()
      } else if (nextErrors.date) {
        const range = startIso ? 'end-input' : 'start-input'
        /* Focus the invalid field's group rather than a segment inside it: the
           group owns aria-describedby, so the reason is announced with focus. */
        focus(`[data-slot="${range}"]`)
      } else if (nextErrors.range) {
        focus('[data-slot="end-input"]')
      } else if (nextErrors.comment) {
        focus('#comment-field')
      }
      return
    }
    /* A double-click (or two submit events in one tick) used to log the same
       change twice, because both handlers ran before `submitted` applied. */
    if (submittedRef.current) return
    submittedRef.current = true
    const vehicleName = vehicles.find((vehicle) => vehicle.vehicleId === vehicleId)?.vehicleName ?? vehicleId
    logActivity(
      'Disable Vehicle Tracking',
      `${vehicleName} disabled from ${start.day}/${start.month}/${start.year} to ${end.day}/${end.month}/${end.year} — ${comment.trim()}`,
    )
    setComment('')
    setActivity(readActivityLog())
    setSubmitted(true)
  }

  return (
    <div className="flex min-h-[calc(100vh-63px)] w-full flex-col px-5 py-3">
      <Breadcrumb current="Disable Tracking" className="mb-2 flex-row px-3" />

      <div className="flex w-full gap-4 px-5 py-1" style={{ flexWrap: 'wrap' }}>
        <div
          className="w-1/2 rounded-lg bg-white shadow-md"
          style={{ flex: '1 1 320px', minWidth: 0 }}
        >
          <form ref={formRef} className="w-full space-y-3  px-5 py-3" onSubmit={submit} noValidate>
            <div className="">
              <div className="flex flex-col gap-1">
                <span>Vehicle</span>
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
                    setErrors((current) => ({ ...current, vehicle: undefined }))
                  }}
                  name="vehicleId"
                  ariaLabel="Vehicle"
                  invalid={Boolean(errors.vehicle)}
                  errorId={errors.vehicle ? 'disable-tracking-vehicle-error' : undefined}
                />
                {vehiclesFailed ? (
                  <RequestFailure
                    message="The vehicle list failed to load, so no vehicle can be selected."
                    onRetry={() => void refetchVehicles()}
                  />
                ) : null}
                {errors.vehicle ? (
                  <p id="disable-tracking-vehicle-error" role="alert" className="mt-1 text-sm text-red-500">
                    {errors.vehicle}
                  </p>
                ) : null}
              </div>
            </div>

            <div className="">
              <DateRangeField
                start={start}
                end={end}
                invalid={Boolean(errors.date || errors.range)}
                errorId={
                  errors.range
                    ? 'disable-tracking-range-error'
                    : errors.date
                      ? 'disable-tracking-date-error'
                      : undefined
                }
                onStart={(next) => {
                  setStart(next)
                  resetSubmitted()
                  setErrors((current) => ({ ...current, date: undefined, range: undefined }))
                }}
                onEnd={(next) => {
                  setEnd(next)
                  resetSubmitted()
                  setErrors((current) => ({ ...current, date: undefined, range: undefined }))
                }}
              />
              {errors.date ? (
                <p id="disable-tracking-date-error" role="alert" className="mt-1 text-sm text-red-500">
                  {errors.date}
                </p>
              ) : null}
              {errors.range ? (
                <p id="disable-tracking-range-error" role="alert" className="mt-1 text-sm text-red-500">
                  {errors.range}
                </p>
              ) : null}
            </div>

            <CommentField
              value={comment}
              maxLength={500}
              error={errors.comment}
              onChange={(next) => {
                setComment(next)
                resetSubmitted()
                if (next.trim()) setErrors((current) => ({ ...current, comment: undefined }))
              }}
            />

            {submitted ? (
              <div className="flex flex-col gap-2">
                <div role="status">
                  <p className="text-sm font-semibold text-green-600">Tracking change recorded in this browser's activity log.</p>
                  <p className="mt-1 text-sm text-gray-500">
                    No write endpoint was captured for this action, so nothing was sent to a server. The tracking change is kept in this browser's activity log, which survives a reload of this tab.
                  </p>
                </div>
                {/* Temp Vehicle Assignment offers the same affordance; without it
                    the only way out of a submitted form was Cancel. */}
                <SmallButton
                  variant="outline"
                  className="self-start"
                  onClick={() => {
                    setComment('')
                    setVehicleId('')
                    resetSubmitted()
                    setErrors({})
                    const today = new Date()
                    setStart(dateParts(today))
                    const nextWeek = new Date()
                    nextWeek.setDate(nextWeek.getDate() + 6)
                    setEnd(dateParts(nextWeek))
                  }}
                >
                  Start another change
                </SmallButton>
              </div>
            ) : null}

            {/* At 390 the two buttons do not fit on one line: the submit button
                shrank to 110px and clipped its own label. Wrapping keeps both
                labels whole; at desktop widths the row is unchanged. */}
            <div className="flex flex-wrap justify-end">
              <SmallButton
                variant="outline"
                className="mx-2 mt-2"
                onClick={() => {
                  setComment('')
                  setVehicleId('')
                  resetSubmitted()
                  setErrors({})
                  const today = new Date()
                  setStart(dateParts(today))
                  const nextWeek = new Date()
                  nextWeek.setDate(nextWeek.getDate() + 6)
                  setEnd(dateParts(nextWeek))
                }}
              >
                Cancel
              </SmallButton>
              <SmallButton type="submit" className="mx-2 mt-2">
                Disable Vehicle Tracking
              </SmallButton>
            </div>
          </form>
        </div>

        <div
          className="flex w-1/2 items-center justify-center rounded-lg bg-white shadow-md"
          style={{ flex: '1 1 320px', minWidth: 0 }}
        >
          <MobilePreview />
        </div>
      </div>

      <div className="flex w-full rounded-lg px-5">
        <div className="flex w-full flex-col gap-2">
          <ActivityHistory
            items={activity.slice(0, 3).map((entry) => ({
              id: entry.id,
              title: entry.operation,
              subtitle: entry.message,
            }))}
            onViewAll={() => setHistoryOpen(true)}
          />
        </div>
      </div>
      <OperationHistoryModal open={historyOpen} onClose={() => setHistoryOpen(false)} />
    </div>
  )
}
