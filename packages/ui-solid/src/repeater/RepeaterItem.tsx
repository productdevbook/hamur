import { createComponent, createMemo, createUniqueId, merge, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { RepeaterItemState as CoreRepeaterItemState } from '@hamur/ui-core'
import { isRepeaterItemRemoved } from '@hamur/ui-dom/repeater'
import type { RepeaterOptions, RepeaterView } from '@hamur/ui-dom/repeater'
import { FieldsetRootContext, useFieldsetContext } from '../fieldset/context'
import type { FieldsetContext } from '../fieldset/context'
import type { PartProps } from '../internals/Element'
import { usePart, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { RepeaterItemContextProvider, readItem, useRepeaterInstance } from './context'

const selectValue = (state: any) => state.value as readonly unknown[]
const selectRemoval = (state: any) => state.removal as unknown

/**
 * One row, with its fields and its buttons.
 * Renders an `<li>` element.
 *
 * Documentation: [Base UI Repeater](https://base-ui.com/react/components/repeater)
 */
export function RepeaterItem(props: RepeaterItemProps): JSX.Element {
  const instance = useRepeaterInstance()
  const value = useSelect(instance, selectValue)
  const removal = useSelect(instance, selectRemoval)
  const removed = createMemo(() => {
    void [value(), removal()]
    const item = readItem(props.value)
    return untrack(() =>
      isRepeaterItemRemoved(
        instance.state as unknown as RepeaterView,
        instance.options as unknown as RepeaterOptions,
        item,
      ),
    )
  })
  const parent = useFieldsetContext()
  const fieldset: FieldsetContext = {
    get disabled() {
      return removed() || Boolean(parent?.disabled)
    },
    get legendId() {
      return parent?.legendId
    },
    setLegendId: (update) => parent?.setLegendId(update),
  }
  return createComponent(RepeaterItemContextProvider, {
    value: { value: () => readItem(props.value) },
    get children() {
      return createComponent(FieldsetRootContext, {
        value: fieldset,
        get children() {
          return usePart(
            instance,
            'item',
            merge(props, {
              key: createUniqueId(),
              get value() {
                return readItem(props.value)
              },
            }) as UsePartProps,
            'li',
          )
        },
      })
    },
  })
}

export interface RepeaterItemState extends CoreRepeaterItemState {}

export interface RepeaterItemProps
  extends
    PartProps<RepeaterItemState>,
    Omit<JSX.LiHTMLAttributes<HTMLLIElement>, 'class' | 'style' | 'ref' | 'children' | 'value'> {
  /**
   * The item this row is for: the `item` of a row the List's function gets.
   */
  value: any
}

export namespace RepeaterItem {
  export type State = RepeaterItemState
  export type Props = RepeaterItemProps
}
