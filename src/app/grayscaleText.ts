import { createContext, useContext, useLayoutEffect } from 'react'

/**
 * The reference build rasterises the Track rail with grayscale antialiasing
 * (its rail + map share one composited layer) while the History screen keeps
 * the default subpixel (LCD) text. Screens opt in through this context, which
 * promotes the shared page wrapper into its own layer. `will-change` is a pure
 * rasterisation hint: nothing moves by a pixel. A layout effect is used so the
 * layer exists before Chromium paints the screen.
 */
const GrayscaleTextContext = createContext<(enabled: boolean) => void>(() => {})

export const GrayscaleTextProvider = GrayscaleTextContext.Provider

export function useGrayscaleText(enabled: boolean) {
  const setEnabled = useContext(GrayscaleTextContext)
  useLayoutEffect(() => {
    setEnabled(enabled)
    return () => setEnabled(true)
  }, [enabled, setEnabled])
}
