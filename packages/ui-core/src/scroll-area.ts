import type { StateAttributesMapping } from './props'
import { normalizeScrollOffset } from './scroll-edges'

export const SCROLL_TIMEOUT = 500
/** A scroll that stops for this long (ms) counts as ended, and the next one as programmatic. */
export const SCROLL_END_TIMEOUT = 100
export const MIN_THUMB_SIZE = 16

export const DEFAULT_COORDS = { x: 0, y: 0 }
export const DEFAULT_SIZE = { width: 0, height: 0 }
export const DEFAULT_OVERFLOW_EDGES = { xStart: false, xEnd: false, yStart: false, yEnd: false }
export const DEFAULT_HIDDEN_STATE = { x: true, y: true, corner: true }

export type HiddenState = typeof DEFAULT_HIDDEN_STATE
export type OverflowEdges = typeof DEFAULT_OVERFLOW_EDGES
export type Size = typeof DEFAULT_SIZE
export type Coords = typeof DEFAULT_COORDS
export type ScrollAreaOrientation = 'vertical' | 'horizontal'

export const SCROLL_AREA_VARS = {
  cornerHeight: '--scroll-area-corner-height',
  cornerWidth: '--scroll-area-corner-width',
  thumbHeight: '--scroll-area-thumb-height',
  thumbWidth: '--scroll-area-thumb-width',
  overflowXStart: '--scroll-area-overflow-x-start',
  overflowXEnd: '--scroll-area-overflow-x-end',
  overflowYStart: '--scroll-area-overflow-y-start',
  overflowYEnd: '--scroll-area-overflow-y-end',
} as const

export const DISABLE_SCROLLBAR_CLASS_NAME = 'base-ui-disable-scrollbar'
export const DISABLE_SCROLLBAR_CSS = `.${DISABLE_SCROLLBAR_CLASS_NAME}{scrollbar-width:none}.${DISABLE_SCROLLBAR_CLASS_NAME}::-webkit-scrollbar{display:none}`

export interface ScrollAreaRootState {
  scrolling: boolean
  hasOverflowX: boolean
  hasOverflowY: boolean
  overflowXStart: boolean
  overflowXEnd: boolean
  overflowYStart: boolean
  overflowYEnd: boolean
  cornerHidden: boolean
}

export interface OverflowEdgeThreshold {
  xStart: number
  xEnd: number
  yStart: number
  yEnd: number
}

export type OverflowEdgeThresholdInput = number | Partial<OverflowEdgeThreshold> | undefined

/** A single number applies to every edge; each threshold is a non-negative number of pixels. */
export function normalizeOverflowEdgeThreshold(
  threshold: OverflowEdgeThresholdInput,
): OverflowEdgeThreshold {
  const thresholds =
    typeof threshold === 'number'
      ? { xStart: threshold, xEnd: threshold, yStart: threshold, yEnd: threshold }
      : threshold

  return {
    xStart: Math.max(0, thresholds?.xStart || 0),
    xEnd: Math.max(0, thresholds?.xEnd || 0),
    yStart: Math.max(0, thresholds?.yStart || 0),
    yEnd: Math.max(0, thresholds?.yEnd || 0),
  }
}

const attr = (name: string) => (value: boolean) => (value ? { [name]: '' } : null)

export const scrollAreaStateAttributesMapping: StateAttributesMapping<ScrollAreaRootState> = {
  hasOverflowX: attr('data-has-overflow-x'),
  hasOverflowY: attr('data-has-overflow-y'),
  overflowXStart: attr('data-overflow-x-start'),
  overflowXEnd: attr('data-overflow-x-end'),
  overflowYStart: attr('data-overflow-y-start'),
  overflowYEnd: attr('data-overflow-y-end'),
  cornerHidden: () => null,
}

/** The root state from the scrolling flags, the hidden state and the overflow edges. */
export function getScrollAreaRootState(options: {
  scrollingX: boolean
  scrollingY: boolean
  hiddenState: HiddenState
  overflowEdges: OverflowEdges
}): ScrollAreaRootState {
  const { hiddenState, overflowEdges } = options
  return {
    scrolling: options.scrollingX || options.scrollingY,
    hasOverflowX: !hiddenState.x,
    hasOverflowY: !hiddenState.y,
    overflowXStart: overflowEdges.xStart,
    overflowXEnd: overflowEdges.xEnd,
    overflowYStart: overflowEdges.yStart,
    overflowYEnd: overflowEdges.yEnd,
    cornerHidden: hiddenState.corner,
  }
}

/**
 * Returns `prev` when `next` is shallow-equal to it, so a state update bails out and scroll-frame
 * updates don't rebuild the root context.
 */
export function pickState<T extends object>(prev: T, next: T): T {
  for (const key in next) {
    if (prev[key as keyof T] !== next[key as keyof T]) {
      return next
    }
  }

  return prev
}

