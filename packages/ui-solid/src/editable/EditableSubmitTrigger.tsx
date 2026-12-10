import type { JSX } from '@solidjs/web'
import { EditableTrigger } from './EditableTrigger'
import type { EditableTriggerProps, EditableTriggerState } from './EditableTrigger'

/**
 * A button that commits the draft, rendered while editing. Pressing it keeps focus in the Input until it acts. Named "Save" and the Field label.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Editable](https://base-ui.com/react/components/editable)
 */
export function EditableSubmitTrigger(props: EditableSubmitTriggerProps): JSX.Element {
  return EditableTrigger('submitTrigger', props)
}

export interface EditableSubmitTriggerState extends EditableTriggerState {}

export interface EditableSubmitTriggerProps extends EditableTriggerProps {}

export namespace EditableSubmitTrigger {
  export type State = EditableSubmitTriggerState
  export type Props = EditableSubmitTriggerProps
}
