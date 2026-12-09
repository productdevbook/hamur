import { createComponent, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { FieldRootState } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { LabelableRootContext } from '../internals/field'
import { useBaseUiId } from '../internals/ids'
import { usePart, useSelect } from '../internals/primitive'
import { FieldItemContext } from './context'
import { FieldPartsContext, apiOf, useFieldParts } from './FieldRoot'
import type { FieldParts } from './FieldRoot'
import { createLabelable, scopeOf } from '../internals/labelable'

/**
 * Groups individual items in a checkbox group or radio group with a label and description.
 * Renders a `<div>` element.
 *
 * Documentation: [Base UI Field](https://base-ui.com/react/components/field)
 */
export function FieldItem(props: FieldItemProps): JSX.Element {
  const { instance } = useFieldParts()
  const key = useBaseUiId()()
  const labelable = createLabelable()
  const fieldDisabled = useSelect(instance, apiOf(instance).isDisabled)
  const disabled = () => fieldDisabled() || Boolean(props.disabled)
  const parts: FieldParts = { instance, scope: scopeOf(labelable), itemDisabled: disabled }
  const item: FieldItemContext = {
    get disabled() {
      return disabled()
    },
  }
  return usePart(
    instance,
    'item',
    merge(props, {
      key,
      get children() {
        return createComponent(LabelableRootContext, {
          value: labelable,
          get children() {
            return createComponent(FieldItemContext, {
              value: item,
              get children() {
                return createComponent(FieldPartsContext, {
                  value: parts,
                  get children() {
                    return props.children as JSX.Element
                  },
                })
              },
            })
          },
        })
      },
    }) as never,
    'div',
  )
}

export interface FieldItemState extends FieldRootState {}

export interface FieldItemProps
  extends
    PartProps<FieldItemState>,
    Omit<JSX.HTMLAttributes<HTMLDivElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * Whether the wrapped control should ignore user interaction.
   * The `disabled` prop on `<Field.Root>` takes precedence over this.
   * @default false
   */
  disabled?: boolean | undefined
}

export namespace FieldItem {
  export type State = FieldItemState
  export type Props = FieldItemProps
}
