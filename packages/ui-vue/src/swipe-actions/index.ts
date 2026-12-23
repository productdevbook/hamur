import type {
  SwipeActionsOpenSideChangeEventDetails,
  SwipeActionsOpenSideChangeReason,
  SwipeActionsRootState as CoreSwipeActionsRootState,
  SwipeActionsContentState as CoreSwipeActionsContentState,
  SwipeActionsActionsState as CoreSwipeActionsActionsState,
  SwipeActionsActionState as CoreSwipeActionsActionState,
  SwipeActionsTriggerState as CoreSwipeActionsTriggerState,
} from '@hamur/ui-core'
import { swipeActionsPrimitive, swipeActionsTags } from '@hamur/ui-dom/swipe-actions'
import { keyed } from '../calendar-primitive'
import { createParts } from '../primitive'
import type { PartLife, Parts } from '../primitive'

export type { SwipeActionsOpenSide, SwipeActionsSide } from '@hamur/ui-core'
export type { SwipeActionsRootActions } from '@hamur/ui-dom/swipe-actions'

export interface SwipeActionsRootState extends CoreSwipeActionsRootState {}
export interface SwipeActionsContentState extends CoreSwipeActionsContentState {}
export interface SwipeActionsActionsState extends CoreSwipeActionsActionsState {}
export interface SwipeActionsActionState extends CoreSwipeActionsActionState {}
export interface SwipeActionsTriggerState extends CoreSwipeActionsTriggerState {}
export type SwipeActionsRootChangeEventReason = SwipeActionsOpenSideChangeReason
export type SwipeActionsRootChangeEventDetails = SwipeActionsOpenSideChangeEventDetails

const keyedLife: PartLife = (_instance, props) => ({ props: keyed(props) })

const lives = { actions: keyedLife, action: keyedLife, trigger: keyedLife }

/** The parts of a SwipeActions, written out so that a declaration file names them. */
export type SwipeActionsParts = Parts<
  typeof swipeActionsPrimitive,
  typeof swipeActionsTags,
  {},
  typeof lives
>

const parts: SwipeActionsParts = createParts(
  swipeActionsPrimitive,
  swipeActionsTags,
  undefined,
  lives,
)

/**
 * One row: clips the Content and the Actions under it, and holds which side is open.
 * Renders a `<div>` element.
 */
export const SwipeActionsRoot = parts.Root
/**
 * The surface that slides over the Actions and takes the swipe. Give it a background.
 * Renders a `<div>` element.
 */
export const SwipeActionsContent = parts.Content
/**
 * The box of the actions on one side, under the Content. Its width is how far the row opens.
 * Renders a `<div>` element.
 */
export const SwipeActionsActions = parts.Actions
/**
 * One action of the row. Focus in it opens its side.
 * Renders a `<button>` element.
 */
export const SwipeActionsAction = parts.Action
/**
 * The visible button that opens a side and moves focus to its first Action, for everyone who
 * does not swipe. Name it with the row. Place it inside the Content.
 * Renders a `<button>` element.
 */
export const SwipeActionsTrigger = parts.Trigger

export const SwipeActions = {
  Root: SwipeActionsRoot,
  Content: SwipeActionsContent,
  Actions: SwipeActionsActions,
  Action: SwipeActionsAction,
  Trigger: SwipeActionsTrigger,
}
