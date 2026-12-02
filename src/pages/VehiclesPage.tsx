import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { useNavigate } from 'react-router-dom'
import { ListPage } from '@/components/ListPage'
import { NeoPageTitle } from '@/components/NeoPageTitle'
import { NeoSearchTools, useExportGuard } from '@/components/NeoSearch'
import { NeoTable, RowKebab, type NeoColumn } from '@/components/NeoTable'
import { currentTableExport, getTableExportVersion, reportFilename, subscribeTableExport } from '@/components/tableExport'
import { useApiFailure } from '@/components/apiFailure'
import { useVehicles, type VehicleRow } from '@/api/data'

const VEHICLES_CSV = reportFilename('Vehicles', 'List')

function csvCell(value: string | number | undefined | null): string {
  const text = value === undefined || value === null ? '' : String(value)
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

export default function VehiclesPage() {
  const navigate = useNavigate()
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState('')
  const { data, isLoading } = useVehicles()
  /* The identity of this array matters: `data?.vehicles ?? []` allocates a new
     `[]` on every render while the capture is missing, which churned the
     `visible` memo below, re-published an identical export, and looped through
     `useSyncExternalStore` until React threw "Maximum update depth exceeded"
     (the page froze instead of rendering its empty state). */
  const vehicles = useMemo(() => data?.vehicles ?? [], [data])
  /* A failed request resolves a tagged empty fallback with `status: 'success'`,
     so an empty list here can mean "the load failed". Never print a settled
     count or "no rows" for that case — the page says so instead. */
  const { failing } = useApiFailure()
  /* `data === null` is a resolved payload with no list at all (the capture
     answered `{"status":"success","data":null}`). That is not an empty fleet,
     so it gets the same "—" treatment as a failed request. */
  const payloadUnreadable = data === null
  const vehiclesUnavailable = (failing && vehicles.length === 0) || payloadUnreadable

  useEffect(() => {
    if (!status) return
    const timer = setTimeout(() => setStatus(''), 2400)
    return () => clearTimeout(timer)
  }, [status])

  // Keeps the export in step with what the grid is actually showing.
  const visible = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return vehicles
    return vehicles.filter((vehicle) =>
      [
        vehicle.vehicleName,
        vehicle.model,
        vehicle.category,
        vehicle.shortName,
        vehicle.fuelType,
        vehicle.seatingCapacity,
        vehicle.mappedUserCount,
        vehicle.registrationNumber,
      ].some((value) => String(value ?? '').toLowerCase().includes(needle)),
    )
  }, [vehicles, query])

  /**
   * The subtitle has to count the collection the grid is rendering, not the
   * captured source: `NeoTable` applies the search box and the per-column
   * funnels itself, so `vehicles.length` kept claiming `Total Vehicles : 5`
   * while the footer honestly read `1 to 1 of 1` after a search. The grid
   * publishes that collection (post-search, post-funnel, before the page
   * slice), which is the same number its `of N` total prints. `null` means no
   * grid has published yet, so fall back to the loaded capture.
   */
  const exportVersion = useSyncExternalStore(subscribeTableExport, getTableExportVersion, getTableExportVersion)
  const gridTotal = useMemo(() => currentTableExport()?.rows.length ?? null, [exportVersion])
  /* Same source of truth as the toolbar's disabled state: the view the grid
     published. A disabled button is not focusable and its `title` is
     hover-only, so the page prints the refusal in body text as well. */
  const exportGuard = useExportGuard(undefined, isLoading)

  const exportCsv = () => {
    // A header-only file is not an export: refuse instead of leaving an empty
    // CSV in Downloads while the status claims a successful export.
    if (visible.length === 0) {
      setStatus('No rows to export')
      return
    }
    const header = [
      'Vehicle Name',
      'Model',
      'Category',
      'Short Name',
      'Fuel Type',
      'Seating Capacity',
      'User count',
      'Registration Number',
    ]
    const lines = visible.map((vehicle) =>
      [
        vehicle.vehicleName,
        vehicle.model,
        vehicle.category,
        vehicle.shortName,
        vehicle.fuelType,
        vehicle.seatingCapacity,
        vehicle.mappedUserCount,
        vehicle.registrationNumber,
      ]
        .map(csvCell)
        .join(','),
    )
    const blob = new Blob([[header.join(','), ...lines].join('\r\n')], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = VEHICLES_CSV
    document.body.appendChild(link)
    link.click()
    document.body.removeChild(link)
    URL.revokeObjectURL(url)
    setStatus(`Exported ${visible.length} vehicles`)
  }

  const columns = useMemo<NeoColumn<VehicleRow>[]>(
    () => [
      {
        id: 'vehicleName',
        header: 'Vehicle Name',
        pinLeft: true,
        cell: (v) => v.vehicleName,
        sortValue: (v) => v.vehicleName,
      },
      {
        id: 'model',
        header: 'Model',
        cell: (v) => v.model || '—',
        sortValue: (v) => v.model ?? '',
        filterText: (v) => v.model ?? '',
      },
      {
        id: 'category',
        header: 'Category',
        cell: (v) => v.category || '—',
        sortValue: (v) => v.category ?? '',
        filterText: (v) => v.category ?? '',
      },
      {
        id: 'shortName',
        header: 'Short Name',
        cell: (v) => v.shortName || '—',
        sortValue: (v) => v.shortName ?? '',
        filterText: (v) => v.shortName ?? '',
      },
      {
        id: 'fuelType',
        header: 'Fuel Type',
        cell: (v) => v.fuelType || '—',
        sortValue: (v) => v.fuelType ?? '',
        filterText: (v) => v.fuelType ?? '',
      },
      {
        id: 'seats',
        header: 'Seating Capacity',
        cell: (v) => v.seatingCapacity || '—',
        // Numeric so 43 < 52 < 60 rather than the string order.
        sortValue: (v) => Number(v.seatingCapacity) || 0,
        filterText: (v) => v.seatingCapacity ?? '',
      },
      {
        id: 'users',
        header: 'User count',
        cell: (v) => v.mappedUserCount ?? '—',
        // Without an explicit filterText a numeric cell has no searchable text,
        // which used to hide rows from the grid while the CSV export still
        // matched them.
        sortValue: (v) => v.mappedUserCount ?? 0,
        filterText: (v) => String(v.mappedUserCount ?? ''),
      },
      {
        id: 'registration',
        header: 'Registration Number',
        cell: (v) => v.registrationNumber || '—',
        sortValue: (v) => v.registrationNumber ?? '',
        filterText: (v) => v.registrationNumber ?? '',
      },
      {
        id: 'actions',
        header: 'Actions',
        width: 100,
        pinned: true,
        noFilter: true,
        // The reference's kebab is a real, focusable action. It opens the
        // vehicle's detail view; making the whole row clickable as well keeps
        // the reference's pointer behaviour without hiding the keyboard path.
        cell: (v) => (
          <div style={{ display: 'flex', transform: 'translateX(-1px)' }}>
            <button
              type="button"
              aria-label={`User actions for ${v.vehicleName || 'this vehicle'}`}
              title="View vehicle details"
              onClick={(event) => {
                event.stopPropagation()
                navigate(`/vehicles/${v.vehicleId}/view/vehicle-details`)
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 32,
                height: 32,
                padding: 0,
                border: 'none',
                background: 'transparent',
                cursor: 'pointer',
              }}
            >
              <RowKebab />
            </button>
          </div>
        ),
      },
    ],
    [navigate],
  )

  return (
    <ListPage>
      <NeoPageTitle
        title="Vehicles"
        // Do not claim "0 vehicles" before the capture has loaded: a cold paint
        // used to read like an empty fleet for one frame.
        subtitle={
          isLoading
            ? 'Total Vehicles : loading…'
            : vehiclesUnavailable
              ? 'Total Vehicles : —'
              : `Total Vehicles : ${gridTotal ?? vehicles.length}`
        }
        right={
          <NeoSearchTools
            value={query}
            onChange={setQuery}
            onDownload={exportCsv}
            onExported={(count) => setStatus(count === 0 ? 'No rows to export' : `Exported ${count} vehicles`)}
            exportPending={isLoading}
            downloadLabel="Download vehicles as CSV"
            exportFilename={VEHICLES_CSV}
          />
        }
      />
      {exportGuard.reason ? (
        <p role="status" className="w-full text-right text-small text-default-400">
          {exportGuard.reason}
        </p>
      ) : null}
      {isLoading ? (
        <div className="p-10 text-center text-sm text-gray-500">Loading vehicles...</div>
      ) : (
        <NeoTable
          rows={vehicles}
          columns={columns}
          rowKey={(v) => v.vehicleId}
          query={query}
          label="Vehicles"
          empty={
            vehiclesUnavailable
              ? payloadUnreadable
                ? 'Vehicles are unavailable — the response carried no vehicle list.'
                : 'Vehicles are unavailable — the vehicles request failed.'
              : 'No vehicles match your search'
          }
          onRowClick={(v) => navigate(`/vehicles/${v.vehicleId}/view/vehicle-details`)}
        />
      )}
      {status ? (
        <div
          role="status"
          aria-live="polite"
          className="fixed z-50 rounded-lg bg-black px-4 py-2 text-sm text-white shadow-lg"
          style={{ right: 24, bottom: 24 }}
          onClick={() => setStatus('')}
        >
          {status}
        </div>
      ) : null}
    </ListPage>
  )
}