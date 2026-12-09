'use client'
import * as React from 'react'
import type { DataTableSortDirection } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { useDataTableCellPart } from '../root/DataTableRoot'
import { DataTableColumnHeaderContext } from './DataTableColumnHeaderContext'

/**
 * The header of a column. It carries `aria-sort` while the root's `sort` is on its `column`,
 * whatever set the sort.
 * Renders a `<th>` element.
 *
 * Documentation: [Base UI Data Table](https://base-ui.com/react/components/data-table)
 */
export function DataTableColumnHeader(
  componentProps: DataTableColumnHeader.Props & React.RefAttributes<HTMLTableCellElement>,
) {
  const key = React.useId()
  const { column } = componentProps
  const header = React.useMemo(() => ({ key, column }), [key, column])
  return (
    <DataTableColumnHeaderContext.Provider value={header}>
      {useDataTableCellPart(
        'columnHeader',
        'ColumnHeader',
        { ...componentProps, partKey: key },
        'th',
      )}
    </DataTableColumnHeaderContext.Provider>
  )
}

export interface DataTableColumnHeaderState {
  /**
   * Whether the header holds a sort trigger.
   */
  sortable: boolean
  /**
   * The direction of the column's sort, `null` while another column or none is sorted.
   */
  sortDirection: DataTableSortDirection | null
  /**
   * Whether focus is on the header or inside it (grid mode).
   */
  highlighted: boolean
}

export interface DataTableColumnHeaderProps extends BaseUIComponentProps<
  'th',
  DataTableColumnHeaderState
> {
  /**
   * The column's key: the header carries `aria-sort` while the root's `sort.column` equals it,
   * and its `DataTable.SortTrigger` sorts by it.
   */
  column?: string | undefined
  /**
   * The column's name in the sort announcement. By default the text of its sort trigger, else
   * its own text.
   */
  label?: string | undefined
  /**
   * The 0-based position of the column among all columns, rendered or not. Written as
   * `aria-colindex` when the root has `columnCount`.
   */
  columnIndex?: number | undefined
}

export namespace DataTableColumnHeader {
  export type State = DataTableColumnHeaderState
  export type Props = DataTableColumnHeaderProps
}
