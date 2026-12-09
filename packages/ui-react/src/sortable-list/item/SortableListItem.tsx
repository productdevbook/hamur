'use client'
import * as React from 'react'
import type { SortableListItemState as CoreSortableListItemState } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { SortableListItemContext, useSortableListInstance } from '../root/SortableListRoot'

/**
 * One entry of the list, for one item of the value.
 * Renders an `<li>` element.
 *
 * Documentation: [Base UI Sortable List](https://base-ui.com/react/components/sortable-list)
 */
export const SortableListItem = function SortableListItem(componentProps: SortableListItem.Props) {
  const instance = useSortableListInstance()
  const partKey = React.useId()
  const { value, disabled = false } = componentProps
  const context = React.useMemo(() => ({ value, itemDisabled: disabled }), [value, disabled])
  const element = usePart(
    instance,
    'item',
    { ...(componentProps as unknown as UsePartProps), partKey },
    'li',
  )
  return (
    <SortableListItemContext.Provider value={context}>{element}</SortableListItemContext.Provider>
  )
} as unknown as React.ForwardRefExoticComponent<
  Omit<SortableListItem.Props, 'ref'> & React.RefAttributes<HTMLLIElement>
>

export interface SortableListItemState extends CoreSortableListItemState {}

export interface SortableListItemProps extends BaseUIComponentProps<'li', SortableListItemState> {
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
