import { Link, useLocation } from 'react-router-dom'
import { Activity } from 'lucide-react'

const DEBUG_KEY = 'neo.debug.badge'

/**
 * Tiny floating entry point to /monitor. Appears when `?debug=1` is in the
 * URL, and stays for the rest of the tab session (sessionStorage) so the badge
 * survives client-side navigation — otherwise the query-cache tab would always
 * be empty by the time you can click it.
 *
 * Regular page rendering (and pixel diffs) is untouched: without ?debug=1 the
 * component renders null.
 */
export function DebugBadge() {
  const location = useLocation()
  const params = new URLSearchParams(location.search)

  if (params.get('debug') === '1') {
    try {
      window.sessionStorage.setItem(DEBUG_KEY, '1')
    } catch {
      // Private-mode / disabled storage: the badge still shows for this URL.
    }
  }

  // `?debug=0` is the documented opt-out: without it the badge (and the
  // sessionStorage flag that outlives the query string) could never be removed
  // for the rest of the tab session.
  if (params.get('debug') === '0') {
    try {
      window.sessionStorage.removeItem(DEBUG_KEY)
    } catch {
      // Private-mode / disabled storage: nothing to clear.
    }
  }

  let enabled = params.get('debug') === '1'
  if (!enabled) {
    try {
      enabled = window.sessionStorage.getItem(DEBUG_KEY) === '1'
    } catch {
      enabled = false
    }
  }

  if (!enabled) return null
  if (location.pathname === '/monitor') return null

  return (
    <Link
      to="/monitor"
      title="Open monitor"
      style={{
        position: 'fixed',
        right: 18,
        bottom: 18,
        zIndex: 9999,
        display: 'inline-flex',
        alignItems: 'center',
        gap: 8,
        padding: '8px 14px',
        borderRadius: 999,
        background: '#101828',
        color: '#fff',
        fontSize: 12,
        fontWeight: 600,
        textDecoration: 'none',
        boxShadow: '0 8px 24px rgba(0,0,0,.28)',
        border: '1px solid #FFC727',
      }}
    >
      <span
        style={{
          width: 8,
          height: 8,
          borderRadius: 999,
          background: '#FFC727',
          boxShadow: '0 0 0 3px rgba(255,199,39,.25)',
        }}
      />
      <Activity size={13} />
      Monitor
    </Link>
  )
}
