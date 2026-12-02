import { useMemo, useSyncExternalStore, type CSSProperties } from 'react'
import {
  csvFilename,
  currentTableExport,
  downloadTableCsv,
  getTableExportVersion,
  subscribeTableExport,
} from './tableExport'
import { useGridPending } from './NeoTable'
import { useApiFailure } from './apiFailure'

export function SearchGlyph({ className = 'h-4 w-4', style }: { className?: string; style?: CSSProperties }) {
  return (
    <svg
      aria-hidden="true"
      fill="none"
      focusable="false"
      height="1em"
      role="presentation"
      viewBox="0 0 24 24"
      width="1em"
      className={className}
      style={style}
    >
      <path
        d="M11.5 21C16.7467 21 21 16.7467 21 11.5C21 6.25329 16.7467 2 11.5 2C6.25329 2 2 6.25329 2 11.5C2 16.7467 6.25329 21 11.5 21Z"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth="2"
      />
      <path d="M22 22L20 20" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" />
    </svg>
  )
}

function DownloadSolid() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" fill="currentColor" style={{ color: '#000' }}>
      <path d="M6.864 10.159a.651.651 0 0 1 .46-1.112H9.93v-5.21a.651.651 0 0 1 1.302 0v5.21h2.605a.65.65 0 0 1 .46 1.112l-3.255 3.255a.65.65 0 0 1-.922 0L6.864 10.16Zm10.879 2.144a.651.651 0 0 0-.651.65v4.559H4.068v-4.558a.651.651 0 1 0-1.302 0v4.558a1.302 1.302 0 0 0 1.302 1.302h13.024a1.302 1.302 0 0 0 1.302-1.302v-4.558a.651.651 0 0 0-.651-.651Z" />
    </svg>
  )
}

function GridSolid() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 15 14" fill="currentColor">
      <path
        fillRule="evenodd"
        clipRule="evenodd"
        d="M2.25 0C1.14543 0 0.25 0.89543 0.25 2V12C0.25 13.1046 1.14543 14 2.25 14H12.25C13.3546 14 14.25 13.1046 14.25 12V2C14.25 0.895431 13.3546 0 12.25 0H2.25ZM4.25 5.5V8.5H1.75V5.5H4.25ZM1.75 9.5V12C1.75 12.2761 1.97386 12.5 2.25 12.5H4.25V9.5H1.75ZM5.25 9.5V12.5H8.25V9.5H5.25ZM9.25 9.5V12.5H12.25C12.5261 12.5 12.75 12.2761 12.75 12V9.5H9.25ZM9.25 8.5V5.5H12.75V8.5H9.25ZM8.25 5.5H5.25V8.5H8.25V5.5ZM3.5 3.5C3.91421 3.5 4.25 3.16421 4.25 2.75C4.25 2.33579 3.91421 2 3.5 2H2.5C2.08579 2 1.75 2.33579 1.75 2.75C1.75 3.16421 2.08579 3.5 2.5 3.5H3.5ZM7.5 3.5C7.91421 3.5 8.25 3.16421 8.25 2.75C8.25 2.33579 7.91421 2 7.5 2H6C5.58579 2 5.25 2.33579 5.25 2.75C5.25 3.16421 5.58579 3.5 6 3.5H7.5ZM12.75 2.75C12.75 3.16421 12.4142 3.5 12 3.5H10C9.58579 3.5 9.25 3.16421 9.25 2.75C9.25 2.33579 9.58579 2 10 2H12C12.4142 2 12.75 2.33579 12.75 2.75Z"
        fill="#464F60"
      />
    </svg>
  )
}

export function DownloadGlyph({ className = 'h-[18px] w-[18px]' }: { className?: string }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
      <path d="M7 10l5 5 5-5" />
      <path d="M12 15V3" />
    </svg>
  )
}

export function GridGlyph({ className = 'h-[18px] w-[18px]' }: { className?: string }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
    >
      <rect x="3" y="3" width="18" height="18" rx="2" />
      <path d="M3 9h18M3 15h18M9 3v18M15 3v18" />
    </svg>
  )
}

export function AddGlyph() {
  return (
    <svg aria-hidden="true" fill="none" focusable="false" height="24" role="presentation" viewBox="0 0 24 24" width="24">
      <g fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="1.5">
        <path d="M6 12h12" />
        <path d="M12 18V6" />
      </g>
    </svg>
  )
}

/**
 * The reasons a grid-backed export refuses. The toolbar announces them via
 * `aria-describedby`, and pages repeat the same sentence in visible body text so
 * the reason does not live only in an `sr-only` node.
 */
export const EXPORT_FAILED_REASON = 'Export unavailable — the table has no data because its request failed.'
export const EXPORT_EMPTY_REASON = 'Nothing to export — this view has no rows.'
/**
 * In-flight is not empty. A grid whose request is still running publishes the
 * same zero-row view as one that settled on nothing, so without this the toolbar
 * told the user there was nothing to export before the answer existed.
 */
export const EXPORT_PENDING_REASON = 'Export unavailable — the table is still loading.'

