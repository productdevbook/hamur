export * as ScrollArea from './index.parts'

export type {
  Coords,
  HiddenState,
  OverflowEdges,
  ScrollAreaRootProps,
  ScrollAreaRootState,
  Size,
} from './ScrollAreaRoot'
export type { ScrollAreaViewportProps, ScrollAreaViewportState } from './ScrollAreaViewport'
export type { ScrollAreaScrollbarProps, ScrollAreaScrollbarState } from './ScrollAreaScrollbar'
export type { ScrollAreaContentProps, ScrollAreaContentState } from './ScrollAreaContent'
export type { ScrollAreaThumbProps, ScrollAreaThumbState } from './ScrollAreaThumb'
export type { ScrollAreaCornerProps, ScrollAreaCornerState } from './ScrollAreaCorner'

const overflowAttributes = {
  /** Present when the scroll area is being scrolled. */
  scrolling: 'data-scrolling',
  /** Present when the content is wider than the viewport. */
  hasOverflowX: 'data-has-overflow-x',
  /** Present when the content is taller than the viewport. */
  hasOverflowY: 'data-has-overflow-y',
  /** Present when there is overflow on the horizontal start side. */
  overflowXStart: 'data-overflow-x-start',
  /** Present when there is overflow on the horizontal end side. */
  overflowXEnd: 'data-overflow-x-end',
  /** Present when there is overflow on the vertical start side. */
  overflowYStart: 'data-overflow-y-start',
  /** Present when there is overflow on the vertical end side. */
  overflowYEnd: 'data-overflow-y-end',
} as const

export const ScrollAreaRootCssVariables = {
  /** The scroll area's corner height. */
  scrollAreaCornerHeight: '--scroll-area-corner-height',
  /** The scroll area's corner width. */
  scrollAreaCornerWidth: '--scroll-area-corner-width',
} as const
export const ScrollAreaRootDataAttributes = overflowAttributes
export const ScrollAreaViewportCssVariables = {
  /** The distance from the horizontal start edge of the viewport that has overflow. */
  scrollAreaOverflowXStart: '--scroll-area-overflow-x-start',
  /** The distance from the horizontal end edge of the viewport that has overflow. */
  scrollAreaOverflowXEnd: '--scroll-area-overflow-x-end',
  /** The distance from the vertical start edge of the viewport that has overflow. */
  scrollAreaOverflowYStart: '--scroll-area-overflow-y-start',
  /** The distance from the vertical end edge of the viewport that has overflow. */
  scrollAreaOverflowYEnd: '--scroll-area-overflow-y-end',
} as const
export const ScrollAreaViewportDataAttributes = overflowAttributes
export const ScrollAreaScrollbarCssVariables = {
  /** The scroll area thumb's height. */
  scrollAreaThumbHeight: '--scroll-area-thumb-height',
  /** The scroll area thumb's width. */
  scrollAreaThumbWidth: '--scroll-area-thumb-width',
} as const
export const ScrollAreaScrollbarDataAttributes = {
  /** Indicates the orientation of the scrollbar. */
  orientation: 'data-orientation',
  /** Present when the pointer is over the scroll area. */
  hovering: 'data-hovering',
  ...overflowAttributes,
} as const
export const ScrollAreaContentDataAttributes = overflowAttributes
export const ScrollAreaThumbDataAttributes = {
  /** Indicates the orientation of the scrollbar. */
  orientation: 'data-orientation',
  /** Present when the scroll area is being scrolled. */
  scrolling: 'data-scrolling',
} as const
