import type { ReactNode } from 'react'

export function NeoCard({
  title,
  action,
  children,
  className = '',
  bodyClassName = 'p-3',
}: {
  title?: ReactNode
  action?: ReactNode
  children: ReactNode
  className?: string
  bodyClassName?: string
}) {
  return (
    <div className={`rounded-2xl border bg-neo-white ${className}`}>
      {title ? (
        <div className="flex items-center justify-between px-3 pt-3">
          <h3 className="text-lg font-semibold">{title}</h3>
          {action ?? <EyeIcon />}
        </div>
      ) : null}
      <div className={bodyClassName}>{children}</div>
    </div>
  )
}

export function EyeIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#9ca3af" strokeWidth="1.7">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}