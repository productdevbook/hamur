import {
  CAROUSEL_CONTROL_REASONS,
  REASONS,
  SCROLL_EDGE_TOLERANCE_PX,
  createCarouselChangeDetails,
  createCarouselPlayingChangeDetails,
  getCarouselAutoplayControlName,
  getCarouselAutoplayStep,
  getCarouselControlState,
  getCarouselPageOfSlide,
  getCarouselPageTarget,
  getCarouselRotationStatus,
  getCarouselScrollPosition,
  getCarouselSlideName,
  getCarouselSlidePosition,
  getCarouselSlidesInView,
  getCarouselTabKeyDownIndex,
  getCarouselTabName,
  getCarouselValueFromScroll,
  getCarouselModel,
  getMaxScrollOffset,
  getSwipeReleaseVelocity,
  isCarouselAxisReversed,
  isCarouselSlideInert,
  measureCarouselSlide,
  normalizeCarouselScrollOffset,
  recordDragSample,
  reduceCarouselRotation,
} from '@hamur/ui-core'
import type {
  CarouselAlign,
  CarouselChangeEventDetails,
  CarouselChangeReason,
  CarouselControl,
  CarouselLabels,
  CarouselLayout,
  CarouselModel,
  CarouselOffscreenSlides,
  CarouselOrientation,
  CarouselPage,
  CarouselPlayingChangeEventDetails,
  CarouselRotationEvent,
  CarouselRotationState,
  CarouselSlidesPerMove,
  Props,
  SwipeDragSample,
  SwipePoint,
} from '@hamur/ui-core'
import { definePrimitive, defineOptions, opt, pressable, ref } from '@hamur/ui-core/primitive/index'
import type { Context, ResolvedOptions, PartTree } from '@hamur/ui-core/primitive/index'
import { styleToString } from '@hamur/ui-core/props'
import { ownerDocument, ownerWindow } from '@hamur/ui-utils/owner'
import { contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { warn } from '@hamur/ui-utils/warn'
import { matchesFocusVisible } from './popups/element'
import { Frame, Timeout } from './popups/timeout'

/**
 * The DOM glue of Carousel, on core's `carousel` model: the Viewport is a native scroll-snap
 * container. The controller measures the Viewport and the slides into core's layout, scrolls to
 * the current slide when it changes, decides when a scroll has settled (`scrollend`, or 100 ms
 * after the last `scroll` event where it is missing) and turns a user's scroll or mouse drag into
 * one change, runs the rotation timer and feeds the hold and stop events to core's reducer, and
 * moves focus in the TabList. The adapters hold the value, `playing` and the measured state, and
 * bind the props below.
 */

export type CarouselSnapType = 'mandatory' | 'proximity'
export type CarouselScrollBehavior = 'smooth' | 'instant'

/** Where `scrollend` is missing, a scroll has settled this long after its last `scroll` event. */
export const CAROUSEL_SCROLL_END_TIMEOUT = 100

/** A mouse drag longer than this cancels the `click` that follows it. */
export const CAROUSEL_DRAG_CLICK_THRESHOLD_PX = 10

/** How far ahead a mouse drag's release velocity is projected to pick the snap it settles on. */
const DRAG_PROJECTION_MS = 150

const REDUCED_MOTION_QUERY = '(prefers-reduced-motion: reduce)'

/** What the Viewport shows: the normalized scroll offset and which slides have a visible part. */
export interface CarouselView {
  offset: number
  /** `null` until the slides are measured. */
  inView: boolean[] | null
}

export interface CarouselControllerParams {
  model: CarouselModel
  orientation: CarouselOrientation
  rtl: boolean
  scrollBehavior: CarouselScrollBehavior
  snapType: CarouselSnapType
  mouseDrag: boolean
  autoplay: boolean
  autoplayInterval: number
  /** The rotation state, with the resolved `playing`. */
  rotation: CarouselRotationState
  /** Asks for another value; the adapter calls `onValueChange` and sets it unless canceled. */
  commit(value: number, details: CarouselChangeEventDetails): void
  /** `onValueChangeComplete`: the scroll that brought `value` has settled. */
  complete(value: number): void
  /** Runs core's rotation reducer and calls `onPlayingChange` for a change it asks for. */
  dispatchRotation(event: CarouselRotationEvent, nativeEvent?: Event | undefined): void
  setLayout(layout: CarouselLayout | null): void
  setView(view: CarouselView): void
  setScrolling(scrolling: boolean): void
  setDragging(dragging: boolean): void
  /** The slide that holds focus, `-1` for none. */
  setFocusedSlide(index: number): void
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

interface TabEntry {
  element: HTMLElement
  disabled: boolean
}

/** The details of a value change: the reason, the page of `value` and the page count. */
export function createCarouselValueChangeDetails(
  model: Pick<CarouselModel, 'pages'>,
  reason: CarouselChangeReason,
  value: number,
  event?: Event | undefined,
  trigger?: Element | undefined,
): CarouselChangeEventDetails {
  return createCarouselChangeDetails(reason, {
    page: getCarouselPageOfSlide(model.pages, value),
    pageCount: model.pages.length,
    event,
    trigger,
  })
}

export { createCarouselPlayingChangeDetails }
export type { CarouselPlayingChangeEventDetails }

/** Whether the Viewport shows the start or the end of its range: from the offset once measured. */
export function getCarouselEdges(model: CarouselModel, view: CarouselView) {
  if (model.pageCount === 0) {
    return { atStart: true, atEnd: true }
  }
  if (!model.measured) {
    return { atStart: model.page === 0, atEnd: model.page === model.pageCount - 1 }
  }
  return {
    atStart: view.offset <= SCROLL_EDGE_TOLERANCE_PX,
    atEnd: view.offset >= model.maxScroll - SCROLL_EDGE_TOLERANCE_PX,
  }
}

/** Whether `prefers-reduced-motion: reduce` matches in the element's window. */
export function prefersCarouselReducedMotion(element: Element | null) {
  const win = element ? ownerWindow(element) : typeof window === 'undefined' ? null : window
  return typeof win?.matchMedia === 'function' && win.matchMedia(REDUCED_MOTION_QUERY).matches
}

function sameLayout(a: CarouselLayout | null, b: CarouselLayout | null) {
  if (a === b) {
    return true
  }
  if (!a || !b || a.clientSize !== b.clientSize || a.scrollSize !== b.scrollSize) {
    return false
  }
  return (
    a.slides.length === b.slides.length &&
    a.slides.every(
      (slide, index) =>
        slide.offset === b.slides[index].offset && slide.size === b.slides[index].size,
    )
  )
}

function sameView(a: CarouselView | null, b: CarouselView) {
  if (!a || a.offset !== b.offset) {
    return false
  }
  if (a.inView === b.inView) {
    return true
  }
  return (
    a.inView != null &&
    b.inView != null &&
    a.inView.length === b.inView.length &&
    a.inView.every((value, index) => value === b.inView![index])
  )
}

/**
 * Holds the Viewport, the slides and the tabs of one Carousel, and the transient state of its
 * scrolling: a scroll the component started (`programmatic`) or the user's, the mouse-drag
 * session, the click to cancel after a drag, the rotation timer and its remaining time.
 */
export class CarouselController {
  private root: HTMLElement | null = null
  private viewport: HTMLElement | null = null
  private slides: HTMLElement[] = []
  private tabs = new Map<number, TabEntry>()
  private resizeObserver: ResizeObserver | null = null
  private layout: CarouselLayout | null = null
  private view: CarouselView | null = null

  /** The value the scroll position stands for; the Viewport scrolls when the value differs. */
  private alignedValue: number | undefined = undefined
  /** The value of the last `complete` call, or the first value shown. */
  private completedValue: number | undefined = undefined
  /** A scroll the component started, to the slide it shows. */
  private programmatic: { value: number } | null = null
  /** A user scroll (native or a released mouse drag) is in progress. */
  private gesture: typeof REASONS.scroll | typeof REASONS.drag | null = null
  private scrolling = false
  /** Where an instant scroll the component made landed, so its late `scroll` event is ignored. */
  private instantRaw: number | null = null
  private settleTimeout = new Timeout()
  private alignFrame = new Frame()

  private drag: DragSession | null = null
  /** The window the click after a drag is cancelled at, while armed. */
  private suppressClickWindow: Window | null = null
  private pointerPressing = false

  private rotationTimeout = new Timeout()
  private rotationDelay = 0
  private rotationStartedAt = 0
  private rotationRemaining: number | null = null

  private connected = false
  private doc: Document | null = null
  private nameTimeout = new Timeout()
  private controlTimeout = new Timeout()

  constructor(private getParams: () => CarouselControllerParams) {}

  // -------------------------------------------------------------------------------------------
  // Elements
  // -------------------------------------------------------------------------------------------

  /**
   * Attaches the listeners to the elements registered so far and to the ones that follow. Call on
   * mount; `dispose()` detaches them and keeps the elements, so a remount (Strict Mode replaying
   * effects) can connect again.
   */
  connect() {
    if (this.connected) {
      return
    }
    this.connected = true
    this.listenToRoot(this.root, true)
    this.listenToViewport(this.viewport, true)
    this.observe()
  }

  setRootElement(element: HTMLElement | null) {
    if (element === this.root) {
      return
    }
    this.listenToRoot(this.root, false)
    this.root = element
    this.listenToRoot(element, true)
  }

  setViewportElement(element: HTMLElement | null) {
    if (element === this.viewport) {
      return
    }
    this.listenToViewport(this.viewport, false)
    this.viewport = element
    this.alignedValue = undefined
    this.listenToViewport(element, true)
    this.observe()
    this.measure()
  }

  /** The slides' elements in DOM order; measures them at once. */
  setSlideElements(elements: readonly HTMLElement[]) {
    const next = elements.filter(Boolean)
    if (next.length === this.slides.length && next.every((el, i) => el === this.slides[i])) {
      return
    }
    this.slides = next
    this.observe()
    this.measure()
  }

  private listenToRoot(element: HTMLElement | null, on: boolean) {
    if (!element || (on && !this.connected)) {
      return
    }
    const method = on ? 'addEventListener' : 'removeEventListener'
    element[method]('pointerenter', this.handlePointerEnter as EventListener)
    element[method]('pointerleave', this.handlePointerLeave as EventListener)
    element[method]('pointerdown', this.handleRootPointerDown as EventListener, true)
    element[method]('focusin', this.handleRootFocusIn as EventListener)
    if (on) {
      this.listenToDocument(ownerDocument(element))
    }
  }

  private listenToViewport(element: HTMLElement | null, on: boolean) {
    if (!element || (on && !this.connected)) {
      return
    }
    const method = on ? 'addEventListener' : 'removeEventListener'
    element[method]('scroll', this.handleScroll)
    element[method]('scrollend', this.handleScrollEnd)
    element[method]('pointerdown', this.handlePointerDown as EventListener)
    element[method]('pointermove', this.handlePointerMove as EventListener)
    element[method]('pointerup', this.handlePointerUp as EventListener)
    element[method]('pointercancel', this.handlePointerCancel as EventListener)
    element[method]('lostpointercapture', this.handlePointerCancel as EventListener)
    element[method]('dragstart', this.handleDragStart as EventListener)
    element[method]('focusin', this.handleViewportFocusIn as EventListener)
    element[method]('focusout', this.handleViewportFocusOut as EventListener)
  }

  /** Observes the size of the Viewport and of every slide. */
  private observe() {
    this.resizeObserver?.disconnect()
    const { viewport } = this
    if (!this.connected || !viewport) {
      return
    }
    if (!this.resizeObserver) {
      const Observer = ownerWindow(viewport).ResizeObserver
      if (typeof Observer !== 'function') {
        return
      }
      this.resizeObserver = new Observer(() => this.measure())
    }
    this.resizeObserver.observe(viewport)
    this.slides.forEach((slide) => this.resizeObserver!.observe(slide))
  }

  /** Registers the element of the tab of `page`; returns the cleanup. */
  setTabElement(page: number, element: HTMLElement, disabled: boolean) {
    const entry = { element, disabled }
    this.tabs.set(page, entry)
    return () => {
      if (this.tabs.get(page) === entry) {
        this.tabs.delete(page)
      }
    }
  }

  // -------------------------------------------------------------------------------------------
  // Measurement
  // -------------------------------------------------------------------------------------------

  /**
   * Measures the Viewport and the slides into core's layout; `null` without a Viewport, without
   * slides or with no size (not laid out, or no layout at all as in jsdom).
   */
  readLayout(): CarouselLayout | null {
    const { viewport, slides } = this
    if (!viewport || slides.length === 0) {
      return null
    }
    const { orientation, rtl } = this.getParams()
    const vertical = orientation === 'vertical'
    const clientSize = vertical ? viewport.clientHeight : viewport.clientWidth
    if (!(clientSize > 0)) {
      return null
    }
    const scrollSize = vertical ? viewport.scrollHeight : viewport.scrollWidth
    const rect = viewport.getBoundingClientRect()
    const viewportStart = vertical ? rect.top + viewport.clientTop : rect.left + viewport.clientLeft
    const reversed = isCarouselAxisReversed(orientation, rtl)
    const scrollOffset = this.readOffset(scrollSize, clientSize)
    return {
      clientSize,
      scrollSize,
      slides: slides.map((slide) => {
        const box = slide.getBoundingClientRect()
        return measureCarouselSlide({
          slideStart: vertical ? box.top : box.left,
          slideEnd: vertical ? box.bottom : box.right,
          viewportStart,
          viewportEnd: viewportStart + clientSize,
          scrollOffset,
          reversed,
        })
      }),
    }
  }

  /** Measures and publishes the layout, and the view unless a scroll is in progress. */
  measure = () => {
    const layout = this.readLayout()
    if (!sameLayout(layout, this.layout)) {
      this.layout = layout
      this.getParams().setLayout(layout)
    }
    if (!this.scrolling && !this.drag?.dragging) {
      this.publishView()
    }
  }

  private readOffset(scrollSize?: number, clientSize?: number) {
    const viewport = this.viewport
    if (!viewport) {
      return 0
    }
    const { orientation, rtl } = this.getParams()
    const vertical = orientation === 'vertical'
    const max = getMaxScrollOffset(
      scrollSize ?? (vertical ? viewport.scrollHeight : viewport.scrollWidth),
      clientSize ?? (vertical ? viewport.clientHeight : viewport.clientWidth),
    )
    return normalizeCarouselScrollOffset(vertical ? viewport.scrollTop : viewport.scrollLeft, {
      max,
      orientation,
      rtl,
    })
  }

  private readRawScroll() {
    const viewport = this.viewport
    if (!viewport) {
      return 0
    }
    return this.getParams().orientation === 'vertical' ? viewport.scrollTop : viewport.scrollLeft
  }

  private publishView() {
    const offset = this.readOffset()
    const view: CarouselView = {
      offset,
      inView: this.layout ? getCarouselSlidesInView(this.layout, offset) : null,
    }
    if (!sameView(this.view, view)) {
      this.view = view
      this.getParams().setView(view)
    }
  }

  // -------------------------------------------------------------------------------------------
  // Scrolling
  // -------------------------------------------------------------------------------------------

  /**
   * Call after every render: scrolls the Viewport to the current slide when the value changed
   * (instantly the first time), and starts, freezes or stops the rotation timer.
   */
  sync() {
    this.align()
    this.syncRotation()
  }

  private align() {
    const { model } = this.getParams()
    if (!this.viewport || !model.measured || model.slideCount === 0) {
      return
    }
    if (this.drag?.dragging || this.gesture) {
      return
    }
    if (this.alignedValue === model.value) {
      return
    }
    const initial = this.alignedValue === undefined
    const position = getCarouselSlidePosition(model, model.value)
    if (initial) {
      this.completedValue = model.value
    }
    this.scrollToPosition(position, model.value, initial ? 'instant' : this.getScrollBehavior())
  }

  /** `scrollBehavior`, or `'instant'` under `prefers-reduced-motion: reduce`. */
  getScrollBehavior(): CarouselScrollBehavior {
    const { scrollBehavior } = this.getParams()
    if (scrollBehavior === 'instant' || prefersCarouselReducedMotion(this.viewport)) {
      return 'instant'
    }
    return 'smooth'
  }

  private scrollToPosition(position: number, value: number, behavior: CarouselScrollBehavior) {
    const { orientation, rtl } = this.getParams()
    const raw = getCarouselScrollPosition(position, { orientation, rtl })
    this.alignedValue = value
    if (Math.abs(this.readRawScroll() - raw) < 1) {
      this.programmatic = null
      this.finishProgrammatic(value)
      return
    }
    if (behavior === 'instant') {
      this.writeScroll(raw, behavior)
      if (Math.abs(this.readRawScroll() - raw) < 1) {
        // An instant scroll lands at once; its `scroll` and `scrollend` events come later.
        this.instantRaw = this.readRawScroll()
        this.programmatic = null
        this.finishProgrammatic(value)
        return
      }
      this.programmatic = { value }
      this.setScrolling(true)
      this.startSettleFallback()
      return
    }
    this.programmatic = { value }
    this.setScrolling(true)
    this.writeScroll(raw, behavior)
    this.startSettleFallback()
  }

  private writeScroll(raw: number, behavior: CarouselScrollBehavior) {
    const viewport = this.viewport!
    const vertical = this.getParams().orientation === 'vertical'
    if (typeof viewport.scrollTo === 'function') {
      viewport.scrollTo(vertical ? { top: raw, behavior } : { left: raw, behavior })
    } else if (vertical) {
      viewport.scrollTop = raw
    } else {
      viewport.scrollLeft = raw
    }
  }

  private finishProgrammatic(value: number) {
    this.setScrolling(false)
    this.publishView()
    if (value !== this.completedValue) {
      this.completedValue = value
      this.getParams().complete(value)
    }
  }

  private setScrolling(scrolling: boolean) {
    if (this.scrolling !== scrolling) {
      this.scrolling = scrolling
      this.getParams().setScrolling(scrolling)
    }
  }

  private supportsScrollEnd() {
    return this.viewport != null && 'onscrollend' in this.viewport
  }

  /**
   * Where `scrollend` is missing, settles 100 ms after the last `scroll` event. A scroll the
   * component started gets the timer too, in case the browser fires no `scrollend` for it.
   */
  private startSettleFallback() {
    if (!this.supportsScrollEnd() || this.programmatic) {
      this.settleTimeout.start(CAROUSEL_SCROLL_END_TIMEOUT, this.settle)
    }
  }

  private handleScroll = () => {
    if (this.drag?.dragging) {
      return
    }
    if (this.instantRaw !== null && !this.programmatic && !this.gesture) {
      const atInstant = Math.abs(this.readRawScroll() - this.instantRaw) < 1
      this.instantRaw = null
      if (atInstant) {
        return
      }
    }
    this.setScrolling(true)
    if (!this.programmatic && !this.gesture) {
      this.gesture = REASONS.scroll
      this.dispatchRotation({ type: 'drag-start' })
    }
    this.startSettleFallback()
  }

  private handleScrollEnd = () => {
    if (this.drag?.dragging || (!this.scrolling && !this.programmatic && !this.gesture)) {
      return
    }
    this.settle()
  }

  /** The scroll has settled: the view is published, and a user's scroll becomes one change. */
  private settle = () => {
    this.settleTimeout.clear()
    if (this.programmatic) {
      const { value } = this.programmatic
      this.programmatic = null
      this.finishProgrammatic(value)
      return
    }
    const reason = this.gesture ?? REASONS.scroll
    if (this.gesture) {
      this.gesture = null
      this.dispatchRotation({ type: 'drag-end' })
    }
    this.setScrolling(false)
    this.publishView()
    const { model, commit, complete } = this.getParams()
    if (!model.measured) {
      return
    }
    const value = getCarouselValueFromScroll(model, this.readOffset(), model.value)
    this.alignedValue = value
    if (value !== model.value) {
      const details = createCarouselValueChangeDetails(model, reason, value)
      commit(value, details)
      if (!details.isCanceled) {
        this.dispatchRotation({ type: 'user-navigation', reason })
        this.completedValue = value
        complete(value)
      }
    }
    // A canceled change, or a controlled value that does not follow, scrolls back.
    this.alignFrame.request(() => this.align())
  }

  // -------------------------------------------------------------------------------------------
  // Navigation
  // -------------------------------------------------------------------------------------------

  /** Previous or Next was pressed. */
  press(control: CarouselControl, event?: Event, trigger?: Element) {
    this.navigate(
      getCarouselControlState(control, this.getParams().model),
      CAROUSEL_CONTROL_REASONS[control],
      event,
      trigger,
    )
  }

  /** A tab selects its page: pressed (`item-press`) or reached with the keys (`keyboard`). */
  selectPage(
    page: number,
    reason: typeof REASONS.itemPress | typeof REASONS.keyboard,
    event?: Event,
    trigger?: Element,
  ) {
    const target = getCarouselPageTarget(this.getParams().model, page)
    if (target) {
      this.navigate(target, reason, event, trigger)
    }
  }

  /** `actionsRef`: `scrollTo(index)`, `next()` and `previous()`, reason `imperative-action`. */
  scrollTo(index: number) {
    const { model, commit } = this.getParams()
    if (model.slideCount === 0 || !Number.isFinite(index)) {
      return
    }
    const value = Math.min(Math.max(Math.floor(index), 0), model.slideCount - 1)
    if (value !== model.value) {
      commit(value, createCarouselValueChangeDetails(model, REASONS.imperativeAction, value))
    }
  }

  move(control: CarouselControl) {
    const target = getCarouselControlState(control, this.getParams().model)
    if (!target.disabled) {
      this.scrollTo(target.value)
    }
  }

  private navigate(
    target: { disabled: boolean; value: number },
    reason:
      | typeof REASONS.previousPress
      | typeof REASONS.nextPress
      | typeof REASONS.itemPress
      | typeof REASONS.keyboard,
    event?: Event,
    trigger?: Element,
  ) {
    const { model, commit } = this.getParams()
    if (target.disabled || target.value === model.value) {
      return
    }
    const details = createCarouselValueChangeDetails(model, reason, target.value, event, trigger)
    commit(target.value, details)
    if (!details.isCanceled) {
      this.dispatchRotation({ type: 'user-navigation', reason }, event)
    }
  }

  /**
   * The TabList's keys: arrows by orientation (mirrored in RTL), Home and End move focus to a tab
   * and, with `activateOnFocus`, select its page (reason `keyboard`).
   */
  handleTabListKeyDown(
    event: KeyboardEvent,
    options: { activateOnFocus: boolean; loopFocus: boolean },
  ) {
    const { orientation, rtl } = this.getParams()
    const entries: Array<[number, TabEntry]> = []
    for (const entry of this.tabs) {
      let position = entries.length
      while (position > 0 && entries[position - 1][0] > entry[0]) {
        position -= 1
      }
      entries.splice(position, 0, entry)
    }
    const target = getTarget(event) as Element | null
    const index = entries.findIndex(([, entry]) => contains(entry.element, target))
    if (index === -1) {
      return
    }
    const next = getCarouselTabKeyDownIndex({
      key: event.key,
      index,
      count: entries.length,
      orientation,
      rtl,
      loopFocus: options.loopFocus,
      disabled: entries.map(([, entry]) => entry.disabled),
    })
    if (next == null) {
      return
    }
    event.preventDefault()
    const [page, entry] = entries[next]
    entry.element.focus()
    if (options.activateOnFocus) {
      this.selectPage(page, REASONS.keyboard, event, entry.element)
    }
  }

  // -------------------------------------------------------------------------------------------
  // Mouse drag
  // -------------------------------------------------------------------------------------------

  private axisPoint(event: PointerEvent) {
    return this.getParams().orientation === 'vertical' ? event.clientY : event.clientX
  }

  private handlePointerDown = (event: PointerEvent) => {
    if (
      !this.getParams().mouseDrag ||
      event.pointerType !== 'mouse' ||
      event.button !== 0 ||
      this.drag ||
      (event as { carouselHandled?: boolean }).carouselHandled
    ) {
      return
    }
    ;(event as { carouselHandled?: boolean }).carouselHandled = true
    const point = this.axisPoint(event)
    this.drag = {
      pointerId: event.pointerId,
      start: point,
      startScroll: this.readRawScroll(),
      dragging: false,
      distance: 0,
      startTime: event.timeStamp,
      lastSample: null,
      hasStationarySample: false,
      velocity: { x: 0, y: 0 },
    }
    recordDragSample(this.drag, { x: point, y: 0 }, event.timeStamp)
  }

  private handlePointerMove = (event: PointerEvent) => {
    const drag = this.drag
    const viewport = this.viewport
    if (!drag || !viewport || event.pointerId !== drag.pointerId) {
      return
    }
    const point = this.axisPoint(event)
    const delta = drag.start - point
    if (!drag.dragging) {
      if (delta === 0) {
        return
      }
      drag.dragging = true
      try {
        viewport.setPointerCapture(drag.pointerId)
      } catch {
        // A pointer that is not active (a synthetic one) cannot be captured.
      }
      viewport.style.scrollSnapType = 'none'
      this.settleTimeout.clear()
      this.programmatic = null
      this.gesture = null
      const { setDragging } = this.getParams()
      setDragging(true)
      this.setScrolling(true)
      this.dispatchRotation({ type: 'drag-start' })
    }
    drag.distance = Math.max(drag.distance, Math.abs(delta))
    recordDragSample(drag, { x: point, y: 0 }, event.timeStamp)
    const raw = drag.startScroll + delta
    if (this.getParams().orientation === 'vertical') {
      viewport.scrollTop = raw
    } else {
      viewport.scrollLeft = raw
    }
  }

  private handlePointerUp = (event: PointerEvent) => {
    if (this.drag && event.pointerId === this.drag.pointerId) {
      this.endDrag(event, true)
    }
  }

  private handlePointerCancel = (event: PointerEvent) => {
    if (this.drag && event.pointerId === this.drag.pointerId) {
      this.endDrag(event, false)
    }
  }

  private handleDragStart = (event: DragEvent) => {
    if (this.getParams().mouseDrag) {
      event.preventDefault()
    }
  }

  /** Ends a mouse drag: snapping comes back and the Viewport settles on a snap position. */
  private endDrag(event: PointerEvent, release: boolean) {
    const drag = this.drag!
    this.drag = null
    const viewport = this.viewport
    if (!drag.dragging || !viewport) {
      return
    }
    try {
      if (viewport.hasPointerCapture(drag.pointerId)) {
        viewport.releasePointerCapture(drag.pointerId)
      }
    } catch {
      // Already released.
    }
    const params = this.getParams()
    const { model, orientation, rtl } = params
    const point = this.axisPoint(event)
    let velocity = 0
    if (release) {
      velocity = getSwipeReleaseVelocity({
        startTime: drag.startTime,
        endTime: event.timeStamp,
        deltaX: point - drag.start,
        deltaY: 0,
        dragOffset: { x: point, y: 0 },
        lastSample: drag.lastSample,
        lastVelocity: drag.velocity,
      }).releaseVelocityX
    }
    viewport.style.scrollSnapType = `${orientation === 'vertical' ? 'y' : 'x'} ${params.snapType}`
    params.setDragging(false)
    this.dispatchRotation({ type: 'drag-end' })
    if (drag.distance > CAROUSEL_DRAG_CLICK_THRESHOLD_PX) {
      this.armClickSuppression()
    }

    this.gesture = REASONS.drag
    if (!model.measured) {
      this.settle()
      return
    }
    // The pointer moving toward the inline start scrolls forward; RTL's axis runs the other way.
    const reversed = isCarouselAxisReversed(orientation, rtl)
    const offset = this.readOffset()
    const projected = offset + (reversed ? velocity : -velocity) * DRAG_PROJECTION_MS
    const position =
      params.snapType === 'proximity'
        ? Math.min(Math.max(projected, 0), model.maxScroll)
        : getCarouselSlidePosition(model, getCarouselValueFromScroll(model, projected))
    const raw = getCarouselScrollPosition(position, { orientation, rtl })
    if (Math.abs(this.readRawScroll() - raw) < 1) {
      this.settle()
      return
    }
    const behavior = this.getScrollBehavior()
    this.writeScroll(raw, behavior)
    if (behavior === 'instant' && Math.abs(this.readRawScroll() - raw) < 1) {
      this.instantRaw = this.readRawScroll()
      this.settle()
      return
    }
    this.startSettleFallback()
  }

  private armClickSuppression() {
    const win = this.viewport ? ownerWindow(this.viewport) : null
    if (!win || this.suppressClickWindow) {
      return
    }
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
    if (!win) {
      return
    }
    this.suppressClickWindow = null
    win.removeEventListener('click', this.handleSuppressedClick, true)
    win.removeEventListener('pointerdown', this.disarmClickSuppression, true)
  }

  // -------------------------------------------------------------------------------------------
  // Focus
  // -------------------------------------------------------------------------------------------

  private slideIndexOf(node: EventTarget | null) {
    if (!node) {
      return -1
    }
    return this.slides.findIndex((slide) => contains(slide, node as Element))
  }

  private handleViewportFocusIn = (event: FocusEvent) => {
    this.getParams().setFocusedSlide(this.slideIndexOf(getTarget(event)))
  }

  private handleViewportFocusOut = (event: FocusEvent) => {
    this.getParams().setFocusedSlide(this.slideIndexOf(event.relatedTarget))
  }

  // -------------------------------------------------------------------------------------------
  // Rotation
  // -------------------------------------------------------------------------------------------

  private dispatchRotation(event: CarouselRotationEvent, nativeEvent?: Event) {
    if (this.getParams().autoplay) {
      this.getParams().dispatchRotation(event, nativeEvent)
    }
  }

  /** AutoplayControl was pressed. */
  toggleRotation(event?: Event) {
    this.dispatchRotation({ type: 'control-press' }, event)
  }

  /** At mount: rotation starts stopped under `prefers-reduced-motion: reduce` (reason `initial`). */
  applyReducedMotion() {
    const { autoplay, rotation } = this.getParams()
    if (autoplay && rotation.playing && prefersCarouselReducedMotion(this.root ?? this.viewport)) {
      this.dispatchRotation({ type: 'reduced-motion' })
    }
  }

  private syncRotation() {
    const { autoplay, autoplayInterval, rotation } = this.getParams()
    if (!autoplay || !rotation.playing) {
      this.rotationTimeout.clear()
      this.rotationRemaining = null
      return
    }
    const { rotating } = getCarouselRotationStatus(rotation, autoplay)
    if (rotating) {
      if (!this.rotationTimeout.isStarted()) {
        this.rotationDelay = Math.max(0, this.rotationRemaining ?? autoplayInterval)
        this.rotationStartedAt = Date.now()
        this.rotationTimeout.start(this.rotationDelay, this.handleRotationTick)
      }
    } else if (this.rotationTimeout.isStarted()) {
      this.rotationRemaining = this.rotationDelay - (Date.now() - this.rotationStartedAt)
      this.rotationTimeout.clear()
    }
  }

  private handleRotationTick = () => {
    this.rotationRemaining = null
    const { model, commit } = this.getParams()
    const step = getCarouselAutoplayStep(model)
    if (step.type === 'advance') {
      commit(
        step.target.value,
        createCarouselValueChangeDetails(model, REASONS.autoplay, step.target.value),
      )
    } else if (step.type === 'stop') {
      this.dispatchRotation({ type: 'reached-end' })
    }
    this.syncRotation()
  }

  private handlePointerEnter = (event: PointerEvent) => {
    if (event.pointerType !== 'touch') {
      this.dispatchRotation({ type: 'hover-start' }, event)
    }
  }

  private handlePointerLeave = (event: PointerEvent) => {
    if (event.pointerType !== 'touch') {
      this.dispatchRotation({ type: 'hover-end' }, event)
    }
  }

  private handleRootPointerDown = (event: PointerEvent) => {
    this.pointerPressing = true
    const doc = ownerDocument(event.currentTarget as Element)
    const end = () => {
      this.pointerPressing = false
      doc.removeEventListener('pointerup', end, true)
      doc.removeEventListener('pointercancel', end, true)
    }
    doc.addEventListener('pointerup', end, true)
    doc.addEventListener('pointercancel', end, true)
  }

  /** Keyboard focus entering the Root stops rotation; focus a pointer press brings does not. */
  private handleRootFocusIn = (event: FocusEvent) => {
    if (this.pointerPressing || !this.getParams().autoplay) {
      return
    }
    const target = getTarget(event) as Element | null
    if (matchesFocusVisible(target)) {
      this.dispatchRotation({ type: 'focus-visible-in' }, event)
    }
  }

  private listenToDocument(doc: Document) {
    if (this.doc === doc) {
      return
    }
    this.doc?.removeEventListener('visibilitychange', this.handleVisibilityChange)
    this.doc = doc
    doc.addEventListener('visibilitychange', this.handleVisibilityChange)
    if (doc.visibilityState === 'hidden') {
      this.handleVisibilityChange()
    }
  }

  private handleVisibilityChange = () => {
    const hidden = this.doc?.visibilityState === 'hidden'
    this.dispatchRotation({ type: hidden ? 'page-hidden' : 'page-visible' })
  }

  // -------------------------------------------------------------------------------------------
  // Development warnings
  // -------------------------------------------------------------------------------------------

  /** Warns once (development only) when the Root has no name, after a tick. */
  checkName(named: boolean) {
    if (process.env.NODE_ENV === 'production') {
      return
    }
    if (named) {
      this.nameTimeout.clear()
      return
    }
    this.nameTimeout.start(0, () => warn(NAME_WARNING))
  }

  /**
   * Warns once (development only) when `autoplay` is on and no AutoplayControl is rendered, after
   * a tick so a control that mounts later counts.
   */
  checkAutoplayControl(autoplay: boolean, hasControl: boolean) {
    if (process.env.NODE_ENV === 'production') {
      return
    }
    if (!autoplay || hasControl) {
      this.controlTimeout.clear()
      return
    }
    this.controlTimeout.start(0, () => warn(AUTOPLAY_CONTROL_WARNING))
  }

  dispose() {
    this.connected = false
    this.listenToRoot(this.root, false)
    this.listenToViewport(this.viewport, false)
    this.resizeObserver?.disconnect()
    this.settleTimeout.clear()
    this.alignFrame.cancel()
    this.rotationTimeout.clear()
    this.rotationRemaining = null
    this.nameTimeout.clear()
    this.controlTimeout.clear()
    this.disarmClickSuppression()
    this.drag = null
    this.programmatic = null
    this.gesture = null
    this.doc?.removeEventListener('visibilitychange', this.handleVisibilityChange)
    this.doc = null
  }
}

const NAME_WARNING =
  'Carousel: the Root has no accessible name, so screen readers announce a carousel region ' +
  'without saying what it holds. Pass `aria-label` or `aria-labelledby` to Carousel.Root.'

const AUTOPLAY_CONTROL_WARNING =
  'Carousel: `autoplay` is on but no Carousel.AutoplayControl is rendered, so users cannot stop ' +
  'the rotation (WCAG 2.2.2 Pause, Stop, Hide). Render a Carousel.AutoplayControl inside ' +
  'Carousel.Root.'

// ---------------------------------------------------------------------------------------------
// Props
// ---------------------------------------------------------------------------------------------

/** The Root: a region with the role description; the app's `role` and name win. */
export function getCarouselRootProps(labels: CarouselLabels): Props {
  return { role: 'region', 'aria-roledescription': labels.root }
}

/**
 * The Viewport: the scroller on the axis, the snap type (`none` during a mouse drag) and the live
 * region (`aria-live` off while rotation runs, `aria-busy` while scrolling).
 */
export function getCarouselViewportProps(options: {
  id: string | undefined
  orientation: CarouselOrientation
  snapType: CarouselSnapType
  dragging: boolean
  scrolling: boolean
  ariaLive: 'off' | 'polite'
}): Props {
  const vertical = options.orientation === 'vertical'
  const axis = vertical ? 'y' : 'x'
  return {
    id: options.id,
    'aria-live': options.ariaLive,
    'aria-atomic': 'false',
    'aria-busy': options.scrolling ? 'true' : undefined,
    style: {
      [vertical ? 'overflowY' : 'overflowX']: 'auto',
      scrollSnapType: options.dragging ? 'none' : `${axis} ${options.snapType}`,
      [vertical ? 'overscrollBehaviorY' : 'overscrollBehaviorX']: 'contain',
      userSelect: options.dragging ? 'none' : undefined,
      WebkitUserSelect: options.dragging ? 'none' : undefined,
    },
  }
}

/**
 * A slide: a `group` with the role description and "N of M", or a `tabpanel` without the role
 * description when a TabList is rendered; `scroll-snap-align` on snap targets. The index is -1
 * until the slide is registered.
 */
export function getCarouselSlideProps(options: {
  index: number
  model: CarouselModel
  align: CarouselAlign
  tabPanel: boolean
  /** Whether the app names the slide (`aria-label` or `aria-labelledby`). */
  named: boolean
}): Props {
  const { index, model, align, tabPanel, named } = options
  const registered = index >= 0 && index < model.slideCount
  return {
    role: tabPanel ? 'tabpanel' : 'group',
    'aria-roledescription': tabPanel ? undefined : model.labels.slide,
    'aria-label':
      named || !registered
        ? undefined
        : getCarouselSlideName(model.labels, index, model.slideCount),
    style: { scrollSnapAlign: registered && model.snaps[index] ? align : undefined },
  }
}

/** Previous or Next: the target, `aria-controls` the Viewport, the name unless the app gives one. */
export function getCarouselControlProps(
  control: CarouselControl,
  options: { model: CarouselModel; viewportId: string | undefined; named: boolean },
) {
  const target = getCarouselControlState(control, options.model)
  return {
    disabled: target.disabled,
    props: {
      'aria-controls': options.viewportId,
      'aria-label': options.named ? undefined : options.model.labels[control],
    } as Props,
  }
}

/** AutoplayControl: what pressing it does, as its name; no `aria-pressed`. */
export function getCarouselAutoplayControlProps(options: {
  labels: CarouselLabels
  playing: boolean
  viewportId: string | undefined
  named: boolean
}): Props {
  return {
    'aria-controls': options.viewportId,
    'aria-label': options.named
      ? undefined
      : getCarouselAutoplayControlName(options.labels, options.playing),
  }
}

export function getCarouselTabListProps(options: {
  labels: CarouselLabels
  orientation: CarouselOrientation
  named: boolean
}): Props {
  return {
    role: 'tablist',
    'aria-label': options.named ? undefined : options.labels.tabList,
    'aria-orientation': options.orientation === 'vertical' ? 'vertical' : undefined,
  }
}

/** A tab: selected with its page, the roving tab stop, `aria-controls` the page's slides. */
export function getCarouselTabProps(options: {
  page: CarouselPage | undefined
  labels: CarouselLabels
  active: boolean
  tabStop: boolean
  slideIds: readonly (string | undefined)[]
  named: boolean
}): Props {
  const { page } = options
  const controls: string[] = []
  if (page) {
    for (let index = page.start; index <= page.end; index += 1) {
      const id = options.slideIds[index]
      if (id) {
        controls.push(id)
      }
    }
  }
  return {
    role: 'tab',
    'aria-selected': options.active,
    tabIndex: options.tabStop ? 0 : -1,
    'aria-controls': controls.length > 0 ? controls.join(' ') : undefined,
    'aria-label': options.named || !page ? undefined : getCarouselTabName(options.labels, page),
  }
}

// ---------------------------------------------------------------------------------------------
// The primitive
// ---------------------------------------------------------------------------------------------
/** What the renderer gives the Root: the text direction. */
export interface CarouselRenderer {
  rtl: boolean
}

const carouselOptions = /* @__PURE__ */ defineOptions({
  value: /* @__PURE__ */ opt.number({
    controlled: true,
    default: 0,
    reasons: [
      REASONS.previousPress,
      REASONS.nextPress,
      REASONS.itemPress,
      REASONS.keyboard,
      REASONS.scroll,
      REASONS.drag,
      REASONS.autoplay,
      REASONS.imperativeAction,
      REASONS.missing,
      REASONS.none,
    ],
    doc: 'The index of the current slide, 0-based. Use when controlled.',
  }),
  onValueChangeComplete: /* @__PURE__ */ opt.callback<(value: number) => void>({
    doc: 'Event handler called when the scroll that brought the value has settled.',
  }),
  orientation: /* @__PURE__ */ opt.enum(['horizontal', 'vertical'] as const, {
    default: 'horizontal',
    doc: 'The axis the slides scroll on.',
  }),
  align: /* @__PURE__ */ opt.enum(['start', 'center', 'end'] as const, {
    default: 'start',
    doc: 'Where a slide snaps in the Viewport.',
  }),
  slidesPerMove: /* @__PURE__ */ opt.value<CarouselSlidesPerMove>({
    default: 'auto',
    doc: "How far Previous and Next move: `'auto'` by a page (the slides in view), or a number of\nslides, which also makes only every Nth slide a snap position.",
  }),
  snapType: /* @__PURE__ */ opt.enum(['mandatory', 'proximity'] as const, {
    default: 'mandatory',
    doc: 'The CSS scroll snap strictness.',
  }),
  loop: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether Previous on the first page goes to the last page and Next on the last to the first.',
  }),
  autoplay: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the slides rotate automatically.',
  }),
  autoplayInterval: /* @__PURE__ */ opt.number({
    default: 5000,
    doc: 'The time each page is shown while rotating, in milliseconds.',
  }),
  playing: /* @__PURE__ */ opt.boolean({
    controlled: true,
    default: true,
    reasons: [
      REASONS.autoplayPress,
      REASONS.focusIn,
      REASONS.initial,
      REASONS.autoplay,
      REASONS.previousPress,
      REASONS.nextPress,
      REASONS.itemPress,
      REASONS.keyboard,
      REASONS.scroll,
      REASONS.drag,
      REASONS.imperativeAction,
    ],
    doc: 'Whether rotation runs. Use when controlled.',
  }),
  mouseDrag: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether a mouse drag scrolls the Viewport. Touch, pen and trackpads scroll it natively.',
  }),
  offscreenSlides: /* @__PURE__ */ opt.enum(['inert', 'interactive'] as const, {
    default: 'inert',
    doc: 'Whether a slide with no part in view is `inert`.',
  }),
  scrollBehavior: /* @__PURE__ */ opt.enum(['smooth', 'instant'] as const, {
    default: 'smooth',
    doc: "How the component's own scrolls move: always `'instant'` under\n`prefers-reduced-motion: reduce`.",
  }),
  labels: /* @__PURE__ */ opt.value<Partial<CarouselLabels>>({
    doc: 'The texts, in English by default. `{index}`, `{count}`, `{start}`, `{end}`, `{page}` and\n`{pageCount}` are replaced with 1-based numbers.',
  }),
  actionsRef: /* @__PURE__ */ opt.value<{ current: CarouselRootActions | null }>({
    doc: 'A ref to imperative actions: `scrollTo(index)`, `next()`, `previous()`, `play()` and `stop()`.',
  }),
  renderer: /* @__PURE__ */ opt.value<CarouselRenderer>(),
})

