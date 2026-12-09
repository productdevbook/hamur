'use client'
import type * as React from 'react'
import type { BaseUIComponentProps, NativeButtonProps } from '../../internals/types'
import { createEditableTrigger } from '../utils/editableTrigger'
import type { EditableTriggerState } from '../utils/editableTrigger'

/**
 * A button that starts an edit, rendered while not editing. While it is mounted it is the component's tab stop, and the Preview leaves the tab order. Named "Edit" and the Field label.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Editable](https://base-ui.com/react/components/editable)
 */
export const EditableEditTrigger = createEditableTrigger(
  'editTrigger',
) as unknown as React.ForwardRefExoticComponent<
  Omit<EditableEditTrigger.Props, 'ref'> & React.RefAttributes<HTMLButtonElement>
>

export interface EditableEditTriggerState extends EditableTriggerState {}

export interface EditableEditTriggerProps
  extends NativeButtonProps, BaseUIComponentProps<'button', EditableEditTriggerState> {}

export namespace EditableEditTrigger {
  export type State = EditableEditTriggerState
  export type Props = EditableEditTriggerProps
}
