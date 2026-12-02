/**
 * Row extraction for `POST /api/drivers/list`.
 *
 * The captured fixture in `public/mock-api/data/POST_api_drivers_list.json` is
 * the *request* body echoed back by the static capture, not a reply — it has
 * `pageNumber`/`filters`/`offset` and no rows. It must resolve to zero rows so
 * the page keeps rendering the same empty state as the reference.
 *
 * A real backend answers with one of several shapes (`reportData`, `users`, a
 * bare array, sometimes nested under `data`). All of them should render rather
 * than silently blanking the grid, which is what `data?.reportData ?? []` did.
 */

export type RawDriver = Record<string, unknown>

function isRecord(value: unknown): value is RawDriver {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function asRows(value: unknown): RawDriver[] {
  return Array.isArray(value) ? value.filter(isRecord) : []
}

/** Request echoes carry the paging/filter query instead of rows. */
export function isRequestEcho(payload: RawDriver): boolean {
  if (Array.isArray(payload.filterColumn) || Array.isArray(payload.filterValue)) return true
  return (
    'pageNumber' in payload &&
    'itemsPerPage' in payload &&
    'offset' in payload &&
    !('reportData' in payload) &&
    !('drivers' in payload) &&
    !('users' in payload) &&
    !('data' in payload)
  )
}

/** Normalise any `/api/drivers/list` payload shape into row objects. */
export function driverRows(payload: unknown): RawDriver[] {
  if (Array.isArray(payload)) return asRows(payload)
  if (!isRecord(payload)) return []
  if (isRequestEcho(payload)) return []

  const data = payload.data
  const nested = isRecord(data) ? data : undefined
  const candidates: unknown[] = [
    data,
    payload.reportData,
    payload.driverData,
    payload.drivers,
    payload.users,
    payload.staff,
    payload.rows,
    payload.records,
    payload.list,
    nested?.reportData,
    nested?.driverData,
    nested?.drivers,
    nested?.users,
    nested?.staff,
    nested?.rows,
    nested?.records,
    nested?.list,
  ]
  for (const candidate of candidates) {
    const rows = asRows(candidate)
    if (rows.length > 0) return rows
  }
  return []
}
