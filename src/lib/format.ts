/** Formatting helpers — no external date library needed. */

const numberFmt = new Intl.NumberFormat('en-IN')

/** Cached per-fraction-digit formatters; building one per table cell is slow. */
const formatters = new Map<number, Intl.NumberFormat>()

function formatterFor(digits: number): Intl.NumberFormat {
  const safe = Math.min(20, Math.max(0, Math.trunc(digits)))
  let formatter = formatters.get(safe)
  if (!formatter) {
    formatter = new Intl.NumberFormat('en-IN', {
      minimumFractionDigits: safe,
      maximumFractionDigits: safe,
    })
    formatters.set(safe, formatter)
  }
  return formatter
}

export function formatNumber(value: number, digits = 0): string {
  if (!Number.isFinite(value)) return '—'
  return formatterFor(digits).format(value)
}

/** Metres → "48.9 km" */
export function formatKm(metres: number, digits = 1): string {
  if (!Number.isFinite(metres)) return '—'
  return `${formatNumber(metres / 1000, digits)} km`
}

/** ms epoch → "3h 55m ago" */
export function timeAgo(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '—'
  const diff = Date.now() - ms
  if (diff < 0) return 'just now'
  const mins = Math.floor(diff / 60_000)
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins}m ago`
  const hours = Math.floor(mins / 60)
  if (hours < 24) return `${hours}h ${mins % 60}m ago`
  const days = Math.floor(hours / 24)
  return `${days}d ${hours % 24}h ago`
}

/** ms epoch → "12 Nov, 15:40" */
export function formatDateTime(ms: number): string {
  if (!Number.isFinite(ms) || ms <= 0) return '—'
  return new Date(ms).toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  })
}

export function titleCase(value: string): string {
  return value.replace(/\b\w/g, (c) => c.toUpperCase())
}

export { numberFmt }