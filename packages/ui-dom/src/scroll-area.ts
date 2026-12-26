import {
  computeScrollAreaLayout,
  DEFAULT_HIDDEN_STATE,
  DEFAULT_OVERFLOW_EDGES,
  DEFAULT_SIZE,
  getCornerStyle,
  getMaxThumbOffset,
  getScrollAreaRootState,
  getScrollAreaRootStyle,
  getScrollbarStyle,
  getThumbStyle,
  getViewportTabIndex,
  normalizeOverflowEdgeThreshold,
  SCROLL_AREA_CONTENT_STYLE,
  getScrollbarWheelScrollPosition,
  getThumbDragScrollPosition,
  getTrackPressScrollPosition,
  isSameViewportMetrics,
  pickState,
  SCROLL_AREA_VARS,
  SCROLL_END_TIMEOUT,
  SCROLL_TIMEOUT,
} from '@hamur/ui-core'
import type {
  Coords,
  HiddenState,
  OverflowEdgeThreshold,
  OverflowEdgeThresholdInput,
  OverflowEdges,
  ScrollAreaOrientation,
  Size,
} from '@hamur/ui-core'
import { addEventListener } from '@hamur/ui-utils/addEventListener'
import { NOOP } from '@hamur/ui-utils/empty'
import { platform } from '@hamur/ui-utils/platform'
import { contains, getTarget } from '@hamur/ui-utils/shadowDom'
import { Timeout } from '@hamur/ui-utils/useTimeout'
import { getComputedStyle } from '@floating-ui/utils/dom'
import { defineOptions, definePrimitive, opt } from '@hamur/ui-core/primitive/index'
import type { AnyInstance, Context, ResolvedOptions } from '@hamur/ui-core/primitive/index'
import type { PartTree } from '@hamur/ui-core/primitive/index'

/** The sum of an element's margin or padding at both ends of an axis (0 without an element). */
export function getOffset(
  element: Element | null,
  prop: 'margin' | 'padding',
  axis: 'x' | 'y',
): number {
  if (!element) {
    return 0
  }

  const styles = getComputedStyle(element)
  const key = `${prop}${axis === 'x' ? 'Inline' : 'Block'}` as const
  const start = parseFloat(styles[`${key}Start`])

  // Safari misreports `marginInlineEnd` in RTL.
  // We have to assume the start/end values are symmetrical, which is likely.
  if (axis === 'x' && prop === 'margin') {
    return start * 2
  }

  return start + parseFloat(styles[`${key}End`])
}

/** Excludes infinite animations, whose finished promises never resolve while they run. */
function getFiniteAnimations(element: Element, options?: GetAnimationsOptions) {
  return element.getAnimations(options).filter((animation) => {
    const timing = animation.effect?.getTiming()
    return timing?.duration !== Infinity && timing?.iterations !== Infinity
  })
}

const OVERFLOW_EDGE_VARS = [
  SCROLL_AREA_VARS.overflowXStart,
  SCROLL_AREA_VARS.overflowXEnd,
  SCROLL_AREA_VARS.overflowYStart,
  SCROLL_AREA_VARS.overflowYEnd,
]

// Ensures the CSS properties are registered once, however many scroll areas are mounted.
let scrollAreaOverflowVarsRegistered = false

/**
 * Removes inheritance of the scroll area overflow CSS variables, which improves rendering
 * performance in complex scroll areas with deep subtrees. Instead, each child must opt in to
 * using these properties by specifying `inherit`.
 * See https://motion.dev/blog/web-animation-performance-tier-list
 * under the "Improving CSS variable performance" section.
 */
export function removeScrollAreaCSSVariableInheritance() {
  if (
    scrollAreaOverflowVarsRegistered ||
    // When `inherits: false`, specifying `inherit` on child elements doesn't work in Safari. To
    // let CSS features work correctly, this optimization must be skipped.
    platform.engine.webkit
  ) {
    return
  }

  if (typeof CSS !== 'undefined' && 'registerProperty' in CSS) {
    OVERFLOW_EDGE_VARS.forEach((name) => {
      try {
        CSS.registerProperty({
          name,
          syntax: '<length>',
          inherits: false,
          initialValue: '0px',
        })
      } catch {
        /* ignore already-registered */
      }
    })
  }

  scrollAreaOverflowVarsRegistered = true
}

export interface ScrollAreaPointerEvent {
  button: number
  buttons: number
  pointerId: number
  clientX: number
  clientY: number
  pointerType: string
  target: EventTarget | null
  currentTarget: Element
  preventDefault(): void
}

export interface ScrollAreaRootParams {
  getRoot(): HTMLElement | null
  getViewport(): HTMLElement | null
  getThumb(orientation: ScrollAreaOrientation): HTMLElement | null
  getScrollbar(orientation: ScrollAreaOrientation): HTMLElement | null
  setScrollingX(scrolling: boolean): void
  setScrollingY(scrolling: boolean): void
  setHovering(hovering: boolean): void
  setTouchModality(touch: boolean): void
}

/**
 * The root's pointer and scroll session: the scrolling flags with their timeouts, the touch and
 * hover modality, and the thumb drag, which scrolls the viewport and holds pointer capture.
 */
export class ScrollAreaRootController {
  private activePointerId: number | null = null
  private startY = 0
  private startX = 0
  private startScrollTop = 0
  private startScrollLeft = 0
  private currentOrientation: ScrollAreaOrientation = 'vertical'
  private scrollPosition: Coords = { x: 0, y: 0 }
  private savedSnapType: string | null = null
  private readonly scrollYTimeout = new Timeout()
  private readonly scrollXTimeout = new Timeout()

  constructor(private readonly getParams: () => ScrollAreaRootParams) {}

  dispose = () => {
    this.scrollYTimeout.clear()
    this.scrollXTimeout.clear()
  }

