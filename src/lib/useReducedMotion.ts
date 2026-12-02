import { useSyncExternalStore } from 'react'

const QUERY = '(prefers-reduced-motion: reduce)'

/**
 * ApexCharts animates through its own requestAnimationFrame ticker, so the CSS
 * `prefers-reduced-motion` block in `styles/chart-animations.css` cannot reach
 * it. The chart options read this hook and switch `animations.enabled` off when
 * the visitor asked for reduced motion.
 */
export function useReducedMotion(): boolean {
  return useSyncExternalStore(
    (onChange) => {
      const query = window.matchMedia(QUERY)
      query.addEventListener('change', onChange)
      return () => query.removeEventListener('change', onChange)
    },
    () => window.matchMedia(QUERY).matches,
    () => false,
  )
}
