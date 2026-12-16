'use client'
import * as React from 'react'
import type { DataTableSortDirection } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { useTreegridKeyedPart } from '../root/TreegridRoot'
import { useTreegridColumnHeaderContext } from '../column-header/TreegridColumnHeaderContext'

/**
 * Shows the direction of its column's sort; hidden from assistive technology, which reads
 * `aria-sort`. Always rendered. Place it inside a `Treegrid.ColumnHeader`.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Treegrid](https://base-ui.com/react/components/treegrid)
 */
export function TreegridSortIndicator(
  componentProps: TreegridSortIndicator.Props & React.RefAttributes<HTMLSpanElement>,
) {
  const header = useTreegridColumnHeaderContext('SortIndicator')
  return useTreegridKeyedPart('sortIndicator', { ...componentProps, header }, 'span')
}

export interface TreegridSortIndicatorState {
  /**
   * The direction of the column's sort, `null` while another column or none is sorted.
   */
  sortDirection: DataTableSortDirection | null
}

export interface TreegridSortIndicatorProps extends BaseUIComponentProps<
  'span',
  TreegridSortIndicatorState
> {}

export namespace TreegridSortIndicator {
  export type State = TreegridSortIndicatorState
  export type Props = TreegridSortIndicatorProps
}