  startScrolling(vertical: boolean) {
    const params = this.getParams()
    const setScrolling = vertical ? params.setScrollingY : params.setScrollingX
    const timeout = vertical ? this.scrollYTimeout : this.scrollXTimeout

    setScrolling(true)
    timeout.start(SCROLL_TIMEOUT, () => {
      setScrolling(false)
    })
  }

  handleScroll = (scrollPosition: Coords) => {
    const offsetX = scrollPosition.x - this.scrollPosition.x
    const offsetY = scrollPosition.y - this.scrollPosition.y

    this.scrollPosition = scrollPosition

    if (offsetY !== 0) {
      this.startScrolling(true)
    }

    if (offsetX !== 0) {
      this.startScrolling(false)
    }
  }

  // CSS scroll snap forces every programmatic scroll to land on a snap point, making thumb
  // dragging jump between snap points. Native scrollbars suppress snapping while dragging, so
  // disable it until the pointer is released; restoring the value re-snaps the viewport. The save
  // is guarded so a second pointer during an active drag can't clobber the saved value with `none`.
  disableViewportSnap = () => {
    const viewportEl = this.getParams().getViewport()
    if (viewportEl && this.savedSnapType === null) {
      this.savedSnapType = viewportEl.style.scrollSnapType
      viewportEl.style.scrollSnapType = 'none'
    }
  }

  private getCurrentThumb() {
    return this.getParams().getThumb(this.currentOrientation)
  }

  handlePointerDown = (event: ScrollAreaPointerEvent) => {
    if (event.button !== 0) {
      return
    }

    if (this.activePointerId !== null) {
      const activeThumb = this.getCurrentThumb()
      // A live drag holds capture for the active pointer: ignore other pointers. No capture means
      // the release went missing entirely (silent capture drop with an id that never reappears,
      // e.g. a lost touch contact), so let the new pointer take over the latch instead of leaving
      // dragging dead.
      if (activeThumb?.hasPointerCapture(this.activePointerId)) {
        return
      }
    }

    this.activePointerId = event.pointerId
    this.startY = event.clientY
    this.startX = event.clientX
    this.currentOrientation = event.currentTarget.getAttribute(
      'data-orientation',
    ) as ScrollAreaOrientation

    const viewportEl = this.getParams().getViewport()
    if (viewportEl) {
      this.startScrollTop = viewportEl.scrollTop
      this.startScrollLeft = viewportEl.scrollLeft
      this.disableViewportSnap()
    }

    this.getCurrentThumb()?.setPointerCapture(event.pointerId)
  }

  handlePointerUp = (event: Pick<ScrollAreaPointerEvent, 'pointerId'>) => {
    if (event.pointerId !== this.activePointerId) {
      return
    }

    const params = this.getParams()
    this.activePointerId = null
    // Clear the drag's scrolling state immediately rather than waiting for the `SCROLL_TIMEOUT`
    // timer armed by the last drag move, so every release path (real, `pointercancel`, or the
    // missed-release fallback) behaves the same.
    ;(this.currentOrientation === 'vertical' ? params.setScrollingY : params.setScrollingX)(false)

    if (this.savedSnapType !== null) {
      const viewportEl = params.getViewport()
      if (viewportEl) {
        viewportEl.style.scrollSnapType = this.savedSnapType
      }
      this.savedSnapType = null
    }

    const thumb = this.getCurrentThumb()
    // `pointercancel` releases capture implicitly, so guard against releasing a capture we no
    // longer hold (which would throw).
    if (thumb?.hasPointerCapture(event.pointerId)) {
      thumb.releasePointerCapture(event.pointerId)
    }
  }

  handlePointerMove = (event: ScrollAreaPointerEvent) => {
    if (event.pointerId !== this.activePointerId) {
      return
    }

    // The release can go missing entirely (e.g. the browser drops pointer capture while the
    // scrollbar is hidden mid-drag), leaving the drag latched so a buttonless hover over the thumb
    // scrolls the viewport. Treat a move without the primary button held (`buttons` bit 1 unset)
    // as the missed release.
    if (event.buttons % 2 === 0) {
      this.handlePointerUp(event)
      return
    }

    const params = this.getParams()
    const viewportEl = params.getViewport()
    if (!viewportEl) {
      return
    }

    const vertical = this.currentOrientation === 'vertical'
    const thumbEl = params.getThumb(this.currentOrientation)
    const scrollbarEl = params.getScrollbar(this.currentOrientation)
    if (!thumbEl || !scrollbarEl) {
      return
    }

    const axis = vertical ? 'y' : 'x'
    const maxThumbOffset = getMaxThumbOffset({
      trackSize: vertical ? scrollbarEl.offsetHeight : scrollbarEl.offsetWidth,
      thumbSize: vertical ? thumbEl.offsetHeight : thumbEl.offsetWidth,
      scrollbarOffset: getOffset(scrollbarEl, 'padding', axis),
      thumbOffset: getOffset(thumbEl, 'margin', axis),
    })

    const nextScroll = getThumbDragScrollPosition({
      delta: vertical ? event.clientY - this.startY : event.clientX - this.startX,
      maxThumbOffset,
      scrollableSize: vertical ? viewportEl.scrollHeight : viewportEl.scrollWidth,
      viewportSize: vertical ? viewportEl.clientHeight : viewportEl.clientWidth,
      startScroll: vertical ? this.startScrollTop : this.startScrollLeft,
    })

    if (vertical) {
      viewportEl.scrollTop = nextScroll
    } else {
      viewportEl.scrollLeft = nextScroll
    }
    event.preventDefault()

    this.startScrolling(vertical)
  }

  handleTouchModalityChange = (event: Pick<ScrollAreaPointerEvent, 'pointerType'>) => {
    this.getParams().setTouchModality(event.pointerType === 'touch')
  }

  handlePointerEnterOrMove = (event: ScrollAreaPointerEvent) => {
    this.handleTouchModalityChange(event)

    if (event.pointerType !== 'touch') {
      const isTargetRootChild = contains(this.getParams().getRoot(), event.target as Element)
      this.getParams().setHovering(isTargetRootChild)
    }
  }
}