type CarouselFlags = ResolvedOptions<typeof carouselOptions>

export interface CarouselRootActions {
  scrollTo(index: number): void
  next(): void
  previous(): void
  play(): void
  stop(): void
}

/** The rotation's holds; `playing` is the controlled key. */
export type CarouselRotationFlags = Omit<CarouselRotationState, 'playing'>

/** The model of the last inputs, so the parts of one update share it. */
export interface CarouselModelCache {
  inputs: unknown[]
  model: CarouselModel | undefined
}

export interface CarouselStateView {
  readonly value: number
  readonly playing: boolean
  readonly rotation: CarouselRotationFlags
  /** The Slides' keys in DOM order, once bound. */
  readonly slides: readonly unknown[]
  /** The Slides' element ids, in DOM order. */
  readonly slideIds: readonly (string | undefined)[]
  readonly layout: CarouselLayout | null
  readonly view: CarouselView
  readonly scrolling: boolean
  readonly dragging: boolean
  /** The slide that holds focus, -1 for none. */
  readonly focusedSlide: number
  /** The page of the Tab that holds focus, which is then the tab stop; `null` outside the TabList. */
  readonly focusedPage: number | null
  readonly tabLists: number
  readonly autoplayControls: number
  readonly cache: CarouselModelCache
}

