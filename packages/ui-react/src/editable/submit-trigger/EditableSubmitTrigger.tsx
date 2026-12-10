'use client'
import type * as React from 'react'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { createEditableTrigger } from '../utils/editableTrigger'
import type { EditableTriggerState } from '../utils/editableTrigger'

/**
 * A button that commits the draft, rendered while editing. Pressing it keeps focus in the Input until it acts. Named "Save" and the Field label.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Editable](https://base-ui.com/react/components/editable)
 */
export const EditableSubmitTrigger = createEditableTrigger(
  'submitTrigger',
) as unknown as React.ForwardRefExoticComponent<
  Omit<EditableSubmitTrigger.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface EditableSubmitTriggerState extends EditableTriggerState {}

export interface EditableSubmitTriggerProps
  extends NativeButtonProps, BaseUIComponentProps<'button', EditableSubmitTriggerState> {}

export namespace EditableSubmitTrigger {
  export type State = EditableSubmitTriggerState
  export type Props = EditableSubmitTriggerProps
}