type Updater<T> = (update: (prev: T) => T) => void

export interface ScrollAreaViewportParams {
  getViewport(): HTMLElement | null
  getScrollbarY(): HTMLElement | null
  getScrollbarX(): HTMLElement | null
  getThumbY(): HTMLElement | null
  getThumbX(): HTMLElement | null
  getCorner(): HTMLElement | null
  isRtl(): boolean
  getCornerSize(): Size
  getOverflowEdgeThreshold(): OverflowEdgeThreshold
  setHasMeasuredScrollbar(measured: boolean): void
  updateThumbSize: Updater<Size>
  updateCornerSize: Updater<Size>
  updateHiddenState: Updater<HiddenState>
  updateOverflowEdges: Updater<OverflowEdges>
  setHovering(hovering: boolean): void
  handleScroll(coords: Coords): void
  isTouchModality(): boolean
}

/**
 * The viewport's measurement: the thumbs' sizes and positions, the hidden state and the overflow
 * edges, kept in step with the scroll position and with resizes, and the user-versus-programmatic
 * scroll attribution.
 */
export class ScrollAreaViewportController {
  private programmaticScroll = true
  private lastMeasuredViewportMetrics: [number, number, number, number] = [NaN, NaN, NaN, NaN]
  private readonly scrollEndTimeout = new Timeout()
  private readonly waitForAnimationsTimeout = new Timeout()

  constructor(private readonly getParams: () => ScrollAreaViewportParams) {}

  dispose = () => {
    this.scrollEndTimeout.clear()
    this.waitForAnimationsTimeout.clear()
  }

  computeThumbPosition = () => {
    const params = this.getParams()
    const viewportEl = params.getViewport()
    const scrollbarYEl = params.getScrollbarY()
    const scrollbarXEl = params.getScrollbarX()
    const thumbYEl = params.getThumbY()
    const thumbXEl = params.getThumbX()
    const cornerEl = params.getCorner()

    if (!viewportEl) {
      return
    }

    const scrollableContentHeight = viewportEl.scrollHeight
    const scrollableContentWidth = viewportEl.scrollWidth
    const isFirstMeasurement = Number.isNaN(this.lastMeasuredViewportMetrics[0])

    this.lastMeasuredViewportMetrics[0] = viewportEl.clientHeight
    this.lastMeasuredViewportMetrics[1] = scrollableContentHeight
    this.lastMeasuredViewportMetrics[2] = viewportEl.clientWidth
    this.lastMeasuredViewportMetrics[3] = scrollableContentWidth

    if (isFirstMeasurement) {
      params.setHasMeasuredScrollbar(true)
    }

    if (scrollableContentHeight === 0 || scrollableContentWidth === 0) {
      return
    }

    const layout = computeScrollAreaLayout({
      scrollHeight: scrollableContentHeight,
      scrollWidth: scrollableContentWidth,
      clientHeight: viewportEl.clientHeight,
      clientWidth: viewportEl.clientWidth,
      scrollTop: viewportEl.scrollTop,
      scrollLeft: viewportEl.scrollLeft,
      rtl: params.isRtl(),
      cornerSize: params.getCornerSize(),
      scrollbarX: scrollbarXEl
        ? {
            offsetWidth: scrollbarXEl.offsetWidth,
            offsetHeight: scrollbarXEl.offsetHeight,
            paddingOffset: getOffset(scrollbarXEl, 'padding', 'x'),
          }
        : null,
      scrollbarY: scrollbarYEl
        ? {
            offsetWidth: scrollbarYEl.offsetWidth,
            offsetHeight: scrollbarYEl.offsetHeight,
            paddingOffset: getOffset(scrollbarYEl, 'padding', 'y'),
          }
        : null,
      thumbXOffset: getOffset(thumbXEl, 'margin', 'x'),
      thumbYOffset: getOffset(thumbYEl, 'margin', 'y'),
      overflowEdgeThreshold: params.getOverflowEdgeThreshold(),
    })

    params.updateThumbSize((prevSize) => pickState(prevSize, layout.thumbSize))

    // Passing an empty string removes the override, restoring the resting `var(...)` size.
    if (thumbYEl && layout.thumbY) {
      thumbYEl.style.setProperty(
        SCROLL_AREA_VARS.thumbHeight,
        layout.thumbY.sizeOverride === null ? '' : `${layout.thumbY.sizeOverride}px`,
      )
      thumbYEl.style.transform = `translate3d(0,${layout.thumbY.translate}px,0)`
    }

    if (thumbXEl && layout.thumbX) {
      thumbXEl.style.setProperty(
        SCROLL_AREA_VARS.thumbWidth,
        layout.thumbX.sizeOverride === null ? '' : `${layout.thumbX.sizeOverride}px`,
      )
      thumbXEl.style.transform = `translate3d(${layout.thumbX.translate}px,0,0)`
    }

    const { overflowMetrics } = layout
    const overflowMetricsPx = [
      overflowMetrics.xStart,
      overflowMetrics.xEnd,
      overflowMetrics.yStart,
      overflowMetrics.yEnd,
    ]
    OVERFLOW_EDGE_VARS.forEach((cssVar, index) => {
      viewportEl.style.setProperty(cssVar, `${overflowMetricsPx[index]}px`)
    })

    if (cornerEl) {
      // Bail when the size is unchanged (like the thumb size above); otherwise a fresh object on
      // every scroll frame rebuilds the root context and re-renders every scroll-area part.
      params.updateCornerSize((prevSize) => pickState(prevSize, layout.cornerSize))
    }

    params.updateHiddenState((prevState) => pickState(prevState, layout.hiddenState))
    params.updateOverflowEdges((prev) => pickState(prev, layout.overflowEdges))
  }

