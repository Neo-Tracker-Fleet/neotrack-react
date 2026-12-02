/**
 * Minimal ambient types for the Google Maps JavaScript API.
 *
 * `@types/google.maps` is deliberately not installed: this project may not add
 * npm dependencies for the captured rebuild. Only the surface actually used by
 * `src/pages/ViewMapPage.tsx` and `src/pages/live/LiveMap.tsx` is declared.
 *
 * Do not add a second `declare global` block for `google` anywhere else — this
 * file owns the namespace. Extend it here instead.
 */
export {}

declare global {
  namespace google.maps {
    type MapTypeIdValue = 'roadmap' | 'satellite' | 'hybrid' | 'terrain'

    interface LatLngLiteral {
      lat: number
      lng: number
    }

    class LatLng {
      constructor(lat: number, lng: number, noWrap?: boolean)
      lat(): number
      lng(): number
      toJSON(): LatLngLiteral
      equals(other: LatLng | LatLngLiteral): boolean
    }

    class LatLngBounds {
      constructor(sw?: LatLng | LatLngLiteral, ne?: LatLng | LatLngLiteral)
      extend(point: LatLng | LatLngLiteral): LatLngBounds
      union(other: LatLngBounds): LatLngBounds
      contains(point: LatLng | LatLngLiteral): boolean
      getCenter(): LatLng
      getNorthEast(): LatLng
      getSouthWest(): LatLng
      isEmpty(): boolean
      toJSON(): { east: number; north: number; south: number; west: number }
    }

    class Point {
      constructor(x: number, y: number)
      x: number
      y: number
    }

    class Size {
      constructor(width: number, height: number, widthUnit?: string, heightUnit?: string)
      width: number
      height: number
    }

    interface Icon {
      url: string
      scaledSize?: Size
      size?: Size
      anchor?: Point
      origin?: Point
      labelOrigin?: Point
    }

    interface MapEvent {
      latLng?: LatLng | null
      domEvent?: Event
      stop?(): void
    }

    interface MapsEventListener {
      remove(): void
    }

    interface MapOptions {
      center?: LatLng | LatLngLiteral
      zoom?: number
      mapTypeId?: MapTypeIdValue
      disableDefaultUI?: boolean
      mapTypeControl?: boolean
      zoomControl?: boolean
      fullscreenControl?: boolean
      streetViewControl?: boolean
      scaleControl?: boolean
      rotateControl?: boolean
      clickableIcons?: boolean
      keyboardShortcuts?: boolean
      gestureHandling?: 'cooperative' | 'greedy' | 'auto' | 'none'
      draggable?: boolean
      scrollwheel?: boolean
      disableDoubleClickZoom?: boolean
      backgroundColor?: string
      restriction?: { latLngBounds: LatLngBounds; strictBounds?: boolean }
      maxZoom?: number
      minZoom?: number
    }

    class Map {
      constructor(container: Element, options?: MapOptions)
      panTo(latLng: LatLng | LatLngLiteral): void
      panBy(x: number, y: number): void
      setCenter(latLng: LatLng | LatLngLiteral): void
      getCenter(): LatLng
      setZoom(zoom: number): void
      getZoom(): number
      setMapTypeId(mapTypeId: MapTypeIdValue): void
      getMapTypeId(): MapTypeIdValue
      fitBounds(bounds: LatLngBounds, padding?: number | { top?: number; right?: number; bottom?: number; left?: number }): void
      getBounds(): LatLngBounds | undefined
      getDiv(): Element
      setOptions(options: MapOptions): void
      addListener(eventName: string, handler: (event: MapEvent) => void): MapsEventListener
    }

    interface MarkerLabel {
      text: string
      color?: string
      fontSize?: string
      fontWeight?: string
      fontFamily?: string
    }

    interface MarkerOptions {
      position?: LatLng | LatLngLiteral
      map?: Map | null
      title?: string
      icon?: string | Icon
      label?: string | MarkerLabel
      zIndex?: number
      draggable?: boolean
      opacity?: number
      clickable?: boolean
      visible?: boolean
      optimized?: boolean
      anchorPoint?: Point
      cursor?: string
      crossOnDrag?: boolean
    }

    class Marker {
      constructor(options?: MarkerOptions)
      setMap(map: Map | null): void
      getMap(): Map | null
      setPosition(position: LatLng | LatLngLiteral): void
      getPosition(): LatLng | undefined
      setIcon(icon: string | Icon | null): void
      setTitle(title: string): void
      setZIndex(zIndex: number): void
      setVisible(visible: boolean): void
      addListener(eventName: string, handler: (event: MapEvent) => void): MapsEventListener
    }

    interface PolylineOptions {
      path?: Array<LatLng | LatLngLiteral>
      map?: Map | null
      strokeColor?: string
      strokeOpacity?: number
      strokeWeight?: number
      geodesic?: boolean
      clickable?: boolean
      zIndex?: number
      icons?: Array<{ icon: string | { path: string; scale?: number; strokeColor?: string }; offset?: string; repeat?: string }>
    }

    class Polyline {
      constructor(options?: PolylineOptions)
      setMap(map: Map | null): void
      setPath(path: Array<LatLng | LatLngLiteral>): void
      getPath(): Array<LatLng>
    }

    interface CircleOptions {
      center?: LatLng | LatLngLiteral
      radius?: number
      map?: Map | null
      strokeColor?: string
      strokeOpacity?: number
      strokeWeight?: number
      fillColor?: string
      fillOpacity?: number
      clickable?: boolean
      zIndex?: number
    }

    class Circle {
      constructor(options?: CircleOptions)
      setMap(map: Map | null): void
      setRadius(radius: number): void
      setCenter(center: LatLng | LatLngLiteral): void
    }

    interface OverlayProjection {
      fromLatLngToDivPixel(latLng: LatLng | LatLngLiteral): Point | null
      fromLatLngToContainerPixel(latLng: LatLng | LatLngLiteral): Point | null
      fromDivPixelToLatLng(pixel: Point): LatLng | null
    }

    interface MapPanes {
      floatPane: Element
      mapPane?: Element
      markerLayer?: Element
      overlayLayer: Element
      overlayMouseTarget: Element
      overlayShadow?: Element
    }

    class OverlayView {
      setMap(map: Map | null): void
      getPanes(): MapPanes | null
      getProjection(): OverlayProjection | null
      onAdd?(): void
      draw?(): void
      onRemove?(): void
    }

    interface InfoWindowOptions {
      content?: string | Node
      position?: LatLng | LatLngLiteral
      maxWidth?: number
      disableAutoPan?: boolean
      pixelOffset?: Size
    }

    class InfoWindow {
      constructor(options?: InfoWindowOptions)
      open(options: { map?: Map; anchor?: Marker }): void
      close(): void
      setContent(content: string | Node): void
      setPosition(position: LatLng | LatLngLiteral): void
    }

    const MapTypeId: {
      readonly ROADMAP: 'roadmap'
      readonly SATELLITE: 'satellite'
      readonly HYBRID: 'hybrid'
      readonly TERRAIN: 'terrain'
    }

    const event: {
      addListener(instance: object, eventName: string, handler: (event: MapEvent) => void): MapsEventListener
      addListenerOnce(instance: object, eventName: string, handler: (event: MapEvent) => void): MapsEventListener
      removeListener(listener: MapsEventListener): void
      clearInstanceListeners(instance: object): void
      trigger(instance: object, eventName: string, ...args: unknown[]): void
    }
  }

  interface Window {
    /** Present once `src/lib/googleMaps.ts` has finished loading the SDK. */
    google?: { maps: typeof google.maps }
    /** Callback name the loader hands to the SDK (`&callback=`). */
    __neoGoogleMapsReady?: () => void
    /** QA-only handle to the live map on `/routeplan/view-on-map`. */
    __neoMap?: google.maps.Map
  }
}
