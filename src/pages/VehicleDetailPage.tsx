import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import { Link, useParams } from 'react-router-dom'
import { isDegradedApiPayload } from '@/api/fallbacks'
import { useDrivers, useVehicleReadCopy, useVehicles } from '@/api/data'
import { useDialogA11y } from '@/pages/users/useDialogA11y'

const TABS = ['Vehicle Details', 'Compliance Details', 'Driver Details', 'User Details', 'Documents'] as const
type Tab = (typeof TABS)[number]

/**
 * Shape of `GET /api/vehicles/read/copy?trackerId=…` as captured for the five
 * fleet vehicles. Everything the detail tabs show is read from this record so
 * the page can never drift from the data the API actually returns.
 */
interface VehicleUserDetail {
  userid?: string
  name?: string
  userClass?: string
  section?: string
  parentName?: string
  phone?: string
  admissionNo?: string
}

interface VehicleRecord {
  name?: string
  shortName?: string
  regNo?: string
  model?: string
  vehicleColour?: string
  category?: string
  chassis?: string
  engine?: string
  owner?: string
  ownerCount?: string
  type?: string
  vehicleSeatCapacity?: string
  normsType?: string
  cubicCapacity?: string
  grossVehicleWeight?: string
  unladenWeight?: string
  cylindersCount?: string
  wheelBase?: string
  regAuthority?: string
  regDate?: number
  rcExpiryDate?: number
  vehicleManufacturingMonthYear?: string
  vehicleInsuranceCompanyName?: string
  vehicleInsuranceUpto?: number
  vehicleInsurancePolicyNumber?: string
  permitNumber?: string
  permitType?: string
  permitValidFrom?: number
  permitValidUpto?: number
  puccNumber?: string
  puccUpto?: number
  vehicleTaxUpto?: number
  driverName?: string
  driverUserId?: string
  userDetailsList?: VehicleUserDetail[]
  [key: string]: unknown
}

const EMPTY = '—'

function text(value: unknown): string {
  if (value === undefined || value === null) return EMPTY
  const raw = String(value).trim()
  return raw && raw.toUpperCase() !== 'NA' ? raw : EMPTY
}

/** Captured epochs are ms; the reference prints `Jun 24, 2016`. */
function formatDate(value: unknown): string {
  const stamp = typeof value === 'number' ? value : Number(value)
  if (!Number.isFinite(stamp) || stamp <= 0) return EMPTY
  const date = new Date(stamp)
  if (Number.isNaN(date.getTime())) return EMPTY
  return date.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })
}

/* Attachments are page-local previews, so the type check is on the file name.
   `accept` is only a picker hint: drag-and-drop and an "All files" choice can
   still hand the input anything, so every selection is re-checked here. */
const ALLOWED_UPLOAD_LABEL = 'Only PDF, JPG or PNG files can be attached.'
const ALLOWED_UPLOAD = /\.(pdf|jpe?g|png)$/i

function isAllowedUpload(name: string): boolean {
  return ALLOWED_UPLOAD.test(name)
}

/** The mock answers an unknown tracker with `{ status: "fail" }` and no record. */
function toRecord(payload: unknown): VehicleRecord | null {
  if (!payload || typeof payload !== 'object') return null
  const record = payload as VehicleRecord
  if (record.status === 'fail') return null
  if (typeof record.name !== 'string' && typeof record.regNo !== 'string') return null
  return record
}

function Breadcrumb({ name, current = 'Vehicle Details' }: { name: string; current?: string }) {
  return (
    <div className="mb-2 flex-row">
      <nav data-slot="base" aria-label="Breadcrumbs">
        <ol data-slot="list" className="flex flex-wrap list-none rounded-small">
          <li data-slot="base" className="flex items-center">
            <Link
              to="/vehicles"
              data-slot="item"
              className="flex gap-1 items-center cursor-pointer whitespace-nowrap line-clamp-1 tap-highlight-transparent outline-none data-[focus-visible=true]:z-10 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-focus data-[focus-visible=true]:outline-offset-2 text-foreground/50 text-small hover:opacity-80 active:opacity-disabled transition-opacity no-underline"
            >
              Vehicles
            </Link>
            <span data-slot="separator" aria-hidden="true" className="px-1 rtl:rotate-180 text-foreground/50">
              <svg aria-hidden="true" fill="none" focusable="false" height="1em" role="presentation" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" viewBox="0 0 24 24" width="1em">
                <path d="m9 18 6-6-6-6" />
              </svg>
            </span>
          </li>
          <li data-slot="base" className="flex items-center">
            {/* The vehicle name is the page's <h2> (the shell owns the
                document's sr-only <h1>). Only the tag changes. It is not a
                link — the crumb used to paint `cursor-pointer` with hover and
                active states that did nothing when clicked. */}
            <h2 data-slot="item" className="flex gap-1 items-center whitespace-nowrap line-clamp-1 text-foreground/50 text-small no-underline">
              {name}
            </h2>
            <span data-slot="separator" aria-hidden="true" className="px-1 rtl:rotate-180 text-foreground/50">
              <svg aria-hidden="true" fill="none" focusable="false" height="1em" role="presentation" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5" viewBox="0 0 24 24" width="1em">
                <path d="m9 18 6-6-6-6" />
              </svg>
            </span>
          </li>
          <li data-slot="base" className="flex items-center">
            <span data-slot="item" data-current="true" className="flex gap-1 items-center whitespace-nowrap line-clamp-1 tap-highlight-transparent outline-none data-[focus-visible=true]:z-10 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-focus data-[focus-visible=true]:outline-offset-2 text-small no-underline cursor-default transition-opacity text-foreground" aria-current="page">
              {current}
            </span>
          </li>
        </ol>
      </nav>
    </div>
  )
}

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="mb-5 w-1/2">
      <label className="text-sm font-medium dark:text-white mb-2 block text-gray-500" data-testid="flowbite-label">{label}</label>
      <label className="text-sm text-gray-900 dark:text-white mb-2 block font-semibold" data-testid="flowbite-label">{value}</label>
    </div>
  )
}

