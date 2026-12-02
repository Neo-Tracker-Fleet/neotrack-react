import { isValidElement, type ReactNode } from 'react'

/**
 * The text a grid cell shows, flattened the way `textContent` does: strings and
 * numbers pass through, nested elements contribute their children, and control
 * glyphs (kebabs, icons, images) contribute nothing.
 */
export function nodeText(node: ReactNode): string {
  if (node === null || node === undefined || typeof node === 'boolean') return ''
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(nodeText).join('')
  if (isValidElement(node)) return nodeText((node.props as { children?: ReactNode }).children)
  return ''
}

export interface TableExport {
  /** Column headers, in grid order, without the action/control columns. */
  headers: string[]
  /** Cell text, in grid order, one array per row, in the order the grid shows them. */
  rows: string[][]
}

/**
 * `NeoTable` publishes the view it is actually rendering (post-search,
 * post-funnel, post-sort) so the toolbar's CSV button exports what the user
 * sees instead of the unfiltered rows the page handed to the grid.
 */
let published: { owner: object; view: TableExport } | null = null

/**
 * Toolbar controls render outside the grid, so they need to know when the
 * published view changed (rows appearing or the last row filtered away). The
 * version is a plain counter so `useSyncExternalStore` gets a stable primitive.
 */
let version = 0
const listeners = new Set<() => void>()

function notify(): void {
  version += 1
  for (const listener of listeners) {
    try {
      listener()
    } catch {
      // A broken subscriber must not stop the grid from publishing.
    }
  }
}

export function subscribeTableExport(listener: () => void): () => void {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function getTableExportVersion(): number {
  return version
}

export function publishTableExport(owner: object, view: TableExport | null): void {
  if (view) {
    published = { owner, view }
    notify()
  }
  // A table only clears its own publication: a neighbour that already replaced
  // it must not be wiped out by this table's unmount.
  else if (published?.owner === owner) {
    published = null
    notify()
  }
}

export function currentTableExport(): TableExport | null {
  return published ? published.view : null
}

function csvCell(value: string): string {
  return /[",\r\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
}

/** Serialise a view and hand it to the browser as a download. */
export function downloadTableCsv(view: TableExport, filename: string): void {
  const lines = [view.headers, ...view.rows].map((row) => row.map(csvCell).join(','))
  const blob = new Blob([lines.join('\r\n')], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

/**
 * Every export carries `<group>-<report>-report.csv`, so a file in Downloads
 * says which screen and which view produced it. A report name that already ends
 * in "report" (`Distance Report`) is not doubled: the suffix is added once.
 */
export function reportFilename(group: string, report: string): string {
  const slug = (value: string) =>
    value
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .replace(/-report$/, '')
  const groupSlug = slug(group) || 'reports'
  const reportSlug = slug(report) || 'data'
  return `${groupSlug}-${reportSlug}-report.csv`
}

/** `Download vehicles as CSV` -> `vehicles.csv`, `Download CSV` -> `table.csv`. */
export function csvFilename(downloadLabel: string): string {
  const base = downloadLabel
    .replace(/^\s*download\s+/i, '')
    .replace(/\s+(as|to)\s+csv\s*$/i, '')
    .replace(/\s+csv\s*$/i, '')
    .trim()
    .toLowerCase()
    .replace(/[^\w.-]+/g, '-')
    .replace(/^-+|-+$/g, '')
  return base && base !== 'csv' ? `${base}.csv` : 'table.csv'
}
