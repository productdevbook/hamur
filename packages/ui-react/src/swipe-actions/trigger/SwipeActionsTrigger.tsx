'use client'
import * as React from 'react'
import type {
  SwipeActionsTriggerState as CoreSwipeActionsTriggerState,
  SwipeActionsSide,
} from '@hamur/ui-core'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { useSwipeActionsInstance } from '../root/SwipeActionsRoot'

/**
 * The visible button that opens a side and moves focus to its first Action, for everyone who
 * does not swipe. Name it with the row. Place it inside the Content.
 * Renders a `<button>` element.
 */
export const SwipeActionsTrigger = function SwipeActionsTrigger(
  componentProps: SwipeActionsTrigger.Props,
) {
  const instance = useSwipeActionsInstance()
  const partKey = React.useId()
  return usePart(instance, 'trigger', { ...(componentProps as UsePartProps), partKey }, 'button')
} as unknown as React.ForwardRefExoticComponent<
  Omit<SwipeActionsTrigger.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface SwipeActionsTriggerState extends CoreSwipeActionsTriggerState {}

export interface SwipeActionsTriggerProps
  extends NativeButtonProps, BaseUIComponentProps<'button', SwipeActionsTriggerState> {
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
}

export namespace SwipeActionsTrigger {
  export type State = SwipeActionsTriggerState
  export type Props = SwipeActionsTriggerProps
}