const EMPTY_VIEW: CarouselView = { offset: 0, inView: null }
const NO_FLAGS: CarouselRotationFlags = {
  hovered: false,
  hidden: false,
  dragging: false,
  userStarted: false,
}

/** The model the parts render: the value clamped to the Slides, the pages and the labels. */
export function getCarouselStateModel(state: CarouselStateView, options: CarouselFlags) {
  const inputs = [
    state.value,
    state.slides.length,
    state.layout,
    options.align,
    options.slidesPerMove,
    options.loop,
    options.labels,
  ]
  const { cache } = state
  if (!cache.model || inputs.some((input, index) => !Object.is(input, cache.inputs[index]))) {
    cache.inputs = inputs
    cache.model = getCarouselModel({
      value: state.value,
      slideCount: state.slides.length,
      layout: state.layout,
      align: options.align,
      slidesPerMove: options.slidesPerMove,
      loop: options.loop,
      labels: options.labels,
    })
  }
  return cache.model
}

const rotationOf = (state: CarouselStateView): CarouselRotationState => ({
  ...state.rotation,
  playing: state.playing,
})

const statusOf = (state: CarouselStateView, options: CarouselFlags) =>
  getCarouselRotationStatus(rotationOf(state), options.autoplay)

/** The pages a TabList's function children render, one Tab each. */
export const getCarouselPages = (state: CarouselStateView, options: CarouselFlags) =>
  getCarouselStateModel(state, options).pages

