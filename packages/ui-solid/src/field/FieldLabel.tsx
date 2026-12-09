import { merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { FieldRootState } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { useBaseUiId } from '../internals/ids'
import { usePart } from '../internals/primitive'
import { useFieldParts } from './FieldRoot'

/**
 * An accessible label that is automatically associated with the field control.
 * Renders a `<label>` element.
 *
 * Documentation: [Base UI Field](https://base-ui.com/react/components/field)
 */
export function FieldLabel(props: FieldLabelProps): JSX.Element {
  const { instance, scope, itemDisabled } = useFieldParts()
  const key = useBaseUiId()()
  return usePart(
    instance,
    'label',
    merge(props, {
      key,
      get id() {
        return scope().labelId ?? props.id ?? key
      },
      get scope() {
        return scope()
      },
      get itemDisabled() {
        return itemDisabled()
      },
    }) as never,
    'label',
  )
}

export interface FieldLabelState extends FieldRootState {}

export interface FieldLabelProps
  extends
    PartProps<FieldLabelState>,
    Omit<JSX.LabelHTMLAttributes<HTMLElement>, 'class' | 'style' | 'ref' | 'children' | 'id'> {
  /**
   * The id of the label; a generated one is used otherwise.
   */
  id?: string | undefined
  /**
   * Whether the component renders a native `<label>` element.
   * Set to `false` if the rendered element is not a label (for example, a `<div>`).
   * @default true
   */
  nativeLabel?: boolean | undefined
}

export namespace FieldLabel {
  export type State = FieldLabelState
  export type Props = FieldLabelProps
}
