import { For, createMemo, merge, omit, untrack } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { SortableListListState as CoreSortableListListState } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { usePart, useSelect } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { useSortableListInstance } from './context'

const selectValue = (state: { value: readonly unknown[] }) => state.value

/**
 * The list of items, in the value's order.
 * Renders an `<ol>` element.
 *
 * Documentation: [Base UI Sortable List](https://base-ui.com/react/components/sortable-list)
 */
export function SortableListList(props: SortableListListProps): JSX.Element {
  const instance = useSortableListInstance()
  const value = useSelect(instance, selectValue)
  const children = createMemo(() => props.children)
  return usePart(
    instance,
    'list',
    merge(omit(props, 'children'), {
      get children() {
        const child = children()
        if (typeof child === 'function' && child.length > 0) {
          const render = child as (item: unknown, index: number) => JSX.Element
          return <For each={value()}>{(item, index) => untrack(() => render(item, index()))}</For>
        }
        return child as JSX.Element
      },
    }) as UsePartProps,
    'ol',
  )
}

export interface SortableListListState extends CoreSortableListListState {}

export interface SortableListListProps
  extends
    Omit<PartProps<SortableListListState>, 'children'>,
    Omit<JSX.OlHTMLAttributes<HTMLOListElement>, 'class' | 'style' | 'ref' | 'children'> {
  /**
   * The Items, or a function that renders one for each item of the value, in order.
   */
  children?: JSX.Element | ((item: any, index: number) => JSX.Element)
}

export namespace SortableListList {
  export type State = SortableListListState
  export type Props = SortableListListProps
}