export interface CarouselApi {
  readonly controller: CarouselController
  /** The Root's element: the controller connects, `actionsRef` is set; returns the stop. */
  attachRoot(element: Element): () => void
  /** After every commit of the Root: aligns, runs the rotation and the checks. */
  sync(): void
  attachViewport(element: Element): () => void
  /** A Slide's element under its key; the order is the DOM's. Returns its removal. */
  attachSlide(key: unknown, element: Element): () => void
  /** Counts a mounted TabList or AutoplayControl; returns its removal. */
  count(part: 'tabLists' | 'autoplayControls'): () => void
  setFocusedPage(page: number | null): void
  dispatchRotation(event: CarouselRotationEvent, nativeEvent?: Event | undefined): void
}

const controllers = new WeakMap<object, CarouselController>()

const DOCUMENT_POSITION_FOLLOWING = 4

function createApi(context: Context<any, any>): CarouselApi {
  const state = () => context.state as CarouselStateView
  const options = () => context.options as CarouselFlags
  const set = (key: string, value: unknown) => context.set(key as never, value as never)
  const slides = new Map<unknown, Element>()

  const change = (value: number, details: CarouselChangeEventDetails) => {
    context.change(
      'value' as never,
      value as never,
      {
        reason: details.reason,
        event: details.event,
        trigger: details.trigger,
        shared: details,
      } as never,
    )
  }

  const dispatchRotation = (event: CarouselRotationEvent, nativeEvent?: Event) => {
    const previous = rotationOf(state())
    const result = reduceCarouselRotation(previous, event)
    let next = result.state
    if (result.change) {
      const details = createCarouselPlayingChangeDetails(result.change.reason, {
        event: nativeEvent,
      })
      context.change(
        'playing' as never,
        result.change.playing as never,
        { reason: details.reason, event: nativeEvent, shared: details } as never,
      )
      if (details.isCanceled) {
        next = { ...next, playing: previous.playing, userStarted: previous.userStarted }
      }
    }
    const flags = state().rotation
    if (
      flags.hovered !== next.hovered ||
      flags.hidden !== next.hidden ||
      flags.dragging !== next.dragging ||
      flags.userStarted !== next.userStarted
    ) {
      set('rotation', {
        hovered: next.hovered,
        hidden: next.hidden,
        dragging: next.dragging,
        userStarted: next.userStarted,
      })
    }
  }

  let controller = controllers.get(context.instance)
  if (!controller) {
    controller = new CarouselController(() => {
      const current = options()
      return {
        model: getCarouselStateModel(state(), current),
        orientation: current.orientation,
        rtl: Boolean(current.renderer?.rtl),
        scrollBehavior: current.scrollBehavior,
        snapType: current.snapType,
        mouseDrag: current.mouseDrag,
        autoplay: current.autoplay,
        autoplayInterval: current.autoplayInterval,
        rotation: rotationOf(state()),
        commit: change,
        complete: (value) => options().onValueChangeComplete?.(value),
        dispatchRotation,
        setLayout: (layout) => set('layout', layout),
        setView: (view) => set('view', view),
        setScrolling: (scrolling) => set('scrolling', scrolling),
        setDragging: (dragging) => set('dragging', dragging),
        setFocusedSlide: (index) => set('focusedSlide', index),
      }
    })
    controllers.set(context.instance, controller)
  }
  const carousel = controller

  const publishSlides = () => {
    const entries = [...slides]
    entries.sort(([, a], [, b]) =>
      a.compareDocumentPosition(b) & DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
    )
    const keys = entries.map(([key]) => key)
    const ids = entries.map(([, element]) => element.id || undefined)
    const last = state()
    if (keys.length !== last.slides.length || keys.some((key, i) => key !== last.slides[i])) {
      set('slides', keys)
    }
    if (ids.length !== last.slideIds.length || ids.some((id, i) => id !== last.slideIds[i])) {
      set('slideIds', ids)
    }
    carousel.setSlideElements(entries.map(([, element]) => element as HTMLElement))
  }

  const actions: CarouselRootActions = {
    scrollTo: (index) => carousel.scrollTo(index),
    next: () => carousel.move('next'),
    previous: () => carousel.move('previous'),
    play: () => dispatchRotation({ type: 'play' }),
    stop: () => dispatchRotation({ type: 'stop' }),
  }

  let adjusted: CarouselModel | undefined
  return {
    controller: carousel,
    attachRoot(element) {
      carousel.setRootElement(element as HTMLElement)
      carousel.connect()
      carousel.applyReducedMotion()
      let actionsRef = options().actionsRef
      if (actionsRef) actionsRef.current = actions
      const stopRef = context.instance.watch((tracker) => {
        const next = context.instance.view(tracker).options
          .actionsRef as CarouselFlags['actionsRef']
        if (next === actionsRef) return
        if (actionsRef) actionsRef.current = null
        actionsRef = next
        if (actionsRef) actionsRef.current = actions
      })
      return () => {
        stopRef()
        carousel.dispose()
        carousel.setRootElement(null)
        if (actionsRef) actionsRef.current = null
      }
    },
    sync() {
      carousel.sync()
      const model = getCarouselStateModel(state(), options())
      if (model.adjusted && model.slideCount > 0 && model !== adjusted) {
        adjusted = model
        change(model.value, createCarouselValueChangeDetails(model, REASONS.missing, model.value))
      }
      carousel.checkAutoplayControl(options().autoplay, state().autoplayControls > 0)
    },
    attachViewport(element) {
      carousel.setViewportElement(element as HTMLElement)
      return () => carousel.setViewportElement(null)
    },
    attachSlide(key, element) {
      slides.set(key, element)
      publishSlides()
      return () => {
        if (slides.get(key) === element) slides.delete(key)
        publishSlides()
      }
    },
    count(part) {
      set(part, state()[part] + 1)
      return () => set(part, state()[part] - 1)
    },
    setFocusedPage: (page) => set('focusedPage', page),
    dispatchRotation,
  }
}

