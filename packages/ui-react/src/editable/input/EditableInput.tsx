'use client'
import * as React from 'react'
import { editablePrimitive, warnEditableInputProps } from '@hamur/ui-dom/editable'
import type { EditableView } from '@hamur/ui-dom/editable'
import type { BaseUIComponentProps } from '../../internals/types'
import { instanceContext, usePart, useRootInstance, useSelect } from '../../internals/primitive'
import { useLabelableId } from '../../internals/labelable-provider/useLabelableId'
import { NOOP } from '../../internals/noop'
import type { EditableRootState } from '../root/EditableRoot'

const RootContext = instanceContext(editablePrimitive)
const selectEditing = (state: EditableView) => state.editing

/**
 * The text field that edits the value, rendered while editing in place of the Preview. Enter
 * commits and Escape cancels; `render={<textarea />}` makes it multiline, where Ctrl+Enter or
 * Cmd+Enter commits.
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI Editable](https://base-ui.com/react/components/editable)
 */
export const EditableInput = function EditableInput(componentProps: EditableInput.Props) {
  // The value and the name are the Root's; the Input warns about them and drops them.
  const { value, defaultValue, name, ...rest } = componentProps as EditableInput.Props & {
    value?: unknown
    defaultValue?: unknown
    name?: unknown
  }
  const instance = useRootInstance(RootContext, 'Editable')
  const editing = useSelect(instance, selectEditing)
  const id = useLabelableId({ id: componentProps.id, enabled: editing })
  React.useEffect(() => {
    warnEditableInputProps({ value, defaultValue, name })
  }, [value, defaultValue, name])
  const { render } = componentProps
  const multiline = React.isValidElement(render) && render.type === 'textarea'
  // The Input's text is the draft the slot renders; React wants a change handler beside it.
  const onChange = rest.onChange ?? NOOP
  return usePart(instance, 'input', { ...rest, id, multiline, onChange }, 'input')
} as unknown as React.ForwardRefExoticComponent<
  Omit<EditableInput.Props, 'ref'> & React.RefAttributes<HTMLInputElement>
>

export interface EditableInputState extends EditableRootState {
  /**
   * Whether the last commit was refused, until the text changes.
   */
  rejected: boolean
}

export interface EditableInputProps extends Omit<
  BaseUIComponentProps<'input', EditableInputState>,
  'value' | 'defaultValue' | 'name'
> {}

export namespace EditableInput {
  export type State = EditableInputState
  export type Props = EditableInputProps
}