  /** Observes the viewport's size, and the animations that move its content. Returns the cleanup. */
  observeViewport(): () => void {
    const viewport = this.getParams().getViewport()
    if (typeof ResizeObserver === 'undefined' || !viewport) {
      return NOOP
    }

    let hasInitialized = false
    const resizeObserver = new ResizeObserver(() => {
      // Avoid duplicate mount-time recompute when observer data matches what the mount scheduling
      // pass already measured. If dimensions changed before the first observer delivery, keep the
      // recompute so overflow transitions stay in sync.
      if (!hasInitialized) {
        hasInitialized = true
        if (isSameViewportMetrics(this.lastMeasuredViewportMetrics, viewport)) {
          return
        }
      }

      this.computeThumbPosition()
    })

    resizeObserver.observe(viewport)

    // Wait for subtree animations to finish, then recompute thumb geometry that may have been
    // affected by transform-based animations.
    this.waitForAnimationsTimeout.start(0, () => {
      const animations = getFiniteAnimations(viewport, { subtree: true })
      if (animations.length === 0) {
        return
      }

      // `allSettled` never rejects, but `computeThumbPosition` can still run against a torn-down
      // tree once the animations resolve. Swallow instead of leaking an unhandled rejection.
      // Discard fulfilled Animation values so unfinished animations cannot retain their targets.
      Promise.allSettled(animations.map((animation) => animation.finished.then(NOOP)))
        .then(this.computeThumbPosition)
        .catch(() => {})
    })

    return () => {
      resizeObserver.disconnect()
      this.waitForAnimationsTimeout.clear()
    }
  }

  /** `onMouseEnter` doesn't fire upon load, so check whether the viewport is already hovered. */
  syncHover() {
    if (this.getParams().getViewport()?.matches(':hover')) {
      this.getParams().setHovering(true)
    }
  }

  handleUserInteraction = () => {
    this.programmaticScroll = false
  }

  handleScrollEvent = () => {
    const params = this.getParams()
    const viewport = params.getViewport()
    if (!viewport) {
      return
    }

    this.computeThumbPosition()

    // WebKit consumes a touch that catches an in-flight momentum scroll or rubber-band bounce
    // without dispatching any DOM events for the whole gesture (not even `touchstart`), so scrolls
    // cannot be attributed to the user through events. Treat every scroll in touch modality as
    // user-driven instead.
    if (params.isTouchModality() || !this.programmaticScroll) {
      params.handleScroll({ x: viewport.scrollLeft, y: viewport.scrollTop })
    }

    // Debounce the restoration of the programmatic flag so that it only flips back to `true` once
    // scrolling has come to a rest. This ensures that momentum scrolling (where no further
    // user-interaction events fire) is still treated as user-driven. 100 ms without scroll events
    // is about scroll end.
    // https://developer.mozilla.org/en-US/docs/Web/API/Element/scrollend_event
    this.scrollEndTimeout.start(SCROLL_END_TIMEOUT, () => {
      this.programmaticScroll = true
    })
  }
}

/** Observes the content's size; returns the cleanup. */
export function observeScrollAreaContent(
  content: HTMLElement | null,
  computeOnInitialResize: boolean,
  computeThumbPosition: () => void,
) {
  if (typeof ResizeObserver === 'undefined') {
    return undefined
  }

  let hasInitialized = false
  const resizeObserver = new ResizeObserver(() => {
    if (!hasInitialized) {
      hasInitialized = true

      // ResizeObserver fires once upon observing. Skip that initial call to avoid
      // double-calculating the thumb position on mount, unless the content mounted after the
      // viewport's initial measurement (in which case this fire is what brings the overflow state
      // in sync).
      if (!computeOnInitialResize) {
        return
      }
    }

    computeThumbPosition()
  })

  if (content) {
    resizeObserver.observe(content)
  }

  return () => {
    resizeObserver.disconnect()
  }
}

export interface ScrollbarPressEvent {
  clientX: number
  clientY: number
}

export interface ScrollbarParams {
  vertical: boolean
  rtl: boolean
  getViewport(): HTMLElement | null
  getScrollbar(): HTMLElement | null
  getThumb(): HTMLElement | null
  disableViewportSnap(): void
  handleScroll(coords: Coords): void
}

/**
 * A press on the track (not on the thumb): jumps the viewport to the pressed position. Returns
 * whether the press handler should go on to start a drag.
 */
export function handleScrollbarTrackPress(event: ScrollbarPressEvent, params: ScrollbarParams) {
  const { vertical } = params
  const thumbEl = params.getThumb()
  const viewportEl = params.getViewport()
  if (!viewportEl) {
    return false
  }

  const scrollbarEl = params.getScrollbar()
  if (!thumbEl || !scrollbarEl) {
    return false
  }

  const axis = vertical ? 'y' : 'x'
  const trackRect = scrollbarEl.getBoundingClientRect()
  const scrollPosition = getTrackPressScrollPosition({
    pointerPosition: vertical ? event.clientY - trackRect.top : event.clientX - trackRect.left,
    thumbSize: vertical ? thumbEl.offsetHeight : thumbEl.offsetWidth,
    thumbOffset: getOffset(thumbEl, 'margin', axis),
    scrollbarOffset: getOffset(scrollbarEl, 'padding', axis),
    trackSize: vertical ? scrollbarEl.offsetHeight : scrollbarEl.offsetWidth,
    scrollableSize: vertical ? viewportEl.scrollHeight : viewportEl.scrollWidth,
    viewportSize: vertical ? viewportEl.clientHeight : viewportEl.clientWidth,
    vertical,
    rtl: params.rtl,
  })
  if (scrollPosition === null) {
    return false
  }

  // Disable snapping before the jump-to-click assignment, or the assigned position quantizes to
  // the nearest snap point and the thumb stays offset from the pointer for the whole drag. The
  // thumb-drag path re-runs this as a guarded no-op.
  params.disableViewportSnap()

  if (vertical) {
    viewportEl.scrollTop = scrollPosition
  } else {
    viewportEl.scrollLeft = scrollPosition
  }

  params.handleScroll({ x: viewportEl.scrollLeft, y: viewportEl.scrollTop })
  return true
}

