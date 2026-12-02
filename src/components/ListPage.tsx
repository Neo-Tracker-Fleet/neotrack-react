import type { ReactNode } from 'react'

/**
 * Outer wrapper used by the original list pages (vehicles/users/drivers/routes):
 * full-height column with px-5 py-5, then a padded content column.
 */
export function ListPage({ children }: { children: ReactNode }) {
  return (
    <div className="flex w-full flex-col overflow-hidden px-5 py-5" style={{ height: 'calc(100vh - 48px)' }}>
      <div className="flex min-h-0 min-w-0 flex-1 flex-row">
        <div className="flex min-h-0 min-w-0 flex-1 flex-col p-2">
          <div className="flex min-h-0 min-w-0 w-full flex-1 flex-col gap-2">{children}</div>
        </div>
      </div>
    </div>
  )
}