function Card({
  title,
  children,
}: {
  title: string
  children: ReactNode
}) {
  return (
    <div
      className="flex flex-col relative overflow-hidden h-auto text-foreground box-border bg-content1 outline-none data-[focus-visible=true]:z-10 data-[focus-visible=true]:outline-2 data-[focus-visible=true]:outline-focus data-[focus-visible=true]:outline-offset-2 shadow-medium rounded-large transition-transform-background motion-reduce:transition-none mb-2"
      style={{ transform: 'translateZ(0)' }}
      tabIndex={-1}
    >
      <div className="relative flex w-full p-3 flex-auto flex-col place-content-inherit align-items-inherit h-auto break-words text-left overflow-y-auto subpixel-antialiased">
        {/* Card title: a real section heading under the page's h2 (the vehicle
            name in the breadcrumb). Not a tab stop: the card has no action. */}
        <h3 className="text-gray-900 dark:text-white -mt-2 block p-2 text-xl font-bold" data-testid="flowbite-label">{title}</h3>
        <div className="flex-row px-3">
          <div className="flex flex-wrap">{children}</div>
        </div>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* PDF export                                                          */
/*                                                                     */
/* A tiny, dependency-free PDF writer: one A4 page, two core Helvetica */
/* fonts, absolute-positioned text lines. No pdf library is added.     */
/* ------------------------------------------------------------------ */

type PdfLine = { text: string; bold?: boolean; size?: number; gapBefore?: number }

/** Core PDF fonts are Latin-1; fold typographic characters to ASCII first. */
function pdfSafe(value: string): string {
  return value
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[^\x20-\x7E]/g, ' ')
}

function pdfString(value: string): string {
  return pdfSafe(value).replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)')
}

function buildPdf(lines: PdfLine[]): Blob {
  const pageHeight = 841.89
  const left = 56
  let cursor = pageHeight - 64
  const operations: string[] = []

  for (const line of lines) {
    if (line.gapBefore) cursor -= line.gapBefore
    const size = line.size ?? 10
    operations.push(
      `BT /${line.bold ? 'F1' : 'F2'} ${size} Tf ${left} ${cursor.toFixed(2)} Tm (${pdfString(line.text)}) Tj ET`,
    )
    cursor -= size + 5
  }

  const stream = operations.join('\n')
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595.28 841.89] /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> /Contents 4 0 R >>',
    `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`,
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>',
  ]

  let pdf = '%PDF-1.4\n'
  const offsets: number[] = []
  objects.forEach((body, index) => {
    offsets.push(pdf.length)
    pdf += `${index + 1} 0 obj\n${body}\nendobj\n`
  })
  const xrefOffset = pdf.length
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`
  for (const offset of offsets) pdf += `${String(offset).padStart(10, '0')} 00000 n \n`
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`

  return new Blob([pdf], { type: 'application/pdf' })
}