/** Scrolls the viewport by wheel deltas over a scrollbar. Returns the cleanup. */
export function listenToScrollbarWheel(
  scrollbarEl: HTMLElement,
  options: {
    vertical: boolean
    rtl: boolean
    getViewport(): HTMLElement | null
    handleScroll(coords: Coords): void
  },
) {
  function handleWheel(event: WheelEvent) {
    const viewportEl = options.getViewport()
    if (!viewportEl) {
      return
    }

    const horizontal = !options.vertical
    const scrollProperty = horizontal ? 'scrollLeft' : 'scrollTop'
    const maxScroll = horizontal
      ? viewportEl.scrollWidth - viewportEl.clientWidth
      : viewportEl.scrollHeight - viewportEl.clientHeight

    const next = getScrollbarWheelScrollPosition({
      horizontal,
      rtl: options.rtl,
      ctrlKey: event.ctrlKey,
      delta: horizontal ? event.deltaX : event.deltaY,
      scrollValue: viewportEl[scrollProperty],
      maxScroll,
    })
    if (next === null) {
      return
    }

    event.preventDefault()
    viewportEl[scrollProperty] = next
    options.handleScroll({ x: viewportEl.scrollLeft, y: viewportEl.scrollTop })
  }

  return addEventListener(scrollbarEl, 'wheel', handleWheel, { passive: false })
}

/** What the renderer gives the root. */
export interface ScrollAreaRenderer {
  /** Whether the scroll area is in a right-to-left direction. */
  rtl?: boolean | undefined
}

const scrollAreaOptions = /* @__PURE__ */ defineOptions({
  overflowEdgeThreshold: /* @__PURE__ */ opt.value<OverflowEdgeThresholdInput>({
    default: 0,
    doc: 'The threshold in pixels that must be passed before the overflow edge attributes are applied.\nAccepts a single number for all edges or an object to configure them individually.',
  }),
  rootId: /* @__PURE__ */ opt.string({ internal: true }),
  renderer: /* @__PURE__ */ opt.value<ScrollAreaRenderer | undefined>(),
})

const scrollAreaState = () => ({
  hovering: false,
  scrollingX: false,
  scrollingY: false,
  touchModality: false,
  hasMeasuredScrollbar: false,
  cornerSize: DEFAULT_SIZE as Size,
  thumbSize: DEFAULT_SIZE as Size,
  overflowEdges: DEFAULT_OVERFLOW_EDGES as OverflowEdges,
  hiddenState: DEFAULT_HIDDEN_STATE as HiddenState,
})

type View = ReturnType<typeof scrollAreaState>
type Options = ResolvedOptions<typeof scrollAreaOptions>
type ScrollAreaContext = Context<typeof scrollAreaOptions, View>

interface Elements {
  root: HTMLElement | null
  viewport: HTMLElement | null
  corner: HTMLElement | null
  scrollbar: Record<ScrollAreaOrientation, HTMLElement | null>
  thumb: Record<ScrollAreaOrientation, HTMLElement | null>
}

interface ScrollAreaRuntime {
  context: ScrollAreaContext
  readonly elements: Elements
  readonly root: ScrollAreaRootController
  readonly viewport: ScrollAreaViewportController
}

export interface ScrollAreaApi {
  readonly root: ScrollAreaRootController
  readonly viewport: ScrollAreaViewportController
  setHovering(hovering: boolean): void
  /** A part's element, by its name and orientation; returns the release. */
  attach(
    name: 'root' | 'corner' | 'scrollbar' | 'thumb',
    element: HTMLElement,
    orientation?: ScrollAreaOrientation,
  ): () => void
  /** The viewport's observers, and a measurement on each direction, threshold or hidden change. */
  attachViewport(element: HTMLElement): () => void
  /** Scrolls with the wheel over a scrollbar; returns the cleanup. */
  attachScrollbar(element: HTMLElement, orientation: ScrollAreaOrientation): () => void
  /** A press on a scrollbar's track: jumps there, then drags. */
  pressTrack(event: PointerEvent, scrollbar: HTMLElement, orientation: ScrollAreaOrientation): void
}

const runtimes = new WeakMap<AnyInstance, ScrollAreaRuntime>()

const rtlOf = (options: Options) => Boolean(options.renderer?.rtl)

/** The root's controllers and elements, kept across a rebuilt api (StrictMode). */
function runtimeOf(context: ScrollAreaContext): ScrollAreaRuntime {
  const known = runtimes.get(context.instance)
  if (known) {
    known.context = context
    return known
  }
  const elements: Elements = {
    root: null,
    viewport: null,
    corner: null,
    scrollbar: { vertical: null, horizontal: null },
    thumb: { vertical: null, horizontal: null },
  }
  const ctx = () => runtime.context
  const update =
    <K extends 'thumbSize' | 'cornerSize' | 'hiddenState' | 'overflowEdges'>(key: K) =>
    (next: (prev: View[K]) => View[K]) =>
      ctx().set(key, next(ctx().state[key]) as never)
  const root = new ScrollAreaRootController(() => ({
    getRoot: () => elements.root,
    getViewport: () => elements.viewport,
    getThumb: (orientation) => elements.thumb[orientation],
    getScrollbar: (orientation) => elements.scrollbar[orientation],
    setScrollingX: (value) => ctx().set('scrollingX', value),
    setScrollingY: (value) => ctx().set('scrollingY', value),
    setHovering: (value) => ctx().set('hovering', value),
    setTouchModality: (value) => ctx().set('touchModality', value),
  }))
  const viewport = new ScrollAreaViewportController(() => ({
    getViewport: () => elements.viewport,
    getScrollbarY: () => elements.scrollbar.vertical,
    getScrollbarX: () => elements.scrollbar.horizontal,
    getThumbY: () => elements.thumb.vertical,
    getThumbX: () => elements.thumb.horizontal,
    getCorner: () => elements.corner,
    isRtl: () => rtlOf(ctx().options),
    getCornerSize: () => ctx().state.cornerSize,
    getOverflowEdgeThreshold: () =>
      normalizeOverflowEdgeThreshold(ctx().options.overflowEdgeThreshold),
    setHasMeasuredScrollbar: (value) => ctx().set('hasMeasuredScrollbar', value),
    updateThumbSize: update('thumbSize'),
    updateCornerSize: update('cornerSize'),
    updateHiddenState: update('hiddenState'),
    updateOverflowEdges: update('overflowEdges'),
    setHovering: (value) => ctx().set('hovering', value),
    handleScroll: root.handleScroll,
    isTouchModality: () => ctx().state.touchModality,
  }))
  const runtime: ScrollAreaRuntime = { context, elements, root, viewport }
  runtimes.set(context.instance, runtime)
  return runtime
}

