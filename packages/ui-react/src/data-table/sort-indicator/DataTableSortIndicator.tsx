'use client'
import * as React from 'react'
import type { DataTableSortDirection } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { useDataTableKeyedPart } from '../root/DataTableRoot'
import { useDataTableColumnHeaderContext } from '../column-header/DataTableColumnHeaderContext'

/**
 * Shows the direction of its column's sort; hidden from assistive technology, which reads
 * `aria-sort`. Always rendered. Place it inside a `DataTable.ColumnHeader`.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Data Table](https://base-ui.com/react/components/data-table)
 */
export function DataTableSortIndicator(
  componentProps: DataTableSortIndicator.Props & React.RefAttributes<HTMLSpanElement>,
) {
  const header = useDataTableColumnHeaderContext('SortIndicator')
  return useDataTableKeyedPart('sortIndicator', { ...componentProps, header }, 'span')
}

export interface DataTableSortIndicatorState {
  /**
   * The direction of the column's sort, `null` while another column or none is sorted.
   */
  sortDirection: DataTableSortDirection | null
}

export interface DataTableSortIndicatorProps extends BaseUIComponentProps<
  'span',
  DataTableSortIndicatorState
> {}

export namespace DataTableSortIndicator {
  export type State = DataTableSortIndicatorState
  export type Props = DataTableSortIndicatorProps
}
