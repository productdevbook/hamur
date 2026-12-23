'use client'
import * as React from 'react'
import type { SwipeActionsActionState as CoreSwipeActionsActionState } from '@hamur/ui-core'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { useSwipeActionsInstance } from '../root/SwipeActionsRoot'

/**
 * One action of the row. Focus in it opens its side.
 * Renders a `<button>` element.
 */
export const SwipeActionsAction = function SwipeActionsAction(
  componentProps: SwipeActionsAction.Props,
) {
  const instance = useSwipeActionsInstance()
  const partKey = React.useId()
  return usePart(instance, 'action', { ...(componentProps as UsePartProps), partKey }, 'button')
} as unknown as React.ForwardRefExoticComponent<
  Omit<SwipeActionsAction.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface SwipeActionsActionState extends CoreSwipeActionsActionState {}

export interface SwipeActionsActionProps
  extends NativeButtonProps, BaseUIComponentProps<'button', SwipeActionsActionState> {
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
}

export namespace SwipeActionsAction {
  export type State = SwipeActionsActionState
  export type Props = SwipeActionsActionProps
}
