'use client'
import type * as React from 'react'
import type { RepeaterButtonState as CoreRepeaterButtonState } from '@hamur/ui-core'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { repeaterParts } from '../root/RepeaterRoot'

/**
 * Adds a row at the end and moves focus to its first field.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Repeater](https://base-ui.com/react/components/repeater)
 */
export const RepeaterAdd = repeaterParts.Add as unknown as React.ForwardRefExoticComponent<
  Omit<RepeaterAdd.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface RepeaterAddState extends CoreRepeaterButtonState {}

export interface RepeaterAddProps
  extends NativeButtonProps, BaseUIComponentProps<'button', RepeaterAddState> {}

export namespace RepeaterAdd {
  export type State = RepeaterAddState
  export type Props = RepeaterAddProps
}
