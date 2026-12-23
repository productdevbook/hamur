'use client'
import type * as React from 'react'
import type { SwipeActionsContentState as CoreSwipeActionsContentState } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { swipeActionsParts } from '../root/SwipeActionsRoot'

/**
 * The surface that slides over the Actions and takes the swipe. Give it a background.
 * Renders a `<div>` element.
 */
export const SwipeActionsContent =
  swipeActionsParts.Content as unknown as React.ForwardRefExoticComponent<
    Omit<SwipeActionsContent.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
  >

export interface SwipeActionsContentState extends CoreSwipeActionsContentState {}

export interface SwipeActionsContentProps extends BaseUIComponentProps<
  'div',
  SwipeActionsContentState
> {}

export namespace SwipeActionsContent {
  export type State = SwipeActionsContentState
  export type Props = SwipeActionsContentProps
}
