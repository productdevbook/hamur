import { merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { FieldRootState } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { useBaseUiId } from '../internals/ids'
import { usePart } from '../internals/primitive'
import { useFieldParts } from './FieldRoot'

/**
 * A paragraph with additional information about the field.
 * Renders a `<p>` element.
 *
 * Documentation: [Base UI Field](https://base-ui.com/react/components/field)
 */
export function FieldDescription(props: FieldDescriptionProps): JSX.Element {
  const { instance, scope, itemDisabled } = useFieldParts()
  const key = useBaseUiId()()
  return usePart(
    instance,
    'description',
    merge(props, {
      key,
      get id() {
        return props.id ?? key
      },
      get scope() {
        return scope()
      },
      get itemDisabled() {
        return itemDisabled()
      },
    }) as never,
    'p',
  )
}

export interface FieldDescriptionState extends FieldRootState {}

export interface FieldDescriptionProps
  extends
    PartProps<FieldDescriptionState>,
    Omit<JSX.HTMLAttributes<HTMLParagraphElement>, 'class' | 'style' | 'ref' | 'children' | 'id'> {
  /**
   * The id of the description; a generated one is used otherwise.
   */
  id?: string | undefined
}

export namespace FieldDescription {
  export type State = FieldDescriptionState
  export type Props = FieldDescriptionProps
}