function pointerOf(event: PointerEvent, currentTarget: Element): ScrollAreaPointerEvent {
  return {
    button: event.button,
    buttons: event.buttons,
    pointerId: event.pointerId,
    clientX: event.clientX,
    clientY: event.clientY,
    pointerType: event.pointerType,
    target: event.target,
    currentTarget,
    preventDefault: () => event.preventDefault(),
  }
}

const on = (flag: unknown) => (flag ? '' : undefined)

const cssText = (styles: Record<string, string | number | undefined>) => {
  let text = ''
  for (const key in styles) {
    const value = styles[key]
    if (value === undefined) continue
    const name = key.startsWith('--') ? key : key.replace(/[A-Z]/g, (c) => `-${c.toLowerCase()}`)
    text += `${name}:${typeof value === 'number' && value !== 0 ? `${value}px` : value};`
  }
  return text
}

const isScrolling = (state: View) => state.scrollingX || state.scrollingY
const axisScrolling = (state: View, orientation: ScrollAreaOrientation) =>
  orientation === 'vertical' ? state.scrollingY : state.scrollingX
const rootState = (state: View) =>
  getScrollAreaRootState({
    scrollingX: state.scrollingX,
    scrollingY: state.scrollingY,
    hiddenState: state.hiddenState,
    overflowEdges: state.overflowEdges,
  })

const areaAttrs = {
  'data-scrolling': (state: View) => on(isScrolling(state)),
  'data-has-overflow-x': (state: View) => on(!state.hiddenState.x),
  'data-has-overflow-y': (state: View) => on(!state.hiddenState.y),
  'data-overflow-x-start': (state: View) => on(state.overflowEdges.xStart),
  'data-overflow-x-end': (state: View) => on(state.overflowEdges.xEnd),
  'data-overflow-y-start': (state: View) => on(state.overflowEdges.yStart),
  'data-overflow-y-end': (state: View) => on(state.overflowEdges.yEnd),
}

// A part context's `props` are the renderer's, before the descriptors' defaults.
const axisOf = (props: { orientation?: ScrollAreaOrientation | undefined }) =>
  props.orientation ?? 'vertical'

const orientationProp = /* @__PURE__ */ opt.enum(['horizontal', 'vertical'], {
  default: 'vertical',
  doc: 'Whether the scrollbar controls vertical or horizontal scroll.',
})

/**
 * Scroll Area as a primitive (01 · The primitive): the root holds the scrolling, hover and touch
 * flags and the viewport's measurement (thumb and corner sizes, hidden state, overflow edges); its
 * api runs `ScrollAreaRootController` (the thumb drag and the scrolling timeouts) and
 * `ScrollAreaViewportController` (the measurement) over the parts' elements, which each slot's
 * `bind` attaches. A thumb takes its scrollbar's `orientation` from the renderer.
 */
