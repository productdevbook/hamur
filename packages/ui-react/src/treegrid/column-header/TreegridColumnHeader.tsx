'use client'
import * as React from 'react'
import type { DataTableSortDirection } from '@hamur/ui-core'
import type { BaseUIComponentProps } from '../../internals/types'
import { useTreegridCellPart } from '../root/TreegridRoot'
import { TreegridColumnHeaderContext } from './TreegridColumnHeaderContext'

/**
 * The header of a column. It carries `aria-sort` while the root's `sort` is on its `column`.
 * Renders a `<th>` element.
 *
 * Documentation: [Base UI Treegrid](https://base-ui.com/react/components/treegrid)
 */
export function TreegridColumnHeader(
  componentProps: TreegridColumnHeader.Props & React.RefAttributes<HTMLTableCellElement>,
) {
  const key = React.useId()
  const { column } = componentProps
  const header = React.useMemo(() => ({ key, column }), [key, column])
  return (
    <TreegridColumnHeaderContext.Provider value={header}>
      {useTreegridCellPart(
        'columnHeader',
        'ColumnHeader',
        { ...componentProps, partKey: key },
        'th',
      )}
    </TreegridColumnHeaderContext.Provider>
  )
}

export interface TreegridColumnHeaderState {
  /**
   * Whether the header holds a sort trigger.
   */
  sortable: boolean
  /**
   * The direction of the column's sort, `null` while another column or none is sorted.
   */
  sortDirection: DataTableSortDirection | null
  /**
   * Whether focus is on the header or inside it.
   */
  highlighted: boolean
}

export interface TreegridColumnHeaderProps extends BaseUIComponentProps<
  'th',
  TreegridColumnHeaderState
> {
  /**
   * The column's key: the header carries `aria-sort` while the root's `sort.column` equals it,
   * and its `Treegrid.SortTrigger` sorts by it.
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

export namespace TreegridColumnHeader {
  export type State = TreegridColumnHeaderState
  export type Props = TreegridColumnHeaderProps
}
