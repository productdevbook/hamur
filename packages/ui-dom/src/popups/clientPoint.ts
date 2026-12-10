/**
 * The framework-agnostic part of `useClientPoint`: the virtual anchor that follows the cursor.
 */

export type ClientPointAxis = 'x' | 'y' | 'both'

export interface ClientPointData {
  axis: ClientPointAxis
  storeContext: { openEvent?: Event | undefined }
  pointerType: string | undefined
  x: number | null
  y: number | null
}

/**
 * A virtual element at the cursor. On an axis the cursor does not track, it uses the reference
 * element's coordinate (`axis: 'x'` keeps the reference's `y` and height).
 */
export function createVirtualElement(
  domElement: Element | null | undefined,
  data: ClientPointData,
) {
  let offsetX: number | null = null
  let offsetY: number | null = null
  let isAutoUpdateEvent = false

  return {
    contextElement: domElement || undefined,
    getBoundingClientRect() {
      const domRect = domElement?.getBoundingClientRect() || {
        width: 0,
        height: 0,
        x: 0,
        y: 0,
      }

      const isXAxis = data.axis === 'x' || data.axis === 'both'
      const isYAxis = data.axis === 'y' || data.axis === 'both'
      const canTrackCursorOnAutoUpdate =
        ['mouseenter', 'mousemove'].includes(data.storeContext.openEvent?.type || '') &&
        data.pointerType !== 'touch'

      const width = data.axis === 'y' ? domRect.width : 0
      const height = data.axis === 'x' ? domRect.height : 0
      let x = domRect.x
      let y = domRect.y

      if (offsetX == null && data.x && isXAxis) {
        offsetX = domRect.x - data.x
      }

      if (offsetY == null && data.y && isYAxis) {
        offsetY = domRect.y - data.y
      }

      x -= offsetX || 0
      y -= offsetY || 0

      if (!isAutoUpdateEvent || canTrackCursorOnAutoUpdate) {
        x = isXAxis && data.x != null ? data.x : x
        y = isYAxis && data.y != null ? data.y : y
      }

      isAutoUpdateEvent = true

      return {
        width,
        height,
        x,
        y,
        top: y,
        right: x + width,
        bottom: y + height,
        left: x,
      }
    },
  }
}

export function isMouseBasedEvent(event: Event | undefined): event is MouseEvent {
  return event != null && (event as MouseEvent).clientX != null
}
