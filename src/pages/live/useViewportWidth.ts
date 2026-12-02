import { useEffect, useState } from 'react'

/**
 * Current viewport width in CSS pixels.
 *
 * This build's compiled Tailwind stylesheet only ships a subset of the utility
 * classes the captured markup uses. Measured against the running bundle:
 * `hidden`, `min-w-[360px]`, `object-contain` and `overflow-x-auto` exist, but
 * `md:flex`, `md:flex-1`, `md:block`, `md:inline-flex`, `md:min-w-[360px]` and
 * several `md:`/`lg:` widths never made it in. Responsive behaviour written
 * with those classes is therefore inert, which left the shell and the track
 * screens laid out for 1440px at every width.
 *
 * The shell and the `/live` screens read this value and apply their breakpoints
 * with inline styles instead, so the 1440px geometry is untouched.
 */
export function useViewportWidth(): number {
  const [width, setWidth] = useState(() => window.innerWidth)

  useEffect(() => {
    const onResize = () => setWidth(window.innerWidth)
    // Read once on mount too: the viewport can change between render and the
    // effect, and `resize` also covers rotation, OS zoom and window drags.
    onResize()
    window.addEventListener('resize', onResize)
    return () => window.removeEventListener('resize', onResize)
  }, [])

  return width
}