export const scrollAreaPrimitive = /* @__PURE__ */ definePrimitive({
  name: 'scroll-area',
  options: scrollAreaOptions,
  state: scrollAreaState,
  api: (context): ScrollAreaApi => {
    const runtime = runtimeOf(context as never)
    const { elements, root, viewport } = runtime
    context.own(() => {
      root.dispose()
      viewport.dispose()
    })
    // One measurement for the requests of a task: a second one, after the corner's size was
    // written by the first, would size the thumbs by it, where upstream's single one did not.
    let scheduled = false
    const schedule = () => {
      if (scheduled) return
      scheduled = true
      queueMicrotask(() => {
        scheduled = false
        viewport.computeThumbPosition()
      })
    }
    const attach: ScrollAreaApi['attach'] = (name, element, orientation) => {
      const holder = (orientation ? elements[name] : elements) as Record<string, unknown>
      const key = orientation ?? name
      holder[key] = element
      if (name !== 'root') schedule()
      return () => {
        if (holder[key] === element) holder[key] = null
      }
    }
    return {
      root,
      viewport,
      setHovering: (hovering) => context.set('hovering', hovering),
      attach,
      attachViewport(element) {
        elements.viewport = element
        removeScrollAreaCSSVariableInheritance()
        // Waits for the scrollbars and thumbs after a hidden-state toggle, and measures again on a
        // direction flip or a threshold change.
        let last: unknown[] | undefined
        const stop = context.instance.watch((tracker) => {
          const view = context.instance.view(tracker) as unknown as {
            state: View
            options: Options
          }
          const threshold = normalizeOverflowEdgeThreshold(view.options.overflowEdgeThreshold)
          const next = [
            view.state.hiddenState,
            rtlOf(view.options),
            threshold.xStart,
            threshold.xEnd,
            threshold.yStart,
            threshold.yEnd,
          ]
          if (last && next.every((value, index) => value === last![index])) return
          // The first pass measures in the bind as well, so a hydration's first state is written
          // in its commit; the scrollbars' binds measure again once they are attached.
          if (!last) viewport.computeThumbPosition()
          last = next
          schedule()
        })
        viewport.syncHover()
        const unobserve = viewport.observeViewport()
        return () => {
          stop()
          unobserve()
          if (elements.viewport === element) elements.viewport = null
        }
      },
      attachScrollbar(element, orientation) {
        const release = attach('scrollbar', element, orientation)
        const unlisten = listenToScrollbarWheel(element, {
          vertical: orientation === 'vertical',
          get rtl() {
            return rtlOf(context.options)
          },
          getViewport: () => elements.viewport,
          handleScroll: root.handleScroll,
        })
        return () => {
          unlisten()
          release()
        }
      },
      pressTrack(event, scrollbar, orientation) {
        if (event.button !== 0) return
        const thumb = elements.thumb[orientation]
        // Ignores a press on the thumb, a shadow host's retargeted one included.
        if (thumb && contains(thumb, getTarget(event) as Element | null)) return
        const pressed = handleScrollbarTrackPress(event, {
          vertical: orientation === 'vertical',
          rtl: rtlOf(context.options),
          getViewport: () => elements.viewport,
          getScrollbar: () => scrollbar,
          getThumb: () => thumb,
          disableViewportSnap: root.disableViewportSnap,
          handleScroll: root.handleScroll,
        })
        if (pressed) root.handlePointerDown(pointerOf(event, scrollbar))
      },
    }
  },
  slots: (slot) => ({
    root: slot({
      attrs: {
        role: 'presentation',
        style: (state) => cssText(getScrollAreaRootStyle(state.cornerSize)),
        ...areaAttrs,
      },
      // `pointerover` and `pointerout` stand for React's enter and leave, which bubble from the
      // root's descendants.
      on: {
        pointerover: (event, { api, el }) =>
          api.root.handlePointerEnterOrMove(pointerOf(event, el)),
        pointermove: (event, { api, el }) =>
          api.root.handlePointerEnterOrMove(pointerOf(event, el)),
        pointerdown: (event, { api }) => api.root.handleTouchModalityChange(event),
        pointerout: (event, { api, el }) => {
          if (!contains(el, event.relatedTarget as Element | null)) api.setHovering(false)
        },
      },
      bind: (el, { api }) => api.attach('root', el as HTMLElement),
      state: rootState,
    }),
    viewport: slot({
      attrs: {
        'data-id': (_, options) => (options.rootId ? `${options.rootId}-viewport` : undefined),
        // Keeps a viewport that does not scroll out of the tab order:
        // https://accessibilityinsights.io/info-examples/web/scrollable-region-focusable/
        tabindex: (state) => String(getViewportTabIndex(state.hiddenState)),
        style: 'overflow:scroll;',
        ...areaAttrs,
      },
      on: {
        scroll: (_, { api }) => api.viewport.handleScrollEvent(),
        wheel: (_, { api }) => api.viewport.handleUserInteraction(),
        pointermove: (_, { api }) => api.viewport.handleUserInteraction(),
        pointerenter: (_, { api }) => api.viewport.handleUserInteraction(),
        keydown: (_, { api }) => api.viewport.handleUserInteraction(),
      },
      bind: (el, { api }) => api.attachViewport(el as HTMLElement),
      state: rootState,
    }),
    content: slot({
      attrs: {
        role: 'presentation',
        style: cssText(SCROLL_AREA_CONTENT_STYLE),
        ...areaAttrs,
      },
      bind: (el, { api, state }) =>
        observeScrollAreaContent(
          el as HTMLElement,
          state.hasMeasuredScrollbar,
          api.viewport.computeThumbPosition,
        ),
      state: rootState,
    }),
    scrollbar: slot({
      props: {
        orientation: orientationProp,
        keepMounted: /* @__PURE__ */ opt.boolean({
          default: false,
          doc: "Whether to keep the HTML element in the DOM when the viewport isn't scrollable.",
        }),
      },
      attrs: {
        'data-id': (_, options) => (options.rootId ? `${options.rootId}-scrollbar` : undefined),
        'aria-hidden': 'true',
        style: (state, _, props) =>
          cssText(
            getScrollbarStyle({
              vertical: props.orientation === 'vertical',
              hideTrackUntilMeasured: !state.hasMeasuredScrollbar && !props.keepMounted,
              thumbSize: state.thumbSize,
            }),
          ),
        'data-orientation': (_, __, props) => props.orientation,
        'data-hovering': (state) => on(state.hovering),
        ...areaAttrs,
        'data-scrolling': (state, _, props) => on(axisScrolling(state, props.orientation)),
      },
      present: (state, _, props) =>
        props.keepMounted ||
        !(props.orientation === 'vertical' ? state.hiddenState.y : state.hiddenState.x),
      on: {
        pointerdown: (event, { api, el, props }) =>
          api.pressTrack(event, el as HTMLElement, axisOf(props)),
        // Native scrollbars don't move focus when pressed, whichever button is used; handled here
        // rather than on the thumb so the bubbled press covers both.
        mousedown: (event) => event.preventDefault(),
        pointerup: (event, { api }) => api.root.handlePointerUp(event),
        // A browser-cancelled gesture on the track (no thumb captures the pointer) still clears
        // the drag.
        pointercancel: (event, { api }) => api.root.handlePointerUp(event),
      },
      bind: (el, { api, props }) => api.attachScrollbar(el as HTMLElement, axisOf(props)),
      state: (state, _, props) => ({
        ...rootState(state),
        hovering: state.hovering,
        scrolling: axisScrolling(state, props.orientation),
        orientation: props.orientation,
      }),
    }),
    thumb: slot({
      props: {
        orientation: /* @__PURE__ */ opt.enum(['horizontal', 'vertical'], {
          default: 'vertical',
          internal: true,
        }),
      },
      attrs: {
        'data-orientation': (_, __, props) => props.orientation,
        'data-scrolling': (state, _, props) => on(axisScrolling(state, props.orientation)),
        style: (state, _, props) =>
          cssText(getThumbStyle(props.orientation === 'vertical', state.hasMeasuredScrollbar)),
      },
      on: {
        pointerdown: (event, { api, el }) => api.root.handlePointerDown(pointerOf(event, el)),
        pointermove: (event, { api, el }) => api.root.handlePointerMove(pointerOf(event, el)),
        lostpointercapture: (event, { api }) => api.root.handlePointerUp(event),
        pointerup: (event, { api }) => api.root.handlePointerUp(event),
        pointercancel: (event, { api }) => api.root.handlePointerUp(event),
      },
      bind: (el, { api, props }) => api.attach('thumb', el as HTMLElement, axisOf(props)),
      state: (state, _, props) => ({
        scrolling: axisScrolling(state, props.orientation),
        orientation: props.orientation,
      }),
    }),
    corner: slot({
      attrs: {
        'aria-hidden': 'true',
        style: (state) => cssText(getCornerStyle(state.cornerSize)),
      },
      present: (state) => !state.hiddenState.corner,
      bind: (el, { api }) => api.attach('corner', el as HTMLElement),
      state: () => ({}),
    }),
  }),
})

