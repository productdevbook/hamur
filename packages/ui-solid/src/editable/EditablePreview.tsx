import { merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import { editablePrimitive } from '@hamur/ui-dom/editable'
import type { EditableView } from '@hamur/ui-dom/editable'
import type { PartProps } from '../internals/Element'
import { useLabelableId } from '../internals/field'
import { usePart, useRootInstance, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import type { EditableRootState } from './EditableRoot'

/**
 * The value shown as a button that starts an edit, or the placeholder while the value is empty.
 * Rendered while not editing. With `activationMode="none"` it is plain text.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Editable](https://base-ui.com/react/components/editable)
 */
export function EditablePreview(props: EditablePreviewProps): JSX.Element {
  const instance = useRootInstance(editablePrimitive, 'Editable')
  const editing = useSelect(instance, (state: EditableView) => state.editing)
  const text = useSelect(instance, (state: EditableView, options: { placeholder?: string }) =>
    state.value === '' ? options.placeholder : state.value,
  )
  const nativeButton = () => props.nativeButton ?? false
  const idProp = () => props.id as string | undefined
  // A native button is labelable: the label's `for` would name it and press it.
  const labelableId = useLabelableId({
    id: () => (nativeButton() ? null : idProp()),
    enabled: () => !editing(),
  })
  return usePart(
    instance,
    'preview',
    merge(props, {
      get id() {
        return (nativeButton() ? (idProp() ?? labelableId()) : labelableId()) ?? undefined
      },
      get children() {
        return props.children ?? text()
      },
    }) as UsePartProps,
    'span',
  )
}

export interface EditablePreviewState extends EditableRootState {}

export interface EditablePreviewProps
  extends
    PartProps<EditablePreviewState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the component renders a native `<button>` element when replacing it
   * via the `render` prop.
   * Set to `true` if the rendered element is a native button.
   * @default false
   */
  nativeButton?: boolean | undefined
}

export namespace EditablePreview {
  export type State = EditablePreviewState
  export type Props = EditablePreviewProps
}
