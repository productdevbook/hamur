import type {
  SwipeActionsOpenSide,
  SwipeActionsOpenSideChangeEventDetails,
  SwipeActionsOpenSideChangeReason,
  SwipeActionsRootState as CoreSwipeActionsRootState,
  SwipeActionsContentState as CoreSwipeActionsContentState,
  SwipeActionsActionsState as CoreSwipeActionsActionsState,
  SwipeActionsActionState as CoreSwipeActionsActionState,
  SwipeActionsTriggerState as CoreSwipeActionsTriggerState,
  SwipeActionsSide,
} from '@hamur/ui-core'
import type { SwipeActionsRootActions } from '@hamur/ui-dom/swipe-actions'
import type { PartProps } from '../internals/primitive.svelte'

export type { SwipeActionsOpenSide, SwipeActionsSide } from '@hamur/ui-core'
export type { SwipeActionsRootActions } from '@hamur/ui-dom/swipe-actions'

export interface SwipeActionsRootState extends CoreSwipeActionsRootState {}

export type SwipeActionsRootChangeEventReason = SwipeActionsOpenSideChangeReason
export type SwipeActionsRootChangeEventDetails = SwipeActionsOpenSideChangeEventDetails

export interface SwipeActionsRootProps extends PartProps<SwipeActionsRootState> {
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

export interface SwipeActionsContentState extends CoreSwipeActionsContentState {}

export interface SwipeActionsContentProps extends PartProps<SwipeActionsContentState> {}

export interface SwipeActionsActionsState extends CoreSwipeActionsActionsState {}

export interface SwipeActionsActionsProps extends PartProps<SwipeActionsActionsState> {
  /**
   * The side of the Content the Actions are on.
   * @default 'end'
   */
  side?: SwipeActionsSide | undefined
}

export interface SwipeActionsActionState extends CoreSwipeActionsActionState {}

export interface SwipeActionsActionProps extends PartProps<SwipeActionsActionState> {
  /**
   * Whether a full swipe toward the Content clicks the action when it is released. One per side.
   * @default false
   */
  fullSwipe?: boolean | undefined
  /**
   * Whether the row closes when the action is clicked.
   * @default true
   */
  closeOnClick?: boolean | undefined
  /**
   * Whether the button should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
  [attribute: string]: unknown
}

export interface SwipeActionsTriggerState extends CoreSwipeActionsTriggerState {}

export interface SwipeActionsTriggerProps extends PartProps<SwipeActionsTriggerState> {
  /**
   * The side the Trigger opens.
   * @default 'end'
   */
  side?: SwipeActionsSide | undefined
  /**
   * Whether the button should ignore user interaction.
   * @default false
   */
  disabled?: boolean | undefined
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * Set to `false` if the rendered element is not a button (for example, `<div>`).
   * @default true
   */
  nativeButton?: boolean | undefined
  [attribute: string]: unknown
}
