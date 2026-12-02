import { useMemo, useState } from 'react'
import { ListPage } from '@/components/ListPage'
import { NeoPageTitle } from '@/components/NeoPageTitle'
import { NeoSearchTools, useExportGuard } from '@/components/NeoSearch'
import { NeoTable, RowKebab, type NeoColumn } from '@/components/NeoTable'
import { useApiFailure } from '@/components/apiFailure'
import { useDrivers } from '@/api/data'
import { driverRows, type RawDriver } from './drivers/normalize'

interface DriverRow {
  id: string
  name: string
  image: string
  driverId: string
  phone: string
  operator: string
  assignedTracker: string
  rfidNo: string
  licenceNo: string
}

function text(value: unknown): string {
  if (value === null || value === undefined) return ''
  if (typeof value === 'object') return ''
  return String(value)
}

function pick(row: RawDriver, keys: string[]): string {
  for (const key of keys) {
    const value = text(row[key])
    if (value) return value
  }
  return ''
}

function toDriverRow(row: RawDriver, index: number): DriverRow {
  const driverId = pick(row, ['driverId', 'driverCode', 'driverID', 'userId', 'id'])
  return {
    id: driverId || pick(row, ['_id', 'name', 'fullName', 'driverName', 'userName']) || String(index),
    name: pick(row, ['name', 'driverName', 'fullName', 'staffName', 'userName']),
    image: pick(row, ['image', 'imageUrl', 'profileImage', 'photo']),
    driverId,
    phone: pick(row, ['phone', 'phoneNo', 'phoneNumber', 'userPhone', 'mobile', 'mobileNo']),
    operator: pick(row, ['operator', 'operatorName']),
    assignedTracker: pick(row, ['assignedTracker', 'trackerName', 'assignedVehicle', 'vehicleName']),
    rfidNo: pick(row, ['rfidNo', 'rfid', 'rfidNumber', 'uhfId']),
    licenceNo: pick(row, ['licenceNo', 'licenceNumber', 'licenseNo', 'licenseNumber', 'dlNo', 'dlNumber']),
  }
}

export default function DriversPage() {
  const [query, setQuery] = useState('')
  const { data, isLoading } = useDrivers()
  const drivers = useMemo(() => driverRows(data).map(toDriverRow), [data])
  // The capture for this endpoint is a request echo (502), so an empty grid can
  // mean "the load failed", not "there are no drivers". The shell banner says
  // so; the grid must not claim a valid empty collection on top of it.
  const { failing } = useApiFailure()
  const driversUnavailable = failing && drivers.length === 0
  /* The toolbar's download placeholder has no export to run, but it is disabled
     for the same two reasons the other list pages report; print that reason in
     body text too, and keep it out of the way while the grid is still loading. */
  const exportGuard = useExportGuard()
  /**
   * A failed load is not a count of zero: the fallback payload is empty, so
   * printing `0` would claim there are no drivers while the grid below says the
   * request failed. In flight it is still unknown, after a failure it stays
   * unknown, and only a settled success may print a number.
   */
  const driverCountLabel = isLoading
    ? 'Total Drivers : loading…'
    : driversUnavailable
      ? 'Total Drivers : —'
      : `Total Drivers : ${drivers.length}`

  const columns = useMemo<NeoColumn<DriverRow>[]>(
    () => [
      {
        id: 'name',
        header: 'Name',
        pinLeft: true,
        cell: (row) => row.name || '—',
        sortValue: (row) => row.name,
        filterText: (row) => row.name,
      },
      {
        id: 'image',
        header: 'Image',
        pinLeft: true,
        cell: (row) =>
          row.image ? (
            <img src={row.image} alt="" style={{ width: 24, height: 24, borderRadius: '50%', objectFit: 'cover' }} />
          ) : (
            '—'
          ),
        sortValue: (row) => row.image,
        filterText: (row) => row.image,
      },
      {
        id: 'driverId',
        header: 'Driver ID',
        cell: (row) => row.driverId || '—',
        sortValue: (row) => row.driverId,
        filterText: (row) => row.driverId,
      },
      {
        id: 'phone',
        header: 'Phone',
        cell: (row) => row.phone || '—',
        sortValue: (row) => row.phone,
        filterText: (row) => row.phone,
      },
      {
        id: 'operator',
        header: 'Operator',
        cell: (row) => row.operator || '—',
        sortValue: (row) => row.operator,
        filterText: (row) => row.operator,
      },
      {
        id: 'assignedTracker',
        header: 'Assigned vehicle',
        cell: (row) => row.assignedTracker || '—',
        sortValue: (row) => row.assignedTracker,
        filterText: (row) => row.assignedTracker,
      },
      {
        id: 'rfidNo',
        header: 'RFID No',
        cell: (row) => row.rfidNo || '—',
        sortValue: (row) => row.rfidNo,
        filterText: (row) => row.rfidNo,
      },
      {
        id: 'licenceNo',
        header: 'Licence No',
        cell: (row) => row.licenceNo || '—',
        sortValue: (row) => row.licenceNo,
        filterText: (row) => row.licenceNo,
      },
      {
        id: 'actions',
        header: 'Actions',
        width: 100,
        pinned: true,
        noFilter: true,
        cell: () => <RowKebab />,
      },
    ],
    [],
  )

  return (
    <ListPage>
      <NeoPageTitle
        title="Manage Drivers"
        subtitle={driverCountLabel}
        right={
          <NeoSearchTools
            value={query}
            onChange={setQuery}
            showAdd
            addTitle="Add driver is not available in this captured build"
          />
        }
      />
      {!isLoading && exportGuard.reason ? (
        <p role="status" className="w-full text-right text-small text-default-400">
          {exportGuard.reason}
        </p>
      ) : null}
      <NeoTable
        rows={drivers}
        columns={columns}
        rowKey={(row) => row.id}
        query={query}
        loading={isLoading}
        label="Drivers"
        empty={
          driversUnavailable
            ? 'Drivers are unavailable — the drivers request failed.'
            : query.trim()
              ? `No drivers match “${query.trim()}”`
              : 'No drivers found'
        }
      />
    </ListPage>
  )
}
