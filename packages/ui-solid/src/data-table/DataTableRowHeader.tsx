import type { JSX } from '@solidjs/web'
import type { PartProps } from '../internals/Element'
import { useDataTableCellPart } from './context'
import type { DataTableCellState } from './DataTableCell'

/**
 * The cell that names its row: the row's checkbox, its grid row and the announcements read it.
 * Renders a `<th>` element.
 *
 * Documentation: [Base UI Data Table](https://base-ui.com/react/components/data-table)
 */
export function DataTableRowHeader(props: DataTableRowHeaderProps): JSX.Element {
  return useDataTableCellPart('rowHeader', 'RowHeader', props, 'th')
}

export interface DataTableRowHeaderState extends DataTableCellState {}

export interface DataTableRowHeaderProps
  extends
    PartProps<DataTableRowHeaderState>,
    Omit<
      JSX.ThHTMLAttributes<HTMLTableCellElement>,
      'class' | 'style' | 'ref' | 'children' | 'id'
    > {
  id?: string | undefined
  /**
   * The 0-based position of the cell's column among all columns, rendered or not. Written as
   * `aria-colindex` when the root has `columnCount`.
   */
  columnIndex?: number | undefined
}

export namespace DataTableRowHeader {
  export type State = DataTableRowHeaderState
  export type Props = DataTableRowHeaderProps
}