export const scrollAreaTags = {
  root: 'div',
  viewport: 'div',
  content: 'div',
  scrollbar: 'div',
  thumb: 'div',
  corner: 'div',
} as const

const OVERFLOW = {
  'data-scrolling': 'Present when the user scrolls inside the scroll area.',
  'data-has-overflow-x': 'Present when the scroll area content is wider than the viewport.',
  'data-has-overflow-y': 'Present when the scroll area content is taller than the viewport.',
  'data-overflow-x-start': 'Present when there is overflow on the horizontal start side.',
  'data-overflow-x-end': 'Present when there is overflow on the horizontal end side.',
  'data-overflow-y-start': 'Present when there is overflow on the vertical start side.',
  'data-overflow-y-end': 'Present when there is overflow on the vertical end side.',
}
const ORIENTATION = 'Indicates the orientation of the scrollbar.'
const cssVariable = (description: string) => ({ description, type: 'number' })

/** The docs data `scripts/ui/docs/primitive.ts` reads beside the descriptors (BN-445). */
export const scrollAreaDocs = {
  component: 'ScrollArea',
  source: 'packages/ui-dom/src/scroll-area.ts',
  parts: {
    Content: {
      slot: 'content',
      export: 'ScrollAreaContent',
      description: 'A container for the content of the scroll area.\nRenders a `<div>` element.',
      attributes: OVERFLOW,
    },
    Corner: {
      slot: 'corner',
      export: 'ScrollAreaCorner',
      description:
        'A small rectangular area that appears at the intersection of horizontal and vertical scrollbars.\nRenders a `<div>` element.',
      attributes: {},
    },
    Root: {
      slot: 'root',
      export: 'ScrollAreaRoot',
      description: 'Groups all parts of the scroll area.\nRenders a `<div>` element.',
      options: true,
      props: {
        overflowEdgeThreshold: {
          type: 'number | Partial<{ xStart: number; xEnd: number; yStart: number; yEnd: number; }>',
          default: '0',
        },
      },
      attributes: OVERFLOW,
      cssVariables: {
        '--scroll-area-corner-height': cssVariable("The scroll area's corner height."),
        '--scroll-area-corner-width': cssVariable("The scroll area's corner width."),
      },
    },
    Scrollbar: {
      slot: 'scrollbar',
      export: 'ScrollAreaScrollbar',
      description:
        'A vertical or horizontal scrollbar for the scroll area.\nRenders a `<div>` element.',
      attributes: {
        'data-orientation': ORIENTATION,
        'data-hovering': 'Present when the pointer is over the scroll area.',
        ...OVERFLOW,
      },
      internal: ['data-id'],
      cssVariables: {
        '--scroll-area-thumb-height': cssVariable("The scroll area thumb's height."),
        '--scroll-area-thumb-width': cssVariable("The scroll area thumb's width."),
      },
    },
    Thumb: {
      slot: 'thumb',
      export: 'ScrollAreaThumb',
      description:
        'The draggable part of the scrollbar that indicates the current scroll position.\nRenders a `<div>` element.',
      attributes: {
        'data-orientation': ORIENTATION,
        'data-scrolling': OVERFLOW['data-scrolling'],
      },
    },
    Viewport: {
      slot: 'viewport',
      export: 'ScrollAreaViewport',
      description:
        'The actual scrollable container of the scroll area.\nRenders a `<div>` element.',
      attributes: OVERFLOW,
      internal: ['data-id'],
      cssVariables: {
        '--scroll-area-overflow-x-start': cssVariable(
          'The distance from the horizontal start edge in pixels.',
        ),
        '--scroll-area-overflow-x-end': cssVariable(
          'The distance from the horizontal end edge in pixels.',
        ),
        '--scroll-area-overflow-y-start': cssVariable(
          'The distance from the vertical start edge in pixels.',
        ),
        '--scroll-area-overflow-y-end': cssVariable(
          'The distance from the vertical end edge in pixels.',
        ),
      },
    },
  },
}

/** The values the server HTML state space renders (`scripts/ui/ssr-html/ssr-html-derive.ts`). */
export const scrollAreaSamples = {
  overflowEdgeThreshold: [undefined, 8],
}

export const scrollAreaTree: PartTree = {
  component: 'ScrollArea',
  root: {
    part: 'CSPProvider',
    bind: { disableStyleElements: 'disableStyleElements' },
    children: [
      {
        part: 'DirectionProvider',
        bind: { direction: { when: 'rtl', value: 'rtl', otherwise: 'ltr' } },
        children: [
          {
            part: 'Root',
            options: true,
            children: [
              { part: 'Viewport', children: [{ part: 'Content', children: ['Content'] }] },
              {
                part: 'Scrollbar',
                bind: { keepMounted: 'keepMounted' },
                children: [{ part: 'Thumb' }],
              },
              {
                part: 'Scrollbar',
                props: { orientation: 'horizontal' },
                bind: { keepMounted: 'keepMounted' },
                when: 'horizontal',
                children: [{ part: 'Thumb' }],
              },
              { part: 'Corner' },
            ],
          },
        ],
      },
    ],
  },
}
