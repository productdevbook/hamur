import { createComponent, createUniqueId, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type {
  SwipeActionsContentState as CoreSwipeActionsContentState,
  SwipeActionsActionsState as CoreSwipeActionsActionsState,
  SwipeActionsActionState as CoreSwipeActionsActionState,
  SwipeActionsTriggerState as CoreSwipeActionsTriggerState,
  SwipeActionsSide,
} from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { swipeActionsParts, useSwipeActionsInstance } from './SwipeActionsRoot'

/**
 * The surface that slides over the Actions and takes the swipe. Give it a background.
 * Renders a `<div>` element.
 */
export function SwipeActionsContent(props: SwipeActionsContentProps): JSX.Element {
  return createComponent(swipeActionsParts.Content, props as never)
}

export interface SwipeActionsContentState extends CoreSwipeActionsContentState {}

export interface SwipeActionsContentProps
  extends
    PartProps<SwipeActionsContentState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace SwipeActionsContent {
  export type State = SwipeActionsContentState
  export type Props = SwipeActionsContentProps
}

/**
 * The box of the actions on one side, under the Content. Its width is how far the row opens.
 * Renders a `<div>` element.
 */
export function SwipeActionsActions(props: SwipeActionsActionsProps): JSX.Element {
  const part = merge(props, { partKey: createUniqueId() })
  return usePart(useSwipeActionsInstance(), 'actions', part as UsePartProps, 'div')
}

export interface SwipeActionsActionsState extends CoreSwipeActionsActionsState {}

export interface SwipeActionsActionsProps
  extends
    PartProps<SwipeActionsActionsState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The side of the Content the Actions are on.
   * @default 'end'
   */
  side?: SwipeActionsSide | undefined
}

export namespace SwipeActionsActions {
  export type State = SwipeActionsActionsState
  export type Props = SwipeActionsActionsProps
}

/**
 * One action of the row. Focus in it opens its side.
 * Renders a `<button>` element.
 */
export function SwipeActionsAction(props: SwipeActionsActionProps): JSX.Element {
  const part = merge(props, { partKey: createUniqueId() })
  return usePart(useSwipeActionsInstance(), 'action', part as UsePartProps, 'button')
}

export interface SwipeActionsActionState extends CoreSwipeActionsActionState {}

export interface SwipeActionsActionProps
  extends
    PartProps<SwipeActionsActionState>,
    Omit<
      JSX.ButtonHTMLAttributes<HTMLButtonElement>,
      'class' | 'style' | 'ref' | 'children' | 'disabled'
    > {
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
}

export namespace SwipeActionsAction {
  export type State = SwipeActionsActionState
  export type Props = SwipeActionsActionProps
}

/**
 * The visible button that opens a side and moves focus to its first Action, for everyone who
 * does not swipe. Name it with the row. Place it inside the Content.
 * Renders a `<button>` element.
 */
export function SwipeActionsTrigger(props: SwipeActionsTriggerProps): JSX.Element {
  const part = merge(props, { partKey: createUniqueId() })
  return usePart(useSwipeActionsInstance(), 'trigger', part as UsePartProps, 'button')
}

export interface SwipeActionsTriggerState extends CoreSwipeActionsTriggerState {}

export interface SwipeActionsTriggerProps
  extends
    PartProps<SwipeActionsTriggerState>,
    Omit<
      JSX.ButtonHTMLAttributes<HTMLButtonElement>,
      'class' | 'style' | 'ref' | 'children' | 'disabled'
    > {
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
}

export namespace SwipeActionsTrigger {
  export type State = SwipeActionsTriggerState
  export type Props = SwipeActionsTriggerProps
}
