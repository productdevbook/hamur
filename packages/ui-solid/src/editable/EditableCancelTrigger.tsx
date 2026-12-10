import type { JSX } from '@solidjs/web'
import { EditableTrigger } from './EditableTrigger'
import type { EditableTriggerProps, EditableTriggerState } from './EditableTrigger'

/**
 * A button that ends the edit without a commit, rendered while editing. Pressing it keeps focus in the Input until it acts. Named "Cancel" and the Field label.
 * Renders a `<button>` element.
 *
 * Documentation: [Base UI Editable](https://base-ui.com/react/components/editable)
 */
export function EditableCancelTrigger(props: EditableCancelTriggerProps): JSX.Element {
  return EditableTrigger('cancelTrigger', props)
}

export interface EditableCancelTriggerState extends EditableTriggerState {}

export interface EditableCancelTriggerProps extends EditableTriggerProps {}

export namespace EditableCancelTrigger {
  export type State = EditableCancelTriggerState
  export type Props = EditableCancelTriggerProps
}