export interface ViewportMetrics {
  clientHeight: number
  scrollHeight: number
  clientWidth: number
  scrollWidth: number
}

/** An axis is hidden when the viewport shows all of its content. */
export function getHiddenState(viewport: ViewportMetrics): HiddenState {
  const y = viewport.clientHeight >= viewport.scrollHeight
  const x = viewport.clientWidth >= viewport.scrollWidth

  return { y, x, corner: y || x }
}

/** Whether the viewport's metrics are the ones the last measurement saw. */
export function isSameViewportMetrics(
  last: readonly [number, number, number, number],
  viewport: ViewportMetrics,
) {
  return (
    last[0] === viewport.clientHeight &&
    last[1] === viewport.scrollHeight &&
    last[2] === viewport.clientWidth &&
    last[3] === viewport.scrollWidth
  )
}

export interface ScrollbarMeasurement {
  offsetWidth: number
  offsetHeight: number
  /** The scrollbar's block or inline padding along its axis. */
  paddingOffset: number
}

export interface ScrollAreaMeasurement {
  scrollHeight: number
  scrollWidth: number
  clientHeight: number
  clientWidth: number
  scrollTop: number
  scrollLeft: number
  rtl: boolean
  /** The corner size the last layout produced. */
  cornerSize: Size
  scrollbarX: ScrollbarMeasurement | null
  scrollbarY: ScrollbarMeasurement | null
  /** The thumbs' margin along their axis; 0 without a thumb. */
  thumbXOffset: number
  thumbYOffset: number
  overflowEdgeThreshold: OverflowEdgeThreshold
}

export interface ThumbPlacement {
  /** The thumb size along its axis. */
  size: number
  /** The size to apply as the thumb size variable while overscrolled; `null` removes it. */
  sizeOverride: number | null
  /** The offset to translate the thumb by along its axis (negative for an RTL thumb). */
  translate: number
}

export interface ScrollAreaLayout {
  hiddenState: HiddenState
  thumbSize: Size
  cornerSize: Size
  thumbY: ThumbPlacement | null
  thumbX: ThumbPlacement | null
  /** The distances from each edge, for the viewport's overflow custom properties. */
  overflowMetrics: OverflowEdgeThreshold
  overflowEdges: OverflowEdges
}

/**
 * Sizes the thumb and returns its axis offset. On overscroll (Safari rubber-band only) it shrinks
 * against the pinned edge, damped by `content / (content + overscroll)` to match native feedback.
 */
export function getOverscrollThumb(options: {
  scrollFromStart: number
  maxScroll: number
  content: number
  size: number
  maxThumbOffset: number
}) {
  const { scrollFromStart, maxScroll, content, size, maxThumbOffset } = options
  const clamped = Math.max(0, Math.min(maxScroll, scrollFromStart))
  const overscroll = scrollFromStart - clamped
  const nextSize = Math.max(MIN_THUMB_SIZE, (size * content) / (content + Math.abs(overscroll)))

  // Slide proportionally; at the end edge push down by the shrink so the thumb stays pinned to it,
  // while a start overscroll pins to offset 0.
  const offset = maxScroll ? (clamped / maxScroll) * maxThumbOffset : 0
  return {
    sizeOverride: overscroll ? nextSize : null,
    offset: offset + (overscroll > 0 ? size - nextSize : 0),
  }
}

