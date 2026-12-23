import {
  SwipeActionsAction,
  SwipeActionsActions,
  SwipeActionsContent,
  SwipeActionsRoot,
  SwipeActionsTrigger,
} from './parts'

export {
  SwipeActionsAction,
  SwipeActionsActions,
  SwipeActionsContent,
  SwipeActionsRoot,
  SwipeActionsTrigger,
}
export type {
  SwipeActionsActionState,
  SwipeActionsActionsState,
  SwipeActionsContentState,
  SwipeActionsRootState,
  SwipeActionsTriggerState,
} from './parts'
export type {
  SwipeActionsOpenSide,
  SwipeActionsOpenSideChangeEventDetails as SwipeActionsRootChangeEventDetails,
  SwipeActionsOpenSideChangeReason as SwipeActionsRootChangeEventReason,
  SwipeActionsSide,
} from '@hamur/ui-core'
export type { SwipeActionsRootActions } from '@hamur/ui-dom/swipe-actions'

/** Every part of the swipe actions, for `imports: [SwipeActions]`. */
export const SwipeActions = [
  SwipeActionsRoot,
  SwipeActionsContent,
  SwipeActionsActions,
  SwipeActionsAction,
  SwipeActionsTrigger,
] as const
