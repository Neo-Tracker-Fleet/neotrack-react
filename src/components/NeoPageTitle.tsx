import type { ReactNode } from 'react'

/**
 * The list-page heading block used by the original Next.js pages:
 * a text-xl title on the left and a subtitle row with a right-aligned slot
 * (search + toolbar icons) underneath.
 */
export function NeoPageTitle({
  title,
  subtitle,
  leading,
  right,
  breadcrumb,
}: {
  title: ReactNode
  subtitle?: ReactNode
  leading?: ReactNode
  right?: ReactNode
  breadcrumb?: ReactNode
}) {
  return (
    <div className="flex w-full flex-col gap-2">
      {breadcrumb ? <div className="text-xs text-gray-500">{breadcrumb}</div> : null}
      <div className="flex items-center justify-between">
        <div className="flex gap-2">
          {leading}
          {/* The page title is an <h2>: the shell's sr-only <h1> is the app
              title. The Tailwind reset makes h2/h5 inherit identical type, so
              only the outline level changes — the painted result does not. */}
          <h2 className="text-xl">{title}</h2>
        </div>
        <div className="flex items-center justify-between" />
      </div>
      {/* The subtitle and the toolbar share one line while they fit (the
          reference 1440 layout), then wrap below ~420px where the toolbar is
          wider than the content column. `gap-2` sets the row gap the wrapped
          toolbar needs; at 1440 `justify-between` still pins both ends, so the
          painted positions do not move. */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-small text-default-400">{subtitle ?? ''}</span>
        {right}
      </div>
    </div>
  )
}