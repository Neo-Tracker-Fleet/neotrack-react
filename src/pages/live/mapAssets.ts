/**
 * Layout constants for the Live screen map.
 *
 * The map box used to be backed by 965×777 PNG captures (`clean-live.png` and
 * friends) plus hit boxes measured on those captures. `/live` now mounts the
 * real Google Maps SDK inside the same stage, so the captures and their baked
 * control rectangles are gone: the basemap pans and zooms itself, and every
 * control above it is real DOM wired to the map API.
 *
 * `state` still selects the camera style: `satellite` opens in Google's hybrid
 * (satellite + labels) mode, every other state opens on the road map.
 */

export type LiveMapState = 'live' | 'satellite' | 'trips' | 'history'

/** Chip geometry measured on the reference map (965×777). */
export const SHOW_ALL_WIDTH = 171.156
export const FLEET_OVERVIEW_WIDTH = 219.891
