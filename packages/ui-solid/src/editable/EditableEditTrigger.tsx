import type { JSX } from '@solidjs/web'
import { EditableTrigger } from './EditableTrigger'
import type { EditableTriggerProps, EditableTriggerState } from './EditableTrigger'

/**
 * A button that starts an edit, rendered while not editing. While it is mounted it is the component's tab stop, and the Preview leaves the tab order. Named "Edit" and the Field label.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Editable](https://base-ui.com/react/components/editable)
 */
export function EditableEditTrigger(props: EditableEditTriggerProps): JSX.Element {
  return EditableTrigger('editTrigger', props)
}

export interface EditableEditTriggerState extends EditableTriggerState {}

export interface EditableEditTriggerProps extends EditableTriggerProps {}

export namespace EditableEditTrigger {
  export type State = EditableEditTriggerState
  export type Props = EditableEditTriggerProps
}
