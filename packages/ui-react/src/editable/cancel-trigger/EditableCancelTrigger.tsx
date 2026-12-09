'use client'
import type * as React from 'react'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { createEditableTrigger } from '../utils/editableTrigger'
import type { EditableTriggerState } from '../utils/editableTrigger'

/**
 * A button that ends the edit without a commit, rendered while editing. Pressing it keeps focus in the Input until it acts. Named "Cancel" and the Field label.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Editable](https://base-ui.com/react/components/editable)
 */
export const EditableCancelTrigger = createEditableTrigger(
  'cancelTrigger',
) as unknown as React.ForwardRefExoticComponent<
  Omit<EditableCancelTrigger.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface EditableCancelTriggerState extends EditableTriggerState {}

export interface EditableCancelTriggerProps
  extends NativeButtonProps, BaseUIComponentProps<'button', EditableCancelTriggerState> {}

export namespace EditableCancelTrigger {
  export type State = EditableCancelTriggerState
  export type Props = EditableCancelTriggerProps
}