/**
 * One definition of "the toolbar's download is blocked", shared by the toolbar
 * and by the page that renders the visible reason under it: both read the view
 * the grid actually published, so a column funnel that removes the last row
 * disables the control and shows the reason in the same render.
 */
export function useExportGuard(
  exportBlocked?: boolean,
  /**
   * Page-level "the list is still loading" signal, for pages that render a
   * placeholder instead of the grid until their request settles. No grid is
   * mounted then, so the shared pending channel is empty and the control would
   * look usable while it cannot produce a file.
   */
  exportPending?: boolean,
): {
  blocked: boolean
  pending: boolean
  zeroRows: boolean
  downloadDisabled: boolean
  reason: string
} {
  const exportVersion = useSyncExternalStore(
    subscribeTableExport,
    getTableExportVersion,
    getTableExportVersion,
  )
  const exportView = useMemo(() => currentTableExport(), [exportVersion])
  const gridPending = useGridPending()
  const { failing } = useApiFailure()
  const blocked = exportBlocked ?? (exportView !== null && exportView.rows.length === 0 && failing)
  /* A grid that is mounted and genuinely has zero rows (a search that matched
     nothing, an empty capture) leaves the control looking enabled and only
     refuses after the click. Say it up front instead. */
  const zeroRows = exportView !== null && exportView.rows.length === 0
  /* The zero above is provisional while the request that fills it is in flight:
     "no rows to export" claims the set is empty when it has not arrived yet. */
  const pending = exportPending === true || (zeroRows && gridPending)
  return {
    blocked,
    pending,
    zeroRows,
    downloadDisabled: blocked || zeroRows || pending,
    reason: blocked ? EXPORT_FAILED_REASON : pending ? EXPORT_PENDING_REASON : zeroRows ? EXPORT_EMPTY_REASON : '',
  }
}

