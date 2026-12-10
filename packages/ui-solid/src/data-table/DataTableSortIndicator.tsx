import { merge } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { DataTableSortDirection } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { useDataTableColumnHeaderContext, useDataTableKeyedPart } from './context'

/**
 * Shows the direction of its column's sort; hidden from assistive technology, which reads
 * `aria-sort`. Always rendered. Place it inside a `DataTable.ColumnHeader`.
 * Renders a `<span>` element.
 *
 * Documentation: [Base UI Data Table](https://base-ui.com/react/components/data-table)
 */
export function DataTableSortIndicator(props: DataTableSortIndicatorProps): JSX.Element {
  const header = useDataTableColumnHeaderContext('SortIndicator')
  return useDataTableKeyedPart(
    'sortIndicator',
    merge(props, {
      get header() {
        return header()
      },
    }),
    'span',
  )
}

export interface DataTableSortIndicatorState {
  /**
   * The direction of the column's sort, `null` while another column or none is sorted.
   */
  sortDirection: DataTableSortDirection | null
}

export interface DataTableSortIndicatorProps
  extends
    PartProps<DataTableSortIndicatorState>,
    Omit<JSX.HTMLAttributes<HTMLSpanElement>, 'class' | 'style' | 'ref' | 'children'> {}

export namespace DataTableSortIndicator {
  export type State = DataTableSortIndicatorState
  export type Props = DataTableSortIndicatorProps
}
