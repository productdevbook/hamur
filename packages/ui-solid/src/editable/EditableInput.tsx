import { createEffect, createSignal, flush, merge, omit } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { editablePrimitive, getEditableDraft, warnEditableInputProps } from '@hamur/ui-dom/editable'
import type { EditableView } from '@hamur/ui-dom/editable'
import type { PartProps } from '../internals/Element'
import { useLabelableId } from '../internals/field'
import { invoke, usePart, useRootInstance, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import type { EditableRootState } from './EditableRoot'

/**
 * The text field that edits the value, rendered while editing in place of the Preview. Enter
 * commits and Escape cancels; a `render` that renders a `<textarea>` makes it multiline, where
 * Ctrl+Enter or Cmd+Enter commits.
 * Renders an `<input>` element.
 *
 * Documentation: [Base UI Editable](https://base-ui.com/react/components/editable)
 */
export function EditableInput(props: EditableInputProps): JSX.Element {
  const instance = useRootInstance(editablePrimitive, 'Editable')
  const editing = useSelect(instance, (state: EditableView) => state.editing)
  const id = useLabelableId({ id: () => props.id as string | undefined, enabled: editing })
  const owned = props as Record<string, unknown>
  createEffect(
    () => ({ value: owned.value, defaultValue: owned.defaultValue, name: owned.name }),
    (values) => {
      warnEditableInputProps(values)
    },
  )
  const [multiline, setMultiline] = createSignal(false, { ownedWrite: true })
  // A change the app refused or rewrote leaves the typed text in the element: it is put back.
  const restore = (element: HTMLInputElement | HTMLTextAreaElement) =>
    queueMicrotask(() => {
      flush()
      instance.settle()
      flush()
      const draft = getEditableDraft(instance.state as unknown as EditableView)
      if (element.isConnected && element.value !== draft) element.value = draft
    })
  return usePart(
    instance,
    'input',
    merge(omit(owned, 'value', 'defaultValue', 'name'), {
      get id() {
        return id() ?? undefined
      },
      get multiline() {
        return multiline()
      },
      get ref() {
        return [props.ref, (element: HTMLElement) => setMultiline(element.tagName === 'TEXTAREA')]
      },
      onInput(event: Event) {
        invoke(props.onInput, event)
        restore(event.currentTarget as HTMLInputElement)
      },
    }) as UsePartProps,
    'input',
  )
}

export interface EditableInputState extends EditableRootState {
  /**
   * Whether the last commit was refused, until the text changes.
   */
  rejected: boolean
}

export interface EditableInputProps
  extends
    PartProps<EditableInputState>,
    Omit<
      JSX.InputHTMLAttributes<HTMLInputElement>,
      'class' | 'style' | 'ref' | 'children' | 'value' | 'defaultValue' | 'name'
    > {}

export namespace EditableInput {
  export type State = EditableInputState
  export type Props = EditableInputProps
}
