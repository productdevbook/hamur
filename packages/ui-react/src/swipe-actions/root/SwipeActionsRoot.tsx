'use client'
import type * as React from 'react'
import type {
  SwipeActionsOpenSide,
  SwipeActionsOpenSideChangeEventDetails,
  SwipeActionsOpenSideChangeReason,
  SwipeActionsRootState as CoreSwipeActionsRootState,
} from '@hamur/ui-core'
import { swipeActionsPrimitive, swipeActionsTags } from '@hamur/ui-dom/swipe-actions'
import type { SwipeActionsRootActions } from '@hamur/ui-dom/swipe-actions'
import { createParts, instanceContext, useRootInstance } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'

export type { SwipeActionsOpenSide, SwipeActionsSide } from '@hamur/ui-core'
export type { SwipeActionsRootActions } from '@hamur/ui-dom/swipe-actions'

export const swipeActionsParts = createParts(swipeActionsPrimitive, swipeActionsTags)

/** The Root's instance; a part outside a Root throws. */
export const useSwipeActionsInstance = () =>
  useRootInstance(instanceContext(swipeActionsPrimitive), 'SwipeActions')

/**
 * One row: clips the Content and the Actions under it, and holds which side is open.
 * Renders a `<div>` element.
 */
export const SwipeActionsRoot =
  swipeActionsParts.Root as unknown as React.ForwardRefExoticComponent<
    Omit<SwipeActionsRoot.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
  >

export interface SwipeActionsRootState extends CoreSwipeActionsRootState {}

export type SwipeActionsRootChangeEventReason = SwipeActionsOpenSideChangeReason
export type SwipeActionsRootChangeEventDetails = SwipeActionsOpenSideChangeEventDetails

export interface SwipeActionsRootProps extends BaseUIComponentProps<'div', SwipeActionsRootState> {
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
  actionsRef?: React.RefObject<SwipeActionsRootActions | null> | undefined
}

export namespace SwipeActionsRoot {
  export type State = SwipeActionsRootState
  export type Props = SwipeActionsRootProps
  export type ChangeEventReason = SwipeActionsRootChangeEventReason
  export type ChangeEventDetails = SwipeActionsRootChangeEventDetails
  export type Actions = SwipeActionsRootActions
}