const flag = (value: unknown) => (value ? '' : undefined)
const model = getCarouselStateModel

export interface CarouselNameProps {
  'aria-label'?: string | undefined
  'aria-labelledby'?: string | undefined
  /** Whether the part has children, which name it. */
  hasChildren?: boolean | undefined
}

const named = (props: CarouselNameProps, children = false) =>
  Boolean(props['aria-label'] || props['aria-labelledby'] || (children && props.hasChildren))

const nameProps = () => ({
  'aria-label': /* @__PURE__ */ opt.string({ internal: true }),
  'aria-labelledby': /* @__PURE__ */ opt.string({ internal: true }),
})

const childrenNameProps = () => ({
  ...nameProps(),
  hasChildren: /* @__PURE__ */ opt.boolean({ internal: true }),
})

const ownLabel = (_: unknown, __: unknown, props: CarouselNameProps) => props['aria-label']
const ownLabelledBy = (_: unknown, __: unknown, props: CarouselNameProps) =>
  props['aria-labelledby']

const nativeButtonProp = () =>
  /* @__PURE__ */ opt.boolean({
    default: true,
    doc: 'Whether the component renders a native `<button>` element when replacing it\nvia the `render` prop.\nSet to `false` if the rendered element is not a button (for example, `<div>`).',
  })

