/**
 * Behaviour for the captured table markup inside the dashboard dialogs.
 *
 * The reference dialogs are real AG Grid instances. Our dialogs are a verbatim
 * DOM capture, so the grid's own search, sort and tab filtering are frozen:
 * every scroll/resize virtualisation pass that would normally re-render rows
 * never runs. This module re-attaches the three behaviours that the captured
 * DOM still has enough information for:
 *
 *  - quick-filter (the search field above the table),
 *  - tab filtering (the status tabs above the table),
 *  - column sorting (clicking a header cell),
 *
 * AG Grid splits each logical row into one `<div role="row">` per column pin
 * container, keyed by the same `row-index` attribute. Everything below works on
 * those keys so a row stays in sync across the pinned and scrolling containers.
 */

const ROW_HEIGHT = 42

interface Grid {
  root: HTMLElement
  containers: HTMLElement[]
  /** row-index -> every element carrying that index (one per pin container). */
  rows: Map<string, HTMLElement[]>
  /** row-index in the order the user currently sees them. */
  order: string[]
}

function rowContainers(root: HTMLElement): HTMLElement[] {
  return Array.from(
    root.querySelectorAll<HTMLElement>(
      '.ag-center-cols-container, .ag-pinned-left-cols-container, .ag-pinned-right-cols-container',
    ),
  )
}

function directRows(container: HTMLElement): HTMLElement[] {
  return Array.from(container.children).filter(
    (child): child is HTMLElement =>
      child instanceof HTMLElement && child.getAttribute('role') === 'row' && child.hasAttribute('row-index'),
  )
}

function readGrid(root: HTMLElement): Grid {
  const containers = rowContainers(root)
  const rows = new Map<string, HTMLElement[]>()
  for (const container of containers) {
    for (const row of directRows(container)) {
      const index = row.getAttribute('row-index')
      if (!index) continue
      const list = rows.get(index)
      if (list) list.push(row)
      else rows.set(index, [row])
    }
  }
  const stored = root.dataset.order
  const fromDom = Array.from(rows.keys())
  const order = stored ? stored.split(',').filter((index) => rows.has(index)) : fromDom
  for (const index of fromDom) if (!order.includes(index)) order.push(index)
  return { root, containers, rows, order }
}

function cellText(rows: HTMLElement[] | undefined, colId: string): string {
  if (!rows) return ''
  for (const row of rows) {
    const cell = row.querySelector(`[col-id="${colId}"]`)
    if (cell) return (cell.textContent ?? '').trim()
  }
  return ''
}

function rowText(rows: HTMLElement[] | undefined): string {
  if (!rows) return ''
  return rows.map((row) => row.textContent ?? '').join(' ').replace(/\s+/g, ' ').trim()
}

function statusColumn(root: HTMLElement): string | null {
  const header = root.querySelector('[role="columnheader"][col-id="status"]')
  if (header) return 'status'
  const anyHeader = Array.from(root.querySelectorAll<HTMLElement>('[role="columnheader"]')).find(
    (cell) => (cell.textContent ?? '').trim().toLowerCase() === 'status',
  )
  return anyHeader?.getAttribute('col-id') ?? null
}

function emptyNote(root: HTMLElement): HTMLElement {
  const existing = root.querySelector<HTMLElement>('[data-dialog-empty]')
  if (existing) return existing
  const note = document.createElement('div')
  note.setAttribute('data-dialog-empty', '')
  note.setAttribute('role', 'status')
  note.style.cssText =
    'position:absolute;left:0;right:0;top:56px;padding:24px 16px;text-align:center;font-size:13px;color:#667085;pointer-events:none'
  root.appendChild(note)
  return note
}

/** Re-applies the stored query / tab / order to the captured rows. */
export function applyGrid(root: HTMLElement): void {
  const grid = readGrid(root)
  const query = (root.dataset.query ?? '').trim().toLowerCase()
  const tab = (root.dataset.tab ?? '').trim().toLowerCase()
  const column = statusColumn(root)

  const visible = grid.order.filter((index) => {
    const rows = grid.rows.get(index)
    if (query && !rowText(rows).toLowerCase().includes(query)) return false
    if (tab && column) {
      const status = cellText(rows, column).toLowerCase()
      // The tab labels are longer than the cell values ("Active Policies" vs
      // "Active"), so a row matches when either side is a prefix of the other.
      if (!status) return false
      if (status !== tab && !tab.startsWith(status) && !status.startsWith(tab)) return false
    }
    return true
  })

  for (const container of grid.containers) {
    let position = 0
    for (const row of directRows(container)) {
      const index = row.getAttribute('row-index') ?? ''
      const at = visible.indexOf(index)
      if (at < 0) {
        row.style.display = 'none'
        continue
      }
      row.style.display = ''
      row.style.transform = `translateY(${at * ROW_HEIGHT}px)`
      row.setAttribute('aria-rowindex', String(at + 2))
      row.setAttribute('tabindex', '-1')
      position += 1
    }
    container.style.height = `${position * ROW_HEIGHT}px`
  }

  const first = root.querySelector<HTMLElement>('[data-ref="lbFirstRowOnPage"]')
  const last = root.querySelector<HTMLElement>('[data-ref="lbLastRowOnPage"]')
  const total = root.querySelector<HTMLElement>('[data-ref="lbTotal"]')
  if (first) first.textContent = visible.length ? '1' : '0'
  if (last) last.textContent = String(visible.length)
  if (total) total.textContent = String(visible.length)

  const note = emptyNote(root)
  note.style.display = visible.length ? 'none' : 'block'
  const tabLabel = (root.dataset.tab ?? '').trim()
  note.textContent = query
    ? `No rows match “${root.dataset.query ?? ''}”.`
    : tabLabel
      ? `No rows in “${tabLabel}”.`
      : 'No rows to show.'
}

/** Filters the table by the quick-filter text field. */
export function searchGrid(root: HTMLElement, value: string): void {
  root.dataset.query = value
  applyGrid(root)
}

/** Filters the table by a status tab. `''` / `All` clears the filter. */
export function filterGridByTab(root: HTMLElement, label: string): void {
  root.dataset.tab = label === 'All' ? '' : label
  applyGrid(root)
}

/** Sorts the table by a header cell, toggling ascending / descending. */
export function sortGrid(root: HTMLElement, header: Element): void {
  const colId = header.getAttribute('col-id')
  if (!colId) return
  const grid = readGrid(root)
  const next = header.getAttribute('aria-sort') === 'ascending' ? 'descending' : 'ascending'
  for (const cell of Array.from(root.querySelectorAll('[role="columnheader"]'))) {
    cell.setAttribute('aria-sort', 'none')
  }
  header.setAttribute('aria-sort', next)

  const collator = new Intl.Collator(undefined, { numeric: true, sensitivity: 'base' })
  const sorted = [...grid.order].sort((a, b) => {
    const left = cellText(grid.rows.get(a), colId)
    const right = cellText(grid.rows.get(b), colId)
    return collator.compare(left, right)
  })
  if (next === 'descending') sorted.reverse()
  root.dataset.order = sorted.join(',')

  for (const container of grid.containers) {
    const rows = directRows(container)
    const byIndex = new Map<string, HTMLElement>()
    for (const row of rows) {
      const index = row.getAttribute('row-index')
      if (index) byIndex.set(index, row)
    }
    for (const index of sorted) {
      const row = byIndex.get(index)
      if (row) container.appendChild(row)
    }
  }
  applyGrid(root)
}
