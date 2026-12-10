'use client'
import type * as React from 'react'
import { editablePrimitive } from '@hamur/ui-dom/editable'
import type { EditableView } from '@hamur/ui-dom/editable'
import type { BaseUIComponentProps, NonNativeButtonProps } from '../../internals/types'
import { instanceContext, usePart, useRootInstance, useSelect } from '../../internals/primitive'
import { useLabelableId } from '../../internals/labelable-provider/useLabelableId'
import type { EditableRootState } from '../root/EditableRoot'

const RootContext = instanceContext(editablePrimitive)
const selectEditing = (state: EditableView) => state.editing
const selectText = (state: EditableView, options: { placeholder?: string }) =>
  state.value === '' ? options.placeholder : state.value

/**
 * The value shown as a button that starts an edit, or the placeholder while the value is empty.
 * Rendered while not editing. With `activationMode="none"` it is plain text.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Editable](https://base-ui.com/react/components/editable)
 */
export const EditablePreview = function EditablePreview(componentProps: EditablePreview.Props) {
  const instance = useRootInstance(RootContext, 'Editable')
  const editing = useSelect(instance, selectEditing)
  const text = useSelect(instance, selectText)
  const nativeButton = componentProps.nativeButton ?? false
  // A native button is labelable: the label's `for` would name it and press it.
  const labelableId = useLabelableId({
    id: nativeButton ? null : componentProps.id,
    enabled: !editing,
  })
  const id = nativeButton ? (componentProps.id ?? labelableId) : labelableId
  return usePart(
    instance,
    'preview',
    { ...componentProps, id, children: componentProps.children ?? text },
    'span',
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<EditablePreview.Props, 'ref'> & React.RefAttributes<HTMLSpanElement>
>

export interface EditablePreviewState extends EditableRootState {}

export interface EditablePreviewProps
  extends NonNativeButtonProps, BaseUIComponentProps<'span', EditablePreviewState> {}

export namespace EditablePreview {
  export type State = EditablePreviewState
  export type Props = EditablePreviewProps
}
