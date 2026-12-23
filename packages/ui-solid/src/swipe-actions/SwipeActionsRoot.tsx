import { createComponent } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type {
  SwipeActionsOpenSide,
  SwipeActionsOpenSideChangeEventDetails,
  SwipeActionsOpenSideChangeReason,
  SwipeActionsRootState as CoreSwipeActionsRootState,
} from '@hamur/ui-core'
import { swipeActionsPrimitive, swipeActionsTags } from '@hamur/ui-dom/swipe-actions'
import type { SwipeActionsRootActions } from '@hamur/ui-dom/swipe-actions'
import type { PartProps } from '../internals/Element'
import { createParts, useRootInstance } from '../internals/primitive'

export const swipeActionsParts = createParts(swipeActionsPrimitive, swipeActionsTags)

export const useSwipeActionsInstance = () => useRootInstance(swipeActionsPrimitive, 'SwipeActions')

export interface SwipeActionsRootState extends CoreSwipeActionsRootState {}

export type SwipeActionsRootChangeEventReason = SwipeActionsOpenSideChangeReason
export type SwipeActionsRootChangeEventDetails = SwipeActionsOpenSideChangeEventDetails

/**
 * One row: clips the Content and the Actions under it, and holds which side is open.
 * Renders a `<div>` element.
 */
export function SwipeActionsRoot(props: SwipeActionsRootProps): JSX.Element {
  return createComponent(swipeActionsParts.Root, props as never)
}

export interface SwipeActionsRootProps
  extends
    PartProps<SwipeActionsRootState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The side whose Actions are uncovered, `null` while the row is closed.
   */
  openSide?: SwipeActionsOpenSide | undefined
  /**
   * The side whose Actions are uncovered at first.
   * @default null
   */
  defaultOpenSide?: SwipeActionsOpenSide | undefined
  /**
   * Event handler called when a side is uncovered or the row closes.
   */
  onOpenSideChange?:
    | ((openSide: SwipeActionsOpenSide, eventDetails: SwipeActionsRootChangeEventDetails) => void)
    | undefined
  /**
   * Event handler called after the Content has settled at a changed `openSide`.
   */
  onOpenSideChangeComplete?: ((openSide: SwipeActionsOpenSide) => void) | undefined
  /**
   * Whether the component should ignore user interaction: no swipe, and the Trigger and the
   * Actions are disabled.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * The fraction of the Root's width a swipe covers before its release runs the `fullSwipe` Action.
   * @default 0.6
   */
  fullSwipeThreshold?: number | undefined
  /**
   * A ref to imperative actions: `open(side)` and `close()`.
   */
  actionsRef?: { current: SwipeActionsRootActions | null } | undefined
}

export namespace SwipeActionsRoot {
  export type State = SwipeActionsRootState
  export type Props = SwipeActionsRootProps
}