/** Search input + add/download/grid toolbar matching the original list page header. */
export function NeoSearchTools({
  value,
  onChange,
  placeholder = 'Search...',
  showSearch = true,
  showAdd = false,
  addTitle = 'Add is not available in this captured build',
  onDownload,
  onExported,
  exportBlocked,
  exportPending,
  downloadLabel = 'Download CSV',
  exportFilename,
  onColumns,
}: {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  showSearch?: boolean
  showAdd?: boolean
  addTitle?: string
  onDownload?: () => void
  /**
   * Called with the number of rows the published grid view wrote, so the page
   * can report the export it owns the toast for. Zero is reported too: the
   * toolbar still writes the header-only file and the page decides the wording.
   */
  onExported?: (count: number) => void
  /**
   * Page-level override for the failed-load guard, for pages whose grid is
   * fed one list per tab: the shared heuristic fires on *any* failure on the
   * route, so once a single tab's request failed it would keep claiming
   * "data did not load" on a tab that answered with a genuinely empty list.
   * Such a page passes its current list's own failure state instead.
   */
  exportBlocked?: boolean
  /** Page-level "the list is still loading" signal; see `useExportGuard`. */
  exportPending?: boolean
  downloadLabel?: string
  /** Explicit `<group>-<report>-report.csv`; falls back to the label slug. */
  exportFilename?: string
  onColumns?: () => void
}) {
  // The reference field insets its text 6px from the input box (the icon sits
  // just outside it); matching that keeps the placeholder on the same pixel.
  // Two layouts exist in the reference: with the Add button the toolbar is
  // 413px (input wrapper 297px, no gaps); without it the toolbar is 373px,
  // so `justify-between` spreads 17.25px over the two gaps and the input
  // wrapper comes out at 279.75px. Both are reproduced literally.
  //
  // Those widths are the 1440 reference, not a floor: the column is only
  // 270px wide at a 390px viewport. The toolbar therefore caps its width at
  // its column and the search wrapper gives way (icon buttons stay 38x32),
  // while at 1440 the min/max values resolve to the same 373/279.75.
  // The grid publishes `null` until it mounts, and an empty view when its data
  // failed to load. `null` means "no grid on this page", so the page's own
  // export still runs; an empty view means "grid, zero rows". Whether that is
  // legitimate (a funnel that matches nothing, a report with no rows) or a
  // symptom of a dead backend decides if the download may run — exporting a
  // silent header-only file on a failed load looked like real data.
  const { blocked, pending, zeroRows, downloadDisabled } = useExportGuard(exportBlocked, exportPending)

  return (
    <div
      className="flex items-center justify-between"
      style={{ minWidth: showAdd ? undefined : 'min(373px, 100%)', maxWidth: '100%' }}
    >
      {showSearch ? (
        <div
          className="relative px-5"
          style={{ width: showAdd ? 297 : 279.75, maxWidth: '100%', minWidth: 0, flexShrink: 1 }}
        >
          <div className="flex h-8 min-h-8 w-full items-center rounded-large border-2 border-default-200 px-2 shadow-none" style={{ cursor: 'text' }}>
            {/* Icon width drives the input's x: with the Add button the
                reference keeps the input at 1043.859375 (icon 14.859375); in
                the narrower no-Add wrapper it lands on 1083.75, so the icon is
                0.109375 narrower there. That sub-pixel shift is what changes
                the placeholder's ClearType rasterisation. */}
            <SearchGlyph
              style={{ width: showAdd ? 14.859375 : 14.75, height: 16, flex: 'none', color: 'rgb(17, 24, 28)' }}
            />
            <input
              aria-label={placeholder}
              placeholder={placeholder}
              type="text"
              value={value}
              onChange={(event) => onChange(event.target.value)}
              style={{ paddingLeft: 6, minWidth: 0 }}
              className="w-full bg-transparent text-small text-black placeholder:text-foreground-500 outline-none"
            />
          </div>
        </div>
      ) : null}
      {showAdd ? (
        /* A real button, not a decorative `aria-hidden` div: the reference
           paints a disabled `+`, but an unreachable glyph gave keyboard and
           screen-reader users no way to learn why adding is unavailable. */
        <button
          type="button"
          aria-disabled="true"
          aria-label={addTitle}
          title={addTitle}
          className="flex items-center justify-center px-2"
          style={{ width: 40, height: 32, border: 0, background: 'transparent', cursor: 'default', flexShrink: 0 }}
        >
          <AddGlyph />
        </button>
      ) : null}
      {onDownload ? (
        <button
          type="button"
          aria-label={
            blocked
              ? `${downloadLabel} (data did not load)`
              : pending
                ? `${downloadLabel} — still loading`
                : zeroRows
                  ? `${downloadLabel} — no rows to export`
                  : downloadLabel
          }
          aria-describedby={blocked || pending || zeroRows ? 'neo-export-empty-notice' : undefined}
          disabled={downloadDisabled}
          title={
            blocked
              ? 'Export unavailable — the table’s data could not be loaded'
              : pending
                ? 'Export unavailable — the table is still loading'
                : zeroRows
                  ? 'Nothing to export — this view has no rows'
                  : 'Download'
          }
          className="flex items-center justify-center px-2"
          style={{
            width: 38,
            height: 32,
            padding: 0,
            border: 0,
            background: 'transparent',
            opacity: downloadDisabled ? 0.4 : 1,
            cursor: downloadDisabled ? 'not-allowed' : 'pointer',
            flexShrink: 0,
          }}
          onClick={() => {
            // A mounted `NeoTable` publishes what the grid is showing; export
            // that instead of the page's unfiltered/unsorted rows. Pages with no
            // grid keep their own export.
            const view = currentTableExport()
            if (view) {
              /* Zero rows must not write a header-only file: the page reports
                 "No rows to export", so producing a download at the same time
                 would contradict it (and leave an empty file in Downloads). */
              if (view.rows.length > 0)
                downloadTableCsv(view, exportFilename ?? csvFilename(downloadLabel))
              // The grid was the one that exported, so the page's own
              // `onDownload` (and the status it sets) never ran. Hand the page
              // the row count it needs to report the same outcome.
              onExported?.(view.rows.length)
            } else onDownload()
          }}
        >
          <DownloadSolid />
        </button>
      ) : (
        <button
          type="button"
          aria-disabled="true"
          aria-label={
            blocked
              ? 'Download is not available — the table’s data did not load'
              : 'Download is not available in this captured build'
          }
          aria-describedby={blocked ? 'neo-export-empty-notice' : undefined}
          title={
            blocked
              ? 'Export unavailable — the table’s data could not be loaded'
              : 'Download is not available in this captured build'
          }
          className="flex items-center justify-center px-2"
          style={{
            width: 38,
            height: 32,
            padding: 0,
            border: 0,
            background: 'transparent',
            // A dead control that still paints at full opacity invites a click;
            // dim it, as the `blocked` variant already does.
            opacity: 0.4,
            cursor: 'not-allowed',
            flexShrink: 0,
          }}
        >
          <DownloadSolid />
        </button>
      )}
      {blocked || pending || zeroRows ? (
        /* Out of flow (`sr-only` is absolute), so the toolbar spacing is
           unchanged; it gives the disabled button a spoken reason. Each page
           also prints the same sentence in visible body text — a disabled
           control is not focusable, and its `title` is hover-only. */
        <span id="neo-export-empty-notice" role="status" className="sr-only">
          {blocked ? EXPORT_FAILED_REASON : pending ? EXPORT_PENDING_REASON : EXPORT_EMPTY_REASON}
        </span>
      ) : null}
      {onColumns ? (
        <button
          type="button"
          aria-label="View Columns"
          title="View Columns"
          className="flex cursor-pointer items-center justify-center px-2"
          style={{ width: 38, height: 32, padding: 0, border: 0, background: 'transparent', flexShrink: 0 }}
          onClick={onColumns}
        >
          <GridSolid />
        </button>
      ) : (
        /* Same treatment as the add/download placeholders: a disabled control a
           keyboard user can reach and hear, not an `aria-hidden` glyph. */
        <button
          type="button"
          aria-disabled="true"
          aria-label="Column selection is not available in this captured build"
          title="Column selection is not available in this captured build"
          className="flex items-center justify-center px-2"
          style={{ width: 38, height: 32, padding: 0, border: 0, background: 'transparent', cursor: 'default', flexShrink: 0 }}
        >
          <GridSolid />
        </button>
      )}
    </div>
  )
}