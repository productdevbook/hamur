'use client'
import * as React from 'react'
import type { SortableListListState as CoreSortableListListState } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { usePart, useSelect } from '../../internals/primitive'
import type { UsePartProps } from '../../internals/primitive'
import { useSortableListInstance } from '../root/SortableListRoot'

const selectValue = (state: { value: readonly unknown[] }) => state.value

/**
 * The list of items, in the value's order.
 * Renders an `<ol>` element.
 *
 * Documentation: [Base UI Sortable List](https://base-ui.com/react/components/sortable-list)
 */
export const SortableListList = function SortableListList(componentProps: SortableListList.Props) {
  const instance = useSortableListInstance()
  const value = useSelect(instance, selectValue)
  const { children } = componentProps
  const content =
    typeof children === 'function' ? value.map((item, index) => children(item, index)) : children
  return usePart(instance, 'list', { ...(componentProps as UsePartProps), children: content }, 'ol')
} as unknown as React.ForwardRefExoticComponent<
  Omit<SortableListList.Props, 'ref'> & React.RefAttributes<HTMLOListElement>
>

export interface SortableListListState extends CoreSortableListListState {}

export interface SortableListListProps extends Omit<
  BaseUIComponentProps<'ol', SortableListListState>,
  'children'
> {
  /**
   * The Items, or a function that renders one for each item of the value, in order.
   */
  children?: React.ReactNode | ((item: any, index: number) => React.ReactNode)
}

export namespace SortableListList {
  export type State = SortableListListState
  export type Props = SortableListListProps
}
