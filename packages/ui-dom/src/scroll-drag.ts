import { getSwipeReleaseVelocity, recordDragSample } from '@hamur/ui-core'
import type { SwipeDragSample, SwipePoint } from '@hamur/ui-core'
import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { ownerWindow } from '@hamur/ui-utils/owner'

/** A mouse drag longer than this cancels the `click` that follows it. */
export const SCROLL_DRAG_CLICK_THRESHOLD_PX = 10

/** How far ahead a drag's release velocity is projected to pick the snap it settles on. */
export const SCROLL_DRAG_PROJECTION_MS = 150

/** Whether `prefers-reduced-motion: reduce` matches in the element's window. */
export function prefersReducedMotion(element: Element | null) {
  const win = element ? ownerWindow(element) : typeof window === 'undefined' ? null : window
  return (
    typeof win?.matchMedia === 'function' &&
    win.matchMedia('(prefers-reduced-motion: reduce)').matches
  )
}

export interface ScrollDragParams {
  enabled: boolean
  vertical: boolean
  /** The scroller's `scroll-snap-type`, off during the drag and written back at its end. */
  snapType: string
  /** The pointer moved: the drag starts. */
  onStart(event: PointerEvent): void
  /**
   * The drag ended, snapping is back. `velocity` is the pointer's on the axis at the release, in
   * px/ms, `0` for a cancelled one.
   */
  onEnd(event: PointerEvent, velocity: number): void
}

interface DragSession {
  pointerId: number
  /** The pointer position on the axis at the press. */
  start: number
  /** `scrollLeft` or `scrollTop` at the press. */
  startScroll: number
  /** Whether the pointer moved, which starts the drag. */
  dragging: boolean
  distance: number
  startTime: number | null
  lastSample: SwipeDragSample | null
  hasStationarySample: boolean
  velocity: SwipePoint
}

/** The presses a scroller took, so one around it leaves them. */
const taken = new WeakSet<Event>()

/** Scrolls a snapping scroller by dragging it with the mouse; touch keeps the native scroll. */
export class ScrollDrag {
  private element: HTMLElement | null = null
  private stops: (() => void)[] = []
  private session: DragSession | null = null
  /** The window the click after a drag is cancelled at, while armed. */
  private suppressClickWindow: Window | null = null

  constructor(private readonly getParams: () => ScrollDragParams) {}

  /** Whether a drag is in progress. */
  get active() {
    return this.session?.dragging ?? false
  }

  /** The scroller; `null` lets go of it. */
  observe(element: HTMLElement | null) {
    if (element === this.element) return
    for (const stop of this.stops.splice(0)) stop()
    this.stop()
    this.disarmClickSuppression()
    this.element = element
    if (!element) return
    this.stops.push(
      addEventListener(element, 'pointerdown', this.handlePointerDown),
      addEventListener(element, 'pointermove', this.handlePointerMove),
      addEventListener(element, 'pointerup', this.handlePointerUp),
      addEventListener(element, 'pointercancel', this.handlePointerCancel),
      addEventListener(element, 'lostpointercapture', this.handlePointerCancel),
      addEventListener(element, 'dragstart', this.handleDragStart),
    )
  }

  /** Ends the drag where it is, without `onEnd`; returns whether there was one. */
  stop() {
    const session = this.session
    this.session = null
    if (!session?.dragging || !this.element) return false
    this.release(session)
    return true
  }

  private axisPoint(event: PointerEvent) {
    return this.getParams().vertical ? event.clientY : event.clientX
  }

  private handlePointerDown = (event: PointerEvent) => {
    const element = this.element!
    const { enabled, vertical } = this.getParams()
    if (
      !enabled ||
      event.pointerType !== 'mouse' ||
      event.button !== 0 ||
      this.active ||
      taken.has(event)
    ) {
      return
    }
    taken.add(event)
    const point = this.axisPoint(event)
    this.session = {
      pointerId: event.pointerId,
      start: point,
      startScroll: vertical ? element.scrollTop : element.scrollLeft,
      dragging: false,
      distance: 0,
      startTime: event.timeStamp,
      lastSample: null,
      hasStationarySample: false,
      velocity: { x: 0, y: 0 },
    }
    recordDragSample(this.session, { x: point, y: 0 }, event.timeStamp)
  }

  private handlePointerMove = (event: PointerEvent) => {
    const { session, element } = this
    if (!session || !element || event.pointerId !== session.pointerId) return
    // The release was missed: outside the element, or over a native menu.
    if ((event.buttons & 1) === 0) {
      this.end(event, false)
      return
    }
    const point = this.axisPoint(event)
    const delta = session.start - point
    if (!session.dragging) {
      if (delta === 0) return
      session.dragging = true
      try {
        element.setPointerCapture(session.pointerId)
      } catch {
        // A pointer that is not active (a synthetic one) cannot be captured.
      }
      element.style.scrollSnapType = 'none'
      this.getParams().onStart(event)
    }
    session.distance = Math.max(session.distance, Math.abs(delta))
    recordDragSample(session, { x: point, y: 0 }, event.timeStamp)
    const raw = session.startScroll + delta
    if (this.getParams().vertical) element.scrollTop = raw
    else element.scrollLeft = raw
  }

  private handlePointerUp = (event: PointerEvent) => this.end(event, true)

  private handlePointerCancel = (event: PointerEvent) => this.end(event, false)

  private handleDragStart = (event: DragEvent) => {
    if (this.getParams().enabled) event.preventDefault()
  }

  private end(event: PointerEvent, released: boolean) {
    const { session } = this
    if (!session || event.pointerId !== session.pointerId) return
    this.session = null
    if (!session.dragging || !this.element) return
    this.release(session)
    const point = this.axisPoint(event)
    const velocity = released
      ? getSwipeReleaseVelocity({
          startTime: session.startTime,
          endTime: event.timeStamp,
          deltaX: point - session.start,
          deltaY: 0,
          dragOffset: { x: point, y: 0 },
          lastSample: session.lastSample,
          lastVelocity: session.velocity,
        }).releaseVelocityX
      : 0
    this.getParams().onEnd(event, velocity)
  }

  private release(session: DragSession) {
    const element = this.element!
    try {
      if (element.hasPointerCapture(session.pointerId)) {
        element.releasePointerCapture(session.pointerId)
      }
    } catch {
      // Already released.
    }
    element.style.scrollSnapType = this.getParams().snapType
    if (session.distance > SCROLL_DRAG_CLICK_THRESHOLD_PX) this.armClickSuppression()
  }

  private armClickSuppression() {
    if (this.suppressClickWindow) return
    const win = ownerWindow(this.element)
    this.suppressClickWindow = win
    win.addEventListener('click', this.handleSuppressedClick, true)
    win.addEventListener('pointerdown', this.disarmClickSuppression, true)
  }

  private handleSuppressedClick = (event: MouseEvent) => {
    event.preventDefault()
    event.stopPropagation()
    this.disarmClickSuppression()
  }

  private disarmClickSuppression = () => {
    const win = this.suppressClickWindow
    if (!win) return
    this.suppressClickWindow = null
    win.removeEventListener('click', this.handleSuppressedClick, true)
    win.removeEventListener('pointerdown', this.disarmClickSuppression, true)
  }
}