const controlProps = () => ({
  disabled: /* @__PURE__ */ opt.boolean({
    default: false,
    doc: 'Whether the control should ignore user interaction.',
  }),
  focusableWhenDisabled: /* @__PURE__ */ opt.boolean({
    default: true,
    doc: 'Whether the control stays focusable when it is disabled, with `aria-disabled`.\nWhen `false`, a disabled button gets the native `disabled` attribute.',
  }),
  nativeButton: nativeButtonProp(),
  ...childrenNameProps(),
})

export interface CarouselControlPartProps extends CarouselNameProps {
  disabled?: boolean | undefined
}

const isControlDisabled =
  (control: CarouselControl) =>
  (state: CarouselStateView, options: CarouselFlags, props: CarouselControlPartProps) =>
    Boolean(props.disabled) || getCarouselControlState(control, model(state, options)).disabled

const controlPressable = (control: CarouselControl) =>
  /* @__PURE__ */ pressable({
    slot: control,
    disabled: isControlDisabled(control),
    native: (_: unknown, props: { nativeButton?: boolean }) => props.nativeButton ?? true,
    focusableWhenDisabled: (_: unknown, props: { focusableWhenDisabled?: boolean }) =>
      props.focusableWhenDisabled ?? true,
  })

const controlSlot = (control: CarouselControl) => ({
  props: controlProps(),
  attrs: {
    'aria-controls': /* @__PURE__ */ ref('viewport'),
    'aria-label': (
      state: CarouselStateView,
      options: CarouselFlags,
      props: CarouselControlPartProps,
    ) => (named(props, true) ? props['aria-label'] : model(state, options).labels[control]),
    'aria-labelledby': ownLabelledBy,
    'data-disabled': (
      state: CarouselStateView,
      options: CarouselFlags,
      props: CarouselControlPartProps,
    ) => flag(isControlDisabled(control)(state, options, props)),
  },
  press: (
    { el, api, state, options, props }: { el: Element; api: CarouselApi } & Record<string, any>,
    event: Event,
  ) => {
    if (!isControlDisabled(control)(state, options, props)) {
      api.controller.press(control, event, el)
    }
  },
  state: (state: CarouselStateView, options: CarouselFlags, props: CarouselControlPartProps) => ({
    disabled: isControlDisabled(control)(state, options, props),
  }),
})

interface SlideProps extends CarouselNameProps {
  key: unknown
}

const slideIndex = (state: CarouselStateView, props: SlideProps) => state.slides.indexOf(props.key)

interface TabProps extends CarouselNameProps {
  page: number
  disabled?: boolean | undefined
  nativeButton?: boolean | undefined
}

const isTabActive = (state: CarouselStateView, options: CarouselFlags, props: TabProps) => {
  const current = model(state, options)
  return current.pageCount > 0 && current.page === props.page
}

const rootState = (state: CarouselStateView, options: CarouselFlags) => {
  const current = model(state, options)
  const edges = getCarouselEdges(current, state.view)
  return {
    orientation: options.orientation,
    scrolling: state.scrolling,
    dragging: state.dragging,
    playing: options.autoplay && state.playing,
    paused: statusOf(state, options).paused,
    atStart: edges.atStart,
    atEnd: edges.atEnd,
  }
}

const orientationAttr = (_: unknown, options: CarouselFlags) => options.orientation