/** The thumb sizes and offsets, the corner size, the hidden state and the overflow edges. */
export function computeScrollAreaLayout(m: ScrollAreaMeasurement): ScrollAreaLayout {
  const { scrollbarX, scrollbarY, rtl } = m
  const hiddenState = getHiddenState(m)
  const scrollbarYHidden = hiddenState.y
  const scrollbarXHidden = hiddenState.x
  const ratioX = m.clientWidth / m.scrollWidth
  const ratioY = m.clientHeight / m.scrollHeight
  const maxScrollLeft = Math.max(0, m.scrollWidth - m.clientWidth)
  const maxScrollTop = Math.max(0, m.scrollHeight - m.clientHeight)

  let scrollLeftFromStart = 0
  let scrollLeftFromEnd = 0
  if (!scrollbarXHidden) {
    // `normalizeScrollOffset` clamps internally.
    scrollLeftFromStart = normalizeScrollOffset(rtl ? -m.scrollLeft : m.scrollLeft, maxScrollLeft)
    scrollLeftFromEnd = maxScrollLeft - scrollLeftFromStart
  }

  const scrollTopFromStart = scrollbarYHidden ? 0 : normalizeScrollOffset(m.scrollTop, maxScrollTop)
  const scrollTopFromEnd = scrollbarYHidden ? 0 : maxScrollTop - scrollTopFromStart
  const nextWidth = scrollbarXHidden ? 0 : m.clientWidth
  const nextHeight = scrollbarYHidden ? 0 : m.clientHeight

  let nextCornerWidth = 0
  let nextCornerHeight = 0
  if (!scrollbarXHidden && !scrollbarYHidden) {
    nextCornerWidth = scrollbarY?.offsetWidth || 0
    nextCornerHeight = scrollbarX?.offsetHeight || 0
  }

  // Only subtract corner size from scrollbar dimensions if the corner hasn't been sized yet.
  // Once sized, the layout will already account for it.
  const cornerNotYetSized = m.cornerSize.width === 0 && m.cornerSize.height === 0
  const cornerWidthOffset = cornerNotYetSized ? nextCornerWidth : 0
  const cornerHeightOffset = cornerNotYetSized ? nextCornerHeight : 0

  const scrollbarXOffset = scrollbarX?.paddingOffset ?? 0
  const scrollbarYOffset = scrollbarY?.paddingOffset ?? 0

  const idealNextWidth = nextWidth - scrollbarXOffset - m.thumbXOffset
  const idealNextHeight = nextHeight - scrollbarYOffset - m.thumbYOffset

  const maxNextWidth = scrollbarX
    ? Math.min(scrollbarX.offsetWidth - cornerWidthOffset, idealNextWidth)
    : idealNextWidth
  const maxNextHeight = scrollbarY
    ? Math.min(scrollbarY.offsetHeight - cornerHeightOffset, idealNextHeight)
    : idealNextHeight

  const clampedNextWidth = Math.max(MIN_THUMB_SIZE, maxNextWidth * ratioX)
  const clampedNextHeight = Math.max(MIN_THUMB_SIZE, maxNextHeight * ratioY)

  let thumbY: ThumbPlacement | null = null
  if (scrollbarY) {
    const { sizeOverride, offset } = getOverscrollThumb({
      scrollFromStart: m.scrollTop,
      maxScroll: maxScrollTop,
      content: m.scrollHeight,
      size: clampedNextHeight,
      maxThumbOffset:
        scrollbarY.offsetHeight - clampedNextHeight - scrollbarYOffset - m.thumbYOffset,
    })
    thumbY = { size: clampedNextHeight, sizeOverride, translate: offset }
  }

  let thumbX: ThumbPlacement | null = null
  if (scrollbarX) {
    // RTL scrolls from 0 down to `-maxScrollLeft`; measure from the inline start edge so the
    // overscroll math is direction-agnostic, then flip the resulting offset back.
    const { sizeOverride, offset } = getOverscrollThumb({
      scrollFromStart: rtl ? -m.scrollLeft : m.scrollLeft,
      maxScroll: maxScrollLeft,
      content: m.scrollWidth,
      size: clampedNextWidth,
      maxThumbOffset: scrollbarX.offsetWidth - clampedNextWidth - scrollbarXOffset - m.thumbXOffset,
    })
    thumbX = { size: clampedNextWidth, sizeOverride, translate: rtl ? -offset : offset }
  }

  const threshold = m.overflowEdgeThreshold
  return {
    hiddenState,
    thumbSize: { width: clampedNextWidth, height: clampedNextHeight },
    // Stays 0 when either scrollbar is hidden.
    cornerSize: { width: nextCornerWidth, height: nextCornerHeight },
    thumbY,
    thumbX,
    overflowMetrics: {
      xStart: scrollLeftFromStart,
      xEnd: scrollLeftFromEnd,
      yStart: scrollTopFromStart,
      yEnd: scrollTopFromEnd,
    },
    overflowEdges: {
      xStart: !scrollbarXHidden && scrollLeftFromStart > threshold.xStart,
      xEnd: !scrollbarXHidden && scrollLeftFromEnd > threshold.xEnd,
      yStart: !scrollbarYHidden && scrollTopFromStart > threshold.yStart,
      yEnd: !scrollbarYHidden && scrollTopFromEnd > threshold.yEnd,
    },
  }
}

/** The most the thumb can travel along its track. */
export function getMaxThumbOffset(options: {
  trackSize: number
  thumbSize: number
  scrollbarOffset: number
  thumbOffset: number
}) {
  return options.trackSize - options.thumbSize - options.scrollbarOffset - options.thumbOffset
}

/**
 * The scroll position after the thumb is dragged by `delta` pixels from where the drag started.
 * A short or heavily padded track can drive `maxThumbOffset` to zero or negative once the thumb
 * hits its `MIN_THUMB_SIZE` floor; dividing by it would yield a non-finite or inverted position.
 */
export function getThumbDragScrollPosition(options: {
  delta: number
  maxThumbOffset: number
  scrollableSize: number
  viewportSize: number
  startScroll: number
}) {
  const scrollRatio = options.maxThumbOffset <= 0 ? 0 : options.delta / options.maxThumbOffset
  return options.startScroll + scrollRatio * (options.scrollableSize - options.viewportSize)
}

