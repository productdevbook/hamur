'use client'
import type * as React from 'react'
import type {
  RepeaterMoveButtonState as CoreRepeaterMoveButtonState,
  RepeaterMoveTarget,
} from '@hamur/ui-core'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { useRepeaterItemPart } from '../root/RepeaterRoot'

/**
 * A button that moves its row one place, or to the start or the end.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Repeater](https://base-ui.com/react/components/repeater)
 */
export const RepeaterMoveButton = function RepeaterMoveButton(
  componentProps: RepeaterMoveButton.Props,
) {
  return useRepeaterItemPart('moveButton', componentProps, 'button')
} as unknown as React.ForwardRefExoticComponent<
  Omit<RepeaterMoveButton.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface RepeaterMoveButtonState extends CoreRepeaterMoveButtonState {}

export interface RepeaterMoveButtonProps
  extends NativeButtonProps, BaseUIComponentProps<'button', RepeaterMoveButtonState> {
  /**
   * Where the button moves its row: one place back or forward, or to the start or the end.
   */
  to: RepeaterMoveTarget
  /**
   * Whether the button stays focusable while it cannot move its row.
   * @default true
   */
  focusableWhenDisabled?: boolean | undefined
}

export namespace RepeaterMoveButton {
  export type State = RepeaterMoveButtonState
  export type Props = RepeaterMoveButtonProps
}