/**
 * Carousel as a primitive (01 · The primitive): a Root whose `CarouselController`, one per
 * instance, measures the Viewport and the Slides, scrolls to the current slide, turns a user's
 * scroll or mouse drag into one change and runs the rotation, once the Root is bound; the
 * Viewport, a scroll-snap container and the live region; Slides indexed by their DOM order once
 * bound; Previous and Next (`pressable`); the AutoplayControl, present with `autoplay`; a TabList
 * of Tabs (`pressable`) that pick a page; and the Value. The model (the value clamped to the
 * Slides, the pages, the labels) is computed from the state, so the server renders it with no
 * Slide registered, as it did before.
 */
export const carouselPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'carousel',
  options: carouselOptions,
  uses: [
    controlPressable('previous'),
    controlPressable('next'),
    /* @__PURE__ */ pressable({
      slot: 'autoplayControl',
      disabled: () => false,
      native: (_: unknown, props: { nativeButton?: boolean }) => props.nativeButton ?? true,
    }),
    /* @__PURE__ */ pressable({
      slot: 'tab',
      disabled: (_: unknown, __: unknown, props: TabProps) => Boolean(props.disabled),
      native: (_: unknown, props: { nativeButton?: boolean }) => props.nativeButton ?? true,
      focusableWhenDisabled: () => true,
    }),
  ],
  state: () => ({
    rotation: NO_FLAGS,
    slides: [] as readonly unknown[],
    slideIds: [] as readonly (string | undefined)[],
    layout: null as CarouselLayout | null,
    view: EMPTY_VIEW,
    scrolling: false,
    dragging: false,
    focusedSlide: -1,
    focusedPage: null as number | null,
    tabLists: 0,
    autoplayControls: 0,
    cache: { inputs: [], model: undefined } as CarouselModelCache,
  }),
  api: (context) => createApi(context as never),
  slots: (slot) => ({
    root: slot({
      props: nameProps(),
      attrs: {
        role: 'region',
        'aria-roledescription': (state, options) => model(state, options).labels.root,
        'aria-label': ownLabel,
        'aria-labelledby': ownLabelledBy,
        'data-orientation': orientationAttr,
        'data-scrolling': (state) => flag(state.scrolling),
        'data-dragging': (state) => flag(state.dragging),
        'data-playing': (state, options) => flag(options.autoplay && state.playing),
        'data-paused': (state, options) => flag(statusOf(state, options).paused),
        'data-at-start': (state, options) =>
          flag(getCarouselEdges(model(state, options), state.view).atStart),
        'data-at-end': (state, options) =>
          flag(getCarouselEdges(model(state, options), state.view).atEnd),
      },
      bind: (el, part) => {
        const stop = part.api.attachRoot(el)
        const check = () => part.api.controller.checkName(named(part.props as CarouselNameProps))
        check()
        const stopProps = part.watchProps?.(check)
        return () => {
          stopProps?.()
          stop()
        }
      },
      state: rootState,
    }),
    viewport: slot({
      props: {
        renderBeforeHydration: /* @__PURE__ */ opt.boolean({
          default: false,
          doc: 'Whether to render an inline script that scrolls to the initial slide before React hydrates,\nso server-rendered HTML shows it at once.',
        }),
      },
      attrs: {
        'aria-live': (state, options) => statusOf(state, options).ariaLive,
        'aria-atomic': 'false',
        'aria-busy': (state) => (state.scrolling ? 'true' : undefined),
        style: (state, options) =>
          styleToString(
            getCarouselViewportProps({
              id: undefined,
              orientation: options.orientation,
              snapType: options.snapType,
              dragging: state.dragging,
              scrolling: state.scrolling,
              ariaLive: 'off',
            }).style as Record<string, unknown>,
          ),
        'data-orientation': orientationAttr,
        'data-scrolling': (state) => flag(state.scrolling),
        'data-dragging': (state) => flag(state.dragging),
      },
      bind: (el, part) => part.api.attachViewport(el),
      state: (state, options) => ({
        orientation: options.orientation,
        scrolling: state.scrolling,
        dragging: state.dragging,
      }),
    }),
    slide: slot({
      props: {
        key: /* @__PURE__ */ opt.value<unknown>({ internal: true }),
        ...nameProps(),
      },
      attrs: {
        // The renderer's key is a unique string: the id the Tabs' `aria-controls` name.
        id: (_, __, props) => `base-ui-${String((props as SlideProps).key)}`,
        role: (state) => (state.tabLists > 0 ? 'tabpanel' : 'group'),
        'aria-roledescription': (state, options) =>
          state.tabLists > 0 ? undefined : model(state, options).labels.slide,
        'aria-label': (state, options, props) => {
          const index = slideIndex(state, props as SlideProps)
          const current = model(state, options)
          if (named(props as CarouselNameProps) || index < 0 || index >= current.slideCount) {
            return (props as CarouselNameProps)['aria-label']
          }
          return getCarouselSlideName(current.labels, index, current.slideCount)
        },
        'aria-labelledby': ownLabelledBy,
        style: (state, options, props) => {
          const index = slideIndex(state, props as SlideProps)
          const current = model(state, options)
          return index >= 0 && index < current.slideCount && current.snaps[index]
            ? `scroll-snap-align: ${options.align};`
            : undefined
        },
        inert: (state, options, props) => {
          const index = slideIndex(state, props as SlideProps)
          return flag(
            isCarouselSlideInert({
              inView: index >= 0 ? state.view.inView?.[index] : undefined,
              focused: index >= 0 && state.focusedSlide === index,
              offscreenSlides: options.offscreenSlides as CarouselOffscreenSlides,
            }),
          )
        },
        'data-index': (state, _, props) => {
          const index = slideIndex(state, props as SlideProps)
          return index >= 0 ? String(index) : undefined
        },
        'data-active': (state, options, props) => {
          const index = slideIndex(state, props as SlideProps)
          const current = model(state, options)
          return flag(index >= 0 && index === current.value && current.slideCount > 0)
        },
        'data-in-view': (state, _, props) => {
          const index = slideIndex(state, props as SlideProps)
          return flag(index >= 0 && state.view.inView?.[index] === true)
        },
        'data-orientation': orientationAttr,
      },
      bind: (el, part) => part.api.attachSlide((part.props as SlideProps).key, el),
      state: (state, options, props) => {
        const index = slideIndex(state, props as SlideProps)
        const current = model(state, options)
        return {
          index,
          active: index >= 0 && index === current.value && current.slideCount > 0,
          inView: index >= 0 && state.view.inView?.[index] === true,
          orientation: options.orientation,
        }
      },
    }),
    previous: slot(controlSlot('previous')),
    next: slot(controlSlot('next')),
    autoplayControl: slot({
      props: {
        nativeButton: nativeButtonProp(),
        ...childrenNameProps(),
      },
      present: (_, options) => options.autoplay,
      instant: true,
      attrs: {
        'aria-controls': /* @__PURE__ */ ref('viewport'),
        'aria-label': (state, options, props) =>
          named(props as CarouselNameProps, true)
            ? (props as CarouselNameProps)['aria-label']
            : getCarouselAutoplayControlName(
                model(state, options).labels,
                options.autoplay && state.playing,
              ),
        'aria-labelledby': ownLabelledBy,
        'data-playing': (state, options) => flag(options.autoplay && state.playing),
      },
      press: ({ api }, event) => api.dispatchRotation({ type: 'control-press' }, event),
      bind: (_, part) => part.api.count('autoplayControls'),
      state: (state, options) => ({ playing: options.autoplay && state.playing }),
    }),
    tabList: slot({
      props: {
        activateOnFocus: /* @__PURE__ */ opt.boolean({
          default: true,
          doc: 'Whether moving focus with the arrow keys also selects the page.\nOtherwise, a page is selected with <kbd>Enter</kbd> or <kbd>Space</kbd>.',
        }),
        loopFocus: /* @__PURE__ */ opt.boolean({
          default: true,
          doc: 'Whether the arrow keys move focus from the last tab to the first and back.',
        }),
        ...nameProps(),
      },
      attrs: {
        role: 'tablist',
        'aria-label': (state, options, props) =>
          named(props as CarouselNameProps)
            ? (props as CarouselNameProps)['aria-label']
            : model(state, options).labels.tabList,
        'aria-labelledby': ownLabelledBy,
        'aria-orientation': (_, options) =>
          options.orientation === 'vertical' ? 'vertical' : undefined,
        'data-orientation': orientationAttr,
      },
      on: {
        keydown(event, { api, props }) {
          api.controller.handleTabListKeyDown(event, {
            activateOnFocus: props.activateOnFocus ?? true,
            loopFocus: props.loopFocus ?? true,
          })
        },
        focusout(event, { el, api }) {
          if (!contains(el, event.relatedTarget as Element | null)) api.setFocusedPage(null)
        },
      },
      bind: (_, part) => part.api.count('tabLists'),
      state: (_, options) => ({ orientation: options.orientation }),
    }),
    tab: slot({
      props: {
        page: /* @__PURE__ */ opt.number({
          required: true,
          doc: 'The page the tab selects, 0-based.',
        }),
        disabled: /* @__PURE__ */ opt.boolean({
          default: false,
          doc: 'Whether the tab should ignore user interaction.',
        }),
        nativeButton: nativeButtonProp(),
        ...childrenNameProps(),
      },
      attrs: {
        role: 'tab',
        'aria-selected': (state, options, props) =>
          String(isTabActive(state, options, props as TabProps)),
        tabindex: (state, options, props) => {
          const { focusedPage } = state
          const stop =
            focusedPage == null
              ? isTabActive(state, options, props as TabProps)
              : focusedPage === props.page
          return stop ? '0' : '-1'
        },
        'aria-controls': (state, options, props) => {
          const page = model(state, options).pages[props.page]
          const controls: string[] = []
          if (page) {
            for (let index = page.start; index <= page.end; index += 1) {
              const id = state.slideIds[index]
              if (id) controls.push(id)
            }
          }
          return controls.length > 0 ? controls.join(' ') : undefined
        },
        'aria-label': (state, options, props) => {
          const current = model(state, options)
          const page = current.pages[props.page]
          return named(props as CarouselNameProps, true) || !page
            ? (props as CarouselNameProps)['aria-label']
            : getCarouselTabName(current.labels, page)
        },
        'aria-labelledby': ownLabelledBy,
        'data-index': (_, __, props) => String(props.page),
        'data-active': (state, options, props) =>
          flag(isTabActive(state, options, props as TabProps)),
        'data-disabled': (_, __, props) => flag(props.disabled),
      },
      on: {
        focus(_, { api, props }) {
          api.setFocusedPage(props.page)
        },
      },
      press: ({ el, api, props }, event) => {
        if (!props.disabled) api.controller.selectPage(props.page, REASONS.itemPress, event, el)
      },
      bind: (el, part) => {
        const props = () => part.props as TabProps
        let page = props().page
        let disabled = Boolean(props().disabled)
        let release = part.api.controller.setTabElement(page, el as HTMLElement, disabled)
        const stop = part.watchProps?.(() => {
          if (page === props().page && disabled === Boolean(props().disabled)) return
          release()
          page = props().page
          disabled = Boolean(props().disabled)
          release = part.api.controller.setTabElement(page, el as HTMLElement, disabled)
        })
        return () => {
          stop?.()
          release()
        }
      },
      state: (state, options, props) => ({
        index: props.page,
        active: isTabActive(state, options, props as TabProps),
        disabled: Boolean(props.disabled),
      }),
    }),
    value: slot({
      state: (state, options) => {
        const current = model(state, options)
        return { value: current.value, page: current.page, pageCount: current.pageCount }
      },
    }),
  }),
})

