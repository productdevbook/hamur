'use client'
import type * as React from 'react'
import type { RepeaterHandleState as CoreRepeaterHandleState } from '@hamur/ui-core'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { useRepeaterItemPart } from '../root/RepeaterRoot'

/**
 * The button that picks its row up: Space or Enter, a click, or a pointer drag.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Repeater](https://base-ui.com/react/components/repeater)
 */
export const RepeaterHandle = function RepeaterHandle(componentProps: RepeaterHandle.Props) {
  return useRepeaterItemPart('handle', componentProps, 'button')
} as unknown as React.ForwardRefExoticComponent<
  Omit<RepeaterHandle.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface RepeaterHandleState extends CoreRepeaterHandleState {}

export interface RepeaterHandleProps
  extends NativeButtonProps, BaseUIComponentProps<'button', RepeaterHandleState> {
  /**
   * Whether the Handle stays focusable while it cannot move its row.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
}

export namespace RepeaterHandle {
  export type State = RepeaterHandleState
  export type Props = RepeaterHandleProps
}
