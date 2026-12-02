/**
 * Single-entry-point loader for the Google Maps JavaScript API.
 *
 * Two pages (`/routeplan/view-on-map` and `/live`) render a real Google Map.
 * The SDK must only ever be injected once per document: a second `<script>`
 * raises "You have included the Google Maps JavaScript API multiple times".
 * A module-level promise therefore owns the injection, and every caller awaits
 * it. React StrictMode double-mounts in dev are harmless because the promise is
 * created once and reused.
 *
 * The key is supplied at build time through `VITE_GOOGLE_MAPS_API_KEY`; no key
 * is committed to this repository. Without one the loader rejects with a
 * readable reason and both map surfaces show it instead of a blank frame, so a
 * missing key is never mistaken for a map that simply failed to paint.
 */

const API_KEY = (import.meta.env.VITE_GOOGLE_MAPS_API_KEY ?? '').trim()
const SCRIPT_ID = 'neo-google-maps-sdk'
const CALLBACK_NAME = '__neoGoogleMapsReady'
const LOAD_TIMEOUT_MS = 20_000

let pending: Promise<void> | null = null

/** True once `google.maps` is usable. */
export function isGoogleMapsReady(): boolean {
  return typeof window !== 'undefined' && typeof window.google !== 'undefined' && !!window.google.maps
}

/**
 * Inject the SDK (once) and resolve when `google.maps` exists.
 *
 * `libraries` is honoured only on the first call — the SDK is a singleton and
 * later callers share whatever was requested first.
 */
export function loadGoogleMaps(options?: { libraries?: string[] }): Promise<void> {
  if (isGoogleMapsReady()) return Promise.resolve()
  if (pending) return pending
  if (!API_KEY) {
    return Promise.reject(
      new Error(
        'No Google Maps API key is configured for this build (VITE_GOOGLE_MAPS_API_KEY).',
      ),
    )
  }

  pending = new Promise<void>((resolve, reject) => {
    if (typeof document === 'undefined') {
      reject(new Error('Google Maps can only load in a browser'))
      return
    }

    const finish = (error?: Error) => {
      window.clearTimeout(timer)
      if (error) {
        // Let a later mount retry instead of caching the failure forever.
        pending = null
        reject(error)
        return
      }
      resolve()
    }

    const timer = window.setTimeout(
      () => finish(new Error('Google Maps did not finish loading within 20 seconds')),
      LOAD_TIMEOUT_MS,
    )

    window[CALLBACK_NAME] = () => {
      window[CALLBACK_NAME] = undefined
      if (isGoogleMapsReady()) finish()
      else finish(new Error('Google Maps loaded without a maps namespace'))
    }

    const params = new URLSearchParams({
      key: API_KEY,
      v: 'weekly',
      language: 'en',
      region: 'IN',
      loading: 'async',
      callback: CALLBACK_NAME,
    })
    if (options?.libraries?.length) params.set('libraries', options.libraries.join(','))

    const existing = document.getElementById(SCRIPT_ID)
    if (existing) {
      // A previous document (HMR full reload) can leave a dead tag behind.
      existing.remove()
    }

    const script = document.createElement('script')
    script.id = SCRIPT_ID
    script.src = `https://maps.googleapis.com/maps/api/js?${params.toString()}`
    script.async = true
    script.defer = true
    script.onerror = () => finish(new Error('The Google Maps script failed to load'))
    document.head.appendChild(script)
  })

  return pending
}

/** Load once with the libraries both map surfaces need, then resolve. */
export function ensureGoogleMaps(): Promise<void> {
  return loadGoogleMaps({ libraries: ['marker'] })
}