/** The element each part renders as (`scripts/ui/gen-parts.ts`). */
export const carouselTags = {
  root: 'div',
  viewport: 'div',
  slide: 'div',
  previous: 'button',
  next: 'button',
  autoplayControl: 'button',
  tabList: 'div',
  tab: 'button',
  value: 'span',
} as const

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
const CONTROL_ELEMENT_PROPS = {
  className: { type: 'string | ((state: CarouselControlState) => string | undefined)' },
  style: {
    type: 'React.CSSProperties | ((state: CarouselControlState) => React.CSSProperties | undefined)',
  },
  render: {
    type: 'React.ReactElement<unknown, string | React.JSXElementConstructor<any>> | ComponentRenderFn<HTMLProps, CarouselControlState>',
  },
}

/** The text of the docs data (`scripts/ui/docs/primitive.ts`): what the descriptors cannot hold. */
export const carouselDocs = {
  component: 'Carousel',
  source: 'packages/ui-dom/src/carousel.ts',
  parts: {
    Root: {
      slot: 'root',
      export: 'CarouselRoot',
      description:
        'Groups all parts of the carousel: a region with the role description "carousel".\nRenders a `<div>` element.',
      options: true,
      props: {
        defaultValue: {
          description:
            'The index of the slide shown when the component is initially rendered. Use when uncontrolled.',
        },
        onValueChange: {
          type: '((value: number, eventDetails: CarouselRootChangeEventDetails) => void)',
          description:
            'Event handler called when the current slide changes. `eventDetails` has the `page` of the new\nvalue, 0-based, and the `pageCount`.',
        },
        onValueChangeComplete: { type: '((value: number) => void)' },
        orientation: { type: 'CarouselOrientation' },
        align: { type: 'CarouselAlign' },
        slidesPerMove: { type: 'CarouselSlidesPerMove' },
        snapType: { type: 'CarouselSnapType' },
        defaultPlaying: {
          description:
            'Whether rotation runs when the component is initially rendered, with `autoplay`. Under\n`prefers-reduced-motion: reduce` it starts stopped. Use when uncontrolled.',
        },
        onPlayingChange: {
          type: '((playing: boolean, eventDetails: CarouselRootPlayingChangeEventDetails) => void)',
          description: 'Event handler called when rotation starts or stops.',
        },
        offscreenSlides: { type: 'CarouselOffscreenSlides' },
        scrollBehavior: { type: 'CarouselScrollBehavior' },
        labels: { type: 'Partial<CarouselLabels>' },
        actionsRef: { type: 'React.RefObject<CarouselRootActions | null>' },
      },
      attributes: {
        'data-orientation': 'The axis the slides scroll on.',
        'data-scrolling': 'Present while the Viewport is scrolling.',
        'data-dragging': 'Present while a mouse drag is in progress.',
        'data-playing': 'Present while rotation is on.',
        'data-paused': 'Present while rotation is on but held by hover, a hidden page or a drag.',
        'data-at-start': 'Present when the Viewport shows the start of its range.',
        'data-at-end': 'Present when the Viewport shows the end of its range.',
      },
    },
    Viewport: {
      slot: 'viewport',
      export: 'CarouselViewport',
      accepted: ['id'],
      description:
        "The scroll container that holds the slides, and the carousel's live region.\nRenders a `<div>` element.",
      attributes: {
        'data-orientation': 'The axis the slides scroll on.',
        'data-scrolling': 'Present while the Viewport is scrolling.',
        'data-dragging': 'Present while a mouse drag is in progress.',
      },
    },
    Slide: {
      slot: 'slide',
      export: 'CarouselSlide',
      accepted: ['id'],
      description:
        'A slide: a group named "N of M", or a tab panel when the carousel has a TabList. Its index is\nits position among the slides.\nRenders a `<div>` element.',
      attributes: {
        'data-index': "The slide's index among the slides, 0-based.",
        'data-active': 'Present when the slide is the current value.',
        'data-in-view': 'Present when part of the slide is in view.',
        'data-orientation': 'The axis the slides scroll on.',
      },
    },
    Previous: {
      slot: 'previous',
      export: 'CarouselPrevious',
      description:
        'Goes to the previous page, or to the start of the current one when a scroll rested past it. It is `aria-disabled`, not `disabled`, on the first page without `loop`, so it keeps focus.\nRenders a `<button>` element.',
      props: CONTROL_ELEMENT_PROPS,
      attributes: { 'data-disabled': 'Present when the control is disabled.' },
    },
    Next: {
      slot: 'next',
      export: 'CarouselNext',
      description:
        'Goes to the next page. It is `aria-disabled`, not `disabled`, on the last page without `loop`, so it keeps focus.\nRenders a `<button>` element.',
      props: CONTROL_ELEMENT_PROPS,
      attributes: { 'data-disabled': 'Present when the control is disabled.' },
    },
    AutoplayControl: {
      slot: 'autoplayControl',
      export: 'CarouselAutoplayControl',
      description:
        'Starts and stops the rotation; named by what pressing it does. Not rendered without `autoplay`\non the Root.\nRenders a `<button>` element.',
      attributes: { 'data-playing': 'Present while rotation is on.' },
    },
    TabList: {
      slot: 'tabList',
      export: 'CarouselTabList',
      description:
        'Groups the tabs that pick a page, one per page, as one Tab stop: the arrow keys move focus and,\nwith `activateOnFocus`, select the page.\nRenders a `<div>` element.',
      props: {
        children: {
          type: 'React.ReactNode | ((page: CarouselTabListPage, index: number) => React.ReactNode)',
          description: 'The tabs, or a function that renders the tab of each page.',
        },
      },
      attributes: { 'data-orientation': 'The axis the slides scroll on.' },
    },
    Tab: {
      slot: 'tab',
      export: 'CarouselTab',
      description:
        'Selects a page and scrolls to it; selected while its page is the current one.\nRenders a `<button>` element.',
      attributes: {
        'data-index': 'The page of the tab, 0-based.',
        'data-active': "Present when the tab's page is the current one.",
        'data-disabled': 'Present when the tab is disabled.',
      },
    },
    Value: {
      slot: 'value',
      export: 'CarouselValue',
      description:
        'The current page as text, "2 of 5". Plain text, not a live region: the Viewport is.\nRenders a `<span>` element.',
      props: {
        children: {
          type: 'React.ReactNode | ((state: CarouselValueState) => React.ReactNode)',
          description:
            'The text, or a function of the current slide, the current page and the page count.',
        },
      },
      attributes: {},
    },
  },
}

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const carouselSamples = {
  value: [0, 2],
  defaultValue: [undefined, 2],
}

export const carouselTree: PartTree = {
  component: 'Carousel',
  root: {
    part: 'Root',
    options: true,
    props: { 'aria-label': 'Featured' },
    bind: { value: 'value' },
    handlers: { onValueChange: 'value?' },
    children: [
      { part: 'Previous' },
      { part: 'Next' },
      { part: 'AutoplayControl' },
      {
        part: 'Viewport',
        bind: { renderBeforeHydration: 'renderBeforeHydration' },
        children: [
          { part: 'Slide', children: ['A'] },
          { part: 'Slide', children: ['B'] },
          { part: 'Slide', children: ['C'] },
          { part: 'Slide', children: ['D'] },
        ],
      },
      {
        part: 'TabList',
        when: 'tabs',
        children: [
          { part: 'Tab', props: { page: 0 } },
          { part: 'Tab', props: { page: 1 } },
        ],
      },
      { part: 'Value' },
    ],
  },
}
