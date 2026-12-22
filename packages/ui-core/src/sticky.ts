export type StickySide = 'top' | 'bottom'

export const STICKY_DEFAULTS = {
  side: 'top' as StickySide,
  stack: true,
  scrollPadding: true,
}

export const STICKY_OFFSET = '--sticky-offset'
export const STICKY_AVAILABLE_HEIGHT = '--sticky-available-height'
export const STICKY_COVERED = {
  top: '--sticky-offset-top',
  bottom: '--sticky-offset-bottom',
} as const
export const STICKY_PADDING = {
  top: '--sticky-scroll-padding-top',
  bottom: '--sticky-scroll-padding-bottom',
} as const
export const STICKY_FOCUS_PADDING = '--sticky-focus-scroll-padding'

export const STICKY_SCROLLER_ATTRIBUTE = 'data-sticky-scroller'
export const STICKY_LAYER_ATTRIBUTE = 'data-sticky-layer'

export const STICKY_MAX_DEPTH = 3

// A selector and not a `focusin` listener: Chromium scrolls to the focused element before the event.
export const STICKY_CSS = [
  `[${STICKY_SCROLLER_ATTRIBUTE}]{${STICKY_FOCUS_PADDING}:initial}`,
  ...Array.from(
    { length: STICKY_MAX_DEPTH + 1 },
    (_, depth) =>
      `[${STICKY_SCROLLER_ATTRIBUTE}="${depth}"]:has([${STICKY_LAYER_ATTRIBUTE}="${depth}"]:focus-within){${STICKY_FOCUS_PADDING}:0px}`,
  ),
  `[${STICKY_SCROLLER_ATTRIBUTE}]:not([${STICKY_SCROLLER_ATTRIBUTE}=""]):has([data-base-ui-portal]:focus-within){${STICKY_FOCUS_PADDING}:0px}`,
].join('')

const TOLERANCE = 0.5

export interface StickyLayerExtent {
  /** The px between the edge and the layer while it is pinned; negative past the edge. */
  inset: number
  height: number
}

export function getStickyExtent({ inset, height }: StickyLayerExtent) {
  return height > 0 ? Math.max(0, inset + height) : 0
}

export interface StickyCoverInput extends StickyLayerExtent {
  /** The px between the edge and the layer where it is now. */
  start: number
  /** The px its composer moved out of view, as by a `translate`. */
  reduced: number
}

export function getStickyCover({ inset, height, start, reduced }: StickyCoverInput) {
  if (start > inset + TOLERANCE) return 0
  return Math.max(0, getStickyExtent({ inset: Math.min(inset, start), height }) - reduced)
}

// The largest and not the sum: an inset that already holds another bar counts once.
export function getStickyTotal(extents: readonly number[]) {
  return Math.max(0, ...extents)
}

export function getStickyReservedInset(input: {
  /** The inset now, with `offset` px of earlier layers. */
  inset: number
  offset: number
  reserved: number
  /** The inset and the offset when the earlier layers were last all in view. */
  full?: { inset: number; offset: number } | undefined
}) {
  const { inset, offset, reserved, full } = input
  if (offset === reserved) return inset
  if (full) return full.offset === reserved ? full.inset : full.inset + reserved - full.offset
  return inset >= offset ? inset + reserved - offset : inset
}

export function isStickyStuck(side: StickySide, shift: number) {
  return side === 'top' ? shift > TOLERANCE : shift < -TOLERANCE
}

export function isStickyOverflowing(height: number, available: number) {
  return height > available + TOLERANCE
}

export function isStickyTargetPassed(bottom: number, covered: number) {
  return bottom <= covered + TOLERANCE
}

export interface StickyPlacement extends StickyLayerExtent {
  start: number
  viewport: number
  /** The px the other layers cover at the layer's side, and at the other one. */
  before: number
  after: number
}

export function isStickyInView(input: StickyPlacement) {
  const { inset, height, start, viewport, before, after } = input
  if (Math.abs(start - inset) <= 1) return true
  return start >= before - TOLERANCE && start + height <= viewport - after + TOLERANCE
}

export function getStickyScrollPadding(author: string, total: number) {
  const own = author.trim()
  const padding = own && own !== 'auto' ? `max(${own}, ${total}px)` : `${total}px`
  return `var(${STICKY_FOCUS_PADDING}, ${padding})`
}

export const STICKY_TARGET_WARNING =
  'Sticky: `revealTarget` gives no element, so the bar has nothing to wait for and stays hidden. ' +
  'Pass the element the bar repeats, or a function that returns it once it is in the document.'