function buildVehiclePdf(record: VehicleRecord): Blob {
  const pairs: Array<[string, string]> = [
    ['Chassis Number', text(record.chassis)],
    ['Engine Number', text(record.engine)],
    ['Owner', text(record.owner)],
    ['Owner Count', text(record.ownerCount)],
    ['Short Name', text(record.shortName)],
    ['Model', text(record.model)],
    ['Color', text(record.vehicleColour)],
    ['Category', text(record.category)],
    ['Fuel Type', text(record.type)],
    ['Seating Capacity', text(record.vehicleSeatCapacity)],
    ['Norms Type', text(record.normsType)],
    ['Cubic Capacity', text(record.cubicCapacity)],
    ['Gross Vehicle Weight', text(record.grossVehicleWeight)],
    ['Unladen Weight', text(record.unladenWeight)],
    ['Cylinders Count', text(record.cylindersCount)],
    ['Wheel Base', text(record.wheelBase)],
    ['Manufacturing Month / Year', text(record.vehicleManufacturingMonthYear)],
  ]
  const compliance: Array<[string, string]> = [
    ['Registration Authority', text(record.regAuthority)],
    ['Registration Date', formatDate(record.regDate)],
    ['Registration Certificate Validity Date', formatDate(record.rcExpiryDate)],
    ['Vehicle Tax Upto', formatDate(record.vehicleTaxUpto)],
    ['Insurance Company Name', text(record.vehicleInsuranceCompanyName)],
    ['Insurance Validity Date', formatDate(record.vehicleInsuranceUpto)],
    ['Insurance Policy Number', text(record.vehicleInsurancePolicyNumber)],
    ['Permit Number', text(record.permitNumber)],
    ['Permit Type', text(record.permitType)],
    ['Permit Valid From', formatDate(record.permitValidFrom)],
    ['Permit Validity Date', formatDate(record.permitValidUpto)],
    ['Pollution Certificate Number', text(record.puccNumber)],
    ['Pollution Validity Date', formatDate(record.puccUpto)],
  ]

  /* A bare "-" reads like data. The core PDF fonts are Latin-1, so the screen's
     em dash cannot be reused; spell the gap out instead. */
  const forPdf = (value: string) => (value === EMPTY ? 'Not available' : value)
  const driverName = text(record.driverName)
  const driverUserId = text(record.driverUserId)

  const lines: PdfLine[] = [
    { text: text(record.name), bold: true, size: 18 },
    { text: `Registration Number: ${text(record.regNo)}`, size: 11 },
    { text: 'Vehicle Details', bold: true, size: 13, gapBefore: 14 },
    ...pairs.map(([label, value]) => ({ text: `${label}: ${forPdf(value)}` })),
    { text: 'Compliance Details', bold: true, size: 13, gapBefore: 10 },
    ...compliance.map(([label, value]) => ({ text: `${label}: ${forPdf(value)}` })),
    { text: 'Assignment', bold: true, size: 13, gapBefore: 10 },
    { text: `Driver: ${driverName === EMPTY ? 'Not assigned' : driverName}` },
    ...(driverUserId === EMPTY ? [] : [{ text: `Driver User Id: ${driverUserId}` }]),
    { text: `Users Mapped: ${record.userDetailsList?.length ?? 0}` },
  ]

  return buildPdf(lines)
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function VehicleDetailPage() {
  const params = useParams()
  const vehicleId = params.id ?? ''
  const { data, isLoading, refetch: refetchRead } = useVehicleReadCopy(vehicleId || null)
  const { data: listData, isLoading: isListLoading, refetch: refetchList } = useVehicles()
  const record = useMemo(() => toRecord(data), [data])
  const capturedIds = useMemo(() => {
    const rows = listData?.vehicles ?? []
    return new Set(rows.map((row) => String(row.vehicleId ?? '')).filter((id) => id !== ''))
  }, [listData])
  /* A read payload alone cannot prove the id is real: when the API answers a
     stale deep link with some other vehicle's record, the page would present a
     fabricated match. The captured fleet list is the source of truth for ids. */
  const fleetKnown = capturedIds.size > 0
  const unknownVehicleId = fleetKnown && !capturedIds.has(vehicleId)
  /* `apiDataSafe` resolves a failed request to a tagged empty payload, so `data`
     being present does not mean the capture answered. Without this split the
     page used to print "the captured API answered …" for a request that never
     answered at all, and a failed fleet list silently disabled the id check. */
  const readFailed = isDegradedApiPayload(data)
  const listFailed = isDegradedApiPayload(listData)
  const requestFailed = readFailed || listFailed
  const [retrying, setRetrying] = useState(false)
  const retry = () => {
    setRetrying(true)
    void Promise.allSettled([refetchRead(), refetchList()]).then(() => setRetrying(false))
  }
  const [active, setActive] = useState<Tab>('Vehicle Details')
  const [toast, setToast] = useState('')
  /* Attached documents live at page level: they used to sit inside the tab
     component, so switching tabs (which unmounts the panel) silently dropped
     every upload. There is no write endpoint, so the toast still says
     "for this session". */
  const [uploaded, setUploaded] = useState<Record<string, string>>({})
  /* Compliance attachments were per-card component state, so they vanished on
     every tab switch for the same reason the Documents tab did. */
  const [attachments, setAttachments] = useState<Record<string, string>>({})
  /* The driver assignment is page state too: it used to reset to the captured
     `driverName` whenever the panel unmounted, so an unassign looked reverted. */
  const capturedDriver = text(record?.driverName)
  const [driver, setDriver] = useState(capturedDriver === EMPTY ? '' : capturedDriver)
  /* The users tab has a pager and a search. Its panel unmounts on every tab
     switch, so both must live here or "11–20 of 47" snaps back to page 1. */
  const [userQuery, setUserQuery] = useState('')
  const [userPage, setUserPage] = useState(1)
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([])

  useEffect(() => {
    if (!toast) return
    const timer = setTimeout(() => setToast(''), 2600)
    return () => clearTimeout(timer)
  }, [toast])

  /* A different vehicle must not inherit the previous vehicle's attachments or
     driver edits. */
  useEffect(() => {
    setUploaded({})
    setAttachments({})
    setDriver(capturedDriver === EMPTY ? '' : capturedDriver)
    setUserQuery('')
    setUserPage(1)
  }, [vehicleId, capturedDriver])

  // The route drives the panel content, so a new vehicle must not inherit the
  // previous vehicle's tab-local state (an assigned driver, uploaded files, the
  // users pager). Remounting the panel per id is the cheapest correct reset.
  const panelKey = vehicleId || 'unknown'

  const download = () => {
    if (!record) {
      setToast('No vehicle data available to download')
      return
    }
    const blob = buildVehiclePdf(record)
    const url = URL.createObjectURL(blob)
    const base = (record.regNo || record.name || vehicleId).replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '')
    const a = document.createElement('a')
    a.href = url
    a.download = `${base || 'vehicle'}-vehicle-details.pdf`
    document.body.appendChild(a)
    a.click()
    a.remove()
    URL.revokeObjectURL(url)
    setToast(`Vehicle details downloaded as ${base || 'vehicle'}-vehicle-details.pdf`)
  }

  const onTabKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>, index: number) => {
    if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(event.key)) return
    event.preventDefault()
    const next =
      event.key === 'Home'
        ? 0
        : event.key === 'End'
          ? TABS.length - 1
          : (index + (event.key === 'ArrowRight' ? 1 : -1) + TABS.length) % TABS.length
    setActive(TABS[next])
    tabRefs.current[next]?.focus()
  }

  if (isLoading || isListLoading) {
    return (
      <div className="flex min-h-[calc(100vh-63px)] w-full flex-col p-5">
        <Breadcrumb name="Vehicle" />
        <div className="p-10 text-center text-sm text-gray-500">Loading vehicle details...</div>
      </div>
    )
  }

  if (unknownVehicleId) {
    return (
      <div className="flex min-h-[calc(100vh-63px)] w-full flex-col p-5">
        <Breadcrumb name="Unknown vehicle" current="Vehicle not found" />
        <Card title="No captured record for this vehicle id.">
          <p className="mb-1 w-full text-sm text-gray-600">
            <span className="font-mono">{vehicleId || '(none)'}</span> is not one of the vehicles in the captured
            fleet list, so there are no details to show.
          </p>
          <p className="mb-3 w-full text-xs text-gray-500">Nothing was loaded for this id; this is not an empty record.</p>
          <Link
            to="/vehicles"
            className="mb-3 rounded-full border border-black px-4 py-2 text-sm text-black transition-all duration-150 hover:bg-black hover:text-white"
          >
            Back to Vehicles
          </Link>
        </Card>
      </div>
    )
  }

  if (requestFailed) {
    /* A failed request is not "no data": the reason and a retry stay visible so
       the screen can never be mistaken for a settled empty vehicle. */
    const failed = [
      readFailed ? 'GET /api/vehicles/read/copy' : '',
      listFailed ? 'GET /api/vehicles/list' : '',
    ].filter(Boolean)
    return (
      <div className="flex min-h-[calc(100vh-63px)] w-full flex-col p-5">
        <Breadcrumb name="Vehicle" current="Not loaded" />
        <Card title="Vehicle details could not be loaded.">
          <p role="alert" className="mb-1 w-full text-sm text-red-700">
            The request for this vehicle failed ({failed.join(' and ')}), so its details are not shown here. This is
            not an empty vehicle record.
          </p>
          <p className="mb-3 w-full text-xs text-gray-500">Requested id: {vehicleId || '(none)'}</p>
          <div className="mb-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={retry}
              disabled={retrying}
              className="rounded-full border border-black px-4 py-2 text-sm text-black transition-all duration-150 hover:bg-black hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
            >
              {retrying ? 'Retrying…' : 'Retry'}
            </button>
            <Link
              to="/vehicles"
              className="rounded-full border border-black px-4 py-2 text-sm text-black transition-all duration-150 hover:bg-black hover:text-white"
            >
              Back to Vehicles
            </Link>
          </div>
        </Card>
      </div>
    )
  }

  if (!record) {
    return (
      <div className="flex min-h-[calc(100vh-63px)] w-full flex-col p-5">
        <Breadcrumb name="Unknown vehicle" current="Vehicle not found" />
        <Card title="No vehicle record was returned for this id.">
          <p className="mb-3 w-full text-sm text-gray-600">
            The request for <span className="font-mono">{vehicleId || '(none)'}</span> answered without a vehicle
            name or registration number, so there is nothing to show.
          </p>
          <Link
            to="/vehicles"
            className="mb-3 rounded-full border border-black px-4 py-2 text-sm text-black transition-all duration-150 hover:bg-black hover:text-white"
          >
            Back to Vehicles
          </Link>
        </Card>
      </div>
    )
  }

  return (
    <div className="flex min-h-[calc(100vh-63px)] w-full flex-col p-5">
      <Breadcrumb name={text(record.name)} />
      <div className="w-full flex-row">
        <div className="flex flex-wrap items-center justify-between gap-2 bg-transparent py-2">
          <div className="flex flex-wrap gap-2" role="tablist" aria-label="Vehicle detail sections">
            {TABS.map((t, index) => (
              <button
                key={t}
                id={`vehicle-tab-${index}`}
                ref={(element) => {
                  tabRefs.current[index] = element
                }}
                title={t}
                role="tab"
                type="button"
                aria-selected={active === t}
                aria-controls="vehicle-tabpanel"
                tabIndex={active === t ? 0 : -1}
                onKeyDown={(event) => onTabKeyDown(event, index)}
                onClick={() => setActive(t)}
                className={`rounded-full border px-4 py-2 text-sm transition-all duration-150 ${
                  active === t ? 'border-black bg-black text-white' : 'border-gray-400 bg-transparent text-gray-400 hover:text-black'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
          <button
            type="button"
            title="Download all vehicle details as PDF"
            onClick={download}
            className="flex items-center gap-2 rounded-full border border-black bg-white px-4 py-2 text-sm text-black transition-all duration-150 hover:bg-black hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
          >
            <svg aria-hidden="true" focusable="false" stroke="currentColor" fill="none" strokeWidth="2" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" className="h-4 w-4" height="1em" width="1em" xmlns="http://www.w3.org/2000/svg">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            Download PDF
          </button>
        </div>
      </div>
      <div className="mt-1">
        <div
          key={panelKey}
          id="vehicle-tabpanel"
          role="tabpanel"
          aria-labelledby={`vehicle-tab-${TABS.indexOf(active)}`}
          className="grid grid-cols-1 gap-2 md:grid-cols-2"
        >
          {active === 'Vehicle Details' && (
            <>
              <Card title="Basic Details">
                <Field label="Registration Number" value={text(record.regNo)} />
                <Field label="Chassis Number" value={text(record.chassis)} />
                <Field label="Engine Number" value={text(record.engine)} />
                <Field label="Owner" value={text(record.owner)} />
                <Field label="Owner Count" value={text(record.ownerCount)} />
                <Field label="Short Name" value={text(record.shortName)} />
                <Field label="Model" value={text(record.model)} />
                <Field label="Color" value={text(record.vehicleColour)} />
                <Field label="Category" value={text(record.category)} />
              </Card>
              <Card title="Specifications">
                <Field label="Fuel Type" value={text(record.type)} />
                <Field label="Seating Capacity" value={text(record.vehicleSeatCapacity)} />
                <Field label="Norms Type" value={text(record.normsType)} />
                <Field label="Cubic Capacity" value={text(record.cubicCapacity)} />
                <Field label="Gross Vehicle Weight" value={text(record.grossVehicleWeight)} />
                <Field label="Unladen Weight" value={text(record.unladenWeight)} />
                <Field label="Cylinders Count" value={text(record.cylindersCount)} />
                <Field label="Wheel Base" value={text(record.wheelBase)} />
              </Card>
              <Card title="Registration &amp; Tax">
                <Field label="Registration Authority" value={text(record.regAuthority)} />
                <Field label="Registration Date" value={formatDate(record.regDate)} />
                <Field label="RC Expiry Date" value={formatDate(record.rcExpiryDate)} />
                <Field label="Vehicle Tax Upto" value={formatDate(record.vehicleTaxUpto)} />
                <Field label="Manufacturing Month / Year" value={text(record.vehicleManufacturingMonthYear)} />
              </Card>
            </>
          )}
          {active === 'Compliance Details' && (
            <ComplianceTab
              record={record}
              attachments={attachments}
              setAttachment={(label, name) => setAttachments((prev) => ({ ...prev, [label]: name }))}
              clearAttachment={(label) =>
                setAttachments((prev) => {
                  const next = { ...prev }
                  delete next[label]
                  return next
                })
              }
              onToast={setToast}
            />
          )}
          {active === 'Driver Details' && (
            <DriverTab record={record} driver={driver} setDriver={setDriver} onToast={setToast} />
          )}
          {active === 'User Details' && (
            <VehicleUsersTab
              record={record}
              query={userQuery}
              onQuery={(next) => {
                setUserQuery(next)
                setUserPage(1)
              }}
              page={userPage}
              onPage={setUserPage}
            />
          )}
          {active === 'Documents' && (
            <DocumentsTab uploaded={uploaded} setUploaded={setUploaded} onToast={setToast} />
          )}
        </div>
      </div>
      {toast ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed z-50 rounded-lg bg-black px-4 py-2 text-sm text-white shadow-lg"
          style={{ right: 24, bottom: 24 }}
          onClick={() => setToast('')}
        >
          {toast}
        </div>
      ) : null}
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Tab panels                                                          */
/* ------------------------------------------------------------------ */

function Attachment({
  label,
  file,
  onPick,
  onClear,
  onToast,
}: {
  label: string
  file: string
  onPick: (name: string) => void
  onClear: () => void
  onToast: (msg: string) => void
}) {
  return (
    <div className="mb-5 w-full">
      <label className="text-sm font-medium dark:text-white mb-2 block text-gray-500">{label}</label>
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex cursor-pointer items-center gap-2 rounded-full border border-black px-3 py-1 text-xs font-medium transition-colors hover:opacity-80">
          <span>{file ? 'Replace Attachment' : 'Add Attachment'}</span>
          <input
            type="file"
            className="hidden"
            accept=".pdf,.jpg,.jpeg,.png"
            aria-label={`Upload ${label}`}
            onChange={(event) => {
              const input = event.currentTarget
              const name = input.files?.[0]?.name ?? ''
              /* A rejected pick must leave the current attachment untouched. */
              if (name && !isAllowedUpload(name)) {
                onToast(ALLOWED_UPLOAD_LABEL)
                input.value = ''
                return
              }
              onPick(name)
              if (name) onToast(`${label} attached for this visit — not uploaded, no write endpoint`)
            }}
          />
        </label>
        {file ? <span className="text-xs text-gray-600">{file}</span> : null}
        {file ? (
          <button
            type="button"
            aria-label={`Remove ${label}`}
            onClick={() => {
              onClear()
              onToast(`${label} attachment removed for this visit`)
            }}
            className="text-xs text-gray-500 transition-opacity hover:opacity-80"
          >
            Remove
          </button>
        ) : null}
      </div>
      <p className="mt-1 text-xs text-gray-500">One file per attachment — PDF, JPG or PNG.</p>
    </div>
  )
}

function ComplianceTab({
  record,
  attachments,
  setAttachment,
  clearAttachment,
  onToast,
}: {
  record: VehicleRecord
  attachments: Record<string, string>
  setAttachment: (label: string, name: string) => void
  clearAttachment: (label: string) => void
  onToast: (msg: string) => void
}) {
  return (
    <>
      <Card title="Registration Details">
        <Field label="Registration Authority" value={text(record.regAuthority)} />
        <Field label="Registration Date" value={formatDate(record.regDate)} />
        <Field label="Registration Certificate Validity Date" value={formatDate(record.rcExpiryDate)} />
        <Field label="Vehicle Tax Upto" value={formatDate(record.vehicleTaxUpto)} />
        <Attachment
          label="Registration Certificate"
          file={attachments['Registration Certificate'] ?? ''}
          onPick={(name) => setAttachment('Registration Certificate', name)}
          onClear={() => clearAttachment('Registration Certificate')}
          onToast={onToast}
        />
      </Card>
      <Card title="Insurance Details">
        <Field label="Insurance Company Name" value={text(record.vehicleInsuranceCompanyName)} />
        <Field label="Insurance Validity Date" value={formatDate(record.vehicleInsuranceUpto)} />
        <Field label="Insurance Policy Number" value={text(record.vehicleInsurancePolicyNumber)} />
        <Attachment
          label="Insurance Certificate"
          file={attachments['Insurance Certificate'] ?? ''}
          onPick={(name) => setAttachment('Insurance Certificate', name)}
          onClear={() => clearAttachment('Insurance Certificate')}
          onToast={onToast}
        />
      </Card>
      <Card title="Permit Details">
        <Field label="Permit Number" value={text(record.permitNumber)} />
        <Field label="Permit Type" value={text(record.permitType)} />
        {/* The PDF already exports this and it carries a real captured value;
            the tab used to hide it, so the two surfaces disagreed. */}
        <Field label="Permit Valid From" value={formatDate(record.permitValidFrom)} />
        <Field label="Permit Validity Date" value={formatDate(record.permitValidUpto)} />
        <button
          type="button"
          onClick={() =>
            onToast(
              `Permit renewal reminder noted for this visit — no reminder endpoint, so nothing was scheduled (permit valid to ${formatDate(record.permitValidUpto)})`,
            )
          }
          className="mb-5 rounded-full border border-black px-3 py-1 text-xs font-medium transition-colors hover:bg-black hover:text-white"
        >
          Set renewal reminder
        </button>
      </Card>
      <Card title="Pollution Details">
        <Field label="Pollution Certificate Number" value={text(record.puccNumber)} />
        <Field label="Pollution Validity Date" value={formatDate(record.puccUpto)} />
        <button
          type="button"
          onClick={() => onToast(`Pollution certificate ${text(record.puccNumber)} copied for this visit — nothing was shared`)}
          className="mb-5 rounded-full border border-black px-3 py-1 text-xs font-medium transition-colors hover:bg-black hover:text-white"
        >
          Share certificate
        </button>
      </Card>
    </>
  )
}

function DriverTab({
  record,
  driver,
  setDriver,
  onToast,
}: {
  record: VehicleRecord
  driver: string
  setDriver: (name: string) => void
  onToast: (msg: string) => void
}) {
  const [open, setOpen] = useState(false)
  const { data, isPending, refetch } = useDrivers()
  /* `/api/drivers/list` is captured only as its request echo, so the mock answers
     502 and `apiDataSafe` hands back an empty table. That is a failed request,
     not "this institute has no drivers" — the dialog must say which it is. */
  const directoryFailed = isDegradedApiPayload(data)
  const [retryingDirectory, setRetryingDirectory] = useState(false)
  const directory = useMemo(() => {
    const rows = Array.isArray(data?.reportData) ? data.reportData : []
    return rows
      .map((row) => {
        const item = row as Record<string, unknown>
        const label = item.name ?? item.driverName ?? item.userName
        return typeof label === 'string' && label.trim() ? label.trim() : ''
      })
      .filter(Boolean)
  }, [data])

  return (
    <>
      <Card title="Driver Assignment">
        {driver ? (
          <>
            <Field label="Driver Name" value={driver} />
            <Field label="Driver User Id" value={text(record.driverUserId)} />
            <button
              type="button"
              onClick={() => {
                setDriver('')
                onToast(`${driver} unassigned from ${text(record.name)} for this visit — no write endpoint, so it returns on reload`)
              }}
              className="mb-3 rounded-full border border-black px-3 py-1 text-xs font-medium transition-colors hover:bg-black hover:text-white"
            >
              Remove driver
            </button>
          </>
        ) : (
          <div className="flex w-full flex-col items-center justify-center gap-2 py-6">
            <p className="text-sm text-gray-500">No driver assigned</p>
            <button
              type="button"
              onClick={() => setOpen(true)}
              className="rounded-full border border-black px-4 py-2 text-sm transition-colors hover:bg-black hover:text-white"
            >
              Assign Driver
            </button>
          </div>
        )}
      </Card>
      {open ? (
        <Modal title="Assign Driver" onClose={() => setOpen(false)}>
          {directoryFailed ? (
            <div className="mb-3 flex flex-col items-start gap-2">
              <p role="alert" className="text-sm text-red-700">
                The driver directory request failed (GET /api/drivers/list), so there is no list to assign from.
                This is not an empty driver directory.
              </p>
              <button
                type="button"
                disabled={retryingDirectory}
                onClick={() => {
                  setRetryingDirectory(true)
                  void refetch().finally(() => setRetryingDirectory(false))
                }}
                className="rounded-full border border-black px-3 py-1 text-xs font-medium transition-colors hover:bg-black hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
              >
                {retryingDirectory ? 'Retrying…' : 'Retry'}
              </button>
            </div>
          ) : isPending ? (
            <p className="mb-3 text-sm text-gray-500">Loading the driver directory…</p>
          ) : directory.length === 0 ? (
            <p className="mb-3 text-sm text-gray-500">
              The captured driver directory answered successfully and lists no drivers, so there is nobody to
              assign.
            </p>
          ) : (
            <ul className="flex flex-col gap-1">
              {directory.map((name) => (
                <li key={name}>
                  <button
                    type="button"
                    onClick={() => {
                      setDriver(name)
                      setOpen(false)
                      onToast(`${name} assigned to ${text(record.name)} for this visit — no write endpoint, so it returns on reload`)
                    }}
                    className="flex w-full items-center justify-between rounded-md border px-3 py-2 text-sm transition-colors hover:bg-gray-50"
                  >
                    <span>{name}</span>
                    <span className="text-xs text-gray-500">Select</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="mt-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-md border px-3 py-1 text-sm transition-colors hover:bg-gray-50"
            >
              Close
            </button>
          </div>
        </Modal>
      ) : null}
    </>
  )
}

const USERS_PER_PAGE = 10

function VehicleUsersTab({
  record,
  query,
  onQuery,
  page,
  onPage,
}: {
  record: VehicleRecord
  query: string
  onQuery: (next: string) => void
  page: number
  onPage: (next: number) => void
}) {
  const users = useMemo(() => record.userDetailsList ?? [], [record])
  const filtered = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return users
    return users.filter((user) =>
      [user.name, user.admissionNo, user.userClass, user.section].some((value) =>
        String(value ?? '').toLowerCase().includes(needle),
      ),
    )
  }, [users, query])
  const pages = Math.max(1, Math.ceil(filtered.length / USERS_PER_PAGE))
  const current = Math.min(page, pages)
  const rows = filtered.slice((current - 1) * USERS_PER_PAGE, current * USERS_PER_PAGE)

  return (
    <div className="md:col-span-2">
      <Card title="User Details">
        <div className="mb-2 flex w-full flex-wrap items-center justify-between gap-2">
          <span className="text-sm text-gray-500">Total Data : {filtered.length}</span>
          <input
            aria-label="Search users"
            placeholder="Search..."
            value={query}
            onChange={(event) => {
              onQuery(event.target.value)
            }}
            className="rounded border px-2 py-1 text-sm"
          />
        </div>
        <table className="w-full table-fixed text-left text-sm">
          <thead>
            <tr className="border-b text-xs text-gray-500">
              <th className="w-[34%] py-1 pr-2 text-left">Name</th>
              <th className="w-[26%] py-1 pr-2 text-left">Admission No</th>
              <th className="w-[20%] py-1 pr-2 text-left">Class</th>
              <th className="w-[20%] py-1 text-left">Section</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((user, index) => (
              <tr key={user.userid ?? `${user.name}-${index}`} className="border-b last:border-b-0">
                <td className="break-words py-1 pr-2 align-top">{text(user.name)}</td>
                <td className="break-words py-1 pr-2 align-top">{text(user.admissionNo)}</td>
                <td className="break-words py-1 pr-2 align-top">{text(user.userClass)}</td>
                <td className="break-words py-1 align-top">{text(user.section)}</td>
              </tr>
            ))}
            {rows.length === 0 ? (
              <tr>
                <td className="py-3 text-gray-500" colSpan={4}>
                  {users.length === 0
                    ? 'No users are mapped to this vehicle.'
                    : `No users match "${query}".`}
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
        <div className="mt-2 flex items-center justify-between text-xs text-gray-500">
          {/* A zero-match search has no range to report and no page to be on. */}
          {rows.length === 0 ? (
            <span>No rows</span>
          ) : (
            <span>
              {(current - 1) * USERS_PER_PAGE + 1}–
              {(current - 1) * USERS_PER_PAGE + rows.length} of {filtered.length}
            </span>
          )}
          <div className="flex items-center gap-1">
            <button
              type="button"
              aria-label="Previous page"
              disabled={current <= 1}
              onClick={() => onPage(current - 1)}
              className="rounded px-2 py-1 transition-colors hover:opacity-80 disabled:opacity-30"
            >
              ‹
            </button>
            {rows.length === 0 ? (
              <span aria-hidden="true">—</span>
            ) : (
              <span>
                Page {current} of {pages}
              </span>
            )}
            <button
              type="button"
              aria-label="Next page"
              disabled={current >= pages}
              onClick={() => onPage(current + 1)}
              className="rounded px-2 py-1 transition-colors hover:opacity-80 disabled:opacity-30"
            >
              ›
            </button>
          </div>
        </div>
      </Card>
    </div>
  )
}

const DOC_TYPES = ['RC', 'FC', 'Permit', 'Insurance', 'Pollution', 'Road Tax', 'GreenTax']

function DocumentsTab({
  uploaded,
  setUploaded,
  onToast,
}: {
  uploaded: Record<string, string>
  setUploaded: (update: (prev: Record<string, string>) => Record<string, string>) => void
  onToast: (msg: string) => void
}) {
  const [openFor, setOpenFor] = useState('')
  const [file, setFile] = useState('')
  const [uploadError, setUploadError] = useState('')

  const acceptFile = (name: string) => {
    if (!name) {
      setFile('')
      setUploadError('')
      return
    }
    if (!isAllowedUpload(name)) {
      /* Keep the slot empty rather than attach something the copy says is allowed. */
      setFile('')
      setUploadError(ALLOWED_UPLOAD_LABEL)
      return
    }
    setFile(name)
    setUploadError('')
  }

  /* The dialog drops its draft on every close so a rejected pick cannot follow
     the operator into the next document type. */
  const closeDialog = () => {
    setFile('')
    setUploadError('')
    setOpenFor('')
  }

  return (
    <div className="md:col-span-2">
      <Card title="Upload Document">
        <div className="flex flex-wrap gap-2">
          {DOC_TYPES.map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => {
                setFile('')
                setUploadError('')
                setOpenFor(type)
              }}
              className="rounded-full border border-gray-400 px-3 py-1 text-xs transition-opacity hover:opacity-80"
            >
              {type}
            </button>
          ))}
        </div>
      </Card>
      <Card title="Uploaded Documents">
        <p className="mb-3 w-full text-xs text-gray-500">
          No document upload endpoint exists in this captured build. Files you add are listed here only
          until you leave this page; nothing is sent to a server.
        </p>
        {DOC_TYPES.filter((type) => uploaded[type]).length === 0 ? (
          <p className="mb-3 text-sm text-gray-500">No uploaded files</p>
        ) : (
          <ul className="mb-3 flex flex-col gap-1">
            {DOC_TYPES.filter((type) => uploaded[type]).map((type) => (
              <li key={type} className="flex items-center justify-between rounded-md border px-3 py-2 text-sm">
                <span>
                  {type} Document <span className="text-xs text-gray-500">— {uploaded[type]}</span>
                </span>
                <button
                  type="button"
                  aria-label={`Remove ${type} document`}
                  onClick={() => {
                    setUploaded((prev) => {
                      const next = { ...prev }
                      delete next[type]
                      return next
                    })
                    onToast(`${type} document removed for this visit — no write endpoint, so it returns on reload`)
                  }}
                  className="text-xs text-gray-500 transition-opacity hover:opacity-80"
                >
                  Remove
                </button>
              </li>
            ))}
          </ul>
        )}
      </Card>
      {openFor ? (
        <Modal title={`Upload ${openFor} Document`} onClose={closeDialog}>
          <label
            className="flex cursor-pointer flex-col items-center justify-center gap-1 rounded-lg border-2 border-dashed border-gray-300 p-6 text-center transition-colors hover:opacity-80"
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault()
              acceptFile(event.dataTransfer.files?.[0]?.name ?? '')
            }}
          >
            <span className="text-sm font-medium">{file || 'Click to Upload or drag and drop'}</span>
            <span className="text-xs text-gray-500">One file per attachment — PDF, JPG or PNG.</span>
            <input
              type="file"
              className="hidden"
              accept=".pdf,.jpg,.jpeg,.png"
              aria-label={`Select ${openFor} document`}
              onChange={(event) => {
                const input = event.currentTarget
                acceptFile(input.files?.[0]?.name ?? '')
                /* Lets the same rejected file be picked again and re-checked. */
                input.value = ''
              }}
            />
          </label>
          {uploadError ? (
            <p role="alert" className="mt-2 text-xs text-gray-500">
              {uploadError}
            </p>
          ) : null}
          <div className="mt-3 flex justify-end gap-2">
            <button
              type="button"
              onClick={closeDialog}
              className="rounded-md border px-3 py-1 text-sm transition-colors hover:bg-gray-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={!file}
              onClick={() => {
                setUploaded((prev) => ({ ...prev, [openFor]: file }))
                onToast(`${openFor} document attached for this visit — not uploaded, no write endpoint`)
                closeDialog()
              }}
              className="rounded-md bg-black px-3 py-1 text-sm text-white transition-opacity hover:opacity-80 disabled:opacity-30"
            >
              Upload
            </button>
          </div>
        </Modal>
      ) : null}
    </div>
  )
}

function Modal({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  /* The shared contract: focus the first control on mount, keep Tab and
     Shift+Tab inside the surface, close on Escape, and hand focus back to the
     control that opened the dialog (captured before the first focus move).
     Both dialogs on this page (upload document, assign driver) render through
     this component, so both get the same behaviour. */
  const dialogRef = useDialogA11y<HTMLDivElement>(onClose)

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      style={{ background: 'rgba(17, 24, 28, 0.45)' }}
      onClick={onClose}
      role="presentation"
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className="flex w-full flex-col rounded-lg border bg-white shadow-lg"
        style={{ maxWidth: 520, maxHeight: '85vh', outline: 'none' }}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b px-4 py-3">
          <h3 className="text-base font-semibold">{title}</h3>
          <button
            type="button"
            aria-label="Close"
            onClick={onClose}
            className="rounded px-2 py-1 text-sm transition-colors hover:opacity-80"
          >
            ✕
          </button>
        </div>
        <div className="overflow-y-auto p-4 text-sm">{children}</div>
      </div>
    </div>
  )
}
