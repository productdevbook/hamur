'use client'
import type * as React from 'react'
import type { RepeaterButtonState as CoreRepeaterButtonState } from '@hamur/ui-core'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { repeaterParts } from '../root/RepeaterRoot'

/**
 * Brings the last removed row back with what was typed in it. Rendered only until another change
 * of the rows, a submit or a reset. Renders a `<button>` element.
 *
 * Documentation: [Base UI Repeater](https://base-ui.com/react/components/repeater)
 */
export const RepeaterUndo = repeaterParts.Undo as unknown as React.ForwardRefExoticComponent<
  Omit<RepeaterUndo.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface RepeaterUndoState extends CoreRepeaterButtonState {}

export interface RepeaterUndoProps
  extends NativeButtonProps, BaseUIComponentProps<'button', RepeaterUndoState> {}

export namespace RepeaterUndo {
  export type State = RepeaterUndoState
  export type Props = RepeaterUndoProps
}
