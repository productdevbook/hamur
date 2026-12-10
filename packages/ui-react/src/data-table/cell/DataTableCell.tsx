'use client'
import * as React from 'react'
import type { BaseUIComponentProps } from '../../internals/types'
import { useDataTableCellPart } from '../root/DataTableRoot'

/**
 * A data cell of a row; a `gridcell` in grid mode.
 * Renders a `<td>` element.
 *
 * Documentation: [Base UI Data Table](https://base-ui.com/react/components/data-table)
 */
export function DataTableCell(
  componentProps: DataTableCell.Props & React.RefAttributes<HTMLTableCellElement>,
) {
  return useDataTableCellPart('cell', 'Cell', componentProps, 'td')
}

export interface DataTableCellState {
  /**
   * Whether the cell's row is selected.
   */
  selected: boolean
  /**
   * Whether the cell's row is disabled.
   */
  disabled: boolean
  /**
   * Whether focus is on the cell or inside it (grid mode).
   */
  highlighted: boolean
}

export interface DataTableCellProps extends BaseUIComponentProps<'td', DataTableCellState> {
  /**
   * The 0-based position of the cell's column among all columns, rendered or not. Written as
   * `aria-colindex` when the root has `columnCount`.
   */
  columnIndex?: number | undefined
}

export namespace DataTableCell {
  export type State = DataTableCellState
  export type Props = DataTableCellProps
}
