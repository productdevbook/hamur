import {
  BASE_UI_SWIPE_IGNORE_SELECTOR,
  DEFAULT_SWIPE_IGNORE_SELECTOR,
  REASONS,
  clampFramePan,
  clampPanZoom,
  getFittedBox,
  getPanZoomDoubleTapZoom,
  getPanZoomWheelDistance,
  getPanZoomWheelZoom,
  getZoomedFramePan,
} from '@hamur/ui-core'
import type { PanZoomFrame, PanZoomPoint } from '@hamur/ui-core'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { closest, contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { Timeout } from './popups/timeout'
import { findScrollableAncestor } from './scrollable'

const IGNORED_TARGETS = `${DEFAULT_SWIPE_IGNORE_SELECTOR},${BASE_UI_SWIPE_IGNORE_SELECTOR},video,audio,[contenteditable]:not([contenteditable="false"])`
const DOUBLE_TAP_MS = 300
const DOUBLE_TAP_DISTANCE = 30
const MOVE_SLOP = 8
const WHEEL_IDLE_MS = 200
const ANSWER_MS = 200
const ORIGIN: PanZoomPoint = { x: 0, y: 0 }

export type PanZoomGesture = 'pan' | 'pinch' | null

export type PanZoomReason =
  | typeof REASONS.wheel
  | typeof REASONS.pinch
  | typeof REASONS.pointer
  | typeof REASONS.drag
  | typeof REASONS.keyboard
  | typeof REASONS.triggerPress
  | typeof REASONS.imperativeAction
  | typeof REASONS.imageChange
  | typeof REASONS.containerResize
  | typeof REASONS.none

export type PanZoomZoomReason = Exclude<
  PanZoomReason,
  typeof REASONS.drag | typeof REASONS.containerResize | typeof REASONS.none
>

export interface PanZoomParams {
  /** The zoom shown now, inside its limits. */
  zoom: number
  minZoom: number
  maxZoom: number
  zoomStep: number
  wheelZoom: 'ctrl' | 'always' | 'never'
  pinchZoom: boolean
  doubleTapZoom: boolean
  disabled: boolean
  /** What the box shows at zoom 1, `null` while it has no content or no size. */
  getFrame(): PanZoomFrame | null
  /** The px of the image itself, `0` for a content that is not an image. */
  getNaturalWidth(): number
  /** Asks for a zoom; `false` when it was canceled. */
  onZoom(zoom: number, reason: PanZoomZoomReason, event: Event | undefined): boolean
  onPan(pan: PanZoomPoint, reason: PanZoomReason, event: Event | undefined): void
  onGesture(gesture: PanZoomGesture): void
  /** The zoom changed; `announce` when a step asked for it, not a continuous gesture. */
  onZoomApplied(announce: boolean): void
}

interface ZoomRequest {
  reason: PanZoomZoomReason
  event?: Event | undefined
  /** The point of the box that stays still, its centre when omitted. */
  point?: PanZoomPoint | undefined
  announce?: boolean | undefined
}

type PanAt = (zoom: number) => PanZoomPoint

interface Requested {
  zoom: number
  time: number
  panAt: PanAt
  request: ZoomRequest
}

interface Base {
  zoom: number
  pan: PanZoomPoint
  point: PanZoomPoint
}

interface Pinch extends Base {
  ids: readonly [number, number]
  distance: number
}

interface Press {
  id: number
  pan: PanZoomPoint
  point: PanZoomPoint
  moved: boolean
}

type SafariGestureEvent = Event & { scale: number; clientX: number; clientY: number }

/** The content's top left corner in the viewport, without its transform. */
function getLayoutOffset(viewport: HTMLElement, content: HTMLElement): PanZoomPoint {
  let x = -viewport.scrollLeft
  let y = -viewport.scrollTop
  let node = content
  for (;;) {
    x += node.offsetLeft
    y += node.offsetTop
    const parent = node.offsetParent as HTMLElement | null
    if (parent === viewport) {
      return { x, y }
    }
    if (!parent || !contains(viewport, parent)) {
      return {
        x: x - viewport.offsetLeft - viewport.clientLeft,
        y: y - viewport.offsetTop - viewport.clientTop,
      }
    }
    x += parent.clientLeft
    y += parent.clientTop
    node = parent
  }
}

/**
 * What `viewport` shows of `content` at zoom 1, read from the layout, which no transform changes;
 * `null` while either has no size, as when hidden.
 */
export function readPanZoomFrame(viewport: HTMLElement, content: Element): PanZoomFrame | null {
  const frame = readFrame(viewport, content)
  const sizes = [frame.viewport, frame.content]
  return sizes.every(({ width, height }) => width > 0 && height > 0) ? frame : null
}

function readFrame(viewport: HTMLElement, content: Element): PanZoomFrame {
  const size = { width: viewport.clientWidth, height: viewport.clientHeight }
  const style = ownerWindow(content).getComputedStyle(content)
  if (!('offsetWidth' in content)) {
    return {
      viewport: size,
      content: {
        width: Number.parseFloat(style.width) || 0,
        height: Number.parseFloat(style.height) || 0,
      },
      center: { x: size.width / 2, y: size.height / 2 },
    }
  }
  const element = content as HTMLElement
  const box = { width: element.offsetWidth, height: element.offsetHeight }
  const offset = getLayoutOffset(viewport, element)
  const image = element as HTMLImageElement
  const letterboxed =
    element.tagName === 'IMG' && image.naturalWidth > 0 && style.objectFit === 'contain'
  const drawn = letterboxed
    ? getFittedBox(
        { ...box, left: 0, top: 0 },
        { width: image.naturalWidth, height: image.naturalHeight },
      )
    : box
  return {
    viewport: size,
    content: { width: drawn.width, height: drawn.height },
    center: { x: offset.x + box.width / 2, y: offset.y + box.height / 2 },
  }
}

/**
 * The pan of a zoomable box and the gestures that move it: a drag, a pinch, a double tap or double
 * click, the wheel and Safari's gesture events. The zoom is the owner's: the controller asks for
 * one (`onZoom`) and moves the pan once `sync` sees it applied, so a canceled change or one the
 * owner replaces leaves no wrong pan. At zoom 1 it takes a pinch and the zoom wheel only, and the
 * page keeps the rest.
 */
export class PanZoomController {
  pan: PanZoomPoint = ORIGIN
  gesture: PanZoomGesture = null

  private viewport: HTMLElement | null = null
  /** The zoom `pan` belongs to. */
  private zoom: number
  private requested: Requested | null = null
  private readonly pointers = new Map<number, PanZoomPoint>()
  private pointerType = 'mouse'
  private press: Press | null = null
  private pinch: Pinch | null = null
  private safari: Base | null = null
  private lastTap: (PanZoomPoint & { time: number }) | null = null
  private stopPointers: (() => void) | null = null
  private wheelOwner: 'box' | 'page' | null = null
  private readonly wheelIdle = new Timeout()
  private suppressClick = false
  private readonly clickTimeout = new Timeout()

  constructor(private readonly getParams: () => PanZoomParams) {
    this.zoom = getParams().zoom
  }

  // -------------------------------------------------------------------------------------------
  // The zoom and the pan

  /** Zooms about a point of the box; whether the change was asked for and not canceled. */
  zoomTo(zoom: number, request: ZoomRequest) {
    return this.request(zoom, this.getPanAt(this.getBase(request.point)), request)
  }

  /** Fits the content and centres it; whether that was asked for and not canceled. */
  reset(request: ZoomRequest) {
    return this.request(1, () => ORIGIN, request, true)
  }

  /** Moves the content by px, inside its edges; `Infinity` is an edge. */
  panBy(x: number, y: number, reason: PanZoomReason, event?: Event) {
    if (this.getParams().getFrame()) {
      this.setPan({ x: this.pan.x + x, y: this.pan.y + y }, reason, event)
    }
  }

  /** Reads the zoom and the layout again. */
  sync(reason: PanZoomReason = REASONS.none) {
    const { zoom, onZoomApplied } = this.getParams()
    if (zoom === this.zoom) {
      this.setPan(this.pan, reason)
      return
    }
    const requested = this.takeAnswered(zoom)
    const panAt = requested?.panAt ?? this.getPanAt(this.getBase())
    const next = panAt(zoom)
    this.zoom = zoom
    this.setPan(next, requested?.request.reason ?? reason, requested?.request.event)
    this.restartPress()
    onZoomApplied(requested?.request.announce ?? false)
  }

  /**
   * The request `zoom` answers: the zoom asked for, or soon after it any other, as an app that
   * rounds the zoom gives. A later one is the app's own change.
   */
  private takeAnswered(zoom: number) {
    const { requested } = this
    this.requested = null
    return requested && (requested.zoom === zoom || Date.now() - requested.time < ANSWER_MS)
      ? requested
      : null
  }

  /** Whether it moved. */
  private setPan(next: PanZoomPoint, reason: PanZoomReason, event?: Event) {
    const params = this.getParams()
    const frame = params.getFrame()
    const kept = this.zoom > 1 ? next : ORIGIN
    const pan = frame ? clampFramePan(next, frame, this.zoom) : kept
    if (pan.x === this.pan.x && pan.y === this.pan.y) return false
    this.pan = pan
    params.onPan(pan, reason, event)
    return true
  }

  private getBase(point?: PanZoomPoint): Base {
    const size = this.getParams().getFrame()?.viewport
    return {
      zoom: this.zoom,
      pan: this.pan,
      point: point ?? { x: (size?.width ?? 0) / 2, y: (size?.height ?? 0) / 2 },
    }
  }

  private getPanAt(base: Base, target?: PanZoomPoint): PanAt {
    return (nextZoom) => {
      const frame = this.getParams().getFrame()
      return frame ? getZoomedFramePan({ ...base, frame, nextZoom, target }) : base.pan
    }
  }

  /** With `moves`, the content goes to its pan also when the zoom is that already. */
  private request(zoom: number, panAt: PanAt, request: ZoomRequest, moves = false) {
    const params = this.getParams()
    const next = clampPanZoom(zoom, params.minZoom, params.maxZoom)
    if (next === params.zoom) {
      return moves && this.setPan(panAt(next), request.reason, request.event)
    }
    this.requested = { zoom: next, time: Date.now(), panAt, request }
    if (!params.onZoom(next, request.reason, request.event)) {
      this.requested = null
      return false
    }
    this.sync()
    return true
  }

  // -------------------------------------------------------------------------------------------
  // Pointers

  private getLocal(event: { clientX: number; clientY: number }): PanZoomPoint {
    const viewport = this.viewport!
    const { left, top, width, height } = viewport.getBoundingClientRect()
    // An ancestor's `transform` scales the box on the screen, not its layout.
    return {
      x: (event.clientX - left) / (width / viewport.offsetWidth || 1) - viewport.clientLeft,
      y: (event.clientY - top) / (height / viewport.offsetHeight || 1) - viewport.clientTop,
    }
  }

  private isIgnored(event: Event) {
    const hit = closest(getTarget(event) as Element | null, IGNORED_TARGETS)
    return hit !== null && hit !== this.viewport && contains(this.viewport, hit)
  }

  private setGesture(gesture: PanZoomGesture) {
    if (this.gesture !== gesture) {
      this.gesture = gesture
      this.getParams().onGesture(gesture)
    }
  }

  private capture(id: number) {
    try {
      this.viewport?.setPointerCapture?.(id)
    } catch {
      // A synthetic pointer has no active pointer to capture.
    }
  }

  private release(id: number) {
    try {
      this.viewport?.releasePointerCapture?.(id)
    } catch {
      // The pointer is gone already.
    }
  }

  /** The drag goes on from where the pointer is, after a zoom moved the content under it. */
  private restartPress() {
    const { press } = this
    const point = press && this.pointers.get(press.id)
    if (press && point) {
      press.pan = this.pan
      press.point = point
    }
  }

  private readonly pointerdown = (event: PointerEvent) => {
    const params = this.getParams()
    if (event.isPrimary && this.pointers.size > 0) this.cancel()
    this.pointerType = event.pointerType || 'mouse'
    if (
      params.disabled ||
      (this.pointerType === 'mouse' && event.button !== 0) ||
      this.isIgnored(event)
    ) {
      return
    }
    const point = this.getLocal(event)
    this.pointers.set(event.pointerId, point)
    this.listenToPointers()
    if (this.pointers.size === 1) {
      this.press = { id: event.pointerId, pan: this.pan, point, moved: false }
    } else if (this.pointers.size === 2 && params.pinchZoom) {
      const [[a, first], [b, second]] = [...this.pointers]
      this.press = null
      this.lastTap = null
      this.pinch = {
        ...this.getBase({ x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 }),
        ids: [a, b],
        distance: Math.hypot(first.x - second.x, first.y - second.y) || 1,
      }
      this.capture(a)
      this.capture(b)
      this.setGesture('pinch')
    }
  }

  private readonly pointermove = (event: PointerEvent) => {
    if (!this.pointers.has(event.pointerId)) return
    if (event.pointerType === 'mouse' && event.buttons === 0) {
      this.cancel()
      return
    }
    const point = this.getLocal(event)
    this.pointers.set(event.pointerId, point)
    if (this.pinch) {
      this.movePinch(this.pinch, event)
      return
    }
    const { press } = this
    if (press?.id !== event.pointerId) return
    const x = point.x - press.point.x
    const y = point.y - press.point.y
    if (!press.moved && Math.hypot(x, y) < MOVE_SLOP) return
    press.moved = true
    if (this.zoom <= 1) return
    if (this.gesture !== 'pan') {
      this.capture(event.pointerId)
      this.setGesture('pan')
    }
    this.setPan({ x: press.pan.x + x, y: press.pan.y + y }, REASONS.drag, event)
  }

  private movePinch(pinch: Pinch, event: PointerEvent) {
    const [first, second] = pinch.ids.map((id) => this.pointers.get(id)!)
    const distance = Math.hypot(first.x - second.x, first.y - second.y)
    const midpoint = { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 }
    this.request(
      (pinch.zoom * distance) / pinch.distance,
      this.getPanAt(pinch, midpoint),
      { reason: REASONS.pinch, event },
      true,
    )
  }

  private readonly pointerup = (event: PointerEvent) => {
    const id = event.pointerId
    if (!this.pointers.delete(id)) return
    const { press, pinch } = this
    if (pinch?.ids.includes(id)) {
      this.pinch = null
      this.holdClick()
      const rest = pinch.ids.find((each) => each !== id)!
      const point = this.pointers.get(rest)
      if (point && this.zoom > 1) {
        this.press = { id: rest, pan: this.pan, point, moved: true }
        this.setGesture('pan')
      } else {
        this.setGesture(null)
      }
    } else if (press?.id === id) {
      this.press = null
      if (this.gesture === 'pan') {
        this.holdClick()
        this.setGesture(null)
      } else if (!press.moved && this.pointerType !== 'mouse' && this.pointers.size === 0) {
        this.tap(event)
      }
    }
    if (this.pointers.size === 0) this.stopPointers?.()
  }

  private readonly pointercancel = (event: PointerEvent) => {
    if (this.pointers.has(event.pointerId)) this.cancel()
  }

  private readonly lostpointercapture = (event: PointerEvent) => {
    // A finger's own target loses it to the box when a gesture starts, and that event bubbles.
    if (event.target === this.viewport) this.pointercancel(event)
  }

  /** Ends the gesture where it is. */
  cancel() {
    const ids = [...this.pointers.keys()]
    this.pointers.clear()
    ids.forEach((id) => this.release(id))
    this.stopPointers?.()
    this.press = null
    this.pinch = null
    this.safari = null
    this.lastTap = null
    this.setGesture(null)
  }

  private listenToPointers() {
    if (this.stopPointers) return
    const doc = ownerDocument(this.viewport)
    const listeners = new AbortController()
    const { signal } = listeners
    doc.addEventListener('pointermove', this.pointermove, { signal, passive: true })
    doc.addEventListener('pointerup', this.pointerup, { signal })
    doc.addEventListener('pointercancel', this.pointercancel, { signal })
    this.stopPointers = () => {
      listeners.abort()
      this.stopPointers = null
    }
  }

  /** A browser sends a click after a drag: it opens nothing the content holds. */
  private holdClick() {
    this.suppressClick = true
    this.clickTimeout.start(0, () => {
      this.suppressClick = false
    })
  }

  private readonly click = (event: MouseEvent) => {
    if (!this.suppressClick) return
    this.suppressClick = false
    event.preventDefault()
    event.stopPropagation()
  }

  // -------------------------------------------------------------------------------------------
  // Double tap and double click

  private tap(event: PointerEvent) {
    const point = this.getLocal(event)
    const last = this.lastTap
    const time = event.timeStamp
    if (
      last &&
      time - last.time < DOUBLE_TAP_MS &&
      Math.hypot(point.x - last.x, point.y - last.y) < DOUBLE_TAP_DISTANCE
    ) {
      this.lastTap = null
      this.toggle(point, event)
      return
    }
    this.lastTap = { ...point, time }
  }

  private toggle(point: PanZoomPoint, event: Event) {
    const { doubleTapZoom, maxZoom, getFrame, getNaturalWidth } = this.getParams()
    if (!doubleTapZoom) return
    const zoom =
      this.zoom > 1
        ? 1
        : getPanZoomDoubleTapZoom(getNaturalWidth(), getFrame()?.content.width ?? 0, maxZoom)
    this.zoomTo(zoom, { reason: REASONS.pointer, event, point, announce: true })
  }

  private readonly dblclick = (event: MouseEvent) => {
    // A browser may send one after a double tap too, which `tap` has taken.
    if (this.pointerType !== 'mouse' || this.getParams().disabled || this.isIgnored(event)) return
    this.toggle(this.getLocal(event), event)
  }

  private readonly mousedown = (event: MouseEvent) => {
    const { disabled, doubleTapZoom } = this.getParams()
    // The second press of a double click selects the image or the word under it.
    if (event.detail > 1 && doubleTapZoom && !disabled && !this.isIgnored(event)) {
      event.preventDefault()
    }
  }

  /** A native drag of the image or a text selection would take the pointer from a pan. */
  private readonly keepPan = (event: Event) => {
    if (this.press && this.zoom > 1 && !this.isIgnored(event)) event.preventDefault()
  }

  // -------------------------------------------------------------------------------------------
  // The wheel

  private readonly wheel = (event: WheelEvent) => {
    const params = this.getParams()
    if (params.disabled || event.defaultPrevented) return
    const held = event.ctrlKey || event.metaKey
    if (held) {
      if (params.wheelZoom === 'never') return
      // At a limit too, or the browser zooms the page.
      event.preventDefault()
      this.wheelZoom(event)
      return
    }
    const next = params.wheelZoom === 'always' ? this.getWheelZoom(event) !== this.zoom : null
    const pan = next === null ? this.getWheelPan(event) : null
    const moves = next ?? (pan!.x !== this.pan.x || pan!.y !== this.pan.y)
    // One turn of the wheel belongs to the box or to the page until it rests, so a pan that
    // reaches an edge does not scroll the page away. A scroller inside the content has its own.
    this.wheelOwner ??= moves && event.cancelable && !this.isOverScroller(event) ? 'box' : 'page'
    this.wheelIdle.start(WHEEL_IDLE_MS, () => {
      this.wheelOwner = null
    })
    if (this.wheelOwner === 'page') return
    event.preventDefault()
    if (pan) this.setPan(pan, REASONS.wheel, event)
    else this.wheelZoom(event)
  }

  private isOverScroller(event: WheelEvent) {
    const sideways = event.shiftKey || Math.abs(event.deltaX) > Math.abs(event.deltaY)
    const axis = sideways ? 'horizontal' : 'vertical'
    return findScrollableAncestor(getTarget(event), this.viewport!, axis) !== null
  }

  private getPage() {
    return this.viewport!.clientHeight
  }

  private getWheelZoom(event: WheelEvent) {
    const { zoomStep, minZoom, maxZoom } = this.getParams()
    return clampPanZoom(
      getPanZoomWheelZoom(this.zoom, event, zoomStep, this.getPage()),
      minZoom,
      maxZoom,
    )
  }

  private wheelZoom(event: WheelEvent) {
    this.zoomTo(this.getWheelZoom(event), {
      reason: REASONS.wheel,
      event,
      point: this.getLocal(event),
    })
  }

  private getWheelPan(event: WheelEvent) {
    const frame = this.getParams().getFrame()
    const page = this.getPage()
    let x = getPanZoomWheelDistance(event.deltaX, event.deltaMode, page)
    let y = getPanZoomWheelDistance(event.deltaY, event.deltaMode, page)
    // Firefox leaves the turn of a wheel with Shift vertical.
    if (event.shiftKey && x === 0) [x, y] = [y, 0]
    const next = { x: this.pan.x - x, y: this.pan.y - y }
    return frame ? clampFramePan(next, frame, this.zoom) : this.pan
  }

  // -------------------------------------------------------------------------------------------
  // Safari's gesture events: a trackpad pinch, which is no wheel there

  private readonly gesturestart = (event: Event) => {
    const params = this.getParams()
    // A trackpad's pinch is a wheel with Ctrl in the other browsers.
    const taken = this.pointerType === 'touch' ? params.pinchZoom : params.wheelZoom !== 'never'
    if (params.disabled || !taken) return
    event.preventDefault()
    // On a touch screen the pointers have the same pinch.
    if (this.pointers.size > 0) return
    this.safari = this.getBase(this.getLocal(event as SafariGestureEvent))
    this.setGesture('pinch')
  }

  private readonly gesturechange = (event: Event) => {
    const { safari } = this
    if (!safari) return
    event.preventDefault()
    this.request(safari.zoom * (event as SafariGestureEvent).scale, this.getPanAt(safari), {
      reason: REASONS.pinch,
      event,
    })
  }

  private readonly gestureend = (event: Event) => {
    if (!this.safari) return
    event.preventDefault()
    this.safari = null
    this.setGesture(null)
  }

  // -------------------------------------------------------------------------------------------

  /** Listens on the box; returns the stop. */
  connect(viewport: HTMLElement) {
    this.viewport = viewport
    const listeners = new AbortController()
    const { signal } = listeners
    viewport.addEventListener('pointerdown', this.pointerdown, { signal })
    viewport.addEventListener('lostpointercapture', this.lostpointercapture, { signal })
    viewport.addEventListener('mousedown', this.mousedown, { signal })
    viewport.addEventListener('dblclick', this.dblclick, { signal })
    viewport.addEventListener('click', this.click, { signal, capture: true })
    viewport.addEventListener('dragstart', this.keepPan, { signal })
    viewport.addEventListener('selectstart', this.keepPan, { signal })
    viewport.addEventListener('wheel', this.wheel, { signal, passive: false })
    viewport.addEventListener('gesturestart', this.gesturestart, { signal })
    viewport.addEventListener('gesturechange', this.gesturechange, { signal })
    viewport.addEventListener('gestureend', this.gestureend, { signal })
    return () => {
      this.cancel()
      listeners.abort()
      this.wheelIdle.clear()
      this.wheelOwner = null
      this.clickTimeout.clear()
      this.suppressClick = false
      this.requested = null
      if (this.viewport === viewport) this.viewport = null
    }
  }
}
