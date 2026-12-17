import { createComponent, createMemo, createUniqueId } from 'solid-js'
import type { JSX } from '@solidjs/web'
import type { DataTableSortDirection } from '@hamur/ui-core'
import type { PartProps } from '../internals/Element'
import { TreegridColumnHeaderContextProvider, useTreegridCellPart } from './context'

/**
 * The header of a column. It carries `aria-sort` while the root's `sort` is on its `column`.
 * Renders a `<th>` element.
 *
 * Documentation: [Base UI Treegrid](https://base-ui.com/react/components/treegrid)
 */
export function TreegridColumnHeader(props: TreegridColumnHeaderProps): JSX.Element {
  const key = createUniqueId()
  const header = createMemo(() => ({ key, column: props.column }))
  return createComponent(TreegridColumnHeaderContextProvider, {
    value: header,
    get children() {
      return useTreegridCellPart('columnHeader', 'ColumnHeader', props, 'th', key)
    },
  })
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

export interface TreegridColumnHeaderProps
  extends
    PartProps<TreegridColumnHeaderState>,
    Omit<JSX.ThHTMLAttributes<HTMLTableCellElement>, 'class' | 'style' | 'ref' | 'children'> {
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
