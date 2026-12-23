'use client'
import type * as React from 'react'
import type { RepeaterButtonState as CoreRepeaterButtonState } from '@hamur/ui-core'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { useRepeaterItemPart } from '../root/RepeaterRoot'

/**
 * Removes its row and moves focus to the first field of the next one, else of the previous one,
 * else to Add. Renders a `<button>` element.
 *
 * Documentation: [Base UI Repeater](https://base-ui.com/react/components/repeater)
 */
export const RepeaterRemove = function RepeaterRemove(componentProps: RepeaterRemove.Props) {
  return useRepeaterItemPart('remove', componentProps, 'button')
} as unknown as React.ForwardRefExoticComponent<
  Omit<RepeaterRemove.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface RepeaterRemoveState extends CoreRepeaterButtonState {}

export interface RepeaterRemoveProps
  extends NativeButtonProps, BaseUIComponentProps<'button', RepeaterRemoveState> {
  /**
   * Whether the row cannot be removed.
   * @default false
   */
  disabled?: boolean | undefined
}

export namespace RepeaterRemove {
  export type State = RepeaterRemoveState
  export type Props = RepeaterRemoveProps
}
