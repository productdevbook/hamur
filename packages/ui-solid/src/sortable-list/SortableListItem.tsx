import { createComponent, createUniqueId, merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { SortableListItemState as CoreSortableListItemState } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { usePart } from '../internals/primitive'
import type { UsePartProps } from '../internals/primitive'
import { SortableListItemContextProvider, useSortableListInstance } from './context'

/**
 * One entry of the list, for one item of the value.
 * Renders an `<li>` element.
 *
 * Documentation: [Base UI Sortable List](https://base-ui.com/react/components/sortable-list)
 */
export function SortableListItem(props: SortableListItemProps): JSX.Element {
  const instance = useSortableListInstance()
  return createComponent(SortableListItemContextProvider, {
    value: { value: () => props.value, disabled: () => props.disabled ?? false },
    get children() {
      return usePart(
        instance,
        'item',
        merge(props, { key: createUniqueId() }) as UsePartProps,
        'li',
      )
    },
  })
}

export interface SortableListItemState extends CoreSortableListItemState {}

export interface SortableListItemProps
  extends
    PartProps<SortableListItemState>,
    Omit<JSX.LiHTMLAttributes<HTMLLIElement>, 'class' | 'style' | 'ref' | 'children' | 'value'> {
  /**
   * The item this entry shows: an entry of the Root's value.
   */
  value: any
  /**
   * Whether the item cannot be moved.
   * @default false
   */
  disabled?: boolean | undefined
}

export namespace SortableListItem {
  export type State = SortableListItemState
  export type Props = SortableListItemProps
}
