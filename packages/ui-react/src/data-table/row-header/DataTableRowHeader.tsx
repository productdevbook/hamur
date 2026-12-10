'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { useDataTableCellPart } from '../root/DataTableRoot'
import type { DataTableCellState } from '../cell/DataTableCell'

/**
 * The cell that names its row: the row's checkbox, its grid row and the announcements read it.
 * Renders a `<th>` element.
 *
 * Documentation: [Base UI Data Table](https://base-ui.com/react/components/data-table)
 */
export function DataTableRowHeader(
  componentProps: DataTableRowHeader.Props & React.RefAttributes<HTMLTableCellElement>,
) {
  return useDataTableCellPart('rowHeader', 'RowHeader', componentProps, 'th')
}

export interface DataTableRowHeaderState extends DataTableCellState {}

export interface DataTableRowHeaderProps extends BaseUIComponentProps<
  'th',
  DataTableRowHeaderState
> {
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
