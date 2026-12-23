'use client'
import * as React from 'react'
import type {
  SwipeActionsActionsState as CoreSwipeActionsActionsState,
  SwipeActionsSide,
} from '@hamur/ui-core'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { BaseUIComponentProps } from '../../internals/types'
import { useSwipeActionsInstance } from '../root/SwipeActionsRoot'

/**
 * The box of the actions on one side, under the Content. Its width is how far the row opens.
 * Renders a `<div>` element.
 */
export const SwipeActionsActions = function SwipeActionsActions(
  componentProps: SwipeActionsActions.Props,
) {
  const instance = useSwipeActionsInstance()
  const partKey = React.useId()
  return usePart(instance, 'actions', { ...(componentProps as UsePartProps), partKey }, 'div')
} as unknown as React.ForwardRefExoticComponent<
  Omit<SwipeActionsActions.Props, 'ref'> & React.RefAttributes<HTMLDivElement>
>

export interface SwipeActionsActionsState extends CoreSwipeActionsActionsState {}

export interface SwipeActionsActionsProps extends BaseUIComponentProps<
  'div',
  SwipeActionsActionsState
> {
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
