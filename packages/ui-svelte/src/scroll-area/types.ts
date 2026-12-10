import type {
  Coords,
  HiddenState,
  OverflowEdges,
  OverflowEdgeThresholdInput,
  ScrollAreaOrientation,
  ScrollAreaRootState as CoreScrollAreaRootState,
  Size,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/primitive.svelte'

export type { Coords, HiddenState, OverflowEdges, Size }
export type ScrollAreaRootState = CoreScrollAreaRootState

export interface ScrollAreaRootProps extends PartProps<ScrollAreaRootState> {
  /**
   * The threshold in pixels that must be passed before the overflow edge attributes are applied.
   * Accepts a single number for all edges or an object to configure them individually.
   * @default 0
   */
  overflowEdgeThreshold?: OverflowEdgeThresholdInput
}

export interface ScrollAreaViewportState extends ScrollAreaRootState {}

export interface ScrollAreaViewportProps extends PartProps<ScrollAreaViewportState> {}

export interface ScrollAreaContentState extends ScrollAreaRootState {}

export interface ScrollAreaContentProps extends PartProps<ScrollAreaContentState> {}

export interface ScrollAreaScrollbarState extends ScrollAreaRootState {
  /** Whether the scroll area is being hovered. */
  hovering: boolean
  /** Whether the scroll area is being scrolled. */
  scrolling: boolean
  /** The orientation of the scrollbar. */
  orientation: ScrollAreaOrientation
}

export interface ScrollAreaScrollbarProps extends PartProps<ScrollAreaScrollbarState> {
  /**
   * Whether the scrollbar controls vertical or horizontal scroll.
   * @default 'vertical'
   */
  orientation?: ScrollAreaOrientation | undefined
  /**
   * Whether to keep the HTML element in the DOM when the viewport isn't scrollable.
   * @default false
   */
  keepMounted?: boolean | undefined
}

export interface ScrollAreaThumbState {
  /** Whether the scroll area is being scrolled. */
  scrolling: boolean
  /** The component orientation. */
  orientation: ScrollAreaOrientation
}

export interface ScrollAreaThumbProps extends PartProps<ScrollAreaThumbState> {}

export interface ScrollAreaCornerState {}

export interface ScrollAreaCornerProps extends PartProps<ScrollAreaCornerState> {}