/**
 * The scroll position a press on the track jumps to, centering the thumb on the press; `null`
 * when the track cannot move the thumb.
 */
export function getTrackPressScrollPosition(options: {
  /** The press position along the track, relative to the track's start edge. */
  pointerPosition: number
  thumbSize: number
  thumbOffset: number
  scrollbarOffset: number
  trackSize: number
  scrollableSize: number
  viewportSize: number
  vertical: boolean
  rtl: boolean
}): number | null {
  const { thumbSize, thumbOffset, scrollbarOffset } = options
  const clickPosition = options.pointerPosition - thumbSize / 2 - scrollbarOffset + thumbOffset / 2
  const maxThumbOffset = getMaxThumbOffset({
    trackSize: options.trackSize,
    thumbSize,
    scrollbarOffset,
    thumbOffset,
  })
  if (maxThumbOffset <= 0) {
    return null
  }

  const scrollRatio = clickPosition / maxThumbOffset
  const maxScrollDistance = options.scrollableSize - options.viewportSize
  if (!options.vertical && options.rtl) {
    return -(1 - scrollRatio) * maxScrollDistance
  }
  return scrollRatio * maxScrollDistance
}

/**
 * The scroll position a wheel over the scrollbar moves the viewport to; `null` when the wheel
 * should chain to the parent (no delta, a zoom gesture, or already at that edge).
 */
export function getScrollbarWheelScrollPosition(options: {
  horizontal: boolean
  rtl: boolean
  ctrlKey: boolean
  delta: number
  scrollValue: number
  maxScroll: number
}): number | null {
  const { horizontal, rtl, delta, scrollValue, maxScroll } = options
  if (options.ctrlKey || delta === 0) {
    return null
  }

  // RTL horizontal scrolling uses a negative `scrollLeft` range, from 0 to `-maxScroll`.
  const minScroll = horizontal && rtl ? -maxScroll : 0
  const maxScrollValue = horizontal && rtl ? 0 : maxScroll

  // At an edge (or with no overflow), let the wheel event chain to the parent/page instead of
  // swallowing it.
  if ((scrollValue <= minScroll && delta < 0) || (scrollValue >= maxScrollValue && delta > 0)) {
    return null
  }

  return Math.min(maxScrollValue, Math.max(minScroll, scrollValue + delta))
}

/** The root element's style: positioned, with the corner size custom properties. */
export function getScrollAreaRootStyle(cornerSize: Size) {
  return {
    position: 'relative',
    [SCROLL_AREA_VARS.cornerHeight]: `${cornerSize.height}px`,
    [SCROLL_AREA_VARS.cornerWidth]: `${cornerSize.width}px`,
  } as Record<string, string>
}

/** The viewport's `tabIndex`: a viewport that does not scroll stays out of the tab order. */
export function getViewportTabIndex(hiddenState: HiddenState) {
  return hiddenState.x && hiddenState.y ? -1 : 0
}

/** The style of a scrollbar track. */
export function getScrollbarStyle(options: {
  vertical: boolean
  hideTrackUntilMeasured: boolean
  thumbSize: Size
}) {
  const { vertical, thumbSize } = options
  return {
    position: 'absolute',
    touchAction: 'none',
    WebkitUserSelect: 'none',
    userSelect: 'none',
    visibility: options.hideTrackUntilMeasured ? 'hidden' : undefined,
    ...(vertical
      ? {
          top: 0,
          bottom: `var(${SCROLL_AREA_VARS.cornerHeight})`,
          insetInlineEnd: 0,
          [SCROLL_AREA_VARS.thumbHeight]: `${thumbSize.height}px`,
        }
      : {
          insetInlineStart: 0,
          insetInlineEnd: `var(${SCROLL_AREA_VARS.cornerWidth})`,
          bottom: 0,
          [SCROLL_AREA_VARS.thumbWidth]: `${thumbSize.width}px`,
        }),
  } as Record<string, string | number | undefined>
}

/** The style of a thumb: hidden until the scrollbar is measured, sized by the thumb variable. */
export function getThumbStyle(vertical: boolean, hasMeasuredScrollbar: boolean) {
  return {
    visibility: hasMeasuredScrollbar ? undefined : 'hidden',
    ...(vertical
      ? { height: 'var(--scroll-area-thumb-height)' }
      : { width: 'var(--scroll-area-thumb-width)' }),
  } as Record<string, string | undefined>
}

/** The style of the corner. */
export function getCornerStyle(cornerSize: Size) {
  return {
    position: 'absolute',
    bottom: 0,
    insetInlineEnd: 0,
    width: cornerSize.width,
    height: cornerSize.height,
  } as Record<string, string | number>
}

export const SCROLL_AREA_CONTENT_STYLE = { minWidth: 'fit-content' }
